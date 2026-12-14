import { INGREDIENTS, RECIPES, STATION_NAMES } from '../core/config.js';
import { CONTAINERS, TRASH, BASIN, SUPPLY, STASH, HEARTH } from '../core/layout.js';
import { emit, notify } from '../core/GameState.js';
import { takeOrder, serve } from './OrderSystem.js';
import { accepts, addIngredient, collect, emptyStation, stir } from './RecipeSystem.js';
import { takeIngredient, putBack, takeSupplies, restock, suppliesBlocked, discard, give, putOnCounter, takeFromCounter } from './InventorySystem.js';
import { clearSeat, wash, mop, repair } from './CleaningSystem.js';
import { calm, relight } from './EventSystem.js';
import { wantsToStash, seenTaking } from './ObjectiveSystem.js';
import { clearOfWalls } from './MovementSystem.js';
import { customerName } from './CustomerSystem.js';
import { noticeStash } from './SuspicionSystem.js';

export const REACH = 1.7;
export const inReach = (player, at, reach = REACH) => Math.hypot(at.x - player.x, at.z - player.z) <= reach && clearOfWalls(player, at);
export const itemName = item => item.type === 'drink' ? RECIPES[item.id].name
  : item.type === 'ingredient' ? INGREDIENTS[item.id].name
  : item.type === 'supplies' ? 'Supply crate' : 'Dirty mug';

// Every possible action for a player: {key, x, z, label, run?}. No `run` means a hint only.
// Humans and bots go through this same list, so neither can bypass the rules.
export function actions(state, player) {
  const list = [], carry = player.carry;
  // Every run re-checks range, so an action cannot be performed from across the room.
  const add = (key, at, label, run) => list.push({ key, x: at.x, z: at.z, label, run: run && (() => inReach(player, at) && run()) });

  for (const c of CONTAINERS) {
    const id = c.ingredient, name = INGREDIENTS[id].name, key = 'box:' + id;
    if (!carry) state.stock[id] > 0 ? add(key, c, `Take ${name} (${state.stock[id]} left)`, () => takeIngredient(state, player, id)) : add(key, c, `No ${name} left`);
    else if (carry.id === id) add(key, c, `Put back ${name}`, () => putBack(state, player));
    else if (carry.type === 'supplies' && suppliesBlocked(state)) add(key, c, 'No deliveries during the shortage');
    else if (carry.type === 'supplies' && !INGREDIENTS[id].rare) add(key, c, `Restock ${name}`, () => restock(state, player, id));
    else add(key, c, `Hands full (${itemName(carry)})`);
  }
  if (!carry) suppliesBlocked(state) ? add('supply', SUPPLY, 'No deliveries during the shortage') : add('supply', SUPPLY, 'Take supply crate', () => takeSupplies(state, player));

  for (const s of state.stations) {
    const name = STATION_NAMES[s.type], key = 'station:' + s.id;
    if (s.ready) carry ? add(key, s, `Hands full: ${RECIPES[s.ready].name} is waiting`) : add(key, s, `Collect ${RECIPES[s.ready].name}`, () => collect(state, s, player));
    else if (s.brewing) s.stir > 0 ? add(key, s, `Stir the ${name} now!`, () => stir(state, s, player)) : add(key, s, `${name} is busy`);
    else if (carry?.type === 'ingredient') accepts(s, carry.id)
      ? add(key, s, `Add ${itemName(carry)} to ${name}`, () => addIngredient(state, s, player))
      : add(key, s, `${name} cannot use ${itemName(carry)} now`);
    else if (s.contents.length) add(key, s, `Empty ${name}`, () => emptyStation(state, s));
    else add(key, s, `${name}: bring ingredients`);
  }

  for (const slot of state.counter) {
    if (carry && !slot.item && carry.type !== 'supplies') add('counter:' + slot.id, slot, `Put ${itemName(carry)} on the counter`, () => putOnCounter(player, slot));
    else if (!carry && slot.item) add('counter:' + slot.id, slot, `Take ${itemName(slot.item)} from the counter`, () => takeFromCounter(player, slot));
  }
  if (carry) for (const other of state.players)
    if (other !== player && !other.carry) add('give:' + other.id, other, `Give ${itemName(carry)} to ${other.name}`, () => give(state, player, other));

  if (carry && carry.type !== 'dirty') add('trash', TRASH, `Throw away ${itemName(carry)}`, () => discard(state, player));
  if (carry?.type === 'dirty') add('basin', BASIN, 'Wash mug', () => wash(state, player));
  if (carry?.type === 'ingredient' && wantsToStash(state, player, carry.id)) {
    if (seenTaking(state, player, carry)) add('stash', STASH, carry.by && carry.by !== player.id
      ? 'Only a flower you took yourself counts' : 'You were seen. Put it back and try again');
    else add('stash', STASH, `Secretly hide ${itemName(carry)}`, () => {
      emit(state, 'stashed', { player: player.id, ingredient: carry.id, clean: !!carry.unseen && carry.by === player.id });
      player.carry = null;
      noticeStash(state, player, carry.id);
      notify(state, 'Hidden in the chest.', 'good', player.id);
    });
  }
  if (state.event?.type === 'outage') add('hearth', HEARTH, 'Relight the lamps', () => relight(state, player));

  for (const seat of state.seats) {
    if (seat.broken) add('seat:' + seat.id, seat, 'Repair chair', () => repair(state, player, seat));
    else if (seat.dirty && !carry) add('seat:' + seat.id, seat, 'Pick up dirty mug', () => clearSeat(state, player, seat));
  }
  for (const s of state.spills) add('spill:' + s.id, s, 'Mop up spill', () => mop(state, player, s));

  for (const c of state.customers) {
    const key = 'guest:' + c.id;
    if (c.brawling) add(key, c, 'Break up the fight', () => calm(state, player, c));
    else if (c.drunk) add(key, c, 'Show the drunk out', () => calm(state, player, c));
    else if (c.mode === 'ordering') add(key, c, `Take order (${customerName(c)})`, () => takeOrder(state, player, c));
    else if (c.mode === 'waiting' && c.annoyed > 0 && carry?.type === 'drink') add(key, c, `${customerName(c)} is still annoyed`);
    else if (c.mode === 'waiting') carry?.type === 'drink'
      ? add(key, c, `Serve ${itemName(carry)} to ${customerName(c)}`, () => serve(state, player, c))
      : add(key, c, `${customerName(c)} is waiting for ${RECIPES[c.order].name}`);
  }
  return list;
}

// Nearest thing in reach, preferring real actions and what the player is facing.
export function findInteraction(state, player) {
  let best = null, bestScore = Infinity;
  for (const a of actions(state, player)) {
    if (!inReach(player, a)) continue;
    const dx = a.x - player.x, dz = a.z - player.z, d = Math.hypot(dx, dz);
    const facing = d ? (Math.sin(player.facing) * dx + Math.cos(player.facing) * dz) / d : 1;
    const score = d - facing * 0.35 + (a.run ? 0 : 1) + (a.key.startsWith('give:') ? 0.6 : 0);   // fixtures and guests come first
    if (score < bestScore) { bestScore = score; best = a; }
  }
  return best;
}

// The single entry point for a command from a player, local or remote.
export function perform(state, playerId, key) {
  const player = state.players.find(p => p.id === playerId);
  const action = player && state.phase !== 'over' && actions(state, player).find(a => a.key === key && a.run && inReach(player, a));
  if (action) action.run();
  return !!action;
}
