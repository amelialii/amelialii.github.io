import * as THREE from 'three';
import { physical } from '../kit.js';
import { createFurry, FUR_LENGTH } from './fur.js';
import { blend, capsule, clamp01, ellipsoid, mix, ramp, sculptGeometry } from './sculpt.js';

const BODY_CELL = 0.022;
const HEAD_CELL = 0.0165;
const HEAD_SCALE = 1.04;
const EYE_SCALE = 0.88;
const TAIL_RADIUS = 0.1;
const TAIL_SEGMENTS = 32;
const LID_OPEN = -1.05;

const COATS = {
  tuxedo: { stripes: 0, base: '#1b1817', dark: '#121010', white: '#fbf6ee', ear: '#d99c94', nose: '#e2928c', eye: '#8fae4e' },
  ginger: { stripes: 0.3, base: '#e08b38', dark: '#c4712a', white: '#fffaf1', ear: '#f3b7a8', nose: '#ea9a8e', eye: '#7f9c86' },
};

const from = new THREE.Color();
const to = new THREE.Color();
const dye = (a, b, amount) => `#${from.set(a).lerp(to.set(b), clamp01(amount)).getHexString()}`;

const ear = (side) => {
  const cone = capsule([side * 0.28, 0.24, 0], [side * 0.37, 0.56, 0], 0.205, 0.055);
  return (x, y, z) => cone(x, y, (z - 0.02) * 1.9) * 0.62;
};

const headShape = blend([
  [ellipsoid(0, 0, 0, 0.52, 0.45, 0.46), 0.01],
  [ellipsoid(0.2, -0.12, 0.1, 0.27, 0.22, 0.28), 0.15],
  [ellipsoid(-0.2, -0.12, 0.1, 0.27, 0.22, 0.28), 0.15],
  [ellipsoid(0.075, -0.14, 0.4, 0.115, 0.085, 0.1), 0.1],
  [ellipsoid(-0.075, -0.14, 0.4, 0.115, 0.085, 0.1), 0.1],
  [ear(1), 0.07],
  [ear(-1), 0.07],
]);

const bodyShape = blend([
  [ellipsoid(0, 0.4, -0.1, 0.5, 0.42, 0.7), 0.01],
  [ellipsoid(0, 0.42, 0.35, 0.4, 0.36, 0.36), 0.2],
  [ellipsoid(0.33, 0.28, -0.42, 0.25, 0.27, 0.3), 0.15],
  [ellipsoid(-0.33, 0.28, -0.42, 0.25, 0.27, 0.3), 0.15],
  [ellipsoid(0.17, 0.09, 0.62, 0.13, 0.1, 0.17), 0.07],
  [ellipsoid(-0.17, 0.09, 0.62, 0.13, 0.1, 0.17), 0.07],
], 0.004);

const paintHead = (coat) => (x, y, z) => {
  const ax = Math.abs(x);
  let color = coat.base;
  if (z > -0.3 && y > 0.12) {
    color = dye(color, coat.dark, ramp(0.2, 0.9, Math.cos(ax * 38)) * ramp(0.14, 0.24, y) * ramp(0.3, 0.22, ax) * coat.stripes);
  }
  if (z < 0.3) color = dye(color, coat.dark, ramp(0.2, 0.9, Math.sin(z * 22 + 1)) * coat.stripes);
  const innerEar = ramp(0.035, 0.01, Math.abs(ax - 0.3 - (y - 0.42) * 0.16) - 0.085 * clamp01((0.66 - y) / 0.28))
    * ramp(0.36, 0.44, y) * ramp(0, 0.05, z);
  const blazeWidth = 0.035 + 0.2 * ramp(0.13, -0.12, y);
  const blaze = ramp(0.02, -0.02, ax - blazeWidth) * ramp(0.36, 0.26, y) * ramp(0.05, 0.2, z);
  const jaw = ramp(-0.12, -0.2, y - ax * 0.12) * ramp(-0.1, 0.1, z);
  return dye(dye(color, coat.ear, innerEar), coat.white, Math.max(blaze, jaw));
};

const paintBody = (coat) => (x, y, z) => {
  const stripes = dye(coat.base, coat.dark, ramp(0.1, 0.9, Math.sin(z * 17 + Math.abs(x) * 3)) * coat.stripes);
  const chest = ramp(0.36, 0.5, z) * ramp(0.62, 0.4, y + Math.abs(x) * 0.5);
  return dye(stripes, coat.white, Math.max(chest, ramp(0.5, 0.56, z)));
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

const lift = (point, amount) => point.setZ(point.z + amount);
const strand = (points, radius, material) => new THREE.Mesh(
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 20, radius, 8), material,
);
const ball = (radius, material, ...arc) => new THREE.Mesh(new THREE.SphereGeometry(radius, 36, 28, ...arc), material);

