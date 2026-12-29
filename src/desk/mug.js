import * as THREE from 'three';
import { canvasTexture, contactShadow, mesh, physical, points2, seededRandom, standard } from './kit.js';

const HEIGHT = 1.12;

const smooth = (pairs, segments) => new THREE.SplineCurve(points2(pairs)).getPoints(segments);

function handleGeometry(pairs) {
  const curve = new THREE.CatmullRomCurve3(pairs.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const rings = 72;
  const sides = 28;
  const positions = [];
  const indices = [];
  const squared = (value) => Math.sign(value) * Math.abs(value) ** 0.85;
  for (let ring = 0; ring <= rings; ring++) {
    const t = ring / rings;
    const point = curve.getPoint(t);
    const tangent = curve.getTangent(t);
    const flare = Math.exp(-((t / 0.1) ** 2)) + Math.exp(-(((1 - t) / 0.1) ** 2));
    const thickness = 0.034 * (1 + flare * 0.9);
    const depth = 0.058 * (1 + flare * 0.55);
    for (let side = 0; side < sides; side++) {
      const angle = (side / sides) * Math.PI * 2;
      const out = squared(Math.cos(angle)) * thickness;
      positions.push(point.x - tangent.y * out, point.y + tangent.x * out, squared(Math.sin(angle)) * depth);
      if (ring < rings) {
        const a = ring * sides + side;
        const b = ring * sides + ((side + 1) % sides);
        indices.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function glazeBumps(random) {
  return canvasTexture(128, 128, (context, w, h) => {
    context.fillStyle = '#808080';
    context.fillRect(0, 0, w, h);
    context.filter = 'blur(2.7px)';
    for (let i = 0; i < 260; i++) {
      context.fillStyle = random() > 0.5 ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.1)';
      context.beginPath();
      context.ellipse(random() * w, random() * h, 5 + random() * 14, 1 + random() * 2.8, 0, 0, Math.PI * 2);
      context.fill();
    }
  }, { colorSpace: THREE.NoColorSpace });
}

function latteArt(random) {
  return canvasTexture(1024, 1024, (context) => {
    context.scale(2, 2);
    const coffee = context.createRadialGradient(256, 256, 60, 256, 256, 256);
    [[0, '#a9682f'], [0.72, '#93561f'], [0.92, '#7a4217'], [0.975, '#c08a50'], [1, '#6b3a16']]
      .forEach(([offset, color]) => coffee.addColorStop(offset, color));
    context.fillStyle = coffee;
    context.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 900; i++) {
      const angle = random() * Math.PI * 2;
      const radius = 150 + random() * 100;
      context.fillStyle = `rgba(${random() > 0.5 ? '226,178,118' : '86,44,14'},${random() * 0.22})`;
      context.beginPath();
      context.arc(256 + Math.cos(angle) * radius, 256 + Math.sin(angle) * radius, 0.6 + random() * 1.6, 0, Math.PI * 2);
      context.fill();
    }
    const leaf = (size, y, color) => {
      context.fillStyle = color;
      context.beginPath();
      context.moveTo(256, y + 62 * size);
      context.bezierCurveTo(256 - 165 * size, y + 20 * size, 256 - 140 * size, y - 78 * size, 256, y - 36 * size);
      context.bezierCurveTo(256 + 140 * size, y - 78 * size, 256 + 165 * size, y + 20 * size, 256, y + 62 * size);
      context.fill();
    };
    context.filter = 'blur(1.6px)';
    [[1.12, 312], [1.02, 276], [0.88, 240], [0.72, 206], [0.54, 176], [0.36, 150]].forEach(([size, y]) => {
      leaf(size, y, '#f6e9d3');
      leaf(size * 0.8, y - 13 * size, '#a7682f');
    });
    leaf(0.24, 132, '#f6e9d3');
    context.strokeStyle = '#f0dfc4';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(256, 118);
    context.lineTo(256, 384);
    context.stroke();
  });
}

export function createMug() {
  const group = new THREE.Group();
  const random = seededRandom(9);
  const ceramic = physical({
    color: '#f4efe7',
    roughness: 0.34,
    clearcoat: 0.85,
    clearcoatRoughness: 0.1,
    bumpMap: glazeBumps(random),
    bumpScale: 0.5,
    side: THREE.DoubleSide,
  });
  const unglazed = standard({ color: '#cdbfae', roughness: 0.95 });
  const profile = [
    ...smooth([[0.318, 0.032], [0.35, 0.05], [0.378, 0.1], [0.39, 0.2], [0.394, 0.5], [0.396, 0.85], [0.4, HEIGHT - 0.03]], 60),
    ...smooth([[0.4, HEIGHT - 0.03], [0.399, HEIGHT - 0.01], [0.388, HEIGHT], [0.374, HEIGHT - 0.006], [0.366, HEIGHT - 0.03]], 16),
    ...smooth([[0.366, HEIGHT - 0.03], [0.362, 0.7], [0.356, 0.2], [0.3, 0.1], [0, 0.09]], 24),
  ];
  const foot = points2([[0, 0.02], [0.27, 0.02], [0.275, 0.002], [0.31, 0.002], [0.32, 0.034]]);
  const handle = [[0.375, 0.9], [0.5, 0.925], [0.62, 0.87], [0.672, 0.72], [0.655, 0.54], [0.57, 0.4], [0.375, 0.315]];
  const coffee = mesh(
    new THREE.CircleGeometry(0.365, 96),
    physical({ map: latteArt(random), roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.2 }),
    { at: [0, HEIGHT - 0.065, 0], castShadow: false },
  );
  coffee.rotation.x = -Math.PI / 2;
  group.add(
    mesh(new THREE.LatheGeometry(profile, 128), ceramic),
    mesh(new THREE.LatheGeometry(foot, 96), unglazed),
    mesh(handleGeometry(handle), ceramic),
    coffee,
    contactShadow(0.62, 0.62, 0.31, 0.6),
  );
  return group;
}
