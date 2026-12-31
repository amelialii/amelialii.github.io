import * as THREE from 'three';
import { ARRANGEMENT } from '/src/desk/arrangement.js';
import { buildDesk, createRenderer } from '/src/desk/buildDesk.js';

const renderer = createRenderer();
renderer.setPixelRatio(1);
renderer.setSize(1600, 1254);
const camera = new THREE.PerspectiveCamera(26, 1600 / 1254, 0.3, 90);
camera.position.fromArray(ARRANGEMENT.camera.from);
camera.lookAt(...ARRANGEMENT.camera.to);
if (new URLSearchParams(location.search).has('close')) camera.setViewOffset(1200, 940, 640, 540, 510, 400);
const { scene, macbook, cats } = await buildDesk(renderer);
macbook.screen.arrange({ width: 1600, height: 1254 }, camera, 0);
cats.animate(1.2, { x: 0, y: 0.1 });
document.body.append(renderer.domElement);
renderer.render(scene, camera);
