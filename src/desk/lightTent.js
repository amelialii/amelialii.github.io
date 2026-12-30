import * as THREE from 'three';

export const sideLights = `
  float softbox(vec3 ray, float turn, float halfWidth, float low, float high) {
    float around = abs(atan(ray.x, ray.z) - turn);
    float height = atan(ray.y, length(ray.xz));
    return (1.0 - smoothstep(halfWidth - 0.05, halfWidth + 0.05, around))
      * smoothstep(low - 0.15, low + 0.15, height)
      * (1.0 - smoothstep(high - 0.15, high + 0.15, height));
  }

  float sideLights(vec3 ray) {
    return softbox(ray, -1.45, 0.19, -0.95, 0.9) + softbox(ray, 1.85, 0.08, -0.9, 0.6) * 0.75;
  }
`;

// The drinks reflect this photo tent instead of the room. Its tall side lights
// draw long highlights, and its dim back wall keeps the coffee and tea rich.
export function createLightTent(generator) {
  const tent = new THREE.Mesh(
    new THREE.SphereGeometry(10, 64, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: `
        varying vec3 vRay;
        void main() {
          vRay = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vRay;
        ${sideLights}
        void main() {
          vec3 ray = normalize(vRay);
          float room = mix(0.50, 1.1, smoothstep(-0.2, 0.9, ray.y));
          float behind = smoothstep(0.30, 0.95, -ray.z);
          room = mix(room, 0.30, behind * smoothstep(0.02, 0.12, ray.y) * (1.0 - smoothstep(0.35, 0.85, ray.y)));
          room = mix(room, 1.15, behind * smoothstep(0.02, 0.10, -ray.y));
          gl_FragColor = vec4(vec3(1.0, 0.985, 0.96) * (room + sideLights(ray) * 10.0), 1.0);
        }
      `,
    }),
  );
  const { texture } = generator.fromScene(new THREE.Scene().add(tent));
  tent.geometry.dispose();
  tent.material.dispose();
  return texture;
}
