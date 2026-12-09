// A piece built late must stand where the player moved it from its first frame, so its builder asks for a sweep the moment it appends.
// No imports of its own: the notice module sits on the quest herald's static path (test/ui/quest/guide3_herald.test.js), which must stay light.
// Nothing is placed until hudLayout has loaded and seated its sweep here, so the leaf is inert until then.
let placer = null;

/** hudLayout's: the sweep that marks and places every piece on the page. */
export function seatHudPlacer(fn) { placer = typeof fn === 'function' ? fn : null; }

/** A piece was just appended: put it where the player moved it, now. Never throws into its builder. */
export function placeHudPieces(doc) {
  if (!placer) return;
  try { placer(doc); } catch { /* the sheet's own place */ }
}
