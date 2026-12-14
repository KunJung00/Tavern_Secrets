import { BOUNDS, OBSTACLES, AZIMUTH } from '../core/layout.js';

export const PLAYER_RADIUS = 0.35;

export const blocked = (x, z, r) =>
  x < BOUNDS.x0 + r || x > BOUNDS.x1 - r || z < BOUNDS.z0 + r || z > BOUNDS.z1 - r ||
  OBSTACLES.some(o => x > o.x0 - r && x < o.x1 + r && z > o.z0 - r && z < o.z1 + r);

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
