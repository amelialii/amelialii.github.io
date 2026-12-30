import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { cupPlastic, icePlastic, jellyInTea, sheetPlastic, teaSurface } from './clearPlastic.js';
import { canvasTexture, contactShadow, mesh, points2, seededRandom, standard, verticalGradient } from './kit.js';

const CUP_HEIGHT = 1.28;
const BASE_RADIUS = 0.335;
const RIM_RADIUS = 0.47;
const WALL_SLOPE = (RIM_RADIUS - BASE_RADIUS) / CUP_HEIGHT;
const WALL = 0.007;
const FLOOR = 0.03;
const FOOT_LINES = [0.07, 0.108];
const LEDGE = 0.95;
const LEDGE_DEPTH = 0.011;
const TEA_TOP = 1.1;
const TEA = 'vec3(0.735, 0.545, 0.37)';
const CUBE_COUNT = 72;
const CUBE_SPACING = 0.118;
const SETTLE_STEPS = 260;
const UP = new THREE.Vector3(0, 1, 0);

const ORDER = { back: 0.5, tea: 1, jelly: 2, teaMask: 2.2, ice: 2.5, cup: 3, lid: 4 };

const roundedRadius = (radius, height, corner) => (
  height < corner ? radius - corner + Math.sqrt(corner ** 2 - (corner - height) ** 2) : radius
);

function outsideRadius(y) {
  const wall = BASE_RADIUS + WALL_SLOPE * y + LEDGE_DEPTH * THREE.MathUtils.smoothstep(y, LEDGE - 0.011, LEDGE + 0.011);
  const lines = FOOT_LINES.reduce((sum, at) => sum + 0.004 * Math.exp(-(((y - at) / 0.007) ** 2)), 0);
  return roundedRadius(wall - lines, y, 0.02);
}

const insideRadius = (y) => roundedRadius(outsideRadius(y) - WALL, y - FLOOR, 0.025);

// The outline needs close steps only where the wall bends.
const LEVELS = [[0, 0.13, 0.002], [0.13, 0.93, 0.05], [0.93, 0.97, 0.002], [0.97, CUP_HEIGHT, 0.01]]
  .flatMap(([from, to, step]) => Array.from({ length: Math.round((to - from) / step) }, (_, i) => from + step * i));

const wallOutline = (radiusAt, bottom, top) => [bottom, ...LEVELS.filter((y) => y > bottom && y < top), top]
  .map((y) => new THREE.Vector2(radiusAt(y), y));

function teaTexture(random) {
  const swirls = document.createElement('canvas');
  swirls.width = 128;
  swirls.height = 64;
  const small = swirls.getContext('2d', { willReadFrequently: true });
  small.fillStyle = verticalGradient(small, 64, [[0, '#be9064'], [0.35, '#b58457'], [0.75, '#aa784a'], [1, '#95643a']]);
  small.fillRect(0, 0, 128, 64);
  small.filter = 'blur(5px)';
  for (let i = 0; i < 20; i++) {
    const x = random() * 128;
    const y = random() * 64;
    const radius = 4 + random() * 9;
    small.fillStyle = random() > 0.5 ? 'rgba(226,190,152,.16)' : 'rgba(130,84,48,.10)';
    for (const wrap of [-128, 0, 128]) {
      small.beginPath();
      small.ellipse(x + wrap, y, radius * 0.6, radius, 0, 0, Math.PI * 2);
      small.fill();
    }
  }
  return canvasTexture(1024, 512, (context, w, h) => {
    context.imageSmoothingQuality = 'high';
    context.drawImage(swirls, 0, 0, w, h);
    context.fillStyle = verticalGradient(context, 8, [[0, 'rgba(232,206,176,.85)'], [1, 'rgba(232,206,176,0)']]);
    context.fillRect(0, 0, w, 8);
  }, { colorSpace: THREE.NoColorSpace });
}

