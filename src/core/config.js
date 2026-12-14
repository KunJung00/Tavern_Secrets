// All tunable numbers live here.
export const CONFIG = {
  roundMinutes: 10,        // business hours; menu or ?minutes=N overrides
  prepSeconds: 20,         // tavern is closed, get ready
  closingSeconds: 90,      // max time to finish remaining orders
  playerSpeed: 4.6,
  spawnEvery: [9, 15],     // seconds between customers (min, max)
  patienceToOrder: 45,     // seated, waiting for someone to take the order
  patienceToServe: 75,     // order taken, waiting for the drink
  drinkSeconds: 7,
  customerSpeed: 2.6,
  bots: 0,                 // computer players (1-3 from the menu)
  botSpeed: 0.75,          // fraction of player speed
  botThink: 1.2,           // pause between bot tasks
  startStock: 8,
  restockAmount: 6,
  restockCost: 4,
  starRegrowSeconds: 60,   // one Starflower grows back after the chest runs out
  wrongDrinkCooldown: 8,   // seconds before an annoyed guest listens again
  clueSeconds: 12,         // delay before the room notices a hidden item
  stirWindow: 2.5,         // seconds to stir the cauldron when it asks (0 turns the mini-game off)
  stirBonus: 3,            // seconds a good stir saves
  eventEvery: [55, 90],    // seconds between random events
};

export const INGREDIENTS = {
  barley: { name: 'Barley', icon: '🌾' },
  hops:   { name: 'Hops',   icon: '🌿' },
  honey:  { name: 'Honey',  icon: '🍯' },
  berry:  { name: 'Berries', icon: '🍒' },
  herb:   { name: 'Moon Herb', icon: '🍃' },
  water:  { name: 'Spring Water', icon: '💧' },
  star:   { name: 'Starflower', icon: '🌟', rare: 3 },
};

export const RECIPES = {
  ale:  { name: 'Dwarven Ale', icon: '🍺', station: 'keg',      needs: ['barley', 'hops'],  seconds: 6, price: 8 },
  mead: { name: 'Honey Mead',  icon: '🍻', station: 'keg',      needs: ['honey', 'water'],  seconds: 6, price: 10 },
  wine: { name: 'Berry Wine',  icon: '🍷', station: 'mixer',    needs: ['berry', 'honey'],  seconds: 5, price: 12 },
  brew: { name: 'Herbal Brew', icon: '🍵', station: 'cauldron', needs: ['herb', 'water'],   seconds: 8, price: 11 },
};

// Never ordered; serving it satisfies any order.
RECIPES.cordial = { name: 'Starfire Cordial', icon: '✨', station: 'mixer', needs: ['star', 'water'], seconds: 6, price: 25, special: true };
export const MENU = Object.keys(RECIPES).filter(id => !RECIPES[id].special);

// patience and tip are multipliers; likes is ordered more often.
export const CUSTOMER_TYPES = {
  dwarf:     { patience: 1.0, tip: 1.0, likes: 'ale' },
  elf:       { patience: 0.85, tip: 1.4, likes: 'wine' },
  goblin:    { patience: 0.7, tip: 0.6, likes: 'mead', messy: true },
  wizard:    { patience: 1.3, tip: 1.2, likes: 'brew' },
  traveller: { patience: 1.0, tip: 1.0 },
  royal:     { patience: 0.7, tip: 4.0, likes: 'wine' },
};
export const REGULARS = {
  marlo: { name: 'Old Marlo', kind: 'dwarf' },
  vex:   { name: 'Lady Vex', kind: 'elf' },
};

export const STATION_NAMES = { keg: 'Brewing Keg', mixer: 'Mixing Table', cauldron: 'Cauldron' };
