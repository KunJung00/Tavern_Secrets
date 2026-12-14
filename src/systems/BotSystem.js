// Computer-controlled coworkers. They pick a target, walk to it, and use the same actions a human does.
import { RECIPES, INGREDIENTS } from '../core/config.js';
import { findPath, followPath } from './PathSystem.js';
import { actions, inReach, REACH } from './InteractionSystem.js';
import { wantsToStash, secretOf } from './ObjectiveSystem.js';
import { WITNESS_RANGE } from './InventorySystem.js';

const nearest = (p, list) => list.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
const mindOf = (state, bot) => state.botMind[bot.id] ??= { key: null, path: [], wait: state.config.botThink, plan: null };
const claimed = (state, bot, key) => state.players.some(p => p !== bot && state.botMind[p.id]?.key === key);

// Returns the key of the next action this bot should perform, or null.
export function chooseTask(state, bot) {
  const all = actions(state, bot).filter(a => a.run);
  const has = key => all.find(a => a.key === key && !claimed(state, bot, key));
  const any = test => nearest(bot, all.filter(a => test(a) && !claimed(state, bot, a.key)));
  const guest = a => state.customers.find(c => 'guest:' + c.id === a.key);
  const secret = secretOf(state, bot), goal = secret?.id, carry = bot.carry, mind = mindOf(state, bot);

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
    const spare = any(a => a.key.startsWith('counter:'));
    return match?.key ?? spare?.key ?? has('trash')?.key;
  }
  if (carry?.type === 'ingredient') {
    if (wantsToStash(state, bot, carry.id) && mind.plan?.stash && has('stash')) return 'stash';
    const station = any(a => a.key.startsWith('station:') && a.label.startsWith('Add') && (!mind.plan || a.key === 'station:' + mind.plan.station));
    return station?.key ?? has('box:' + carry.id)?.key ?? has('trash')?.key;
  }

  // Empty handed.
  const urgent = any(a => a.key === 'hearth' || a.label.startsWith('Break up') || a.label.startsWith('Show the') || a.label.startsWith('Stir'));
  if (urgent) return urgent.key;

  if (mind.plan?.stash) return has('box:' + mind.plan.stash)?.key ?? (mind.plan = null);
  if (mind.plan?.station) {
    const s = state.stations.find(s => s.id === mind.plan.station), r = RECIPES[mind.plan.drink];
    if (s.ready === mind.plan.drink) return 'station:' + s.id;
    if (s.brewing === mind.plan.drink) return null;          // wait for it
    const need = r.needs.find(i => !s.contents.includes(i));
    if (!s.ready && !s.brewing && need && s.contents.every(i => r.needs.includes(i))) {
      if (state.stock[need] > 0) return has('box:' + need)?.key;
      if (has('supply')) return 'supply';
    }
    mind.plan = null;
  }

  // Secret business, only when nobody is watching (thief) or now and then (collector).
  if (state.phase !== 'prep' && state.rng() < 0.25) {
    const want = Object.keys(INGREDIENTS).find(i => wantsToStash(state, bot, i) && state.stock[i] > 0);
    const watched = state.players.some(p => p !== bot && Math.hypot(p.x + 8, p.z - 7.6) < WITNESS_RANGE + 1);
    if (want && (goal !== 'thief' || !watched)) { mind.plan = { stash: want }; return 'box:' + want; }
  }

  const planned = Object.values(state.botMind).map(m => m.plan?.drink).filter(Boolean);
  const brewing = state.stations.flatMap(s => [s.ready, s.brewing]).filter(Boolean);
  const carried = state.players.filter(p => p.carry?.type === 'drink').map(p => p.carry.id);
  const set = state.counter.map(c => c.item).filter(i => i?.type === 'drink').map(i => i.id);
  const supply = [...planned, ...brewing, ...carried, ...set];
  const waiting = state.customers.filter(c => c.mode === 'waiting').sort((a, b) => a.patience - b.patience);
  const unmet = waiting.find(c => { const i = supply.indexOf(c.order); if (i < 0) return true; supply.splice(i, 1); return false; });

  // Grab finished drinks that match an order.
  const ready = state.stations.find(s => s.ready && waiting.some(c => c.order === s.ready || RECIPES[s.ready].special) && !claimed(state, bot, 'station:' + s.id));
  if (ready) return 'station:' + ready.id;

  const left = state.counter.find(c => c.item?.type === 'drink' && waiting.some(w => w.order === c.item.id || RECIPES[c.item.id].special) && !claimed(state, bot, 'counter:' + c.id));
  if (left) return has('counter:' + left.id)?.key ?? null;

  const order = any(a => a.label.startsWith('Take order'));
  if (order) return order.key;

  if (unmet) {
    const cordial = goal === 'recipe' && !secret.data.done && state.stock.star > 0;
    const drink = cordial ? 'cordial' : unmet.order;
    const s = state.stations.find(s => s.type === RECIPES[drink].station && !s.ready && !s.brewing && !Object.values(state.botMind).some(m => m.plan?.station === s.id) && s.contents.every(i => RECIPES[drink].needs.includes(i)));
    const need = s && RECIPES[drink].needs.find(i => !s.contents.includes(i));
    if (need && state.stock[need] > 0) { mind.plan = { drink, station: s.id }; return has('box:' + need)?.key ?? null; }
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
    const mind = mindOf(state, bot);
    bot.moving = false;
    if (mind.wait > 0) { mind.wait -= dt; continue; }

    const target = mind.key && actions(state, bot).find(a => a.key === mind.key);
    if (!target?.run) {
      mind.key = chooseTask(state, bot) || null;
      mind.path = [];
      if (!mind.key) mind.wait = 0.5;
      else if (!actions(state, bot).some(a => a.key === mind.key && a.run)) { mind.key = null; mind.plan = null; mind.wait = 0.5; }
      continue;
    }
    const close = () => inReach(bot, target, REACH - 0.3);
    if (close()) {
      bot.facing = Math.atan2(target.x - bot.x, target.z - bot.z);
      const made = mind.plan?.drink;
      target.run();
      if (made && bot.carry?.type === 'drink') mind.plan = null;
      if (mind.key === 'stash' || (mind.plan?.stash && bot.carry === null)) mind.plan = null;
      mind.key = null;
      mind.wait = state.config.botThink;
      continue;
    }
    // Re-path when the target moves (people) or there is no path yet.
    if (!mind.path.length || Math.hypot(mind.aim.x - target.x, mind.aim.z - target.z) > 1) {
      mind.path = findPath(bot, target).slice(0, -1);
      mind.aim = { x: target.x, z: target.z };
      if (!mind.path.length) { mind.key = null; mind.wait = 0.5; continue; }
    }
    const mover = { x: bot.x, z: bot.z, facing: bot.facing, path: mind.path };
    followPath(mover, state.config.playerSpeed * state.config.botSpeed, dt);
    Object.assign(bot, { x: mover.x, z: mover.z, facing: mover.facing, moving: true });
    if (!mind.path.length && !close()) { mind.key = null; mind.wait = 1; }
  }
}
