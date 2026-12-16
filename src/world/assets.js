import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { S, bake } from './materials.js';

// ---------- materials ----------
// Characters use plain `mat`. Everything in the environment uses a surface from materials.js.
const M = {};
const mat = (c, o = {}) => {
  const k = c + JSON.stringify(o);
  return M[k] ??= new THREE.MeshStandardMaterial({ color: c, roughness: 0.82, metalness: 0, flatShading: true, ...o });
};
const WOOD = S.wood('#6e4128'), WOOD2 = S.wood('#4b2a1a'), WOODL = S.wood('#9a6638'), CORK = S.wood('#b9894f'),
  STONE = S.stone('#8b817b'), STONE2 = S.stone('#6b6265'), CLOTH = S.fabric('#8e2028'), PURPLE = S.fabric('#573070'),
  CREAM = S.painted('#ecd9ab'), LEAF = S.leaf('#5a8a2c'), LEAF2 = S.leaf('#35612f'), ROPE = S.fabric('#a8844f'),
  SOOT = S.stone('#1c120e'), IRON = S.iron('#4d4a50'), GOLD = S.bronze('#c48a2e');
const food = c => S.painted(c);
const iron = () => IRON;
const gold = () => mat('#d9a13b', { metalness: 0.6, roughness: 0.38 });
const glow = (c, i = 1.6) => S.glow(c, i);
const glass = (c) => S.glass(c);

// ---------- primitives ----------
function add(g, geo, m, p = [0, 0, 0], r = [0, 0, 0], s) {
  const o = new THREE.Mesh(geo, m.family ? mat(m.color) : typeof m === 'string' ? mat(m) : m);
  if (m.family) o.userData.surface = m;
  o.position.set(...p); o.rotation.set(...r); if (s) o.scale.set(...s);
  o.castShadow = o.receiveShadow = true; g.add(o); return o;
}
const box = (g, w, h, d, m, p, r, b = 0.02) => add(g, new RoundedBoxGeometry(w, h, d, 1, Math.min(b, w / 3, h / 3, d / 3)), m, p, r);
const cyl = (g, rt, rb, h, m, p, seg = 10, r) => add(g, new THREE.CylinderGeometry(rt, rb, h, seg), m, p, r);
const ball = (g, rad, m, p, s, det = 1) => add(g, new THREE.IcosahedronGeometry(rad, det), m, p, [0, 0, 0], s);
const torus = (g, R, t, m, p, r, arc = Math.PI * 2) => add(g, new THREE.TorusGeometry(R, t, 6, 18, arc), m, p, r);
const lathe = (g, pts, m, p, seg = 10) => add(g, new THREE.LatheGeometry(pts.map(a => new THREE.Vector2(...a)), seg), m, p);
const group = () => new THREE.Group();
const at = (g, child, x, y, z, ry = 0, s = 1) => { child.position.set(x, y, z); child.rotation.y = ry; child.scale.setScalar(s); g.add(child); return child; };
const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

// Frees GPU geometry of something removed for good. Materials are cached and shared, so they stay.
const free = (root, keep) => root.traverse(o => { if (o.isMesh && o.geometry !== keep) o.geometry.dispose(); });
// A hewn stone block: a chamfered box with its corners knocked out of true.
function rock(g, w, h, d, m, p, r, rough = 0.035) {
  const geo = new RoundedBoxGeometry(w, h, d, 2, Math.min(0.06, w / 4, h / 4, d / 4));
  const pos = geo.attributes.position, seed = rnd() * 100;
  const lim = Math.min(rough, Math.min(w, h, d) * 0.16);
  const j = (x, y, z, k) => Math.sin(x * 4.1 + y * 6.3 + z * 5.2 + seed + k * 2.1) * lim;
  for (let i = 0; i < pos.count; i++) {
    const q = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    pos.setXYZ(i, q[0] + j(...q, 1), q[1] + j(...q, 2), q[2] + j(...q, 3));
  }
  geo.computeVertexNormals();
  return add(g, geo, m, p, r);
}
// Lathe-turned post: [radius, height] pairs from bottom to top, closed at both ends.
const turned = (g, pts, m, p, seg = 8, r = [0, 0, 0]) => {
  const o = add(g, new THREE.LatheGeometry([[0, pts[0][1]], ...pts, [0, pts.at(-1)[1]]].map(a => new THREE.Vector2(...a)), seg), m, p, r);
  o.userData.grain = 1; return o;
};

