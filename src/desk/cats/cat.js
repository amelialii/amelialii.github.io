import * as THREE from 'three';
import { canvasTexture, contactShadow, physical, verticalGradient } from '../kit.js';
import { blend, capsule, ellipsoid, mix, ramp, sculptGeometry } from './sculpt.js';
import { createVelvet, glslColor } from './velvet.js';

const BODY_CELL = 0.022;
const HEAD_CELL = 0.0125;
const TAIL_RADIUS = 0.125;
const TAIL_SEGMENTS = 32;
const EYE_RADIUS = 0.175;
const EYE_SUNK = 0.138;
const LID_OPEN = -0.75;
const SKULL = [0.56, 0.42, 0.45];
const EAR = { from: [0.29, 0.18], to: [0.5, 0.78], radius: 0.31, tipRadius: 0.055 };
const SCOOP = { from: [0.32, 0.3], to: [0.475, 0.7], radius: 0.2, tipRadius: 0.028 };
const MUZZLE = { y: -0.26, width: 0.33, height: 0.17 };

const COATS = {
  tuxedo: { base: '#151312', white: '#fbf7f0', ear: '#e8a3a0', nose: '#e8a09b', eye: '#d3dc4a', eyeRim: '#97a82c' },
  ginger: { base: '#dd7f2a', white: '#fffaf2', ear: '#f6b9ad', nose: '#ee9f94', eye: '#e6c043', eyeRim: '#b98a26' },
};

const TAILS = {
  up: [[0.3, 0.22, -1.2], [0.66, 0.26, -1.34], [0.86, 0.62, -1.3], [0.84, 1.02, -1.18]],
  curl: [[0.35, 0.15, -1.15], [0.66, 0.14, -0.85], [0.7, 0.13, -0.3], [0.6, 0.13, 0.15]],
};

const NO_WHITE = '#000000';
const shade = new THREE.Color();

const carve = (solid, hole, softness) => {
  const overlap = Math.max(softness - Math.abs(solid + hole), 0) / softness;
  return Math.max(solid, -hole) + overlap * overlap * softness * 0.25;
};

const cone = (side, { from, to, radius, tipRadius }) => (
  capsule([side * from[0], from[1], 0], [side * to[0], to[1], 0], radius, tipRadius)
);

const ear = (side) => {
  const shell = cone(side, EAR);
  const scoop = cone(side, SCOOP);
  return (x, y, z) => carve(shell(x, y, (z + 0.04) * 2.4) * 0.45, scoop(x, y, (z - 0.058) * 1.5) * 0.6, 0.035);
};

const glsl = (values) => `vec${values.length}(${values.map((value) => value.toFixed(4)).join(', ')})`;

const faceMarkings = (earLining) => `
  vec2 halfFace = vec2(abs(vSkin.x), vSkin.y);
  vec2 earAxis = ${glsl(SCOOP.to.map((value, axis) => value - SCOOP.from[axis]))};
  float alongEar = clamp(dot(halfFace - ${glsl(SCOOP.from)}, earAxis) / dot(earAxis, earAxis), 0., 1.);
  float lining = length(halfFace - ${glsl(SCOOP.from)} - earAxis * alongEar)
    - mix(${(SCOOP.radius * 0.86).toFixed(4)}, ${(SCOOP.tipRadius * 0.6).toFixed(4)}, alongEar);
  float aboveSkull = length(vSkin / ${glsl(SKULL)}) - 1.;
  coat = mix(coat, ${glslColor(earLining)},
    (1. - smoothstep(-.035, .005, lining)) * smoothstep(-.1, -.07, vSkin.z) * (1. - smoothstep(.04, .09, vSkin.z))
      * smoothstep(.03, .12, aboveSkull));
  float blazeWidth = .03 + .2 * (1. - smoothstep(-.16, 0., vSkin.y));
  float blaze = (1. - smoothstep(-.012, .012, halfFace.x - blazeWidth)) * (1. - smoothstep(.2, .34, vSkin.y));
  float muzzle = 1. - smoothstep(.94, 1.06, length(
    vec2(vSkin.x / ${MUZZLE.width.toFixed(4)}, (vSkin.y - ${MUZZLE.y.toFixed(4)}) / ${MUZZLE.height.toFixed(4)})
  ));
  whiteness = max(blaze, muzzle) * smoothstep(0., .16, vSkin.z);`;

