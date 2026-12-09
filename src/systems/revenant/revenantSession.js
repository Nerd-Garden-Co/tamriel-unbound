// @ts-check
// THE SESSION CLOCK - a revenant's return is paced like RuneScape's random events: it may only come
// after a long UNBROKEN session (continuous input, no pause or menu idle), its weight rising with the session's length
// and never reaching a promise; one roll at most every few minutes; a stand (passed or failed) rests the clock. The clock
// is the character's (the app's storage under the character's id, the mirror's way), so a save, a load or a relog never
// resets it or rolls again - a relog inside the grace continues the session as if nothing happened. Online the server's
// clock is the authority when it has spoken (setRevenantRollAuthority; manifest/server.csv); until then this one stands.
import { REVENANT_TUNABLES as T, REVENANT_SESSION_PREF } from './revenantTunables.js';
import { revenantToReturn, REVENANT_STORE_PREFIX } from './revenant.js';
import { appStorage } from '../appStorage.js';
import { characterIdOf } from '../characterId.js';
import { getPref } from '../uiPrefs.js';
import { ownMinutes } from '../worldTick.js';

const MS_PER_MINUTE = 60000;
const SAVE_EVERY_MS = 5000;
const blank = () => ({ v: 1, startedAt: 0, lastInputAt: 0, activeMs: 0, pausedAt: 0, lastRollAt: 0, lastEventAt: 0, fails: /** @type {number[]} */ ([]) });
let _s = blank();
let _id = /** @type {string|null} */ (null);
let _savedAt = 0;
/** @type {null | ((ask: { wall: number }) => ({ eligible: boolean, weight?: number, token?: string|null } | null))} */
let _authority = null;
let _token = /** @type {string|null} */ (null);

const isNum = (v) => Number.isFinite(v);
const storeKey = (id) => `${REVENANT_STORE_PREFIX}session.${id}`;
const nowMinutes = () => { try { return Math.floor(ownMinutes()); } catch { return 0; } };
export const revenantSessionOn = () => getPref(REVENANT_SESSION_PREF) !== false;

function sanitize(raw) {
  const s = blank();
  if (!raw || typeof raw !== 'object') return s;
  for (const k of ['startedAt', 'lastInputAt', 'activeMs', 'pausedAt', 'lastRollAt', 'lastEventAt']) if (isNum(raw[k]) && raw[k] >= 0) s[k] = raw[k];
  s.fails = Array.isArray(raw.fails) ? raw.fails.filter((x) => isNum(x) && x > 0).slice(-64) : [];
  return s;
}
function persist(wall, { force = false } = {}) {
  if (!_id || (!force && wall - _savedAt < SAVE_EVERY_MS)) return;
  _savedAt = wall;
  try { appStorage()?.setItem(storeKey(_id), JSON.stringify(_s)); } catch { /* storage full or gone: the clock lives on in memory */ }
}
/** The character's clock, read once per character - a relog within the grace continues the session it left. */
export function sessionBind(player, wall = Date.now()) {
  const id = player ? characterIdOf(player) : null;
  if (!id || _id === id) return;
  let kept = null;
  try { const raw = appStorage()?.getItem(storeKey(id)); if (raw) kept = JSON.parse(raw); } catch { kept = null; }
  _s = sanitize(kept);
  _id = id;
  _savedAt = 0;
  if (_s.lastInputAt && wall - _s.lastInputAt > T['revenant.session.breakMs'] + T['revenant.session.graceMs']) restart(wall);
  else if (_s.startedAt) { _s.pausedAt = 0; _s.lastInputAt = wall; }   // the game was away: the span away never counts, the minutes played stand
}
function restart(wall) { _s.startedAt = wall; _s.activeMs = 0; _s.lastInputAt = wall; _s.pausedAt = 0; }

