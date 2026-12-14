// Secrets leave traces: people nearby see them, the room hears about them a little later,
// and the whole story comes out after closing.
import { INGREDIENTS } from '../core/config.js';
import { notify } from '../core/GameState.js';
import { witness } from './InventorySystem.js';

const stamp = state => Math.floor(state.time);

export function noticeStash(state, player, ingredient) {
  const name = INGREDIENTS[ingredient].name, seer = witness(state, player);
  if (seer) notify(state, `You saw ${player.name} hide something in the chest.`, 'event', seer.id);
  state.clues.push({ in: state.config.clueSeconds, text: 'Someone hears the chest upstairs creak shut.' });
  state.secretActs.push({ at: stamp(state), text: `${player.name} hid ${name} upstairs${seer ? ` (seen by ${seer.name})` : ''}.` });
}

export function noticeSabotage(state, player, guest) {
  const seer = witness(state, player);
  if (seer) notify(state, `You saw ${player.name} offer ${guest} the wrong drink.`, 'event', seer.id);
  state.secretActs.push({ at: stamp(state), text: `${player.name} offered ${guest} the wrong drink.` });
}

export function updateClues(state, dt) {
  for (const clue of state.clues) clue.in -= dt;
  for (const clue of state.clues.filter(c => c.in <= 0)) notify(state, clue.text, 'event');
  state.clues = state.clues.filter(c => c.in > 0);
}
