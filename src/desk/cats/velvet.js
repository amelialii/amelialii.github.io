import * as THREE from 'three';
import { createRibbons, plantFibers, SHEET_WIDTH } from './fibers.js';

const NOISE_GLSL = `
  varying vec3 vSkin;
  varying float vAlong;
  varying vec3 vPlace;
  uniform vec4 neighbors[NEIGHBORS];

  float hash3(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(
        mix(hash3(i + vec3(0, 0, 0)), hash3(i + vec3(1, 0, 0)), f.x),
        mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x),
        f.y
      ),
      mix(
        mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x),
        mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x),
        f.y
      ),
      f.z
    );
  }

  float fbm3(vec3 p) {
    return noise3(p) * 0.65 + noise3(p * 2.13 + vec3(7.1, 3.3, 5.7)) * 0.35;
  }
`;

const glslVector = (values) => `vec${values.length}(${values.map((value) => value.toFixed(4)).join(', ')})`;
export const glslColor = (hex) => glslVector(new THREE.Color(hex).toArray());

const coatColor = (coat, markings) => `
  vec3 coat = ${glslColor(coat.base)};
  vec3 stripeColor = ${glslColor(coat.stripe)};
  vec3 warmTone = ${glslColor(coat.warm)};
  float whiteness = 0.0;
  float earZone = 0.0;
  float contact = 1.0;
  float edgeLight = 1.0;
  float furClear = 0.0;
  float furEdge = (fbm3(vSkin * 13.0) - 0.5) * 0.030;
  float softTone = fbm3(vSkin * 6.5 + vec3(2.3, 1.1, 4.7));
  coat = mix(coat, warmTone, (softTone - 0.38) * ${coat.mottle.toFixed(2)});
  ${markings}
  whiteness = clamp(whiteness, 0.0, 1.0);
  vec3 furColor = mix(coat, ${glslColor(coat.white)}, whiteness);

  // Brush the pile in small groups.
  vec3 brush = vec3(vSkin.x * (1.0 + vSkin.y * 0.42), vSkin.y, vSkin.z);
  float nap = noise3(brush * vec3(146.0, 51.0, 123.0));
  float tufts = noise3(brush * vec3(38.0, 20.0, 34.0));
  float grain = (tufts - 0.5) * 0.13 + (nap - 0.5) * 0.215;
  diffuseColor.rgb = furColor;
`;

// Velvet stays matte head-on. Raking light catches the tips along the upper
// contours, fading back into the coat near the desk.
const velvetLight = (coat, ao) => `
  vec3 n = normalize(normal);
  float facing = clamp(dot(n, normalize(vViewPosition)), 0.0, 1.0);
  float lit = 0.65;
  #if NUM_DIR_LIGHTS > 0
    lit = 0.5 + 0.5 * dot(n, directionalLights[0].direction);
  #endif
  // The other cat, as a few balls, blocks some of the light where the two touch.
  vec3 outward = inverseTransformDirection(n, viewMatrix);
  float covered = 0.0;
  for (int i = 0; i < NEIGHBORS; i++) {
    vec3 toBall = neighbors[i].xyz - vPlace;
    float away = max(length(toBall) / neighbors[i].w, 1.0);
    float facingBall = dot(outward, normalize(toBall));
    covered += pow(clamp(0.5 * (facingBall * away + 1.0) / (away * away), 0.0, 1.0), 1.5);
  }
  contact *= 1.0 - 0.62 * min(covered, 1.0);
  float ground = mix(${(1 - ao).toFixed(3)}, 1.0, smoothstep(0.0, 0.19, vPlace.y));
  float shadow = contact * ground * (0.60 + 0.40 * smoothstep(-0.012, 0.057, vPlace.y));
  float pile = 1.0 - earZone * 0.8;
  float up = smoothstep(-0.55, 0.85, n.y);
  float grazing = pow(1.0 - facing * facing, 3.5);
  float depth = (0.75 + 0.25 * up) * (1.0 - ${coat.edgeShade.toFixed(3)} * (1.0 - facing) * pile) * shadow;
  float rim = grazing * (0.14 + 0.71 * up + lit * 0.27);
  vec3 gloss = totalSpecular * (1.0 - 0.985 * pile) * depth;
  vec3 sheen = (${glslVector(coat.sheen)} + ${coat.sheenTint.toFixed(3)} * furColor) * edgeLight * shadow;

  // Shade in a pale coat turns warm instead of grey.
  vec3 light = totalDiffuse / furColor;
  float brightness = dot(light, vec3(0.2126, 0.7152, 0.0722));
  vec3 warmth = mix(${glslVector(coat.warmth)}, ${glslVector(coat.whiteWarmth)}, whiteness);
`;

const PILE_TONE = 0.65;
const shadeFur = (coat, tone) => `furColor * light / brightness
  * pow(vec3(brightness * depth * ${PILE_TONE}), warmth)
  * pow(vec3((${tone}) / ${PILE_TONE}), ${glslVector(coat.pileWarmth)}) + gloss`;

