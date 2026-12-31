// One Durable Object holds every room, like server/index.js does in Node: same protocol, same Room class.
// Rooms live in memory; if the object is evicted or redeployed, running rounds end.
import { DurableObject } from 'cloudflare:workers';
import { Room, makeSpace } from '../server/room.js';

const TICK = 1 / 30, SEND_EVERY = 2;              // simulate at 30 Hz, send at 15 Hz
const MAX_ROOMS = 100, MAX_PER_SECOND = 80, ROOM_IDLE = 90, MAX_PAYLOAD = 1024;
const MAX_PER_ADDRESS = 16;                        // open connections; a household or a class shares one address
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

export class Hub extends DurableObject {
  rooms = new Map();
  loop = null;
  n = 0;
  addresses = new Map();   // address -> open connections

  newCode() {
    let code;
    do code = Array.from({ length: 5 }, () => LETTERS[crypto.getRandomValues(new Uint32Array(1))[0] % LETTERS.length]).join(''); while (this.rooms.has(code));
    return code;
  }

  startLoop() {
    if (this.loop) return;
    this.loop = setInterval(() => {
      this.n++;
      for (const room of this.rooms.values()) {
        room.tick(TICK);
        if (room.playing && this.n % SEND_EVERY === 0) room.broadcast();
        if (room.idle > ROOM_IDLE) this.rooms.delete(room.code);
      }
      if (!this.rooms.size) { clearInterval(this.loop); this.loop = null; }   // nothing to simulate: let the object sleep
    }, TICK * 1000);
  }

  fetch(req) {
    const address = req.headers.get('CF-Connecting-IP') || '';
    const open = this.addresses.get(address) || 0;
    if (address && open >= MAX_PER_ADDRESS) return new Response(null, { status: 429 });
    this.addresses.set(address, open + 1);
    const [client, socket] = Object.values(new WebSocketPair());
    socket.accept();
    let room = null, member = null, count = 0;
    const reset = setInterval(() => { count = 0; }, 1000);
    const send = data => { try { socket.send(JSON.stringify(data)); } catch {} };
    socket.addEventListener('message', ({ data: raw }) => {
      if (++count > MAX_PER_SECOND || typeof raw !== 'string' || raw.length > MAX_PAYLOAD) return;
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }
      if (!msg || typeof msg.t !== 'string') return;
      if (member) {
        if (msg.t === 'leave') {
          room.leave(member);
          if (!room.members.length) this.rooms.delete(room.code);
          room = member = null;
        }
        else room.handle(member, msg);
        return;
      }
      let target, result;
      if (msg.t === 'create') {
        if (!makeSpace(this.rooms, MAX_ROOMS)) return send({ t: 'error', text: 'The server is full.' });
        target = new Room(this.newCode());
        this.rooms.set(target.code, target);
        result = target.join(msg.name, send);
        this.startLoop();
      } else if (msg.t === 'join' || msg.t === 'rejoin') {
        target = this.rooms.get(typeof msg.code === 'string' ? msg.code.toUpperCase() : '');
        if (!target) return send({ t: 'error', text: 'No room with that code.', gone: msg.t === 'rejoin' });
        result = msg.t === 'join' ? target.join(msg.name, send) : target.rejoin(msg.token, send);
      } else return;
      if (result.error) return send({ t: 'error', text: result.error, gone: msg.t === 'rejoin' });
      room = target; member = result.member;
    });
    let gone = false;
    const release = () => {
      if (gone) return;
      gone = true;
      const left = this.addresses.get(address) - 1;
      if (left > 0) this.addresses.set(address, left); else this.addresses.delete(address);
    };
    socket.addEventListener('error', release);
    socket.addEventListener('close', () => {
      release();
      clearInterval(reset);
      if (member && member.send === send) room.drop(member);   // a newer connection may already have taken over this seat
    });
    return new Response(null, { status: 101, webSocket: client });
  }
}