const headShape = blend([
  [ellipsoid(0, 0, 0, ...SKULL), 0.01],
  [ellipsoid(0.25, -0.11, 0.06, 0.33, 0.29, 0.36), 0.22],
  [ellipsoid(-0.25, -0.11, 0.06, 0.33, 0.29, 0.36), 0.22],
  [ellipsoid(0, -0.15, 0.33, 0.2, 0.13, 0.15), 0.16],
  [ear(1), 0.05],
  [ear(-1), 0.05],
]);

const bodyShape = blend([
  [ellipsoid(0, 0.42, -0.3, 0.55, 0.45, 0.8), 0.01],
  [ellipsoid(0, 0.5, -0.82, 0.6, 0.5, 0.52), 0.25],
  [capsule([0.37, 0.12, 0.3], [0.39, 0.105, 1.02], 0.14, 0.125), 0.12],
  [capsule([-0.37, 0.12, 0.3], [-0.39, 0.105, 1.02], 0.14, 0.125), 0.12],
], 0.004);

const paintPaws = (x, y, z) => `#${shade.setScalar(ramp(0.62, 0.74, z) * ramp(0.36, 0.28, y)).getHexString()}`;

const once = (create) => {
  let result;
  return () => (result ??= create());
};

const headGeometry = once(() => sculptGeometry(headShape, {
  min: [-0.7, -0.48, -0.56], max: [0.7, 0.9, 0.6], cell: HEAD_CELL, paint: () => NO_WHITE,
}));

const bodyGeometry = once(() => sculptGeometry(bodyShape, {
  min: [-0.72, -0.02, -1.42], max: [0.72, 1.06, 1.2], cell: BODY_CELL, paint: paintPaws,
}));

function onFace(x, y) {
  let z = 1;
  for (let i = 0; i < 60; i++) {
    const distance = headShape(x, y, z);
    if (distance < 0.0005) break;
    z -= distance * 0.8;
  }
  return new THREE.Vector3(x, y, z);
}

const lift = (point, amount) => point.setZ(point.z + amount);
const strand = (points, radius, material) => new THREE.Mesh(
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, radius, 8), material,
);
const ball = (radius, material, ...arc) => new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 32, ...arc), material);

function createOpenEye(side, coat) {
  const eye = new THREE.Group();
  const gaze = new THREE.Group();
  const cap = (angle) => [0, Math.PI * 2, 0, angle];
  const flat = (options) => new THREE.MeshBasicMaterial({ toneMapped: false, ...options });
  const irisColors = canvasTexture(4, 64, (context, w, h) => {
    context.fillStyle = verticalGradient(context, h, [[0, coat.eye], [0.5, coat.eye], [0.82, coat.eyeRim]]);
    context.fillRect(0, 0, w, h);
  });
  const iris = ball(EYE_RADIUS + 0.0015, flat({ map: irisColors }), ...cap(0.8));
  const pupil = ball(EYE_RADIUS + 0.003, flat({ color: '#0c0909' }), ...cap(0.37));
  iris.rotation.x = Math.PI / 2;
  pupil.rotation.x = Math.PI / 2;
  gaze.add(iris, pupil);
  const sparkle = ball(0.02, flat({ color: '#fff' }));
  sparkle.position.set(-0.038, 0.042, EYE_RADIUS - 0.004);
  const lid = ball(
    EYE_RADIUS + 0.006, physical({ color: coat.base, roughness: 1, side: THREE.DoubleSide }), ...cap(Math.PI / 2),
  );
  lid.rotation.x = LID_OPEN;
  lid.visible = false;
  eye.add(ball(EYE_RADIUS, flat({ color: coat.eyeRim })), gaze, sparkle, lid);
  eye.position.copy(lift(onFace(side * 0.235, 0.03), -EYE_SUNK));
  eye.rotation.y = side * 0.26;
  return { eye, lid, gaze };
}

