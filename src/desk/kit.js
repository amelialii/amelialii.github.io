import * as THREE from 'three';

export const standard = (options) => new THREE.MeshStandardMaterial(options);
export const physical = (options) => new THREE.MeshPhysicalMaterial(options);
export const points2 = (pairs) => pairs.map(([x, y]) => new THREE.Vector2(x, y));
export const layFlat = (geometry) => geometry.rotateX(-Math.PI / 2);

export function mesh(geometry, material, { at = [0, 0, 0], castShadow = true, order = 0 } = {}) {
  const result = new THREE.Mesh(geometry, material);
  result.position.set(...at);
  result.castShadow = castShadow;
  result.receiveShadow = true;
  result.renderOrder = order;
  return result;
}

export function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

export function canvasTexture(width, height, draw, { colorSpace = THREE.SRGBColorSpace } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = colorSpace;
  texture.anisotropy = 16;
  return texture;
}

export function verticalGradient(context, height, stops) {
  const gradient = context.createLinearGradient(0, 0, 0, height);
  stops.forEach(([offset, color]) => gradient.addColorStop(offset, color));
  return gradient;
}

export function roundedRect(width, height, radius, Path = THREE.Shape) {
  const x = width / 2;
  const y = height / 2;
  const path = new Path();
  path.moveTo(-x + radius, -y);
  path.lineTo(x - radius, -y);
  path.absarc(x - radius, -y + radius, radius, -Math.PI / 2, 0);
  path.lineTo(x, y - radius);
  path.absarc(x - radius, y - radius, radius, 0, Math.PI / 2);
  path.lineTo(-x + radius, y);
  path.absarc(-x + radius, y - radius, radius, Math.PI / 2, Math.PI);
  path.lineTo(-x, -y + radius);
  path.absarc(-x + radius, -y + radius, radius, Math.PI, Math.PI * 1.5);
  return path;
}

export function slab(width, height, thickness, radius, bevel) {
  const shape = roundedRect(width - bevel * 2, height - bevel * 2, radius - bevel);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: thickness - bevel * 2,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 14,
  });
  return geometry.translate(0, 0, bevel);
}

export function contactShadow(width, depth, radius, opacity) {
  const pad = 0.3;
  const fullWidth = width + pad * 2;
  const fullDepth = depth + pad * 2;
  const scale = 256 / Math.max(fullWidth, fullDepth);
  const map = canvasTexture(Math.round(fullWidth * scale), Math.round(fullDepth * scale), (context, w) => {
    context.shadowColor = '#2a1c12';
    context.shadowBlur = 0.14 * scale;
    context.shadowOffsetX = w * 2;
    context.beginPath();
    context.roundRect(pad * scale - w * 2, pad * scale, width * scale, depth * scale, radius * scale);
    context.fill();
  });
  const shadow = new THREE.Mesh(
    layFlat(new THREE.PlaneGeometry(fullWidth, fullDepth)),
    new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false, toneMapped: false }),
  );
  shadow.position.y = 0.002;
  shadow.renderOrder = -0.5;
  return shadow;
}

export function clearPlastic(baseAlpha, edgeAlpha, color = '#e4eaec') {
  const material = physical({
    color,
    transparent: true,
    roughness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    depthWrite: false,
    side: THREE.DoubleSide,
    envMapIntensity: 1.25,
  });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float edge = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 2.6);
      float shine = max(totalSpecular.r, max(totalSpecular.g, totalSpecular.b));
      diffuseColor.a = clamp(${baseAlpha.toFixed(3)} + edge * ${edgeAlpha.toFixed(3)} + shine * .55, 0., .95);
      #include <opaque_fragment>`,
    );
  };
  material.customProgramCacheKey = () => `clear-plastic-${baseAlpha}-${edgeAlpha}`;
  return material;
}
