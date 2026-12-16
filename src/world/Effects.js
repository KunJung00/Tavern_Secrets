// Things on the floor and tables that change during a round.
import * as A from './assets.js';
import { heightAt } from '../core/layout.js';
import { heldModel } from '../entities/Character.js';

const { THREE, mat, at, group, box } = A;

export class Effects {
  constructor(scene) {
    this.root = group(); scene.add(this.root);
    this.items = new Map();
    this.splat = new THREE.CircleGeometry(0.6, 9).rotateX(-Math.PI / 2);
  }

  make(kind) {
    if (kind.startsWith('item:')) { const m = heldModel(kind.slice(5)); m.scale.setScalar(0.75); return m; }
    if (kind === 'magic' || kind === 'spill') {
      const m = new THREE.Mesh(this.splat, kind === 'magic' ? mat('#b257ff', { emissive: '#b257ff', emissiveIntensity: 0.9 }) : mat('#c8a24a', { roughness: 0.2 }));
      m.scale.z = 0.7; return m;
    }
    const g = group();
    if (kind === 'dirty') { at(g, A.mug(), 0, 0.87, 0, 0, 0.7).rotation.z = 1.3; at(g, A.pan(), 0.1, 0.87, 0.2, 0, 0.45); }
    else for (let i = 0; i < 4; i++) box(g, 0.55, 0.08, 0.1, A.S.wood('#9a6638'), [Math.cos(i * 2) * 0.25, 0.1 + i * 0.04, Math.sin(i * 2) * 0.25], [0, i * 1.3, 0.2]);
    return A.bake(g);
  }

  update(state) {
    const want = new Map();
    for (const s of state.spills) want.set('s' + s.id, { kind: s.magic ? 'magic' : 'spill', x: s.x, z: s.z, y: 0.07 });
    for (const s of state.seats) {
      const toTable = s.face > 0 ? 0.6 : -0.6;
      if (s.dirty) want.set('d' + s.id, { kind: 'dirty', x: s.x + toTable, z: s.z, y: 0 });
      if (s.broken) want.set('b' + s.id, { kind: 'broken', x: s.x, z: s.z + 0.55, y: 0 });
    }
    for (const c of state.counter) if (c.item) want.set('c' + c.id + c.item.id, { kind: 'item:' + c.item.id, x: c.x, z: c.z, y: 1.14 });
    for (const [key, w] of want) {
      if (this.items.has(key)) continue;
      const o = this.make(w.kind);
      o.position.set(w.x, w.y + heightAt(w.x, w.z), w.z);
      this.root.add(o); this.items.set(key, o);
    }
    for (const [key, o] of this.items) if (!want.has(key)) { this.root.remove(o); A.free(o, this.splat); this.items.delete(key); }
  }

  clear() { A.free(this.root, this.splat); this.root.clear(); this.items.clear(); }
}
