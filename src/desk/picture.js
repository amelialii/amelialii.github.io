import * as THREE from 'three';
import { mesh } from './kit.js';

// The drinks are flat pictures that tools/boba.cpp and tools/mug.cpp draw from
// where the camera rests. `middle` and `size` must match the numbers there.
export function createPicture(map, eye, { middle, size, order }) {
  map.premultiplyAlpha = true;
  const picture = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.ShaderMaterial({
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
  picture.position.set(...middle);
  picture.renderOrder = order;
  picture.lookAt(eye);
  return picture;
}

// A flat picture casts a flat shadow, so unseen shapes cast it instead.
export function createShadowShape(geometry) {
  return mesh(geometry, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
}
