import * as THREE from 'three';

const LENGTH = 0.026;
const DENSITY = 105;
const LAYERS = 14;

function furMaterial() {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 1, envMapIntensity: 0.9, transparent: true, depthWrite: false,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vSkin;
        varying float vLayer;`)
      .replace('#include <begin_vertex>', `
        vLayer = (float(gl_InstanceID) + 1.) / ${LAYERS}.;
        vSkin = position;
        vec3 droop = vec3(sin(position.y * 9.) * .3, -1., sin(position.x * 7.) * .3);
        vec3 transformed = position
          + normal * vLayer * ${LENGTH.toFixed(4)}
          + droop * vLayer * vLayer * ${(LENGTH * 0.55).toFixed(4)};`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vSkin;
        varying float vLayer;
        float hash3(vec3 p) {
          p = fract(p * .3183 + .1);
          p *= 17.;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 strand = vSkin * ${DENSITY.toFixed(1)};
        float variation = hash3(floor(strand));
        float distanceToStrand = length(fract(strand) - .5);
        float strandWidth = .72 * (1. - vLayer * .85);
        float blur = length(fwidth(strand)) * .6 + .03;
        diffuseColor.a = step(vLayer * .8, variation) * (1. - smoothstep(strandWidth - blur, strandWidth + blur, distanceToStrand));
        if (diffuseColor.a < .02) discard;
        diffuseColor.rgb *= mix(.74, 1.06, vLayer) * (.94 + .12 * variation);`);
  };
  return material;
}

export function createFurry(geometry) {
  const group = new THREE.Group();
  const skin = new THREE.Mesh(
    geometry,
    new THREE.MeshPhysicalMaterial({
      vertexColors: true, roughness: 0.8, sheen: 0.18, sheenRoughness: 0.5, sheenColor: '#ffe9d2',
    }),
  );
  skin.castShadow = true;
  skin.receiveShadow = true;
  const fur = new THREE.InstancedMesh(geometry, furMaterial(), LAYERS);
  const identity = new THREE.Matrix4();
  for (let layer = 0; layer < LAYERS; layer++) fur.setMatrixAt(layer, identity);
  fur.frustumCulled = false;
  fur.receiveShadow = true;
  group.add(skin, fur);
  return group;
}

export const FUR_LENGTH = LENGTH;