function createOpenEye(side, coat) {
  const eye = new THREE.Group();
  const pupilAndIris = new THREE.Group();
  const cap = (angle) => [0, Math.PI * 2, 0, angle];
  const iris = ball(0.1195, physical({ color: coat.eye, roughness: 0.35 }), ...cap(1.02));
  const pupil = ball(0.121, physical({ color: '#120c0a', roughness: 0.3 }), ...cap(0.68));
  iris.rotation.x = Math.PI / 2;
  pupil.rotation.x = Math.PI / 2;
  pupilAndIris.add(iris, pupil);
  const white = new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false });
  const sparkle = ball(0.026, white);
  sparkle.position.set(-0.035, 0.05, 0.108);
  const smallSparkle = ball(0.013, white);
  smallSparkle.position.set(0.04, -0.035, 0.11);
  const lid = ball(
    0.127, physical({ color: coat.base, roughness: 0.8, side: THREE.DoubleSide }), ...cap(Math.PI / 2),
  );
  lid.rotation.x = LID_OPEN;
  eye.add(ball(0.118, physical({ color: '#2a1d18', roughness: 0.35 })), pupilAndIris, sparkle, smallSparkle, lid);
  eye.position.copy(lift(onFace(side * 0.2, 0.035), FUR_LENGTH - 0.05));
  eye.rotation.y = side * 0.33;
  eye.scale.set(EYE_SCALE, EYE_SCALE * 1.12, EYE_SCALE * 0.75);
  return { eye, lid, gaze: pupilAndIris };
}

function createClosedEye(side, material) {
  const points = [-1, -0.55, 0, 0.55, 1].map((t) => (
    lift(onFace(side * 0.205 + t * 0.068, -(1 - t * t) * 0.042), 0.002 + FUR_LENGTH * 0.75)
  ));
  return strand(points, 0.0105, material);
}

function createFace(coat, asleep) {
  const group = new THREE.Group();
  const lids = [];
  const gazes = [];
  const ink = physical({ color: asleep ? '#2a1f1c' : '#241a17', roughness: 0.4 });
  const whisker = physical({ color: '#ffffff', roughness: 0.5 });
  const nose = ball(0.036, physical({ color: coat.nose, roughness: 0.25, clearcoat: 0.6 }));
  nose.scale.set(1.25, 0.8, 0.7);
  nose.position.copy(lift(onFace(0, -0.085), 0.004));
  group.add(nose);

  for (const side of [1, -1]) {
    const smile = [[0, -0.115], [0.012, -0.158], [0.05, -0.176], [0.088, -0.156]]
      .map(([x, y]) => lift(onFace(side * x, y), 0.003 + FUR_LENGTH * 0.7));
    group.add(strand(smile, 0.0068, ink));
    if (asleep) {
      group.add(createClosedEye(side, ink));
    } else {
      const { eye, lid, gaze } = createOpenEye(side, coat);
      lids.push(lid);
      gazes.push(gaze);
      group.add(eye);
    }
    for (const spread of [-0.02, 0.025]) {
      const root = onFace(side * 0.17, -0.135 + spread);
      group.add(strand([
        root,
        new THREE.Vector3(side * 0.42, -0.15 + spread * 2.3, root.z + 0.02),
        new THREE.Vector3(side * 0.63, -0.2 + spread * 4.6, root.z - 0.08),
      ], 0.0044, whisker));
    }
  }
  return { group, lids, gazes };
}

function createTail(side, coat) {
  const root = new THREE.Vector3(side * 0.3, 0.14, -0.72);
  const path = [[0.3, 0.14, -0.72], [0.62, 0.12, -0.45], [0.68, 0.11, 0.05], [0.5, 0.1, 0.5]]
    .map(([x, y, z]) => new THREE.Vector3(side * x, y, z).sub(root));
  const points = new THREE.CatmullRomCurve3(path).getPoints(TAIL_SEGMENTS);
  const radiusAt = (i) => mix(TAIL_RADIUS, TAIL_RADIUS * 0.82, i / TAIL_SEGMENTS);
  const shape = blend(points.slice(1).map((point, i) => (
    [capsule(points[i].toArray(), point.toArray(), radiusAt(i), radiusAt(i + 1)), 0.03]
  )));
  const bounds = new THREE.Box3().setFromPoints(points).expandByScalar(TAIL_RADIUS * 1.5);
  const paint = (x, y, z) => {
    const distances = points.map((point) => Math.hypot(point.x - x, point.y - y, point.z - z));
    const along = distances.indexOf(Math.min(...distances)) / TAIL_SEGMENTS;
    return dye(coat.base, coat.dark, Math.max(ramp(0.1, 0.9, Math.sin(along * 34)) * coat.stripes, ramp(0.84, 0.9, along) * 0.6));
  };
  const tail = createFurry(sculptGeometry(shape, {
    min: bounds.min.toArray(), max: bounds.max.toArray(), cell: BODY_CELL, paint,
  }));
  tail.position.copy(root);
  return tail;
}

export function createCat({ coat: coatName, side, asleep, headAt }) {
  const coat = COATS[coatName];
  const group = new THREE.Group();
  const head = new THREE.Group();
  const body = createFurry(sculptGeometry(bodyShape, {
    min: [-0.72, -0.02, -0.95], max: [0.72, 0.95, 0.92], cell: BODY_CELL, paint: paintBody(coat),
  }));
  const tail = createTail(side, coat);
  const face = createFace(coat, asleep);
  head.position.set(...headAt);
  head.scale.setScalar(HEAD_SCALE);
  head.add(
    createFurry(sculptGeometry(headShape, {
      min: [-0.68, -0.52, -0.56], max: [0.68, 0.74, 0.6], cell: HEAD_CELL, paint: paintHead(coat),
    })),
    face.group,
  );
  group.add(body, tail, head);

  const setBlink = (amount) => {
    face.lids.forEach((lid) => { lid.rotation.x = LID_OPEN + amount * 1.75; });
    face.gazes.forEach((gaze) => { gaze.visible = amount < 0.5; });
  };
  const lookAt = (pointer) => {
    face.gazes.forEach((gaze) => gaze.rotation.set(pointer.y * 0.28, pointer.x * 0.4, 0));
  };
  return { group, body, tail, head, headHeight: headAt[1], setBlink, lookAt };
}
