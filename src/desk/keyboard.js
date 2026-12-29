import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { canvasTexture, layFlat, mesh, physical, slab, standard } from './kit.js';

const WIDTH = 2.79;
const PITCH = WIDTH / 14.5;
const DEPTH = PITCH * 6;
const GAP = 0.03;
const PIXELS_PER_UNIT = 1000;
const FONT_FAMILY = '-apple-system, "SF Pro Text", "Helvetica Neue", sans-serif';

export const KEYBOARD = { width: WIDTH, depth: DEPTH, back: -1.045 };

const key = (label, { width = 1, upper = '', kind = 'letter' } = {}) => ({ label, width, upper, kind });
const letters = (text) => [...text].map((letter) => key(letter));
const pairs = (...labels) => labels.map(([upper, label]) => key(label, { upper }));
const modifier = (label, upper, kind, width = 1) => key(label, { upper, kind, width });

const FUNCTION_SYMBOLS = ['☼', '☀', '▦', '⌕', '●', '☾', '◂◂', '▸❙❙', '▸▸', '◁', '◁)', '◁))'];
const TEXT_STYLE = '\uFE0E';

const ROWS = [
  [
    key('esc', { width: 1.5, kind: 'left' }),
    ...FUNCTION_SYMBOLS.map((symbol) => key(symbol + TEXT_STYLE, { kind: 'function' })),
    key('', { kind: 'fingerprint' }),
  ],
  [
    ...pairs('~`', '!1', '@2', '#3', '$4', '%5', '^6', '&7', '*8', '(9', ')0', '_-', '+='),
    key('delete', { width: 1.5, kind: 'right' }),
  ],
  [key('tab', { width: 1.5, kind: 'left' }), ...letters('QWERTYUIOP'), ...pairs('{[', '}]', '|\\')],
  [
    key('caps lock', { width: 1.75, kind: 'left' }), ...letters('ASDFGHJKL'), ...pairs(':;', '"\''),
    key('return', { width: 1.75, kind: 'right' }),
  ],
  [
    key('shift', { width: 2.25, kind: 'left' }), ...letters('ZXCVBNM'), ...pairs('<,', '>.', '?/'),
    key('shift', { width: 2.25, kind: 'right' }),
  ],
  [
    key('fn', { kind: 'left' }),
    modifier('control', '⌃', 'modifierLeft'), modifier('option', '⌥', 'modifierLeft'),
    modifier('command', '⌘', 'modifierLeft', 1.25), key('', { width: 5 }),
    modifier('command', '⌘', 'modifierRight', 1.25), modifier('option', '⌥', 'modifierRight'),
    key('◂', { kind: 'halfHeight' }), key('▴', { upper: '▾', kind: 'upDown' }), key('▸', { kind: 'halfHeight' }),
  ],
];

const KEYS = ROWS.flatMap((row, rowIndex) => {
  let column = 0;
  return row.map((spec) => {
    const x = column * PITCH + GAP / 2;
    column += spec.width;
    return { ...spec, x, z: rowIndex * PITCH + GAP / 2, w: spec.width * PITCH - GAP, d: PITCH - GAP };
  });
});

function keycap(x, z, width, depth) {
  return layFlat(slab(width, depth, 0.026, 0.024, 0.004))
    .translate(x + width / 2 - WIDTH / 2, 0, z + depth / 2 + KEYBOARD.back);
}

function keycaps({ x, z, w, d, kind }) {
  const half = d / 2 - 0.006;
  const lower = keycap(x, z + d - half, w, half);
  if (kind === 'halfHeight') return [lower];
  if (kind === 'upDown') return [keycap(x, z, w, half), lower];
  return [keycap(x, z, w, d)];
}

function drawLabel(context, { label, upper, kind, width, ...box }) {
  const [x, z, w, d] = [box.x, box.z, box.w, box.d].map((value) => value * PIXELS_PER_UNIT);
  const centerX = x + w / 2;
  const centerY = z + d / 2;
  const left = x + 15;
  const right = x + w - 15;
  const bottom = z + d - 27;
  const top = z + 30;
  const write = (text, size, textX, textY, align = 'center') => {
    context.font = `400 ${size}px ${FONT_FAMILY}`;
    context.textAlign = align;
    context.fillText(text, textX, textY);
  };
  const drawModifier = (wordX, symbolX, side, symbolSide) => {
    if (width > 1) write(label, 27, wordX, bottom, side);
    else write(label, 25, centerX, bottom);
    write(upper, 32, symbolX, top, symbolSide);
  };
  const drawByKind = {
    left: () => write(label, 27, left, bottom, 'left'),
    right: () => write(label, 27, right, bottom, 'right'),
    modifierLeft: () => drawModifier(right, right, 'right', 'right'),
    modifierRight: () => drawModifier(left, left, 'left', 'left'),
    function: () => write(label, 44, centerX, centerY + 2),
    halfHeight: () => write(label, 30, centerX, centerY + d / 4),
    upDown: () => {
      write(label, 30, centerX, centerY - d / 4);
      write(upper, 30, centerX, centerY + d / 4);
    },
    fingerprint: () => {
      context.strokeStyle = 'rgba(110,112,118,.52)';
      context.lineWidth = 5;
      context.beginPath();
      context.arc(centerX, centerY, 56, 0, Math.PI * 2);
      context.stroke();
    },
    letter: () => {
      if (!upper) return write(label, 62, centerX, centerY + 2);
      write(upper, 44, centerX, centerY - 34);
      return write(label, 44, centerX, centerY + 32);
    },
  };
  drawByKind[kind]();
}

export function createKeyboard(deckHeight) {
  const group = new THREE.Group();
  const centerZ = KEYBOARD.back + DEPTH / 2;
  const caps = mergeGeometries(KEYS.flatMap(keycaps)).translate(0, deckHeight - 0.002, 0);
  const labelMap = canvasTexture(WIDTH * PIXELS_PER_UNIT, Math.round(DEPTH * PIXELS_PER_UNIT), (context) => {
    context.fillStyle = 'rgba(240,242,246,.92)';
    context.textBaseline = 'middle';
    KEYS.forEach((spec) => drawLabel(context, spec));
  });
  const labels = new THREE.Mesh(
    layFlat(new THREE.PlaneGeometry(WIDTH, DEPTH)),
    new THREE.MeshBasicMaterial({ map: labelMap, transparent: true, depthWrite: false, toneMapped: false }),
  );
  labels.position.set(0, deckHeight + 0.0255, centerZ);
  labels.renderOrder = 0.5;
  group.add(
    mesh(
      layFlat(slab(WIDTH + 0.035, DEPTH + 0.035, 0.01, 0.04, 0.002)),
      standard({ color: '#0b0b0c', roughness: 0.85, envMapIntensity: 0.5 }),
      { at: [0, deckHeight - 0.0085, centerZ], castShadow: false },
    ),
    mesh(
      caps,
      physical({ color: '#121214', roughness: 0.62, clearcoat: 0.12, clearcoatRoughness: 0.55, envMapIntensity: 0.75 }),
      { castShadow: false },
    ),
    labels,
  );
  return group;
}