function teaTopTexture(random) {
  return canvasTexture(512, 512, (context) => {
    const tea = context.createRadialGradient(256, 256, 30, 256, 256, 256);
    [[0, '#b4865a'], [0.88, '#ba8c61'], [1, '#d3ae87']].forEach(([offset, color]) => tea.addColorStop(offset, color));
    context.fillStyle = tea;
    context.fillRect(0, 0, 512, 512);
    context.filter = 'blur(12px)';
    context.strokeStyle = 'rgba(150,98,58,.2)';
    for (let i = 0; i < 9; i++) {
      context.lineWidth = 8 + random() * 14;
      context.beginPath();
      context.arc(
        256 + (random() - 0.5) * 160, 256 + (random() - 0.5) * 160, 40 + random() * 120,
        random() * 6, random() * 6 + 2,
      );
      context.stroke();
    }
    context.filter = 'none';
    for (let i = 0; i < 420; i++) {
      const angle = random() * Math.PI * 2;
      const distance = 253 - 26 * random() ** 2.2;
      const size = 1.2 + 4 * random() ** 3;
      context.fillStyle = 'rgba(236,212,184,.55)';
      context.strokeStyle = 'rgba(160,112,72,.35)';
      context.lineWidth = 0.8;
      context.beginPath();
      context.arc(256 + Math.cos(angle) * distance, 256 + Math.sin(angle) * distance, size, 0, Math.PI * 2);
      context.fill();
      context.stroke();
    }
  }, { colorSpace: THREE.NoColorSpace });
}

function dropCubes(random) {
  const halfEdge = () => 0.041 + random() * 0.017;
  const cubes = Array.from({ length: CUBE_COUNT }, () => {
    const angle = random() * Math.PI * 2;
    const distance = Math.sqrt(random()) * 0.27;
    const rotation = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(random() * 6.28, random() * 6.28, random() * 6.28),
    );
    return {
      position: new THREE.Vector3(Math.cos(angle) * distance, 0.2 + random() * 0.7, Math.sin(angle) * distance),
      rotation,
      halfSize: new THREE.Vector3(halfEdge(), halfEdge(), halfEdge()),
      axes: [0, 1, 2].map((axis) => new THREE.Vector3().setComponent(axis, 1).applyQuaternion(rotation)),
    };
  });
  const reach = (cube, direction) => cube.axes.reduce(
    (sum, axis, i) => sum + Math.abs(axis.dot(direction)) * cube.halfSize.getComponent(i), 0,
  );
  const push = new THREE.Vector3();
  const outward = new THREE.Vector3();

  for (let step = 0; step < SETTLE_STEPS; step++) {
    cubes.forEach((cube) => { cube.position.y -= 0.009 * (1 - step / 300); });
    cubes.forEach((a, i) => {
      for (const b of cubes.slice(i + 1)) {
        push.subVectors(a.position, b.position);
        const distance = push.length() || 1e-4;
        if (distance >= CUBE_SPACING) continue;
        push.multiplyScalar(((CUBE_SPACING - distance) / distance) * 0.5);
        a.position.add(push);
        b.position.sub(push);
      }
    });
    for (const cube of cubes) {
      const { position } = cube;
      position.y = Math.max(position.y, FLOOR + 0.004 + reach(cube, UP));
      const distance = Math.hypot(position.x, position.z) || 1e-4;
      outward.set(position.x / distance, 0, position.z / distance);
      const limit = insideRadius(position.y) - 0.002 - reach(cube, outward);
      if (distance > limit) {
        position.x *= limit / distance;
        position.z *= limit / distance;
      }
    }
  }
  return cubes.sort((a, b) => a.position.z - b.position.z);
}

function createJelly(random) {
  const material = jellyInTea({ base: BASE_RADIUS - WALL, slope: WALL_SLOPE, tea: TEA });
  const jelly = new THREE.InstancedMesh(new RoundedBoxGeometry(2, 2, 2, 4, 0.2), material, CUBE_COUNT);
  const matrix = new THREE.Matrix4();
  dropCubes(random).forEach((cube, i) => {
    jelly.setMatrixAt(i, matrix.compose(cube.position, cube.rotation, cube.halfSize));
  });
  jelly.renderOrder = ORDER.jelly;
  return jelly;
}

function createTea(random) {
  const side = [new THREE.Vector2(0, FLOOR), ...wallOutline(insideRadius, FLOOR, TEA_TOP)];
  const surface = mesh(
    new THREE.CircleGeometry(insideRadius(TEA_TOP), 128),
    new THREE.MeshBasicMaterial({ map: teaTopTexture(random), toneMapped: false, transparent: true, depthWrite: false }),
    { at: [0, TEA_TOP, 0], order: ORDER.tea },
  );
  surface.rotation.x = -Math.PI / 2;
  const material = teaSurface({ map: teaTexture(random), height: TEA_TOP });
  return [mesh(new THREE.LatheGeometry(side, 128), material, { order: ORDER.tea }), surface];
}

