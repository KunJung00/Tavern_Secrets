import { INGREDIENTS } from '../core/config.js';
import { notify } from '../core/GameState.js';
import { spawnCustomer, loseCustomer } from './CustomerSystem.js';
import { followPath, findPath } from './PathSystem.js';
import { award } from './ScoringSystem.js';

const pick = (state, list) => list.splice(Math.floor(state.rng() * list.length), 1)[0];
const customer = (state, id) => state.customers.find(c => c.id === id);
const seated = state => state.customers.filter(c => c.mode === 'ordering' || c.mode === 'waiting');
const ROAM = [[-2, 2.6], [2, 6], [6, 0.8], [10, 6], [-5, 6.5], [5.5, 5.5], [1.8, 2.4]];

// Each event: start() returns false if it cannot happen now; update() returns true when over.
export const EVENTS = {
  fight: {
    title: 'Bar Fight!', hint: 'Break up both brawlers before chairs break.', seconds: 22,
    start(state, ev) {
      const pool = seated(state);
      if (pool.length < 2) return false;
      const two = [pick(state, pool), pick(state, pool)];
      two.forEach(c => { c.brawling = true; });
      ev.brawlers = two.map(c => c.id);
      return true;
    },
    update: (state, ev) => !ev.brawlers.some(id => customer(state, id)?.brawling),
    expire(state, ev) {
      for (const c of ev.brawlers.map(id => customer(state, id)).filter(c => c?.brawling)) {
        c.brawling = false;
        const seat = state.seats[c.seatId];
        seat.broken = true;
        state.stats.damage += 12;
        state.spills.push({ id: state.nextId++, x: seat.x, z: seat.z + 0.9 });
        loseCustomer(state, c, 'The brawl wrecked a chair!');
      }
    },
  },
  magic: {
    title: 'Magic Accident!', hint: 'Enchanted goo slows you down. Mop it up.', seconds: 30,
    start(state) {
      for (let i = 0; i < 5; i++) {
        const [x, z] = ROAM[Math.floor(state.rng() * ROAM.length)];
        state.spills.push({ id: state.nextId++, x: x + state.rng() - 0.5, z: z + state.rng() - 0.5, magic: true });
      }
      return true;
    },
    update: state => !state.spills.some(s => s.magic),
    expire(state) { state.spills = state.spills.filter(s => !s.magic); },
  },
  royal: {
    title: 'Royal Visit!', hint: 'The Duchess pays handsomely and waits for no one.', seconds: 60,
    start(state, ev) { ev.guest = spawnCustomer(state, { kind: 'royal' })?.id; return !!ev.guest; },
    update: (state, ev) => !['arriving', 'ordering', 'waiting'].includes(customer(state, ev.guest)?.mode),
  },
  shortage: {
    title: 'Food Shortage!', hint: 'Stores are nearly empty and no deliveries for a while.', seconds: 40,
    start(state) {
      const pool = Object.keys(INGREDIENTS).filter(i => !INGREDIENTS[i].rare);
      for (const id of [pick(state, pool), pick(state, pool)]) state.stock[id] = Math.min(state.stock[id], 1);
      return true;
    },
  },
  drunk: {
    title: 'Drunk Customer!', hint: 'He spills things and annoys guests. Show him out.', seconds: 40,
    start(state, ev) {
      const c = spawnCustomer(state, { kind: 'traveller' });
      if (!c) return false;
      state.seats[c.seatId].taken = false;           // he never sits down
      Object.assign(c, { drunk: true, mode: 'arriving', path: findPath(c, { x: 2, z: 6 }) });
      Object.assign(ev, { guest: c.id, x: c.x, z: c.z, spillIn: 6 });
      return true;
    },
    update(state, ev, dt) {
      const c = customer(state, ev.guest);
      if (!c?.drunk) return true;
      if (followPath(c, 1.4, dt)) {
        const [x, z] = ROAM[Math.floor(state.rng() * ROAM.length)];
        c.path = findPath(c, { x, z });
      }
      ev.x = c.x; ev.z = c.z;
      ev.spillIn -= dt;
      if (ev.spillIn <= 0) { ev.spillIn = 7; state.spills.push({ id: state.nextId++, x: c.x, z: c.z }); }
      return false;
    },
    expire(state, ev) { const c = customer(state, ev.guest); if (c) sendAway(c); },
  },
  outage: {
    title: 'Power Outage!', hint: 'Brewing has stopped. Relight the lamps at the hearth.', seconds: 35,
    start: () => true,
  },
};

function sendAway(c) {
  c.drunk = false;
  c.mode = 'leaving';
  c.path = findPath(c, { x: 11, z: 9.5 });
}

export function calm(state, player, c) {
  if (c.brawling) c.brawling = false;
  else if (c.drunk) sendAway(c);
  else return false;
  award(player, 'calm');
  return true;
}

export function relight(state, player) {
  if (state.event?.type !== 'outage') return false;
  state.event = null;
  award(player, 'calm');
  notify(state, `${player.name} relit the lamps.`, 'good');
  return true;
}

export function startEvent(state, type) {
  const def = EVENTS[type], ev = { type, left: def.seconds };
  if (!def.start(state, ev)) return false;
  state.event = ev;
  notify(state, `${def.title} ${def.hint}`, 'event');
  return true;
}

export function updateEvents(state, dt) {
  const ev = state.event;
  if (ev) {
    const def = EVENTS[ev.type];
    ev.left -= dt;
    if (def.update?.(state, ev, dt)) state.event = null;
    else if (ev.left <= 0) { def.expire?.(state, ev); state.event = null; }
  } else if (state.phase === 'open') {
    state.eventTimer -= dt;
    if (state.eventTimer > 0) return;
    const types = Object.keys(EVENTS).filter(t => t !== state.lastEvent);
    const type = types[Math.floor(state.rng() * types.length)];
    const [a, b] = state.config.eventEvery;
    if (startEvent(state, type)) { state.lastEvent = type; state.eventTimer = a + state.rng() * (b - a); }
    else state.eventTimer = 5;
  }
}
