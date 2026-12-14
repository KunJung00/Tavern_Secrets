import * as A from './assets.js';
import * as P from './props.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createCharacter } from '../entities/Character.js';
import { BOUNDS, CONTAINERS, STATIONS, TABLES, SEATS, TRASH, BASIN, ENTRANCE, UPPER, STAIRS, PARTITIONS, BAR, barZ, COUNTER, SUPPLY, HEARTH } from '../core/layout.js';

const { THREE, box, cyl, group, at, add } = A;
const { TIMBER, RED } = P;
// Merge static meshes by material to keep draw calls low.
function bake(root) {
  root.updateMatrixWorld(true);
  const buckets = new Map();
  root.traverse(o => {
    if (!o.isMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    g.applyMatrix4(o.matrixWorld);
    const key = o.material.uuid + o.castShadow;
    if (!buckets.has(key)) buckets.set(key, { material: o.material, cast: o.castShadow, list: [] });
    buckets.get(key).list.push(g);
  });
  const out = new THREE.Group();
  for (const { material, cast, list } of buckets.values()) {
    const m = new THREE.Mesh(mergeGeometries(list), material);
    m.castShadow = cast; m.receiveShadow = true; out.add(m);
  }
  return out;
}

// Instanced boards and flagstones.
function floor(scene, w, d, x0, x1, z0, z1, y, shades, thick = 0.2) {
  const nx = Math.round((x1 - x0) / w), nz = Math.round((z1 - z0) / d);
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry((x1 - x0) / nx - 0.04, thick, (z1 - z0) / nz - 0.04), new THREE.MeshStandardMaterial({ roughness: 0.85 }), nx * nz);
  const dummy = new THREE.Object3D(), colour = new THREE.Color();
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const n = i * nz + j;
    dummy.position.set(x0 + (i + 0.5) * (x1 - x0) / nx, y - thick / 2, z0 + (j + 0.5) * (z1 - z0) / nz); dummy.updateMatrix();
    mesh.setMatrixAt(n, dummy.matrix);
    mesh.setColorAt(n, colour.set(shades[(i * 7 + j * 3 + i * j) % shades.length]));
  }
  mesh.receiveShadow = true; scene.add(mesh);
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
  box(root, 10, y - 0.15, 4.8, '#3d2a30', [9, (y - 0.15) / 2, -7.6]);
  at(root, P.timberWall(7.6, y - 0.1, [[1.0, 1.3], [6.4, 1.3]]), 6.4, 0, -5.15);
  box(root, 10.2, 0.2, 0.4, TIMBER, [9, y, -5.05]);
  at(root, P.railing(7.6), 6.4, y, -5.05);
  at(root, P.railing(1.4), 4.1, y, -6.45, Math.PI / 2);
  // stairs with rails
  at(root, P.stairs(2, STAIRS.z1 - STAIRS.z0, y), 5.2, 0, STAIRS.z1);
  for (const x of [4.08, 6.32]) {
    const len = Math.hypot(STAIRS.z1 - STAIRS.z0, y), tilt = Math.atan2(y, STAIRS.z1 - STAIRS.z0);
    box(root, 0.16, 0.14, len, '#8a5433', [x, y / 2 + 0.85, (STAIRS.z0 + STAIRS.z1) / 2], [tilt, 0, 0]);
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
}

function stageAndBar(root) {
  box(root, 9.6, 1.1, 3.5, '#4f2f22', [-0.7, 0.55, -8.25]);
  box(root, 9.8, 0.14, 3.7, '#9a6238', [-0.7, 1.17, -8.2]);
  box(root, 6.5, 0.04, 2.6, '#6c2d6e', [-0.7, 1.26, -8.3]); box(root, 5.2, 0.05, 1.8, '#a03a78', [-0.7, 1.27, -8.3]);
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
  // storage
  at(root, A.pantryShelf(), -12.4, 0, 1.5); at(root, A.pantryShelf(), -11.1, 0, 1.5);
  at(root, A.crate(), -8, 0, 9.3, 0.3); at(root, A.barrel(), -7.8, 0, 6.3); at(root, A.sack(), -7.8, 0, 2.2);
  at(root, A.barrelStack(), -13.2, 0, -0.5, 1.57, 0.95);
}

function diningRoom(root) {
  box(root, 12.5, 0.03, 8.6, '#7e2a2c', [2.2, 0.015, 3.4]); box(root, 11.9, 0.04, 8, '#94343a', [2.2, 0.02, 3.4]);
  for (const t of TABLES) {
    at(root, A.roundTable(), t.x, 0, t.z);
    at(root, A.candles(), t.x, 0.87, t.z, t.id, 0.55);
    at(root, A.mug(), t.x - 0.35, 0.87, t.z + 0.25, t.id, 0.6);
  }
  for (const s of SEATS) at(root, A.chair(), s.x, 0, s.z, s.face, 0.85);
  at(root, P.fireplace(), 9.3, 0, -4.55);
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
}

