// Serves the built game and hosts online rooms. `npm run build` first, then `npm start`.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomInt } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import { Room, makeSpace } from './room.js';

const TICK = 1 / 30, SEND_EVERY = 2;              // simulate at 30 Hz, send at 15 Hz
const MAX_ROOMS = 100, MAX_PER_SECOND = 80, ROOM_IDLE = 90;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

export function serve({ port = 8080, page = new URL('../dist/tavern-secrets.html', import.meta.url), stateOptions = {} } = {}) {
  const rooms = new Map();
  const http = createServer(async (req, res) => {
    if (req.url === '/favicon.ico') { res.statusCode = 204; return res.end(); }
    if (req.url.split('?')[0] !== '/') { res.statusCode = 404; return res.end(); }
    try { res.setHeader('content-type', 'text/html; charset=utf-8'); res.end(await readFile(page)); }
    catch { res.statusCode = 500; res.end('Run "npm run build" first.'); }
  });
  const wss = new WebSocketServer({ server: http, maxPayload: 1024, perMessageDeflate: true });

  const newCode = () => {
    let code;
    do code = Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (rooms.has(code));
    return code;
  };

  wss.on('connection', socket => {
    let room = null, member = null, count = 0;
    const reset = setInterval(() => { count = 0; }, 1000);
    const send = data => { if (socket.readyState === 1 && socket.bufferedAmount < 1e6) socket.send(JSON.stringify(data)); };
    socket.on('message', raw => {
      if (++count > MAX_PER_SECOND) return;
      let msg;
      try { msg = JSON.parse(raw); } catch { return; }
      if (!msg || typeof msg.t !== 'string') return;
      if (member) {
        if (msg.t === 'leave') {
          room.leave(member);
          if (!room.members.length) rooms.delete(room.code);
          room = member = null;
        }
        else room.handle(member, msg);
        return;
      }
      let target, result;
      if (msg.t === 'create') {
        if (!makeSpace(rooms, MAX_ROOMS)) return send({ t: 'error', text: 'The server is full.' });
        target = new Room(newCode(), stateOptions);
        rooms.set(target.code, target);
        result = target.join(msg.name, send);
      } else if (msg.t === 'join' || msg.t === 'rejoin') {
        target = rooms.get(typeof msg.code === 'string' ? msg.code.toUpperCase() : '');
        if (!target) return send({ t: 'error', text: 'No room with that code.', gone: msg.t === 'rejoin' });
        result = msg.t === 'join' ? target.join(msg.name, send) : target.rejoin(msg.token, send);
      } else return;
      if (result.error) return send({ t: 'error', text: result.error, gone: msg.t === 'rejoin' });
      room = target; member = result.member;
    });
    socket.on('error', () => {});
    socket.on('close', () => {
      clearInterval(reset);
      // A newer connection may already have taken over this seat.
      if (member && member.send === send) room.drop(member);
    });
  });

  let n = 0;
  const loop = setInterval(() => {
    n++;
    for (const room of rooms.values()) {
      room.tick(TICK);
      if (room.playing && n % SEND_EVERY === 0) room.broadcast();
      if (room.idle > ROOM_IDLE) rooms.delete(room.code);
    }
  }, TICK * 1000);

  const close = () => new Promise(done => { clearInterval(loop); for (const s of wss.clients) s.terminate(); wss.close(() => http.close(done)); });
  return new Promise(ready => http.listen(port, () => ready({ port: http.address().port, rooms, close })));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { port } = await serve({ port: Number(process.env.PORT) || 8080 });
  console.log(`Tavern Secrets server on http://localhost:${port}`);
}
