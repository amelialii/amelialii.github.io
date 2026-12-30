import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { cloudyPlastic, cupPlastic, icePlastic, shellPlastic } from './clearPlastic.js';
import {
  canvasTexture, contactShadow, layFlat, mesh, points2, seededRandom, standard, verticalGradient,
} from './kit.js';

const CUP_HEIGHT = 1.24;
const BASE_RADIUS = 0.365;
const RIM_RADIUS = 0.475;
const WALL_SLOPE = (RIM_RADIUS - BASE_RADIUS) / CUP_HEIGHT;
const WALL = 0.052;
const FLOOR = 0.115;
const OUTER_CORNER = 0.07;
const INNER_CORNER = 0.09;
const TEA_TOP = 1.02;
const CUBE_COUNT = 56;
const CUBE_SPACING = 0.122;
const SETTLE_STEPS = 260;
const UP = new THREE.Vector3(0, 1, 0);

const ORDER = { back: 0.5, tea: 1, jelly: 2, teaMask: 2.2, ice: 2.5, cup: 3, collar: 3.5, lid: 4 };

const roundedRadius = (radius, height, corner) => (
  height < corner ? radius - corner + Math.sqrt(corner ** 2 - (corner - height) ** 2) : radius
);
const outsideRadius = (y) => roundedRadius(BASE_RADIUS + WALL_SLOPE * y, y, OUTER_CORNER);
const insideRadius = (y) => roundedRadius(BASE_RADIUS - WALL + WALL_SLOPE * y, Math.max(y - FLOOR, 0), INNER_CORNER);

// Closer steps near the bottom keep the rounded corner smooth.
const wallProfile = (radiusAt, bottom, top) => [
  new THREE.Vector2(0, bottom),
  ...Array.from({ length: 41 }, (_, i) => {
    const y = bottom + (top - bottom) * (i / 40) ** 2.4;
    return new THREE.Vector2(radiusAt(y), y);
  }),
];

function teaSideTexture(random) {
  const swirls = document.createElement('canvas');
  swirls.width = 128;
  swirls.height = 64;
  const small = swirls.getContext('2d', { willReadFrequently: true });
  small.fillStyle = verticalGradient(small, 64, [[0, '#b18058'], [0.3, '#a57249'], [0.65, '#97633c'], [1, '#7f4e2b']]);
  small.fillRect(0, 0, 128, 64);
  small.filter = 'blur(4px)';
  for (let i = 0; i < 22; i++) {
    const x = random() * 128;
    const y = random() * 64;
    const radius = 4 + random() * 8;
    small.fillStyle = random() > 0.5 ? 'rgba(212,166,124,.2)' : 'rgba(100,58,28,.16)';
    for (const wrap of [-128, 0, 128]) {
      small.beginPath();
      small.ellipse(x + wrap, y, radius * 0.6, radius, 0, 0, Math.PI * 2);
      small.fill();
    }
  }
  return canvasTexture(1024, 512, (context, w, h) => {
    context.imageSmoothingQuality = 'high';
    context.drawImage(swirls, 0, 0, w, h);
    context.fillStyle = verticalGradient(context, 13, [[0, 'rgba(216,176,138,.6)'], [1, 'rgba(216,176,138,0)']]);
    context.fillRect(0, 0, w, 13);
  });
}

function teaTopTexture(random) {
  return canvasTexture(512, 512, (context) => {
    const tea = context.createRadialGradient(256, 256, 30, 256, 256, 256);
    [[0, '#a97950'], [0.85, '#b18259'], [1, '#c79d76']].forEach(([offset, color]) => tea.addColorStop(offset, color));
    context.fillStyle = tea;
    context.fillRect(0, 0, 512, 512);
    context.filter = 'blur(12px)';
    context.strokeStyle = 'rgba(140,84,42,.22)';
    for (let i = 0; i < 9; i++) {
      context.lineWidth = 8 + random() * 14;
      context.beginPath();
      context.arc(
        256 + (random() - 0.5) * 160, 256 + (random() - 0.5) * 160, 40 + random() * 120,
        random() * 6, random() * 6 + 2,
      );
      context.stroke();
    }
  });
}

