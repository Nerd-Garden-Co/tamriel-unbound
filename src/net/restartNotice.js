// @ts-check
// THE REALM RESTART COUNTDOWN, as the client reads it. Staff post a restart notice (admin POST /ops/restart-notice) and
// tuo-server says each step as the server's own red line (frame type `red`, no id, no name - nothing a player can send):
// "The realm restarts in N minutes. <staff words>" at T-15, T-10, T-5 and T-1, and "The realm restart is called off."
// The live backend sends nothing structured, so the countdown is DERIVED from that line: the line's moment (when it was
// heard, the server says it at the step's own instant) plus its N minutes is the restart's ETA, counted down on this
// machine's clock, and re-anchored on each later step. No I/O, no DOM: test/net/restart_notice.test.js drives it.

/** The step line - the server's template (internal/room/hub/restart.go restartWord), whole-line and exact: `minute` only for 1. */
const STEP_RE = /^The realm restarts in (\d{1,2}) (minutes?)\.(?: ([\s\S]*))?$/;
/** The called-off line, whole-line and exact (restartCalledOff). */
const OFF_RE = /^The realm restart is called off\.$/;

/** The longest wait a notice may name, minutes (ops.RestartMinutesMax). */
export const RESTART_MINUTES_MAX = 60;
/** The staff's words are bounded as the admin route bounds them. */
export const RESTART_MESSAGE_MAX = 200;
/** Remaining time under which the banner turns amber, and red, ms. */
export const AMBER_UNDER_MS = 300_000;
export const RED_UNDER_MS = 60_000;
/** The checkpoints asked before the drop: this long before the ETA, ms. */
export const CHECKPOINT_AT_MS = Object.freeze([60_000, 10_000]);
/** A notice whose ETA passed stays up this long (the deploy may slip) and then goes, ms. */
export const RESTART_GRACE_MS = 300_000;
/** The "called off" word stays this long, ms. */
export const CALLED_OFF_SHOW_MS = 6_000;
/** The same step heard again inside this long is one step heard on a second link, ms. */
const SAME_STEP_MS = 3_000;

/**
 * A red line as a restart word: `{kind:'step', minutes, message, etaMs}` (ETA = `atMs` + minutes), `{kind:'off'}`, or null
 * for any other line (a line that merely contains such words, a number out of bounds, the wrong plural).
 * @param {unknown} text @param {number} atMs the moment the line was heard
 */
export function parseRestartLine(text, atMs) {
  if (typeof text !== 'string' || !Number.isFinite(atMs)) return null;
  const s = text.trim();
  if (OFF_RE.test(s)) return { kind: 'off' };
  const m = STEP_RE.exec(s);
  if (!m) return null;
  const minutes = Number(m[1]);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > RESTART_MINUTES_MAX) return null;
  if ((minutes === 1) !== (m[2] === 'minute')) return null;
  return { kind: 'step', minutes, message: (m[3] ?? '').slice(0, RESTART_MESSAGE_MAX), etaMs: atMs + minutes * 60_000 };
}

/** The tone for `remainingMs`: calm, amber under 5 minutes, red under 1. @param {number} remainingMs */
export const toneOf = (remainingMs) => (remainingMs < RED_UNDER_MS ? 'red' : remainingMs < AMBER_UNDER_MS ? 'amber' : 'calm');

/** `mm:ss` for a span, rounded UP to the second (04:32), never negative. @param {number} ms */
export function clockText(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * The countdown's state machine. `hear` takes the red lines the session delivers (`{text}`), `tick` is called about once
 * a second (it fires the checkpoints and ends a notice past its grace), `state` is read by the banner.
 * @param {{ now?: () => number, onCheckpoint?: ((atMs: number) => void)|null }} [o]
 */
export function createRestartCountdown({ now = () => Date.now(), onCheckpoint = null } = {}) {
  /** @type {number|null} */ let etaMs = null;
  let message = '';
  let offUntil = 0;
  let lastMinutes = 0;
  let lastAt = -Infinity;
  /** @type {Set<number>} */ const fired = new Set();
  const remaining = () => (etaMs == null ? 0 : etaMs - now());
  const live = () => etaMs != null && remaining() > -RESTART_GRACE_MS;
  return {
    /** @param {{text?: unknown}|null|undefined} line @returns {boolean} whether the line was a restart word */
    hear(line) {
      const w = parseRestartLine(line?.text, now());
      if (!w) return false;
      if (w.kind === 'off') {
        if (etaMs != null) { etaMs = null; message = ''; fired.clear(); offUntil = now() + CALLED_OFF_SHOW_MS; }
        return true;
      }
      offUntil = 0;
      if (etaMs != null && w.minutes === lastMinutes && now() - lastAt <= SAME_STEP_MS) { message = w.message || message; return true; }
      lastMinutes = w.minutes; lastAt = now();
      etaMs = w.etaMs; message = w.message;
      for (const th of [...fired]) if (remaining() > th) fired.delete(th);   // a re-anchor puts the checkpoints still ahead back
      return true;
    },
    /** @returns {{active: boolean, etaMs: number|null, remainingMs: number, tone: 'calm'|'amber'|'red', message: string, calledOff: boolean}} */
    get state() {
      const on = live();
      const rem = on ? remaining() : 0;
      return { active: on, etaMs: on ? etaMs : null, remainingMs: on ? Math.max(0, rem) : 0, tone: on ? toneOf(rem) : 'calm', message: on ? message : '', calledOff: !on && now() < offUntil };
    },
    /** Fire the 60 s and 10 s checkpoints once each, and let a notice past its grace go. */
    tick() {
      if (etaMs != null && !live()) { etaMs = null; message = ''; fired.clear(); }
      if (etaMs != null) {
        for (const th of CHECKPOINT_AT_MS) {
          if (remaining() <= th && !fired.has(th)) { fired.add(th); try { onCheckpoint?.(now()); } catch { /* a refused checkpoint is the next one's */ } }
        }
      }
      return this.state;
    },
    /** The server is back: the countdown is over. */
    clear() { etaMs = null; message = ''; offUntil = 0; fired.clear(); },
  };
}
