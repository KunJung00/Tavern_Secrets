import { RECIPES, INGREDIENTS, STATION_NAMES } from '../core/config.js';
import { satisfaction, reputation, averageCleanliness, damage } from '../systems/ScoringSystem.js';
import { OBJECTIVES, objectiveText, isComplete, secretOf, BONUS } from '../systems/ObjectiveSystem.js';

const $ = id => document.getElementById(id);
export const showScreen = name => {
  for (const id of ['menu', 'help', 'settings', 'credits', 'lobby', 'pause', 'results']) $(id).hidden = id !== name;
  $('hud').hidden = ['menu', 'help', 'settings', 'credits', 'lobby'].includes(name);
};

export function fillRecipeBook() {
  const html = Object.values(RECIPES).map(r =>
    `<li><span>${r.icon} ${r.name}${r.special ? ' <small>(special: pleases any order)</small>' : ''}</span><span>${r.needs.map(i => INGREDIENTS[i].icon + ' ' + INGREDIENTS[i].name).join(' + ')} → ${STATION_NAMES[r.station]}</span></li>`).join('');
  document.querySelectorAll('.recipes').forEach(el => { el.innerHTML = html; });
}

export function showResults(state) {
  const { stats, players } = state;
  const rows = [['Revenue', `${stats.revenue} gold`], ['Customers served / lost', `${stats.served} / ${stats.lost}`],
    ['Customer satisfaction', `${satisfaction(stats)}%`], ['Cleanliness', `${averageCleanliness(state)}%`],
    ['Property damage', `${damage(state)}%`], ['Tavern reputation', `${reputation(state)}%`]];
  $('summary').innerHTML = rows.map(([k, v]) => `<li><span>${k}</span><span>${v}</span></li>`).join('');
  $('players').innerHTML = players.map(p => {
    const done = isComplete(state, p), bonus = done ? BONUS : 0;
    return `<li class="player"><b>${p.name}</b> <span>${done ? '✅' : '❌'} ${OBJECTIVES[secretOf(state, p).id].title}</span>
      <p>${objectiveText(state, p)}</p><small>Contribution ${p.score} · Bonus ${bonus} · Total ${p.score + bonus}</small></li>`;
  }).join('');
  $('story-box').hidden = !state.secretActs.length;
  $('story').replaceChildren(...state.secretActs.map(a => {
    const li = document.createElement('li');
    li.textContent = `${Math.floor(a.at / 60)}:${String(a.at % 60).padStart(2, '0')}  ${a.text}`;
    return li;
  }));
  showScreen('results');
}