function dropCubes(random) {
  const cubes = Array.from({ length: CUBE_COUNT }, () => {
    const angle = random() * Math.PI * 2;
    const distance = Math.sqrt(random()) * 0.27;
    const rotation = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(random() * 6.28, random() * 6.28, random() * 6.28),
    );
    return {
      position: new THREE.Vector3(Math.cos(angle) * distance, 0.2 + random() * 0.7, Math.sin(angle) * distance),
      rotation,
      halfSize: new THREE.Vector3(0.047 + random() * 0.009, 0.047 + random() * 0.009, 0.047 + random() * 0.009),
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
      position.y = Math.max(position.y, FLOOR + 0.006 + reach(cube, UP));
      const distance = Math.hypot(position.x, position.z) || 1e-4;
      outward.set(position.x / distance, 0, position.z / distance);
      const limit = insideRadius(position.y) - 0.01 - reach(cube, outward);
      if (distance > limit) {
        position.x *= limit / distance;
        position.z *= limit / distance;
      }
    }
  }
  return cubes.sort((a, b) => a.position.z - b.position.z);
}

function jellyMaterial(tent) {
  const material = standard({ color: '#fffaf0', roughness: 0.22, transparent: true, envMap: tent });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vInCup;
        varying vec3 vCamera;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vInCup = (instanceMatrix * vec4(transformed, 1.)).xyz;
        vCamera = cameraPosition - modelMatrix[3].xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vInCup;
        varying vec3 vCamera;`)
      .replace('#include <opaque_fragment>', `
        vec3 toCamera = normalize(vCamera - vInCup);
        float teaRadius = ${(BASE_RADIUS - WALL).toFixed(4)} + ${WALL_SLOPE.toFixed(4)} * vInCup.y;
        float qa = dot(toCamera.xz, toCamera.xz);
        float qb = dot(vInCup.xz, toCamera.xz);
        float qc = dot(vInCup.xz, vInCup.xz) - teaRadius * teaRadius;
        float teaInFront = max(0., (-qb + sqrt(max(0., qb * qb - qa * qc))) / qa);
        float edge = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 2.);
        outgoingLight *= mix(vec3(1.), vec3(.74, .5, .32), 1. - exp(-teaInFront * 8.));
        outgoingLight += edge * .1;
        diffuseColor.a = (.74 + edge * .2) * exp(-teaInFront * 5.5);
        #include <opaque_fragment>`);
  };
  return material;
}

function createJelly(random, tent) {
  const jelly = new THREE.InstancedMesh(new RoundedBoxGeometry(2, 2, 2, 5, 0.42), jellyMaterial(tent), CUBE_COUNT);
  const matrix = new THREE.Matrix4();
  dropCubes(random).forEach((cube, i) => {
    jelly.setMatrixAt(i, matrix.compose(cube.position, cube.rotation, cube.halfSize));
  });
  jelly.renderOrder = ORDER.jelly;
  return jelly;
}

function createTea(random) {
  const layered = { transparent: true, depthWrite: false };
  const geometry = new THREE.LatheGeometry(wallProfile(insideRadius, FLOOR, TEA_TOP), 96);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setY(i, (position.getY(i) - FLOOR) / (TEA_TOP - FLOOR));
  const surface = mesh(
    new THREE.CircleGeometry(insideRadius(TEA_TOP), 96),
    standard({ map: teaTopTexture(random), roughness: 0.3, ...layered }),
    { at: [0, TEA_TOP, 0], order: ORDER.tea },
  );
  surface.rotation.x = -Math.PI / 2;
  const side = standard({ map: teaSideTexture(random), roughness: 0.6, dithering: true, ...layered });
  return [mesh(geometry, side, { order: ORDER.tea }), surface];
}

function createDepthMask(source) {
  const mask = new THREE.Mesh(source.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true }));
  mask.position.copy(source.position);
  mask.rotation.copy(source.rotation);
  mask.renderOrder = ORDER.teaMask;
  return mask;
}

function createIce() {
  const material = icePlastic();
  const geometry = new RoundedBoxGeometry(0.23, 0.23, 0.23, 6, 0.045);
  return [[-0.17, 0.17, 0.5, 0.3], [0.19, 0.17, 1.2, -0.25], [0.06, -0.2, 0.2, 0.4], [-0.21, -0.11, 2, 0.2]]
    .map(([x, z, turn, tilt]) => {
      const cube = mesh(geometry, material, { at: [x, TEA_TOP + 0.045, z], castShadow: false, order: ORDER.ice });
      cube.rotation.set(tilt, turn, tilt * 0.7);
      return cube;
    });
}

