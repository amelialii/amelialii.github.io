import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import * as THREE from 'three';
import { buildDesk, createRenderer } from '/src/desk/buildDesk.js';
import Desktop from '/src/desktop/Desktop.jsx';
import bobaUrl from './boba-phone.webp';
import mugUrl from './mug-phone.webp';

const TALL = {
  laptop: { x: 0, z: -0.6 },
  mug: { x: 1.47, z: 2.35, handleTurn: -0.5, picture: mugUrl },
  boba: { x: 0.52, z: 1.75, picture: bobaUrl },
  cats: { x: -1.3, z: 2.05, turn: 0.1, scale: 0.74 },
  camera: { from: [0.12, 6.35, 12.9], to: [0.12, 0.62, 0.7] },
};

const WIDTH = 1200;
const HEIGHT = 1000;
const FULL_HEIGHT = 1320;
const CROP_TOP = 40;

async function paintDesktop() {
  const host = document.createElement('div');
  const root = createRoot(host);
  let desktop;
  document.body.append(host);
  flushSync(() => root.render(createElement(Desktop, {
    ref: (instance) => { desktop ??= instance; }, isActive: false, onClockChange() {},
  })));
  const pictures = await desktop.paint();
  root.unmount();
  host.remove();
  return pictures;
}

const renderer = createRenderer();
renderer.setSize(WIDTH, HEIGHT);
const camera = new THREE.PerspectiveCamera(28, WIDTH / FULL_HEIGHT, 0.3, 90);
camera.setViewOffset(WIDTH, FULL_HEIGHT, 0, CROP_TOP, WIDTH, HEIGHT);
camera.position.fromArray(TALL.camera.from);
camera.lookAt(...TALL.camera.to);
camera.updateMatrixWorld();
const { scene, macbook, cats } = await buildDesk(renderer, TALL);
macbook.screen.paint(await paintDesktop());
macbook.screen.arrange({ width: window.innerWidth, height: window.innerHeight }, camera, 0);
cats.animate(1.2, { x: 0, y: 0.1 });
document.body.append(renderer.domElement);
renderer.render(scene, camera);
document.body.dataset.ready = 'yes';
