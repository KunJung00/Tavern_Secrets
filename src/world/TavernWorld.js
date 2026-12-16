import * as A from './assets.js';
import * as P from './props.js';
import { createCharacter } from '../entities/Character.js';
import { BOUNDS, CONTAINERS, STATIONS, TABLES, SEATS, TRASH, BASIN, ENTRANCE, UPPER, STAIRS, PARTITIONS, BAR, barZ, COUNTER, SUPPLY, HEARTH } from '../core/layout.js';

const { THREE, S, bake, box, cyl, group, at, add } = A;
const { TIMBER, RED } = P;

const rand = (() => { let s = 3; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const pick = list => list[Math.floor(rand() * list.length)];

// Staggered floorboards, each its own bevelled plank, over a dark subfloor that shows in the seams.
function planks(root, x0, x1, z0, z1, y, shades, thick = 0.2) {
  box(root, x1 - x0, thick * 0.8, z1 - z0, S.wood('#24130c'), [(x0 + x1) / 2, y - thick * 0.6, (z0 + z1) / 2], [0, 0, 0], 0.01);
  const rows = Math.round((z1 - z0) / 0.5), d = (z1 - z0) / rows;
  for (let j = 0; j < rows; j++) {
    let x = x0;
    while (x < x1 - 0.01) {
      let w = x === x0 ? 0.7 + rand() * 1.6 : 1.5 + rand() * 1.3;
      if (x1 - (x + w) < 0.5) w = x1 - x;
      box(root, w - 0.028, thick, d - 0.028, S.wood(pick(shades)), [x + w / 2, y - thick / 2 - rand() * 0.012, z0 + (j + 0.5) * d], [0, 0, 0], 0.022);
      x += w;
    }
  }
}
// Flagstones of mixed size over mortar.
function flagstones(root, x0, x1, z0, z1, shades) {
  box(root, x1 - x0, 0.16, z1 - z0, S.stone('#342d30'), [(x0 + x1) / 2, -0.115, (z0 + z1) / 2], [0, 0, 0], 0.01);
  const slab = (a, b, c, d) => box(root, b - a - 0.05, 0.2, d - c - 0.05, S.stone(pick(shades)), [(a + b) / 2, -0.1 - rand() * 0.015, (c + d) / 2], [0, rand() * 0.012, 0], 0.035);
  for (let x = x0; x < x1 - 0.01; x++) for (let z = z0; z < z1 - 0.01; z++) {
    const r = rand(), s = 0.38 + rand() * 0.24;
    if (r < 0.28) { slab(x, x + s, z, z + 1); slab(x + s, x + 1, z, z + 1); }
    else if (r < 0.56) { slab(x, x + 1, z, z + s); slab(x, x + 1, z + s, z + 1); }
    else slab(x, x + 1, z, z + 1);
  }
}

function shell(root) {
  // back wall: kitchen side, behind the stage, and the two-storey wing
  at(root, P.timberWall(7, 3.4, [[1.6, 2.3]]), -14, 0, -10.1);
  at(root, P.timberWall(11, 4.6, [[1.1, 2.9], [9.9, 2.9]]), -7, 0, -10.1);
  at(root, P.timberWall(10, UPPER.y + 2.8, [[2.4, 3.9], [7.6, 3.9]]), 4, 0, -10.1);
  // left wall
  at(root, P.timberWall(8, 2.6, [[5.6, 1.9]]), -14.1, 0, -2, Math.PI / 2);
  at(root, P.timberWall(12, 1.6), -14.1, 0, 10, Math.PI / 2);
  for (const r of PARTITIONS) {
    const alongZ = r.z1 - r.z0 > r.x1 - r.x0;
    if (alongZ) P.stoneRow(root, r.z0, r.z1, 0, 3, (r.x0 + r.x1) / 2, 0.3, true);
    else P.stoneRow(root, r.x0, r.x1, 0, 3, (r.z0 + r.z1) / 2, 0.3);
    box(root, r.x1 - r.x0 + 0.08, 0.12, r.z1 - r.z0 + 0.08, TIMBER, [(r.x0 + r.x1) / 2, 1.26, (r.z0 + r.z1) / 2]);
  }
  // foundation below the open sides, with lit cellar windows
  P.stoneRow(root, BOUNDS.x0, BOUNDS.x1, -1.6, 4, BOUNDS.z1 + 0.2, 0.4);
  P.stoneRow(root, BOUNDS.z0, BOUNDS.z1, -1.6, 4, BOUNDS.x1 + 0.2, 0.4, true);
  for (const x of [-11, -5, 0.5, 6]) at(root, P.windowPane(), x, -0.85, BOUNDS.z1 + 0.42, 0, 0.75);
  for (const z of [-6, 0, 6]) at(root, P.windowPane(), BOUNDS.x1 + 0.42, -0.85, z, Math.PI / 2, 0.75);
  // front and right railings, leaving the doorway open
  at(root, P.railing(ENTRANCE.x - 1.6 - BOUNDS.x0), BOUNDS.x0, 0, BOUNDS.z1 + 0.1);
  at(root, P.railing(BOUNDS.x1 - ENTRANCE.x - 1.6), ENTRANCE.x + 1.6, 0, BOUNDS.z1 + 0.1);
  at(root, P.railing(15), BOUNDS.x1 + 0.1, 0, 10, Math.PI / 2);
}

function upperFloor(root) {
  const { y } = UPPER;
  // solid wing under the private room
  box(root, 10, y - 0.15, 4.8, S.wood('#3d2620'), [9, (y - 0.15) / 2, -7.6]);
  at(root, P.timberWall(7.6, y - 0.1, [[1.0, 1.3], [6.4, 1.3]]), 6.4, 0, -5.15);
  box(root, 10.2, 0.2, 0.4, TIMBER, [9, y, -5.05]);
  at(root, P.railing(7.6), 6.4, y, -5.05);
  at(root, P.railing(1.4), 4.1, y, -6.45, Math.PI / 2);
  // stairs with rails
  at(root, P.stairs(2, STAIRS.z1 - STAIRS.z0, y), 5.2, 0, STAIRS.z1);
  for (const x of [4.08, 6.32]) {
    const len = Math.hypot(STAIRS.z1 - STAIRS.z0, y), tilt = Math.atan2(y, STAIRS.z1 - STAIRS.z0);
    box(root, 0.16, 0.14, len, P.RAIL, [x, y / 2 + 0.85, (STAIRS.z0 + STAIRS.z1) / 2], [tilt, 0, 0]);
    for (let i = 0; i <= 5; i++) box(root, 0.13, 0.9 + y * i / 5, 0.13, TIMBER, [x, (0.9 + y * i / 5) / 2, STAIRS.z1 - i * (STAIRS.z1 - STAIRS.z0) / 5]);
  }
  // private room
  box(root, 0.25, 1.5, 3, P.PLASTER, [9.02, y + 0.75, -8.5]);
  box(root, 0.35, 0.16, 3.1, TIMBER, [9.02, y + 1.55, -8.5]);
  box(root, 0.3, 2.2, 0.3, TIMBER, [9.02, y + 1.1, -7.0]);
  at(root, A.rug(), 11.4, y + 0.01, -7.2, 0, 1.7);
  at(root, A.longTable(), 11.6, y, -8.8, 0, 0.82); at(root, A.candelabra(), 11.9, y + 0.73, -8.8, 0, 0.6);
  at(root, A.chair(), 10.5, y, -8.6, 1.57, 0.85);
  at(root, A.chest(), 13.3, y, -7.0, -1.57); at(root, A.treasure(), 13.3, y, -6.1, -1.57, 0.9);
  at(root, A.pantryShelf(), 5.2, y, -9.5);
  at(root, A.barrel(), 8.2, y, -9.3, 0, 0.85);
  at(root, A.banner(), 7.0, y + 0.6, -9.85);
  at(root, A.shield(), 10.2, y + 1.75, -9.82, 0, 0.85);
  at(root, A.torch(), 12.9, y + 1.55, -9.85, 0, 0.9);
}

function stageAndBar(root) {
  box(root, 9.6, 1.1, 3.5, S.wood('#4f2f22'), [-0.7, 0.55, -8.25]);
  for (let i = 0; i < 9; i++) box(root, 9.8, 0.14, 0.395, S.wood(pick(['#8a5530', '#9a6238', '#784626'])), [-0.7, 1.17, -9.845 + i * 0.411], [0, 0, 0], 0.025);
  box(root, 6.5, 0.04, 2.6, S.carpet('#e3a8ff'), [-0.7, 1.26, -8.3], [0, 0, 0], 0.012);
  at(root, P.railing(9.4), -5.4, 1.2, -6.5);
  for (const x of [-4.6, 3.2]) at(root, P.curtain(1.4, 3.2), x, 1.2, -9.75);
  box(root, 9.4, 0.5, 0.35, RED, [-0.7, 4.45, -9.7]);
  at(root, A.banner(), -0.7, 2.4, -9.75, 0, 1.15);
  const bard = createCharacter('elf'); bard.root.position.set(-0.7, 1.28, -8.2); root.add(bard.root);
  // bottle shelves under the stage and beside it
  for (const x of [-3.1, -1.1, 1.6]) at(root, A.backBar(), x, 0, -6.42, 0, 0.5);
  at(root, A.backBar(), -6.25, 0, -9.2, 0, 0.75);
  at(root, A.barrel(), -6.3, 0, -7.4, 0, 0.8);
  // curved counter with stools
  for (const x of BAR) {
    const turn = Math.atan(2 * (x + 1.5) / 16);
    at(root, P.barSegment(), x, 0, barZ(x), turn);
    if (x % 2) { at(root, A.stool(), x, 0, barZ(x) + 0.85, 0, 0.8); at(root, A.mug(), x, 1.14, barZ(x) + 0.1, x, 0.75); }
    else at(root, A.candles(), x, 1.14, barZ(x), 0, 0.45);
  }
}

function rooms(root) {
  // kitchen
  at(root, A.oven(), -9.2, 0, -9.2, 0.1, 1.15);
  for (const z of [-6.3, -5.2, -4.1]) at(root, A.squareTable(), -13.3, 0, z, 0, 0.85);
  at(root, A.cuttingBoard(), -13.3, 0.76, -6.3, 1.57); at(root, A.steak(), -13.3, 0.76, -5.2, 1.57); at(root, A.pumpkin(), -13.3, 0.76, -4.1);
  at(root, A.longTable(), -10.6, 0, -3.9, 0, 0.95);
  at(root, A.bread(), -11.1, 0.84, -3.9); at(root, A.ham(), -10.3, 0.84, -3.9); at(root, A.fish(), -9.9, 0.84, -3.7, 0.6, 0.8);
  box(root, 2.6, 0.12, 0.2, TIMBER, [-12, 2.5, -9.85]);
  for (let i = 0; i < 3; i++) at(root, A.pan(), -12.9 + i * 0.9, 2.15, -9.75, 0, 0.6).rotation.set(Math.PI / 2, 0, -Math.PI / 2);
  for (let i = 0; i < 4; i++) at(root, A.herbBundle(), -13.0 + i * 0.65, 2.45, -9.72, 0, 0.8);
  A.rope(root, [-13.95, 2.45, -9.7], [-11.6, 2.45, -9.78], 0.22);
  at(root, A.torch(), -13.9, 1.75, -3.6, Math.PI / 2, 0.85);
  // storage
  at(root, A.torch(), -13.95, 0.95, 3.2, Math.PI / 2, 0.75); at(root, A.torch(), -13.95, 0.95, 7.1, Math.PI / 2, 0.75);
  A.rope(root, [-13.95, 1.5, 0.95], [-13.95, 1.5, 5], 0.3); A.rope(root, [-13.95, 1.5, 5], [-13.95, 1.5, 9.9], 0.3);
  at(root, A.pantryShelf(), -12.4, 0, 1.5); at(root, A.pantryShelf(), -11.1, 0, 1.5);
  at(root, A.crate(), -8, 0, 9.3, 0.3); at(root, A.barrel(), -7.8, 0, 6.3); at(root, A.sack(), -7.8, 0, 2.2);
  at(root, A.barrelStack(), -13.2, 0, -0.5, 1.57, 0.95);
}

function diningRoom(root) {
  box(root, 12.5, 0.035, 8.6, S.carpet('#ffffff'), [2.2, 0.018, 3.4], [0, 0, 0], 0.012);
  for (const t of TABLES) {
    at(root, A.roundTable(), t.x, 0, t.z);
    at(root, A.candles(), t.x, 0.87, t.z, t.id, 0.55);
    at(root, A.mug(), t.x - 0.35, 0.87, t.z + 0.25, t.id, 0.6);
  }
  for (const s of SEATS) at(root, A.chair(), s.x, 0, s.z, s.face, 0.85);
  at(root, P.fireplace(), 9.3, 0, -4.55);
  at(root, A.antlers(), 7.75, 1.72, -5.0, 0, 0.85);
  at(root, A.shield('#3b4f7d'), 11.1, 1.62, -5.0, 0, 0.62);
  at(root, P.sofa(), 12.6, 0, -2.9, -0.15);
  at(root, A.rug(), ENTRANCE.x, 0, ENTRANCE.z - 0.9, 0, 1.3);
  at(root, A.plant(), 13.3, 0, 0.4); at(root, A.plant(), 13.3, 0, 8.8);
  at(root, A.barrel(), 13.3, 0, 6.6); at(root, A.barrel(), 13.3, 0, 7.6, 0, 0.8);
}

function outside(root) {
  at(root, P.porch(), ENTRANCE.x, 0, BOUNDS.z1 + 0.5);
  for (let i = 0; i < 4; i++) box(root, 3.2, 0.35, 0.5, P.STONE[i % 3], [ENTRANCE.x, -0.2 - i * 0.35, BOUNDS.z1 + 1 + i * 0.45]);
  for (const [x, z] of [[-15.6, 8], [-15.4, 3], [-16, -3], [-15.5, -8], [15.8, -8], [16.2, -3], [15.7, 3], [16, 8.5], [-9, 12.5], [2, 12.6]])
    at(root, P.pine(0.8 + ((x * 7 + z) % 3 + 3) % 3 * 0.15), x, -1.6, z);
  for (const [x, z] of [[-12.5, 11], [-11.6, 11.3], [8.2, 11.2]]) at(root, A.barrel(), x, -1.6, z);
  at(root, A.crate(), 13.8, -1.6, 11.2, 0.4);
  for (const [x, z, s] of [[-14.6, 10.7, 1], [-7.4, 10.9, 0.8], [-2.4, 10.8, 1.1], [5.2, 10.9, 0.9], [14.9, 6.2, 1], [15, -0.6, 0.8], [15, -6.4, 1.1], [13.2, 12, 0.7], [8.6, 12.4, 0.8]])
    at(root, P.bush(s), x, -1.62, z, x);
  for (const [x, w] of [[-10.2, 1.8], [-1.8, 1.4], [3.4, 1.9], [7.6, 1.2]]) at(root, P.ivy(w, 1.55), x, -1.6, BOUNDS.z1 + 0.43);
  for (const [z, w] of [[-8.3, 1.6], [3.1, 1.8], [8.3, 1.3]]) at(root, P.ivy(w, 1.55), BOUNDS.x1 + 0.43, -1.6, z, Math.PI / 2);
  for (let i = 0; i < 28; i++) {
    const front = i % 3, x = front ? -15 + rand() * 30 : 14.7 + rand() * 2, z = front ? 10.8 + rand() * 2.6 : -9 + rand() * 19;
    if (Math.abs(x - ENTRANCE.x) < 2.1 && z < 13.2) continue;
    A.rock(root, 0.25 + rand() * 0.5, 0.15 + rand() * 0.22, 0.25 + rand() * 0.4, pick(P.STONE), [x, -1.55, z], [0, rand() * 3, 0], 0.07);
  }
}

const containerModel = {
  barley: () => A.sack(),
  hops: () => { const g = group(); at(g, A.crate(), 0, 0, 0, 0, 0.85); at(g, A.herbs(), 0, 0.55, 0, 0, 1.1); return g; },
  honey: () => { const g = group(); at(g, A.barrel(), 0, 0, 0, 0, 0.75); at(g, A.pot(), 0, 0.76, 0, 0, 0.7); return g; },
  berry: () => { const g = group(); at(g, A.produceCrate(), 0, 0.2, 0, 0, 1); box(g, 0.8, 0.2, 0.6, S.wood('#4b2a1a'), [0, 0.1, 0]); return g; },
  herb: () => { const g = group(); at(g, A.crate(), 0, 0, 0, 0, 0.75); at(g, A.plant(), 0, 0.55, 0, 0, 0.9); return g; },
  star: () => A.rarePotion(),
  water: () => { const g = group(); at(g, A.barrel(), 0, 0, 0, 0, 0.9); cyl(g, 0.24, 0.24, 0.04, A.glass('#3f9fd8'), [0, 0.93, 0], 12); return g; },
};
const stationModel = {
  keg: () => A.kegStand(),
  mixer: () => { const g = group(); at(g, A.squareTable(), 0, 0, 0, 0, 0.95); at(g, A.pitcher(), -0.2, 0.86, 0); at(g, A.goblet(), 0.25, 0.86, 0.15); return g; },
  cauldron: () => A.cauldron(),
};

// Soft additive halos stand in for bloom around lamps and fires.
function halos(parent, spots) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,175,80,.38)'); grad.addColorStop(1, 'rgba(255,120,30,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  const material = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  for (const [x, y, z, s] of spots) { const sp = new THREE.Sprite(material); sp.position.set(x, y, z); sp.scale.setScalar(s); parent.add(sp); }
}

// Flat white light with no lamps or halos, for judging materials on their own (?light=neutral).
const NEUTRAL = typeof location !== 'undefined' && new URLSearchParams(location.search).get('light') === 'neutral';

export function buildWorld(scene) {
  const floors = new THREE.Group();
  const boards = ['#6d3f27', '#7c4a2d', '#5f3421', '#754226', '#83522f'];
  planks(floors, -7, 14, -5, 10, 0, boards);
  flagstones(floors, -14, -7, -10, -2, ['#6f8079', '#7a8b83', '#647269']);   // kitchen: green slate
  flagstones(floors, -14, -7, -2, 1, ['#7b6f74', '#86797c', '#6f656c']);     // corridor: grey
  flagstones(floors, -14, -7, 1, 10, ['#8a7458', '#967f62', '#7d694f']);     // storage: sandstone
  flagstones(floors, -7, 4, -10, -5, ['#5b4a68', '#665373', '#53445f']);     // behind the bar: plum
  planks(floors, UPPER.x0, UPPER.x1, UPPER.z0, UPPER.z1, UPPER.y, ['#80502f', '#6f4128', '#8d5c37'], 0.15);
  floors.traverse(o => { o.castShadow = false; });
  scene.add(bake(floors));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: '#262a4a', roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -1.62; ground.receiveShadow = true; scene.add(ground);

  const root = new THREE.Group();
  shell(root); upperFloor(root); stageAndBar(root); rooms(root); diningRoom(root); outside(root);
  for (const c of CONTAINERS) at(root, containerModel[c.ingredient](), c.x, 0, c.z, 0.3);
  for (const s of STATIONS) at(root, stationModel[s.type](), s.x, 0, s.z);
  at(root, A.barrel(), TRASH.x, 0, TRASH.z, 0, 0.7);
  cyl(root, 0.24, 0.24, 0.03, S.stone('#1c100c'), [TRASH.x, 0.72, TRASH.z], 12);
  at(root, A.barrel(), BASIN.x, 0, BASIN.z, 0, 0.65);
  cyl(root, 0.23, 0.23, 0.04, A.glass('#7fd0e8'), [BASIN.x, 0.67, BASIN.z], 12);
  const posts = [[-6.6, -2.2], [3.4, -1.0], [6.8, -1.0], [-6.6, 9.6], [13.6, 9.6], [-13.6, 9.6]];
  for (const [x, z] of posts) at(root, A.lanternPost(), x, 0, z, 0.3);
  const wallLamps = [[-12.9, 2.4, -9.7], [-5.9, 3.4, -9.7], [4.6, 1.6, -5], [13.6, 1.6, -5], [8.2, 3.9, -9.8], [-13.8, 1.8, 0], [-13.8, 1.3, 5]];
  for (const [x, y, z] of wallLamps) at(root, A.lantern(), x, y - 0.3, z + 0.1, 0, 0.9);
  // A thin gold ring marks everything that can be used; decoration has none.
  for (const t of [...CONTAINERS, ...STATIONS, TRASH, BASIN, SUPPLY, HEARTH, ...COUNTER])
    add(root, new THREE.TorusGeometry(0.6, 0.025, 4, 24), A.gold(), [t.x, 0.03, t.z], [Math.PI / 2, 0, 0]);
  scene.add(bake(root));

  const chand = group(); at(chand, A.chandelier(), -0.7, 4.3, -5.5, 0, 1.35); scene.add(bake(chand));

  const glows = new THREE.Group(); scene.add(glows);
  halos(glows, [
    ...wallLamps.map(([x, y, z]) => [x, y, z + 0.4, 2.2]),
    ...posts.map(([x, z]) => [x + 0.5, 1.35, z, 2]),
    ...TABLES.map(t => [t.x, 1.25, t.z, 0.9]),
    [9.3, 0.8, -3.9, 4.5], [-9.2, 1, -8.3, 3], [-11.4, 0.6, -6.2, 2.5], [-0.7, 4.8, -5.4, 4], [ENTRANCE.x, 1.3, 11.4, 2.6],
  ]);

  const hemi = new THREE.HemisphereLight(NEUTRAL ? '#ffffff' : '#b9a9e6', NEUTRAL ? '#77736e' : '#4a2a2c', NEUTRAL ? 1.9 : 1.15); scene.add(hemi);
  const lamps = [];
  const key = new THREE.DirectionalLight(NEUTRAL ? '#ffffff' : '#ffc080', NEUTRAL ? 2.1 : 1.75);
  key.position.set(8, 22, 12); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.normalBias = 0.03;
  Object.assign(key.shadow.camera, { left: -21, right: 21, top: 21, bottom: -21, far: 70 });
  scene.add(key);
  for (const [x, y, z, power] of [[-11, 2.6, -6, 20], [-11, 2.6, 6, 17], [-2, 3, -4.5, 21], [-1, 2.8, 4, 19], [7, 2.8, 1, 19], [9.3, 1.2, -3.6, 24], [11, 4.6, -7.5, 16], [11, 2.5, 10, 15]]) {
    const l = new THREE.PointLight('#ff9a40', NEUTRAL ? 0 : power, 11, 1.7); l.position.set(x, y, z); scene.add(l);
    lamps.push({ l, power: NEUTRAL ? 0 : power });
  }
  glows.visible = !NEUTRAL;
  // Power outage: only the hearth (index 5) and a little moonlight remain.
  return dark => {
    glows.visible = !dark && !NEUTRAL;
    hemi.intensity = dark ? 0.55 : NEUTRAL ? 1.9 : 1.15;
    key.intensity = dark ? 0.35 : NEUTRAL ? 2.1 : 1.75;
    lamps.forEach(({ l, power }, i) => { l.intensity = dark && i !== 5 ? 0 : power; });
  };
}
