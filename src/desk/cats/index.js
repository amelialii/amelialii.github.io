import * as THREE from 'three';
import { createCat } from './cat.js';

const SPACING = 0.69;
const TURN_IN = 0.1;
const BLINK_EVERY = 4.3;
const BLINK_LENGTH = 0.22;

function breathe(cat, breath) {
  cat.body.scale.set(1 + breath * 0.006, 1 + breath * 0.016, 1 + breath * 0.008);
  cat.head.position.y = cat.headHeight + breath * 0.011;
}

export function createCats() {
  const group = new THREE.Group();
  const awake = createCat({
    coat: 'tuxedo', side: -1, asleep: false, headAt: [0, 0.43, 0.52], tail: 'up',
  });
  const sleeping = createCat({
    coat: 'ginger', side: 1, asleep: true, headAt: [-0.03, 0.42, 0.5], tail: 'curl',
  });
  awake.group.position.x = -SPACING;
  awake.group.rotation.y = TURN_IN;
  sleeping.group.position.x = SPACING;
  sleeping.group.rotation.y = -TURN_IN;
  group.add(awake.group, sleeping.group);
  group.traverse((part) => {
    if (part.geometry?.type === 'TubeGeometry') part.castShadow = false;
  });

  function animate(seconds, pointer) {
    const nuzzle = Math.max(0, Math.sin(seconds * 0.55)) ** 6;
    breathe(awake, Math.sin(seconds * 1.9));
    breathe(sleeping, Math.sin(seconds * 1.3 + 0.9));

    awake.head.rotation.set(pointer.y * 0.05, 0.02 + pointer.x * 0.14, -0.04 - nuzzle * 0.05);
    sleeping.head.rotation.set(0.04, -0.04, 0.1 + nuzzle * 0.04);

    awake.tail.rotation.y = Math.sin(seconds * 1.1) * 0.07 + Math.max(0, Math.sin(seconds * 0.9)) ** 10 * 0.2;
    sleeping.tail.rotation.y = Math.sin(seconds * 1.1 + 2) * 0.07
      - Math.max(0, Math.sin(seconds * 0.9 + 2.4)) ** 10 * 0.2;

    const sinceBlink = seconds % BLINK_EVERY;
    awake.setBlink(sinceBlink < BLINK_LENGTH ? Math.sin((sinceBlink / BLINK_LENGTH) * Math.PI) : 0);
    awake.lookAt(pointer);
  }

  return { group, animate };
}
