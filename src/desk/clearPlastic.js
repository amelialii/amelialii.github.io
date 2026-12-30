import * as THREE from 'three';

const float = (value) => value.toFixed(4);

const vertexShader = `
  varying vec3 vPoint;
  varying vec3 vRay;
  varying vec3 vNormalOut;
  varying float vVariety;
  void main() {
    vec4 point = vec4(position, 1.0);
    vec3 facing = normal;
    vVariety = 0.5;
    #ifdef USE_INSTANCING
      mat3 shape = mat3(instanceMatrix);
      facing = shape * (facing / vec3(dot(shape[0], shape[0]), dot(shape[1], shape[1]), dot(shape[2], shape[2])));
      point = instanceMatrix * point;
      vVariety = fract(sin(dot(instanceMatrix[3].xyz, vec3(127.1, 311.7, 74.7))) * 43758.5);
    #endif
    vPoint = point.xyz;
    vRay = (modelMatrix * point).xyz - cameraPosition;
    vNormalOut = mat3(modelMatrix) * facing;
    gl_Position = projectionMatrix * modelViewMatrix * point;
  }
`;

// Everything here is painted in screen colors, one see-through layer over the next.
const paint = `
  varying vec3 vPoint;
  varying vec3 vRay;
  varying vec3 vNormalOut;
  varying float vVariety;

  void lay(inout vec4 under, vec3 color, float cover) {
    under = vec4(color * cover + under.rgb * (1.0 - cover), cover + under.a * (1.0 - cover));
  }

  float between(float value, float low, float high, float soft) {
    return smoothstep(low - soft, low + soft, value) * (1.0 - smoothstep(high - soft, high + soft, value));
  }

  // The plastic reflects a pale desk and a darker room behind the visitor.
  float room(vec3 ray, float height) {
    float pale = max(smoothstep(0.03, -0.08, height), smoothstep(0.15, 0.6, -ray.z));
    return mix(mix(0.24, 0.90, smoothstep(0.5, 1.2, height)), 0.92, pale);
  }

  // A tall window on the left, a narrow one on the right, a skylight and the sun.
  float lamps(vec3 ray, float height) {
    float turn = atan(ray.x, ray.z);
    float left = between(turn, -1.78, -1.44, 0.07) * mix(1.0, 0.6, smoothstep(-1.78, -1.44, turn))
      + between(turn, -1.33, -1.22, 0.04) * 0.6;
    return left * between(height, -0.8, 0.7, 0.10) * 4.2
      + between(turn, 1.62, 1.80, 0.06) * between(height, -0.7, 0.5, 0.10) * 2.2
      + between(turn, -1.2, -0.3, 0.08) * between(height, 0.98, 1.16, 0.05) * 2.4
      + smoothstep(0.9970, 0.9990, dot(ray, normalize(vec3(-5.0, 8.0, 5.0)))) * 14.0;
  }

  // Molded plastic is never perfectly round, so its reflections waver a little.
  vec3 waver(vec3 normal) {
    float turn = atan(vPoint.x, vPoint.z);
    float sway = 0.026 * sin(turn * 5.0 + vPoint.y * 2.3) + 0.014 * sin(turn * 13.0 - vPoint.y * 5.0 + 1.7)
      + 0.006 * sin(turn * 31.0 + vPoint.y * 8.0);
    normal.xz = mat2(cos(sway), sin(sway), -sin(sway), cos(sway)) * normal.xz;
    normal.y += 0.012 * sin(vPoint.y * 13.0 + turn * 3.0);
    return normalize(normal);
  }

  void shine(inout vec4 look, vec3 ray, vec3 normal) {
    float surface = 0.049 + 0.951 * pow(1.0 - abs(dot(ray, normal)), 5.0);
    float share = 2.0 * surface / (1.0 + surface);
    vec3 seen = reflect(ray, normal);
    float height = atan(seen.y, length(seen.xz));
    lay(look, vec3(room(seen, height)), share);
    lay(look, vec3(1.0, 0.995, 0.985), 1.0 - exp(-lamps(seen, height) * share));
  }

  // Seen edge-on, a thin sheet bends the light into one bright and one dark line.
  void edgeLines(inout vec4 look, vec3 ray, vec3 normal, float thickness) {
    float facing = dot(ray, normal);
    float offCenter = (sqrt(max(1.0 - facing * facing, 0.0)) - 1.0 + thickness) / thickness;
    float soft = min(fwidth(offCenter), 1.0);
    float wall = smoothstep(-soft, soft, offCenter);
    lay(look, vec3(0.98), wall * 0.55);
    lay(look, vec3(0.38, 0.37, 0.36), wall * smoothstep(0.35 - soft, 0.75 + soft, offCenter) * 0.74);
  }
`;

