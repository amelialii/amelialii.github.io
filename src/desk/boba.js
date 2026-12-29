import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  canvasTexture, clearPlastic, contactShadow, mesh, physical, points2, seededRandom, standard, verticalGradient,
} from './kit.js';

const CUP_HEIGHT = 1.32;
const BASE_RADIUS = 0.33;
const RIM_RADIUS = 0.47;
const WALL_SLOPE = (RIM_RADIUS - BASE_RADIUS) / CUP_HEIGHT;
const TEA_GAP = 0.007;
const TEA_BOTTOM = 0.035;
const TEA_TOP = 1.15;
const CUBE_COUNT = 74;
const CUBE_SPACING = 0.122;
const SETTLE_STEPS = 260;
const UP = new THREE.Vector3(0, 1, 0);

const ORDER = { tea: 1, jelly: 2, teaMask: 2.2, ice: 2.5, cup: 3, lid: 4 };

const cupRadius = (y) => BASE_RADIUS + WALL_SLOPE * y;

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
      position: new THREE.Vector3(Math.cos(angle) * distance, 0.12 + random() * 0.75, Math.sin(angle) * distance),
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
    cubes.forEach((cube) => { cube.position.y -= 0.006 * (1 - step / 300); });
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
      position.y = Math.max(position.y, TEA_BOTTOM + 0.006 + reach(cube, UP));
      const distance = Math.hypot(position.x, position.z) || 1e-4;
      outward.set(position.x / distance, 0, position.z / distance);
      const limit = cupRadius(position.y) - 0.014 - reach(cube, outward);
      if (distance > limit) {
        position.x *= limit / distance;
        position.z *= limit / distance;
      }
    }
  }
  return cubes.sort((a, b) => a.position.z - b.position.z);
}

function jellyMaterial() {
  const material = physical({
    color: '#fffaf0', roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2, transparent: true, envMapIntensity: 1.1,
  });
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
        float teaRadius = ${(BASE_RADIUS - TEA_GAP).toFixed(4)} + ${WALL_SLOPE.toFixed(4)} * vInCup.y;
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

function createJelly(random) {
  const jelly = new THREE.InstancedMesh(new RoundedBoxGeometry(2, 2, 2, 5, 0.42), jellyMaterial(), CUBE_COUNT);
  const matrix = new THREE.Matrix4();
  dropCubes(random).forEach((cube, i) => {
    jelly.setMatrixAt(i, matrix.compose(cube.position, cube.rotation, cube.halfSize));
  });
  jelly.renderOrder = ORDER.jelly;
  jelly.frustumCulled = false;
  return jelly;
}

function createTea(random) {
  const layered = { transparent: true, depthWrite: false };
  const tea = mesh(
    new THREE.CylinderGeometry(cupRadius(TEA_TOP) - TEA_GAP, cupRadius(TEA_BOTTOM) - TEA_GAP, TEA_TOP - TEA_BOTTOM, 96),
    [
      standard({ map: teaSideTexture(random), roughness: 0.6, ...layered }),
      physical({ map: teaTopTexture(random), roughness: 0.3, clearcoat: 0.5, ...layered }),
      standard({ color: '#74472a', ...layered }),
    ],
    { at: [0, (TEA_BOTTOM + TEA_TOP) / 2, 0], order: ORDER.tea },
  );
  tea.rotation.y = Math.PI;
  return tea;
}

function createDepthMask(source) {
  const mask = new THREE.Mesh(source.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true }));
  mask.position.copy(source.position);
  mask.renderOrder = ORDER.teaMask;
  return mask;
}

function createIce() {
  const material = clearPlastic(0.24, 0.5, '#f6f1ea');
  const geometry = new RoundedBoxGeometry(0.2, 0.2, 0.2, 4, 0.035);
  return [[-0.2, 0.19, 0.5, 0.3], [0.17, 0.22, 1.2, -0.25], [0.05, -0.2, 0.2, 0.4], [-0.24, -0.1, 2, 0.2]]
    .map(([x, z, turn, tilt]) => {
      const cube = mesh(geometry, material, { at: [x, TEA_TOP + 0.035, z], castShadow: false, order: ORDER.ice });
      cube.rotation.set(tilt, turn, tilt * 0.7);
      return cube;
    });
}

function createCup() {
  const H = CUP_HEIGHT;
  const R = RIM_RADIUS;
  const wall = points2([
    [0, 0.028], [BASE_RADIUS - 0.05, 0.028], [BASE_RADIUS - 0.03, 0.004], [BASE_RADIUS - 0.008, 0.002],
    [BASE_RADIUS, 0.014], [cupRadius(0.3), 0.3], [cupRadius(H - 0.1), H - 0.1], [cupRadius(H - 0.09) + 0.008, H - 0.09],
    [R + 0.006, H - 0.012],
  ]);
  const dome = new THREE.SplineCurve(points2([
    [R - 0.012, H + 0.026], [R - 0.024, H + 0.11], [R - 0.075, H + 0.215], [R - 0.17, H + 0.295], [0.18, H + 0.335],
    [0.1, H + 0.345],
  ])).getPoints(40);
  const lid = [
    ...points2([
      [R + 0.004, H - 0.035], [R + 0.03, H - 0.035], [R + 0.036, H - 0.022], [R + 0.036, H + 0.012],
      [R + 0.026, H + 0.024], [R - 0.008, H + 0.024],
    ]),
    ...dome,
    ...points2([[0.092, H + 0.338]]),
  ];
  return [
    mesh(new THREE.LatheGeometry(wall, 96), clearPlastic(0.04, 0.5), { castShadow: false, order: ORDER.cup }),
    mesh(new THREE.LatheGeometry(lid, 128), clearPlastic(0.05, 0.42), { castShadow: false, order: ORDER.lid }),
  ];
}

function createStraw() {
  const straw = new THREE.Group();
  const material = physical({ color: '#1c1817', roughness: 0.32, clearcoat: 0.35, side: THREE.DoubleSide });
  const lip = mesh(new THREE.RingGeometry(0.05, 0.058, 40), material, { at: [0, 0.81, 0] });
  lip.rotation.x = -Math.PI / 2;
  straw.add(
    mesh(new THREE.CylinderGeometry(0.058, 0.058, 1.62, 40, 1, true), material),
    mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.62, 40, 1, true), material),
    lip,
  );
  straw.position.y = 1.44;
  straw.rotation.z = -0.12;
  return straw;
}

export function createBoba() {
  const group = new THREE.Group();
  const random = seededRandom(77);
  const tea = createTea(random);
  group.add(
    tea, createJelly(random), createDepthMask(tea), ...createIce(), ...createCup(), createStraw(),
    contactShadow(0.6, 0.6, 0.3, 0.55),
  );
  return group;
}
