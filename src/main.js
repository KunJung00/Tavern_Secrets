import { Game } from './core/Game.js';
import { CONFIG } from './core/config.js';
import { showScreen, fillRecipeBook } from './ui/Screens.js';
import { setupOnline } from './ui/Online.js';
import { saveSettings } from './ui/Settings.js';

const $ = id => document.getElementById(id);
const fail = text => { $('error').textContent = text; $('error').hidden = false; };
addEventListener('error', e => fail('Something went wrong: ' + e.message));

// Title splash over the menu: leaves on a click, a key, or by itself. The key that skips it goes no further.
const splash = $('splash');
const skipKey = e => { e.stopImmediatePropagation(); e.preventDefault(); endSplash(); };
const endSplash = () => {
  removeEventListener('keydown', skipKey, true);
  splash.classList.add('out');
  setTimeout(() => splash.remove(), 500);
};
addEventListener('keydown', skipKey, true);
splash.addEventListener('click', endSplash);
requestAnimationFrame(() => setTimeout(endSplash, 3500));   // count from the first frame, not from before the slow WebGL setup

try {
  const game = new Game($('view'));
  fillRecipeBook();
  const wanted = Number(new URLSearchParams(location.search).get('minutes'));
  if (wanted > 0) {
    $('minutes').add(new Option(`${wanted} minute${wanted === 1 ? '' : 's'}`, wanted), 0);
    $('minutes').value = String(wanted);
  } else $('minutes').value = String(CONFIG.roundMinutes);

  const start = () => { game.start({ roundMinutes: Number($('minutes').value), bots: Number($('bots').value) }); document.activeElement?.blur(); };
  $('play').onclick = start;
  $('resume').onclick = () => { game.togglePause(false); document.activeElement?.blur(); };
  const online = setupOnline(game);
  $('again').onclick = () => game.online ? online.toLobby() : start();
  $('quit').onclick = $('back').onclick = () => { online.leave(); game.quit(); };
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    if (game.online) game.online.stop(); else if (!game.paused) game.togglePause(true);
  });
  document.querySelectorAll('[data-screen]').forEach(b => { b.onclick = () => showScreen(b.dataset.screen); });
  document.querySelectorAll('.close').forEach(b => { b.onclick = () => showScreen('menu'); });
  for (const key of ['sfx', 'music', 'shadows', 'hints']) {
    const input = $('set-' + key), box = input.type === 'checkbox';
    input[box ? 'checked' : 'value'] = game.settings[key];
    input.oninput = () => {
      game.settings[key] = box ? input.checked : Number(input.value);
      saveSettings(game.settings);
      game.applySettings();
    };
  }
  game.applySettings();
  showScreen('menu');

  let last = performance.now();
  game.renderer.setAnimationLoop(now => {
    game.step(Math.min(0.05, Math.max(0, (now - last) / 1000)));
    last = now;
    game.render();
  });
  window.tavern = game;       // for debugging and tests
} catch (err) {
  console.error(err);
  fail('The game could not start. It needs a browser with WebGL enabled. (' + err.message + ')');
}