function createClosedEye(side, material) {
  const points = [-1, -0.55, 0, 0.55, 1].map((t) => (
    lift(onFace(side * 0.235 + t * 0.088, 0.045 - (1 - t * t) * 0.045), 0.004)
  ));
  return strand(points, 0.0095, material);
}

function createFace(coat, asleep) {
  const group = new THREE.Group();
  const lids = [];
  const gazes = [];
  const ink = physical({ color: '#2a1f1c', roughness: 0.4 });
  const whisker = physical({ color: '#f4f0ea', roughness: 0.5 });
  const nose = ball(0.03, physical({ color: coat.nose, roughness: 0.3, clearcoat: 0.5 }));
  nose.scale.set(1.3, 0.8, 0.7);
  nose.position.copy(lift(onFace(0, -0.115), 0.002));
  group.add(nose);

  for (const side of [1, -1]) {
    if (asleep) {
      group.add(createClosedEye(side, ink));
    } else {
      const { eye, lid, gaze } = createOpenEye(side, coat);
      lids.push(lid);
      gazes.push(gaze);
      group.add(eye);
    }
    for (const spread of [-0.02, 0.025]) {
      const root = onFace(side * 0.3, -0.17 + spread);
      group.add(strand([
        root,
        new THREE.Vector3(side * 0.52, -0.17 + spread * 2.4, root.z + 0.01),
        new THREE.Vector3(side * 0.72, -0.23 + spread * 4.4, root.z - 0.1),
      ], 0.0028, whisker));
    }
  }
  return { group, lids, gazes };
}

function createTail(side, coat, path) {
  const root = new THREE.Vector3(side * path[0][0], path[0][1], path[0][2]);
  const curve = path.map(([x, y, z]) => new THREE.Vector3(side * x, y, z).sub(root));
  const points = new THREE.CatmullRomCurve3(curve).getPoints(TAIL_SEGMENTS);
  const radiusAt = (i) => mix(TAIL_RADIUS, TAIL_RADIUS * 0.9, i / TAIL_SEGMENTS);
  const shape = blend(points.slice(1).map((point, i) => (
    [capsule(points[i].toArray(), point.toArray(), radiusAt(i), radiusAt(i + 1)), 0.03]
  )));
  const bounds = new THREE.Box3().setFromPoints(points).expandByScalar(TAIL_RADIUS * 1.5);
  const tail = createVelvet(sculptGeometry(shape, {
    min: bounds.min.toArray(), max: bounds.max.toArray(), cell: BODY_CELL, paint: () => NO_WHITE,
  }), coat);
  tail.position.copy(root);
  return tail;
}

export function createCat({ coat: coatName, side, asleep, headAt, tail: tailName }) {
  const coat = COATS[coatName];
  const group = new THREE.Group();
  const head = new THREE.Group();
  const body = createVelvet(bodyGeometry(), coat);
  const tail = createTail(side, coat, TAILS[tailName]);
  const face = createFace(coat, asleep);
  const shadow = contactShadow(0.95, 2.1, 0.47, 0.55);
  shadow.position.z = -0.22;
  head.position.set(...headAt);
  head.add(createVelvet(headGeometry(), { ...coat, markings: faceMarkings(coat.ear) }), face.group);
  group.add(body, tail, head, shadow);

  const setBlink = (amount) => {
    face.lids.forEach((lid) => {
      lid.visible = amount > 0.01;
      lid.rotation.x = LID_OPEN + amount * 1.75;
    });
    face.gazes.forEach((gaze) => { gaze.visible = amount < 0.5; });
  };
  const lookAt = (pointer) => {
    face.gazes.forEach((gaze) => gaze.rotation.set(pointer.y * 0.14, pointer.x * 0.2, 0));
  };
  return { group, body, tail, head, headHeight: headAt[1], setBlink, lookAt };
}
