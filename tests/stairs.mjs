// Walks from the hall up into the private room with real key presses.
import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1536, height: 960 } });
await page.goto('file://' + process.cwd() + '/dist/tavern-secrets.html');
await page.waitForFunction('window.tavern');
await page.evaluate(() => tavern.renderer.setAnimationLoop(null));
await page.click('#play');
const walk = async (key, until) => {
  await page.keyboard.down(key);
  await page.evaluate(until => { const p = tavern.state.players[0]; for (let i = 0; i < 200 && !eval(until); i++) tavern.step(0.02); }, until);
  await page.keyboard.up(key);
};
await page.evaluate(() => Object.assign(tavern.state.players[0], { x: 5.2, z: -0.5 }));
for (let i = 0; i < 40; i++) { await walk('KeyW', 'p.z < -1'); await walk(i % 2 ? 'KeyA' : 'KeyW', 'p.z < -6'); if (await page.evaluate(() => tavern.state.players[0].z < -6)) break; }
console.log('on upper floor:', await page.evaluate(() => { const p = tavern.state.players[0]; return [p.z < -5, p.x.toFixed(1), p.z.toFixed(1)].join(' '); }));
await page.evaluate(() => tavern.render());
await page.screenshot({ path: '/tmp/upper.png' });
await page.evaluate(() => { for (let i = 0; i < 1600; i++) tavern.step(0.05); tavern.render(); });
await page.screenshot({ path: '/tmp/busy.png' });
await browser.close();
