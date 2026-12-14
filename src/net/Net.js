// Connection to the game server, with automatic return to a seat after a drop.
const KEY = 'tavern-seat';
const store = {
  get() { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } },
  set(v) { try { v ? sessionStorage.setItem(KEY, JSON.stringify(v)) : sessionStorage.removeItem(KEY); } catch { /* storage blocked: no reconnect after reload */ } },
};

export const defaultServer = () => location.protocol.startsWith('http') ? location.host : '';
const url = server => /^wss?:\/\//.test(server) ? server : (location.protocol === 'https:' ? 'wss://' : 'ws://') + server;

export class Net {
  constructor(onMessage, onStatus) {
    this.onMessage = onMessage;
    this.onStatus = onStatus;
    this.socket = null;
    this.seat = null;
    this.tries = 0;
  }

  get savedSeat() { return store.get(); }

  connect(server, hello) {
    this.close();
    this.server = server;
    let socket;
    try { socket = new WebSocket(url(server)); }
    catch { return this.onStatus('That server address is not valid.'); }
    this.socket = socket;
    socket.onopen = () => { this.tries = 0; this.send(hello); };
    socket.onmessage = e => {
      const msg = JSON.parse(e.data);
      if (msg.t === 'joined') { this.seat = { server, code: msg.code, token: msg.token }; store.set(this.seat); this.onStatus(''); }
      if (msg.gone) { this.seat = null; store.set(null); }
      this.onMessage(msg);
    };
    socket.onclose = () => {
      if (this.socket !== socket) return;
      this.socket = null;
      if (!this.seat) return this.onStatus('Cannot reach the server.');
      if (++this.tries > 20) { this.seat = null; store.set(null); return this.onMessage({ t: 'error', text: 'Connection lost.', gone: true }); }
      this.onStatus('Reconnecting…');
      this.retry = setTimeout(() => this.connect(this.seat.server, { t: 'rejoin', ...this.seat }), 1500);
    };
  }

  send(msg) { if (this.socket?.readyState === 1) this.socket.send(JSON.stringify(msg)); }

  close() {
    clearTimeout(this.retry);
    const socket = this.socket;
    this.socket = null;
    socket?.close();
  }

  leave() { this.send({ t: 'leave' }); this.seat = null; store.set(null); this.close(); }
}
