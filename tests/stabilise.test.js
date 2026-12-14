import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../src/core/GameState.js';
import { actions, findInteraction, REACH } from '../src/systems/InteractionSystem.js';
import { assignObjectives, isComplete } from '../src/systems/ObjectiveSystem.js';
import { updateRound } from '../src/systems/RoundSystem.js';
import { blocked, clearOfWalls, PLAYER_RADIUS } from '../src/systems/MovementSystem.js';
import { CONTAINERS, STATIONS, SUPPLY, BASIN, TRASH, STASH, HEARTH, SEATS } from '../src/core/layout.js';

const act = (s, key, i = 0) => actions(s, s.players[i]).find(a => a.key === key).run();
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
  Object.assign(other, { x: me.x, z: me.z });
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
  bot.carry = { type: 'ingredient', id: 'star', unseen: false }; bot.plan = { stash: 'star' }; s.stock.star--;
  for (let i = 0; i < 1200 && bot.carry?.id === 'star' && !bot.carry.unseen; i++) step(s);
  assert.ok(bot.carry?.id !== 'star' || bot.carry.unseen);
});
