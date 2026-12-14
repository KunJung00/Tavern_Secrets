import { RECIPES, INGREDIENTS } from '../core/config.js';
import { CONTAINERS, STATIONS, SUPPLY, BASIN, STASH, HEARTH, TABLES, heightAt } from '../core/layout.js';
import { openOrders } from '../systems/OrderSystem.js';
import { satisfaction, reputation, cleanliness, damage } from '../systems/ScoringSystem.js';
import { EVENTS } from '../systems/EventSystem.js';
import { OBJECTIVES, objectiveText, objectiveProgress, isComplete, wantsToStash, seenTaking, secretOf } from '../systems/ObjectiveSystem.js';
import { customerName } from '../systems/CustomerSystem.js';
import { itemName } from '../systems/InteractionSystem.js';

const $ = id => document.getElementById(id);
const clock = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
const PHASE = { prep: 'Preparation', open: 'Business hours', closing: 'Closing time', over: 'Closed' };
const set = (el, html) => { if (el._html !== html) el.innerHTML = el._html = html; };
const bar = p => `<i class="bar"><b style="width:${Math.round(Math.max(0, p) * 100)}%;background:hsl(${Math.round(p * 110)} 70% 48%)"></b></i>`;
const icon = item => item.type === 'drink' ? RECIPES[item.id].icon : item.type === 'ingredient' ? INGREDIENTS[item.id].icon : item.type === 'supplies' ? '📦' : '🍺';

export class GameHUD {
  constructor() {
    this.tags = new Map();
    this.missionHidden = false;
    this.me = 'p1';
    $('book-toggle').onclick = () => { this.toggleBook(); document.activeElement?.blur(); };
    $('mission-toggle').onclick = () => { this.toggleMission(); document.activeElement?.blur(); };
  }

  toggleBook() { $('book').hidden = !$('book').hidden; }

  toggleMission() { this.missionHidden = !this.missionHidden; }

  update(state, prompt, project, tip = '') {
    $('tip').hidden = !tip;
    set($('tip'), tip ? '💡 ' + tip : '');
    const s = state.stats, me = state.players.find(p => p.id === this.me);
    set($('stats'), [['🪙', s.revenue, 'Revenue'], ['⭐', reputation(state) + '%', 'Reputation'], ['🙂', satisfaction(s) + '%', 'Satisfaction'],
      ['🧹', cleanliness(state) + '%', 'Cleanliness'], ['🔨', damage(state) + '%', 'Property damage'], ['✅', s.served, 'Served'], ['💢', s.lost, 'Lost']]
      .map(([i, v, t]) => `<span title="${t}">${i} ${v}</span>`).join(''));
    set($('timer'), `<small>${PHASE[state.phase]}</small>${clock(state.phaseTime)}`);
    set($('orders'), '<h3>Orders</h3>' + (openOrders(state).map(c =>
      `<div class="order">${RECIPES[c.order].icon} ${RECIPES[c.order].name}<small>${customerName(c)} · T${Math.floor(c.seatId / 2) + 1}</small>${bar(c.patience)}</div>`).join('') || '<p>No orders yet.</p>'));
    set($('stock'), Object.entries(INGREDIENTS).map(([id, i]) =>
      `<span class="${state.stock[id] <= 1 ? 'low' : ''}" title="${i.name}">${i.icon} ${state.stock[id]}</span>`).join(''));

    const secret = secretOf(state, me), [now, need] = objectiveProgress(state, me), done = isComplete(state, me) && !secret.data.atEnd;
    $('mission').classList.toggle('closed', this.missionHidden);
    set($('mission-toggle'), this.missionHidden ? '🤫 Mission (Q)' : 'Hide (Q)');
    set($('mission-body'), `<h3>Secret Mission</h3><b>${OBJECTIVES[secret.id].title}</b><p>${objectiveText(state, me)}</p><p>${done ? '✅ Complete' : `Progress ${now} / ${need}`}</p>`);

    const ev = state.event;
    $('banner').hidden = !ev;
    if (ev) set($('banner'), `<b>${EVENTS[ev.type].title}</b> ${EVENTS[ev.type].hint} <em>${Math.ceil(ev.left)}s</em>`);

    set($('carry'), me.carry ? `Carrying: ${icon(me.carry)} ${itemName(me.carry)}` : 'Hands free');
    set($('prompt'), prompt ? `${prompt.run ? '<kbd>E</kbd> ' : ''}${prompt.label}` : '');
    $('prompt').hidden = !prompt;
    this.updateTags(state, project);
  }

