// one decoded source, from the first note through the menu.
// A user gesture unlocks AudioContext BEFORE any await. Playback starts only
// after every cinematic asset is ready. No silent wall-clock substitute.
// getOutputTimestamp maps the audio DEVICE clock onto performance.now():
// currentTime alone is ahead of what is heard by the output pipeline latency.
import { SongPlayer } from './song/songPlayer.js';
import { introThemeSong } from './introScore.js';
import { onSettingChange } from './settings/settings.js';

export const INTRO_THEME_GAIN = 0.82;
export const MENU_THEME_GAIN = 0.26;

/** Audio device time corresponding to a presentation time (milliseconds).
 * A zero timestamp before the device starts is not a usable clock. Fallback
 * subtracts reported output latency; it never substitutes a wall clock. */
export function audibleContextTime(context, presentationMs) {
  const stamp = context.getOutputTimestamp?.();
  if (stamp && stamp.performanceTime > 0 && Number.isFinite(stamp.contextTime)) {
    return stamp.contextTime + (presentationMs - stamp.performanceTime) / 1000;
  }
  return context.currentTime - Math.max(0, context.outputLatency ?? context.baseLatency ?? 0);
}

// ONE VOICE ON THE DOOR: the cinematic's theme keeps playing when the menu opens, so the menu adopts it instead of
// building a second player that its first click would start on top of it (the song twice).
let doorTheme = null;
export const claimDoorTheme = (theme) => { doorTheme = theme; };
export const takeDoorTheme = () => (doorTheme && !doorTheme.disposed ? doorTheme : null);

/** Session ownership belongs to the front door, NOT the cinematic DOM. */
export class IntroTheme {
  constructor({ makeContext, makePlayer = (context, destination) => new SongPlayer(context, destination), song = introThemeSong, subscribe = onSettingChange, now = () => performance.now(), readVolume = () => 1 } = {}) {
    this.makeContext = makeContext ?? (() => {
      const Ctor = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      return Ctor ? new Ctor({ latencyHint: 'playback' }) : null;
    });
    this.makePlayer = makePlayer;
    this.makeSong = song;
    this.subscribe = subscribe;
    this.now = now;
    this.readVolume = readVolume;
    this.context = null;
    this.player = null;
    this.source = null;
    this.gain = null;
    this.song = null;
    this.loading = null;
    this.startedAt = null;
    this.level = INTRO_THEME_GAIN;
    this.unsubscribe = null;
    this.disposed = false;
    this.lastTime = 0;
  }

  prepare() {
    if (this.loading) return this.loading;
    this.loading = this._prepare();
    return this.loading;
  }

  async _prepare() {
    try {
      if (this.disposed) return false;
      this.context = this.makeContext();
      if (!this.context) throw new Error('Web Audio is unavailable');
      this.gain = this.context.createGain();
      this.gain.gain.value = this.level;
      this.gain.connect(this.context.destination);
      this.player = this.makePlayer(this.context, this.gain);
      this.unsubscribe = this.subscribe((section, key) => {
        if (section === 'Controls' && key === 'MusicVolume') this.player?.resyncGain();
      });
      this.song = this.makeSong();
      if (!this.song?.events?.length) throw new Error('the theme has no notes');
      return true;
    } catch (error) {
      if (!this.disposed) console.warn('[intro] music unavailable:', error.message);
      return false;
    }
  }

  /** Must be called directly from a trusted click/key handler. */
  unlock() {
    if (this.disposed) return Promise.resolve(false);
    this.prepare();
    try {
      return Promise.resolve(this.context?.resume()).then(() => this.context?.state === 'running').catch(() => false);
    } catch { return Promise.resolve(false); }
  }

  start() {
    if (this.disposed || !this.song || !this.player || this.context?.state !== 'running') return false;
    if (this.source) return true;
    if (!this.player.play(this.song)) return false;
    this.source = this.player;
    this.startedAt = Number.isFinite(this.player._originTime) ? this.player._originTime : this.context.currentTime + 0.06;
    return true;
  }

  time(presentationMs = this.now()) {
    if (this.startedAt === null) return 0;
    if (!this.context) return this.lastTime;
    if (this.context.state !== 'running') return this.lastTime;
    const t = Math.max(0, audibleContextTime(this.context, presentationMs) - this.startedAt);
    this.lastTime = Math.max(this.lastTime, t);
    return this.lastTime;
  }

