import * as THREE from 'three';
import { physical, spotShadow } from '../kit.js';
import { blend, capsule, carve, ellipsoid, mix, ramp, reshape, sculptGeometry } from '../sculpt.js';
import { createVelvet, glslColor } from './velvet.js';

const BODY_CELL = 0.025;
const HEAD_CELL = 0.016;
const EYE_RADIUS = 0.14;
const LID_RADIUS = 0.0115;
const EYE_POS = [0.255, 0.032];
const HEAD_FLOOR = -0.275;
const SKULL = [0.58, 0.426, 0.45];
const EAR = { from: [0.285, 0.19], to: [0.486, 0.615], radius: 0.286, tipRadius: 0.061 };
const SCOOP = { from: [0.345, 0.26], to: [0.48, 0.575], radius: 0.177, tipRadius: 0.048 };

const COATS = {
  tabby: {
    name: 'tabby',
    base: '#6a5d52',
    stripe: '#14110f',
    warm: '#8a735c',
    white: '#f6f2eb',
    ear: '#f79f9c',
    earDeep: '#a75462',
    earBlur: 0.059,
    nose: '#e37678',
    mottle: 0.25,
    edgeShade: 0.44,
    sheen: [0.068, 0.068, 0.068],
    sheenTint: 0.403,
    warmth: [1, 1, 1],
    whiteWarmth: [1, 1, 1],
    pileWarmth: [1, 1, 1],
    stripeStrength: 0.92,
    bodyStripeStrength: 0.7,
    stripeFrequency: 21,
    stripeWobble: 1,
    wobbleScale: 4,
    sockLine: 0.918,
    tailTip: 1,
  },
  ginger: {
    name: 'ginger',
    base: '#e0a670',
    stripe: '#c17a45',
    warm: '#eec08d',
    white: '#fffaf3',
    ear: '#f4b7ae',
    earDeep: '#dc8d84',
    earBlur: 0.026,
    nose: '#e8837a',
    mottle: 0.12,
    edgeShade: 0.1,
    sheen: [0.26, 0.21, 0.15],
    sheenTint: 0.4,
    warmth: [0.40, 0.57, 0.76],
    whiteWarmth: [0.45, 0.54, 0.63],
    pileWarmth: [0.85, 1.1, 1.4],
    stripeStrength: 0.8,
    bodyStripeStrength: 0.6,
    stripeFrequency: 13,
    stripeWobble: 2.2,
    wobbleScale: 6.5,
    sockLine: 0.93,
    tailTip: 0.75,
  },
};

// Widths are shares of the full sculpted shape.
const BUILDS = {
  sturdy: { jaw: 0.80, crown: 0.87, chest: 0.81, hips: 0.71, back: 0.91, tail: 0.11 },
  slender: { jaw: 0.75, crown: 0.84, chest: 0.76, hips: 0.62, back: 0.86, tail: 0.095 },
};

// Behind the neck the body follows a curled spine.
const NECK = 0.22;
const SPINE_LENGTH = 1.38;
const ELBOW = [0.46, 0.28];

// Join the round base and tip along their common tangent for a smooth ear rim.
function cone(side, { from, to, radius, tipRadius }) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const length = Math.hypot(dx, dy);
  const slope = (radius - tipRadius) / length;
  const taper = Math.sqrt(1 - slope * slope);
  return (x, y, z) => {
    const px = side * x - from[0];
    const py = y - from[1];
    const along = (px * dx + py * dy) / length;
    const radial = Math.hypot((px * dy - py * dx) / length, z);
    const tangent = along * taper - radial * slope;
    if (tangent < 0) return Math.hypot(radial, along) - radius;
    if (tangent > length * taper) return Math.hypot(radial, along - length) - tipRadius;
    return radial * taper + along * slope - radius;
  };
}

const ear = (side) => {
  const shell = cone(side, EAR);
  const scoop = cone(side, SCOOP);
  return (x, y, z) => carve(shell(x, y, (z + 0.01) * 2.0) * 0.45, scoop(x, y, (z - 0.095) * 1.5) * 0.58, 0.045);
};

