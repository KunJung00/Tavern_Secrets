import { MENU, CUSTOMER_TYPES, REGULARS, RECIPES } from '../core/config.js';
import { ENTRANCE } from '../core/layout.js';
import { notify, emit } from '../core/GameState.js';
import { findPath, followPath } from './PathSystem.js';

export const KINDS = ['dwarf', 'elf', 'goblin', 'wizard', 'traveller'];
const pick = (state, list) => list[Math.floor(state.rng() * list.length)];
export const freeSeats = state => state.seats.filter(s => !s.taken && !s.dirty && !s.broken);
export const customerName = c => c.regular ? REGULARS[c.regular].name : c.kind === 'royal' ? 'The Duchess' : `${/^[aeiou]/.test(c.kind) ? 'An' : 'A'} ${c.kind}`;

// Regulars drop by often, one visit at a time.
function nextRegular(state) {
  const id = { 2: 'marlo', 4: 'vex' }[state.spawned % 4 + 1];
  return id && !state.customers.some(c => c.regular === id) ? id : null;
}

export function spawnCustomer(state, extra = {}) {
  const free = freeSeats(state);
  if (!free.length) return null;
  const seat = pick(state, free);
  seat.taken = true;
  const regular = extra.kind ? null : nextRegular(state);
  const kind = extra.kind ?? (regular ? REGULARS[regular].kind : pick(state, KINDS));
  const likes = CUSTOMER_TYPES[kind].likes;
  const c = {
    id: state.nextId++, kind, regular, seatId: seat.id,
    x: ENTRANCE.x, z: ENTRANCE.z, facing: Math.PI / 2,
    mode: 'arriving', order: likes && state.rng() < 0.45 ? likes : pick(state, MENU),
    patience: 1, timer: 0, path: findPath(ENTRANCE, seat),
  };
  state.spawned++;
  state.customers.push(c);
  return c;
}

export function leave(state, c) {
  state.seats[c.seatId].taken = false;
  c.mode = 'leaving';
  c.path = findPath(c, ENTRANCE);
}

export function loseCustomer(state, c, text) {
  state.stats.lost++;
  if (c.kind === 'royal') state.stats.penalty += 10;
  notify(state, text ?? `${customerName(c)} lost patience and stormed out.`, 'bad');
  c.angry = true;
  emit(state, 'angry', { customer: c.id, regular: c.regular, saboteurs: c.saboteurs ?? [] });
  leave(state, c);
}

export const patienceLimit = (state, c) =>
  (c.mode === 'ordering' ? state.config.patienceToOrder : state.config.patienceToServe) * CUSTOMER_TYPES[c.kind].patience;

function finishDrink(state, c) {
  const seat = state.seats[c.seatId];
  seat.dirty = true;
  if (CUSTOMER_TYPES[c.kind].messy && state.rng() < 0.5)
    state.spills.push({ id: state.nextId++, x: seat.x, z: seat.z + 0.9 });
  leave(state, c);
}

export function updateCustomers(state, dt) {
  const cfg = state.config;
  if (state.phase === 'open') {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnCustomer(state);
      const [a, b] = cfg.spawnEvery;
      state.spawnTimer = a + state.rng() * (b - a);
    }
  }
  const drunk = state.event?.type === 'drunk' ? state.event : null;
  for (const c of state.customers) {
    if (c.annoyed > 0) c.annoyed -= dt;
    if (c.brawling || c.drunk) continue;       // run by EventSystem
    if (c.mode === 'arriving') {
      if (followPath(c, cfg.customerSpeed, dt)) { c.mode = 'ordering'; c.facing = state.seats[c.seatId].face; c.patience = 1; }
    } else if (c.mode === 'ordering' || c.mode === 'waiting') {
      let rate = 1;
      if (state.event?.type === 'outage') rate = 1.5;
      if (drunk && Math.hypot(drunk.x - c.x, drunk.z - c.z) < 3) rate = 2;
      c.patience -= dt * rate / patienceLimit(state, c);
      if (c.patience <= 0) loseCustomer(state, c);
    } else if (c.mode === 'drinking') {
      c.timer -= dt;
      if (c.timer <= 0) finishDrink(state, c);
    } else if (followPath(c, cfg.customerSpeed, dt)) c.gone = true;
  }
  state.customers = state.customers.filter(c => !c.gone);
}

export const orderName = c => RECIPES[c.order].name;