const coreShading = (coat) => `
  outgoingLight = ${shadeFur(coat, `${PILE_TONE} + grain * 0.68`)} + sheen * rim * (0.78 + grain);
  #include <opaque_fragment>
`;

const fiberShading = (coat) => `
  float variation = fract(vSeed * 61.7);
  float sparkle = smoothstep(0.75, 1.0, variation) * (0.20 + 0.54 * rim) * (0.28 + up);
  float cover = (1.0 - furClear) * (1.0 - 0.52 * earZone);
  vec3 ends[2];
  for (int i = 0; i < 2; i++) {
    float tip = float(i);
    ends[i] = ${shadeFur(coat, '0.37 + 0.52 * variation + tip * 0.26 + grain')}
      + sheen * (rim * (0.37 + 0.83 * variation + tip * 0.82 + grain) + sparkle * (0.3 + tip));
  }
  gl_FragColor = vec4(ends[0], cover * 0.64);
  tipColor = vec4(ends[1], cover * 0.08);
`;

function velvetMaterial(coat, { markings, ao = 0.36, neighbors }, sheet) {
  const material = new THREE.MeshStandardMaterial({
    roughness: 1,
    envMapIntensity: 0.27,
    ...(sheet && { blending: THREE.NoBlending, depthTest: false, depthWrite: false }),
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.neighbors = neighbors;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 skin;
        varying vec3 vSkin;
        varying float vAlong;
        varying vec3 vPlace;
        ${sheet ? 'attribute vec4 fiberRoot; varying float vSeed;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vSkin = skin.xyz;
        vAlong = skin.w;
        vPlace = (modelMatrix * vec4(position, 1.0)).xyz;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        ${sheet ? `
          vSeed = fiberRoot.w;
          int fiber = ${sheet.firstFiber} + gl_VertexID;
          vec2 spot = vec2(fiber % ${SHEET_WIDTH}, fiber / ${SHEET_WIDTH}) + 0.5;
          gl_Position = vec4(spot / ${glslVector([SHEET_WIDTH, sheet.height])} * 2.0 - 1.0, 0.0, 1.0);
          gl_PointSize = 1.0;` : ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        ${sheet ? 'layout(location = 1) out highp vec4 tipColor; varying float vSeed;' : ''}
        ${NOISE_GLSL}`)
      .replace('#include <color_fragment>', coatColor(coat, markings))
      .replace('#include <opaque_fragment>', velvetLight(coat, ao) + (sheet ? fiberShading(coat) : coreShading(coat)))
      .replaceAll('NEIGHBORS', neighbors.value.length);
  };
  material.customProgramCacheKey = () => `velvet-${coat.name}-${ao}-${sheet?.firstFiber}-${sheet?.height}-${markings}`;
  return material;
}

export function createVelvet(surface, coat, look) {
  const group = new THREE.Group();
  const core = new THREE.Mesh(surface, velvetMaterial(coat, look));
  core.castShadow = true;
  core.receiveShadow = true;
  const fibers = plantFibers(surface);
  const ribbons = createRibbons(surface, fibers);
  group.add(core, ribbons);

  function createPainter(sheet) {
    const spots = new THREE.BufferGeometry();
    const roots = new THREE.BufferAttribute(fibers.roots, 4);
    spots.setAttribute('position', roots);
    spots.setAttribute('fiberRoot', roots);
    spots.setAttribute('normal', new THREE.BufferAttribute(fibers.normals, 3));
    spots.setAttribute('skin', new THREE.BufferAttribute(fibers.skins, 4));
    const painter = new THREE.Points(spots, velvetMaterial(coat, look, sheet));
    painter.frustumCulled = false;
    painter.receiveShadow = true;
    return painter;
  }
  return { group, core, ribbons, fiberCount: fibers.count, createPainter };
}

// Color each fiber once, into a sheet with one pixel per fiber. Working out
// the pattern and light of every fiber in every frame is too slow.
export function paintFibers(renderer, scene, velvets, { from, to }) {
  const total = velvets.reduce((sum, { fiberCount }) => sum + fiberCount, 0);
  const height = Math.ceil(total / SHEET_WIDTH);
  const target = new THREE.WebGLRenderTarget(SHEET_WIDTH, height, {
    count: 2, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false,
  });
  let firstFiber = 0;
  const painters = velvets.map(({ group, ribbons, fiberCount, createPainter }) => {
    const painter = createPainter({ firstFiber, height });
    const { uniforms } = ribbons.material;
    uniforms.firstFiber.value = firstFiber;
    [uniforms.rootColors.value, uniforms.tipColors.value] = target.textures;
    ribbons.material.addEventListener('dispose', () => target.dispose());
    group.add(painter);
    firstFiber += fiberCount;
    return painter;
  });

  // This camera stands where the visitor's does, with a view too small to
  // catch anything but the fibers.
  const camera = new THREE.PerspectiveCamera(0.01, 1, 0.01, 0.02);
  camera.position.fromArray(from);
  camera.lookAt(...to);
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);

  painters.forEach((painter) => {
    painter.removeFromParent();
    painter.geometry.dispose();
    painter.material.dispose();
  });
}
