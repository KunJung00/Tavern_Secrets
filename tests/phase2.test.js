import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../src/core/GameState.js';
import { updateRound } from '../src/systems/RoundSystem.js';
import { actions, REACH } from '../src/systems/InteractionSystem.js';
import { assignObjectives, isComplete, OBJECTIVES } from '../src/systems/ObjectiveSystem.js';
import { startEvent, EVENTS } from '../src/systems/EventSystem.js';
import { spawnCustomer } from '../src/systems/CustomerSystem.js';
import { cleanliness, damage, reputation } from '../src/systems/ScoringSystem.js';
import { blocked, PLAYER_RADIUS } from '../src/systems/MovementSystem.js';
import { BASIN, SUPPLY, STASH, HEARTH, CONTAINERS } from '../src/core/layout.js';

const idle = { x: 0, y: 0 };
const run = (s, sec) => { for (let t = 0; t < sec; t += 0.05) updateRound(s, idle, 0.05); };
const seeded = (n = 1) => () => (n = (n * 16807) % 2147483647) / 2147483647;
const quiet = (opts = {}) => { const s = createState({ prepSeconds: 0, rng: seeded(5), eventEvery: [1e9, 1e9], ...opts }); run(s, 0.1); s.spawnTimer = 1e9; return s; };
// Perform an action as the player standing at its target.
const act = (s, key, p = s.players[0]) => {
  const t = actions(s, p).find(a => a.key === key);
  assert.ok(t?.run, `no action ${key}: ${t?.label}`);
  p.x = t.x; p.z = t.z; t.run(); run(s, 0.05);
};
const seatedGuest = (s, extra) => { const c = spawnCustomer(s, extra); run(s, 16); return c; };

test('new interaction points can be reached', () => {
  const start = createState().players[0], seen = new Set(), q = [[start.x, start.z]], spots = [];
  while (q.length) { const [x, z] = q.pop(), k = `${Math.round(x * 5)},${Math.round(z * 5)}`;
    if (seen.has(k) || blocked(x, z, PLAYER_RADIUS)) continue;
    seen.add(k); spots.push([x, z]); q.push([x + .2, z], [x - .2, z], [x, z + .2], [x, z - .2]); }
  for (const t of [BASIN, SUPPLY, STASH, HEARTH, ...CONTAINERS])
    assert.ok(spots.some(([x, z]) => Math.hypot(x - t.x, z - t.z) <= REACH - 0.2), JSON.stringify(t));
});

test('stock runs out, restocking refills it, rare stock never refills', () => {
  const s = quiet(); s.stats.revenue = 20;
  for (let i = 0; i < 8; i++) { act(s, 'box:barley'); act(s, 'trash'); }
  assert.ok(!actions(s, s.players[0]).find(a => a.key === 'box:barley').run);
  act(s, 'supply'); act(s, 'box:barley');
  assert.equal(s.stock.barley, 6); assert.equal(s.stats.revenue, 16);
  act(s, 'supply');
  assert.ok(!actions(s, s.players[0]).find(a => a.key === 'box:star').run);
});

test('dirty tables block seats and lower cleanliness until washed', () => {
  const s = quiet(), c = seatedGuest(s, { kind: 'wizard' });
  act(s, 'guest:' + c.id); s.players[0].carry = { type: 'drink', id: c.order }; act(s, 'guest:' + c.id);
  run(s, 10);
  assert.ok(s.seats[c.seatId].dirty); assert.ok(cleanliness(s) < 100);
  act(s, 'seat:' + c.seatId); act(s, 'basin');
  assert.equal(cleanliness(s), 100);
});

test('every event starts, affects play, and ends', () => {
  for (const type of Object.keys(EVENTS)) {
    const s = quiet();
    seatedGuest(s, { kind: 'wizard' }); seatedGuest(s, { kind: 'wizard' });
    const before = JSON.stringify([s.customers.length, s.spills, s.stock, s.customers.map(c => c.brawling)]);
    assert.ok(startEvent(s, type), type);
    if (type !== 'outage') assert.notEqual(JSON.stringify([s.customers.length, s.spills, s.stock, s.customers.map(c => c.brawling)]), before, type);
    run(s, EVENTS[type].seconds + 1);
    assert.equal(s.event, null, type);
  }
});

test('an ignored fight breaks chairs; a calmed one does not', () => {
  const bad = quiet(); seatedGuest(bad, { kind: 'wizard' }); seatedGuest(bad, { kind: 'wizard' });
  startEvent(bad, 'fight'); run(bad, 25);
  assert.ok(damage(bad) > 0); assert.ok(bad.seats.some(x => x.broken));
  const good = quiet(); seatedGuest(good, { kind: 'wizard' }); seatedGuest(good, { kind: 'wizard' });
  startEvent(good, 'fight'); for (const id of [...good.event.brawlers]) act(good, 'guest:' + id);
  assert.equal(damage(good), 0);
});

