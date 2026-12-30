import * as THREE from 'three';

const LENGTH = 0.012;
const DENSITY = 165;
const LAYERS = 10;

const VELVET_EDGE = `
  float facing = abs(dot(normalize(normal), normalize(vViewPosition)));
  float towardSun = dot(normalize(normal), directionalLights[0].direction) * .5 + .5;
  outgoingLight += pow(1. - facing, 2.7) * mix(vec3(.24), diffuseColor.rgb, .6) * mix(.3, 1.1, towardSun);`;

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
        vec3 transformed = position + normal * vLayer * ${LENGTH.toFixed(4)};`);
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
        float strandWidth = .74 * (1. - vLayer * .7);
        float blur = length(fwidth(strand)) * .35 + .02;
        diffuseColor.a = step(vLayer * .55, variation) * (1. - smoothstep(strandWidth - blur, strandWidth + blur, distanceToStrand));
        if (diffuseColor.a < .02) discard;
        diffuseColor.rgb *= mix(.8, 1.04, vLayer) * (.86 + .28 * variation);`)
      .replace('#include <opaque_fragment>', `${VELVET_EDGE}
        #include <opaque_fragment>`);
  };
  return material;
}

export function createFurry(geometry) {
  const group = new THREE.Group();
  const skin = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
  );
  skin.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `${VELVET_EDGE}
      #include <opaque_fragment>`);
  };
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
