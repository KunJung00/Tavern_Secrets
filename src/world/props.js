// Architecture and set pieces that make up the building.
import * as A from './assets.js';
const { THREE, mat, glow, iron, gold, add, box, cyl, group, at } = A;

export const PLASTER = '#8d6f78', TIMBER = '#4a2a1c', STONE = ['#6c6272', '#7a6f7c', '#635a69'], RED = '#8f2330';

export function stoneRow(g, x0, x1, y0, rows, z, depth = 0.45, alongZ = false) {
  for (let r = 0; r < rows; r++) for (let x = x0 + (r % 2) * 0.4; x < x1 - 0.05; x += 0.8) {
    const w = Math.min(0.77, x1 - x), c = STONE[Math.abs(Math.round(x * 5 + r * 3)) % 3];
    const p = alongZ ? [z, y0 + r * 0.4 + 0.2, x + w / 2] : [x + w / 2, y0 + r * 0.4 + 0.2, z];
    box(g, alongZ ? depth : w, 0.38, alongZ ? w : depth, c, p, [0, 0, 0], 0.05);
  }
}

export function windowPane() {
  const g = group();
  box(g, 0.95, 1.15, 0.1, TIMBER, [0, 0, 0]);
  box(g, 0.72, 0.92, 0.04, glow('#ffa53a', 0.95), [0, 0, 0.06]);
  box(g, 0.07, 0.92, 0.04, TIMBER, [0, 0, 0.09]); box(g, 0.72, 0.07, 0.04, TIMBER, [0, 0.05, 0.09]);
  box(g, 1.1, 0.12, 0.24, TIMBER, [0, -0.62, 0.05]);
  return g;
}

// Timber-framed wall of length len, facing +z, with a stone base.
export function timberWall(len, height, windows = []) {
  const g = group();
  box(g, len, height, 0.25, PLASTER, [len / 2, height / 2, -0.1]);
  stoneRow(g, 0, len, 0, 3, 0.02, 0.2);
  for (let x = 0; x <= len + 0.01; x += len / Math.round(len / 2.3)) box(g, 0.24, height, 0.2, TIMBER, [x, height / 2, 0.08]);
  for (const y of [1.3, height - 0.12]) box(g, len, 0.22, 0.24, TIMBER, [len / 2, y, 0.08]);
  for (const [x, y] of windows) at(g, windowPane(), x, y, 0.14);
  return g;
}

export function railing(len) {
  const g = group();
  for (let x = 0; x <= len + 0.01; x += len / Math.max(1, Math.round(len / 0.55))) box(g, 0.11, 0.75, 0.11, TIMBER, [x, 0.38, 0]);
  box(g, len + 0.2, 0.14, 0.2, '#8a5433', [len / 2, 0.8, 0]);
  for (const x of [0, len]) { box(g, 0.24, 1.0, 0.24, TIMBER, [x, 0.5, 0]); box(g, 0.3, 0.12, 0.3, '#8a5433', [x, 1.05, 0]); }
  return g;
}

export function stairs(width, run, rise) {
  const g = group(), n = 10;
  for (let i = 0; i < n; i++) {
    const h = (i + 1) * rise / n, z = -(i + 0.5) * run / n;
    box(g, width, h, run / n, '#5a3826', [0, h / 2, z]);
    box(g, width + 0.06, 0.08, run / n + 0.05, '#9a6238', [0, h, z]);
    box(g, width * 0.5, 0.02, run / n + 0.06, RED, [0, h + 0.05, z]);
  }
  return g;
}

