// Full round with bots in the built file.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1536, height: 960 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => m.type() === 'error' && errors.push(m.text()));
await page.goto('file://' + process.cwd() + '/dist/tavern-secrets.html');
await page.waitForFunction('window.tavern');
await page.evaluate(() => tavern.renderer.setAnimationLoop(null));
await page.selectOption('#bots', '3');
await page.click('#play');
const sim = s => page.evaluate(s => { for (let i = 0; i < s * 20; i++) tavern.step(0.05); tavern.render(); }, s);
await sim(70);
await page.screenshot({ path: '/tmp/p2.png' });
console.log('mission:', (await page.textContent('#mission-body')).slice(0, 80));
await page.keyboard.press('KeyQ'); await sim(0.1);
assert.ok(!(await page.isVisible('#mission-body')), 'Q hides the mission');
await page.keyboard.press('KeyQ');
for (const type of ['fight', 'magic', 'royal', 'shortage', 'drunk', 'outage']) {
  await page.evaluate(() => { tavern.state.event = null; });
  // A brawl needs two seated guests; wait for them so the check does not depend on luck.
  if (type === 'fight') await page.evaluate(() => { for (let i = 0; i < 6000 && tavern.state.customers.filter(c => c.mode === 'ordering' || c.mode === 'waiting').length < 2; i++) tavern.step(0.05); });
  // Use the game's own scheduler so the real event path runs.
  const got = await page.evaluate(type => { const s = tavern.state; for (let i = 0; i < 400; i++) { s.eventTimer = 0; s.lastEvent = null;
      const order = ['fight', 'magic', 'royal', 'shortage', 'drunk', 'outage']; const rng = s.rng; s.rng = () => (order.indexOf(type) + 0.5) / 6; tavern.step(0.05); s.rng = rng;
      if (s.event?.type === type) return true; s.event = null; } return false; }, type);
  await sim(1.5);
  assert.ok(got && await page.isVisible('#banner'), 'event ' + type);
  if (type === 'outage') await page.screenshot({ path: '/tmp/dark.png' });
}
await sim(800);
assert.equal(await page.evaluate(() => tavern.state.phase), 'over');
assert.ok(await page.isVisible('#results'), 'results shown');
await page.screenshot({ path: '/tmp/p2results.png' });
console.log('errors:', errors);
assert.deepEqual(errors, []);
await browser.close();
