// @ts-check
// The Go session notices a relocation by itself (its pose parts from the row the server keeps), but not the law the
// server should judge the move by, nor that a walked journey is still running and its lag is no relocation yet. The
// arms say those here, in a module of their own so an arm that holds no session (the respawn's carve) still can.

export const TRAVEL_KIND = Object.freeze({ RESYNC: 1, LOAD: 2, JOURNEY: 3, TAXI: 4, RECALL: 5, GUILD: 6, RESPAWN: 7, NEAR: 8, STAFF: 9, SYSTEM: 10 });
// a start marker near its pixel's edge, or the settle after a landing, may stand the traveller one pixel over
export const TRAVEL_HINT_PX = 1;

/** @type {{ kind: number, x: number, y: number, at: number } | null} */
let said = null;
// a rise hinted and never landed (a failed teleport) must not force a word onto a later pose that happens to stand there
const RISE_HINT_MS = 120000;
/** @type {(() => boolean) | null} */
let journey = null;

/** @param {keyof typeof TRAVEL_KIND} kind  @param {{x: number, y: number}} pixel */
export function hintTravel(kind, pixel) {
  const k = TRAVEL_KIND[kind];
  if (!k || !Number.isInteger(pixel?.x) || !Number.isInteger(pixel?.y)) return false;   // never a throw: the arms call this mid-respawn, and a word lost only makes the travel a plain resync
  said = { kind: k, x: pixel.x, y: pixel.y, at: Date.now() };
  if (k === TRAVEL_KIND.RESPAWN) rise = { at: Date.now(), answeredAt: null, alive: false };
  return true;
}

// THE RISE IN FLIGHT: from the respawn's hint until the server answers its RESPAWN word and stands the row alive. The
// server holds the row dead until then, so a hello's 0 or a row born at 0 is the old death, never a new one.
/** @type {{ at: number, answeredAt: number | null, alive: boolean } | null} */
let rise = null;
const RISE_ANSWER_GRACE_MS = 3000;   // after the receipt: the re-stood row is born at the book's 0 and revived by the sheet a tick later
/** Whether a rise is in flight: hinted, not yet answered with a living row, and not stale. */
export function riseInFlight(now = Date.now()) {
  const r = rise;
  if (!r || r.alive || now - r.at > RISE_HINT_MS) return false;
  return r.answeredAt == null || now - r.answeredAt <= RISE_ANSWER_GRACE_MS;
}
/** The server answered the RESPAWN word (served or refused, both revive the dead row). */
export function riseAnswered(now = Date.now()) { if (rise && rise.answeredAt == null) rise.answeredAt = now; }
/** My own row stood alive after the rise: the next 0 is a death again. */
export function riseSawLife() { if (rise) rise.alive = true; }

/** @param {{x: number, y: number}} pixel */
export function takeTravelHint(pixel) {
  const h = said;
  said = null;   // spent whatever it names: a hint whose jump never needed a travel must not name a later one
  if (!h || Math.abs(h.x - pixel.x) > TRAVEL_HINT_PX || Math.abs(h.y - pixel.y) > TRAVEL_HINT_PX) return null;
  return h.kind;
}

/** Whether a rise (RESPAWN) is hinted for this pixel and still fresh: it needs its word whatever the gap to the row. @param {{x: number, y: number}} pixel */
export function riseHinted(pixel) {
  const h = said;
  return !!h && h.kind === TRAVEL_KIND.RESPAWN && Date.now() - h.at <= RISE_HINT_MS && Math.abs(h.x - pixel.x) <= TRAVEL_HINT_PX && Math.abs(h.y - pixel.y) <= TRAVEL_HINT_PX;
}

// a jump that failed and left the body to a set-down moves no pose the server would call a relocation, so nothing spends
// the word before it can name the next move that lands within TRAVEL_HINT_PX
export function clearTravelHint() { said = null; }

// the session's own end of a rise (tests, a character switch): nothing of it outlives the page's death
export function clearRise() { rise = null; }

/** @param {(() => boolean) | null} probe */
export function setJourneyProbe(probe) { journey = typeof probe === 'function' ? probe : null; }

export function journeyRunning() {
  try { return !!journey?.(); } catch { return false; }   // a probe that throws reads as no journey: the pose alone is judged
}
