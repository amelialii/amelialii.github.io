import * as THREE from 'three';
import { createCat } from './cat.js';
import { paintFibers } from './velvet.js';

const BLINK_EVERY = 4.3;
const BLINK_LENGTH = 0.22;
const OUTLINE_POINTS = 120;

// Both cats share one space, with the middle of the sleeping cat's curl at 0, 0.
const AWAKE_POSE = {
  at: [-1.02, -1.03],
  turn: 0.05,
  curl: 2.6,
  stretch: 1.1,
  rise: 0.35,
  legs: [0.4, 0.5],
  head: { at: [0.165, 0.6, 0.38], turn: [-0.25, 0.12, -0.25] },
  tail: [
    [0, 0.26, -1.2], [0.28, 0.17, -1.02], [0.58, 0.12, -0.8], [0.83, 0.12, -0.5],
    [0.95, 0.12, -0.15], [0.93, 0.12, 0.16], [0.79, 0.12, 0.41],
  ],
};
const SLEEPING_POSE = {
  at: [-0.349, -0.362],
  turn: -0.35,
  curl: 3.05,
  stretch: 1.06,
  rise: 0,
  legs: [0.28, 0.3],
  head: { at: [0.13, 0.3, 0.46], turn: [-0.05, 0.3, 0.2] },
  tail: [[0.6, 0.28, -0.16], [0.53, 0.22, -0.05], [0.36, 0.24, 0.05], [0.12, 0.21, 0.15], [-0.12, 0.15, 0.25]],
};

function breathe(cat, breath) {
  cat.body.scale.set(1 + breath * 0.006, 1 + breath * 0.015, 1 + breath * 0.007);
  cat.head.position.y = cat.headHeight + breath * 0.008;
}

function turnHead({ head, headTurn: [x, y, z] }, nod, look, tilt) {
  head.rotation.set(x + nod, y + look, z + tilt);
}

export function createCats() {
  const group = new THREE.Group();
  const awake = createCat({
    coat: 'tabby', build: 'sturdy', asleep: false, outerCheek: -1, pose: AWAKE_POSE,
  });
  const sleeping = createCat({
    coat: 'ginger', build: 'slender', asleep: true, outerCheek: 1, pose: SLEEPING_POSE,
  });
  const velvets = [...awake.velvets, ...sleeping.velvets];
  group.add(awake.group, sleeping.group);

  function animate(seconds, pointer) {
    const nuzzle = Math.max(0, Math.sin(seconds * 0.55)) ** 6;
    const flick = Math.max(0, Math.sin(seconds * 0.9)) ** 10;
    breathe(awake, Math.sin(seconds * 1.9));
    breathe(sleeping, Math.sin(seconds * 1.3 + 0.9));
    turnHead(awake, pointer.y * 0.03, pointer.x * 0.075, -nuzzle * 0.032);
    turnHead(sleeping, 0, 0, nuzzle * 0.025);
    // Only ever swing away from the sleeping cat.
    awake.tail.rotation.y = (1 + Math.sin(seconds * 1.1)) * 0.01 + flick * 0.05;

    const sinceBlink = seconds % BLINK_EVERY;
    awake.setBlink(sinceBlink < BLINK_LENGTH ? Math.sin((sinceBlink / BLINK_LENGTH) * Math.PI) : 0);
    awake.lookAt(pointer);
  }

  // The still view uses the same resting pose when motion is reduced.
  animate(0, { x: 0, y: 0 });

  const paintFur = (renderer, scene, view) => {
    scene.updateMatrixWorld();
    awake.neighbors.value = sleeping.bulk();
    sleeping.neighbors.value = awake.bulk();
    paintFibers(renderer, scene, velvets, view);
  };

  // Points all over the resting cats. Unlike the cats themselves, they hold still
  // through every breath and tail flick, which keeps the clickable area steady.
  group.updateMatrixWorld();
  const outline = velvets.flatMap(({ core }) => {
    const { position } = core.geometry.attributes;
    return Array.from({ length: OUTLINE_POINTS }, (_, i) => (
      new THREE.Vector3()
        .fromBufferAttribute(position, Math.floor((i * position.count) / OUTLINE_POINTS))
        .applyMatrix4(core.matrixWorld)
    ));
  });
  return { group, animate, paintFur, outline };
}