// ---------- furniture ----------
function roundTable() {
  const g = group(), R = 0.71, n = 6;
  // top: individual boards cut to a circle
  for (let i = 0; i < n; i++) {
    const x0 = -R + i * 2 * R / n + 0.006, x1 = -R + (i + 1) * 2 * R / n - 0.006;
    const s = new THREE.Shape(), steps = 6;
    const half = x => Math.sqrt(Math.max(0.0009, R * R - x * x));
    for (let k = 0; k <= steps; k++) { const x = x0 + (x1 - x0) * k / steps; s[k ? 'lineTo' : 'moveTo'](x, half(x)); }
    for (let k = steps; k >= 0; k--) { const x = x0 + (x1 - x0) * k / steps; s.lineTo(x, -half(x)); }
    const o = add(g, new THREE.ExtrudeGeometry(s, { depth: 0.09, bevelThickness: 0.014, bevelSize: 0.01, bevelSegments: 1 }), WOOD, [0, 0.855, 0], [Math.PI / 2, 0, 0]);
    o.userData.grain = 1;
  }
  cyl(g, 0.66, 0.6, 0.06, WOOD2, [0, 0.735, 0], 16);
  torus(g, R + 0.012, 0.028, IRON, [0, 0.8, 0], [Math.PI / 2, 0, 0]);
  turned(g, [[0.2, 0.1], [0.21, 0.17], [0.12, 0.24], [0.17, 0.42], [0.11, 0.58], [0.19, 0.66], [0.22, 0.72]], WOOD2, [0, 0, 0], 10);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + 0.6, c = Math.cos(a), k = -Math.sin(a);
    box(g, 0.58, 0.12, 0.15, WOOD2, [c * 0.27, 0.09, k * 0.27], [0, a, 0], 0.03);
    box(g, 0.16, 0.07, 0.18, IRON, [c * 0.5, 0.04, k * 0.5], [0, a, 0]);
  }
  return g;
}
function longTable() {
  const g = group();
  for (let i = -1; i <= 1; i++) box(g, 1.9, 0.12, 0.29, i ? WOOD : WOODL, [0, 0.82, i * 0.3], [0, 0, 0], 0.025);
  for (const x of [-0.75, 0.75]) {
    turned(g, [[0.09, 0.08], [0.09, 0.22], [0.065, 0.3], [0.11, 0.5], [0.07, 0.66], [0.1, 0.76]], WOOD2, [x, 0, -0.24]);
    turned(g, [[0.09, 0.08], [0.09, 0.22], [0.065, 0.3], [0.11, 0.5], [0.07, 0.66], [0.1, 0.76]], WOOD2, [x, 0, 0.24]);
    box(g, 0.2, 0.1, 0.86, WOOD2, [x, 0.05, 0], [0, 0, 0], 0.03);
    box(g, 0.16, 0.1, 0.72, WOOD2, [x, 0.71, 0]);
    box(g, 0.08, 0.04, 0.9, IRON, [x, 0.895, 0]);
    for (const z of [-0.3, 0, 0.3]) ball(g, 0.025, IRON, [x, 0.92, z], [1, 0.5, 1], 0);
  }
  box(g, 1.5, 0.11, 0.1, WOOD2, [0, 0.3, 0]);
  return g;
}
function squareTable() {
  const g = group();
  for (let i = 0; i < 4; i++) box(g, 1.1, 0.12, 0.268, i % 2 ? WOOD : WOODL, [0, 0.8, -0.411 + i * 0.274], [0, 0, 0], 0.022);
  for (const x of [-0.42, 0.42]) for (const z of [-0.42, 0.42]) box(g, 0.14, 0.75, 0.14, WOOD2, [x, 0.375, z], [0, 0, 0], 0.03);
  for (const z of [-0.42, 0.42]) box(g, 0.74, 0.12, 0.06, WOOD2, [0, 0.67, z]);
  for (const x of [-0.42, 0.42]) box(g, 0.06, 0.12, 0.74, WOOD2, [x, 0.67, 0]);
  box(g, 0.5, 0.02, 1.16, CLOTH, [0, 0.872, 0]);
  for (const z of [-0.585, 0.585]) {
    box(g, 0.5, 0.3, 0.025, CLOTH, [0, 0.73, z], [z * -0.12, 0, 0]);
    box(g, 0.5, 0.035, 0.035, GOLD, [0, 0.6, z * 1.03]);
  }
  return g;
}
function chair() {
  const g = group();
  box(g, 0.62, 0.09, 0.6, WOOD, [0, 0.49, 0], [0, 0, 0], 0.03);
  ball(g, 0.27, CLOTH, [0, 0.55, 0.01], [0.92, 0.3, 0.88], 2);
  for (const x of [-0.25, 0.25]) {
    turned(g, [[0.045, 0], [0.06, 0.1], [0.042, 0.17], [0.062, 0.32], [0.055, 0.46]], WOOD2, [x, 0, 0.23]);
    box(g, 0.1, 1.25, 0.1, WOOD2, [x, 0.625, -0.25], [0, 0, 0], 0.025);
    turned(g, [[0.05, 0], [0.085, 0.05], [0.085, 0.1], [0.02, 0.19]], WOODL, [x, 1.23, -0.25]);
    box(g, 0.055, 0.055, 0.46, WOOD2, [x, 0.19, 0]);
  }
  box(g, 0.44, 0.055, 0.055, WOOD2, [0, 0.19, 0]);
  box(g, 0.5, 0.2, 0.065, WOOD, [0, 1.1, -0.25], [0, 0, 0], 0.03);
  box(g, 0.5, 0.075, 0.055, WOOD, [0, 0.72, -0.25]);
  for (const x of [-0.11, 0, 0.11]) box(g, 0.075, 0.3, 0.04, WOODL, [x, 0.87, -0.25]);
  return g;
}
function stool() {
  const g = group();
  turned(g, [[0.27, 0.49], [0.31, 0.53], [0.31, 0.59], [0.27, 0.62]], WOODL, [0, 0, 0], 14);
  for (let i = 0; i < 3; i++) { const a = i * 2.094; turned(g, [[0.045, -0.28], [0.068, -0.12], [0.045, 0.02], [0.065, 0.28]], WOOD2, [Math.cos(a) * 0.19, 0.27, Math.sin(a) * 0.19], 7, [-Math.sin(a) * 0.2, 0, Math.cos(a) * 0.2]); }
  torus(g, 0.2, 0.025, IRON, [0, 0.2, 0], [Math.PI / 2, 0, 0]);
  return g;
}
function bench() {
  const g = group();
  for (const z of [-0.115, 0.115]) box(g, 1.55, 0.12, 0.222, WOOD, [0, 0.48, z], [0, 0, 0], 0.025);
  for (const x of [-0.6, 0.6]) box(g, 0.14, 0.44, 0.4, WOOD2, [x, 0.22, 0], [0, 0, 0], 0.03);
  box(g, 1.15, 0.09, 0.08, WOOD2, [0, 0.2, 0]);
  return g;
}

