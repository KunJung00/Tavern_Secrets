import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState, attachRng, viewFor } from '../src/core/GameState.js';
import { actions, perform } from '../src/systems/InteractionSystem.js';
import { assignObjectives } from '../src/systems/ObjectiveSystem.js';
import { updateRound } from '../src/systems/RoundSystem.js';
import { startEvent, EVENTS } from '../src/systems/EventSystem.js';
import { spawnCustomer } from '../src/systems/CustomerSystem.js';

const run = (s, sec, input = { x: 0, y: 0 }) => { for (let t = 0; t < sec; t += 0.05) updateRound(s, input, 0.05); };
const reload = s => attachRng(JSON.parse(JSON.stringify(s)));

test('state survives JSON in the middle of every event and keeps running', () => {
  for (const type of Object.keys(EVENTS)) {
    let s = createState({ seed: 11, bots: 3, prepSeconds: 0, roundMinutes: 1, closingSeconds: 20 });
    assignObjectives(s); run(s, 0.1); spawnCustomer(s); spawnCustomer(s); run(s, 16);
    s.event = null;
    assert.ok(startEvent(s, type), type);
    run(s, 2);
    const copy = reload(s);
    assert.deepEqual(copy, JSON.parse(JSON.stringify(s)));
    run(s, 30); run(copy, 30);
    assert.deepEqual(JSON.parse(JSON.stringify(copy)), JSON.parse(JSON.stringify(s)), type);
  }
});

test('a command from across the room is refused', () => {
  const s = createState();
  assert.equal(perform(s, 'p1', 'box:barley'), false);
  assert.equal(actions(s, s.players[0]).find(a => a.key === 'box:barley').run(), false);
  assert.equal(s.players[0].carry, null);
  Object.assign(s.players[0], { x: -12.1, z: 2.3 });
  assert.equal(perform(s, 'p1', 'box:barley'), true);
  assert.equal(perform(s, 'nobody', 'box:barley'), false);
});

test('each of four players only receives their own secrets', () => {
  const s = createState({ humans: 4, bots: 0, names: ['A', 'B', 'C', 'D'] });
  assignObjectives(s);
  s.messages.push({ text: 'private', to: 'p2' }, { text: 'all' });
  s.players[1].carry = { type: 'ingredient', id: 'star', unseen: true };
  for (const p of s.players) {
    const v = JSON.parse(JSON.stringify(viewFor(s, p.id)));
    assert.deepEqual(Object.keys(v.secrets), [p.id]);
    assert.ok(!('botMind' in v) && !('log' in v) && !('seed' in v));
    assert.equal(v.messages.length, p.id === 'p2' ? 2 : 1);
    assert.equal('unseen' in v.players[1].carry, p.id === 'p2');
  }
  s.phase = 'over';
  assert.equal(Object.keys(viewFor(s, 'p1').secrets).length, 4);
});

test('every human moves from their own input', () => {
  const s = createState({ humans: 2 });
  const before = s.players.map(p => p.x);
  run(s, 0.5, { p1: { x: 1, y: 0 }, p2: { x: -1, y: 0 } });
  assert.ok(s.players[0].x > before[0] && s.players[1].x < before[1]);
});
