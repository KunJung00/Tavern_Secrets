// Two real browsers in one online room, against the built game served by the real server.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serve } from '../server/index.js';
const server = await serve({ port: 0, stateOptions: { prepSeconds: 0 } });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
const open = async () => {
  const page = await (await browser.newContext({ viewport: { width: 800, height: 600 } })).newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`http://localhost:${server.port}/`);
  await page.waitForFunction('window.tavern');
  return page;
};
const until = (page, expr) => page.waitForFunction(expr, null, { timeout: 90000, polling: 200 });

const a = await open(), b = await open();
await a.fill('#name', 'Ann'); await a.click('#create');
await until(a, "document.getElementById('lobby-code').textContent.length === 5");
await b.fill('#name', 'Bo'); await b.fill('#code', (await a.textContent('#lobby-code')).toLowerCase()); await b.click('#join');
await until(b, "document.querySelectorAll('#roster li').length === 2");
await b.click('#ready');
await until(a, "document.getElementById('roster').textContent.includes('Bo — ready')");
// Losing the connection in the lobby (here: a reload) keeps the seat and the ready state.
await b.reload();
await until(b, "document.getElementById('roster').textContent.includes('Bo (you) — ready') && !document.getElementById('lobby').hidden");
await until(a, "document.getElementById('roster').textContent.includes('Bo — ready') && !document.getElementById('roster').textContent.includes('disconnected')");
await a.click('#begin');
for (const p of [a, b]) await until(p, "tavern.state && !document.getElementById('hud').hidden");
assert.equal(await b.evaluate(() => tavern.me), 'p2');
assert.deepEqual(await b.evaluate(() => Object.keys(tavern.state.secrets)), ['p2']);

const x0 = await a.evaluate(() => tavern.state.players[0].x);
await a.keyboard.down('KeyD');
await until(b, `tavern.state.players[0].x > ${x0 + 1}`);
await a.keyboard.up('KeyD');

// Ann walks to the storage room on the server, then picks up with the real E key.
const room = [...server.rooms.values()][0];
Object.assign(room.state.players[0], { x: -12.1, z: 2.3 });
await until(a, "Math.abs(tavern.state.players[0].x + 12.1) < 0.2 && document.getElementById('prompt').textContent.includes('Barley')");
await a.keyboard.press('KeyE');
await until(a, "document.getElementById('carry').textContent.includes('Barley')");
await until(b, "tavern.state.players[0].carry?.id === 'barley'");

await b.keyboard.press('Escape');
assert.match(await b.textContent('#pause-title'), /keeps going/);
await b.click('#resume');

await b.reload(); await until(b, "window.tavern?.state && !document.getElementById('hud').hidden");
assert.equal(await b.evaluate(() => tavern.me), 'p2');

room.state.phaseTime = 0; room.state.phase = 'closing'; room.state.customers = []; room.state.event = null;
for (const p of [a, b]) await until(p, "!document.getElementById('results').hidden");
assert.equal(await a.locator('#players li').count(), 2);
await a.click('#again');
await until(a, "!document.getElementById('lobby').hidden");
assert.deepEqual(errors, []);
await browser.close(); await server.close();
