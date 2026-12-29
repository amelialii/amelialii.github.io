import * as THREE from 'three';
import { canvasTexture, roundedRect } from './kit.js';

const WIDTH = 3.41;
const HEIGHT = (WIDTH * 1330) / 2048;
const CORNER_RADIUS = 0.057;
const NOTCH = { width: 0.333, height: 0.063, radius: 0.022, bezelOverlap: 0.028 };
const BEZEL_COLOR = '#1c1a1d';
const GLARE_OPACITY = 0.13;

const { lerp } = THREE.MathUtils;

const unlit = (options) => new THREE.MeshBasicMaterial({ toneMapped: false, ...options });

function plane(material, depth, order) {
  const result = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  result.position.z = depth;
  result.renderOrder = order;
  return result;
}

function createCornerMask() {
  const shape = roundedRect(WIDTH + 0.004, HEIGHT + 0.004, 0.001);
  shape.holes.push(roundedRect(WIDTH, HEIGHT, CORNER_RADIUS, THREE.Path));
  const mask = new THREE.Mesh(new THREE.ShapeGeometry(shape, 24), unlit({ color: BEZEL_COLOR }));
  mask.position.z = 0.004;
  return mask;
}

function createNotch() {
  const notch = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.ShapeGeometry(roundedRect(NOTCH.width, NOTCH.height + NOTCH.bezelOverlap, NOTCH.radius), 12),
    unlit({ color: '#0d0c0f' }),
  );
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.0115, 24), unlit({ color: '#10131c' }));
  const glint = new THREE.Mesh(new THREE.CircleGeometry(0.004, 16), unlit({ color: '#26304a' }));
  body.position.y = (NOTCH.bezelOverlap - NOTCH.height) / 2;
  lens.position.set(0, -0.028, 0.0005);
  glint.position.set(-0.0033, -0.0247, 0.001);
  notch.add(body, lens, glint);
  notch.position.set(0, HEIGHT / 2, 0.0045);
  return notch;
}

function createGlare() {
  const map = canvasTexture(512, 332, (context, w, h) => {
    const light = context.createLinearGradient(w * 0.4, 0, w, h * 0.8);
    [[0, 0], [0.25, 0.42], [0.6, 0.14], [1, 0]]
      .forEach(([offset, alpha]) => light.addColorStop(offset, `rgba(255,255,255,${alpha})`));
    context.filter = 'blur(10px)';
    context.fillStyle = light;
    context.beginPath();
    context.moveTo(w * 0.5, -20);
    context.lineTo(w + 20, -20);
    context.lineTo(w + 20, h + 20);
    context.lineTo(w * 0.88, h + 20);
    context.fill();
  });
  const glare = plane(unlit({ map, transparent: true, opacity: GLARE_OPACITY, depthWrite: false }), 0.005, 3);
  glare.scale.set(WIDTH, HEIGHT, 1);
  return glare;
}

function createPaintedLayer(depth) {
  const layer = plane(unlit({ transparent: true, depthWrite: false }), depth, 1);
  layer.visible = false;
  layer.userData.size = { width: 0, height: 0 };
  return layer;
}

function paintLayer(layer, { canvas, width, height }) {
  layer.material.map?.dispose();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;
  layer.material.map = map;
  layer.material.needsUpdate = true;
  layer.userData.size = { width, height };
  layer.visible = true;
}

export function createScreen(wallpaper) {
  const group = new THREE.Group();
  const background = plane(unlit({ map: wallpaper }), 0, 0);
  background.scale.set(WIDTH, HEIGHT, 1);
  const menuBar = createPaintedLayer(0.001);
  const dock = createPaintedLayer(0.002);
  const glare = createGlare();
  group.add(background, menuBar, dock, createCornerMask(), createNotch(), glare);

  function visibleSize(aspect) {
    const width = Math.min(HEIGHT * aspect, WIDTH);
    return { width, height: width / aspect };
  }

  function arrange(viewport, zoom) {
    const visible = visibleSize(viewport.width / viewport.height);
    const unitsPerPixel = lerp(WIDTH, visible.width, zoom) / viewport.width;
    const edge = lerp(HEIGHT, visible.height, zoom) / 2;
    const bar = menuBar.userData.size;
    const dockSize = dock.userData.size;
    menuBar.scale.set(bar.width * unitsPerPixel, bar.height * unitsPerPixel, 1);
    menuBar.position.y = edge - (bar.height * unitsPerPixel) / 2;
    dock.scale.set(dockSize.width * unitsPerPixel, dockSize.height * unitsPerPixel, 1);
    dock.position.y = -edge + (dockSize.height * unitsPerPixel) / 2;
    glare.material.opacity = GLARE_OPACITY * (1 - zoom);
  }

  return {
    group,
    size: { width: WIDTH, height: HEIGHT },
    visibleSize,
    arrange,
    paint({ menuBar: barPicture, dock: dockPicture }) {
      paintLayer(menuBar, barPicture);
      paintLayer(dock, dockPicture);
    },
  };
}
