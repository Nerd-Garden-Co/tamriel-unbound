// @ts-check
// BUNDLE-P1 (bundle 05 "Night of the Wyrd - The Ninefold Knot"; PUZZLES-DESIGN.md section 5 row 1): nine knots bear
// sphere words in Daedric glyphs (glyphs.js); each word belongs to one Prince; the eight ring knots go on the ring
// stones in summoning-day order, sunwise from Morning Star; Hircine's knot goes on the hearthstone (Glenmoril only,
// any day); a Sheogorath roll replaces one word with nonsense, and that knot goes on no stone; a wrong stone glows and
// unties, three wrong raise the wolves; the last knot decides the Mother's fate (HUNT binds, WEB frees); a full
// Masser needs a priest's consecration or she walks. Pure; the answer is the server's.
import { tune } from './puzzleTunables.js';
import { pick, stream, roll, sub, seededOrder } from './stream.js';
import { glyphsOf } from './glyphs.js';
import { makeInstance, carrier, prop, configHash } from './instance.js';

/** The sixteen Princes in daedraSummoning.js's order (Hircine first, Sheogorath ninth), each with its canon day and
 *  the sphere-word bank (three rows: the bundle's worked word or the lane's placeholder first, two rows for content). */
export const PRINCES = Object.freeze([
  { id: 'hircine', name: 'Hircine', dayOfYear: 155, day: '5 Midyear', words: ['HUNT', null, null] },
  { id: 'clavicus', name: 'Clavicus Vile', dayOfYear: 1, day: '1 Morning Star', words: ['BARGAIN', null, null] },
  { id: 'dagon', name: 'Mehrunes Dagon', dayOfYear: 320, day: "20 Sun's Dusk", words: ['RUIN', null, null] },
  { id: 'molag', name: 'Molag Bal', dayOfYear: 350, day: '20 Evening Star', words: ['DOMINION', null, null] },
  { id: 'sanguine', name: 'Sanguine', dayOfYear: 46, day: "16 Sun's Dawn", words: ['REVEL', null, null] },
  { id: 'peryite', name: 'Peryite', dayOfYear: 99, day: "9 Rain's Hand", words: ['PLAGUE', null, null] },
  { id: 'malacath', name: 'Malacath', dayOfYear: 278, day: '8 Frostfall', words: ['OATH', null, null] },
  { id: 'hermaeus', name: 'Hermaeus Mora', dayOfYear: 65, day: '5 First Seed', words: ['LORE', null, null] },
  { id: 'sheogorath', name: 'Sheogorath', dayOfYear: 32, day: "2 Sun's Dawn", words: ['MADNESS', null, null] },
  { id: 'boethiah', name: 'Boethiah', dayOfYear: 302, day: "2 Sun's Dusk", words: ['DECEIT', null, null] },
  { id: 'namira', name: 'Namira', dayOfYear: 129, day: '9 Second Seed', words: ['DARK', null, null] },
  { id: 'meridia', name: 'Meridia', dayOfYear: 13, day: '13 Morning Star', words: ['LIGHT', null, null] },
  { id: 'vaernima', name: 'Vaernima', dayOfYear: 190, day: "10 Sun's Height", words: ['DREAM', null, null] },
  { id: 'nocturnal', name: 'Nocturnal', dayOfYear: 248, day: '8 Hearthfire', words: ['NIGHT', null, null] },
  { id: 'mephala', name: 'Mephala', dayOfYear: 283, day: '13 Frostfall', words: ['WEB', null, null] },
  { id: 'azura', name: 'Azura', dayOfYear: 81, day: '21 First Seed', words: ['DUSK', null, null] },
].map((p) => Object.freeze({ ...p, words: Object.freeze(p.words) })));
/** The worked instance's nine words (bundle 05); the other seven first rows are the lane's placeholders (Q16). */
export const BUNDLE_WORDS = Object.freeze(['HUNT', 'BARGAIN', 'RUIN', 'OATH', 'LORE', 'MADNESS', 'DREAM', 'WEB', 'DUSK']);
export const NONSENSE = Object.freeze(['WABBA', 'GLORP', 'FLIBBERT', 'SNOOD']);
export const HEARTH = 'hearth';
export const NONE = 'none';
/** @param {string} id */
export const princeById = (id) => PRINCES.find((p) => p.id === id) ?? null;
export const ringEligible = () => PRINCES.filter((p) => p.id !== 'hircine');
/** The ring's stone of a Prince among the drawn: sunwise from Morning Star by summoning day. @param {readonly string[]} drawn */
export const ringOrder = (drawn) => [...drawn].sort((a, b) => princeById(a).dayOfYear - princeById(b).dayOfYear);
export const ringStone = (n) => `ring:${n}`;

