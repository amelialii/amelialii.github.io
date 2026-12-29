import * as THREE from 'three';

export const mix = (a, b, t) => a + (b - a) * t;
export const clamp01 = (value) => Math.min(1, Math.max(0, value));
export const ramp = (from, to, value) => {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

export const ellipsoid = (cx, cy, cz, rx, ry = rx, rz = rx) => (x, y, z) => {
  const a = (x - cx) / rx;
  const b = (y - cy) / ry;
  const c = (z - cz) / rz;
  const length = Math.hypot(a, b, c);
  const slope = Math.hypot(a / rx, b / ry, c / rz);
  return slope ? (length * (length - 1)) / slope : -Math.min(rx, ry, rz);
};

export const capsule = (from, to, fromRadius, toRadius = fromRadius) => {
  const [dx, dy, dz] = to.map((value, axis) => value - from[axis]);
  const lengthSquared = dx ** 2 + dy ** 2 + dz ** 2;
  return (x, y, z) => {
    const t = clamp01(((x - from[0]) * dx + (y - from[1]) * dy + (z - from[2]) * dz) / lengthSquared);
    return Math.hypot(x - from[0] - dx * t, y - from[1] - dy * t, z - from[2] - dz * t) - mix(fromRadius, toRadius, t);
  };
};

export const blend = (parts, floor = -Infinity) => (x, y, z) => {
  let distance = 9;
  for (const [shape, softness] of parts) {
    const next = shape(x, y, z);
    const overlap = Math.max(softness - Math.abs(distance - next), 0) / softness;
    distance = Math.min(distance, next) - overlap * overlap * softness * 0.25;
  }
  return Math.max(distance, floor - y);
};

const CORNERS = Array.from({ length: 8 }, (_, i) => [i & 1, (i >> 1) & 1, i >> 2]);
const EDGES = CORNERS.flatMap((_, a) => (
  CORNERS.map((__, b) => [a, b]).filter(([, b]) => b > a && [1, 2, 4].includes(a ^ b))
));
const SLOPE_STEP = 0.004;

export function sculptGeometry(shape, { min, max, cell, paint }) {
  const [nx, ny, nz] = min.map((low, axis) => Math.ceil((max[axis] - low) / cell) + 1);
  const index = (i, j, k) => i + nx * (j + ny * k);
  const field = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        field[index(i, j, k)] = shape(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
      }
    }
  }

  const normalAt = (x, y, z) => {
    const a = shape(x + SLOPE_STEP, y, z) - shape(x - SLOPE_STEP, y, z);
    const b = shape(x, y + SLOPE_STEP, z) - shape(x, y - SLOPE_STEP, z);
    const c = shape(x, y, z + SLOPE_STEP) - shape(x, y, z - SLOPE_STEP);
    const length = Math.hypot(a, b, c) || 1;
    return [a / length, b / length, c / length];
  };

  const vertexAt = new Int32Array(nx * ny * nz).fill(-1);
  const positions = [];
  const normals = [];
  const colors = [];
  const indices = [];
  const color = new THREE.Color();
  const values = new Float32Array(8);

  const addVertex = (i, j, k) => {
    let inside = 0;
    CORNERS.forEach(([a, b, c], corner) => {
      values[corner] = field[index(i + a, j + b, k + c)];
      if (values[corner] <= 0) inside++;
    });
    if (inside === 0 || inside === 8) return;
    const sum = [0, 0, 0];
    let crossings = 0;
    for (const [a, b] of EDGES) {
      if (values[a] > 0 === values[b] > 0) continue;
      const t = values[a] / (values[a] - values[b]);
      sum.forEach((_, axis) => { sum[axis] += mix(CORNERS[a][axis], CORNERS[b][axis], t); });
      crossings++;
    }
    const rough = [i, j, k].map((step, axis) => min[axis] + (step + sum[axis] / crossings) * cell);
    const direction = normalAt(...rough);
    const distance = shape(...rough);
    const point = rough.map((value, axis) => value - direction[axis] * distance);
    vertexAt[index(i, j, k)] = positions.length / 3;
    positions.push(...point);
    normals.push(...normalAt(...point));
    color.set(paint(...point));
    colors.push(color.r, color.g, color.b);
  };
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) addVertex(i, j, k);
    }
  }

  const addQuad = (a, b, c, d, flipped) => {
    if (Math.min(a, b, c, d) < 0) return;
    if (flipped) indices.push(a, c, b, a, d, c);
    else indices.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const outside = field[index(i, j, k)] > 0;
        const here = vertexAt[index(i, j, k)];
        const x = vertexAt[index(i - 1, j, k)];
        const y = vertexAt[index(i, j - 1, k)];
        const z = vertexAt[index(i, j, k - 1)];
        if (outside !== field[index(i + 1, j, k)] > 0) addQuad(vertexAt[index(i, j - 1, k - 1)], z, here, y, outside);
        if (outside !== field[index(i, j + 1, k)] > 0) addQuad(vertexAt[index(i - 1, j, k - 1)], x, here, z, outside);
        if (outside !== field[index(i, j, k + 1)] > 0) addQuad(vertexAt[index(i - 1, j - 1, k)], y, here, x, outside);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}