const painted = (fragmentShader, options) => new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader: paint + fragmentShader,
  transparent: true,
  premultipliedAlpha: true,
  depthWrite: false,
  ...options,
});

export const sheetPlastic = ({ thickness, ringThickness = thickness, ringTop = 0, side = THREE.FrontSide }) => painted(`
  void main() {
    vec3 ray = normalize(vRay);
    vec3 normal = waver(normalize(vNormalOut));
    vec4 look = vec4(vec3(0.60, 0.61, 0.61), 1.0) * 0.07;
    edgeLines(look, ray, normal, vPoint.y < ${float(ringTop)} ? ${float(ringThickness)} : ${float(thickness)});
    shine(look, ray, normal);
    gl_FragColor = look;
  }
`, { side });

export const cupPlastic = ({ thickness, teaBottom, teaTop, tea }) => painted(`
  void main() {
    vec3 ray = normalize(vRay);
    vec3 normal = waver(normalize(vNormalOut));
    float edge = sqrt(max(1.0 - pow(dot(ray, normal), 2.0), 0.0));

    vec4 empty = vec4(0.0);
    edgeLines(empty, ray, normal, ${float(thickness)});
    lay(empty, ${tea} * 0.86, 0.42 * step(vPoint.y, ${float(teaBottom)}));
    vec4 filled = vec4(0.0);
    lay(filled, ${tea} * 0.66, smoothstep(0.80, 1.0, edge) * 0.42);
    vec4 look = mix(empty, filled, between(vPoint.y, ${float(teaBottom)}, ${float(teaTop)}, 0.004));
    shine(look, ray, normal);
    gl_FragColor = look;
  }
`);

export const icePlastic = ({ tea }) => painted(`
  void main() {
    vec3 ray = normalize(vRay);
    vec3 normal = normalize(vNormalOut);
    vec4 look = vec4(0.0);
    lay(look, mix(${tea}, vec3(0.99, 0.97, 0.94), 0.45 + 0.35 * normal.y), 0.62);
    shine(look, ray, normal);
    gl_FragColor = look;
  }
`);

const leftLight = `(0.5 + 0.5 * dot(normalize(vNormalOut), normalize(vec3(-0.62, 0.30, 0.72))))`;

// Jelly fades into the tea with every bit of drink between it and the wall.
export const jellyInTea = ({ base, slope, tea }) => painted(`
  void main() {
    vec3 back = -normalize(vRay);
    float radius = ${float(base)} + ${float(slope)} * vPoint.y;
    float a = dot(back.xz, back.xz);
    float b = dot(vPoint.xz, back.xz);
    float c = dot(vPoint.xz, vPoint.xz) - radius * radius;
    float depth = max(0.0, (sqrt(max(0.0, b * b - a * c)) - b) / a);
    vec3 color = mix(vec3(0.97, 0.93, 0.87), vec3(0.90, 0.81, 0.71), vVariety) * mix(0.88, 1.03, ${leftLight});
    vec4 look = vec4(0.0);
    lay(look, mix(${tea}, color, exp(-depth * 6.0)), 0.95 * exp(-depth * 5.0));
    gl_FragColor = look;
  }
`);

export const teaSurface = ({ map, height }) => painted(`
  uniform sampler2D map;
  void main() {
    vec3 color = texture2D(map, vec2(atan(vPoint.x, vPoint.z) / 6.28318 + 0.5, vPoint.y / ${float(height)})).rgb;
    color *= mix(0.88, 1.05, ${leftLight}) * (1.0 - 0.10 * smoothstep(${float(height - 0.16)}, ${float(height)}, vPoint.y));
    gl_FragColor = vec4(color, 1.0);
  }
`, { uniforms: { map: { value: map } } });
