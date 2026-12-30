import * as THREE from 'three';
import { contactShadow } from './kit.js';
import { createPicture, createShadowShape } from './picture.js';

export function createMug(map, eye, handleTurn) {
  const body = createShadowShape(new THREE.CylinderGeometry(0.42, 0.42, 1.04, 64));
  body.position.y = 0.6;
  const handle = createShadowShape(new THREE.TorusGeometry(0.265, 0.06, 16, 48).translate(0.44, 0.55, 0));
  handle.rotation.y = handleTurn;

  const group = new THREE.Group();
  group.add(
    createPicture(map, eye, { middle: [0.165, 0.555, 0], size: [1.24, 1.42], order: 5 }),
    body,
    handle,
    contactShadow(0.66, 0.66, 0.33, 0.6),
  );
  return group;
}
