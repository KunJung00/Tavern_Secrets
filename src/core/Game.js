import { THREE, free } from '../world/assets.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildWorld } from '../world/TavernWorld.js';
import { CameraController } from '../world/CameraController.js';
import { createCharacter, animate, setHeld } from '../entities/Character.js';
import { createState } from './GameState.js';
import { assignObjectives } from '../systems/ObjectiveSystem.js';
import { Effects } from '../world/Effects.js';
import { updateRound } from '../systems/RoundSystem.js';
import { movePlayer } from '../systems/MovementSystem.js';
import { OnlineView } from '../net/OnlineView.js';
import { findInteraction } from '../systems/InteractionSystem.js';
import { GameHUD } from '../ui/GameHUD.js';
import { showScreen, showResults } from '../ui/Screens.js';
import { Sound } from '../audio/Sound.js';
import { loadSettings } from '../ui/Settings.js';
import { hint } from '../ui/Tutorial.js';
import { heightAt } from './layout.js';

const KEYS = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };

export class Game {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#171628');
    const pmrem = new THREE.PMREMGenerator(this.renderer);   // soft reflections, so iron and bronze read as metal
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.16;
    pmrem.dispose();
    this.setDark = buildWorld(this.scene);
    this.effects = new Effects(this.scene);
    this.view = new CameraController();
    this.settings = loadSettings();
    this.sound = new Sound(this.settings);
    // Gold ring under whatever E would act on.
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd45e', transparent: true, opacity: 0.85, depthTest: false }));
    this.ring.visible = false; this.ring.renderOrder = 2; this.scene.add(this.ring);
    for (const type of ['keydown', 'pointerdown']) addEventListener(type, () => this.sound.unlock());
    this.hud = new GameHUD();
    this.characters = new Map();
    this.held = new Set();
    this.state = null;
    this.me = 'p1';              // the player this screen belongs to
    this.paused = false;
    this.online = null;          // set while the server runs the round
    this.time = 0;
    this.resize();
    addEventListener('resize', () => this.resize());
    addEventListener('keydown', e => this.onKey(e));
    addEventListener('keyup', e => this.held.delete(e.code));
    addEventListener('blur', () => { this.held.clear(); this.online?.stop(); });
  }

  resize() {
    this.renderer.setSize(innerWidth, innerHeight);
    // Leave room for the order list so it does not cover the storage room.
    this.view.resize(innerWidth, innerHeight, 20, 50, innerWidth >= 900 ? 170 : 0);
  }

  applySettings() {
    this.sound.apply();
    if (this.renderer.shadowMap.enabled !== this.settings.shadows) {
      this.renderer.shadowMap.enabled = this.settings.shadows;
      this.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
    }
  }

  start(options) {
    this.online = null;
    const state = createState(options);
    assignObjectives(state);
    this.begin(state, 'p1');
  }

  // A round simulated elsewhere: `view` is what the server lets this player know.
  joinOnline(net, view, me) {
    this.online = new OnlineView(net, movePlayer);
    this.begin(view, me);
  }

  begin(state, me) {
    this.state = state;
    this.me = this.hud.me = me;
    this.effects.clear();
    this.removeCharacters();
    this.hud.clear();
    this.held.clear();
    this.paused = false;
    showScreen(null);
    globalThis.GameAnalytics?.start({ mode: this.online ? 'online' : 'solo' });
  }

  quit() { globalThis.GameAnalytics?.end('quit'); this.online = null; this.effects.clear(); this.setDark(false); this.removeCharacters(); this.state = null; this.hud.clear(); showScreen('menu'); }

  removeCharacter(key) {
    const { root } = this.characters.get(key);
    this.scene.remove(root); free(root);
    this.characters.delete(key);
  }

  removeCharacters() { for (const key of this.characters.keys()) this.removeCharacter(key); }

  togglePause(force) {
    if (!this.state || this.state.phase === 'over') return;
    this.paused = force ?? !this.paused;
    this.held.clear();
    this.online?.stop();
    document.getElementById('pause-title').textContent = this.online ? 'Menu (the round keeps going)' : 'Paused';
    showScreen(this.paused ? 'pause' : null);
  }

  onKey(e) {
    if (e.code === 'Escape') return this.togglePause();
    if (!this.state || this.paused || this.state.phase === 'over') return;
    if (KEYS[e.code]) { this.held.add(e.code); e.preventDefault(); }
    if (e.code === 'KeyR' && !e.repeat && !e.ctrlKey && !e.metaKey) this.hud.toggleBook();
    if (e.code === 'KeyQ' && !e.repeat) this.hud.toggleMission();
    if (e.code === 'KeyE' && !e.repeat) this.interact();
  }

  interact() {
    const action = findInteraction(this.state, this.player());
    if (!action?.run) return;
    if (this.online) this.online.act(action.key, this.input()); else action.run();
  }

  player() { return this.state.players.find(p => p.id === this.me); }

  input() {
    let x = 0, y = 0;
    for (const code of this.held) { x += KEYS[code][0]; y += KEYS[code][1]; }
    return { x: Math.sign(x), y: Math.sign(y) };
  }

  character(key, kind) {
    let ch = this.characters.get(key);
    if (!ch) { ch = createCharacter(kind); this.characters.set(key, ch); this.scene.add(ch.root); }
    return ch;
  }

  sync() {
    const state = this.state, alive = new Set();
    this.setDark(state.event?.type === 'outage');
    this.effects.update(state);
    for (const [n, p] of state.players.entries()) {
      const ch = this.character(p.id, n ? 'bot' + n : 'player'); alive.add(p.id);
      // A short working gesture whenever something changes in their hands or they earn points.
      const doing = `${p.carry?.id} ${p.score}`;
      if (ch.doing !== undefined && ch.doing !== doing) ch.workUntil = this.time + 0.45;
      ch.doing = doing;
      setHeld(ch, p.carry);
      animate(ch, p, p.moving && !this.paused ? 'walk' : this.time < ch.workUntil ? 'work' : 'idle', this.time);
    }
    for (const c of state.customers) {
      const key = 'c' + c.id, ch = this.character(key, c.kind); alive.add(key);
      const mode = c.brawling ? 'fight' : c.mode === 'arriving' || c.mode === 'leaving' ? 'walk' : c.mode === 'drinking' ? 'drink' : 'sit';
      setHeld(ch, c.mode === 'drinking' ? { id: c.order } : null);
      animate(ch, c, mode, this.time);
    }
    for (const key of this.characters.keys()) if (!alive.has(key)) this.removeCharacter(key);
  }

  // Advance the simulation; split from rendering so tests can step it.
  step(dt) {
    if (!this.state || this.state.phase === 'over') return;
    if (this.online) {                       // the menu overlay does not stop a shared round
      this.time += dt;
      this.online.step(this.state, this.player(), this.input(), dt);
    } else {
      if (this.paused) return;
      this.time += dt;
      updateRound(this.state, this.input(), dt);
    }
    for (const m of this.state.messages.splice(0)) this.message(m);
    if (this.state.phase === 'over') this.finish(this.state);
  }

  message(m) {
    this.hud.toast(m);
    if (!m.to || m.to === this.me) this.sound.play(m.kind);
  }

  // A new picture from the server.
  receive(view, me) {
    if (!this.online || !this.state) return;
    const wasOver = this.state.phase === 'over';
    this.state = this.online.merge(this.state, view, me);
    for (const m of view.messages) this.message(m);
    if (view.phase === 'over' && !wasOver) { this.paused = false; this.finish(view); }
  }

  finish(state) { globalThis.GameAnalytics?.end('finished'); showResults(state); }

  render() {
    if (this.state) {
      this.sync();
      const me = this.player(), target = this.state.phase === 'over' ? null : findInteraction(this.state, me);
      this.hud.update(this.state, target, (x, y, z) => this.view.toScreen(x, y, z, innerWidth, innerHeight),
        this.settings.hints ? hint(this.state, me) : '');
      this.sound.watch(this.state, me);
      this.ring.visible = !!target?.run;
      if (this.ring.visible) this.ring.position.set(target.x, heightAt(target.x, target.z) + 0.08, target.z);
    } else { this.ring.visible = false; this.sound.watch(null); }
    this.renderer.render(this.scene, this.view.camera);
  }
}