  updateTags(state, project) {
    const seen = new Set(), me = state.players.find(p => p.id === this.me);
    const tag = (key, x, y, z, html, cls) => {
      let el = this.tags.get(key);
      if (!el) { el = document.createElement('div'); $('tags').append(el); this.tags.set(key, el); }
      el.className = 'tag ' + cls; set(el, html);
      const pos = project(x, y + heightAt(x, z), z);
      el.style.transform = `translate(-50%,-100%) translate(${pos.x}px,${pos.y}px)`;
      seen.add(key);
    };
    const near = t => Math.hypot(t.x - me.x, t.z - me.z) < 1.7;
    for (const c of CONTAINERS) tag('i' + c.ingredient, c.x, 1.2, c.z, `${INGREDIENTS[c.ingredient].icon} ${state.stock[c.ingredient]}` + (near(c) ? `<small>${INGREDIENTS[c.ingredient].name}</small>` : ''), 'label');
    for (const st of state.stations) {
      const def = STATIONS.find(d => d.id === st.id);
      const html = st.ready ? `${RECIPES[st.ready].icon} Ready!`
        : st.stir > 0 ? '🥄 Stir!'
        : st.brewing ? `${RECIPES[st.brewing].icon} ${Math.ceil(st.timer)}s`
        : st.contents.length ? st.contents.map(i => INGREDIENTS[i].icon).join(' ') + ' + ?'
        : { keg: 'Keg', mixer: 'Mixer', cauldron: 'Cauldron' }[def.type];
      tag(st.id, st.x, 1.7, st.z, html, st.ready || st.stir > 0 ? 'ready' : 'label');
    }
    for (const c of state.counter) if (c.item) tag(c.id, c.x, 1.55, c.z, icon(c.item), 'label');
    for (const t of TABLES) tag('t' + t.id, t.x, 0.55, t.z, 'T' + (t.id + 1), 'table');
    tag('supply', SUPPLY.x, 1.8, SUPPLY.z, '📦 Supplies', 'label');
    tag('basin', BASIN.x, 1.1, BASIN.z, '🫧 Wash', 'label');
    if (me.carry?.type === 'ingredient' && wantsToStash(state, me, me.carry.id) && !seenTaking(state, me, me.carry)) tag('stash', STASH.x, 1.2, STASH.z, '🤫 Hide here', 'ready');
    if (state.event?.type === 'outage') tag('hearth', HEARTH.x, 1.8, HEARTH.z, '🔥 Relight', 'ready');
    for (const s of state.seats) if (s.broken) tag('k' + s.id, s.x, 0.8, s.z, '🔨', 'bubble');

    for (const c of state.customers) {
      const key = 'c' + c.id, name = c.regular || c.kind === 'royal' ? `<small>${customerName(c)}</small>` : '';
      if (c.brawling) tag(key, c.x, 2.3, c.z, '💥', 'bubble');
      else if (c.drunk) tag(key, c.x, 2.3, c.z, '🥴', 'bubble');
      else if (c.mode === 'ordering') tag(key, c.x, 2.3, c.z, '❗' + name + bar(c.patience), 'bubble');
      else if (c.mode === 'waiting') tag(key, c.x, 2.3, c.z, RECIPES[c.order].icon + name + bar(c.patience), 'bubble');
      else if (c.mode === 'leaving' && c.angry) tag(key, c.x, 2.3, c.z, '💢', 'bubble');
    }
    for (const p of state.players) tag(p.id, p.x, 2.3, p.z, p === me ? '▼' : p.name, p === me ? 'me' : 'mate');
    for (const [key, el] of this.tags) if (!seen.has(key)) { el.remove(); this.tags.delete(key); }
  }

  toast(msg) {
    if (msg.to && msg.to !== this.me) return;          // other players' private messages
    const el = document.createElement('div');
    el.className = 'toast ' + msg.kind; el.textContent = msg.text;
    $('toasts').append(el);
    while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
    setTimeout(() => el.remove(), 3500);
  }

  clear() { $('tags').replaceChildren(); $('toasts').replaceChildren(); this.tags.clear(); this.missionHidden = false; $('book').hidden = true; }
}
