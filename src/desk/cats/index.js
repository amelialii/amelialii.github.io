import * as THREE from 'three';
import { createCat } from './cat.js';
import { paintFibers } from './velvet.js';

const BLINK_EVERY = 4.3;
const BLINK_LENGTH = 0.22;

// Stand a cat where its head should be, with the body trailing off behind it.
function placeByHead(cat, { x, z, turn }) {
  const { group, head } = cat;
  group.rotation.y = turn;
  group.position.set(
    x - head.position.x * Math.cos(turn) - head.position.z * Math.sin(turn),
    0,
    z + head.position.x * Math.sin(turn) - head.position.z * Math.cos(turn),
  );
}

function breathe(cat, breath) {
  cat.body.scale.set(1 + breath * 0.006, 1 + breath * 0.015, 1 + breath * 0.007);
  cat.head.position.y = cat.headHeight + breath * 0.008;
}

export function createCats() {
  const group = new THREE.Group();
  const awake = createCat({
    coat: 'tabby', build: 'sturdy', side: -1, asleep: false, headAt: [0.031, 0.281, 0.54], tail: 'up',
  });
  const sleeping = createCat({
    coat: 'ginger', build: 'slender', side: 1, asleep: true, headAt: [-0.051, 0.277, 0.52], tail: 'curl',
  });
  placeByHead(awake, { x: -0.485, z: 0.54, turn: 0.26 });
  placeByHead(sleeping, { x: 0.54, z: 0.44, turn: -0.5 });
  group.add(awake.group, sleeping.group);

  function animate(seconds, pointer) {
    const nuzzle = Math.max(0, Math.sin(seconds * 0.55)) ** 6;
    breathe(awake, Math.sin(seconds * 1.9));
    breathe(sleeping, Math.sin(seconds * 1.3 + 0.9));

    awake.head.rotation.set(-0.045 + pointer.y * 0.03, -0.2 + pointer.x * 0.075, -0.025 - nuzzle * 0.032);
    sleeping.head.rotation.set(-0.02, 0.4, 0.097 + nuzzle * 0.025);

    awake.tail.rotation.y = Math.sin(seconds * 1.1) * 0.07 + Math.max(0, Math.sin(seconds * 0.9)) ** 10 * 0.18;
    sleeping.tail.rotation.y = Math.sin(seconds * 1.1 + 2) * 0.07
      - Math.max(0, Math.sin(seconds * 0.9 + 2.4)) ** 10 * 0.18;

    const sinceBlink = seconds % BLINK_EVERY;
    awake.setBlink(sinceBlink < BLINK_LENGTH ? Math.sin((sinceBlink / BLINK_LENGTH) * Math.PI) : 0);
    awake.lookAt(pointer);
  }

  // The still view uses the same resting pose when motion is reduced.
  animate(0, { x: 0, y: 0 });
  const paintFur = (renderer, scene, view) => {
    paintFibers(renderer, scene, [...awake.velvets, ...sleeping.velvets], view);
  };
  return { group, animate, paintFur };
}
