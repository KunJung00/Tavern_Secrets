const clamp = v => Math.max(0, Math.min(100, Math.round(v)));

export const satisfaction = ({ served, lost, satisfactionSum }) =>
  served + lost ? clamp(satisfactionSum / (served + lost)) : 100;

export const messNow = state =>
  state.seats.filter(s => s.dirty).length + state.spills.length + state.seats.filter(s => s.broken).length;

export const cleanliness = state => clamp(100 - messNow(state) * 7);
// Round-long average, so a last-second tidy does not erase a filthy evening.
export const averageCleanliness = ({ stats }) => clamp(100 - (stats.messTime ? stats.mess / stats.messTime : 0) * 7);
export const damage = ({ stats }) => clamp(stats.damage);

export function reputation(state) {
  const { stats } = state, total = stats.served + stats.lost;
  const service = total ? satisfaction(stats) * 0.5 + (stats.served / total) * 30 : 30;
  return clamp(service + averageCleanliness(state) * 0.2 - damage(state) * 0.3 - stats.penalty);
}

export function trackMess(state, dt) {
  state.stats.mess += messNow(state) * dt;
  state.stats.messTime += dt;
}

export const POINTS = { order: 1, serve: 5, clean: 2, repair: 3, restock: 2, calm: 3 };
export const award = (player, action) => { player.score += POINTS[action]; };
