// Keeps the local picture of a server-run round smooth: predicts your own walking
// and eases everyone else toward their latest position.
const SEND_EVERY = 0.15, SNAP = 2.5;
const ease = (from, to, k) => from + (to - from) * k;

export class OnlineView {
  constructor(net, movePlayer) {
    this.net = net;
    this.movePlayer = movePlayer;
    this.sent = '';
    this.since = 0;
    this.targets = new Map();
  }

  sendInput(input) {
    this.sent = `${input.x},${input.y}`;
    this.since = 0;
    this.net.send({ t: 'input', x: input.x, y: input.y });
  }

  stop() { this.sendInput({ x: 0, y: 0 }); }

  act(key, input) {
    this.sendInput(input);                 // position first, then the action
    this.net.send({ t: 'act', key });
  }

  step(state, me, input, dt) {
    this.since += dt;
    const moving = input.x || input.y;
    if (this.sent !== `${input.x},${input.y}` || (moving && this.since >= SEND_EVERY)) this.sendInput(input);
    this.movePlayer(state, me, input, dt);
    const k = Math.min(1, dt * 12);
    for (const thing of [...state.players, ...state.customers]) {
      const t = this.targets.get(thing.id);
      if (!t) continue;
      if (thing === me) {
        const off = Math.hypot(t.x - me.x, t.z - me.z);
        if (off > SNAP) { me.x = t.x; me.z = t.z; }
        else if (!moving) { me.x = ease(me.x, t.x, k / 3); me.z = ease(me.z, t.z, k / 3); }
      } else {
        thing.x = ease(thing.x, t.x, k);
        thing.z = ease(thing.z, t.z, k);
      }
    }
  }

  // Take everything from the server, but keep drawn positions so movement can be eased.
  merge(old, view, meId) {
    const drawn = new Map([...old.players, ...old.customers].map(t => [t.id, t]));
    this.targets.clear();
    for (const thing of [...view.players, ...view.customers]) {
      this.targets.set(thing.id, { x: thing.x, z: thing.z });
      const before = drawn.get(thing.id);
      if (!before) continue;
      thing.x = before.x; thing.z = before.z;
      if (thing.id === meId) { thing.facing = before.facing; thing.moving = before.moving; }   // predicted here
    }
    return view;
  }
}