const glsl = (values) => `vec${values.length}(${values.map((value) => value.toFixed(4)).join(', ')})`;

// Mirror the main markings, then vary their edges on either side of the nose.
const foreheadStripes = `
  float front = smoothstep(-0.05, 0.245, vSkin.z);
  float x = halfFace.x + warp * 1.4;
  float y = halfFace.y + furEdge;

  // Taper the forehead stripes toward the nose and curve them over the head.
  float rise = smoothstep(0.105, 0.40, y);
  float stem = abs(x - (0.047 + 0.033 * rise));
  float fork = abs(x - (0.166 - 0.036 * rise));
  float center = 1.0 - smoothstep(0.002, 0.021 + 0.033 * rise, stem);
  float outer = 1.0 - smoothstep(0.004, 0.031 + 0.042 * rise, fork);
  float temple = 1.0 - smoothstep(0.004, 0.035 + rise * 0.013, abs(x - (0.26 + 0.37 * (y - 0.20))));
  float crown = max(center * smoothstep(0.13, 0.283, y), outer * smoothstep(0.125, 0.246, y));
  crown = max(crown, temple * smoothstep(0.184, 0.28, y) * 0.85);
`;

const tabbyFace = `
  ${foreheadStripes}
  // The upper cheek stripe starts at the outer corner of each eye.
  float sweep = x - 0.36;
  float wing = 1.0 - smoothstep(0.006, 0.04, abs(y - 0.072 + sweep * (0.31 + sweep * 1.95)));
  float bar = 1.0 - smoothstep(0.003, 0.035, abs(y + 0.004 + sweep * 0.62));
  float cheeks = max(wing, bar * 0.76) * smoothstep(0.34, 0.405, x) * (1.0 - smoothstep(0.47, 0.58, x));
  float tear = length(vec2(x - 0.116 + 0.28 * y, (y + 0.038) * 0.41));
  float liner = 1.0 - smoothstep(0.013, 0.039, tear);
  coat = mix(coat, stripeColor, max(max(crown, cheeks) * 0.94, liner) * front);

  // Leave the dark tear lines intact as the white spreads under both eyes.
  float bridge = 0.11 - 0.089 * smoothstep(-0.074, 0.212, halfFace.y);
  float blaze = (1.0 - smoothstep(bridge - 0.033, bridge + 0.028, halfFace.x + warp * 0.55))
    * (1.0 - smoothstep(0.05, 0.193, halfFace.y + warp));
  float underEye = y + 0.036 + 0.05 * smoothstep(0.12, 0.39, x);
  float whiteCheeks = (1.0 - smoothstep(-0.049, 0.045, underEye)) * smoothstep(0.14, 0.19, eyeDist);
  whiteCheeks *= 1.0 - smoothstep(0.50, 0.66, halfFace.x + warp);
  whiteness = max(blaze, whiteCheeks) * smoothstep(-0.14, 0.15, vSkin.z);
`;

const gingerFace = (coat) => `
  ${foreheadStripes}
  coat = mix(coat, stripeColor, crown * front * ${coat.stripeStrength.toFixed(2)});

  // A thin blaze opens into white cheeks just under the closed eyes.
  float blazeHalf = 0.012 + 0.088 * smoothstep(0.24, -0.06, vSkin.y) + warp;
  float blaze = (1.0 - smoothstep(-0.018, 0.018, halfFace.x - blazeHalf))
    * (1.0 - smoothstep(0.17, 0.27, vSkin.y + warp));
  float cheekLine = vSkin.y + furEdge + 0.075 + 0.075 * smoothstep(0.10, 0.52, halfFace.x)
    - 0.05 * smoothstep(0.16, 0.08, halfFace.x);
  float whiteCheeks = 1.0 - smoothstep(-0.022, 0.022, cheekLine);
  whiteness = max(blaze, whiteCheeks) * smoothstep(-0.10, 0.12, vSkin.z);
`;

