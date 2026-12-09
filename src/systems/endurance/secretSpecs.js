// @ts-check
// ER-3 (design "Example secret specs", launch set of twelve - ENDURANCE-PLAN default 6): the PUBLIC face of each spec,
// which is all the client ever carries - its name, the profile the registry declares it by once it exists, the
// legendary trait it grants (ER-1's ids; none for the four of ER-3's own and for Thunderhoof), and which breadcrumb
// book carries its first clue. The formula - the conditions, the probability, the twist - is a server row only; the
// count of its conditions reaches a player through the registry reading and nothing else. The eight named specs are
// the design's; the four after them are ER-3's defaults for the owner to rename (Open questions).
export const SPEC_IDS = Object.freeze(['saltwind', 'ironhide', 'nightwalker', 'stonefoot', 'frostmane', 'oxback', 'thunderhoof', 'great-mule', 'marshlight', 'oakheart', 'fordwarden', 'duneshadow']);
export const BREADCRUMB_SOURCES = Object.freeze(['stud-book', 'song', 'carving']);
/** The breadcrumb books' mapping ids: one per spec, in SPEC_IDS order, no classic or port book's. */
export const BREADCRUMB_BOOK_BASE = 798761001;

/** @typedef {{ id: string, name: string, trait: string|null, profile: { mins: Readonly<Record<string, number>>, frame: string|null, amble: boolean, flags: readonly string[] }, breadcrumb: { source: string, bookId: number } }} SpecRow */
const row = (i, id, name, trait, mins, frame, amble, flags, source) => Object.freeze({ id, name, trait, profile: Object.freeze({ mins: Object.freeze(mins), frame, amble, flags: Object.freeze(flags) }), breadcrumb: Object.freeze({ source, bookId: BREADCRUMB_BOOK_BASE + i }) });

/** @type {readonly SpecRow[]} */
export const SPECS = Object.freeze([
  row(0, 'saltwind', 'Saltwind', 'sun-coat', { recovery: 90 }, 'light', false, ['heat-immune'], 'carving'),
  row(1, 'ironhide', 'Ironhide', 'lion-heart', { power: 85, hardiness: 85 }, 'heavy', false, [], 'stud-book'),
  row(2, 'nightwalker', 'Nightwalker', 'ghost', { wit: 70 }, null, true, ['night-eyes'], 'song'),
  row(3, 'stonefoot', 'Stonefoot', 'leaper', { handling: 85, soundness: 85 }, null, false, [], 'carving'),
  row(4, 'frostmane', 'Frostmane', 'frost-step', { stamina: 85 }, null, false, ['cold-immune'], 'song'),
  row(5, 'oxback', 'Oxback', 'bearer', { power: 90 }, null, false, ['carry-x2'], 'stud-book'),
  row(6, 'thunderhoof', 'Thunderhoof', null, { topSpeed: 90, acceleration: 90 }, null, false, ['fire-blood'], 'song'),
  row(7, 'great-mule', 'The Great Mule', 'tireless', { hardiness: 90, soundness: 90 }, null, false, ['sterile'], 'stud-book'),
  row(8, 'marshlight', 'Marshlight', null, { recovery: 80, hardiness: 70 }, null, false, ['mud-walker'], 'carving'),
  row(9, 'oakheart', 'Oakheart', null, { handling: 80, wit: 80 }, null, false, [], 'song'),
  row(10, 'fordwarden', 'Fordwarden', null, { heart: 85, courage: 75 }, null, false, ['swimmer'], 'stud-book'),
  row(11, 'duneshadow', 'Duneshadow', null, { topSpeed: 80, wit: 75 }, 'light', false, ['sterile'], 'carving'),
]);

/** @param {string} id */
export const specById = (id) => SPECS.find((s) => s.id === id) ?? null;

/**
 * Whether a horse the server says IS the spec still shows the spec's profile - the registry declares a spec on the
 * server's word, and this is the certificate's check that the profile holds (a Saltwind without Recovery 90 is a
 * forged certificate's tell).
 * @param {SpecRow} spec @param {{ potential?: Record<string, number>, frame?: string, amble?: string }} h
 */
export function profileHolds(spec, h) {
  for (const [k, min] of Object.entries(spec.profile.mins)) { const v = h.potential?.[k]; if (!(Number.isFinite(v) && /** @type {number} */ (v) >= min)) return false; }
  if (spec.profile.frame && h.frame !== spec.profile.frame) return false;
  if (spec.profile.amble && h.amble !== 'natural') return false;
  return true;
}
