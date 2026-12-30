import bobaUrl from './assets/boba.webp';
import mugUrl from './assets/mug.webp';

// The drinks' pictures fit these spots and this camera. Moving any of them means
// drawing the pictures again with tools/boba.cpp and tools/mug.cpp.
export const ARRANGEMENT = {
  laptop: { x: 0.5, z: -0.2, turn: -0.42 },
  mug: { x: -2.6, z: -1.25, handleTurn: -0.45, picture: mugUrl },
  boba: { x: 3.75, z: 0, picture: bobaUrl },
  cats: { x: -1.32, z: 2.43, scale: 0.85 },
  camera: { from: [0.4, 11.1, 10.2], to: [0.4, 0.72, -0.12], fitAspect: 1.38 },
};
