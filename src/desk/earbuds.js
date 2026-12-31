import * as THREE from 'three';
import { mesh, physical, slab, spotShadow } from './kit.js';
import { blend, capsule, ellipsoid, sculptGeometry } from './sculpt.js';

const SHIFT_RIGHT = 0.12;
const WIRE = 0.0125;
const THIN_WIRE = 0.0105;
const PLUG = { at: [3.9, 0.05, 1.2], turn: -1.93 };
const SPLIT = [2.86, 0.07, 2.5];
const STEM_END = [0.44, -0.062, 0];

// The long cable, wound up by hand: no two turns share the same middle or size,
// one slips out at the back, and each lies on top of the one before.
const COIL = { x: 3.12, z: 1.93, radius: 0.56, from: -0.15, turns: 5.14, stepsPerTurn: 14, rise: 0.022 };

function windCable() {
  const { x, z, radius, from, turns, stepsPerTurn, rise } = COIL;
  const steps = Math.round(turns * stepsPerTurn);
  const points = [[3.84, 0.05, 1.36], [3.79, 0.036, 1.5], [3.74, WIRE, 1.67]];
  for (let i = 0; i <= steps; i++) {
    const turn = i / stepsPerTurn;
    const angle = from + turn * Math.PI * 2;
    const slip = 0.2 * Math.exp(-(((turn - 2.76) / 0.1) ** 2));
    const reach = radius + 0.08 * Math.sin(turn * 2.3 + 0.6) + 0.035 * Math.sin(turn * 7.3) + slip;
    points.push([
      x + 0.085 * Math.sin(turn * 1.9 + 0.4) + reach * Math.cos(angle),
      WIRE + turn * rise,
      z + 0.075 * Math.cos(turn * 2.7 + 1) + reach * 0.94 * Math.sin(angle),
    ]);
  }
  return points;
}

// A left and a right bud, so each is the mirror image of the other.
const BUDS = [
  { at: [2.02, 0.112, 2.08], turn: -0.45, side: 1, wire: [[2.68, 0.03, 2.43]] },
  { at: [2.16, 0.112, 2.98], turn: 0.62, side: -1, wire: [[2.7, 0.025, 2.56]] },
];

const SPEAKER = new THREE.Vector3(-0.42, 0.86, 0.28).normalize();
const SPEAKER_LIFT = 0.002;
const NOZZLE = [-0.045, 0.045, 0.03];

const budShape = blend([
  [ellipsoid(0, 0, 0, 0.122, 0.108, 0.115), 0.01],
  [capsule([0, 0, 0], NOZZLE, 0.09, 0.078), 0.05],
  [capsule([0.06, -0.03, 0], [0.42, -0.062, 0], 0.047, 0.037), 0.05],
]);

// The speaker is a thin oval pressed onto the bud, so it follows the curve and never sticks out.
function createSpeakerGeometry() {
  const geometry = new THREE.RingGeometry(0.0001, 1, 48, 12).scale(0.05, 0.036, 1);
  const { position } = geometry.attributes;
  const facing = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), SPEAKER);
  const start = new THREE.Vector3(...NOZZLE).addScaledVector(SPEAKER, 0.2);
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).applyQuaternion(facing).add(start);
    for (let step = 0; step < 24; step++) point.addScaledVector(SPEAKER, SPEAKER_LIFT - budShape(...point));
    position.setXYZ(i, ...point);
  }
  geometry.computeVertexNormals();
  return geometry;
}

const vectors = (points) => points.map((point) => new THREE.Vector3(...point));

export function createEarbuds() {
  const group = new THREE.Group();
  const plastic = physical({ color: '#f3f1ed', roughness: 0.5, envMapIntensity: 0.75 });
  const grille = physical({ color: '#8d8a85', roughness: 0.8, envMapIntensity: 0.5 });
  const metal = physical({ color: '#c4c5ca', metalness: 0.6, roughness: 0.4 });
  const spots = [];

  const lay = (points, radius) => {
    const path = new THREE.CatmullRomCurve3(vectors(points), false, 'centripetal');
    group.add(mesh(new THREE.TubeGeometry(path, points.length * 8, radius, 12), plastic));
    path.getSpacedPoints(points.length * 6).forEach(({ x, y, z }) => {
      if (y < 0.2) spots.push([x, z, radius * 1.5]);
    });
  };

  const plug = new THREE.Group();
  const grip = mesh(new THREE.CapsuleGeometry(0.036, 0.13, 8, 20), plastic, { at: [0.125, 0, 0] });
  grip.rotation.z = Math.PI / 2;
  grip.scale.z = 1.35;
  plug.add(grip, mesh(slab(0.09, 0.075, 0.026, 0.012, 0.004).rotateX(Math.PI / 2), metal, { at: [0.012, 0.013, 0] }));
  plug.position.set(...PLUG.at);
  plug.rotation.y = PLUG.turn;
  group.add(plug);
  lay([...windCable(), SPLIT], WIRE);

  const splitter = mesh(new THREE.CapsuleGeometry(0.022, 0.08, 8, 18), plastic, { at: SPLIT });
  splitter.rotation.set(Math.PI / 2, 0, 1.5);
  group.add(splitter);

  const shape = sculptGeometry(budShape, { min: [-0.2, -0.2, -0.2], max: [0.54, 0.2, 0.2], cell: 0.011 });
  const speakerShape = createSpeakerGeometry();
  for (const { at, turn, side, wire } of BUDS) {
    const bud = new THREE.Group();
    const speaker = mesh(speakerShape, grille, { castShadow: false });
    const vent = mesh(new THREE.CapsuleGeometry(0.008, 0.045, 6, 12), grille, { at: [0.155, 0.013, 0.012], castShadow: false });
    vent.rotation.z = Math.PI / 2 - 0.1;
    const shell = new THREE.Group();
    shell.add(mesh(shape, plastic), speaker, vent);
    shell.scale.z = side;
    bud.add(shell);
    bud.position.set(...at);
    bud.rotation.y = turn;
    bud.updateMatrix();
    group.add(bud);

    const onDesk = (x) => new THREE.Vector3(x, STEM_END[1], 0).applyMatrix4(bud.matrix).toArray();
    const after = onDesk(0.55);
    after[1] = THIN_WIRE;
    lay([onDesk(0.42), onDesk(STEM_END[0] + 0.03), after, ...[...wire].reverse(), SPLIT], THIN_WIRE);
    for (const [along, radius] of [[0, 0.1], [0.15, 0.045], [0.28, 0.04], [0.4, 0.035]]) {
      const [x, , z] = onDesk(along);
      spots.push([x, z, radius]);
    }
  }
  group.add(spotShadow(spots, 0.42));
  group.position.x = SHIFT_RIGHT;
  return group;
}
