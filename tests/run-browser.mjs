// Runs every browser check and fails if any of them fails.
// Set CHROMIUM to use a browser other than Playwright's own.
import { spawnSync } from 'node:child_process';
const files = ['serve', 'browser', 'stairs', 'phase2.browser', 'book.browser', 'menu.browser', 'online.browser'].map(n => `tests/${n}.mjs`);
const failed = files.filter(f => {
  const ok = spawnSync(process.execPath, [f], { stdio: 'inherit', timeout: 300000 }).status === 0;
  console.log(ok ? 'PASS' : 'FAIL', f);
  return !ok;
});
process.exit(failed.length ? 1 : 0);