/** @typedef {{ ring: string[], rows: number[], nonsense: { knot: number, word: string } | null, hidden: number[], fullMasser: boolean }} KnotDraw */
/** What a seed draws. @param {number} seed @returns {KnotDraw} */
export function drawKnots(seed, { fullMasser = false } = {}) {
  const pool = ringEligible();
  const ring = seededOrder(sub(seed, 'ring'), pool.length).slice(0, tune('puzzles.knot.RING')).map((i) => pool[i].id);
  const rows = stream(seed, 'words');
  const n = ring.length + 1;
  const wordRows = Array.from({ length: n }, () => pick(rows(), tune('puzzles.knot.WORDS_PER_PRINCE')));
  let nonsense = null;
  if (roll(seed, 'sheogorath') < tune('puzzles.knot.SHEOGORATH')) {
    const r = stream(seed, 'nonsense');
    nonsense = { knot: pick(r(), n), word: NONSENSE[pick(r(), NONSENSE.length)] };
  }
  return { ring, rows: wordRows, nonsense, hidden: seededOrder(sub(seed, 'hide'), n), fullMasser };
}

/** @typedef {{ id: string, prince: string, word: string, row: number, placeholder: boolean, glyphs: string[], place: string }} Knot */
/** The knots a draw yields: the ring's eight in drawn order then Hircine's; ids by the hidden order so an id says nothing. @param {KnotDraw} d @returns {Knot[]} */
export function knotsOf(d) {
  const order = ringOrder(d.ring);
  const princes = [...d.ring, 'hircine'];
  const knots = princes.map((id, i) => {
    const p = princeById(id);
    const row = d.rows[i];
    const word = p.words[row] ?? p.words[0];
    const place = id === 'hircine' ? HEARTH : ringStone(order.indexOf(id) + 1);
    return { id: '', prince: id, word, row, placeholder: p.words[row] == null, glyphs: glyphsOf(word), place };
  });
  if (d.nonsense) { const k = knots[d.nonsense.knot]; k.word = d.nonsense.word; k.glyphs = glyphsOf(k.word); k.place = NONE; }
  d.hidden.forEach((ki, j) => { knots[ki].id = `knot:${j}`; });
  return knots;
}
export const needsPriest = (fullMasser) => fullMasser && tune('puzzles.knot.FULL_MASSER_NEEDS_PRIEST') > 0;
export const KNOT_NUMBERS = Object.freeze(['puzzles.knot.KNOTS', 'puzzles.knot.RING', 'puzzles.knot.WRONG_MAX', 'puzzles.knot.SHEOGORATH', 'puzzles.knot.FULL_MASSER_NEEDS_PRIEST', 'puzzles.knot.UNTIE_S', 'puzzles.knot.WORDS_PER_PRINCE']);
/** The instance over a draw: the knots' glyphs and the two books as carriers, the stones as props, the placements as the answer. @param {number} seed @param {KnotDraw} d */
export function knotInstanceFrom(seed, d) {
  const knots = knotsOf(d);
  const almanac = PRINCES.map((p) => `${p.name}: ${p.day}${p.id === 'hircine' ? ' (the Glenmoril witches alone, on any day)' : ''}`).join('\n');
  const carriers = [
    carrier('book', 'beldams_almanac', 'puzzles.knot.almanac', almanac),
    carrier('book', 'beldams_primer', 'puzzles.knot.primer', 'The glyphs and their names (glyphs.js GLYPHS)'),
    ...knots.map((k) => carrier('knot', k.id, 'puzzles.knot.knot', k.glyphs.join(' '))),
  ];
  const props = [...Array.from({ length: d.ring.length }, (_, i) => prop(ringStone(i + 1), 'empty')), prop(HEARTH, 'empty')];
  const answer = { placements: Object.fromEntries(knots.map((k) => [k.id, k.place])), words: Object.fromEntries(knots.map((k) => [k.id, k.word])), ring: ringOrder(d.ring), nonsense: knots.find((k) => k.place === NONE)?.id ?? null, needsPriest: needsPriest(d.fullMasser) };
  return makeInstance('ninefold_knot', seed, configHash('ninefold_knot', KNOT_NUMBERS.map(tune)), carriers, props, answer);
}
/** generate: the seed's draw as an instance. @param {number} seed */
export const knotInstance = (seed, inputs = {}) => knotInstanceFrom(seed, drawKnots(seed, inputs));
/** The bundle's worked instance (one seed): the nine words of the table, the ring in the table's order. */
export const workedKnotDraw = () => ({ ring: ['clavicus', 'sheogorath', 'hermaeus', 'azura', 'vaernima', 'malacath', 'mephala', 'dagon'], rows: Array(9).fill(0), nonsense: null, hidden: [0, 1, 2, 3, 4, 5, 6, 7, 8], fullMasser: false });

