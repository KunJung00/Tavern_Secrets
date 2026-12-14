// Plays the built HTML in Chromium: real key presses for movement and E.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => m.type() === 'error' && errors.push(m.text()));
await page.goto('file://' + process.cwd() + '/dist/tavern-secrets.html?minutes=1');
await page.waitForFunction('window.tavern');
await page.screenshot({ path: '/tmp/menu.png' });
await page.evaluate(() => tavern.renderer.setAnimationLoop(null));
await page.click('#play');
const sim = s => page.evaluate(s => { for (let i = 0; i < s * 20; i++) tavern.step(0.05); tavern.render(); }, s);

const before = await page.evaluate(() => tavern.state.players[0].x);
await page.keyboard.down('KeyD'); await sim(0.5); await page.keyboard.up('KeyD');
assert.ok((await page.evaluate(() => tavern.state.players[0].x)) > before, 'D moves right');

await sim(75);                                   // open the tavern, customers arrive
await page.screenshot({ path: '/tmp/play.png' });
assert.ok(await page.evaluate(() => tavern.state.customers.length), 'customers arrive');

await page.keyboard.press('Escape');
assert.ok(await page.isVisible('#pause'), 'Esc pauses');
await page.click('#resume');

await page.evaluate(() => { const p = tavern.state.players[0]; p.x = -12.1; p.z = 2.3; p.facing = -Math.PI / 2; });
await page.keyboard.press('KeyE'); await sim(0.1);
assert.match(await page.textContent('#carry'), /Barley/);
await sim(400);
assert.equal(await page.evaluate(() => tavern.state.phase), 'over');
assert.ok(await page.isVisible('#results'), 'results shown');
await page.screenshot({ path: '/tmp/results.png' });
await page.click('#again'); await sim(0.1);
assert.equal(await page.evaluate(() => tavern.state.phase), 'prep');
await page.setViewportSize({ width: 700, height: 900 }); await sim(60);
await page.screenshot({ path: '/tmp/narrow.png' });
console.log('errors:', errors);
assert.deepEqual(errors, []);
await browser.close();
