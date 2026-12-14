import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../src/core/GameState.js';
import { actions, findInteraction, REACH } from '../src/systems/InteractionSystem.js';
import { assignObjectives, isComplete } from '../src/systems/ObjectiveSystem.js';
import { updateRound } from '../src/systems/RoundSystem.js';
import { blocked, clearOfWalls, PLAYER_RADIUS } from '../src/systems/MovementSystem.js';
import { spawnCustomer, customerName } from '../src/systems/CustomerSystem.js';
import { startEvent } from '../src/systems/EventSystem.js';
import { CONTAINERS, STATIONS, SUPPLY, BASIN, TRASH, STASH, HEARTH, SEATS } from '../src/core/layout.js';

const act = (s, key, i = 0) => {
  const p = s.players[i], t = actions(s, p).find(a => a.key === key);
  p.x = t.x; p.z = t.z; t.run();
};
const step = s => updateRound(s, { x: 0, y: 0 }, 0.05);

test('a wasted Starflower returns to the chest', () => {
  const s = createState();
  for (let i = 0; i < 4; i++) { act(s, 'box:star'); act(s, 'station:mix1'); act(s, 'station:mix1'); }   // add, empty
  for (let i = 0; i < 4; i++) { act(s, 'box:star'); act(s, 'trash'); }
  s.players[0].carry = { type: 'drink', id: 'cordial' }; s.stock.star = 2; act(s, 'trash');
  assert.equal(s.stock.star, 3);
  act(s, 'box:barley'); act(s, 'trash');
  assert.equal(s.stock.barley, s.config.startStock - 1);      // ordinary stock is still used up
});

test('walls stop interaction, and every target stays reachable', () => {
  const start = createState().players[0], seen = new Set(), queue = [[start.x, start.z]], spots = [];
  while (queue.length) {
    const [x, z] = queue.pop(), key = Math.round(x * 10) + ',' + Math.round(z * 10);
    if (seen.has(key) || blocked(x, z, PLAYER_RADIUS)) continue;
    seen.add(key); spots.push({ x, z });
    queue.push([x + 0.1, z], [x - 0.1, z], [x, z + 0.1], [x, z - 0.1]);
  }
  for (const t of [...CONTAINERS, ...STATIONS, ...SEATS, SUPPLY, BASIN, TRASH, STASH, HEARTH])
    assert.ok(spots.some(p => Math.hypot(p.x - t.x, p.z - t.z) <= REACH && clearOfWalls(p, t)), JSON.stringify(t));
  const star = CONTAINERS.find(c => c.ingredient === 'star');
  const behind = spots.find(p => Math.hypot(p.x - star.x, p.z - star.z) <= REACH && !clearOfWalls(p, star));
  assert.ok(behind);
  const s = createState(); Object.assign(s.players[0], behind);
  assert.notEqual(findInteraction(s, s.players[0])?.key, 'box:star');
});

test('a thief who was seen keeps the flower until putting it back', () => {
  const s = createState({ bots: 1, botThink: 1e9, prepSeconds: 0 });
  assignObjectives(s, ['thief', 'helpful']);
  const [me, other] = s.players;
  Object.assign(other, { x: -8, z: 6 });
  act(s, 'box:star'); step(s);
  assert.ok(!actions(s, me).find(a => a.key === 'stash').run);
  assert.equal(me.carry.id, 'star');
  act(s, 'box:star');                                          // put back
  other.x += 20;
  act(s, 'box:star'); act(s, 'stash'); step(s);
  assert.ok(isComplete(s, me));
});

test('a seen thief bot does not get stuck with the flower', () => {
  const s = createState({ bots: 1, prepSeconds: 0, eventEvery: [1e9, 1e9] });
  assignObjectives(s, ['helpful', 'thief']);
  const bot = s.players[1];
  bot.carry = { type: 'ingredient', id: 'star', unseen: false }; s.botMind[bot.id] = { key: null, path: [], wait: 0, plan: { stash: 'star' } }; s.stock.star--;
  for (let i = 0; i < 1200 && bot.carry?.id === 'star' && !bot.carry.unseen; i++) step(s);
  assert.ok(bot.carry?.id !== 'star' || bot.carry.unseen);
});

const idle = { x: 0, y: 0 };
const quiet = () => { const s = createState({ prepSeconds: 0, eventEvery: [1e9, 1e9], spawnEvery: [1e9, 1e9] }); s.spawnTimer = 1e9; return s; };
const run = (s, sec) => { for (let t = 0; t < sec; t += 0.05) updateRound(s, idle, 0.05); };

test('a Starflower grows back only after the chest is empty', () => {
  const s = quiet();
  run(s, 90); assert.equal(s.stock.star, 3);
  s.stock.star = 0; run(s, 59); assert.equal(s.stock.star, 0);
  run(s, 2); assert.equal(s.stock.star, 1);
});

test('pressing E repeatedly with the wrong drink offends only once', () => {
  const s = quiet(), me = s.players[0];
  const c = spawnCustomer(s, { kind: 'elf' }); run(s, 16);
  act(s, 'guest:' + c.id); c.order = 'ale';
  me.carry = { type: 'drink', id: 'mead' };
  act(s, 'guest:' + c.id);
  for (let i = 0; i < 5; i++) assert.ok(!actions(s, me).find(a => a.key === 'guest:' + c.id).run);
  assert.equal(c.mode, 'waiting');
  assert.equal(customerName(c), 'An elf');
});

test('no restocking during a shortage, and magic goo leaves with its event', () => {
  const s = quiet(), me = s.players[0];
  me.carry = { type: 'supplies', id: 'supplies' };
  startEvent(s, 'shortage');
  assert.ok(!actions(s, me).find(a => a.key === 'box:hops').run);
  s.event = null; startEvent(s, 'magic'); run(s, 31);
  assert.equal(s.spills.filter(x => x.magic).length, 0);
});
