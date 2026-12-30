import * as THREE from 'three';
import { sideLights } from './lightTent.js';

const float = (value) => value.toFixed(4);

const vertexShader = `
  varying vec3 vPoint;
  varying vec3 vCamera;
  varying vec3 vNormalOut;
  varying vec3 vWorldRay;
  varying vec3 vWorldNormal;
  void main() {
    vPoint = position;
    vCamera = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
    vNormalOut = normal;
    vWorldRay = (modelMatrix * vec4(position, 1.0)).xyz - cameraPosition;
    vWorldNormal = mat3(modelMatrix) * normal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Everything here is painted in screen colors, one see-through layer over the next.
const paint = `
  varying vec3 vPoint;
  varying vec3 vCamera;
  varying vec3 vNormalOut;
  varying vec3 vWorldRay;
  varying vec3 vWorldNormal;
  ${sideLights}

  void lay(inout vec4 under, vec3 color, float cover) {
    under = vec4(color * cover + under.rgb * (1.0 - cover), cover + under.a * (1.0 - cover));
  }

  float stripe(float value, float center, float halfWidth) {
    return 1.0 - smoothstep(0.0, halfWidth, abs(value - center));
  }

  // Returns 0 at the inside of the wall and 1 at the outside. The wall value is 0
  // where the view goes straight through.
  float throughWall(vec3 ray, vec3 normal, float thickness, out float wall) {
    float facing = dot(normal, ray);
    float offCenter = sqrt(max(1.0 - facing * facing, 0.0)) - 1.0 + thickness;
    float soft = fwidth(offCenter);
    wall = smoothstep(-soft, soft, offCenter);
    return clamp(offCenter / thickness, 0.0, 1.0);
  }

  vec4 clearWall(float wall, float across) {
    vec4 look = vec4(0.0);
    lay(look, vec3(0.80, 0.81, 0.80), mix(0.12, 0.52, wall));
    lay(look, vec3(1.0), wall * stripe(across, 0.48, 0.30) * 0.75);
    lay(look, vec3(0.55, 0.54, 0.52), wall * smoothstep(0.80, 1.0, across) * 0.6);
    return look;
  }
`;

const clear = (fragmentShader, options) => new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader: paint + fragmentShader,
  transparent: true,
  premultipliedAlpha: true,
  depthWrite: false,
  ...options,
});

export const cupPlastic = ({ base, slope, wall, floor, corner, fill, tea }) => clear(`
  void main() {
    vec3 ray = normalize(vPoint - vCamera);
    vec2 along = normalize(ray.xz);
    float level = length(ray.xz);
    float fall = ray.y / level;

    // Follow the view past the outside of the cup to where it meets the drink.
    float toMiddle = -dot(vPoint.xz, along);
    float offCenter = abs(vPoint.x * along.y - vPoint.z * along.x);
    float insideRadius = ${float(base - wall)} + ${float(slope)} * (vPoint.y + fall * toMiddle);
    float toDrink = toMiddle - sqrt(max(insideRadius * insideRadius - offCenter * offCenter, 0.0));
    float drinkHeight = vPoint.y + fall * toDrink;

    // Seen from above, the rounded corner hides a little of the bottom edge.
    float hidden = ${float(corner)} * (level - ray.y - 1.0) / level;
    vec2 past = vec2(offCenter - insideRadius, ${float(floor)} + hidden - drinkHeight) + ${float(corner)};
    float gap = min(max(past.x, past.y), 0.0) + length(max(past, 0.0)) - ${float(corner)};
    float toOutside = min(${float(base)} + ${float(slope)} * vPoint.y - offCenter, vPoint.y);
    float across = clamp(gap / max(gap + toOutside, 0.0001), 0.0, 1.0);
    float soft = fwidth(gap);
    float wall = smoothstep(-soft, soft, gap);
    float full = 1.0 - smoothstep(${float(fill - 0.01)}, ${float(fill + 0.01)}, drinkHeight);

    vec4 look = clearWall(wall, across);
    lay(look, ${tea}, full * wall * exp(-across * 7.0) * 0.7);
    lay(look, ${tea} * 0.82, full * wall * stripe(across, 0.80, 0.12) * 0.3);

    vec3 insideNormal = normalize(vec3(vPoint.xz + along * toDrink, -${float(slope)} * insideRadius).xzy);
    lay(look, vec3(1.0), (1.0 - wall) * sideLights(reflect(ray, insideNormal)) * 0.22);
    lay(look, vec3(1.0), sideLights(reflect(ray, normalize(vNormalOut))) * 0.55);
    gl_FragColor = look;
  }
`);

export const shellPlastic = ({ thickness, strength = 1, side = THREE.FrontSide }) => clear(`
  void main() {
    vec3 ray = normalize(vWorldRay);
    vec3 normal = normalize(vWorldNormal);
    float wall;
    float across = throughWall(ray, normal, ${float(thickness)}, wall);
    vec4 look = clearWall(wall, across);
    lay(look, vec3(1.0), sideLights(reflect(ray, normal)) * 0.7);
    gl_FragColor = look * ${float(strength)};
  }
`, { side });

export const cloudyPlastic = () => clear(`
  void main() {
    vec3 ray = normalize(vWorldRay);
    vec3 normal = normalize(vWorldNormal);
    float wall;
    float across = throughWall(ray, normal, 0.22, wall);
    vec4 look = vec4(0.0);
    lay(look, mix(vec3(0.83, 0.835, 0.825), vec3(0.955, 0.955, 0.945), smoothstep(-0.45, 0.75, normal.y)), 0.66);
    lay(look, vec3(1.0), wall * stripe(across, 0.40, 0.35) * 0.55);
    lay(look, vec3(0.60, 0.59, 0.57), wall * smoothstep(0.72, 1.0, across) * 0.5);
    lay(look, vec3(1.0), sideLights(reflect(ray, normal)) * 0.7);
    gl_FragColor = look;
  }
`, { depthWrite: true });

export const icePlastic = () => clear(`
  void main() {
    vec3 ray = normalize(vWorldRay);
    vec3 normal = normalize(vWorldNormal);
    vec3 side = abs(normalize(vNormalOut));
    float edge = smoothstep(0.01, 0.16, 1.0 - max(side.x, max(side.y, side.z)));
    float top = smoothstep(0.2, 0.8, normal.y);
    float farSide = step(0.0, dot(ray, normal));
    vec4 look = vec4(0.0);
    lay(look, mix(vec3(0.86, 0.80, 0.74), vec3(0.98, 0.98, 0.97), top), mix(0.34, 0.60, top));
    lay(look, vec3(1.0), edge * 0.72);
    lay(look, vec3(1.0), sideLights(reflect(ray, normal)) * 0.5);
    gl_FragColor = look * mix(1.0, 0.45, farSide);
  }
`, { side: THREE.DoubleSide });
