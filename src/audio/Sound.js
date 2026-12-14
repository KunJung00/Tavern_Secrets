// All sound is synthesised, so the game stays a single file with nothing to download.
export class Sound {
  constructor(volumes) {
    this.volumes = volumes;             // { sfx, music } 0..1, shared with the settings screen
    this.ctx = null;
    this.beat = 0;
    this.seen = null;
  }

  // Browsers only allow audio after a key press or click.
  unlock() {
    if (this.ctx) return void this.ctx.resume?.();
    const Ctx = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.sfx = this.ctx.createGain(); this.music = this.ctx.createGain();
    this.sfx.connect(this.ctx.destination); this.music.connect(this.ctx.destination);
    this.apply();
    this.timer = setInterval(() => this.playMusic(), 420);
  }

  apply() {
    if (!this.ctx) return;
    this.sfx.gain.value = this.volumes.sfx * 0.5;
    this.music.gain.value = this.volumes.music * 0.16;
  }

  tone(freq, start, length, type = 'triangle', out = this.sfx, level = 0.5) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + start, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(level, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(g); g.connect(out);
    o.start(t); o.stop(t + length + 0.05);
  }

  play(name) {
    const notes = {
      good: [[660, 0], [880, 0.09]], bad: [[220, 0], [165, 0.12]], info: [[520, 0]], event: [[392, 0], [392, 0.16], [587, 0.32]],
      pickup: [[440, 0]], drop: [[300, 0]], guest: [[784, 0], [587, 0.11]], ready: [[988, 0], [1319, 0.1]],
    }[name];
    for (const [f, at] of notes ?? []) this.tone(f, at, 0.18);
  }

  playMusic() {
    if (!this.volumes.music || !this.seen) return;
    const tune = [294, 0, 370, 440, 0, 370, 494, 440, 392, 0, 330, 370, 0, 294, 330, 0];
    const note = tune[this.beat % tune.length];
    if (note) this.tone(note, 0, 0.5, 'sine', this.music);
    if (this.beat % 4 === 0) this.tone([147, 196, 165, 147][Math.floor(this.beat / 4) % 4], 0, 1.4, 'triangle', this.music);
    this.beat++;
  }

  // Compare with the last frame, so it works the same for local and online rounds.
  watch(state, me) {
    if (!state) { this.seen = null; return; }
    const now = {
      carry: me.carry?.id ?? null,
      ready: state.stations.filter(s => s.ready).length,
      guests: state.customers.length,
    };
    const before = this.seen;
    this.seen = now;
    if (!before) return;
    if (now.carry !== before.carry) this.play(now.carry ? 'pickup' : 'drop');
    if (now.ready > before.ready) this.play('ready');
    if (now.guests > before.guests) this.play('guest');
  }
}