// ---------- bar & shelves ----------
function barFront(g, w) {
  box(g, w, 0.95, 0.62, WOOD2, [0, 0.55, 0]);
  const n = Math.round(w / 0.34);
  for (let i = 0; i < n; i++) box(g, w / n - 0.04, 0.72, 0.05, i % 2 ? WOOD : WOODL, [-w / 2 + (i + 0.5) * w / n, 0.57, 0.32]);
  for (let i = 0; i < w / 0.3 - 1; i++) rock(g, 0.27, 0.17, 0.1, i % 2 ? STONE : STONE2, [-w / 2 + 0.18 + i * 0.3, 0.09, 0.33]);
  box(g, w + 0.16, 0.13, 0.84, WOODL, [0, 1.09, 0.03], [0, 0, 0], 0.04);
  for (const y of [0.3, 0.86]) box(g, w + 0.02, 0.055, 0.04, IRON, [0, y, 0.36]);
}
function barCounter() {
  const g = group(); barFront(g, 2.3);
  at(g, mug(), -0.6, 1.155, 0.12, 0.4); at(g, mug(), -0.25, 1.155, 0.02, -0.5);
  return g;
}
function barCorner() {
  const g = group();
  const a = group(); barFront(a, 1.35); at(g, a, 0, 0, 0);
  const b = group(); barFront(b, 1.0); at(g, b, 0.98, 0, -0.62, Math.PI / 2);
  return g;
}
function bottle(c = '#2f6f68', h = 1) {
  const g = group();
  lathe(g, [[0, 0], [0.1, 0], [0.12, 0.03], [0.125, 0.22 * h], [0.11, 0.28 * h], [0.045, 0.34 * h], [0.038, 0.44 * h], [0.056, 0.46 * h], [0.056, 0.48 * h], [0, 0.48 * h]], glass(c), [0, 0, 0], 12);
  cyl(g, 0.033, 0.03, 0.08, CORK, [0, 0.51 * h, 0], 7);
  cyl(g, 0.13, 0.13, 0.1, CREAM, [0, 0.14 * h, 0], 12);
  torus(g, 0.05, 0.012, ROPE, [0, 0.4 * h, 0], [Math.PI / 2, 0, 0]);
  return g;
}
function backBar() {
  const g = group();
  for (let i = 0; i < 7; i++) box(g, 0.26, 2.1, 0.08, i % 2 ? WOOD2 : WOOD, [-0.81 + i * 0.27, 1.05, -0.24]);
  for (const x of [-0.95, 0.95]) { box(g, 0.13, 2.25, 0.55, WOOD2, [x, 1.125, 0], [0, 0, 0], 0.03); for (const y of [0.3, 1.9]) box(g, 0.15, 0.07, 0.58, IRON, [x, y, 0]); }
  const cs = ['#2f6f68', '#7a2f62', '#31589a', '#8a6a1f', '#8f2f2a', '#3f7a34'];
  [0.12, 0.76, 1.4].forEach((y, r) => {
    box(g, 1.85, 0.09, 0.52, WOOD, [0, y, 0], [0, 0, 0], 0.025);
    box(g, 1.85, 0.07, 0.04, WOODL, [0, y + 0.07, 0.25]);
    for (let i = 0; i < 6; i++) {
      const x = -0.72 + i * 0.29;
      if (r === 0 && i % 3 === 0) at(g, barrel(), x + 0.1, y + 0.04, 0, 0, 0.42);
      else if (r !== 0 || i % 3 === 2) at(g, bottle(cs[(i + r * 2) % 6], 0.85 + rnd() * 0.3), x, y + 0.045, 0.02);
    }
  });
  box(g, 2.15, 0.17, 0.65, WOODL, [0, 2.2, 0], [0, 0, 0], 0.05);
  box(g, 2.02, 0.09, 0.6, WOOD2, [0, 2.08, 0], [0, 0, 0], 0.03);
  return g;
}
function pantryShelf() {
  const g = group();
  for (const x of [-0.65, 0.65]) for (const z of [-0.22, 0.22]) box(g, 0.1, 1.65, 0.1, WOOD2, [x, 0.825, z], [0, 0, 0], 0.025);
  for (const y of [0.2, 0.82, 1.45]) for (const z of [-0.14, 0.14]) box(g, 1.42, 0.08, 0.268, WOOD, [0, y, z]);
  for (const x of [-0.65, 0.65]) box(g, 0.06, 0.9, 0.05, WOOD2, [x, 0.95, 0], [0.45, 0, 0]);
  at(g, sack(), -0.36, 0.24, 0, 0, 0.62); at(g, crate(), 0.3, 0.24, 0, 0, 0.6);
  for (let i = 0; i < 4; i++) {
    const x = -0.45 + i * 0.3;
    lathe(g, [[0, 0], [0.1, 0], [0.125, 0.05], [0.125, 0.19], [0.095, 0.25], [0, 0.25]], glass(['#b86a1c', '#6d8f2c', '#a53d35', '#c29a45'][i]), [x, 0.865, 0], 12);
    cyl(g, 0.115, 0.125, 0.07, CLOTH, [x, 1.14, 0], 10); torus(g, 0.113, 0.014, ROPE, [x, 1.12, 0], [Math.PI / 2, 0, 0]);
  }
  at(g, cheese(), -0.3, 1.49, 0, 0.5, 0.75); at(g, pumpkin(), 0.3, 1.49, 0, 0, 0.62);
  return g;
}
function kegStand() {
  const g = group();
  for (const x of [-0.3, 0.3]) { box(g, 0.12, 0.45, 0.7, WOOD2, [x, 0.22, 0], [0, 0, 0], 0.03); box(g, 0.13, 0.12, 0.2, WOOD2, [x, 0.47, -0.28], [-0.5, 0, 0]); box(g, 0.13, 0.12, 0.2, WOOD2, [x, 0.47, 0.28], [0.5, 0, 0]); }
  box(g, 0.5, 0.09, 0.09, WOOD2, [0, 0.14, 0]);
  const b = group(); const inner = barrel(); inner.position.y = -0.5; b.add(inner); b.rotation.x = Math.PI / 2; b.position.set(0, 0.85, 0); g.add(b);
  cyl(g, 0.045, 0.045, 0.2, GOLD, [0, 0.68, 0.58], 8, [Math.PI / 2, 0, 0]); cyl(g, 0.03, 0.035, 0.14, GOLD, [0, 0.64, 0.66], 6);
  box(g, 0.14, 0.045, 0.045, GOLD, [0, 0.76, 0.62]);
  return g;
}

// ---------- drinkware ----------
function mug() {
  const g = group();
  cyl(g, 0.155, 0.175, 0.34, WOOD2, [0, 0.19, 0], 10);
  for (let i = 0; i < 10; i++) {
    const o = add(g, new THREE.LatheGeometry([[0.19, 0], [0.19, 0.12], [0.182, 0.26], [0.172, 0.385], [0.15, 0.385]].map(a => new THREE.Vector2(...a)), 2, i * 0.6283 + 0.025, 0.578), i % 3 ? WOODL : WOOD);
    o.userData.grain = 1;
  }
  for (const y of [0.07, 0.3]) torus(g, y < 0.2 ? 0.195 : 0.181, 0.022, IRON, [0, y, 0], [Math.PI / 2, 0, 0]);
  torus(g, 0.12, 0.035, WOOD2, [0.19, 0.19, 0], [0, 0, -Math.PI / 2], Math.PI);
  for (const [x, y, z, r] of [[0, 0.4, 0, 0.14], [0.09, 0.39, 0.04, 0.09], [-0.09, 0.39, 0.05, 0.085], [-0.02, 0.39, -0.09, 0.09], [-0.15, 0.33, 0.08, 0.055]]) ball(g, r, CREAM, [x, y, z], [1, 0.75, 1]);
  return g;
}
function stein() {
  const g = group();
  lathe(g, [[0, 0], [0.21, 0], [0.215, 0.08], [0.195, 0.2], [0.185, 0.4], [0.175, 0.5], [0, 0.5]], S.painted('#8b817b'), [0, 0, 0], 14);
  for (const [y, r] of [[0.04, 0.225], [0.46, 0.19]]) cyl(g, r, r, 0.07, IRON, [0, y, 0], 14);
  torus(g, 0.14, 0.04, IRON, [0.19, 0.27, 0], [0, 0, -Math.PI / 2], Math.PI);
  cyl(g, 0.08, 0.19, 0.1, GOLD, [0, 0.54, 0], 14); ball(g, 0.05, GOLD, [0, 0.62, 0]);
  return g;
}
function goblet() {
  const g = group();
  lathe(g, [[0, 0], [0.14, 0], [0.13, 0.04], [0.035, 0.08], [0.035, 0.2], [0.07, 0.23], [0.16, 0.34], [0.17, 0.48], [0.14, 0.48], [0.13, 0.37], [0, 0.31]], GOLD, [0, 0, 0], 16);
  cyl(g, 0.138, 0.138, 0.02, glass('#8b1f2e'), [0, 0.44, 0], 10); ball(g, 0.035, glass('#c33c52'), [0, 0.39, 0.165]);
  return g;
}
function tumbler() {
  const g = group();
  lathe(g, [[0, 0], [0.11, 0], [0.135, 0.18], [0.142, 0.34], [0.128, 0.34], [0.12, 0.27], [0, 0.27]], glass('#8fc8d0'), [0, 0, 0], 14);
  torus(g, 0.14, 0.014, IRON, [0, 0.34, 0], [Math.PI / 2, 0, 0]);
  return g;
}
function pitcher() {
  const g = group(), clay = S.painted(food('#a5552f'));
  lathe(g, [[0, 0], [0.15, 0], [0.2, 0.07], [0.235, 0.17], [0.22, 0.27], [0.17, 0.37], [0.11, 0.44], [0.12, 0.5], [0.155, 0.56], [0.12, 0.56], [0.09, 0.45], [0, 0.45]], clay, [0, 0, 0], 16);
  torus(g, 0.16, 0.035, S.painted('#8a4224'), [0.15, 0.37, 0], [0, 0, -Math.PI / 2], Math.PI);
  torus(g, 0.23, 0.018, CREAM, [0, 0.21, 0], [Math.PI / 2, 0, 0]);
  cyl(g, 0.02, 0.07, 0.12, clay, [-0.15, 0.54, 0], 6, [0, 0, 0.9]);
  return g;
}

