import { BOUNDS } from '../core/layout.js';
import { blocked, PLAYER_RADIUS } from './MovementSystem.js';

const CELL = 0.2;
const W = Math.round((BOUNDS.x1 - BOUNDS.x0) / CELL), H = Math.round((BOUNDS.z1 - BOUNDS.z0) / CELL);
const toCell = (x, z) => [Math.min(W - 1, Math.max(0, Math.floor((x - BOUNDS.x0) / CELL))), Math.min(H - 1, Math.max(0, Math.floor((z - BOUNDS.z0) / CELL)))];
const centre = (i, j) => ({ x: BOUNDS.x0 + (i + 0.5) * CELL, z: BOUNDS.z0 + (j + 0.5) * CELL });
let grid;
const walkable = (i, j) => {
  grid ??= Array.from({ length: W * H }, (_, n) => { const p = centre(n % W, Math.floor(n / W)); return !blocked(p.x, p.z, PLAYER_RADIUS); });
  return i >= 0 && j >= 0 && i < W && j < H && grid[j * W + i];
};

// Breadth-first search; the destination (a chair) may itself be inside furniture.
export function findPath(from, to) {
  const [si, sj] = toCell(from.x, from.z), [ti, tj] = toCell(to.x, to.z);
  const prev = new Map([[sj * W + si, -1]]), queue = [[si, sj]];
  let best = [si, sj], bestD = Infinity;
  for (let q = 0; q < queue.length; q++) {
    const [i, j] = queue[q];
    const d = Math.hypot(i - ti, j - tj);
    if (d < bestD) { bestD = d; best = [i, j]; }
    if (!d) break;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj, k = b * W + a;
      if (!prev.has(k) && walkable(a, b)) { prev.set(k, j * W + i); queue.push([a, b]); }
    }
  }
  const path = [];
  for (let k = best[1] * W + best[0]; k !== -1; k = prev.get(k)) path.unshift(centre(k % W, Math.floor(k / W)));
  path.push({ x: to.x, z: to.z });
  return path;
}

export function followPath(mover, speed, dt) {
  let step = speed * dt;
  while (mover.path.length && step > 0) {
    const t = mover.path[0], dx = t.x - mover.x, dz = t.z - mover.z, d = Math.hypot(dx, dz);
    if (d > 1e-6) mover.facing = Math.atan2(dx, dz);
    if (d <= step) { mover.x = t.x; mover.z = t.z; step -= d; mover.path.shift(); }
    else { mover.x += dx / d * step; mover.z += dz / d * step; step = 0; }
  }
  return mover.path.length === 0;
}
