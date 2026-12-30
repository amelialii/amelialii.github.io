import * as THREE from 'three';

const GRAIN = 95;

export const glslColor = (hex) => `vec3(${new THREE.Color(hex).toArray().map((channel) => channel.toFixed(4)).join(', ')})`;

export function createVelvet(geometry, { base, white, markings = '' }) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vSkin;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vSkin = position;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vSkin;
        float hash3(vec3 p) {
          p = fract(p * .3183 + .1);
          p *= 17.;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }`)
      .replace('#include <color_fragment>', `
        vec3 coat = ${glslColor(base)};
        float whiteness = vColor.r;
        ${markings}
        diffuseColor.rgb = mix(coat, ${glslColor(white)}, clamp(whiteness, 0., 1.))
          * (.93 + .14 * hash3(floor(vSkin * ${GRAIN}.)));`)
      .replace('#include <opaque_fragment>', `
        float facing = abs(dot(normalize(normal), normalize(vViewPosition)));
        float towardSun = dot(normalize(normal), directionalLights[0].direction) * .5 + .5;
        outgoingLight += pow(1. - facing, 2.2) * mix(vec3(.2), diffuseColor.rgb, .6) * mix(.2, 1., towardSun);
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `velvet-${base}-${white}-${markings}`;
  const velvet = new THREE.Mesh(geometry, material);
  velvet.castShadow = true;
  velvet.receiveShadow = true;
  return velvet;
}
