import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import * as THREE from 'three';
import { ARRANGEMENT } from '/src/desk/arrangement.js';
import { buildDesk, createRenderer } from '/src/desk/buildDesk.js';
import Desktop from '/src/desktop/Desktop.jsx';

const WIDTH = 1200;
const HEIGHT = 940;
const FIELD_OF_VIEW = 26;
const SHIFT = { right: 52, down: -10 };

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
const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, WIDTH / HEIGHT, 0.3, 90);
camera.setViewOffset(WIDTH, HEIGHT, SHIFT.right, SHIFT.down, WIDTH, HEIGHT);
camera.position.fromArray(ARRANGEMENT.camera.from);
camera.lookAt(...ARRANGEMENT.camera.to);
camera.updateMatrixWorld();
const { scene, macbook, cats } = await buildDesk(renderer);
macbook.screen.paint(await paintDesktop());
macbook.screen.arrange({ width: window.innerWidth, height: window.innerHeight }, camera, 0);
cats.animate(1.2, { x: 0, y: 0.1 });
document.body.append(renderer.domElement);
renderer.render(scene, camera);
document.body.dataset.ready = 'yes';