  setLevel(level, seconds = 0.9) {
    this.level = Math.max(0, Math.min(1, level));
    if (!this.gain || this.disposed) return;
    const param = this.gain.gain;
    const at = this.context.currentTime;
    const value = this.level * Math.max(0, Math.min(1, this.readVolume()));
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(at);
    else { const held = param.value; param.cancelScheduledValues(at); param.setValueAtTime(held, at); }
    param.linearRampToValueAtTime(value, at + Math.max(0.01, seconds));
  }

  async pause() {
    if (this.context?.state === 'running') {
      this.time();
      await this.context.suspend();
    }
  }

  /** Release the player and its notes, the graph, the context and the settings listener. */
  async dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.unsubscribe?.();
    this.unsubscribe = null;
    const player = this.player;
    this.player = null;
    this.source = null;
    try { player?.stop(); } catch { /* nothing sounding */ }
    this.gain?.disconnect();
    this.song = null;
    this.gain = null;
    const context = this.context;
    this.context = null;
    try { await context?.close(); } catch { /* already closed */ }
  }
}

// THE MP3 FALLBACK. When the player turns V2
// off, the menu plays the original recorded theme.mp3 through Web Audio decodeAudioData. Same interface
// as IntroTheme so ensureMusic() can swap one for the other without branching everywhere.
const THEME_MP3_URL = new URL('../assets/intro/theme.mp3', import.meta.url).href;
export class Mp3Theme {
  constructor({ level = INTRO_THEME_GAIN, subscribe = onSettingChange, now = () => performance.now(), readVolume = () => 1 } = {}) {
    this.subscribe = subscribe;
    this.now = now;
    this.readVolume = readVolume;
    this.context = null;
    this.gain = null;
    this.bufferSource = null;
    this.buffer = null;
    this.level = level;
    this.startedAt = null;
    this.lastTime = 0;
    this.loading = null;
    this.unsubscribe = null;
    this.disposed = false;
  }

  prepare() {
    if (this.loading) return this.loading;
    this.loading = this._prepare();
    return this.loading;
  }

  async _prepare() {
    try {
      if (this.disposed) return false;
      const Ctor = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!Ctor) throw new Error('Web Audio is unavailable');
      this.context = new Ctor({ latencyHint: 'playback' });
      this.gain = this.context.createGain();
      this.gain.gain.value = this.level * Math.max(0, Math.min(1, this.readVolume()));
      this.gain.connect(this.context.destination);
      this.unsubscribe = this.subscribe((section, key) => {
        if (section === 'Controls' && key === 'MusicVolume') this._syncGain();
      });
      const resp = await globalThis.fetch(THEME_MP3_URL);
      const ab = await resp.arrayBuffer();
      this.buffer = await this.context.decodeAudioData(ab);
      return true;
    } catch (error) {
      if (!this.disposed) console.warn('[intro] mp3 theme unavailable:', error.message);
      return false;
    }
  }

  unlock() {
    if (this.disposed) return Promise.resolve(false);
    this.prepare();
    try {
      return Promise.resolve(this.context?.resume()).then(() => this.context?.state === 'running').catch(() => false);
    } catch { return Promise.resolve(false); }
  }

  start() {
    if (this.disposed || !this.buffer || !this.context || this.context.state !== 'running') return false;
    if (this.bufferSource) return true;
    const src = this.context.createBufferSource();
    src.buffer = this.buffer;
    src.loop = true;
    src.connect(this.gain);
    src.start(0);
    this.bufferSource = src;
    this.startedAt = this.context.currentTime;
    return true;
  }

  time(presentationMs = this.now()) {
    if (this.startedAt === null) return 0;
    if (!this.context) return this.lastTime;
    if (this.context.state !== 'running') return this.lastTime;
    const t = Math.max(0, audibleContextTime(this.context, presentationMs) - this.startedAt);
    this.lastTime = Math.max(this.lastTime, t);
    return this.lastTime;
  }

  setLevel(level, seconds = 0.9) {
    this.level = Math.max(0, Math.min(1, level));
    if (!this.gain || this.disposed) return;
    const param = this.gain.gain;
    const at = this.context.currentTime;
    const value = this.level * Math.max(0, Math.min(1, this.readVolume()));
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(at);
    else { const held = param.value; param.cancelScheduledValues(at); param.setValueAtTime(held, at); }
    param.linearRampToValueAtTime(value, at + Math.max(0.01, seconds));
  }

  _syncGain() { this.setLevel(this.level, 0.12); }

  async dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.unsubscribe?.();
    this.unsubscribe = null;
    try { this.bufferSource?.stop(); } catch { /* nothing sounding */ }
    this.bufferSource = null;
    this.gain?.disconnect();
    this.gain = null;
    this.buffer = null;
    const context = this.context;
    this.context = null;
    try { await context?.close(); } catch { /* already closed */ }
  }
}
