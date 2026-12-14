import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../src/core/GameState.js';
import { RECIPES } from '../src/core/config.js';
import { CONTAINERS, SEATS, STATIONS, TRASH, ENTRANCE, heightAt } from '../src/core/layout.js';
import { updateRound } from '../src/systems/RoundSystem.js';
import { spawnCustomer } from '../src/systems/CustomerSystem.js';
import { findInteraction, REACH } from '../src/systems/InteractionSystem.js';
import { blocked, PLAYER_RADIUS } from '../src/systems/MovementSystem.js';
import { findPath } from '../src/systems/PathSystem.js';

const idle = { x: 0, y: 0 };
const run = (state, seconds) => { for (let t = 0; t < seconds; t += 0.05) updateRound(state, idle, 0.05); };
const seeded = (n = 1) => () => (n = (n * 16807) % 2147483647) / 2147483647;

// Walkable spots connected to the player's start.
function reachable() {
  const start = createState().players[0], seen = new Set(), queue = [[start.x, start.z]], out = [];
  while (queue.length) {
    const [x, z] = queue.pop(), k = `${Math.round(x * 5)},${Math.round(z * 5)}`;
    if (seen.has(k) || blocked(x, z, PLAYER_RADIUS)) continue;
    seen.add(k); out.push([x, z]);
    queue.push([x + 0.2, z], [x - 0.2, z], [x, z + 0.2], [x, z - 0.2]);
  }
  return out;
}

test('player can walk within reach of every container, station, bin and seat', () => {
  const spots = reachable();
  for (const t of [...CONTAINERS, ...STATIONS, TRASH, ...SEATS])
    assert.ok(spots.some(([x, z]) => Math.hypot(x - t.x, z - t.z) <= REACH - 0.2), `unreachable ${JSON.stringify(t)}`);
});

test('customers find a path to every seat', () => {
  for (const s of SEATS) {
    const path = findPath(ENTRANCE, s), last = path.at(-2);
    assert.ok(Math.hypot(last.x - s.x, last.z - s.z) < 1, `seat ${s.id}`);
  }
});

// Stand next to the target and press E, exactly as the game does.
function use(state, target, expected) {
  const p = state.players[0];
  const spot = reachable().filter(([x, z]) => Math.hypot(x - target.x, z - target.z) < REACH)
    .sort((a, b) => Math.hypot(a[0] - target.x, a[1] - target.z) - Math.hypot(b[0] - target.x, b[1] - target.z))[0];
  [p.x, p.z] = spot;
  p.facing = Math.atan2(target.x - p.x, target.z - p.z);
  const a = findInteraction(state, p);
  assert.match(a?.label ?? '', expected);
  a.run();
}

for (const [id, recipe] of Object.entries(RECIPES)) {
  test(`full loop: order, prepare and serve ${recipe.name}`, () => {
    const state = createState({ prepSeconds: 0, eventEvery: [1e9, 1e9], rng: seeded() });
    run(state, 0.1);
    state.spawnTimer = 1e9;
    const c = state.customers[0] ?? spawnCustomer(state);
    c.order = id;
    run(state, 12);
    assert.equal(c.mode, 'ordering');
    use(state, c, /Take order/);
    const station = state.stations.find(s => s.type === recipe.station);
    for (const need of recipe.needs) {
      use(state, CONTAINERS.find(x => x.ingredient === need), /^Take /);
      use(state, station, /^Add /);
    }
    run(state, recipe.seconds + 0.2);
    use(state, station, /^Collect /);
    use(state, c, /^Serve /);
    assert.equal(state.stats.served, 1);
    assert.ok(state.stats.revenue >= recipe.price);
    run(state, 25);
    assert.equal(state.customers.length, 0);
    assert.ok(state.seats.every(s => !s.taken));
  });
}

test('wrong drink is refused and ignored customers leave', () => {
  const state = createState({ prepSeconds: 0, eventEvery: [1e9, 1e9], rng: seeded(3) });
  run(state, 0.1); state.spawnTimer = 1e9;
  const c = state.customers[0] ?? spawnCustomer(state);
  run(state, 12);
  use(state, c, /Take order/);
  state.players[0].carry = { type: 'drink', id: Object.keys(RECIPES).find(k => k !== c.order) };
  use(state, c, /^Serve /);
  assert.equal(state.stats.served, 0);
  assert.ok(state.players[0].carry);
  run(state, 100);
  assert.equal(state.stats.lost, 1);
});

test('an unattended round runs prep, open, closing and ends', () => {
  const state = createState({ roundMinutes: 3, rng: seeded(9) });
  const phases = [state.phase];
  for (let t = 0; t < 400 && state.phase !== 'over'; t += 0.05) {
    updateRound(state, idle, 0.05);
    if (phases.at(-1) !== state.phase) phases.push(state.phase);
    assert.ok(state.customers.length <= SEATS.length * 2);
  }
  assert.deepEqual(phases, ['prep', 'open', 'closing', 'over']);
  assert.ok(state.stats.lost > 0);
});

test('the private room is reachable, and only by the stairs', () => {
  assert.ok(reachable().some(([x, z]) => x > 11 && z < -6));
  assert.ok(blocked(10, -5, PLAYER_RADIUS), 'upper floor edge must be closed');
  assert.equal(heightAt(10, -7), 2.4);
  assert.ok(heightAt(5.2, -3) > 0 && heightAt(5.2, -3) < 2.4);
});
