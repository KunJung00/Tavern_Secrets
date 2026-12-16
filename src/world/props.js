// Architecture and set pieces that make up the building.
import * as A from './assets.js';
const { THREE, S, glow, add, box, rock, turned, drape, cyl, ball, torus, group, at } = A;

export const PLASTER = S.plaster('#a58670'), TIMBER = S.wood('#43261a'), RAIL = S.wood('#7d4a2a'),
  STONE = [S.stone('#70656c'), S.stone('#827578'), S.stone('#635a62')], MORTAR = S.stone('#3f373b'),
  RED = S.fabric('#8a1d28');
const IRON = S.iron('#4d4a50'), BRASS = S.bronze('#c48a2e');
const rand = (() => { let s = 19; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

// Coursed rubble: hewn blocks of uneven length set over a recessed mortar core.
export function stoneRow(g, x0, x1, y0, rows, z, depth = 0.45, alongZ = false) {
  const h = rows * 0.4, mid = (x0 + x1) / 2;
  box(g, alongZ ? depth * 0.78 : x1 - x0, h - 0.03, alongZ ? x1 - x0 : depth * 0.78, MORTAR, alongZ ? [z, y0 + h / 2, mid] : [mid, y0 + h / 2, z], [0, 0, 0], 0.01);
  for (let r = 0; r < rows; r++) {
    let x = x0;
    while (x < x1 - 0.02) {
      let w = Math.min(0.5 + rand() * 0.55, x1 - x);
      if (x1 - (x + w) < 0.22) w = x1 - x;
      const c = STONE[Math.floor(rand() * 3)], d = depth * (0.94 + rand() * 0.14), bh = 0.355;
      const p = alongZ ? [z, y0 + r * 0.4 + 0.2, x + w / 2] : [x + w / 2, y0 + r * 0.4 + 0.2, z];
      rock(g, alongZ ? d : w - 0.035, bh, alongZ ? w - 0.035 : d, c, p, [0, 0, 0], 0.022);
      x += w;
    }
  }
}

export function windowPane() {
  const g = group();
  box(g, 0.74, 0.94, 0.04, glow('#ff9a2e', 1.25), [0, 0, 0.04]);
  for (const x of [-0.42, 0.42]) box(g, 0.12, 1.15, 0.16, TIMBER, [x, 0, 0.04]);
  for (const y of [-0.515, 0.515]) box(g, 0.95, 0.12, 0.16, TIMBER, [0, y, 0.04]);
  box(g, 0.055, 0.92, 0.06, TIMBER, [0, 0, 0.08]);
  for (const y of [-0.16, 0.16]) box(g, 0.72, 0.045, 0.06, TIMBER, [0, y, 0.08]);
  box(g, 1.14, 0.11, 0.28, RAIL, [0, -0.63, 0.09], [0, 0, 0], 0.03);
  box(g, 1.1, 0.13, 0.22, RAIL, [0, 0.64, 0.07], [0, 0, 0], 0.03);
  for (const x of [-0.4, 0.4]) box(g, 0.1, 0.2, 0.18, TIMBER, [x, -0.77, 0.05], [0.4, 0, 0]);
  return g;
}

// Timber-framed wall of length len, facing +z, with a stone base and diagonal bracing.
export function timberWall(len, height, windows = []) {
  const g = group();
  box(g, len, height, 0.25, PLASTER, [len / 2, height / 2, -0.1]);
  stoneRow(g, 0, len, 0, 3, 0.02, 0.2);
  const bay = len / Math.round(len / 2.3);
  for (let x = 0; x <= len + 0.01; x += bay) box(g, 0.24, height, 0.2, TIMBER, [x, height / 2, 0.08], [0, 0, 0], 0.035);
  for (const y of [1.3, height - 0.12]) box(g, len, 0.22, 0.24, TIMBER, [len / 2, y, 0.08], [0, 0, 0], 0.035);
  const top = height - 0.23, low = 1.41, room = top - low;
  for (let i = 0; i < Math.round(len / bay) && room > 0.55; i++) {
    const cx = (i + 0.5) * bay;
    if (windows.some(([wx, wy]) => Math.abs(wx - cx) < bay / 2 + 0.3 && wy > low - 0.4)) continue;
    const w = bay - 0.24, L = Math.hypot(w, room), a = Math.atan2(room, w) * (i % 2 ? -1 : 1);
    const b = box(g, L, 0.15, 0.13, TIMBER, [cx, low + room / 2, 0.07], [0, 0, a], 0.03);
    b.userData.grain = 0;
  }
  for (let x = 0; x <= len + 0.01; x += bay) for (const y of [1.3, height - 0.12]) ball(g, 0.04, IRON, [x, y, 0.2], [1, 1, 0.5], 0);
  for (const [x, y] of windows) at(g, windowPane(), x, y, 0.14);
  return g;
}

export function railing(len) {
  const g = group();
  for (let x = 0; x <= len + 0.01; x += len / Math.max(1, Math.round(len / 0.55)))
    turned(g, [[0.055, 0], [0.055, 0.1], [0.038, 0.16], [0.075, 0.34], [0.04, 0.55], [0.058, 0.64], [0.058, 0.75]], TIMBER, [x, 0, 0], 7);
  box(g, len + 0.2, 0.14, 0.2, RAIL, [len / 2, 0.8, 0], [0, 0, 0], 0.045);
  for (const x of [0, len]) {
    box(g, 0.24, 1.0, 0.24, TIMBER, [x, 0.5, 0], [0, 0, 0], 0.04);
    box(g, 0.31, 0.1, 0.31, RAIL, [x, 1.04, 0], [0, 0, 0], 0.03);
    turned(g, [[0.09, 0], [0.13, 0.07], [0.1, 0.16], [0.01, 0.23]], RAIL, [x, 1.09, 0]);
  }
  return g;
}

export function stairs(width, run, rise) {
  const g = group(), n = 10;
  for (let i = 0; i < n; i++) {
    const h = (i + 1) * rise / n, z = -(i + 0.5) * run / n;
    box(g, width, h, run / n, TIMBER, [0, h / 2, z]);
    box(g, width + 0.06, 0.08, run / n + 0.07, i % 2 ? RAIL : S.wood('#8d5832'), [0, h, z], [0, 0, 0], 0.028);
    box(g, width * 0.5, 0.025, run / n + 0.08, RED, [0, h + 0.05, z], [0, 0, 0], 0.01);
    for (const s of [-1, 1]) box(g, 0.035, 0.03, run / n + 0.085, BRASS, [s * width * 0.265, h + 0.052, z], [0, 0, 0], 0.008);
    cyl(g, 0.018, 0.018, width * 0.6, BRASS, [0, h + 0.06, z - run / n / 2 + 0.04], 6, [0, 0, Math.PI / 2]);
  }
  return g;
}

export function fireplace() {
  const g = group();
  stoneRow(g, -1.25, -0.75, 0, 4, 0, 0.75); stoneRow(g, 0.75, 1.25, 0, 4, 0, 0.75);
  stoneRow(g, -1.3, 1.3, 1.6, 1, 0, 0.85);
  for (let i = 0; i <= 8; i++) { const a = i * Math.PI / 8; rock(g, 0.24, 0.3, 0.2, STONE[i % 3], [Math.cos(a) * 0.72, 0.98 + Math.sin(a) * 0.55, 0.36], [0, 0, a - Math.PI / 2], 0.02); }
  box(g, 1.55, 1.6, 0.1, S.stone('#1b0f0c'), [0, 0.8, -0.3]);
  box(g, 2.8, 0.14, 1.0, TIMBER, [0, 2.07, 0.05], [0, 0, 0], 0.045);
  for (const x of [-1.15, 1.15]) box(g, 0.16, 0.34, 0.6, TIMBER, [x, 1.85, 0.2], [0.55, 0, 0]);
  for (let i = 0; i < 3; i++) cyl(g, 0.11, 0.11, 1.1, S.wood('#3d2212'), [0, 0.13 + (i === 2 ? 0.14 : 0), (i - 1) * 0.14], 9, [0, 0, Math.PI / 2]);
  for (const x of [-0.5, 0.5]) { box(g, 0.06, 0.36, 0.06, IRON, [x, 0.18, 0.3]); ball(g, 0.065, BRASS, [x, 0.4, 0.3]); box(g, 0.05, 0.05, 0.6, IRON, [x, 0.06, 0]); }
  for (let i = 0; i < 9; i++) { const x = -0.52 + i * 0.13, h = 0.35 + ((i * 7) % 5) * 0.1;
    add(g, new THREE.ConeGeometry(0.11, h, 5), glow(i % 2 ? '#ff4a05' : '#ff9410', 1.25), [x, 0.2 + h / 2, (i % 3 - 1) * 0.1]).castShadow = false; }
  for (const [x, c] of [[-1.0, '#2f6f68'], [-0.78, '#7a2f62'], [1.05, '#8f2f2a']]) at(g, A.bottle(c, 0.95), x, 2.14, 0.05, 0, 0.75);
  at(g, A.candles(), 0.55, 2.14, 0.05, 0, 0.6); at(g, A.stein(), -0.35, 2.14, 0.05, 0.7, 0.55);
  return g;
}

export function sofa() {
  const g = group(), dark = S.fabric('#6d1520'), seat = S.fabric('#9d2631');
  box(g, 2.2, 0.4, 0.9, RED, [0, 0.35, 0], [0, 0, 0], 0.12);
  box(g, 2.2, 0.75, 0.28, dark, [0, 0.75, -0.36], [0, 0, 0], 0.12);
  for (const x of [-1.1, 1.1]) {
    box(g, 0.28, 0.55, 0.95, dark, [x, 0.45, 0], [0, 0, 0], 0.12);
    cyl(g, 0.18, 0.18, 0.95, dark, [x, 0.73, 0], 14, [Math.PI / 2, 0, 0]);
    torus(g, 0.13, 0.022, BRASS, [x, 0.73, 0.485], [0, 0, 0]);
  }
  for (const x of [-0.48, 0.48]) box(g, 0.94, 0.19, 0.7, seat, [x, 0.6, 0.08], [0, 0, 0], 0.09);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) ball(g, 0.035, BRASS, [-0.76 + i * 0.38, 0.82 + j * 0.19, -0.21], [1, 1, 0.5], 0);
  for (const x of [-0.95, 0.95]) for (const z of [-0.35, 0.35]) turned(g, [[0.05, 0], [0.085, 0.07], [0.055, 0.12], [0.08, 0.18]], TIMBER, [x, 0, z]);
  return g;
}

export function barSegment() {
  const g = group();
  box(g, 1.04, 0.95, 0.6, TIMBER, [0, 0.52, 0]);
  for (let i = 0; i < 3; i++) {
    const x = -0.33 + i * 0.33;
    box(g, 0.305, 0.72, 0.045, i % 2 ? S.wood('#83502f') : S.wood('#6b3d24'), [x, 0.55, 0.31]);
    box(g, 0.21, 0.58, 0.04, i % 2 ? S.wood('#6b3d24') : S.wood('#83502f'), [x, 0.55, 0.34], [0, 0, 0], 0.018);
  }
  for (const z of [-0.185, 0.105, 0.34]) box(g, 1.1, 0.14, 0.283, S.wood('#a46c38'), [0, 1.07, z], [0, 0, 0], 0.035);
  cyl(g, 0.032, 0.032, 1.08, BRASS, [0, 0.19, 0.43], 8, [0, 0, Math.PI / 2]);
  box(g, 0.05, 0.05, 0.1, BRASS, [0, 0.19, 0.38]);
  box(g, 1.03, 0.14, 0.62, MORTAR, [0, 0.07, 0]);
  for (let i = 0; i < 3; i++) rock(g, 0.32, 0.135, 0.1, STONE[i], [-0.34 + i * 0.34, 0.07, 0.32], [0, 0, 0], 0.015);
  return g;
}

export function curtain(width, height) {
  const g = group();
  drape(g, width, height, S.fabric('#9b1c28'), [0, height, 0], Math.round(width / 0.32), 0.16);
  torus(g, width * 0.52, 0.035, BRASS, [0, height * 0.38, 0], [Math.PI / 2, 0, 0]).scale.y = 0.34;
  return g;
}

export function pine(s = 1) {
  const g = group();
  cyl(g, 0.13, 0.22, 0.9, S.wood('#3b261b'), [0, 0.45, 0], 7);
  const greens = ['#1c3a2c', '#23452f', '#2c5034', '#365b38', '#416b3d'];
  for (let i = 0; i < 5; i++) {
    const r = 1.08 - i * 0.19, h = 0.95 - i * 0.07, geo = new THREE.ConeGeometry(r, h, 11, 2);
    const pos = geo.attributes.position;
    for (let k = 0; k < pos.count; k++) if (pos.getY(k) < -h / 2 + 0.01 && Math.hypot(pos.getX(k), pos.getZ(k)) > 0.05) {
      const a = Math.round((Math.atan2(pos.getZ(k), pos.getX(k)) / (Math.PI * 2) + 1) * 11) % 11, f = a % 2 ? 0.74 : 1.04;
      pos.setXYZ(k, pos.getX(k) * f, pos.getY(k) - (a % 2 ? -0.08 : 0.1), pos.getZ(k) * f);
    }
    geo.computeVertexNormals();
    add(g, geo, S.leaf(greens[i]), [0, 0.95 + i * 0.5, 0], [0, i * 0.9, 0]);
  }
  g.scale.setScalar(s);
  return g;
}

export function bush(s = 1) {
  const g = group();
  for (let i = 0; i < 7; i++) { const a = i * 2.4, r = i ? 0.33 : 0; ball(g, 0.33 - i * 0.018, S.leaf(['#2e5129', '#3d6a2e', '#4c7a30'][i % 3]), [Math.cos(a) * r, 0.24 + (i ? 0 : 0.14), Math.sin(a) * r], [1, 0.82, 1]); }
  g.scale.setScalar(s);
  return g;
}

// Ivy climbing a wall that faces +z; grows up from the origin.
export function ivy(width, height) {
  const g = group();
  for (let i = 0; i < width * height * 26; i++) {
    const t = Math.pow(rand(), 1.5), x = (rand() - 0.5) * width * (1 - t * 0.65) + Math.sin(t * 5) * 0.18;
    add(g, new THREE.OctahedronGeometry(0.1 + rand() * 0.07), S.leaf(['#33572a', '#46702e', '#5b8433'][i % 3]), [x, t * height, rand() * 0.07], [0, 0, rand() * 3], [1, 0.85, 0.28]);
  }
  return g;
}

export function porch() {
  const g = group();
  for (const x of [-1.5, 1.5]) {
    stoneRow(g, x - 0.35, x + 0.35, 0, 3, 0, 0.6);
    box(g, 0.3, 2.3, 0.3, TIMBER, [x, 2.2, 0], [0, 0, 0], 0.045);
    box(g, 0.12, 0.85, 0.12, TIMBER, [x * 0.77, 2.88, 0], [0, 0, x > 0 ? 0.75 : -0.75]);
  }
  box(g, 3.6, 0.3, 0.45, TIMBER, [0, 3.3, 0], [0, 0, 0], 0.05);
  for (const s of [-1, 1]) {
    const slope = group(); slope.position.set(s * 0.95, 3.85, 0); slope.rotation.z = -s * 0.5; g.add(slope);
    box(slope, 2.3, 0.1, 1.0, TIMBER, [0, 0, 0]);
    for (let row = 0; row < 7; row++) for (let k = 0; k < 4; k++) {
      const x = s * (1.0 - row * 0.325);
      box(slope, 0.39, 0.055, 0.245, S.stone(['#5b3a52', '#6b4459', '#4c3147'][(row + k * 2) % 3]), [x, 0.085 + row * 0.006, -0.375 + k * 0.25], [0, 0, -s * 0.12], 0.018);
    }
  }
  box(g, 0.2, 0.16, 1.1, RAIL, [0, 4.42, 0], [0, 0, 0], 0.05);
  add(g, new THREE.CylinderGeometry(0.72, 0.72, 0.16, 24), S.wood('#35190f'), [0, 2.75, 0.22], [Math.PI / 2, 0, 0]);
  torus(g, 0.72, 0.055, IRON, [0, 2.75, 0.29], [0, 0, 0]);
  for (const x of [-0.42, 0.42]) cyl(g, 0.018, 0.018, 0.55, IRON, [x, 3.3, 0.24], 5);
  at(g, A.mug(), -0.08, 2.35, 0.34, 0, 2.0).scale.z = 0.4;
  for (const x of [-1.5, 1.5]) at(g, A.lantern(), x, 1.65, 0.45, 0, 0.9);
  return g;
}