// ---------- potions ----------
function flask() {
  const g = group();
  ball(g, 0.27, glass('#d0303f'), [0, 0.27, 0]);
  cyl(g, 0.075, 0.095, 0.2, glass('#d0303f'), [0, 0.58, 0], 8);
  torus(g, 0.09, 0.025, GOLD, [0, 0.68, 0], [Math.PI / 2, 0, 0]); cyl(g, 0.08, 0.065, 0.11, CORK, [0, 0.74, 0], 7);
  return g;
}
function tallPotion() {
  const g = group();
  cyl(g, 0.14, 0.16, 0.52, glass('#2f78d8'), [0, 0.26, 0], 7);
  cyl(g, 0.055, 0.14, 0.14, glass('#2f78d8'), [0, 0.59, 0], 7); cyl(g, 0.05, 0.05, 0.16, glass('#2f78d8'), [0, 0.73, 0], 7);
  cyl(g, 0.065, 0.05, 0.1, CORK, [0, 0.85, 0], 6); torus(g, 0.058, 0.022, ROPE, [0, 0.73, 0], [Math.PI / 2, 0, 0]);
  cyl(g, 0.165, 0.17, 0.17, CREAM, [0, 0.24, 0], 7);
  return g;
}
function conePotion() {
  const g = group();
  lathe(g, [[0, 0], [0.3, 0], [0.31, 0.05], [0.07, 0.46], [0.07, 0.64], [0.1, 0.66]], glass('#8b3fd0'), [0, 0, 0], 8);
  ball(g, 0.1, GOLD, [0, 0.74, 0]);
  for (const [x, y, z] of [[0.22, 0.6, 0.1], [-0.2, 0.75, 0.05], [0.14, 0.9, 0]]) add(g, new THREE.OctahedronGeometry(0.04), glow('#d79bff'), [x, y, z]);
  return g;
}
function vials() {
  const g = group();
  box(g, 0.72, 0.09, 0.26, WOOD2, [0, 0.045, 0]); box(g, 0.72, 0.06, 0.26, WOOD, [0, 0.3, 0]);
  for (const x of [-0.33, 0.33]) box(g, 0.05, 0.33, 0.22, WOOD2, [x, 0.17, 0]);
  ['#4fc24a', '#2fc6c0', '#f0a020'].forEach((c, i) => { const x = -0.19 + i * 0.19; cyl(g, 0.055, 0.055, 0.42, glass(c), [x, 0.3, 0], 7); cyl(g, 0.045, 0.04, 0.08, CORK, [x, 0.55, 0], 6); });
  return g;
}
function rarePotion() {
  const g = group();
  cyl(g, 0.24, 0.28, 0.09, STONE2, [0, 0.045, 0], 8);
  add(g, new THREE.OctahedronGeometry(0.27), glow('#ffb21f', 0.85), [0, 0.42, 0], [0, 0.5, 0], [1, 1.15, 1]);
  cyl(g, 0.06, 0.08, 0.13, GOLD, [0, 0.76, 0], 8); ball(g, 0.075, GOLD, [0, 0.87, 0]);
  torus(g, 0.11, 0.035, GOLD, [0, 0.12, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.3; box(g, 0.05, 0.3, 0.05, GOLD, [Math.cos(a) * 0.17, 0.2, Math.sin(a) * 0.17], [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5]); }
  return g;
}

// ---------- ingredients ----------
function bread() {
  const g = group();
  ball(g, 0.25, food('#c9862f'), [0, 0.14, 0], [1.6, 0.75, 1]);
  for (const x of [-0.18, 0, 0.18]) box(g, 0.06, 0.035, 0.3, food('#f0c674'), [x, x ? 0.305 : 0.325, 0], [0, 0.5, 0]);
  return g;
}
function cheese() {
  const g = group();
  const s = new THREE.Shape(); s.moveTo(-0.3, -0.22); s.lineTo(0.34, 0); s.lineTo(-0.3, 0.24); s.closePath();
  add(g, new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: false }), food('#f2bd2f'), [0, 0.24, 0], [Math.PI / 2, 0, 0]);
  for (const [x, z, r] of [[-0.16, -0.05, 0.055], [0.04, 0.03, 0.04], [-0.14, 0.11, 0.032]]) cyl(g, r, r, 0.006, food('#c8881a'), [x, 0.243, z], 8);
  for (const [x, y] of [[-0.12, 0.1], [0.08, 0.14]]) ball(g, 0.035, food('#c8881a'), [x, y, 0.24 - (x + 0.3) * 0.375], [1, 1, 0.4]);
  return g;
}
function steak() {
  const g = group();
  cyl(g, 0.3, 0.3, 0.11, CREAM, [0, 0.055, 0], 11).scale.z = 0.75;
  cyl(g, 0.25, 0.25, 0.125, food('#b02f31'), [0.02, 0.066, 0], 11).scale.z = 0.72;
  cyl(g, 0.055, 0.055, 0.14, CREAM, [-0.1, 0.075, -0.03], 8);
  return g;
}
function ham() {
  const g = group();
  ball(g, 0.27, food('#a54a2c'), [-0.08, 0.23, 0], [1.3, 0.9, 0.95]);
  for (const x of [-0.2, 0.02]) torus(g, 0.245, 0.016, CREAM, [x, 0.23, 0], [0, Math.PI / 2, 0]);
  cyl(g, 0.06, 0.08, 0.34, CREAM, [0.36, 0.28, 0], 7, [0, 0, -1.35]);
  for (const z of [-0.05, 0.05]) ball(g, 0.07, CREAM, [0.53, 0.32, z]);
  return g;
}
function fish() {
  const g = group();
  ball(g, 0.18, food('#4c86b8'), [0, 0.19, 0], [2, 1, 0.55]);
  ball(g, 0.14, food('#a9cbd8'), [-0.04, 0.14, 0.02], [2, 0.6, 0.65]);
  add(g, new THREE.ConeGeometry(0.17, 0.24, 4), food('#3a6b9c'), [0.43, 0.19, 0], [0, 0, Math.PI / 2], [1, 1, 0.3]);
  add(g, new THREE.ConeGeometry(0.1, 0.16, 4), food('#3a6b9c'), [0, 0.37, 0], [0, 0, -0.4], [1, 1, 0.3]);
  ball(g, 0.04, CREAM, [-0.22, 0.23, 0.09]); ball(g, 0.022, food('#171212'), [-0.225, 0.23, 0.122]);
  return g;
}
function mushrooms() {
  const g = group();
  for (const [x, z, s] of [[-0.12, 0, 1.25], [0.17, 0.08, 0.85], [0.1, -0.15, 0.65]]) {
    cyl(g, 0.055 * s, 0.085 * s, 0.22 * s, CREAM, [x, 0.11 * s, z], 7);
    add(g, new THREE.SphereGeometry(0.17 * s, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2), food('#b8362c'), [x, 0.2 * s, z]);
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + x * 9; ball(g, 0.027 * s, CREAM, [x + Math.cos(a) * 0.11 * s, 0.32 * s, z + Math.sin(a) * 0.11 * s]); }
  }
  return g;
}
function fruit(c) { const g = group(); ball(g, 0.15, food(c), [0, 0.14, 0], [1, 0.95, 1]); cyl(g, 0.015, 0.015, 0.1, WOOD2, [0, 0.31, 0], 5); ball(g, 0.065, LEAF, [0.07, 0.3, 0], [1.3, 0.25, 0.8]); return g; }
function fruits() { const g = group(); at(g, fruit('#c4362c'), -0.15, 0, 0); at(g, fruit('#d8632a'), 0.16, 0, -0.08); at(g, fruit('#8fae32'), 0.08, 0, 0.19, 0, 0.9); return g; }
function pumpkin() {
  const g = group();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ball(g, 0.19, food('#dd7a1f'), [Math.cos(a) * 0.12, 0.22, Math.sin(a) * 0.12], [0.95, 1.15, 0.95]); }
  cyl(g, 0.035, 0.06, 0.17, food('#5c6b25'), [0.02, 0.47, 0], 6, [0, 0, -0.3]);
  return g;
}
function sausages() {
  const g = group();
  for (let i = 0; i < 3; i++) { const a = add(g, new THREE.CapsuleGeometry(0.075, 0.38, 3, 7), food('#a6432b'), [(i - 1) * 0.04, 0.085, (i - 1) * 0.19], [0, 0, Math.PI / 2]); for (const s of [-1, 1]) ball(g, 0.03, CREAM, [(i - 1) * 0.04 + s * 0.28, 0.085, a.position.z]); }
  return g;
}
function vegetables() {
  const g = group();
  for (const [z, x] of [[-0.14, 0], [0.04, 0.06], [0.21, -0.03]]) {
    cyl(g, 0.09, 0.012, 0.55, food('#e2751f'), [x, 0.09, z], 7, [0, 0, -Math.PI / 2]);
    for (const a of [-0.45, 0, 0.45]) ball(g, 0.07, LEAF, [x - 0.36, 0.11, z + a * 0.13], [1.7, 0.4, 0.45]);
  }
  return g;
}
function herbs() {
  const g = group();
  for (let i = 0; i < 26; i++) { const a = rnd() * 6.28, r = rnd() * 0.2, y = 0.4 + rnd() * 0.28; ball(g, 0.07, i % 6 ? (i % 2 ? LEAF : LEAF2) : S.leaf('#8a5fb0'), [Math.cos(a) * r, y, Math.sin(a) * r], [0.7, 1.4, 0.7]); }
  for (let i = -2; i <= 2; i++) cyl(g, 0.013, 0.013, 0.46, S.leaf('#66772e'), [i * 0.035, 0.22, 0], 5, [0, 0, -i * 0.13]);
  torus(g, 0.09, 0.03, ROPE, [0, 0.17, 0], [Math.PI / 2, 0, 0]);
  return g;
}
function sack() {
  const g = group();
  lathe(g, [[0, 0], [0.3, 0], [0.39, 0.18], [0.33, 0.45], [0.13, 0.62], [0.2, 0.75], [0.1, 0.72], [0, 0.68]], food('#b89360'), [0, 0, 0], 9);
  torus(g, 0.14, 0.03, WOOD2, [0, 0.62, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 14; i++) ball(g, 0.045, food('#e6bd55'), [0.3 + rnd() * 0.24, 0.03, 0.15 + rnd() * 0.22], [1, 0.6, 1], 0);
  return g;
}

// ---------- cooking ----------
function flames(g, y, s = 1) {
  for (let i = 0; i < 7; i++) { const a = i * 0.9, r = i ? 0.17 * s : 0; const h = (0.22 + rnd() * 0.2) * s;
    add(g, new THREE.ConeGeometry(0.08 * s, h, 5), glow(i % 2 ? '#ff6a12' : '#ffb52e', 1.2), [Math.cos(a) * r, y + h / 2, Math.sin(a) * r]).castShadow = false; }
}
function cauldron() {
  const g = group();
  for (let i = 0; i < 10; i++) { const a = i * 0.628; box(g, 0.24, 0.16, 0.2, i % 2 ? STONE : STONE2, [Math.cos(a) * 0.52, 0.08, Math.sin(a) * 0.52], [0, -a + 1.57, 0], 0.06); }
  for (let i = 0; i < 3; i++) cyl(g, 0.065, 0.065, 0.75, WOOD2, [0, 0.09, 0], 7, [Math.PI / 2, 0, i * 1.05]);
  flames(g, 0.08, 1.3);
  lathe(g, [[0, 0.3], [0.28, 0.33], [0.46, 0.52], [0.47, 0.72], [0.38, 0.9], [0.43, 0.97], [0.36, 0.98], [0.33, 0.9], [0, 0.9]], IRON, [0, 0, 0], 12);
  cyl(g, 0.34, 0.34, 0.02, glass('#7fbf35'), [0, 0.92, 0], 12);
  for (const [x, z, r] of [[0.1, 0.08, 0.07], [-0.13, -0.05, 0.055], [0.02, -0.17, 0.04]]) ball(g, r, glass('#b4e860'), [x, 0.93, z]);
  return g;
}
function oven() {
  const g = group();
  box(g, 1.45, 0.62, 1.05, STONE2, [0, 0.31, 0], [0, 0, 0], 0.07);
  box(g, 1.55, 0.12, 1.15, STONE, [0, 0.68, 0]);
  const half = (r, d, m, z) => add(g, new THREE.CylinderGeometry(r, r, d, 12, 1, false, -Math.PI / 2, Math.PI), m, [0, 0.74, z], [-Math.PI / 2, 0, 0]);
  half(0.62, 0.9, STONE2, -0.04);
  half(0.34, 0.05, SOOT, 0.43);
  for (let i = 0; i <= 8; i++) { const a = i * Math.PI / 8; box(g, 0.17, 0.18, 0.16, i % 2 ? STONE : '#a1978c', [Math.cos(a) * 0.43, 0.74 + Math.sin(a) * 0.43, 0.42], [0, 0, a - 1.57], 0.04); }
  const f = group(); flames(f, 0, 0.9); at(g, f, 0, 0.75, 0.47, 0, 0.85);
  box(g, 0.3, 0.55, 0.3, STONE2, [0, 1.48, -0.2]); box(g, 0.4, 0.1, 0.4, STONE, [0, 1.79, -0.2]);
  return g;
}
function pan() {
  const g = group();
  cyl(g, 0.36, 0.3, 0.09, IRON, [0, 0.06, 0], 12); cyl(g, 0.31, 0.31, 0.01, SOOT, [0, 0.11, 0], 12);
  box(g, 0.45, 0.055, 0.09, IRON, [0.55, 0.1, 0]); torus(g, 0.055, 0.02, IRON, [0.82, 0.1, 0], [Math.PI / 2, 0, 0]);
  cyl(g, 0.12, 0.13, 0.015, CREAM, [-0.06, 0.12, 0.03], 9); ball(g, 0.055, food('#f0a51e'), [-0.06, 0.13, 0.03], [1, 0.6, 1]);
  return g;
}
function pot() {
  const g = group();
  cyl(g, 0.34, 0.3, 0.4, S.bronze('#b56a35'), [0, 0.2, 0], 11);
  cyl(g, 0.36, 0.36, 0.06, IRON, [0, 0.42, 0], 11); cyl(g, 0.12, 0.34, 0.09, S.bronze('#c47a42'), [0, 0.49, 0], 11);
  ball(g, 0.06, WOOD2, [0, 0.58, 0]);
  for (const x of [-1, 1]) torus(g, 0.09, 0.03, IRON, [x * 0.35, 0.3, 0], [Math.PI / 2, 0, -x * Math.PI / 2], Math.PI);
  return g;
}
function cuttingBoard() {
  const g = group();
  box(g, 0.85, 0.09, 0.56, WOODL, [0, 0.045, 0]); box(g, 0.24, 0.08, 0.16, WOODL, [0.53, 0.04, 0]);
  torus(g, 0.035, 0.014, WOOD2, [0.59, 0.085, 0], [Math.PI / 2, 0, 0]);
  box(g, 0.34, 0.03, 0.22, S.iron('#b9bec4'), [-0.14, 0.11, -0.04], [0, 0.45, 0]);
  box(g, 0.26, 0.05, 0.06, WOOD2, [0.14, 0.12, -0.13], [0, 0.45, 0]);
  for (let i = 0; i < 3; i++) cyl(g, 0.075, 0.075, 0.025, food('#e2751f'), [-0.22 + i * 0.13, 0.105, 0.17], 8);
  return g;
}

// ---------- storage ----------
function barrel() {
  const g = group(), n = 14, step = Math.PI * 2 / n;
  lathe(g, [[0, 0.03], [0.32, 0.03], [0.405, 0.25], [0.425, 0.5], [0.405, 0.75], [0.32, 0.97], [0, 0.97]], SOOT, [0, 0, 0], n);
  const profile = [[0.34, 0], [0.395, 0.12], [0.432, 0.28], [0.452, 0.5], [0.432, 0.72], [0.395, 0.88], [0.34, 1.02], [0.3, 1.02]].map(a => new THREE.Vector2(...a));
  for (let i = 0; i < n; i++) {
    const o = add(g, new THREE.LatheGeometry(profile, 1, i * step + 0.012, step - 0.024), [WOOD, WOODL, WOOD, WOOD2][(i * 5) % 4]);
    o.userData.grain = 1;
  }
  // lid boards, recessed inside the chime
  for (let i = 0; i < 4; i++) {
    const x = -0.225 + i * 0.15, len = 2 * Math.sqrt(0.32 * 0.32 - x * x) + 0.02;
    box(g, 0.143, 0.035, len, i % 2 ? WOOD : WOODL, [x, 0.975, 0], [0, 0, 0], 0.008);
  }
  for (const [y, r] of [[0.1, 0.392], [0.29, 0.44], [0.71, 0.44], [0.9, 0.392]]) {
    add(g, new THREE.CylinderGeometry(r + (y < 0.5 ? 0.012 : -0.004), r + (y < 0.5 ? -0.004 : 0.012), 0.065, 28, 1, true), IRON, [0, y, 0]);
    for (let k = 0; k < 5; k++) { const a = k * 1.257 + y; ball(g, 0.017, IRON, [Math.cos(a) * (r + 0.012), y, Math.sin(a) * (r + 0.012)], null, 0); }
  }
  return g;
}
function barrelStack() {
  const g = group();
  for (const [x, y] of [[-0.45, 0.43], [0.45, 0.43], [0, 1.2]]) {
    const b = group(); const inner = barrel(); inner.position.y = -0.5; b.add(inner); b.rotation.x = Math.PI / 2; b.position.set(x, y, 0); g.add(b);
  }
  for (const x of [-0.92, 0.92]) add(g, new THREE.ConeGeometry(0.17, 0.3, 4), WOOD2, [x, 0.15, 0.2], [0, 0.78, 0]);
  return g;
}
function crate() {
  const g = group();
  box(g, 0.64, 0.6, 0.64, SOOT, [0, 0.36, 0]);
  for (let k = 0; k < 4; k++) {
    const y = 0.135 + k * 0.152, m = [WOODL, WOOD, WOODL, WOOD][k];
    for (const s of [-1, 1]) { box(g, 0.66, 0.142, 0.04, m, [0, y, s * 0.335], [0, 0, 0], 0.012); box(g, 0.04, 0.142, 0.66, m, [s * 0.335, y, 0], [0, 0, 0], 0.012); }
    box(g, 0.162, 0.04, 0.68, m, [-0.255 + k * 0.17, 0.685, 0], [0, 0, 0], 0.012);
  }
  for (const x of [-0.34, 0.34]) for (const z of [-0.34, 0.34]) {
    box(g, 0.11, 0.74, 0.11, WOOD2, [x, 0.37, z], [0, 0, 0], 0.025);
    for (const y of [0.1, 0.64]) box(g, 0.135, 0.07, 0.135, IRON, [x, y, z]);
  }
  const d1 = box(g, 0.8, 0.1, 0.035, WOOD2, [0, 0.38, 0.372], [0, 0, 0.72]); d1.userData.grain = 0;
  const d2 = box(g, 0.035, 0.1, 0.8, WOOD2, [0.372, 0.38, 0], [0.72, 0, 0]); d2.userData.grain = 2;
  return g;
}
function produceCrate() {
  const g = group();
  box(g, 0.82, 0.08, 0.62, WOOD2, [0, 0.04, 0]);
  for (const y of [0.15, 0.31]) { for (const z of [-0.31, 0.31]) box(g, 0.86, 0.12, 0.05, WOODL, [0, y, z]); for (const x of [-0.41, 0.41]) box(g, 0.05, 0.12, 0.6, WOOD, [x, y, 0]); }
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) ball(g, 0.11, food((i + j) % 3 ? '#c4362c' : '#d8842a'), [-0.27 + i * 0.18, 0.34 + rnd() * 0.04, -0.18 + j * 0.18]);
  return g;
}
function chest() {
  const g = group();
  box(g, 0.95, 0.45, 0.6, WOOD, [0, 0.25, 0]);
  add(g, new THREE.CylinderGeometry(0.3, 0.3, 0.95, 10, 1, false, 0, Math.PI), WOODL, [0, 0.47, 0], [0, 0, Math.PI / 2]);
  for (const x of [-0.34, 0.34]) { box(g, 0.1, 0.47, 0.63, IRON, [x, 0.25, 0]); torus(g, 0.305, 0.028, IRON, [x, 0.47, 0], [0, Math.PI / 2, 0], Math.PI); }
  box(g, 0.19, 0.21, 0.07, GOLD, [0, 0.44, 0.32]); box(g, 0.035, 0.08, 0.02, SOOT, [0, 0.42, 0.36]);
  return g;
}

