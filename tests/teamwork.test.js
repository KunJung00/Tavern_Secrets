import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState, viewFor } from '../src/core/GameState.js';
import { actions, findInteraction, perform } from '../src/systems/InteractionSystem.js';
import { assignObjectives, isComplete } from '../src/systems/ObjectiveSystem.js';
import { updateRound } from '../src/systems/RoundSystem.js';
import { spawnCustomer } from '../src/systems/CustomerSystem.js';
import { COUNTER } from '../src/core/layout.js';

const step = (s, sec = 0.05) => { for (let t = 0; t < sec; t += 0.05) updateRound(s, { x: 0, y: 0 }, 0.05); };
const find = (s, p, key) => actions(s, p).find(a => a.key === key);
const act = (s, p, key) => { const a = find(s, p, key); p.x = a.x; p.z = a.z; assert.ok(perform(s, p.id, key), key); step(s); };

test('players hand items to each other, only when the other has free hands', () => {
  const s = createState({ humans: 2 }), [a, b] = s.players;
  a.carry = { type: 'drink', id: 'ale' };
  b.x = a.x + 1; b.z = a.z;
  assert.equal(findInteraction(s, a).key, 'give:p2');
  b.carry = { type: 'dirty', id: 'dirty' };
  assert.ok(!find(s, a, 'give:p2'));
  b.carry = null; b.x = a.x + 5;
  assert.equal(perform(s, 'p1', 'give:p2'), false);
  act(s, a, 'give:p2');
  assert.equal(a.carry, null); assert.equal(b.carry.id, 'ale');
});

test('the counter passes a drink from one side of the bar to the other', () => {
  const s = createState({ humans: 2 }), [a, b] = s.players, slot = COUNTER[1];
  a.carry = { type: 'drink', id: 'mead' };
  Object.assign(a, { x: slot.x, z: slot.z - 1 });             // behind the bar
  assert.ok(perform(s, 'p1', 'counter:bar1'));
  assert.equal(a.carry, null);
  assert.ok(!find(s, a, 'counter:bar1')?.run || !a.carry);
  Object.assign(b, { x: slot.x, z: slot.z + 1.2 });           // in the hall
  assert.ok(perform(s, 'p2', 'counter:bar1'));
  assert.equal(b.carry.id, 'mead');
});

test('a handed-over Starflower does not count for the thief and stays in hand', () => {
  const s = createState({ humans: 2, prepSeconds: 0 }), [thief, friend] = s.players;
  assignObjectives(s, ['thief', 'helpful']);
  Object.assign(thief, { x: 0, z: 5 });
  act(s, friend, 'box:star');
  friend.x = thief.x; friend.z = thief.z;
  act(s, friend, 'give:p1');
  assert.ok(!find(s, thief, 'stash').run);
  assert.equal('by' in viewFor(s, 'p2').players[0].carry, false);
  assert.ok(!isComplete(s, thief));
});

test('a helper bot takes a waiting drink from the counter and serves it', () => {
  const s = createState({ bots: 1, prepSeconds: 0, seed: 3, eventEvery: [1e9, 1e9] });
  s.spawnTimer = 1e9; assignObjectives(s, ['loyal', 'helpful']);
  const c = spawnCustomer(s, { kind: 'dwarf' }); step(s, 16);
  c.mode = 'waiting'; c.order = 'ale'; c.patience = 1; s.stations[0].contents = [];
  s.counter[0].item = { type: 'drink', id: 'ale' };
  step(s, 40);
  assert.equal(s.stats.served, 1);
});
