import * as THREE from 'three';
import { seededRandom } from '../kit.js';

const DENSITY = 19600; // Fibers per square unit of the model
const FUR_LENGTH = 0.017;

export const SHEET_WIDTH = 1024;

function blendCorners({ array, itemSize }, [a, b, c], [u, v], target, offset) {
  for (let axis = 0; axis < itemSize; axis++) {
    target[offset + axis] = array[a * itemSize + axis] * (1 - u - v)
      + array[b * itemSize + axis] * u
      + array[c * itemSize + axis] * v;
  }
}

// Plant fibers evenly over a mesh. The fourth number of each root is a random
// seed that varies the length, direction and shade of its fiber.
export function plantFibers(surface) {
  const random = seededRandom(51);
  const { position, normal, skin } = surface.attributes;
  const triangle = new THREE.Triangle();
  const planted = [];
  let count = 0;
  for (let i = 0; i < surface.index.count; i += 3) {
    const corners = surface.index.array.slice(i, i + 3);
    triangle.setFromAttributeAndIndices(position, ...corners);
    const fibers = Math.floor(triangle.getArea() * DENSITY + random());
    if (fibers) planted.push({ corners, fibers });
    count += fibers;
  }

  const roots = new Float32Array(count * 4);
  const normals = new Float32Array(count * 3);
  const skins = new Float32Array(count * 4);
  let fiber = 0;
  for (const { corners, fibers } of planted) {
    for (let n = 0; n < fibers; n++, fiber++) {
      const [u, v] = [random(), random()];
      const spot = u + v > 1 ? [1 - u, 1 - v] : [u, v];
      blendCorners(position, corners, spot, roots, fiber * 4);
      blendCorners(normal, corners, spot, normals, fiber * 3);
      blendCorners(skin, corners, spot, skins, fiber * 4);
      roots[fiber * 4 + 3] = random();
    }
  }
  return { count, roots, normals, skins };
}

const RIBBON_VERTEX = `
  attribute vec4 fiberRoot;
  uniform highp sampler2D rootColors;
  uniform highp sampler2D tipColors;
  uniform int firstFiber;
  uniform float viewHeight;
  centroid varying vec4 vColor;

  void main() {
    // Comb the fibers back along the surface.
    float seed = fiberRoot.w;
    vec3 spread = fract(seed * vec3(31.7, 73.4, 123.1)) - 0.5;
    vec3 comb = vec3(fiberRoot.x * 1.2, -0.54, -0.78) + sin(fiberRoot.yzx * 18.0) * 0.14;
    comb -= normal * dot(comb, normal);
    vec3 strand = normalize(normal * 0.73 + comb * 0.89 + spread * 0.63);
    float height = ${FUR_LENGTH.toFixed(4)} * (0.58 + 0.94 * seed * seed);
    vec4 mvPosition = modelViewMatrix * vec4(fiberRoot.xyz + strand * height * position.y - normal * 0.0003, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    // Only the width of each ribbon turns to face the camera. A subpixel
    // strand still covers a fraction of a pixel, so spread that coverage over
    // a wider base instead of letting it blink in and out.
    vec3 axis = mat3(modelViewMatrix) * strand;
    vec2 along = axis.xy - mvPosition.xy * axis.z / mvPosition.z;
    vec2 across = vec2(along.y, -along.x) / max(length(along), 0.00001);
    float aspect = projectionMatrix[1][1] / projectionMatrix[0][0];
    float scale = 0.5 * viewHeight * projectionMatrix[1][1] / gl_Position.w;
    float width = 0.0025 * length(axis) * scale;
    float footprint = max(1.75, width);
    gl_Position.xy += across * position.x * footprint * gl_Position.w / (viewHeight * vec2(aspect, 1.0));

    int fiber = firstFiber + gl_InstanceID;
    ivec2 spot = ivec2(fiber % ${SHEET_WIDTH}, fiber / ${SHEET_WIDTH});
    vColor = position.y > 0.5 ? texelFetch(tipColors, spot, 0) : texelFetch(rootColors, spot, 0);
    vColor.a *= width / footprint;

    // Roots hidden around the back cannot contribute even at the silhouette.
    // Judge every corner by the root, or a half-hidden ribbon smears into a line.
    vec3 rootView = (modelViewMatrix * vec4(fiberRoot.xyz, 1.0)).xyz;
    if (dot(normalize(-rootView), normalize(normalMatrix * normal)) < -0.47) {
      gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
    }
  }
`;

const RIBBON_FRAGMENT = `
  centroid varying vec4 vColor;

  void main() {
    gl_FragColor = vColor;
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Each fiber is one tapered ribbon that reads its color from the painted sheet.
export function createRibbons(surface, { count, roots, normals }) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.instanceCount = count;
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  geometry.setAttribute('fiberRoot', new THREE.InstancedBufferAttribute(roots, 4));
  geometry.setAttribute('normal', new THREE.InstancedBufferAttribute(normals, 3));
  if (!surface.boundingSphere) surface.computeBoundingSphere();
  geometry.boundingSphere = surface.boundingSphere.clone();
  geometry.boundingSphere.radius += 0.04;

  const uniforms = {
    rootColors: { value: null }, tipColors: { value: null }, firstFiber: { value: 0 }, viewHeight: { value: 1 },
  };
  const ribbons = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, vertexShader: RIBBON_VERTEX, fragmentShader: RIBBON_FRAGMENT, transparent: true, depthWrite: false,
  }));
  ribbons.onBeforeRender = (renderer) => { uniforms.viewHeight.value = renderer.domElement.height; };
  ribbons.renderOrder = 1;
  return ribbons;
}
