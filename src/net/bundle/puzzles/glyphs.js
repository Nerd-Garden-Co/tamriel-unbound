// @ts-check
// BUNDLE-P1 (the Ninefold Knot's cipher; bundle 05 primitives: the Daedric alphabet's letter names, Battlespire,
// era-safe; X and Y do not exist in the script, so no puzzle word uses them). The Beldam's Primer is this table.
export const GLYPHS = Object.freeze([
  ['A', 'Ayem'], ['B', 'Bedt'], ['C', 'Cess'], ['D', 'Doht'], ['E', 'Ekem'], ['F', 'Hefhed'], ['G', 'Geth'], ['H', 'Hekem'],
  ['I', 'Iya'], ['J', 'Jeb'], ['K', 'Koht'], ['L', 'Lyr'], ['M', 'Meht'], ['N', 'Neht'], ['O', 'Oht'], ['P', 'Payem'],
  ['Q', 'Quam'], ['R', 'Roht'], ['S', 'Seht'], ['T', 'Tayem'], ['U', 'Yoodt'], ['V', 'Vehk'], ['W', 'Web'], ['X', 'Xayah'],
  ['Y', 'Yahkem'], ['Z', 'Zyr'],
].map((r) => Object.freeze(r)));
export const FORBIDDEN = Object.freeze(['X', 'Y']);
/** A word the script can write: letters only, never X or Y. @param {string} word */
export const wordOk = (word) => /^[A-Z]+$/.test(word) && !FORBIDDEN.some((f) => word.includes(f));
/** A word as the glyph names a knot bears. @param {string} word @returns {string[]} */
export const glyphsOf = (word) => [...word].map((c) => GLYPHS.find((g) => g[0] === c)?.[1] ?? '?');
/** The Primer read back: glyph names to a word; an unknown name reads as '?'. @param {readonly string[]} names */
export const decode = (names) => names.map((n) => GLYPHS.find((g) => g[1] === n)?.[0] ?? '?').join('');
