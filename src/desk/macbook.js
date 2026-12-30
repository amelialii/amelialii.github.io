import * as THREE from 'three';
import { canvasTexture, contactShadow, layFlat, mesh, physical, seededRandom, slab, standard, verticalGradient } from './kit.js';
import { createKeyboard, KEYBOARD } from './keyboard.js';
import { createScreen } from './screen.js';

const SCALE = 1.12;
const WIDTH = 3.56;
const DEPTH = 2.48;
const LID_HEIGHT = 2.41;
const DECK = 0.148;
const NOTCH_WIDTH = 0.6;

const decal = (geometry, map, order = 0.5) => {
  const result = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }),
  );
  result.renderOrder = order;
  return result;
};
const floorPlane = (width, depth) => layFlat(new THREE.PlaneGeometry(width, depth));

function brushedGrain() {
  const random = seededRandom(5);
  const map = canvasTexture(256, 256, (context) => {
    const pixels = context.createImageData(256, 256);
    for (let i = 0; i < pixels.data.length; i += 4) {
      pixels.data.fill(214 + Math.floor(random() * 41), i, i + 3);
      pixels.data[i + 3] = 255;
    }
    context.putImageData(pixels, 0, 0);
  }, { colorSpace: THREE.NoColorSpace });
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  return map;
}

function createBody() {
  const aluminium = standard({
    color: '#c9cacf', metalness: 0.38, roughness: 0.46, roughnessMap: brushedGrain(), envMapIntensity: 1.15,
  });
  const belly = standard({ color: '#8e8f95', metalness: 0.5, roughness: 0.5, envMapIntensity: 0.9 });
  const rubber = standard({ color: '#141416', roughness: 0.9 });
  const foot = new THREE.CylinderGeometry(0.13, 0.12, 0.032, 36);
  return [
    mesh(layFlat(slab(WIDTH, DEPTH, 0.088, 0.14, 0.009)), aluminium, { at: [0, DECK - 0.088, 0] }),
    mesh(layFlat(slab(WIDTH - 0.05, DEPTH - 0.05, 0.07, 0.13, 0.03)), belly, { at: [0, 0.03, 0] }),
    ...[[-1.42, -0.9], [1.42, -0.9], [-1.42, 0.9], [1.42, 0.9]]
      .map(([x, z]) => mesh(foot, rubber, { at: [x, 0.016, z], castShadow: false })),
  ];
}

function createSpeakers() {
  const holes = canvasTexture(256, 1500, (context, w, h) => {
    context.fillStyle = 'rgba(30,30,34,.86)';
    for (let row = 0, y = 7; y < h - 5; row++, y += 11) {
      for (let x = 8 + (row % 2) * 6.5; x < w - 5; x += 13) {
        context.beginPath();
        context.arc(x, y, 3.5, 0, Math.PI * 2);
        context.fill();
      }
    }
  });
  return [-1.585, 1.585].map((x) => {
    const grille = decal(floorPlane(0.2, KEYBOARD.depth), holes);
    grille.position.set(x, DECK + 0.0012, KEYBOARD.back + KEYBOARD.depth / 2);
    return grille;
  });
}

function createTrackpad() {
  const width = 1.62;
  const depth = 0.99;
  const z = KEYBOARD.back + KEYBOARD.depth + 0.05 + depth / 2;
  return [
    mesh(
      layFlat(slab(width + 0.017, depth + 0.017, 0.004, 0.05, 0.001)),
      standard({ color: '#6f7075', roughness: 0.9, envMapIntensity: 0.6 }),
      { at: [0, DECK - 0.0032, z], castShadow: false },
    ),
    mesh(
      layFlat(slab(width, depth, 0.004, 0.042, 0.001)),
      physical({
        color: '#cecfd4', metalness: 0.34, roughness: 0.42, clearcoat: 0.2, clearcoatRoughness: 0.35, envMapIntensity: 1.15,
      }),
      { at: [0, DECK - 0.0024, z], castShadow: false },
    ),
  ];
}