// ---------- lights & decor ----------
function lantern() {
  const g = group();
  box(g, 0.36, 0.07, 0.36, IRON, [0, 0.035, 0]);
  box(g, 0.25, 0.36, 0.25, glow('#ff9d24', 1.5), [0, 0.25, 0]);
  for (const x of [-0.14, 0.14]) for (const z of [-0.14, 0.14]) box(g, 0.04, 0.4, 0.04, IRON, [x, 0.26, z]);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; box(g, 0.025, 0.36, 0.025, IRON, [Math.sin(a) * 0.135, 0.25, Math.cos(a) * 0.135]); }
  box(g, 0.34, 0.05, 0.34, IRON, [0, 0.45, 0]);
  add(g, new THREE.ConeGeometry(0.29, 0.21, 4), IRON, [0, 0.575, 0], [0, Math.PI / 4, 0]);
  ball(g, 0.04, GOLD, [0, 0.69, 0]);
  torus(g, 0.075, 0.018, IRON, [0, 0.76, 0]);
  return g;
}
function lanternPost() {
  const g = group();
  cyl(g, 0.25, 0.3, 0.12, STONE2, [0, 0.06, 0], 8); box(g, 0.13, 1.75, 0.13, WOOD2, [0, 0.95, 0]);
  box(g, 0.65, 0.09, 0.09, WOOD2, [0.27, 1.75, 0]); box(g, 0.45, 0.06, 0.06, IRON, [0.18, 1.57, 0], [0, 0, 0.75]);
  cyl(g, 0.012, 0.012, 0.14, IRON, [0.52, 1.66, 0], 5);
  at(g, lantern(), 0.52, 0.99, 0, 0, 0.85);
  return g;
}
function candle(g, x, z, h, y = 0) {
  cyl(g, 0.06, 0.07, h, CREAM, [x, y + h / 2, z], 8);
  ball(g, 0.03, CREAM, [x + 0.055, y + h - 0.05, z + 0.02], [0.8, 2, 0.8]);
  add(g, new THREE.ConeGeometry(0.038, 0.13, 6), glow('#ffb12a', 2), [x, y + h + 0.08, z]).castShadow = false;
}
function candles() {
  const g = group(); cyl(g, 0.3, 0.32, 0.05, IRON, [0, 0.025, 0], 11);
  candle(g, -0.1, -0.03, 0.42, 0.05); candle(g, 0.11, -0.07, 0.3, 0.05); candle(g, 0.05, 0.13, 0.18, 0.05);
  return g;
}
function candelabra() {
  const g = group();
  cyl(g, 0.09, 0.24, 0.1, GOLD, [0, 0.05, 0], 8); cyl(g, 0.035, 0.035, 0.75, GOLD, [0, 0.45, 0], 7); ball(g, 0.07, GOLD, [0, 0.34, 0]);
  torus(g, 0.3, 0.027, GOLD, [0, 0.82, 0], [0, 0, Math.PI], Math.PI);
  for (const x of [-0.3, 0, 0.3]) { cyl(g, 0.09, 0.05, 0.06, GOLD, [x, 0.84, 0], 8); candle(g, x, 0, 0.22, 0.86); }
  return g;
}
function chandelier() {
  const g = group();
  torus(g, 0.75, 0.07, WOOD, [0, 0.35, 0], [Math.PI / 2, 0, 0]);
  torus(g, 0.75, 0.025, IRON, [0, 0.43, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 4; i++) box(g, 1.45, 0.07, 0.09, WOOD2, [0, 0.35, 0], [0, i * Math.PI / 4, 0]);
  cyl(g, 0.13, 0.13, 0.14, IRON, [0, 0.36, 0], 8);
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.2; cyl(g, 0.085, 0.06, 0.05, IRON, [Math.cos(a) * 0.75, 0.45, Math.sin(a) * 0.75], 8); candle(g, Math.cos(a) * 0.75, Math.sin(a) * 0.75, 0.2, 0.46); }
  for (let i = 0; i < 3; i++) { const a = i * 2.094; const p = new THREE.Vector3(Math.cos(a) * 0.7, 0.4, Math.sin(a) * 0.7), t = new THREE.Vector3(0, 1.3, 0);
    const d = t.clone().sub(p); const c = cyl(g, 0.018, 0.018, d.length(), IRON, p.clone().add(t).multiplyScalar(0.5).toArray(), 5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); }
  torus(g, 0.09, 0.025, IRON, [0, 1.38, 0]);
  return g;
}
// A hanging cloth with real folds. Spans [-w/2, w/2] x [-h, 0], rippled along z.
function drape(g, w, h, m, p, folds = 4, depth = 0.06, hem = () => 0) {
  const geo = new THREE.PlaneGeometry(w, h, folds * 6, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / w + 0.5, t = 0.5 - pos.getY(i) / h;
    pos.setXYZ(i, pos.getX(i), -t * h + hem(u) * t, Math.sin(u * folds * Math.PI * 2) * depth * (0.45 + 0.55 * t));
  }
  geo.computeVertexNormals();
  return add(g, geo, m, p);
}
function banner() {
  const g = group();
  for (const x of [-0.5, 0.5]) box(g, 0.2, 0.08, 0.5, WOOD2, [x, 0.04, 0]);
  for (const x of [-0.5, 0.5]) { box(g, 0.08, 1.7, 0.08, WOOD2, [x, 0.85, 0]); turned(g, [[0.04, 0], [0.075, 0.06], [0.01, 0.2]], GOLD, [x, 1.69, 0]); }
  cyl(g, 0.045, 0.045, 1.2, GOLD, [0, 1.65, 0], 8, [0, 0, Math.PI / 2]);
  drape(g, 0.8, 1.05, PURPLE, [0, 1.62, 0], 3, 0.035, u => Math.max(0, 0.27 * (1 - Math.abs(u - 0.5) * 2)));
  for (const x of [-0.41, 0.41]) box(g, 0.035, 0.98, 0.03, GOLD, [x, 1.14, 0.015]);
  at(g, mug(), -0.04, 0.95, 0.07, 0, 1.15).scale.z = 0.15;
  return g;
}
function rug() {
  const g = group();
  box(g, 1.7, 0.035, 1.15, S.carpet('#ffffff'), [0, 0.018, 0], [0, 0, 0], 0.012);
  for (let i = 0; i < 16; i++) for (const s of [-1, 1]) box(g, 0.11, 0.014, 0.025, CREAM, [s * 0.9, 0.008, -0.54 + i * 0.072], [0, (rnd() - 0.5) * 0.5, 0], 0.004);
  return g;
}
function plant() {
  const g = group();
  lathe(g, [[0, 0], [0.19, 0], [0.24, 0.1], [0.27, 0.36], [0.31, 0.37], [0.31, 0.45], [0.26, 0.45], [0.25, 0.4], [0, 0.4]], food('#a5552f'), [0, 0, 0], 14);
  for (let i = 0; i < 16; i++) { const a = i * 2.4, t = 0.2 + (i % 5) * 0.19; const l = group(); at(g, l, 0, 0.4, 0, a);
    const q = group(); q.rotation.z = -t; l.add(q); add(q, new THREE.OctahedronGeometry(0.12), i % 2 ? LEAF : LEAF2, [0, 0.3 + (i % 3) * 0.06, 0], [0, 0, 0], [0.75, 2.9, 0.25]); }
  return g;
}
// Iron wall torch. Faces +z, origin at the wall plate.
function torch() {
  const g = group();
  box(g, 0.14, 0.32, 0.04, IRON, [0, 0, 0.02]);
  box(g, 0.05, 0.05, 0.22, IRON, [0, -0.02, 0.13]);
  turned(g, [[0.035, -0.2], [0.05, 0.1], [0.085, 0.22], [0.095, 0.27]], WOOD2, [0, 0, 0.26]);
  torus(g, 0.092, 0.018, IRON, [0, 0.25, 0.26], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 4; i++) add(g, new THREE.ConeGeometry(0.07 - i * 0.008, 0.26 + (i % 2) * 0.1, 5), glow(i % 2 ? '#ff6a12' : '#ffb52e', 2), [Math.cos(i * 2) * 0.035, 0.4 + (i % 2) * 0.04, 0.26 + Math.sin(i * 2) * 0.035]).castShadow = false;
  return g;
}
// Slack rope between two points.
function rope(g, a, b, sag = 0.25, r = 0.022) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), mid = A.clone().add(B).multiplyScalar(0.5);
  mid.y -= sag * 2;
  return add(g, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(A, mid, B), 14, r, 5), ROPE);
}
function herbBundle() {
  const g = group();
  cyl(g, 0.012, 0.012, 0.22, ROPE, [0, -0.11, 0], 5);
  for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 0.03 + (i % 3) * 0.035; ball(g, 0.075, [LEAF, LEAF2, S.leaf('#8a7a2c')][i % 3], [Math.cos(a) * r, -0.32 - (i % 4) * 0.08, Math.sin(a) * r], [0.6, 1.7, 0.6]); }
  return g;
}
function antlers() {
  const g = group(), bone = S.painted('#cdb890');
  box(g, 0.34, 0.42, 0.06, WOOD2, [0, 0, 0], [0, 0, 0], 0.05);
  ball(g, 0.11, bone, [0, -0.02, 0.09], [0.9, 1.5, 0.9]);
  for (const s of [-1, 1]) {
    cyl(g, 0.025, 0.04, 0.55, bone, [s * 0.27, 0.26, 0.09], 6, [0, 0, -s * 0.95]);
    for (let k = 0; k < 3; k++) cyl(g, 0.01, 0.025, 0.28 - k * 0.04, bone, [s * (0.22 + k * 0.14), 0.37 + k * 0.1, 0.09], 5, [0, 0, -s * 0.12]);
  }
  return g;
}
function shield(c = '#7d1f27') {
  const g = group(), s = new THREE.Shape();
  s.moveTo(-0.34, 0.38); s.lineTo(0.34, 0.38); s.lineTo(0.34, 0); s.quadraticCurveTo(0.32, -0.3, 0, -0.48); s.quadraticCurveTo(-0.32, -0.3, -0.34, 0); s.closePath();
  for (const t of [-0.75, 0.75]) { box(g, 0.07, 1.25, 0.03, S.iron('#9aa0a6'), [0, 0.05, -0.02], [0, 0, t]); box(g, 0.28, 0.05, 0.05, GOLD, [Math.sin(t) * 0.42, 0.05 - Math.cos(t) * 0.42, -0.01], [0, 0, t]); }
  add(g, new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelThickness: 0.02, bevelSize: 0.025, bevelSegments: 1 }), GOLD, [0, 0, 0]);
  add(g, new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelThickness: 0.015, bevelSize: 0.01, bevelSegments: 1 }), S.painted(c), [0, 0.005, 0.035], [0, 0, 0], [0.84, 0.84, 1]);
  torus(g, 0.13, 0.03, GOLD, [0, 0.02, 0.1]);
  return g;
}
function treasure() {
  const g = group();
  for (let i = 0; i < 26; i++) { const a = rnd() * 6.28, r = rnd() * 0.26; cyl(g, 0.07, 0.07, 0.025, GOLD, [0.2 + Math.cos(a) * r, 0.015 + (0.26 - r) * 0.45 * rnd(), Math.sin(a) * r], 8, [rnd() * 0.3, 0, rnd() * 0.3]); }
  lathe(g, [[0, 0], [0.2, 0], [0.27, 0.14], [0.19, 0.31], [0.08, 0.38], [0.14, 0.48], [0, 0.44]], food('#6a4a34'), [-0.2, 0, -0.03], 9);
  torus(g, 0.09, 0.022, GOLD, [-0.2, 0.38, -0.03], [Math.PI / 2, 0, 0]);
  return g;
}


export { free, S, bake, bottle, rock, turned, drape, torch, rope, herbBundle, antlers, shield, THREE, mat, glow, glass, iron, gold, add, box, cyl, ball, torus, lathe, group, at, roundTable, longTable, squareTable, chair, stool, bench, barCounter, barCorner, backBar, pantryShelf, kegStand, mug, stein, goblet, tumbler, pitcher, flask, tallPotion, conePotion, vials, rarePotion, bread, cheese, steak, ham, fish, mushrooms, fruits, pumpkin, sausages, vegetables, herbs, sack, cauldron, oven, pan, pot, cuttingBoard, barrel, barrelStack, crate, produceCrate, chest, lantern, lanternPost, candles, candelabra, chandelier, banner, rug, plant, treasure };
