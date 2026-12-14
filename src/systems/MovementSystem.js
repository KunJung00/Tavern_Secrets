import { BOUNDS, OBSTACLES, PARTITIONS, AZIMUTH } from '../core/layout.js';

export const PLAYER_RADIUS = 0.35;

export const blocked = (x, z, r) =>
  x < BOUNDS.x0 + r || x > BOUNDS.x1 - r || z < BOUNDS.z0 + r || z > BOUNDS.z1 - r ||
  OBSTACLES.some(o => x > o.x0 - r && x < o.x1 + r && z > o.z0 - r && z < o.z1 + r);

// True when the straight line from a to b crosses no interior wall.
export const clearOfWalls = (a, b) => !PARTITIONS.some(o => {
  let enter = 0, leave = 1;
  for (const [from, to, lo, hi] of [[a.x, b.x, o.x0, o.x1], [a.z, b.z, o.z0, o.z1]]) {
    const d = to - from;
    if (!d) { if (from < lo || from > hi) return false; continue; }
    const t0 = (lo - from) / d, t1 = (hi - from) / d;
    enter = Math.max(enter, Math.min(t0, t1));
    leave = Math.min(leave, Math.max(t0, t1));
  }
  return enter <= leave;
});

// input is in screen space: x = right, y = up.
export function movePlayer(state, player, input, dt) {
  let dx = input.x * Math.cos(AZIMUTH) - input.y * Math.sin(AZIMUTH);
  let dz = -input.x * Math.sin(AZIMUTH) - input.y * Math.cos(AZIMUTH);
  const len = Math.hypot(dx, dz);
  player.moving = len > 0;
  if (!len) return;
  const slow = state.spills.some(s => s.magic && Math.hypot(s.x - player.x, s.z - player.z) < 0.9) ? 0.45 : 1;
  const step = state.config.playerSpeed * slow * dt;
  dx = dx / len * step; dz = dz / len * step;
  player.facing = Math.atan2(dx, dz);
  if (!blocked(player.x + dx, player.z, PLAYER_RADIUS)) player.x += dx;   // slide per axis
  if (!blocked(player.x, player.z + dz, PLAYER_RADIUS)) player.z += dz;
}