const faceMarkings = (coat, asleep) => `
  vec2 halfFace = vec2(abs(vSkin.x), vSkin.y);
  float eyeDist = length(halfFace - ${glsl(EYE_POS)});
  float warp = furEdge * 0.65;

  ${coat.name === 'tabby' ? tabbyFace : gingerFace(coat)}
  ${asleep ? '' : `
  furClear = (1.0 - smoothstep(${(EYE_RADIUS * 0.88).toFixed(4)}, ${EYE_RADIUS.toFixed(4)}, eyeDist))
    * smoothstep(0.16, 0.30, vSkin.z);`}

  // Fade from rosy suede to fur along the rim.
  vec2 earAxis = ${glsl(SCOOP.to.map((value, axis) => value - SCOOP.from[axis]))};
  float alongEar = clamp(dot(halfFace - ${glsl(SCOOP.from)}, earAxis) / dot(earAxis, earAxis), 0.0, 1.0);
  float lining = length(halfFace - ${glsl(SCOOP.from)} - earAxis * alongEar)
    - mix(${(SCOOP.radius * 0.90).toFixed(4)}, ${(SCOOP.tipRadius * 0.72).toFixed(4)}, alongEar);
  float aboveSkull = length(vSkin / ${glsl(SKULL)}) - 1.0;
  earZone = (1.0 - smoothstep(-${coat.earBlur.toFixed(3)}, 0.008, lining + warp * 0.5))
    * smoothstep(-0.082, -0.04, vSkin.z) * (1.0 - smoothstep(0.07, 0.13, vSkin.z))
    * smoothstep(0.032, 0.22, aboveSkull);
  // Recessed ear folds catch less of the edge light.
  float recess = (1.0 - smoothstep(0.0, 0.065, lining)) * (1.0 - smoothstep(0.095, 0.20, vSkin.z));
  edgeLight *= 1.0 - 0.89 * recess;
  vec3 innerPink = mix(${glslColor(coat.earDeep)}, ${glslColor(coat.ear)}, smoothstep(0.16, 0.92, alongEar));
  coat = mix(coat, innerPink, earZone);
  whiteness *= (1.0 - earZone);
`;

const bodyMarkings = (coat) => `
  float bodyWarp = (fbm3(vSkin * ${coat.wobbleScale.toFixed(1)} + vec3(1.2, 0.4, 3.1)) - 0.5) * ${coat.stripeWobble.toFixed(1)};
  float spineStripe = (1.0 - smoothstep(0.06, 0.22, abs(vSkin.x) + furEdge)) * smoothstep(0.50, 0.76, vSkin.y);
  float bands = vSkin.z * ${coat.stripeFrequency.toFixed(1)} + vSkin.y * 4.5 + abs(vSkin.x) * 3.8 + bodyWarp;
  float archStripes = smoothstep(0.18, 0.88, sin(bands));
  float backMask = smoothstep(0.30, 0.54, vSkin.y) * (1.0 - smoothstep(0.32, 0.56, vSkin.z));
  float haunchMask = (1.0 - smoothstep(-0.52, -0.22, vSkin.z)) * smoothstep(0.18, 0.40, vSkin.y);
  float bodyTabby = clamp(max(archStripes * max(backMask, haunchMask), spineStripe * 0.72), 0.0, 1.0)
    * ${coat.bodyStripeStrength.toFixed(2)};
  coat = mix(coat, stripeColor, bodyTabby);

  // Soften the shadow of the head across the shoulders and wrists.
  float fromHead = length((vSkin - vec3(0.0, 0.28, 0.53)) / vec3(0.64, 0.45, 0.46));
  contact *= mix(0.43, 1.0, smoothstep(0.92, 1.49, fromHead));

  // White socks and chest
  float sockLine = ${coat.sockLine.toFixed(3)} + furEdge + vSkin.y * 0.45;
  float whitePaws = smoothstep(sockLine, sockLine + 0.065, vSkin.z) * (1.0 - smoothstep(0.24, 0.36, vSkin.y + furEdge * 0.4));
  float chestBib = (1.0 - smoothstep(0.18, 0.29, abs(vSkin.x) + furEdge))
    * smoothstep(0.18, 0.44, vSkin.z) * (1.0 - smoothstep(0.46, 0.62, vSkin.y));
  whiteness = max(whitePaws, chestBib);
`;

