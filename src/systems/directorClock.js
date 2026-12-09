// DIRECTOR: THE ONE CLOCK SEAM EVERY HOST'S FRAME READS. A host's frame pays `min(0.1, (now - last) / 1000)` of
// wall time - capped, never scrubbed, never reproducible. The video studio needs the opposite: a clock IT owns, where a
// frame is exactly 1/fps and a take of N frames is N frames whatever the machine did. So the hosts ask this module for
// their dt instead of computing it, and this module answers the wall law unless the director (src/dev/director/, a
// dev-only door) has taken the clock. Taken, a frame costs one owed step; with none owed the frame is HELD - the gate
// in systems/frameCap.js re-arms and draws nothing, as the Frame Rate Cap holds a frame - so nothing moves between
// two `clock.step` calls and no frame is drawn that the studio did not ask for. Pure over its two numbers.

/** The hosts' law: a frame never pays more than this of wall time (the mod's own 0.1 s clamp). */
export const WALL_DT_CAP_S = 0.1;

let _fixedDt = 0;   // seconds a stepped frame pays while the director holds the clock; 0 = the wall law
let _owed = 0;      // frames the director has asked for and the hosts have not yet drawn

/** Today's law, unchanged: the capped wall seconds since the last frame. */
export function wallDt(now, last) { return Math.min(WALL_DT_CAP_S, (now - last) / 1000); }

/** The frame's dt: the wall law, or the fixed step while the director holds the clock (one owed frame consumed). */
export function frameDt(now, last) {
  if (!_fixedDt) return wallDt(now, last);
  if (_owed > 0) _owed--;
  return _fixedDt;
}

/** Is the next frame held back? True only while the director holds the clock and owes no step - asked by the frame
 *  gate before the frame begins, so a held frame stamps nothing and draws nothing. */
export function directorHolds() { return _fixedDt > 0 && _owed <= 0; }

/** The director takes the clock at `fps` frames a second (0 or less gives it back). Owed frames are forgotten. */
export function holdFixed(fps) { _fixedDt = Number.isFinite(fps) && fps > 0 ? 1 / fps : 0; _owed = 0; }
/** The wall law again. */
export function releaseClock() { _fixedDt = 0; _owed = 0; }
/** The director asks for `n` more frames. */
export function oweFrames(n) { _owed += Math.max(0, Math.floor(Number(n) || 0)); }

export const clockHeld = () => _fixedDt > 0;
export const fixedDt = () => _fixedDt;
export const framesOwed = () => _owed;
export function _resetDirectorClock() { _fixedDt = 0; _owed = 0; }
