import * as THREE from 'three';
import { contactShadow } from './kit.js';
import { createPicture, createShadowShape } from './picture.js';

export function createBoba(map, eye) {
  const cup = createShadowShape(new THREE.CylinderGeometry(0.455, 0.328, 1.07, 64));
  cup.position.y = 0.565;
  const straw = createShadowShape(new THREE.CylinderGeometry(0.06, 0.06, 1.62, 32));
  straw.position.y = 1.44;
  straw.rotation.z = -0.12;

  const group = new THREE.Group();
  group.add(
    createPicture(map, eye, { middle: [0.03, 1.12, 0], size: [1.24, 2.44], order: 4 }),
    cup,
    straw,
    contactShadow(0.6, 0.6, 0.3, 0.45),
  );

  // Points over the cup and straw, for the clickable area.
  const outline = [cup, straw].flatMap((shape) => {
    shape.updateMatrix();
    const { position } = shape.geometry.attributes;
    return Array.from({ length: position.count }, (_, i) => (
      new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(shape.matrix)
    ));
  });
  return { group, outline };
}
