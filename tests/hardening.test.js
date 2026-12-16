// Regressions from the Phase 1 audit: hostile input, room exhaustion, secret leaks, score farming, lobby drops.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { serve } from '../server/index.js';
import { Room, LOBBY_GRACE } from '../server/room.js';
import { createState, viewFor } from '../src/core/GameState.js';
import { assignObjectives } from '../src/systems/ObjectiveSystem.js';
import { perform } from '../src/systems/InteractionSystem.js';
import { serve as serveDrink } from '../src/systems/OrderSystem.js';
import { CONTAINERS, COUNTER, SUPPLY } from '../src/core/layout.js';

const connect = port => new Promise(done => {
  const socket = new WebSocket(`ws://localhost:${port}`), inbox = [];
  socket.on('message', raw => inbox.push(JSON.parse(raw)));
  socket.on('open', () => done({
    socket, inbox,
    send: m => socket.send(typeof m === 'string' ? m : JSON.stringify(m)),
    last: t => inbox.filter(m => m.t === t).at(-1),
    async until(check) { for (let i = 0; i < 200; i++) { const v = check(); if (v) return v; await new Promise(r => setTimeout(r, 25)); } throw new Error('timeout'); },
  }));
});
const fresh = () => { const s = createState({ humans: 2, seed: 7 }); assignObjectives(s); Object.assign(s.players[1], { x: 12, z: 9 }); return s; };
const use = (s, id, key, x, z) => {
  Object.assign(s.players.find(p => p.id === id), { x, z });
  assert.ok(perform(s, id, key), `${id} should be able to do ${key}`);
};

// B1
const hostile = { toString: 1, valueOf: 1 };
test('values that cannot be converted to text or numbers do not throw', () => {
  const room = new Room('TESTS');
  const { member } = room.join(hostile, () => {});
  assert.equal(member.name, 'Player');
  room.handle(member, { t: 'start' });
  room.handle(member, { t: 'input', x: hostile, y: hostile });
  assert.deepEqual(member.input, { x: 0, y: 0 });
});

test('the server survives malformed create, join and input messages', async t => {
  const server = await serve({ port: 0 });
  t.after(() => server.close());
  const a = await connect(server.port);
  a.send({ t: 'join', code: hostile });
  await a.until(() => a.last('error'));
  a.send({ t: 'create', name: hostile });
  await a.until(() => a.last('joined'));
  a.send({ t: 'start' });
  await a.until(() => a.last('state'));
  a.send({ t: 'input', x: hostile, y: hostile });
  const b = await connect(server.port);
  b.send({ t: 'create', name: 'still here' });
  await b.until(() => b.last('joined'));
});

// B2
test('leaving the last seat frees the room at once', async t => {
  const server = await serve({ port: 0 });
  t.after(() => server.close());
  const a = await connect(server.port);
  for (let i = 0; i < 20; i++) { a.send({ t: 'create' }); a.send({ t: 'leave' }); }
  a.send({ t: 'create', name: 'last' });
  await a.until(() => a.inbox.filter(m => m.t === 'joined').length === 21);
  assert.equal(server.rooms.size, 1);
});

test('when every slot is taken, a room with nobody connected makes way for a new one', async t => {
  const server = await serve({ port: 0 });
  t.after(() => server.close());
  for (let i = 0; i < 100; i++) {
    const room = new Room('X' + i);
    room.join('ghost', () => {}).member.send = null;
    room.idle = i;
    server.rooms.set(room.code, room);
  }
  const a = await connect(server.port);
  a.send({ t: 'create', name: 'real' });
  await a.until(() => a.last('joined'));
  assert.equal(server.rooms.size, 100);
  assert.ok(!server.rooms.has('X99'), 'the longest abandoned room goes first');
});

test('rooms with someone connected are never evicted', async t => {
  const server = await serve({ port: 0 });
  t.after(() => server.close());
  for (let i = 0; i < 100; i++) {
    const room = new Room('X' + i);
    room.join('busy', () => {});
    server.rooms.set(room.code, room);
  }
  const a = await connect(server.port);
  a.send({ t: 'create', name: 'late' });
  assert.match((await a.until(() => a.last('error'))).text, /full/);
  assert.equal(server.rooms.size, 100);
});

// B3
const star = CONTAINERS.find(c => c.ingredient === 'star'), slot = COUNTER[0];
test('an item on the counter does not say who took it or whether they were seen', () => {
  const s = fresh();
  use(s, 'p1', 'box:star', star.x, star.z + 1);
  use(s, 'p1', 'counter:' + slot.id, slot.x, slot.z + 1.2);
  assert.deepEqual(viewFor(s, 'p2').counter[0].item, { type: 'ingredient', id: 'star' });
  assert.equal(s.counter[0].item.by, 'p1', 'the server still knows');
});

test('picking up someone else\'s flower does not reveal them', () => {
  const s = fresh();
  use(s, 'p1', 'box:star', star.x, star.z + 1);
  use(s, 'p1', 'counter:' + slot.id, slot.x, slot.z + 1.2);
  Object.assign(s.players[0], { x: 12, z: 9 });
  use(s, 'p2', 'counter:' + slot.id, slot.x, slot.z + 1.2);
  assert.deepEqual(viewFor(s, 'p2').players[1].carry, { type: 'ingredient', id: 'star', by: 'someone' });
});

test('you still know about a flower you took yourself', () => {
  const s = fresh();
  use(s, 'p1', 'box:star', star.x, star.z + 1);
  assert.deepEqual(viewFor(s, 'p1').players[0].carry, { type: 'ingredient', id: 'star', unseen: true, by: 'p1' });
});

// B4
const restockBarley = s => {
  use(s, 'p1', 'supply', SUPPLY.x + 1.2, SUPPLY.z);
  const c = CONTAINERS.find(c => c.ingredient === 'barley');
  use(s, 'p1', 'box:barley', c.x + 1, c.z);
};
test('restocking shelves nobody has used earns no points', () => {
  const s = fresh();
  for (let i = 0; i < 50; i++) restockBarley(s);
  assert.equal(s.players[0].score, 0);
});

test('restocking what served drinks used up earns points once', () => {
  const s = fresh(), p = s.players[0];
  const guest = { id: 99, kind: 'dwarf', seatId: 0, mode: 'waiting', order: 'ale', patience: 1 };
  s.customers.push(guest);
  p.carry = { type: 'drink', id: 'ale' };
  assert.ok(serveDrink(s, p, guest));
  p.score = 0;
  restockBarley(s);
  assert.equal(p.score, 2);
  restockBarley(s);
  assert.equal(p.score, 2);
});

// B5
test('a dropped connection in the lobby keeps the seat and its ready state', () => {
  const room = new Room('TESTS');
  room.join('host', () => {});
  let token;
  const { member } = room.join('guest', m => { if (m.t === 'joined') token = m.token; });
  room.handle(member, { t: 'ready', ready: true });
  room.drop(member);
  room.tick(LOBBY_GRACE - 1);
  const back = room.rejoin(token, () => {});
  assert.equal(back.error, undefined);
  assert.equal(back.member.ready, true);
  room.tick(LOBBY_GRACE * 2);
  assert.equal(room.members.length, 2, 'someone who came back is not removed later');
});

test('a lobby seat is given up if its owner does not come back', () => {
  const room = new Room('TESTS');
  room.join('host', () => {});
  const { member } = room.join('guest', () => {});
  room.drop(member);
  room.tick(LOBBY_GRACE + 1);
  assert.deepEqual(room.members.map(m => m.name), ['host']);
});
