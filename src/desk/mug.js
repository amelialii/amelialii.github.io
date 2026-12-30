import * as THREE from 'three';
import { canvasTexture, contactShadow, mesh, seededRandom, standard } from './kit.js';
import { blend, carve, sculptGeometry } from './sculpt.js';

const HEIGHT = 1.12;
const RADIUS = 0.42;
const WALL = 0.066;
const FLOOR = 0.1;
const COFFEE_TOP = HEIGHT - 0.032;
const HANDLE = { x: 0.44, y: 0.55, width: 0.255, height: 0.275, thickness: 0.056 };

const tub = (radius, floor, corner) => (x, y, z) => {
  const side = Math.hypot(x, z) - radius + corner;
  const below = floor - y + corner;
  return Math.min(Math.max(side, below), 0) + Math.hypot(Math.max(side, 0), Math.max(below, 0)) - corner;
};

const handle = (x, y, z) => {
  const across = (x - HANDLE.x) / HANDLE.width;
  const up = (y - HANDLE.y) / HANDLE.height;
  const length = Math.hypot(across, up);
  const slope = Math.hypot(across / HANDLE.width, up / HANDLE.height);
  const toRing = slope ? (length * (length - 1)) / slope : HANDLE.width;
  return Math.hypot(toRing, z * 0.84) - HANDLE.thickness;
};

const outside = blend([[tub(RADIUS, 0.004, 0.16), 0.01], [handle, 0.1]]);
const inside = tub(RADIUS - WALL, FLOOR, 0.12);
const mugShape = (x, y, z) => carve(carve(outside(x, y, z), HEIGHT - y, WALL * 0.9), inside(x, y, z), WALL * 0.9);

function latteArt(random) {
  return canvasTexture(1024, 1024, (context, size) => {
    const middle = size / 2;
    const crema = context.createRadialGradient(middle, middle, 60, middle, middle, middle);
    [[0, '#ab662a'], [0.7, '#99541c'], [0.9, '#824313'], [0.965, '#b47c42'], [1, '#d6ae78']]
      .forEach(([offset, color]) => crema.addColorStop(offset, color));
    context.fillStyle = crema;
    context.fillRect(0, 0, size, size);
    context.filter = 'blur(3px)';
    for (let i = 0; i < 700; i++) {
      const angle = random() * Math.PI * 2;
      const radius = 300 + random() * 200;
      context.fillStyle = `rgba(${random() > 0.5 ? '232,186,128' : '92,48,16'},${random() * 0.2})`;
      context.beginPath();
      context.arc(middle + Math.cos(angle) * radius, middle + Math.sin(angle) * radius, 2 + random() * 6, 0, Math.PI * 2);
      context.fill();
    }
    // Drawn tall, because the desk view flattens it back into a heart.
    const heart = (scale, y, color) => {
      const w = 300 * scale;
      const h = 760 * scale;
      context.fillStyle = color;
      context.beginPath();
      context.moveTo(middle, y + h * 0.5);
      context.bezierCurveTo(middle - w * 0.55, y + h * 0.22, middle - w * 1.15, y - h * 0.04, middle - w, y - h * 0.3);
      context.bezierCurveTo(middle - w * 0.86, y - h * 0.56, middle - w * 0.2, y - h * 0.56, middle, y - h * 0.24);
      context.bezierCurveTo(middle + w * 0.2, y - h * 0.56, middle + w * 0.86, y - h * 0.56, middle + w, y - h * 0.3);
      context.bezierCurveTo(middle + w * 1.15, y - h * 0.04, middle + w * 0.55, y + h * 0.22, middle, y + h * 0.5);
      context.fill();
    };
    heart(1, middle + 20, '#fbf0dd');
    heart(0.72, middle - 6, '#ad6a2c');
    heart(0.6, middle - 6, '#fbf0dd');
  });
}

function createCoffee(random, tent) {
  const surface = new THREE.CircleGeometry(RADIUS - WALL + 0.004, 96);
  const coffee = mesh(
    surface,
    standard({ map: latteArt(random), roughness: 0.5, envMap: tent }),
    { at: [0, COFFEE_TOP, 0], castShadow: false },
  );
  coffee.rotation.set(-Math.PI / 2, 0, 0.2);
  return coffee;
}

export function createMug(tent) {
  const group = new THREE.Group();
  const glaze = standard({ color: '#cfc3b3', roughness: 0.12, envMap: tent, dithering: true });
  const body = sculptGeometry(mugShape, {
    min: [-0.47, -0.03, -0.47], max: [0.8, HEIGHT + 0.04, 0.47], cell: 0.016,
  });
  group.add(mesh(body, glaze), createCoffee(seededRandom(9), tent), contactShadow(0.66, 0.66, 0.33, 0.6));
  return group;
}
