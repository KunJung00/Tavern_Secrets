import { CONFIG, INGREDIENTS } from './config.js';
import { STATIONS, SEATS } from './layout.js';

const BOT_NAMES = ['Bram', 'Wren', 'Pip'];
const STARTS = [[0, -1.6], [-2.5, -1.6], [2.5, -1.6], [-5.5, -1.0]];

const createPlayer = (i) => ({
  id: 'p' + (i + 1), name: i ? BOT_NAMES[i - 1] : 'You', isBot: i > 0,
  x: STARTS[i][0], z: STARTS[i][1], facing: 0, moving: false, carry: null,
  score: 0, served: 0, objective: null,
});

// Plain data only, so a server can own and serialise it in Phase 3.
export function createState(options = {}) {
  const { rng = Math.random, ...overrides } = options;
  const config = { ...CONFIG, ...overrides };
  return {
    config, rng,
    phase: 'prep',               // prep -> open -> closing -> over
    phaseTime: config.prepSeconds,
    time: 0,
    players: Array.from({ length: 1 + config.bots }, (_, i) => createPlayer(i)),
    customers: [],
    seats: SEATS.map(s => ({ ...s, taken: false, dirty: false, broken: false })),
    stations: STATIONS.map(s => ({ ...s, contents: [], brewing: null, timer: 0, ready: null })),
    stock: Object.fromEntries(Object.entries(INGREDIENTS).map(([id, i]) => [id, i.rare ?? config.startStock])),
    starTimer: 0,
    spills: [],
    event: null,
    eventTimer: config.eventEvery[0],
    spawnTimer: 1,
    spawned: 0,
    nextId: 1,
    stats: { revenue: 0, served: 0, lost: 0, tips: 0, satisfactionSum: 0, mess: 0, messTime: 0, damage: 0, penalty: 0 },
    messages: [],
    log: [],                     // gameplay facts, read by ObjectiveSystem
  };
}

// `to` makes a message private to one player.
export const notify = (state, text, kind = 'info', to) => state.messages.push({ text, kind, to });
export const emit = (state, type, data = {}) => state.log.push({ type, ...data });
