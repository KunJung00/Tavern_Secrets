import { CONFIG, INGREDIENTS } from './config.js';
import { STATIONS, SEATS, COUNTER } from './layout.js';

const BOT_NAMES = ['Bram', 'Wren', 'Pip'];
const STARTS = [[0, -1.6], [-2.5, -1.6], [2.5, -1.6], [-5.5, -1.0]];

const createPlayer = (i, humans, names) => ({
  id: 'p' + (i + 1), name: i < humans ? names[i] ?? (i ? 'Player ' + (i + 1) : 'You') : BOT_NAMES[i - humans], isBot: i >= humans,
  x: STARTS[i][0], z: STARTS[i][1], facing: 0, moving: false, carry: null,
  score: 0, served: 0,
});

// The random generator is re-attached after loading, because functions do not survive JSON.
export function attachRng(state, rng) {
  const seeded = () => (state.seed = (state.seed * 16807) % 2147483647) / 2147483647;
  return Object.defineProperty(state, 'rng', { value: rng ?? seeded, writable: true, enumerable: false, configurable: true });
}

// Plain data only, so the server can own and serialise it.
export function createState(options = {}) {
  const { rng, seed, humans = 1, names = [], ...overrides } = options;
  const config = { ...CONFIG, ...overrides };
  return attachRng({
    config,
    seed: seed ?? 1 + Math.floor(Math.random() * 2147483645),
    phase: 'prep',               // prep -> open -> closing -> over
    phaseTime: config.prepSeconds,
    time: 0,
    players: Array.from({ length: Math.min(4, humans + config.bots) }, (_, i) => createPlayer(i, humans, names)),
    secrets: {},                 // playerId -> secret mission; never sent to other players
    botMind: {},                 // playerId -> what a computer player is doing
    customers: [],
    seats: SEATS.map(s => ({ ...s, taken: false, dirty: false, broken: false })),
    stations: STATIONS.map(s => ({ ...s, contents: [], brewing: null, timer: 0, ready: null })),
    used: {},                    // ingredients that went into served drinks and have not been restocked yet
    stock: Object.fromEntries(Object.entries(INGREDIENTS).map(([id, i]) => [id, i.rare ?? config.startStock])),
    starTimer: 0,
    spills: [],
    clues: [],                   // delayed public hints: {in, text}
    secretActs: [],              // what really happened, revealed after closing
    counter: COUNTER.map(c => ({ ...c, item: null })),
    event: null,
    eventTimer: config.eventEvery[0],
    spawnTimer: 1,
    spawned: 0,
    nextId: 1,
    stats: { revenue: 0, served: 0, lost: 0, tips: 0, satisfactionSum: 0, mess: 0, messTime: 0, damage: 0, penalty: 0 },
    messages: [],
    log: [],                     // gameplay facts, read by ObjectiveSystem
  }, rng);
}

// An item as shown to someone. Who took it, and whether they were seen, is only for the person who took it.
const itemFor = (item, playerId) => !item || item.by === undefined || item.by === playerId ? item : { type: item.type, id: item.id };
const carryFor = (p, playerId) => {
  if (!p.carry) return p;
  if (p.id !== playerId) return { ...p, carry: { type: p.carry.type, id: p.carry.id } };
  const carry = itemFor(p.carry, playerId);
  return carry === p.carry ? p : { ...p, carry: { ...carry, by: 'someone' } };
};

// What one player is allowed to know. Everyone's mission is revealed once the night is over.
export function viewFor(state, playerId) {
  const over = state.phase === 'over';
  const { seed, botMind, log, secrets, clues, secretActs, ...open } = state;
  return {
    ...open,
    secrets: over ? secrets : { [playerId]: secrets[playerId] },
    secretActs: over ? secretActs : [],
    players: state.players.map(p => carryFor(p, playerId)),
    counter: state.counter.map(c => ({ ...c, item: itemFor(c.item, playerId) })),
    customers: state.customers.map(({ saboteurs, path, ...c }) => c),
    messages: state.messages.filter(m => !m.to || m.to === playerId),
  };
}

// `to` makes a message private to one player.
export const notify = (state, text, kind = 'info', to) => state.messages.push({ text, kind, to });
export const emit = (state, type, data = {}) => state.log.push({ type, ...data });