function createThumbNotch() {
  const front = canvasTexture(768, 80, (context, w, h) => {
    context.fillStyle = verticalGradient(context, h, [[0, '#3a393c'], [0.55, '#59585b'], [1, '#7d7c7f']]);
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(w, 0);
    context.bezierCurveTo(w - 16, 6, w - 8, h - 4, w - 50, h - 4);
    context.lineTo(50, h - 4);
    context.bezierCurveTo(8, h - 4, 16, 6, 0, 0);
    context.fill();
  });
  const top = canvasTexture(768, 40, (context, w, h) => {
    context.fillStyle = verticalGradient(context, h, [[0, 'rgba(120,121,127,.5)'], [1, 'rgba(66,65,69,.95)']]);
    context.beginPath();
    context.moveTo(0, h);
    context.bezierCurveTo(18, h - 4, 14, 4, 44, 4);
    context.lineTo(w - 44, 4);
    context.bezierCurveTo(w - 14, 4, w - 18, h - 4, w, h);
    context.fill();
  });
  const cutout = decal(new THREE.PlaneGeometry(NOTCH_WIDTH, 0.042), front);
  cutout.position.set(0, DECK - 0.023, DEPTH / 2 + 0.0105);
  const lip = decal(floorPlane(NOTCH_WIDTH, 0.024), top);
  lip.position.set(0, DECK + 0.0012, DEPTH / 2 - 0.002);
  return [cutout, lip];
}

function createScreenGlow() {
  const width = WIDTH - 0.022;
  const depth = DEPTH - 0.022;
  const map = canvasTexture(1024, Math.round((1024 * depth) / width), (context, w, h) => {
    const scale = w / width;
    const fill = (gradient, stops) => {
      stops.forEach(([offset, color]) => gradient.addColorStop(offset, color));
      context.fillStyle = gradient;
      context.fillRect(0, 0, w, h);
    };
    context.beginPath();
    context.roundRect(0, 0, w, h, 0.13 * scale);
    context.roundRect(
      ((width - KEYBOARD.width - 0.035) / 2) * scale,
      (KEYBOARD.back + depth / 2 - 0.0175) * scale,
      (KEYBOARD.width + 0.035) * scale,
      (KEYBOARD.depth + 0.035) * scale,
      0.04 * scale,
    );
    context.clip('evenodd');
    fill(context.createLinearGradient(0, 0, 0, h * 0.2), [[0, 'rgba(24,20,34,.3)'], [1, 'rgba(24,20,34,0)']]);
    fill(
      context.createRadialGradient(w / 2, 0, 20, w / 2, 0, h),
      [[0, 'rgba(178,160,214,.16)'], [0.6, 'rgba(205,185,215,.05)'], [1, 'rgba(255,220,200,0)']],
    );
    fill(
      context.createLinearGradient(0, h, w, h * 0.4),
      [[0, 'rgba(255,253,248,.3)'], [0.5, 'rgba(255,253,248,.06)'], [1, 'rgba(60,58,66,.05)']],
    );
  });
  const glow = decal(floorPlane(width, depth), map, 0.6);
  glow.position.y = DECK + 0.002;
  return glow;
}

function createLid(screen) {
  const lid = new THREE.Group();
  const rim = standard({ color: '#d9dadd', metalness: 0.65, roughness: 0.34, envMapIntensity: 1.4 });
  const unlit = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
  lid.position.set(0, DECK + 0.012, -DEPTH / 2 + 0.045);
  lid.rotation.x = -0.42;
  screen.group.position.set(0, LID_HEIGHT - 0.06 - screen.size.height / 2, 0.0125);
  lid.add(
    mesh(slab(WIDTH, LID_HEIGHT, 0.05, 0.14, 0.014), rim, { at: [0, LID_HEIGHT / 2, -0.046] }),
    mesh(slab(WIDTH - 0.034, LID_HEIGHT - 0.034, 0.008, 0.124, 0.002), unlit('#2a282b'), { at: [0, LID_HEIGHT / 2, -0.003] }),
    mesh(slab(WIDTH - 0.046, LID_HEIGHT - 0.046, 0.006, 0.118, 0.002), unlit('#1c1a1d'), { at: [0, LID_HEIGHT / 2, 0.003] }),
    screen.group,
  );
  return lid;
}

export function createMacbook(wallpaper) {
  const group = new THREE.Group();
  const laptop = new THREE.Group();
  const screen = createScreen(wallpaper);
  const hinge = mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 3.2, 32),
    standard({ color: '#26262a', roughness: 0.38, metalness: 0.3 }),
    { at: [0, DECK - 0.012, -DEPTH / 2 + 0.055] },
  );
  hinge.rotation.z = Math.PI / 2;
  laptop.scale.setScalar(SCALE);
  laptop.add(
    ...createBody(), createKeyboard(DECK), ...createSpeakers(), ...createTrackpad(), ...createThumbNotch(),
    createScreenGlow(), hinge, createLid(screen), contactShadow(WIDTH - 0.12, DEPTH - 0.12, 0.12, 0.66),
  );
  group.add(laptop);
  return { group, screen, scale: SCALE };
}