function createDepthMask(source) {
  const mask = new THREE.Mesh(source.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true }));
  mask.position.copy(source.position);
  mask.rotation.copy(source.rotation);
  mask.renderOrder = ORDER.teaMask;
  return mask;
}

function createIce() {
  const material = icePlastic({ tea: TEA });
  const geometry = new RoundedBoxGeometry(0.23, 0.23, 0.23, 6, 0.05);
  return [[-0.2, 0.19, 0.5, 0.3], [0.2, 0.19, 1.2, -0.25], [0.06, -0.2, 0.2, 0.4], [-0.24, -0.11, 2, 0.2], [0.27, -0.08, 0.7, 0.3]]
    .map(([x, z, turn, tilt]) => {
      const cube = mesh(geometry, material, { at: [x, TEA_TOP - 0.05, z], castShadow: false, order: ORDER.ice });
      cube.rotation.set(tilt, turn, tilt * 0.7);
      return cube;
    });
}

function createCup() {
  const plastic = cupPlastic({ thickness: 0.022, teaBottom: FLOOR, teaTop: TEA_TOP, tea: TEA });
  const rim = outsideRadius(CUP_HEIGHT - 0.03);
  const curl = points2([[rim + 0.01, CUP_HEIGHT - 0.022], [rim + 0.015, CUP_HEIGHT - 0.011], [rim + 0.01, CUP_HEIGHT]]);
  const outline = [...wallOutline(outsideRadius, 0, CUP_HEIGHT - 0.03), ...curl];
  return [
    mesh(
      new THREE.LatheGeometry(outline.filter(({ y }) => y >= TEA_TOP), 128),
      sheetPlastic({ thickness: 0.022, side: THREE.BackSide }), { castShadow: false, order: ORDER.back },
    ),
    mesh(new THREE.LatheGeometry(outline, 160), plastic, { castShadow: false, order: ORDER.cup }),
  ];
}

function createLid() {
  const H = CUP_HEIGHT;
  const R = outsideRadius(H);
  const ring = new THREE.SplineCurve(points2([
    [R + 0.033, H - 0.078], [R + 0.037, H - 0.071], [R + 0.031, H - 0.064], [R + 0.022, H - 0.057], [R + 0.02, H - 0.045],
    [R + 0.02, H - 0.012], [R + 0.014, H + 0.002], [R + 0.002, H + 0.006], [R - 0.014, H + 0.004], [R - 0.022, H - 0.004],
    [R - 0.03, H + 0.004],
  ])).getPoints(90);
  const dome = Array.from({ length: 60 }, (_, i) => {
    const angle = (i / 59) * 1.39;
    return new THREE.Vector2((R - 0.033) * Math.cos(angle) ** 0.76, H + 0.022 + 0.385 * Math.sin(angle));
  });
  const { x: hole, y: top } = dome.at(-1);
  const lip = points2([[hole - 0.004, top + 0.007], [hole - 0.012, top + 0.008], [hole - 0.017, top + 0.001]]);
  const plastic = { thickness: 0.021, ringThickness: 0.06, ringTop: H + 0.01 };
  const shell = new THREE.LatheGeometry([...ring, ...dome, ...lip], 160);
  return [
    mesh(shell, sheetPlastic({ ...plastic, side: THREE.BackSide }), { castShadow: false, order: ORDER.back }),
    mesh(shell, sheetPlastic(plastic), { castShadow: false, order: ORDER.lid }),
  ];
}

function createStraw(tent) {
  const straw = new THREE.Group();
  const material = standard({ color: '#0f0d0c', roughness: 0.34, envMap: tent });
  const tube = points2([[0.049, -0.81], [0.06, -0.81], [0.06, 0.806], [0.057, 0.81], [0.052, 0.81], [0.049, 0.806], [0.049, -0.81]]);
  straw.add(mesh(new THREE.LatheGeometry(tube, 48), material));
  straw.position.y = 1.44;
  straw.rotation.z = -0.12;
  return straw;
}

export function createBoba(tent) {
  const group = new THREE.Group();
  const random = seededRandom(77);
  const tea = createTea(random);
  group.add(
    ...tea, createJelly(random), ...tea.map(createDepthMask), ...createIce(), ...createCup(), ...createLid(),
    createStraw(tent), contactShadow(0.6, 0.6, 0.3, 0.45),
  );
  return group;
}
