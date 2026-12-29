import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import * as THREE from 'three';
import { TALL } from '/src/desk/arrangements.js';
import { buildDesk, createRenderer } from '/src/desk/buildDesk.js';
import Desktop from '/src/desktop/Desktop.jsx';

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
const { scene, macbook, cats } = await buildDesk(renderer, TALL);
macbook.screen.paint(await paintDesktop());
macbook.screen.arrange({ width: window.innerWidth, height: window.innerHeight }, 0);
cats.animate(1.2, { x: 0, y: 0.1 });
document.body.append(renderer.domElement);
renderer.render(scene, camera);
document.body.dataset.ready = 'yes';
