import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import wallpaperUrl from '../desktop/wallpaper.webp';
import { ARRANGEMENT } from './arrangement.js';
import studioUrl from './assets/studio.hdr?url';
import { createBoba } from './boba.js';
import { createCats } from './cats';
import { createEarbuds } from './earbuds.js';
import { createMacbook } from './macbook.js';
import { createMug } from './mug.js';

const BACKGROUND = '#f6f4ef';

function createSun() {
  const sun = new THREE.DirectionalLight('#fff3e2', 2.2);
  sun.position.set(-5, 8, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 13;
  sun.shadow.blurSamples = 20;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, far: 40 });
  return sun;
}

function createFloor() {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.ShadowMaterial({ opacity: 0.2, color: '#3a2c20', depthWrite: false }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = -1;
  floor.receiveShadow = true;
  return floor;
}

function place(object, { x, z, turn = 0, scale = 1 }) {
  object.position.set(x, 0, z);
  object.rotation.y = turn;
  object.scale.setScalar(scale);
  return object;
}

export function createRenderer() {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  return renderer;
}

export async function buildDesk(renderer) {
  const pictures = new THREE.TextureLoader();
  const { laptop, mug, camera } = ARRANGEMENT;
  const downloads = Promise.all([
    new RGBELoader().loadAsync(studioUrl),
    pictures.loadAsync(wallpaperUrl),
    pictures.loadAsync(ARRANGEMENT.boba.picture),
    pictures.loadAsync(mug.picture),
  ]);
  // Shape the slowest things while the files are still on their way.
  const cats = createCats();
  const earbuds = createEarbuds();
  const [studio, wallpaper, bobaPicture, mugPicture] = await downloads;
  wallpaper.colorSpace = THREE.SRGBColorSpace;
  wallpaper.anisotropy = 16;

  const lightProbe = new THREE.PMREMGenerator(renderer);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BACKGROUND);
  scene.environment = lightProbe.fromEquirectangular(studio).texture;
  studio.dispose();
  lightProbe.dispose();

  const eyeFrom = ({ x, z }) => new THREE.Vector3(...camera.from).sub(new THREE.Vector3(x, 0, z));
  const macbook = createMacbook(wallpaper);
  const boba = createBoba(bobaPicture, eyeFrom(ARRANGEMENT.boba));
  scene.add(
    createSun(),
    place(macbook.group, laptop),
    place(createMug(mugPicture, eyeFrom(mug), mug.handleTurn), mug),
    place(boba.group, ARRANGEMENT.boba),
    place(cats.group, ARRANGEMENT.cats),
  );
  cats.paintFur(renderer, scene, camera);
  // The floor spans the whole view, so it would get in the way of painting the fur.
  scene.add(createFloor(), earbuds);
  return { scene, macbook, cats, boba };
}

export function disposeDesk(scene) {
  const textures = new Set([scene.environment]);
  scene.traverse((object) => {
    object.geometry?.dispose();
    for (const material of [object.material ?? []].flat()) {
      Object.values(material).filter((value) => value?.isTexture).forEach((texture) => textures.add(texture));
      material.dispose();
    }
    if (object.isInstancedMesh || object.isLight) object.dispose();
  });
  textures.forEach((texture) => texture.dispose());
}
