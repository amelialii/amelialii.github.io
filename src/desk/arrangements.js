import bobaUrl from './assets/boba.webp';
import mugUrl from './assets/mug.webp';

// The drinks' pictures fit these spots and this camera. Moving any of them means
// drawing the pictures again with tools/boba.cpp and tools/mug.cpp.
export const WIDE = {
  laptop: { x: -0.25, z: 0 },
  mug: { x: 3.47, z: 1.05, handleTurn: -0.45, picture: mugUrl },
  boba: { x: 2.62, z: -0.2, picture: bobaUrl },
  cats: { x: -3.78, z: 0.3, turn: 0.14, scale: 0.85 },
  camera: { from: [-0.25, 3.9, 13], to: [-0.25, 0.98, 0], fitAspect: 1.62 },
};