function createCup() {
  const plastic = cupPlastic({
    base: BASE_RADIUS, slope: WALL_SLOPE, wall: WALL, floor: FLOOR, corner: INNER_CORNER, fill: TEA_TOP,
    tea: 'vec3(0.72, 0.50, 0.34)',
  });
  const outside = new THREE.LatheGeometry(wallProfile(outsideRadius, 0, CUP_HEIGHT), 128);
  const inside = new THREE.LatheGeometry(points2([[insideRadius(TEA_TOP), TEA_TOP], [insideRadius(CUP_HEIGHT), CUP_HEIGHT]]), 96);
  return [
    mesh(inside, shellPlastic({ thickness: 0.1, strength: 0.6, side: THREE.BackSide }), { castShadow: false, order: ORDER.back }),
    mesh(outside, plastic, { castShadow: false, order: ORDER.cup }),
  ];
}

function createLid() {
  const H = CUP_HEIGHT;
  const collar = roundedLoop([[0.448, H - 0.05], [0.535, H - 0.05], [0.535, H + 0.055], [0.448, H + 0.055]], 0.036);
  const dome = Array.from({ length: 49 }, (_, i) => {
    const angle = (i / 48) * 1.4;
    return new THREE.Vector2(0.455 * Math.cos(angle) ** 0.82, H + 0.05 + 0.32 * Math.sin(angle) ** 0.92);
  });
  const shell = new THREE.LatheGeometry(dome, 128);
  const cloudy = cloudyPlastic();
  const mouth = mesh(new THREE.TorusGeometry(dome.at(-1).x, 0.016, 16, 64), cloudy, {
    at: [0, dome.at(-1).y, 0], castShadow: false, order: ORDER.lid + 0.1,
  });
  mouth.rotation.x = Math.PI / 2;
  return [
    mesh(shell, shellPlastic({ thickness: 0.1, strength: 0.6, side: THREE.BackSide }), { castShadow: false, order: ORDER.back }),
    mesh(new THREE.LatheGeometry(collar, 128), cloudy, { order: ORDER.collar }),
    mesh(shell, shellPlastic({ thickness: 0.1 }), { castShadow: false, order: ORDER.lid }),
    mouth,
  ];
}

function roundedLoop(corners, radius) {
  const outline = new THREE.Path();
  corners.forEach((corner, i) => {
    const point = new THREE.Vector2(...corner);
    const toward = (other) => new THREE.Vector2(...other).sub(point).setLength(radius).add(point);
    const start = toward(corners.at(i - 1));
    const end = toward(corners[(i + 1) % corners.length]);
    if (i === 0) outline.moveTo(start.x, start.y);
    else outline.lineTo(start.x, start.y);
    outline.quadraticCurveTo(point.x, point.y, end.x, end.y);
  });
  outline.closePath();
  return outline.getPoints(8);
}

function createStraw(tent) {
  const straw = new THREE.Group();
  const material = standard({ color: '#0d0b0a', roughness: 0.2, envMap: tent });
  const tube = roundedLoop([[0.05, -0.81], [0.068, -0.81], [0.068, 0.81], [0.05, 0.81]], 0.008);
  straw.add(mesh(new THREE.LatheGeometry(tube, 48), material));
  straw.position.y = 1.4;
  straw.rotation.z = -0.12;
  return straw;
}

// Sunlight shining through the drink warms the middle of its shadow.
function createGlow() {
  const map = canvasTexture(256, 128, (context) => {
    context.filter = 'blur(14px)';
    [['rgba(255,226,186,.55)', 88, 30], ['rgba(255,244,226,.8)', 58, 11]].forEach(([color, length, width]) => {
      context.fillStyle = color;
      context.beginPath();
      context.ellipse(128, 64, length, width, 0, 0, Math.PI * 2);
      context.fill();
    });
  });
  const glow = new THREE.Mesh(
    layFlat(new THREE.PlaneGeometry(1.6, 0.65)),
    new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }),
  );
  glow.position.set(0.64, 0.003, -0.6);
  glow.rotation.y = Math.PI / 4;
  glow.renderOrder = -0.4;
  return glow;
}

export function createBoba(tent) {
  const group = new THREE.Group();
  const random = seededRandom(77);
  const tea = createTea(random);
  group.add(
    ...tea, createJelly(random, tent), ...tea.map(createDepthMask), ...createIce(), ...createCup(), ...createLid(),
    createStraw(tent), contactShadow(0.62, 0.62, 0.31, 0.4), createGlow(),
  );
  return group;
}
