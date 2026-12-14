import { INGREDIENTS } from '../core/config.js';
import { notify, emit } from '../core/GameState.js';
import { award } from './ScoringSystem.js';

export const WITNESS_RANGE = 4.5;
export const witness = (state, player) =>
  state.players.find(p => p !== player && Math.hypot(p.x - player.x, p.z - player.z) < WITNESS_RANGE);

export function takeIngredient(state, player, id) {
  if (player.carry || state.stock[id] <= 0) return false;
  state.stock[id]--;
  const seenBy = witness(state, player);
  player.carry = { type: 'ingredient', id, unseen: !seenBy };
  if (INGREDIENTS[id].rare && seenBy) notify(state, `${seenBy.name} saw you take the ${INGREDIENTS[id].name}.`, 'bad', player.id);
  emit(state, 'took', { player: player.id, ingredient: id, unseen: !seenBy });
  return true;
}

export function putBack(state, player) {
  if (player.carry?.type !== 'ingredient') return false;
  state.stock[player.carry.id]++;
  emit(state, 'returned', { player: player.id, ingredient: player.carry.id });
  player.carry = null;
  return true;
}

export const suppliesBlocked = state => state.event?.type === 'shortage';

export function takeSupplies(state, player) {
  if (player.carry || suppliesBlocked(state)) return false;
  player.carry = { type: 'supplies', id: 'supplies' };
  return true;
}

export function restock(state, player, id) {
  if (player.carry?.type !== 'supplies' || INGREDIENTS[id].rare) return false;
  state.stock[id] += state.config.restockAmount;
  state.stats.revenue = Math.max(0, state.stats.revenue - state.config.restockCost);
  player.carry = null;
  award(player, 'restock');
  notify(state, `Restocked ${INGREDIENTS[id].name} (-${state.config.restockCost} gold).`, 'good', player.id);
  return true;
}
