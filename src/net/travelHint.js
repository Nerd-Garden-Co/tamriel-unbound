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
  return true;
}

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

/** @param {(() => boolean) | null} probe */
export function setJourneyProbe(probe) { journey = typeof probe === 'function' ? probe : null; }

export function journeyRunning() {
  try { return !!journey?.(); } catch { return false; }   // a probe that throws reads as no journey: the pose alone is judged
}
