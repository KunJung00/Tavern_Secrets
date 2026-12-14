import { award } from './ScoringSystem.js';

export function clearSeat(state, player, seat) {
  if (player.carry || !seat.dirty) return false;
  seat.dirty = false;
  player.carry = { type: 'dirty', id: 'dirty' };
  return true;
}

export function wash(state, player) {
  if (player.carry?.type !== 'dirty') return false;
  player.carry = null;
  award(player, 'clean');
  return true;
}

export function mop(state, player, spill) {
  if (!state.spills.includes(spill)) return false;
  state.spills = state.spills.filter(s => s !== spill);
  award(player, 'clean');
  return true;
}

export function repair(state, player, seat) {
  if (!seat.broken) return false;
  seat.broken = false;
  state.stats.damage = Math.max(0, state.stats.damage - 5);
  award(player, 'repair');
  return true;
}
