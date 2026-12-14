// Computer-controlled coworkers. They pick a target, walk to it, and use the same actions a human does.
import { RECIPES, INGREDIENTS } from '../core/config.js';
import { findPath, followPath } from './PathSystem.js';
import { actions, REACH } from './InteractionSystem.js';
import { wantsToStash } from './ObjectiveSystem.js';
import { WITNESS_RANGE } from './InventorySystem.js';
import { clearOfWalls } from './MovementSystem.js';

const nearest = (p, list) => list.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
const claimed = (state, bot, key) => state.players.some(p => p !== bot && p.brain?.key === key);

// Returns the key of the next action this bot should perform, or null.
export function chooseTask(state, bot) {
  const all = actions(state, bot).filter(a => a.run);
  const has = key => all.find(a => a.key === key && !claimed(state, bot, key));
  const any = test => nearest(bot, all.filter(a => test(a) && !claimed(state, bot, a.key)));
  const guest = a => state.customers.find(c => 'guest:' + c.id === a.key);
  const goal = bot.objective?.id, carry = bot.carry;

  if (carry?.type === 'dirty') return has('basin')?.key;
  if (carry?.type === 'supplies') {
    const low = Object.keys(INGREDIENTS).filter(i => !INGREDIENTS[i].rare).sort((a, b) => state.stock[a] - state.stock[b])[0];
    return 'box:' + low;
  }
  if (carry?.type === 'drink') {
    const match = any(a => {
      const c = a.key.startsWith('guest:') && guest(a);
      if (!c || c.mode !== 'waiting') return false;
      if (goal === 'trouble' && c.regular === 'vex' && carry.id !== c.order) return true;
      return c.order === carry.id || RECIPES[carry.id].special;
    });
    return match?.key ?? has('trash')?.key;
  }
  if (carry?.type === 'ingredient') {
    if (wantsToStash(bot, carry.id) && bot.plan?.stash && has('stash')) return 'stash';
    const station = any(a => a.key.startsWith('station:') && a.label.startsWith('Add') && (!bot.plan || a.key === 'station:' + bot.plan.station));
    return station?.key ?? has('box:' + carry.id)?.key ?? has('trash')?.key;
  }

  // Empty handed.
  const urgent = any(a => a.key === 'hearth' || a.label.startsWith('Break up') || a.label.startsWith('Show the'));
  if (urgent) return urgent.key;

  if (bot.plan?.stash) return has('box:' + bot.plan.stash)?.key ?? (bot.plan = null);
  if (bot.plan?.station) {
    const s = state.stations.find(s => s.id === bot.plan.station), r = RECIPES[bot.plan.drink];
    if (s.ready === bot.plan.drink) return 'station:' + s.id;
    if (s.brewing === bot.plan.drink) return null;          // wait for it
    const need = r.needs.find(i => !s.contents.includes(i));
    if (!s.ready && !s.brewing && need && s.contents.every(i => r.needs.includes(i))) {
      if (state.stock[need] > 0) return has('box:' + need)?.key;
      if (has('supply')) return 'supply';
    }
    bot.plan = null;
  }

  // Secret business, only when nobody is watching (thief) or now and then (collector).
  if (state.phase !== 'prep' && state.rng() < 0.25) {
    const want = Object.keys(INGREDIENTS).find(i => wantsToStash(bot, i) && state.stock[i] > 0);
    const watched = state.players.some(p => p !== bot && Math.hypot(p.x + 8, p.z - 7.6) < WITNESS_RANGE + 1);
    if (want && (goal !== 'thief' || !watched)) { bot.plan = { stash: want }; return 'box:' + want; }
  }

  const planned = state.players.map(p => p.plan?.drink).filter(Boolean);
  const brewing = state.stations.flatMap(s => [s.ready, s.brewing]).filter(Boolean);
  const carried = state.players.filter(p => p.carry?.type === 'drink').map(p => p.carry.id);
  const supply = [...planned, ...brewing, ...carried];
  const waiting = state.customers.filter(c => c.mode === 'waiting').sort((a, b) => a.patience - b.patience);
  const unmet = waiting.find(c => { const i = supply.indexOf(c.order); if (i < 0) return true; supply.splice(i, 1); return false; });

  // Grab finished drinks that match an order.
  const ready = state.stations.find(s => s.ready && waiting.some(c => c.order === s.ready || RECIPES[s.ready].special) && !claimed(state, bot, 'station:' + s.id));
  if (ready) return 'station:' + ready.id;

  const order = any(a => a.label.startsWith('Take order'));
  if (order) return order.key;

  if (unmet) {
    const cordial = goal === 'recipe' && !bot.objective.data.done && state.stock.star > 0;
    const drink = cordial ? 'cordial' : unmet.order;
    const s = state.stations.find(s => s.type === RECIPES[drink].station && !s.ready && !s.brewing && !state.players.some(p => p.plan?.station === s.id) && s.contents.every(i => RECIPES[drink].needs.includes(i)));
    const need = s && RECIPES[drink].needs.find(i => !s.contents.includes(i));
    if (need && state.stock[need] > 0) { bot.plan = { drink, station: s.id }; return has('box:' + need)?.key ?? null; }
    if (need && has('supply')) return 'supply';
  }
  const chore = any(a => a.label.startsWith('Repair') || a.label.startsWith('Mop') || a.label.startsWith('Pick up'));
  if (chore) return chore.key;
  const low = Object.keys(INGREDIENTS).some(i => !INGREDIENTS[i].rare && state.stock[i] <= 2);
  return low ? has('supply')?.key : null;
}

export function updateBots(state, dt) {
  for (const bot of state.players) {
    if (!bot.isBot) continue;
    const brain = bot.brain ??= { key: null, path: [], wait: state.config.botThink };
    bot.moving = false;
    if (brain.wait > 0) { brain.wait -= dt; continue; }

    const target = brain.key && actions(state, bot).find(a => a.key === brain.key);
    if (!target?.run) {
      brain.key = chooseTask(state, bot) || null;
      brain.path = [];
      if (!brain.key) brain.wait = 0.5;
      else if (!actions(state, bot).some(a => a.key === brain.key && a.run)) { brain.key = null; bot.plan = null; brain.wait = 0.5; }
      continue;
    }
    const inReach = () => Math.hypot(target.x - bot.x, target.z - bot.z) <= REACH - 0.3 && clearOfWalls(bot, target);
    if (inReach()) {
      bot.facing = Math.atan2(target.x - bot.x, target.z - bot.z);
      const made = bot.plan?.drink;
      target.run();
      if (made && bot.carry?.type === 'drink') bot.plan = null;
      if (brain.key === 'stash' || (bot.plan?.stash && bot.carry === null)) bot.plan = null;
      brain.key = null;
      brain.wait = state.config.botThink;
      continue;
    }
    // Re-path when the target moves (people) or there is no path yet.
    if (!brain.path.length || Math.hypot(brain.aim.x - target.x, brain.aim.z - target.z) > 1) {
      brain.path = findPath(bot, target).slice(0, -1);
      brain.aim = { x: target.x, z: target.z };
      if (!brain.path.length) { brain.key = null; brain.wait = 0.5; continue; }
    }
    const mover = { x: bot.x, z: bot.z, facing: bot.facing, path: brain.path };
    followPath(mover, state.config.playerSpeed * state.config.botSpeed, dt);
    Object.assign(bot, { x: mover.x, z: mover.z, facing: mover.facing, moving: true });
    if (!brain.path.length && !inReach()) { brain.key = null; brain.wait = 1; }
  }
}