const tailMarkings = (coat) => `
  float along = vAlong;
  float ringWave = sin(along * 22.0 + furEdge * 22.0);
  float rings = smoothstep(0.12, 0.84, ringWave) * (0.45 + 0.55 * smoothstep(0.0, 0.32, along));
  float darkTip = smoothstep(0.76, 0.96, along) * ${coat.tailTip.toFixed(2)};
  coat = mix(coat, stripeColor, max(rings, darkTip) * ${coat.stripeStrength.toFixed(2)});
  whiteness = 0.0;
`;

const skull = blend([
  [ellipsoid(0, 0, 0, ...SKULL), 0.01],
  [ellipsoid(0.26, -0.10, 0.08, 0.36, 0.26, 0.35), 0.21],
  [ellipsoid(-0.26, -0.10, 0.08, 0.36, 0.26, 0.35), 0.21],
  [ellipsoid(0, -0.125, 0.30, 0.21, 0.13, 0.12), 0.17],
  [ear(1), 0.118],
  [ear(-1), 0.118],
]);
// Round the transition from the cheeks to the flat underside of the chin.
const headShape = (x, y, z) => carve(skull(x, y, z), y - HEAD_FLOOR, 0.10);

const paw = (side) => blend([
  [ellipsoid(side * 0.482, 0.078, 0.90, 0.166, 0.13, 0.193), 0.035],
  [ellipsoid(side * 0.39, 0.07, 1.00, 0.064, 0.085, 0.105), 0.04],
  [ellipsoid(side * 0.482, 0.07, 1.019, 0.069, 0.093, 0.109), 0.04],
  [ellipsoid(side * 0.574, 0.07, 1.00, 0.064, 0.085, 0.105), 0.04],
]);

const bodyShape = blend([
  [ellipsoid(0, 0.32, -0.21, 0.60, 0.35, 0.76), 0.01],
  [ellipsoid(0, 0.345, -0.57, 0.665, 0.375, 0.59), 0.20],
  [capsule([0.44, 0.29, 0.05], [0.49, 0.16, 0.42], 0.21, 0.175), 0.14],
  [capsule([-0.44, 0.29, 0.05], [-0.49, 0.16, 0.42], 0.21, 0.175), 0.14],
  [capsule([0.49, 0.16, 0.40], [0.48, 0.085, 0.84], 0.17, 0.137), 0.10],
  [capsule([-0.49, 0.16, 0.40], [-0.48, 0.085, 0.84], 0.17, 0.137), 0.10],
  [paw(1), 0.065],
  [paw(-1), 0.065],
], 0.002);

const once = (create) => {
  let result;
  return () => (result ??= create());
};

const headGeometry = once(() => sculptGeometry(headShape, {
  min: [-0.76, -0.32, -0.54], max: [0.76, 0.72, 0.58], cell: HEAD_CELL,
}));

const bodyGeometry = once(() => sculptGeometry(bodyShape, {
  min: [-0.75, -0.04, -1.25], max: [0.75, 0.90, 1.18], cell: BODY_CELL,
}));

const bendHead = ({ jaw, crown }) => (point) => (
  point.setX(point.x * mix(jaw, crown, ramp(-0.25, 0.30, point.y)))
);

// Swing a front leg toward the chin, more the further down the leg.
function foldLeg(point, amount) {
  const side = Math.sign(point.x) || 1;
  const x = point.x - side * ELBOW[0];
  const z = point.z - ELBOW[1];
  const angle = -side * amount * ramp(0.2, 0.62, point.z) * ramp(0.08, 0.32, Math.abs(point.x));
  point.x = side * ELBOW[0] + Math.cos(angle) * x + Math.sin(angle) * z;
  point.z = ELBOW[1] + Math.cos(angle) * z - Math.sin(angle) * x;
}

