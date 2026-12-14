// One full order in the unbundled (modular) version, using only the E key.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer(async (q, r) => {
  const path = q.url.split('?')[0] === '/' ? '/index.html' : q.url.split('?')[0];
  try { const body = await readFile('.' + path); r.setHeader('content-type', types[extname(path)]); r.end(body); }
  catch { r.statusCode = 404; r.end(); }
}).listen(8899);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto('http://localhost:8899/?minutes=3');
await page.waitForFunction('window.tavern');
await page.evaluate(() => tavern.renderer.setAnimationLoop(null));
await page.click('#play');
await page.evaluate(() => tavern.state.players.splice(1));   // solo, so bots do not take this order
const sim = s => page.evaluate(s => { for (let i = 0; i < s * 20; i++) tavern.step(0.05); tavern.render(); }, s);
await sim(35);
const press = async (x, z, facing) => {
  await page.evaluate(a => Object.assign(tavern.state.players[0], a), { x, z, facing });
  await sim(0.05);
  console.log(' E:', (await page.textContent('#prompt')).trim());
  await page.keyboard.press('KeyE'); await sim(0.05);
};
const c = await page.evaluate(() => { const c = tavern.state.customers.find(c => c.mode === 'ordering'); c.order = 'ale'; return { x: c.x, z: c.z }; });
await press(c.x, c.z + 1.0, Math.PI);
await press(-12.1, 2.3, -Math.PI / 2);  await press(-4.2, -4.6, Math.PI);
await press(-12.1, 4.2, -Math.PI / 2); await press(-4.2, -4.6, Math.PI);
await sim(7);
await press(-4.2, -4.6, Math.PI);
await page.screenshot({ path: '/tmp/carry.png' });
await press(c.x, c.z + 1.0, Math.PI);
console.log('served:', await page.evaluate(() => tavern.state.stats.served), 'revenue:', await page.evaluate(() => tavern.state.stats.revenue));
console.log('errors:', errors);
const stats = await page.evaluate(() => tavern.state.stats);
assert.equal(stats.served, 1);
assert.ok(stats.revenue > 0);
assert.deepEqual(errors, []);
await browser.close(); server.close();
