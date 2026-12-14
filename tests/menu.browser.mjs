// Menu screens, settings that persist, and audio starting without errors.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => m.type() === 'error' && errors.push(m.text()));
await page.goto('file://' + process.cwd() + '/dist/tavern-secrets.html');
await page.waitForFunction('window.tavern');
await page.evaluate(() => tavern.renderer.setAnimationLoop(null));
for (const name of ['help', 'settings', 'credits']) {
  await page.click('#open-' + name);
  assert.ok(await page.isVisible('#' + name), name + ' opens');
  await page.click(`#${name} .close`);
  assert.ok(await page.isVisible('#menu'), name + ' closes');
}
await page.click('#open-settings');
await page.uncheck('#set-shadows');
await page.fill('#set-music', '0');
await page.click('#settings .close');
assert.equal(await page.evaluate(() => tavern.renderer.shadowMap.enabled), false);
await page.click('#play');
await page.evaluate(() => { for (let i = 0; i < 1000; i++) { tavern.step(0.05); if (i % 100 === 0) tavern.render(); } tavern.render(); });
assert.ok(await page.evaluate(() => !!tavern.sound.ctx), 'audio started after a click');
assert.ok(await page.isVisible('#tip'), 'hint shown');
await page.reload(); await page.waitForFunction('window.tavern');
assert.equal(await page.evaluate(() => tavern.settings.shadows), false);
assert.deepEqual(errors, []);
await browser.close();