// ── the rite (the verifier's state) ──
/** @typedef {{ answer: any, placed: Map<string, string>, aside: Set<string>, glowingUntil: Map<string, number>, wrong: number, wolves: boolean, done: boolean, fork: string | null, walked: boolean, last: string | null }} Rite */
/** @param {ReturnType<typeof knotInstance>} instance @returns {Rite} */
export const newRite = (instance) => ({ answer: instance.answer, placed: new Map(), aside: new Set(), glowingUntil: new Map(), wrong: 0, wolves: false, done: false, fork: null, walked: false, last: null });
const total = (rite) => Object.keys(rite.answer.placements).length;
const complete = (rite) => rite.placed.size + rite.aside.size === total(rite);
/** A wrong move: the knot glows and unties for UNTIE_S; the third raises the wolves. */
function wrongMove(rite, id, nowMs) {
  rite.wrong += 1;
  rite.glowingUntil.set(id, nowMs + tune('puzzles.knot.UNTIE_S') * 1000);
  if (rite.wrong >= tune('puzzles.knot.WRONG_MAX')) { rite.wolves = true; return 'wolves'; }
  return 'glows_and_unties';
}
/** The last knot decides: HUNT binds, WEB frees, anything else leaves the old binding; a full Masser without the priest and she walks. */
function finish(rite, id, consecrated) {
  const word = rite.answer.words[id];
  rite.last = id;
  rite.fork = word === 'HUNT' ? 'bound' : word === 'WEB' ? 'free' : 'held';
  if (rite.answer.needsPriest && !consecrated) { rite.fork = 'free'; rite.walked = true; }
  rite.done = true;
  return rite.walked ? 'walks' : rite.fork === 'bound' ? 'bound' : rite.fork === 'free' ? 'freed' : 'held';
}
/** placeKnot: a knot on a stone. @param {Rite} rite @param {string} id @param {string} stone @param {number} nowMs */
export function placeKnot(rite, id, stone, nowMs, { consecrated = false } = {}) {
  if (rite.wolves) return 'wolves';
  if (rite.done) return 'closed';
  if (!(id in rite.answer.placements) || !(stone === HEARTH || /^ring:\d+$/.test(stone))) return 'no_such';
  if (rite.placed.has(id) || rite.aside.has(id)) return 'already_placed';
  if ([...rite.placed.values()].includes(stone)) return 'occupied';
  if ((rite.glowingUntil.get(id) ?? -Infinity) > nowMs) return 'glowing';
  if (rite.answer.placements[id] !== stone) return wrongMove(rite, id, nowMs);
  rite.placed.set(id, stone);
  return complete(rite) ? finish(rite, id, consecrated) : 'placed';
}
/** setAside: a knot on no stone - right for the Sheogorath knot alone. @param {Rite} rite @param {string} id @param {number} nowMs */
export function setAside(rite, id, nowMs, { consecrated = false } = {}) {
  if (rite.wolves) return 'wolves';
  if (rite.done) return 'closed';
  if (!(id in rite.answer.placements)) return 'no_such';
  if (rite.placed.has(id) || rite.aside.has(id)) return 'already_placed';
  if ((rite.glowingUntil.get(id) ?? -Infinity) > nowMs) return 'glowing';
  if (rite.answer.placements[id] !== NONE) return wrongMove(rite, id, nowMs);
  rite.aside.add(id);
  return complete(rite) ? finish(rite, id, consecrated) : 'set_aside';
}
/** The verdict of a move's word (verdict.rs). @param {string} word */
export const knotVerdict = (word) => word === 'glows_and_unties' ? { kind: 'wrong', consequence: 'glow_and_untie' } : word === 'wolves' ? { kind: 'wrong', consequence: 'wolves' } : word === 'closed' ? { kind: 'closed' } : ['placed', 'set_aside', 'bound', 'freed', 'held', 'walks'].includes(word) ? { kind: 'right' } : { kind: 'refused', word };
/** The boss fork the campaign applies to the Wyrd Mother's template (null until the rite is done). @param {Rite} rite */
export const knotFork = (rite) => rite.done ? { puzzle: 'ninefold_knot', variant: rite.fork === 'held' ? null : rite.fork, walked: rite.walked } : null;
export const KNOT_REWARDS = Object.freeze({ housing: 'wyrd_knot_charm', title: 'Knot-Reader' });
