import * as A from '../world/assets.js';
import { heightAt } from '../core/layout.js';
const { THREE, mat, box, cyl, ball, add, group, at } = A;

const LOOKS = {
  player:    { skin: '#f0b88f', top: '#e9dcc0', legs: '#4b3426', hair: '#b8482a', s: 1.0 },
  dwarf:     { skin: '#e2a47c', top: '#7a3b2b', legs: '#3b2a20', hair: '#d4681f', s: 0.86, beard: true },
  elf:       { skin: '#f2c9a5', top: '#4f7a3a', legs: '#5a4630', hair: '#e8d27a', s: 1.05, ears: true },
  goblin:    { skin: '#7fa63c', top: '#6a4a34', legs: '#3f3326', hair: '#4d6b25', s: 0.8, ears: true },
  wizard:    { skin: '#e8b793', top: '#53408f', legs: '#3b2d63', hair: '#e8e4dc', s: 0.98, beard: true, hat: '#53408f' },
  bot1:      { skin: '#e2a47c', top: '#dfe6c8', legs: '#3b2a20', hair: '#5a3018', s: 1.0, apron: '#3f8f5a' },
  bot2:      { skin: '#f2c9a5', top: '#d6e2f0', legs: '#2f3450', hair: '#e8b64a', s: 1.0, apron: '#3d6fc4' },
  bot3:      { skin: '#a9724f', top: '#efd9e6', legs: '#402a38', hair: '#1f1512', s: 0.95, apron: '#9a4fae' },
  royal:     { skin: '#f2c9a5', top: '#8a1f3f', legs: '#4a1a30', hair: '#e8c070', s: 1.1, crown: true },
  traveller: { skin: '#c98d66', top: '#3f5f78', legs: '#33302d', hair: '#3a2418', s: 0.95, hood: '#2f4658' },
};

export function createCharacter(kind) {
  const L = LOOKS[kind], root = group(), body = group();
  root.add(body);
  const limb = (x, y, w, h, color) => { const p = group(); p.position.set(x, y, 0); box(p, w, h, w, color, [0, -h / 2, 0], [0, 0, 0], 0.05); body.add(p); return p; };
  const legs = [limb(-0.13, 0.45, 0.19, 0.45, L.legs), limb(0.13, 0.45, 0.19, 0.45, L.legs)];
  cyl(body, 0.23, 0.33, 0.55, L.top, [0, 0.72, 0], 8);
  if (kind === 'player' || L.apron) box(body, 0.34, 0.45, 0.05, L.apron ?? '#f7f0dd', [0, 0.62, 0.29]);
  if (L.crown) { cyl(body, 0.2, 0.22, 0.14, A.gold(), [0, 1.66, 0], 8); for (let i = 0; i < 5; i++) add(body, new THREE.ConeGeometry(0.05, 0.14, 4), A.gold(), [Math.cos(i * 1.256) * 0.17, 1.79, Math.sin(i * 1.256) * 0.17]); }
  const arms = [limb(-0.33, 0.95, 0.15, 0.45, L.top), limb(0.33, 0.95, 0.15, 0.45, L.top)];
  ball(body, 0.31, L.skin, [0, 1.27, 0]);
  ball(body, 0.32, L.hair, [0, 1.38, -0.06], [1, 0.85, 1]);
  for (const x of [-0.11, 0.11]) ball(body, 0.04, '#1c100c', [x, 1.28, 0.29]);
  if (L.beard) add(body, new THREE.ConeGeometry(0.24, 0.45, 6), L.hair, [0, 0.98, 0.22], [Math.PI, 0, 0]);
  if (L.ears) for (const x of [-1, 1]) add(body, new THREE.ConeGeometry(0.08, 0.32, 4), L.skin, [x * 0.37, 1.32, 0], [0, 0, -x * 1.2]);
  if (L.hat) { cyl(body, 0.45, 0.45, 0.05, L.hat, [0, 1.52, 0], 10); add(body, new THREE.ConeGeometry(0.28, 0.6, 8), L.hat, [0, 1.83, 0]); }
  if (L.hood) add(body, new THREE.ConeGeometry(0.4, 0.45, 7), L.hood, [0, 1.6, -0.08], [-0.25, 0, 0]);
  const hands = group(); hands.position.set(0, 0.85, 0.45); body.add(hands);
  if (kind === 'player' || L.apron)     // staff stand on a ring of their own colour
    add(root, new THREE.RingGeometry(0.34, 0.46, 20).rotateX(-Math.PI / 2), A.glow(L.apron ?? '#ffd45e', 0.8), [0, 0.05, 0]).castShadow = false;
  root.scale.setScalar(L.s * 1.18);
  return { root, body, legs, arms, hands, held: null };
}

export function animate(ch, { x, z, facing }, mode, time) {
  ch.root.position.set(x, heightAt(x, z), z);
  ch.root.rotation.y = facing;
  const fight = mode === 'fight';
  if (fight) ch.root.rotation.y += Math.sin(time * 14) * 0.7;
  const walk = mode === 'walk' || fight, sit = mode === 'sit' || mode === 'drink';
  const swing = walk ? Math.sin(time * 11) * 0.7 : 0;
  ch.legs.forEach((l, i) => { l.rotation.x = sit ? -1.4 : (i ? -swing : swing); });
  ch.body.rotation.x = mode === 'work' ? 0.22 : 0;
  ch.arms.forEach((a, i) => { a.rotation.x = mode === 'work' ? -1.1 - Math.sin(time * 18 + i * 3) * 0.5 : ch.held ? -1.2 : mode === 'drink' && i ? -1.5 - Math.sin(time * 4) * 0.4 : (i ? swing : -swing); });
  ch.body.position.y = sit ? 0.12 : walk ? Math.abs(Math.sin(time * 11)) * 0.06 : Math.sin(time * 2 + x) * 0.012;
}

const HELD = {
  barley: () => A.sack(), hops: () => A.herbs(), honey: () => A.pot(), berry: () => A.fruits(), herb: () => A.plant(), water: () => A.tumbler(),
  star: () => A.rarePotion(), supplies: () => A.crate(), dirty: () => A.mug(), cordial: () => A.conePotion(),
  ale: () => A.mug(), mead: () => A.stein(), wine: () => A.goblet(), brew: () => A.pitcher(),
};

export const heldModel = id => HELD[id]();

export function setHeld(ch, item) {
  const key = item?.id ?? null;
  if (ch.heldKey === key) return;
  ch.heldKey = key;
  A.free(ch.hands);
  ch.hands.clear();
  ch.held = key;
  if (key) at(ch.hands, A.bake(HELD[key]()), 0, 0, 0, 0, 0.75);
}