/** Input seen (a key, a pointer, a touch): the clock runs on; a gap past the break starts it over. Paused, nothing counts. */
export function sessionNoteInput(wall = Date.now()) {
  if (!_s.startedAt) { restart(wall); persist(wall, { force: true }); return; }
  const gap = wall - _s.lastInputAt;
  if (gap > T['revenant.session.breakMs']) restart(wall);
  else if (!_s.pausedAt && gap > 0) _s.activeMs += gap;
  _s.lastInputAt = wall;
  persist(wall);
}
/** A window up (the pause menu, a modal page): the clock stands still; a pause past the break is a break. */
export function sessionNoteWindow(up, wall = Date.now()) {
  if (up) { if (!_s.pausedAt) { _s.pausedAt = wall; persist(wall, { force: true }); } return; }
  if (!_s.pausedAt) return;
  const span = wall - _s.pausedAt;
  _s.pausedAt = 0;
  if (span > T['revenant.session.breakMs']) restart(wall); else _s.lastInputAt = wall;
  persist(wall, { force: true });
}
/** Unbroken active minutes so far (a pause's span and any idle past the break never count). */
export function sessionMinutes(wall = Date.now()) {
  if (!_s.startedAt) return 0;
  const gap = _s.pausedAt ? 0 : Math.max(0, Math.min(wall - _s.lastInputAt, T['revenant.session.breakMs']));
  return (_s.activeMs + gap) / MS_PER_MINUTE;
}
/** The eligibility curve: 0 under minMinutes, rising to 1 at fullMinutes, 0 within afterMinutes of the last stand. */
export function sessionWeightOf(minutes, sinceEventMinutes = Infinity) {
  const lo = T['revenant.session.minMinutes'], hi = T['revenant.session.fullMinutes'];
  if (sinceEventMinutes < T['revenant.session.afterMinutes']) return 0;
  if (!(minutes > lo)) return 0;
  const x = Math.min(1, (minutes - lo) / Math.max(1e-9, hi - lo));
  return Math.pow(x, T['revenant.session.curve']);
}
export function sessionWeight(wall = Date.now()) {
  const since = _s.lastEventAt ? (wall - _s.lastEventAt) / MS_PER_MINUTE : Infinity;
  return sessionWeightOf(sessionMinutes(wall), since);
}
/** One roll at most every checkMinutes - RuneScape's five-minute check. Answers whether this ask may roll. */
export function sessionMayRoll(wall = Date.now()) {
  if (_s.lastRollAt && wall - _s.lastRollAt < T['revenant.session.checkMinutes'] * MS_PER_MINUTE) return false;
  _s.lastRollAt = wall;
  persist(wall, { force: true });
  return true;
}
/** A stand asked (and answered, either way): the clock rests for afterMinutes. */
export function sessionNoteEvent(wall = Date.now()) { _s.lastEventAt = wall; persist(wall, { force: true }); }
/** A failed response, counted over the window. Answers the count. */
export function sessionNoteFail(wall = Date.now()) {
  _s.fails = sessionFailList(wall).concat(wall);
  persist(wall, { force: true });
  return _s.fails.length;
}
export function sessionFailList(wall = Date.now()) {
  const since = wall - T['revenant.fail.windowDays'] * 24 * 60 * MS_PER_MINUTE;
  return _s.fails.filter((at) => at > since);
}
export const sessionFails = (wall = Date.now()) => sessionFailList(wall).length;
/** The server ruleset's ladder for repeated fails: none, warn (staff see it), hold (its revenants held, staff told),
 *  review (a case for a human) - never a ban from here. */
export function escalationOf(fails) {
  const n = fails | 0;
  if (n >= T['revenant.fail.reviewAt']) return 'review';
  if (n >= T['revenant.fail.holdAt']) return 'hold';
  if (n >= T['revenant.fail.warnAt']) return 'warn';
  return 'none';
}
export const sessionHeld = (wall = Date.now()) => escalationOf(sessionFails(wall)) !== 'none' && escalationOf(sessionFails(wall)) !== 'warn';

/** Online: the server's roll (one per account on its clock) replaces this clock's when it has spoken. */
export function setRevenantRollAuthority(fn) { _authority = typeof fn === 'function' ? fn : null; }
/** The server's token for the stand claimed last (its ledger's key), or null offline. */
export const sessionRollToken = () => _token;

/** THE RETURN, PACED: the open-world encounter roll's question with the session in front of it. Off the switch, the
 *  law before (revenantToReturn alone). Answers the record claimed, or null. */
export function revenantReturnAsk(player, { now = nowMinutes(), wall = Date.now(), rolls = Math.random } = {}) {
  if (!revenantSessionOn()) return revenantToReturn(player, { now, rolls });
  sessionBind(player, wall);
  if (sessionHeld(wall)) return null;
  if (!sessionMayRoll(wall)) return null;
  const word = _authority?.({ wall }) ?? null;
  const w = word ? (word.eligible ? (isNum(word.weight) ? Math.max(0, Math.min(1, word.weight)) : 1) : 0) : sessionWeight(wall);
  if (!(w > 0) || rolls() >= w) return null;
  const r = revenantToReturn(player, { now, rolls });
  _token = r && word?.token ? String(word.token) : null;
  return r;
}

/** The input the clock listens to, wired once to the page (a leaf: no host line needed). */
const INPUT_EVENTS = ['keydown', 'pointerdown', 'pointermove', 'wheel', 'touchstart'];
let _installed = false;
export function installRevenantSessionInput(target = globalThis) {
  if (_installed || typeof target?.addEventListener !== 'function') return false;
  _installed = true;
  const on = () => sessionNoteInput(Date.now());
  for (const ev of INPUT_EVENTS) target.addEventListener(ev, on, { capture: true, passive: true });
  return true;
}
if (typeof window !== 'undefined' && typeof document !== 'undefined') installRevenantSessionInput(window);

/** Tests only. */
export function _resetRevenantSessionForTests() { _s = blank(); _id = null; _savedAt = 0; _authority = null; _token = null; }
export const _sessionStateForTests = () => JSON.parse(JSON.stringify(_s));
