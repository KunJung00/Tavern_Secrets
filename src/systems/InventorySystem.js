import { INGREDIENTS, RECIPES } from '../core/config.js';
import { notify, emit } from '../core/GameState.js';
import { award } from './ScoringSystem.js';

export const WITNESS_RANGE = 4.5;
export const witness = (state, player) =>
  state.players.find(p => p !== player && Math.hypot(p.x - player.x, p.z - player.z) < WITNESS_RANGE);

export function takeIngredient(state, player, id) {
  if (player.carry || state.stock[id] <= 0) return false;
  state.stock[id]--;
  const seenBy = witness(state, player);
  player.carry = { type: 'ingredient', id, unseen: !seenBy, by: player.id };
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

// Waste never removes a rare ingredient from the round, raw or already brewed into a drink.
export function returnRare(state, ids) {
  for (const id of ids) if (INGREDIENTS[id]?.rare) state.stock[id]++;
}

export function discard(state, player) {
  const { type, id } = player.carry;
  returnRare(state, type === 'drink' ? RECIPES[id].needs : [id]);
  player.carry = null;
}

export function give(state, player, other) {
  if (!player.carry || other.carry) return false;
  other.carry = player.carry;
  player.carry = null;
  if (state.botMind[other.id]) state.botMind[other.id].plan = null;
  notify(state, `${player.name} handed you something.`, 'info', other.id);
  return true;
}

export function putOnCounter(player, slot) {
  if (!player.carry || slot.item) return false;
  slot.item = player.carry;
  player.carry = null;
  return true;
}

export function takeFromCounter(player, slot) {
  if (player.carry || !slot.item) return false;
  player.carry = slot.item;
  slot.item = null;
  return true;
}

export const suppliesBlocked = state => state.event?.type === 'shortage';

export function takeSupplies(state, player) {
  if (player.carry || suppliesBlocked(state)) return false;
  player.carry = { type: 'supplies', id: 'supplies' };
  return true;
}

export function restock(state, player, id) {
  if (player.carry?.type !== 'supplies' || INGREDIENTS[id].rare || suppliesBlocked(state)) return false;
  state.stock[id] += state.config.restockAmount;
  state.stats.revenue = Math.max(0, state.stats.revenue - state.config.restockCost);
  player.carry = null;
  // Only replacing what guests actually drank is work; anything else could be repeated for points forever.
  if (state.used[id] > 0) {
    state.used[id] = Math.max(0, state.used[id] - state.config.restockAmount);
    award(player, 'restock');
  }
  notify(state, `Restocked ${INGREDIENTS[id].name} (-${state.config.restockCost} gold).`, 'good', player.id);
  return true;
}