const containerModel = {
  barley: () => A.sack(),
  hops: () => { const g = group(); at(g, A.crate(), 0, 0, 0, 0, 0.85); at(g, A.herbs(), 0, 0.55, 0, 0, 1.1); return g; },
  honey: () => { const g = group(); at(g, A.barrel(), 0, 0, 0, 0, 0.75); at(g, A.pot(), 0, 0.76, 0, 0, 0.7); return g; },
  berry: () => { const g = group(); at(g, A.produceCrate(), 0, 0.2, 0, 0, 1); box(g, 0.8, 0.2, 0.6, '#65452f', [0, 0.1, 0]); return g; },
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
  grad.addColorStop(0, 'rgba(255,190,90,.55)'); grad.addColorStop(1, 'rgba(255,120,30,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  const material = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  for (const [x, y, z, s] of spots) { const sp = new THREE.Sprite(material); sp.position.set(x, y, z); sp.scale.setScalar(s); parent.add(sp); }
}

export function buildWorld(scene) {
  floor(scene, 1.9, 0.5, -7, 14, -5, 10, 0, ['#7a4a32', '#86533a', '#6e422e', '#7f4c33']);   // hall planks
  floor(scene, 1, 1, -14, -7, -10, -2, 0, ['#6f8079', '#7a8b83', '#647269']);                 // kitchen: green slate
  floor(scene, 1, 1, -14, -7, -2, 1, 0, ['#7b6f74', '#86797c', '#6f656c']);                   // corridor: grey
  floor(scene, 1, 1, -14, -7, 1, 10, 0, ['#8a7458', '#967f62', '#7d694f']);                   // storage: sandstone
  floor(scene, 1, 1, -7, 4, -10, -5, 0, ['#5b4a68', '#665373', '#53445f']);                   // behind the bar: plum
  floor(scene, 1.9, 0.5, UPPER.x0, UPPER.x1, UPPER.z0, UPPER.z1, UPPER.y, ['#8a5638', '#7b4b32', '#935e3c'], 0.15);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: '#262a4a', roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -1.62; ground.receiveShadow = true; scene.add(ground);

  const root = new THREE.Group();
  shell(root); upperFloor(root); stageAndBar(root); rooms(root); diningRoom(root); outside(root);
  for (const c of CONTAINERS) at(root, containerModel[c.ingredient](), c.x, 0, c.z, 0.3);
  for (const s of STATIONS) at(root, stationModel[s.type](), s.x, 0, s.z);
  at(root, A.barrel(), TRASH.x, 0, TRASH.z, 0, 0.7);
  cyl(root, 0.24, 0.24, 0.03, '#1c100c', [TRASH.x, 0.72, TRASH.z], 12);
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

  const chand = A.chandelier(); chand.position.set(-0.7, 4.3, -5.5); chand.scale.setScalar(1.35); scene.add(chand);

  const glows = new THREE.Group(); scene.add(glows);
  halos(glows, [
    ...wallLamps.map(([x, y, z]) => [x, y, z + 0.4, 2.2]),
    ...posts.map(([x, z]) => [x + 0.5, 1.35, z, 2]),
    ...TABLES.map(t => [t.x, 1.25, t.z, 0.9]),
    [9.3, 0.8, -3.9, 4.5], [-9.2, 1, -8.3, 3], [-11.4, 0.6, -6.2, 2.5], [-0.7, 4.8, -5.4, 4], [ENTRANCE.x, 2.2, 11.2, 4],
  ]);

  const hemi = new THREE.HemisphereLight('#c3b4ee', '#4a2c38', 1.1); scene.add(hemi);
  const lamps = [];
  const key = new THREE.DirectionalLight('#ffbe78', 1.5);
  key.position.set(8, 22, 12); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.normalBias = 0.03;
  Object.assign(key.shadow.camera, { left: -21, right: 21, top: 21, bottom: -21, far: 70 });
  scene.add(key);
  for (const [x, y, z, power] of [[-11, 2.6, -6, 22], [-11, 2.6, 6, 18], [-2, 3, -4.5, 24], [-1, 2.8, 4, 22], [7, 2.8, 1, 22], [9.3, 1.2, -3.6, 26], [11, 4.6, -7.5, 18], [11, 2.5, 10, 16]]) {
    const l = new THREE.PointLight('#ff9a40', power, 11, 1.7); l.position.set(x, y, z); scene.add(l);
    lamps.push({ l, power });
  }
  // Power outage: only the hearth (index 5) and a little moonlight remain.
  return dark => {
    glows.visible = !dark;
    hemi.intensity = dark ? 0.55 : 1.1;
    key.intensity = dark ? 0.35 : 1.5;
    lamps.forEach(({ l, power }, i) => { l.intensity = dark && i !== 5 ? 0 : power; });
  };
}