const poseBody = ({ hips, chest, back }, { curl, stretch, rise, legs }) => (point) => {
  const front = ramp(-0.35, 0.45, point.z);
  const shoulders = 1 + rise * (1 - ramp(0.45, 0.72, point.z));
  point.set(point.x * mix(hips, chest, front), point.y * mix(back, shoulders, front), point.z);
  foldLeg(point, point.x < 0 ? legs[0] : legs[1]);
  const radius = SPINE_LENGTH / curl;
  const turn = Math.max(0, NECK - point.z) * stretch / radius;
  if (!turn) return point;
  const reach = radius - point.x;
  return point.set(radius - Math.cos(turn) * reach, point.y, NECK - Math.sin(turn) * reach);
};

function onFace(x, y) {
  let z = 1;
  for (let i = 0; i < 60; i++) {
    const distance = headShape(x, y, z);
    if (distance < 0.0005) break;
    z -= distance * 0.8;
  }
  return new THREE.Vector3(x, y, z);
}

const strand = (points, radius, material) => new THREE.Mesh(
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, radius, 8), material,
);
const ball = (radius, material) => new THREE.Mesh(new THREE.SphereGeometry(radius, 40, 24), material);

// Continue the tail curve into a hemisphere to round off the tip.
function buildSmoothTailGeometry(points, radiusFrom, radiusTo) {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = 44;
  const radSegs = 24;
  const capRings = 8;
  const frames = curve.computeFrenetFrames(segs, false);
  const positions = [];
  const skin = [];
  const indices = [];
  const v = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const center = curve.getPointAt(t);
    const radius = mix(radiusFrom, radiusTo, t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j <= radSegs; j++) {
      const a = (j / radSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      v.copy(center).addScaledVector(N, radius * ca).addScaledVector(B, radius * sa);
      positions.push(v.x, v.y, v.z);
      skin.push(v.x, v.y, v.z, t);
    }
  }

  const endCenter = curve.getPointAt(1);
  const endT = frames.tangents[segs];
  const endN = frames.normals[segs];
  const endB = frames.binormals[segs];
  for (let k = 1; k <= capRings; k++) {
    const phi = (k / capRings) * (Math.PI / 2);
    const ringR = radiusTo * Math.cos(phi);
    const forward = radiusTo * Math.sin(phi);
    for (let j = 0; j <= radSegs; j++) {
      const a = (j / radSegs) * Math.PI * 2;
      v.copy(endCenter)
        .addScaledVector(endT, forward)
        .addScaledVector(endN, ringR * Math.cos(a))
        .addScaledVector(endB, ringR * Math.sin(a));
      positions.push(v.x, v.y, v.z);
      skin.push(v.x, v.y, v.z, 1);
    }
  }

  const totalRings = segs + capRings;
  const stride = radSegs + 1;
  for (let i = 0; i < totalRings; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * stride + j;
      const b = a + stride;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, d, b, d, c, b);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('skin', new THREE.Float32BufferAttribute(skin, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Paint the iris in local x/y on a shallow dome. Both eyes share the same
// gaze so the pupils move together while the highlights stay on the glass.
function eyeMaterial(gaze, blink) {
  return new THREE.ShaderMaterial({
    uniforms: { gaze: { value: gaze }, blink },
    vertexShader: `
      varying vec2 vEye;
      void main() {
        vEye = position.xy / ${EYE_RADIUS.toFixed(4)};
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec2 gaze;
      uniform float blink;
      varying vec2 vEye;

      float disk(vec2 p) {
        float d = length(p);
        float edge = max(fwidth(d) * 0.52, 0.005);
        return 1.0 - smoothstep(1.0 - edge, 1.0 + edge, d);
      }

      void main() {
        float radius = length(vEye);
        float light = 1.0 - smoothstep(-0.4, 0.97, vEye.y);
        vec2 fromPupil = (vEye - gaze) / vec2(0.508, 0.691);
        float pastPupil = max(length(fromPupil) - 1.0, 0.0) * 0.6;
        float towardRim = pastPupil / max(pastPupil + 1.0 - radius, 0.001);
        vec3 green = mix(${glslColor('#5b833f')}, ${glslColor('#8fb657')}, light);
        vec3 yellow = mix(${glslColor('#d9b42e')}, ${glslColor('#f6dd62')}, light);
        vec3 iris = mix(green, yellow, smoothstep(0.24, 0.88, towardRim));
        iris = mix(iris, ${glslColor('#a8741a')}, smoothstep(0.72, 1.0, radius) * 0.42);
        iris *= 1.0 - smoothstep(0.88, 0.986, radius) * 0.99;

        vec3 pupil = mix(${glslColor('#09080c')}, ${glslColor('#2b2931')}, smoothstep(0.0, 0.85, vEye.y));
        vec3 eye = mix(iris, pupil, disk(fromPupil));
        float glint = disk((vEye - vec2(-0.29, 0.48) - gaze * 0.38) / vec2(0.108, 0.127));
        // Two curved lids close over the iris without distorting the pupil.
        float crease = (vEye.x * vEye.x - 1.0) * 0.20;
        float gap = abs(vEye.y - crease * blink);
        float lid = smoothstep(1.0 - blink, 1.045 - blink, gap);
        if (lid >= 1.0) discard;
        eye = mix(eye, vec3(1.0), glint);
        gl_FragColor = vec4(mix(eye, vec3(0.003), max(lid, smoothstep(0.84, 0.99, blink))), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

function createOpenEye(side, material, place) {
  const eye = ball(EYE_RADIUS, material);
  eye.position.copy(place(side * EYE_POS[0], EYE_POS[1], 0.006));
  eye.rotation.set(-0.16, 0.080 + side * 0.18, 0);
  eye.scale.z = 0.60;
  return eye;
}

function createClosedEye(side, material, place) {
  const points = [-1, -0.55, 0, 0.55, 1].map((t) => (
    place(side * EYE_POS[0] + t * 0.115, EYE_POS[1] - 0.023 - (1 - t * t) * 0.042, 0.012)
  ));
  const lid = strand(points, LID_RADIUS, material);
  for (const point of [points[0], points.at(-1)]) {
    const end = new THREE.Mesh(new THREE.SphereGeometry(LID_RADIUS, 10, 8), material);
    end.position.copy(point);
    lid.add(end);
  }
  return lid;
}

function createFace(coat, asleep, outerCheek, bend) {
  const group = new THREE.Group();
  const place = (x, y, lift = 0) => {
    const point = bend(onFace(x, y));
    return point.setZ(point.z + lift);
  };
  const blink = { value: 0 };
  const gaze = new THREE.Vector2();
  const material = asleep ? physical({ color: '#2b170f', roughness: 0.85 }) : eyeMaterial(gaze, blink);
  const whisker = new THREE.MeshBasicMaterial({
    color: '#e2dbd7', vertexColors: true, transparent: true, opacity: 0.54, depthWrite: false, toneMapped: false,
  });

  const nose = ball(0.029, physical({ color: coat.nose, roughness: 0.56 }));
  const vertices = nose.geometry.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    vertices.setX(i, vertices.getX(i) * (1 + vertices.getY(i) * 17));
  }
  nose.geometry.computeVertexNormals();
  nose.scale.set(1.34, 0.85, 0.58);
  nose.position.copy(place(0, -0.126, 0.014));
  group.add(nose);

  for (const side of [1, -1]) {
    if (asleep) {
      group.add(createClosedEye(side, material, place));
    } else {
      group.add(createOpenEye(side, material, place));
    }
    for (const spread of [-0.024, 0.016]) {
      const root = place(side * 0.344, -0.104 + spread);
      const outer = side === outerCheek;
      const reach = outer ? 0.83 : 0.586;
      const arch = outer ? 0.075 : 0.048;
      const hair = strand([
        root,
        bend(new THREE.Vector3(side * (0.345 + reach) * 0.5, -0.105 + arch + spread * 1.8, root.z + 0.043)),
        bend(new THREE.Vector3(side * reach, -0.06 + spread * 3.1, root.z - 0.012)),
      ], 0.0026, whisker);
      // Fade toward the tip of the whisker.
      const { position, uv } = hair.geometry.attributes;
      const tint = new Float32Array(position.count * 4).fill(1);
      for (let i = 0; i < position.count; i++) {
        tint[i * 4 + 3] = 1 - uv.getX(i) ** 2;
      }
      hair.geometry.setAttribute('color', new THREE.BufferAttribute(tint, 4));
      hair.renderOrder = 2;
      group.add(hair);
    }
  }
  return { group, blink, gaze };
}

function createTail(coat, path, radius, neighbors) {
  const points = path.map((point) => new THREE.Vector3(...point));
  const root = points[0].clone();
  const curvePoints = points.map((point) => point.sub(root));
  const geometry = buildSmoothTailGeometry(curvePoints, radius * 0.92, radius * 1.06);
  const tail = createVelvet(geometry, coat, { markings: tailMarkings(coat), ao: 0.34, neighbors });
  tail.group.position.copy(root);
  return tail;
}

function createShadow(build, bend, headAt) {
  const under = (x, z, radius) => {
    const spot = bend(new THREE.Vector3(x, 0, z));
    return [spot.x, spot.z, radius];
  };
  const spots = [-0.2, 0, 0.2].map((x) => [headAt[0] + x, headAt[2] + 0.12, 0.24]);
  for (let z = -0.7; z <= 0.3; z += 0.1) spots.push(under(0, z, 0.6 * build.hips));
  for (let z = 0.4; z <= 0.96; z += 0.08) spots.push(under(-0.48, z, 0.14), under(0.48, z, 0.14));
  return spotShadow(spots, 0.55);
}

export function createCat({ coat: coatName, build: buildName, asleep, outerCheek, pose }) {
  const coat = COATS[coatName];
  const build = BUILDS[buildName];
  const bend = poseBody(build, pose);
  const { at: headAt, turn: headTurn } = pose.head;
  const neighbors = { value: [] };
  const group = new THREE.Group();
  const torso = new THREE.Group();
  const head = new THREE.Group();
  const bodyFur = createVelvet(reshape(bodyGeometry(), bend), coat, {
    markings: bodyMarkings(coat), neighbors,
  });
  const headFur = createVelvet(reshape(headGeometry(), bendHead(build)), coat, {
    markings: faceMarkings(coat, asleep), ao: 0.30, neighbors,
  });
  const tailFur = createTail(coat, pose.tail, build.tail, neighbors);
  const face = createFace(coat, asleep, outerCheek, bendHead(build));
  head.position.set(...headAt);
  head.add(headFur.group, face.group);
  torso.position.set(pose.at[0], 0, pose.at[1]);
  torso.rotation.y = pose.turn;
  torso.add(bodyFur.group, head, createShadow(build, bend, headAt));
  group.add(torso, tailFur.group);

  // Balls that stand in for this cat when it shades the other one.
  const bulk = () => {
    const scale = group.getWorldScale(new THREE.Vector3()).x;
    const ball = (part, center, radius) => (
      new THREE.Vector4(...part.localToWorld(center), radius * scale)
    );
    return [
      ball(head, new THREE.Vector3(0, 0.02, 0), 0.42),
      ...[0.1, -0.25, -0.6, -0.9].map((z) => ball(torso, bend(new THREE.Vector3(0, 0, z)).setY(0.3), 0.36)),
    ];
  };
  const setBlink = (amount) => {
    face.blink.value = amount;
  };
  const lookAt = (pointer) => {
    // Resting gaze is slightly left, so there is more room to look right.
    face.gaze.set(-0.23 + pointer.x * (pointer.x > 0 ? 0.47 : 0.19), 0.085 - pointer.y * 0.19);
  };
  return {
    group,
    body: bodyFur.group,
    tail: tailFur.group,
    head,
    headHeight: headAt[1],
    headTurn,
    velvets: [bodyFur, headFur, tailFur],
    neighbors,
    bulk,
    setBlink,
    lookAt,
  };
}
