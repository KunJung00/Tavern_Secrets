import { notify } from '../core/GameState.js';
import { updateCustomers, leave } from './CustomerSystem.js';
import { updateStations } from './RecipeSystem.js';
import { movePlayer } from './MovementSystem.js';
import { updateEvents } from './EventSystem.js';
import { updateObjectives } from './ObjectiveSystem.js';
import { updateBots } from './BotSystem.js';
import { trackMess } from './ScoringSystem.js';
import { updateClues } from './SuspicionSystem.js';

const seated = c => c.mode === 'ordering' || c.mode === 'waiting';

// Keeps flower missions possible without making the flower common.
function regrowStar(state, dt) {
  if (state.stock.star > 0) { state.starTimer = 0; return; }
  state.starTimer += dt;
  if (state.starTimer < state.config.starRegrowSeconds) return;
  state.stock.star = 1;
  notify(state, 'A new Starflower has bloomed in the storage room.', 'good');
}

export function updateRound(state, input, dt) {
  if (state.phase === 'over') return;
  state.time += dt;
  regrowStar(state, dt);
  // `input` is one {x, y} for the first player, or a map of playerId -> {x, y}.
  const inputs = 'x' in input ? { [state.players[0].id]: input } : input;
  for (const p of state.players) if (!p.isBot) movePlayer(state, p, inputs[p.id] ?? { x: 0, y: 0 }, dt);
  updateBots(state, dt);
  updateStations(state, dt);
  updateEvents(state, dt);
  updateCustomers(state, dt);
  updateObjectives(state);
  updateClues(state, dt);
  if (state.phase !== 'prep') trackMess(state, dt);
  state.phaseTime -= dt;

  if (state.phase === 'prep' && state.phaseTime <= 0) {
    state.phase = 'open';
    state.phaseTime = state.config.roundMinutes * 60;
    notify(state, 'The tavern is open!', 'good');
  } else if (state.phase === 'open' && state.phaseTime <= 0) {
    state.phase = 'closing';
    state.phaseTime = state.config.closingSeconds;
    state.customers.filter(c => c.mode === 'arriving' && !c.drunk).forEach(c => leave(state, c));
    notify(state, 'Closing time! Finish the remaining orders.');
  } else if (state.phase === 'closing') {
    const unresolved = state.customers.filter(seated);
    if (state.phaseTime <= 0 || (!unresolved.length && !state.event && !state.customers.some(c => c.mode === 'drinking'))) {
      state.stats.lost += unresolved.length;     // still waiting when the doors shut
      state.phaseTime = 0;
      state.phase = 'over';
    }
  }
}
