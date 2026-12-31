import * as THREE from 'three';
import { ARRANGEMENT } from '/src/desk/arrangement.js';
import { buildDesk, createRenderer } from '/src/desk/buildDesk.js';
import { FIELD_OF_VIEW } from '/src/desk/deskView.js';
import { paintDesktop } from '/tools/paintDesktop.js';

// Same camera as the 3D desk, so the two line up. Its shape must match .desk-poster in home.css.
const WIDTH = 1690;
const HEIGHT = 1300;

const renderer = createRenderer();
renderer.setSize(WIDTH, HEIGHT);
const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, WIDTH / HEIGHT, 0.3, 90);
camera.position.fromArray(ARRANGEMENT.camera.from);
camera.lookAt(...ARRANGEMENT.camera.to);
camera.updateMatrixWorld();
const { scene, macbook, cats } = await buildDesk(renderer);
macbook.screen.paint(await paintDesktop());
macbook.screen.arrange({ width: window.innerWidth, height: window.innerHeight }, camera, 0);
cats.animate(1.2, { x: 0, y: 0 });
document.body.append(renderer.domElement);
renderer.render(scene, camera);
