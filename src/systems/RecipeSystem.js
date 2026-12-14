import { RECIPES, INGREDIENTS } from '../core/config.js';
import { notify } from '../core/GameState.js';
import { returnRare } from './InventorySystem.js';

const recipesFor = type => Object.entries(RECIPES).filter(([, r]) => r.station === type);

// Can this ingredient still lead to a recipe, given what is already inside?
export const accepts = (station, ingredient) =>
  !station.brewing && !station.ready && !station.contents.includes(ingredient) &&
  recipesFor(station.type).some(([, r]) => [...station.contents, ingredient].every(i => r.needs.includes(i)));

export function addIngredient(state, station, player) {
  const item = player.carry;
  if (item?.type !== 'ingredient' || !accepts(station, item.id)) return false;
  station.contents.push(item.id);
  player.carry = null;
  const match = recipesFor(station.type).find(([, r]) => r.needs.every(i => station.contents.includes(i)));
  if (match) {
    station.brewing = match[0];
    station.timer = match[1].seconds;
    // The cauldron asks to be stirred once, partway through.
    station.stirAt = station.type === 'cauldron' && state.config.stirWindow ? match[1].seconds * 0.6 : 0;
    station.stir = 0;
    notify(state, `Preparing ${match[1].name}...`, 'info', player.id);
  } else notify(state, `Added ${INGREDIENTS[item.id].name}.`, 'info', player.id);
  return true;
}

export function collect(state, station, player) {
  if (!station.ready || player.carry) return false;
  player.carry = { type: 'drink', id: station.ready };
  station.ready = null;
  return true;
}

export function emptyStation(state, station) {
  if (station.brewing || station.ready || !station.contents.length) return false;
  returnRare(state, station.contents);
  station.contents = [];
  return true;
}

export function stir(state, station, player) {
  if (!(station.stir > 0) || !station.brewing) return false;
  station.stir = 0;
  station.timer = Math.max(0.1, station.timer - state.config.stirBonus);
  notify(state, 'A fine stir! It will be ready sooner.', 'good', player.id);
  return true;
}

export function updateStations(state, dt) {
  if (state.event?.type === 'outage') return;       // too dark to brew
  for (const s of state.stations) {
    if (!s.brewing) continue;
    s.timer -= dt;
    if (s.stir > 0) s.stir -= dt;
    if (s.stirAt && s.timer <= s.stirAt) { s.stirAt = 0; s.stir = state.config.stirWindow; }
    if (s.timer <= 0) {
      s.ready = s.brewing; s.brewing = null; s.contents = [];
      notify(state, `${RECIPES[s.ready].name} is ready!`, 'good');
    }
  }
}
