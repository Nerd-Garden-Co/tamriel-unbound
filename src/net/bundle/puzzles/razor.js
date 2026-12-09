// @ts-check
// BUNDLE-P1 (bundle 05 "The Open Lists - The Razor's Ledger"; PUZZLES-DESIGN.md section 5 row 2): five fighters,
// five banners (the orders' devices), five brackets, five sworn ambitions; the grid drawn so the courier (sworn by
// REVOLUTION and fighting as a NEWCOMER) is one fighter; the testimonies drawn from the clue atoms of the true grid
// until the search finds one solution, then cut to the minimal set (razorSearch.js); the courier named before the
// bout. Right: the knockdown bout and the undercroft; wrong: that order's NPCs refuse contracts, the message gets
// through, one more sabotage target in the next Dagon objective. Pure; the grid and the courier are the server's.
import { tune } from './puzzleTunables.js';
import { sub, seededOrder } from './stream.js';
import { makeInstance, carrier, configHash } from './instance.js';
import { ATTRS, candidatesOf, countSolutions, isUnique, minimal } from './razorSearch.js';

export const FIGHTERS = Object.freeze([
  { id: 'aldric', name: 'Ser Aldric Vane', woman: false },
  { id: 'mireille', name: 'Mireille of Anticlere', woman: true },
  { id: 'thorald', name: 'Thorald Half-Hand', woman: false },
  { id: 'zanaya', name: 'Zanaya al-Kirk', woman: true },
  { id: 'oswin', name: 'Brother Oswin', woman: false },
].map((f) => Object.freeze(f)));
export const BANNERS = Object.freeze([
  { id: 'dragon', name: 'the Dragon of Daggerfall', order: 'Knights of the Dragon' },
  { id: 'flame', name: 'the Flame of Anticlere', order: 'Knights of the Flame' },
  { id: 'owl', name: 'the Owl of Glenpoint', order: 'Knights of the Owl' },
  { id: 'rose', name: 'the Rose of Wayrest', order: 'Knights of the Rose' },
  { id: 'candle', name: 'the Candle of Sentinel', order: 'Order of the Candle' },
].map((b) => Object.freeze(b)));
export const BRACKETS = Object.freeze(['shield', 'newcomer', 'champion', 'open', 'duel']);
export const WORDS = Object.freeze(['destruction', 'change', 'revolution', 'energy', 'ambition']);
export const NEWCOMER = BRACKETS.indexOf('newcomer');
export const REVOLUTION = WORDS.indexOf('revolution');
export const WOMEN = Object.freeze(FIGHTERS.map((f) => f.woman));
const VALUES = Object.freeze({ banner: BANNERS.map((b) => b.id), bracket: BRACKETS, word: WORDS });
/** @param {string} attr @param {number} v */
export const valueName = (attr, v) => VALUES[attr][v];
const PHRASE = Object.freeze({
  banner: (/** @type {number} */ v) => `carries ${BANNERS[v].name}`,
  bracket: (/** @type {number} */ v) => (BRACKETS[v] === 'open' ? 'fights in the Open Lists' : `fights in the ${BRACKETS[v][0].toUpperCase()}${BRACKETS[v].slice(1)} bracket`),
  word: (/** @type {number} */ v) => `swore by ${WORDS[v][0].toUpperCase()}${WORDS[v].slice(1)}`,
});
const NOT = Object.freeze({
  banner: (/** @type {number} */ v) => `does not carry ${BANNERS[v].name}`,
  bracket: (/** @type {number} */ v) => (BRACKETS[v] === 'open' ? 'is not in the Open Lists' : `is no ${BRACKETS[v][0].toUpperCase()}${BRACKETS[v].slice(1)}`),
  word: (/** @type {number} */ v) => `never swore by ${WORDS[v][0].toUpperCase()}${WORDS[v].slice(1)}`,
});
/** A testimony's line from its atom. @param {import('./razorSearch.js').Clue} c */
export function clueText(c) {
  switch (c.kind) {
    case 'eq': return `${FIGHTERS[c.fighter].name} ${PHRASE[c.attr](c.value)}.`;
    case 'ne': return `${FIGHTERS[c.fighter].name} ${NOT[c.attr](c.value)}.`;
    case 'some': return `Whoever ${PHRASE[c.attr1](c.value1)} ${PHRASE[c.attr2](c.value2)}.`;
    case 'not_in': return `Whoever ${PHRASE[c.attr1](c.value1)} neither ${PHRASE[c.attr2](c.values[0])} nor ${PHRASE[c.attr2](c.values[1])}.`;
    case 'gender': return `No ${c.woman ? 'woman' : 'man'} ${PHRASE[c.attr](c.value)}.`;
    default: return '';
  }
}
/** The grid by name. @param {import('./razorSearch.js').Grid} g */
export const gridRows = (g) => Object.fromEntries(FIGHTERS.map((f, i) => [f.id, { banner: BANNERS[g.banner[i]].id, bracket: BRACKETS[g.bracket[i]], word: WORDS[g.word[i]] }]));
/** The courier of a grid: the one fighter sworn by Revolution in the Newcomer bracket (null when the grid has none). @param {import('./razorSearch.js').Grid} g */
export const courierOf = (g) => { const i = FIGHTERS.findIndex((_, f) => g.word[f] === REVOLUTION && g.bracket[f] === NEWCOMER); return i < 0 ? null : FIGHTERS[i].id; };

