import { test } from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { serve } from '../server/index.js';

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

test('four players: lobby, ready, private state, drop, rejoin, full room', async t => {
  const server = await serve({ port: 0, stateOptions: { prepSeconds: 0 } });
  t.after(() => server.close());
  const all = [await connect(server.port)];
  all[0].send({ t: 'create', name: '<img src=x>Ann' });
  const { code, token } = await all[0].until(() => all[0].last('joined'));
  for (const name of ['Bo', 'Cy', 'ดาว']) { const c = await connect(server.port); c.send({ t: 'join', code, name }); all.push(c); await c.until(() => c.last('joined')); }
  const fifth = await connect(server.port);
  fifth.send({ t: 'join', code, name: 'Eve' });
  assert.match((await fifth.until(() => fifth.last('error'))).text, /full/);

  const [host, ...guests] = all;
  host.send({ t: 'start' });
  await host.until(() => host.last('error'));                 // nobody ready yet
  guests[0].send({ t: 'start' });                             // only the host may start
  guests.forEach(g => g.send({ t: 'ready', ready: true }));
  await host.until(() => host.last('lobby').players.filter(p => p.ready).length === 3);
  assert.deepEqual(host.last('lobby').players.map(p => p.name), ['img srcxAnn', 'Bo', 'Cy', 'ดาว']);
  host.send({ t: 'start' });
  for (const [i, c] of all.entries()) {
    const m = await c.until(() => c.last('state'));
    assert.equal(m.you, 'p' + (i + 1));
    assert.deepEqual(Object.keys(m.state.secrets), [m.you]);
  }

  for (const junk of ['nonsense', '{"t":5}', 'null', '{"t":"act","key":"__proto__"}', '{"t":"input","x":"a","y":1e99}']) guests[1].send(junk);
  const x = () => host.last('state').state.players.find(p => p.id === 'p1').x, x0 = x();
  host.send({ t: 'input', x: 1, y: 0 });
  await guests[0].until(() => guests[0].last('state').state.players[0].x > x0 + 0.5);   // others see the movement
  await new Promise(r => setTimeout(r, 1200));
  const stopped = x(); await new Promise(r => setTimeout(r, 300));
  assert.equal(x(), stopped, 'a silent client stops walking');

  guests[2].socket.terminate();
  await host.until(() => host.last('state').state.players[3].isBot);
  const back = await connect(server.port);
  const secret = guests[2].last('joined');
  back.send({ t: 'rejoin', code, token: 'wrong' });
  await back.until(() => back.last('error'));
  back.send({ t: 'rejoin', code, token: secret.token });
  const again = await back.until(() => back.last('state'));
  assert.equal(again.you, 'p4');
  await host.until(() => !host.last('state').state.players[3].isBot);
  assert.notEqual(token, secret.token);
});

test('a round ends for everyone at the same time and returns to the lobby', async t => {
  const server = await serve({ port: 0, stateOptions: { prepSeconds: 0, closingSeconds: 0.2 } });
  t.after(() => server.close());
  const a = await connect(server.port), b = await connect(server.port);
  a.send({ t: 'create', name: 'A' });
  const { code } = await a.until(() => a.last('joined'));
  b.send({ t: 'join', code, name: 'B' }); b.send({ t: 'ready', ready: true });
  await a.until(() => a.last('lobby')?.players[1]?.ready);
  a.send({ t: 'start' });
  await a.until(() => a.last('state'));
  const room = server.rooms.get(code);
  await a.until(() => room.state.phase === 'open');   // phaseTime set during prep is overwritten when the round opens
  room.state.phaseTime = 0.1;
  for (const c of [a, b]) {
    await c.until(() => c.last('state')?.state.phase === 'over');
    assert.equal(Object.keys(c.last('state').state.secrets).length, 2);
    await c.until(() => c.last('lobby')?.finished);
  }
});

test('someone who returns after the round has ended lands in the lobby', async t => {
  const server = await serve({ port: 0, stateOptions: { prepSeconds: 0, closingSeconds: 0.2 } });
  t.after(() => server.close());
  const a = await connect(server.port), b = await connect(server.port);
  a.send({ t: 'create', name: 'A' });
  const { code } = await a.until(() => a.last('joined'));
  b.send({ t: 'join', code, name: 'B' }); b.send({ t: 'ready', ready: true });
  await a.until(() => a.last('lobby')?.players[1]?.ready);
  a.send({ t: 'start' });
  const { token } = await b.until(() => b.last('state') && b.last('joined'));
  b.socket.terminate();
  await a.until(() => a.last('state').state.players[1].isBot);
  server.rooms.get(code).state.phaseTime = 0.1;
  await a.until(() => a.last('lobby')?.finished);
  const back = await connect(server.port);
  back.send({ t: 'rejoin', code, token });
  await back.until(() => back.last('lobby')?.finished);
});