test('outage stops brewing until the lamps are relit', () => {
  const s = quiet();
  act(s, 'box:barley'); act(s, 'station:keg1'); act(s, 'box:hops'); act(s, 'station:keg1');
  startEvent(s, 'outage'); run(s, 10);
  assert.equal(s.stations[0].ready, null);
  act(s, 'hearth'); run(s, 7);
  assert.equal(s.stations[0].ready, 'ale');
});

const withGoal = (id) => { const s = quiet({ roundMinutes: 10 }); assignObjectives(s, [id]); return s; };

test('mission: thief succeeds only when unseen', () => {
  for (const [watched, expected] of [[false, true], [true, false]]) {
    const s = createState({ prepSeconds: 0, rng: seeded(2), bots: 1, botThink: 1e9, eventEvery: [1e9, 1e9] });
    assignObjectives(s, ['thief', 'helpful']); run(s, 0.1);
    Object.assign(s.players[1], watched ? { x: -8, z: 6 } : { x: 10, z: 6 });
    act(s, 'box:star');
    if (watched) assert.ok(!actions(s, s.players[0]).find(a => a.key === 'stash').run);   // refused, flower kept
    else act(s, 'stash');
    assert.equal(isComplete(s, s.players[0]), expected);
  }
});

test('mission: collector, recipe, loyal, trouble, helpful', () => {
  let s = withGoal('collector');
  for (const i of s.secrets[s.players[0].id].data.want) { act(s, 'box:' + i); act(s, 'stash'); }
  assert.ok(isComplete(s, s.players[0]));

  s = withGoal('recipe'); let c = seatedGuest(s, { kind: 'wizard' }); act(s, 'guest:' + c.id);
  act(s, 'box:star'); act(s, 'station:mix1'); act(s, 'box:water'); act(s, 'station:mix1'); run(s, 7);
  act(s, 'station:mix1'); act(s, 'guest:' + c.id);
  assert.ok(isComplete(s, s.players[0]));

  s = withGoal('loyal');
  for (let n = 0; n < 3; n++) {
    s.spawned = 1; c = seatedGuest(s); assert.equal(c.regular, 'marlo');
    act(s, 'guest:' + c.id); s.players[0].carry = { type: 'drink', id: c.order }; act(s, 'guest:' + c.id);
    run(s, 25);
  }
  assert.ok(isComplete(s, s.players[0]));

  s = withGoal('trouble'); s.spawned = 3; c = seatedGuest(s); assert.equal(c.regular, 'vex');
  act(s, 'guest:' + c.id);
  for (let n = 0; n < 3 && c.mode === 'waiting'; n++) { s.players[0].carry = { type: 'drink', id: c.order === 'ale' ? 'mead' : 'ale' }; act(s, 'guest:' + c.id); run(s, 9); }   // she ignores offers while annoyed
  assert.ok(isComplete(s, s.players[0]));

  s = withGoal('helpful');
  s.players[0].served = s.secrets[s.players[0].id].data.need; s.stats.served = 5; s.stats.satisfactionSum = 450;
  assert.ok(isComplete(s, s.players[0]));
  s.stats.satisfactionSum = 100; assert.ok(!isComplete(s, s.players[0]));
});

test('bots get distinct missions and run a whole shift', () => {
  const totals = { served: 0, lost: 0 };
  for (const seed of [1, 2, 3, 4]) {
    const s = createState({ roundMinutes: 10, bots: 3, rng: seeded(seed * 77) });
    assignObjectives(s);
    assert.equal(new Set(s.players.map(p => s.secrets[p.id].id)).size, 4);
    for (let t = 0; t < 900 && s.phase !== 'over'; t += 0.05) {
      updateRound(s, idle, 0.05); s.messages.length = 0;
      for (const n of Object.values(s.stock)) assert.ok(n >= 0);
    }
    assert.equal(s.phase, 'over');
    totals.served += s.stats.served; totals.lost += s.stats.lost;
    const rep = reputation(s); assert.ok(rep >= 0 && rep <= 100);
    console.log(`seed ${seed}: served ${s.stats.served} lost ${s.stats.lost} rep ${rep} revenue ${s.stats.revenue} damage ${damage(s)} | ` +
      s.players.slice(1).map(p => `${s.secrets[p.id].id}:${isComplete(s, p) ? 'Y' : 'n'}(${p.score})`).join(' '));
  }
  assert.ok(totals.served > 40, JSON.stringify(totals));
});