/** @typedef {{ grid: import('./razorSearch.js').Grid, clues: import('./razorSearch.js').Clue[], dropped: import('./razorSearch.js').Clue[], tries: number }} RazorDraw */
/** The grid a seed draws: three permutations, the Newcomer's word swapped to Revolution so the courier exists. @param {number} seed @returns {import('./razorSearch.js').Grid} */
export function drawGrid(seed) {
  const banner = seededOrder(sub(seed, 'banner'), FIGHTERS.length);
  const bracket = seededOrder(sub(seed, 'bracket'), FIGHTERS.length);
  const word = seededOrder(sub(seed, 'word'), FIGHTERS.length);
  const nf = bracket.indexOf(NEWCOMER);
  const rf = word.indexOf(REVOLUTION);
  [word[nf], word[rf]] = [word[rf], word[nf]];
  return { banner, bracket, word };
}
/** The clues a seed draws over its grid: atoms in a seeded order, plain "F is V" capped at EQ_MAX, taken until the
 *  search finds one solution (never fewer than CLUES + PHYSICAL), then cut to the minimal set; a seed whose draws
 *  never reach one solution inside DRAW_TRIES is refused (null). @param {number} seed @returns {RazorDraw | null} */
export function drawRazor(seed) {
  const grid = drawGrid(seed);
  const pool = candidatesOf(grid, WOMEN);
  const want = tune('puzzles.razor.CLUES') + tune('puzzles.razor.PHYSICAL');
  const eqMax = tune('puzzles.razor.EQ_MAX');
  for (let t = 0; t < tune('puzzles.razor.DRAW_TRIES'); t++) {
    const order = seededOrder(sub(seed, `clues:${t}`), pool.length);
    /** @type {import('./razorSearch.js').Clue[]} */ const chosen = [];
    let eq = 0;
    let unique = false;
    for (const i of order) {
      const c = pool[i];
      if (c.kind === 'eq') { if (eq >= eqMax) continue; eq += 1; }
      chosen.push(c);
      if (chosen.length >= want && isUnique(chosen, WOMEN)) { unique = true; break; }
    }
    if (!unique) continue;
    const m = minimal(chosen, WOMEN);
    return { grid, clues: m.clues, dropped: m.dropped, tries: t + 1 };
  }
  return null;
}
export const RAZOR_NUMBERS = Object.freeze(['puzzles.razor.FIGHTERS', 'puzzles.razor.CLUES', 'puzzles.razor.PHYSICAL', 'puzzles.razor.EQ_MAX', 'puzzles.razor.DRAW_TRIES', 'puzzles.razor.SABOTAGE_TARGETS']);
/** The instance over a draw: the last PHYSICAL clues are the objects (pamphlet, banner mend), the rest NPC testimonies, the card the handout. @param {number} seed @param {RazorDraw} d */
export function razorInstanceFrom(seed, d) {
  const physical = Math.min(tune('puzzles.razor.PHYSICAL'), d.clues.length);
  const cut = d.clues.length - physical;
  const carriers = [
    carrier('handout', 'the_card', 'puzzles.razor.card', `${FIGHTERS.map((f) => f.name).join('; ')} | ${BANNERS.map((b) => b.name).join('; ')} | ${BRACKETS.join('; ')} | ${WORDS.join('; ')}`),
    ...d.clues.map((c, i) => carrier(i < cut ? 'npc_line' : 'object', i < cut ? `testimony:${i + 1}` : `evidence:${i - cut + 1}`, 'puzzles.razor.clue', clueText(c))),
  ];
  const answer = { grid: gridRows(d.grid), courier: courierOf(d.grid), clues: d.clues, dropped: d.dropped };
  return makeInstance('razors_ledger', seed, configHash('razors_ledger', RAZOR_NUMBERS.map(tune)), carriers, [], answer);
}
/** generate: null when the seed is refused. @param {number} seed */
export function razorInstance(seed) { const d = drawRazor(seed); return d ? razorInstanceFrom(seed, d) : null; }
/** The bundle's eleven testimonies as their atoms (razor2.py's fourteen filters, in the testimonies' order). */
export const WORKED_CLUES = Object.freeze(/** @type {import('./razorSearch.js').Clue[]} */ ([
  { kind: 'some', attr1: 'banner', value1: 0, attr2: 'bracket', value2: 0 },
  { kind: 'ne', fighter: 1, attr: 'banner', value: 1 },
  { kind: 'ne', fighter: 1, attr: 'bracket', value: 1 },
  { kind: 'some', attr1: 'bracket', value1: 2, attr2: 'word', value2: 4 },
  { kind: 'eq', fighter: 2, attr: 'banner', value: 2 },
  { kind: 'eq', fighter: 2, attr: 'word', value: 3 },
  { kind: 'eq', fighter: 3, attr: 'bracket', value: 4 },
  { kind: 'eq', fighter: 3, attr: 'banner', value: 4 },
  { kind: 'not_in', attr1: 'word', value1: 1, attr2: 'bracket', values: [1, 2] },
  { kind: 'some', attr1: 'word', value1: 3, attr2: 'bracket', value2: 3 },
  { kind: 'eq', fighter: 0, attr: 'word', value: 0 },
  { kind: 'some', attr1: 'banner', value1: 3, attr2: 'bracket', value2: 2 },
  { kind: 'ne', fighter: 4, attr: 'bracket', value: 0 },
  { kind: 'gender', woman: true, attr: 'banner', value: 0 },
]));
/** The bundle's solution grid. */
export const WORKED_GRID = Object.freeze({ banner: [0, 3, 2, 4, 1], bracket: [0, 2, 3, 4, 1], word: [0, 4, 3, 1, 2] });
/** The worked draw: the testimonies as shipped (not cut), the search's one solution. */
export const workedRazorDraw = () => ({ grid: { banner: [...WORKED_GRID.banner], bracket: [...WORKED_GRID.bracket], word: [...WORKED_GRID.word] }, clues: [...WORKED_CLUES], dropped: [], tries: 1 });
export { countSolutions, isUnique, minimal, ATTRS };

/** nameCourier: the one act. @param {{ answer: { courier: string | null, grid: any } }} instance @param {string} fighterId */
export function nameCourier(instance, fighterId) {
  const f = FIGHTERS.find((x) => x.id === fighterId);
  if (!f) return { kind: 'refused', word: 'no_such_fighter' };
  if (fighterId === instance.answer.courier) return { kind: 'right', bout: 'knockdown', undercroft: true, title: 'Ledger-Reader' };
  const banner = BANNERS.find((b) => b.id === instance.answer.grid[fighterId].banner);
  return { kind: 'wrong', consequence: 'refuse_contracts', order: banner.order, messageThrough: true, sabotageTargets: tune('puzzles.razor.SABOTAGE_TARGETS') };
}