export function fireplace() {
  const g = group();
  stoneRow(g, -1.25, -0.75, 0, 4, 0, 0.75); stoneRow(g, 0.75, 1.25, 0, 4, 0, 0.75);
  stoneRow(g, -1.3, 1.3, 1.6, 1, 0, 0.85);
  stoneRow(g, -0.7, 0.7, 2.0, 1, -0.1, 0.55);
  box(g, 1.55, 1.6, 0.1, '#1b0f0c', [0, 0.8, -0.3]);
  box(g, 2.8, 0.14, 1.0, TIMBER, [0, 2.02, 0.05]);
  for (let i = 0; i < 3; i++) cyl(g, 0.11, 0.11, 1.1, '#5a3620', [0, 0.13 + (i === 2 ? 0.14 : 0), (i - 1) * 0.14], 7, [0, 0, Math.PI / 2]);
  for (let i = 0; i < 9; i++) { const x = -0.52 + i * 0.13, h = 0.35 + ((i * 7) % 5) * 0.1;
    add(g, new THREE.ConeGeometry(0.11, h, 5), glow(i % 2 ? '#ff6a12' : '#ffc23a', 1.5), [x, 0.2 + h / 2, (i % 3 - 1) * 0.1]); }
  return g;
}

export function sofa() {
  const g = group();
  box(g, 2.2, 0.4, 0.9, RED, [0, 0.35, 0], [0, 0, 0], 0.12);
  box(g, 2.2, 0.75, 0.28, '#7a1d2a', [0, 0.75, -0.36], [0, 0, 0], 0.12);
  for (const x of [-1.1, 1.1]) box(g, 0.28, 0.65, 0.95, '#7a1d2a', [x, 0.5, 0], [0, 0, 0], 0.12);
  for (const x of [-0.5, 0.5]) box(g, 0.95, 0.16, 0.7, '#a8303c', [x, 0.6, 0.08], [0, 0, 0], 0.08);
  for (const x of [-0.95, 0.95]) for (const z of [-0.35, 0.35]) box(g, 0.14, 0.16, 0.14, TIMBER, [x, 0.08, z]);
  return g;
}

export function barSegment() {
  const g = group();
  box(g, 1.04, 0.95, 0.6, '#5f3822', [0, 0.52, 0]);
  for (let i = 0; i < 3; i++) box(g, 0.3, 0.7, 0.05, i % 2 ? '#83502f' : '#73442a', [-0.33 + i * 0.33, 0.55, 0.31]);
  box(g, 1.1, 0.14, 0.86, '#b17a46', [0, 1.07, 0.03]);
  box(g, 1.06, 0.06, 0.05, gold(), [0, 0.18, 0.37]); box(g, 1.04, 0.14, 0.66, STONE[0], [0, 0.07, 0]);
  return g;
}

export function curtain(width, height) {
  const g = group();
  for (let i = 0, n = Math.round(width / 0.28); i < n; i++) cyl(g, 0.15, 0.2, height - (i % 2) * 0.06, i % 2 ? '#a8242f' : '#861a27', [-width / 2 + (i + 0.5) * width / n, height / 2, 0], 6);
  return g;
}

export function pine(s = 1) {
  const g = group();
  cyl(g, 0.15, 0.2, 0.7, '#3b261b', [0, 0.35, 0], 6);
  [[1.0, 1.4, 1.2], [0.8, 1.2, 2.0], [0.55, 1.0, 2.7]].forEach(([r, h, y], i) => add(g, new THREE.ConeGeometry(r, h, 7), ['#1f3a32', '#264539', '#2d5141'][i], [0, y, 0]));
  g.scale.setScalar(s);
  return g;
}

export function porch() {
  const g = group();
  for (const x of [-1.5, 1.5]) { stoneRow(g, x - 0.35, x + 0.35, 0, 3, 0, 0.6); box(g, 0.3, 2.3, 0.3, TIMBER, [x, 2.2, 0]); }
  box(g, 3.6, 0.3, 0.45, TIMBER, [0, 3.3, 0]);
  for (const s of [-1, 1]) box(g, 2.3, 0.16, 1.0, '#5b3a52', [s * 0.95, 3.85, 0], [0, 0, -s * 0.5]);
  add(g, new THREE.CylinderGeometry(0.72, 0.72, 0.16, 8), '#8a5433', [0, 2.75, 0.22], [Math.PI / 2, 0, 0]);
  at(g, A.mug(), -0.08, 2.35, 0.34, 0, 2.0).scale.z = 0.4;
  for (const x of [-1.5, 1.5]) at(g, A.lantern(), x, 1.65, 0.45, 0, 0.9);
  return g;
}
