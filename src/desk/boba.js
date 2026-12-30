import * as THREE from 'three';
import { contactShadow, mesh } from './kit.js';

// The drink is a flat picture that tools/boba.cpp draws from where the camera
// rests. These two measurements must match the ones in that file.
const MIDDLE = new THREE.Vector3(0.03, 1.12, 0);
const SIZE = [1.24, 2.44];

function createPicture(map, eye) {
  map.premultiplyAlpha = true;
  const picture = new THREE.Mesh(new THREE.PlaneGeometry(...SIZE), new THREE.ShaderMaterial({
    uniforms: { map: { value: map } },
    vertexShader: `
      varying vec2 spot;
      void main() {
        spot = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D map;
      varying vec2 spot;
      void main() {
        gl_FragColor = texture2D(map, spot, -0.5);
      }
    `,
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
  }));
  picture.position.copy(MIDDLE);
  picture.renderOrder = 4;
  picture.lookAt(eye);
  return picture;
}

// A flat picture casts a flat shadow, so an unseen cup and straw cast it instead.
function createShadowShapes() {
  const unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const cup = mesh(new THREE.CylinderGeometry(0.455, 0.328, 1.07, 64), unseen, { at: [0, 0.565, 0] });
  const straw = mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.62, 32), unseen, { at: [0, 1.44, 0] });
  straw.rotation.z = -0.12;
  return [cup, straw];
}

export function createBoba(map, eye) {
  const group = new THREE.Group();
  group.add(createPicture(map, eye), ...createShadowShapes(), contactShadow(0.6, 0.6, 0.3, 0.45));
  return group;
}
