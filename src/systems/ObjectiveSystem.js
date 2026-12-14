// Secret missions. To add one, append an entry to OBJECTIVES.
//   setup(ctx)            -> initial data
//   text(data)            -> what the player is told
//   on(data, event, me)   -> react to a gameplay fact from state.log
//   progress(data, state, me) -> [current, target]
import { INGREDIENTS } from '../core/config.js';
import { notify } from '../core/GameState.js';
import { satisfaction } from './ScoringSystem.js';

export const BONUS = 50;
const scaled = (minutes, full) => minutes >= 8 ? full : minutes >= 3 ? Math.max(1, full - 1) : 1;

export const OBJECTIVES = {
  loyal: {
    title: 'Loyal Customer',
    setup: ({ minutes }) => ({ need: scaled(minutes, 3), count: 0 }),
    text: d => `Personally serve Old Marlo ${d.need} time(s).`,
    on(d, e, me) { if (e.type === 'served' && e.player === me && e.regular === 'marlo') d.count++; },
    progress: d => [d.count, d.need],
  },
  thief: {
    title: 'Ingredient Thief',
    setup: () => ({ clean: false, done: 0 }),
    text: () => 'Take a Starflower while nobody is nearby, then hide it in the chest upstairs.',
    on(d, e, me) {
      if (e.player !== me) return;
      if (e.type === 'took' && e.ingredient === 'star') d.clean = e.unseen;
      if (e.type === 'stashed' && e.ingredient === 'star' && d.clean) d.done = 1;
    },
    progress: d => [d.done, 1],
  },
  recipe: {
    title: 'Secret Recipe',
    setup: () => ({ done: 0 }),
    text: () => 'Mix Starflower + Spring Water at the Mixing Table and serve the Starfire Cordial.',
    on(d, e, me) { if (e.type === 'served' && e.player === me && e.drink === 'cordial') d.done = 1; },
    progress: d => [d.done, 1],
  },
  trouble: {
    title: 'Troublemaker',
    setup: () => ({ done: 0 }),
    text: () => 'Make Lady Vex storm out. Offering her the wrong drink annoys her.',
    on(d, e, me) { if (e.type === 'angry' && e.regular === 'vex' && e.saboteurs.includes(me)) d.done = 1; },
    progress: d => [d.done, 1],
  },
  helpful: {
    title: 'Helpful Employee',
    setup: ({ minutes, players }) => ({ need: Math.max(1, Math.round(minutes * 3 / players * 0.6)), atEnd: true }),
    text: d => `Serve ${d.need} drinks yourself and end the night with satisfaction of 70% or more.`,
    progress: (d, state, me) => [Math.min(d.need, state.players.find(p => p.id === me).served), d.need],
    check: (d, state) => satisfaction(state.stats) >= 70,
  },
  collector: {
    title: 'Collector',
    setup: ({ rng }) => {
      const pool = Object.keys(INGREDIENTS).filter(i => !INGREDIENTS[i].rare);
      return { want: [0, 1, 2].map(() => pool.splice(Math.floor(rng() * pool.length), 1)[0]), got: [] };
    },
    text: d => `Hide one each of ${d.want.map(i => INGREDIENTS[i].name).join(', ')} in the chest upstairs.`,
    on(d, e, me) { if (e.type === 'stashed' && e.player === me && d.want.includes(e.ingredient) && !d.got.includes(e.ingredient)) d.got.push(e.ingredient); },
    progress: d => [d.got.length, d.want.length],
  },
};

export function assignObjectives(state, forced = []) {
  const pool = Object.keys(OBJECTIVES);
  state.players.forEach((p, i) => {
    const id = forced[i] ?? pool.splice(Math.floor(state.rng() * pool.length), 1)[0];
    const data = OBJECTIVES[id].setup({ minutes: state.config.roundMinutes, players: state.players.length, rng: state.rng });
    state.secrets[p.id] = { id, data, announced: false };
  });
}

export const secretOf = (state, p) => state.secrets[p.id];
export const objectiveText = (state, p) => OBJECTIVES[secretOf(state, p).id].text(secretOf(state, p).data);
export const objectiveProgress = (state, p) => OBJECTIVES[secretOf(state, p).id].progress(secretOf(state, p).data, state, p.id);

export function isComplete(state, p) {
  const secret = secretOf(state, p);
  if (!secret) return false;
  const def = OBJECTIVES[secret.id], [now, need] = objectiveProgress(state, p);
  return now >= need && (def.check?.(secret.data, state) ?? true);
}

// Ingredients this player still wants to hide in the chest.
export function wantsToStash(state, p, ingredient) {
  const o = secretOf(state, p);
  if (!o) return false;
  if (o.id === 'thief') return ingredient === 'star' && !o.data.done;
  return o.id === 'collector' && o.data.want.includes(ingredient) && !o.data.got.includes(ingredient);
}

// A thief's flower only counts if nobody saw it being taken.
export const seenTaking = (state, p, item) => secretOf(state, p)?.id === 'thief' && item.id === 'star' && !item.unseen;

export function updateObjectives(state) {
  for (const event of state.log.splice(0))
    for (const [id, secret] of Object.entries(state.secrets)) OBJECTIVES[secret.id].on?.(secret.data, event, id);
  for (const p of state.players) {
    const secret = secretOf(state, p);
    if (secret && !secret.announced && !secret.data.atEnd && isComplete(state, p)) {
      secret.announced = true;
      notify(state, 'Secret mission complete!', 'good', p.id);
    }
  }
}
