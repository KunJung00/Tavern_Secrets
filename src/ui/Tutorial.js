// One short hint at a time, chosen from what the player can do right now.
export function hint(state, me) {
  if (state.phase === 'over') return '';
  const c = me.carry;
  if (c?.type === 'drink') return 'Carry the drink to a guest showing that icon and press E.';
  if (c?.type === 'ingredient') return 'Add it to the keg, mixing table or cauldron. Press R for recipes.';
  if (c?.type === 'dirty') return 'Wash the mug in the basin behind the bar.';
  if (c?.type === 'supplies') return 'Take the crate to an ingredient in the storage room to restock it.';
  if (state.stations.some(s => s.ready)) return 'A drink is ready. Collect it from its station.';
  if (state.customers.some(x => x.mode === 'ordering')) return 'A guest with ❗ wants to order. Walk up and press E.';
  if (state.customers.some(x => x.mode === 'waiting')) return 'Fetch ingredients from the storage room on the left.';
  if (state.spills.length) return 'Mop up the spill: stand on it and press E.';
  return state.phase === 'prep' ? 'Move with WASD. Look around before the doors open.' : 'Waiting for guests. Read your secret mission.';
}
