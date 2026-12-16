// One tavern: lobby, then a round simulated here. Knows nothing about sockets.
import { randomBytes } from 'node:crypto';
import { createState, viewFor } from '../src/core/GameState.js';
import { assignObjectives } from '../src/systems/ObjectiveSystem.js';
import { updateRound } from '../src/systems/RoundSystem.js';
import { perform } from '../src/systems/InteractionSystem.js';

export const MAX_PLAYERS = 4;
const INPUT_TIMEOUT = 0.6;   // a silent client stops walking
export const LOBBY_GRACE = 45;   // seconds a seat outside a round waits for its owner to reconnect
const MINUTES = [3, 10, 15, 20];

// Names end up in HTML on other people's screens, so only letters, digits, space, _ and - survive.
export const cleanName = v => (typeof v === 'string' ? v : '').replace(/[^\p{L}\p{M}\p{N} _-]/gu, '').trim().slice(0, 16) || 'Player';
const axis = v => typeof v === 'number' ? Math.sign(v) || 0 : 0;

// True if a new room fits. A full server first gives up the room that has had nobody connected for longest.
export function makeSpace(rooms, max) {
  if (rooms.size < max) return true;
  let oldest = null;
  for (const room of rooms.values())
    if (!room.members.some(m => m.send) && (!oldest || room.idle > oldest.idle)) oldest = room;
  return !!oldest && rooms.delete(oldest.code);
}

export class Room {
  constructor(code, stateOptions = {}) {
    this.code = code;
    this.stateOptions = stateOptions;      // test overrides
    this.members = [];                     // {token, name, ready, send, playerId, input, silent}
    this.options = { minutes: 10, bots: 0 };
    this.state = null;
    this.idle = 0;
  }

  get playing() { return !!this.state && this.state.phase !== 'over'; }
  get host() { return this.members.find(m => m.send); }

  join(name, send) {
    if (this.playing) return { error: 'The round has already started.' };
    if (this.members.length >= MAX_PLAYERS) return { error: 'The room is full.' };
    const member = { token: randomBytes(12).toString('hex'), name: cleanName(name), ready: false, send, input: { x: 0, y: 0 }, silent: 0 };
    this.members.push(member);
    this.welcome(member);
    this.lobby();
    return { member };
  }

  rejoin(token, send) {
    const member = this.members.find(m => m.token === token);
    if (!member) return { error: 'That seat is no longer available.' };
    member.send = send;
    member.silent = 0;
    member.away = 0;
    this.welcome(member);
    const player = this.playerOf(member);
    if (player && this.playing) {
      player.isBot = false;
      delete this.state.botMind[player.id];
      this.announce(`${member.name} is back.`);
      send({ t: 'state', state: viewFor(this.state, player.id), you: player.id });
    } else this.lobby();
    return { member };
  }

  welcome(m) { m.send({ t: 'joined', code: this.code, token: m.token }); }

  // Lost connection: the seat is kept, and a computer plays the character meanwhile.
  drop(member) {
    member.send = null;
    member.input = { x: 0, y: 0 };
    const player = this.playerOf(member);
    if (player && this.playing) {
      player.isBot = true;
      this.announce(`${member.name} lost connection. A helper takes over.`);
    } else {
      member.away = 0;
      this.lobby();
    }
  }

  leave(member) {
    const player = this.playerOf(member);
    if (player && this.playing) { player.isBot = true; this.announce(`${member.name} left.`); }
    this.members = this.members.filter(m => m !== member);
    this.lobby();
  }

  playerOf(member) { return this.state?.players.find(p => p.id === member.playerId); }
  announce(text) { this.state?.messages.push({ text, kind: 'info' }); }

  lobby() {
    if (this.playing) return;
    const host = this.host;
    for (const m of this.members) m.send?.({
      t: 'lobby', code: this.code, options: this.options, isHost: m === host, finished: !!this.state,
      players: this.members.map(p => ({ name: p.name, ready: p.ready, host: p === host, connected: !!p.send, you: p === m })),
    });
  }

  handle(member, msg) {
    if (msg.t === 'ready' && !this.playing) { member.ready = !!msg.ready; this.lobby(); }
    else if (msg.t === 'options' && !this.playing && member === this.host) {
      if (MINUTES.includes(msg.minutes)) this.options.minutes = msg.minutes;
      if (Number.isInteger(msg.bots) && msg.bots >= 0 && msg.bots < MAX_PLAYERS) this.options.bots = msg.bots;
      this.lobby();
    } else if (msg.t === 'start' && !this.playing && member === this.host) this.start();
    else if (msg.t === 'input' && this.playing) { member.input = { x: axis(msg.x), y: axis(msg.y) }; member.silent = 0; }
    else if (msg.t === 'act' && this.playing && typeof msg.key === 'string') perform(this.state, member.playerId, msg.key);
  }

  start() {
    this.members = this.members.filter(m => m.send);
    const host = this.host;
    if (this.members.some(m => m !== host && !m.ready)) return host.send({ t: 'error', text: 'Waiting for everyone to be ready.' });
    this.state = createState({
      ...this.stateOptions, humans: this.members.length, names: this.members.map(m => m.name),
      bots: Math.min(this.options.bots, MAX_PLAYERS - this.members.length), roundMinutes: this.options.minutes,
    });
    assignObjectives(this.state);
    this.members.forEach((m, i) => { m.playerId = 'p' + (i + 1); m.ready = false; m.input = { x: 0, y: 0 }; m.silent = 0; });
    this.broadcast();
  }

  tick(dt) {
    this.idle = this.members.some(m => m.send) ? 0 : this.idle + dt;
    if (!this.playing) {
      const gone = this.members.filter(m => !m.send && (m.away = (m.away ?? 0) + dt) > LOBBY_GRACE);
      for (const m of gone) this.leave(m);
      return;
    }
    const inputs = {};
    for (const m of this.members) {
      m.silent += dt;
      inputs[m.playerId] = m.silent > INPUT_TIMEOUT ? { x: 0, y: 0 } : m.input;
    }
    updateRound(this.state, inputs, dt);
    if (this.state.phase === 'over') { this.broadcast(); this.lobby(); }
  }

  broadcast() {
    if (!this.state) return;
    for (const m of this.members) m.send?.({ t: 'state', state: viewFor(this.state, m.playerId), you: m.playerId });
    this.state.messages.length = 0;
  }
}
