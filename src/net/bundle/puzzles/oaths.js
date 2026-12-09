// @ts-check
// BUNDLE-P1 (bundle 05 "The Weight of Oaths"; verifiers/oaths.py read as text; PUZZLES-DESIGN.md section 5 row 7):
// eight oath-stones, four a side, carved weights; a treaty is two and two under Malacath's three laws (the sides'
// sums equal; exactly one curse clause, laid by the side that broke the last oath; a hostage answered only by
// captives and tribute only by tribute) and the parley's two conditions (the envoys never give the hostage;
// Ghorbash demands recognition); the generator draws weights until exactly one selection holds; balanced seats the
// warband as the pass's ally for a season, unbalanced or a cheated law 2 marks the Oathbreaker and the warband
// attacks. The stone names rotate through a bank of clan grievances. Pure; the weights' one selection is the server's.
import { tune } from './puzzleTunables.js';
import { pick, stream, sub } from './stream.js';
import { makeInstance, carrier, prop, configHash } from './instance.js';

export const SIDES = Object.freeze(['envoy', 'band']);
/** Each side's four stone kinds, in the bundle's order; the laws read kinds, the bank gives names. */
export const KINDS = Object.freeze({ envoy: Object.freeze(['tribute', 'plain', 'hostage', 'recognition']), band: Object.freeze(['captives', 'plain', 'tribute', 'curse']) });
/** The stone-name bank (clan grievances): the bundle's row first, two rows for content (Q16). */
export const STONE_BANK = Object.freeze({
  envoy: Object.freeze({ tribute: Object.freeze(['Iron tribute', null, null]), plain: Object.freeze(['Passage of Hammer Rock', null, null]), hostage: Object.freeze(["A hostage: Bulfim's son", null, null]), recognition: Object.freeze(["Recognition of Ghorbash's clan name", null, null]) }),
  band: Object.freeze({ captives: Object.freeze(['Return of captives', null, null]), plain: Object.freeze(['No raids for a season', null, null]), tribute: Object.freeze(['Hides tribute', null, null]), curse: Object.freeze(['The curse clause: "if we break this, our hearth is ash"', null, null]) }),
});
export const BREAKER = 'band';
/** @typedef {{ envoy: readonly number[], band: readonly number[] }} Weights  by KINDS order */
/** @typedef {{ envoy: string[], band: string[] }} Selection  two kinds a side */
const pairs = (/** @type {readonly string[]} */ ks) => { /** @type {string[][]} */ const out = []; for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) out.push([ks[i], ks[j]]); return out; };
const sumOf = (/** @type {Weights} */ w, /** @type {string} */ side, /** @type {string[]} */ picked) => picked.reduce((s, k) => s + w[side][KINDS[side].indexOf(k)], 0);
/** Which of the laws and conditions a selection breaks (empty = the treaty holds). @param {Weights} w @param {Selection} s @param {{ parley?: boolean, breaker?: string }} [o] @returns {string[]} */
export function broken(w, s, { parley = true, breaker = BREAKER } = {}) {
  const out = [];
  if (sumOf(w, 'envoy', s.envoy) !== sumOf(w, 'band', s.band)) out.push('law1_balance');
  const curses = SIDES.filter((side) => s[side].includes('curse'));
  if (curses.length !== 1 || curses[0] !== breaker) out.push('law2_curse');
  if (s.envoy.includes('hostage') !== s.band.includes('captives')) out.push('law3_hostage');
  if (s.envoy.includes('tribute') !== s.band.includes('tribute')) out.push('law3_tribute');
  if (parley && s.envoy.includes('hostage')) out.push('envoys_keep_the_hostage');
  if (parley && !s.envoy.includes('recognition')) out.push('ghorbash_demands_recognition');
  return out;
}
/** Every two-and-two selection that holds (oaths.py's search). @param {Weights} w @param {{ parley?: boolean, breaker?: string }} [o] @returns {Selection[]} */
export function solutions(w, o = {}) {
  /** @type {Selection[]} */ const out = [];
  for (const e of pairs(KINDS.envoy)) for (const b of pairs(KINDS.band)) { const s = { envoy: e, band: b }; if (!broken(w, s, o).length) out.push(s); }
  return out;
}
/** @typedef {{ weights: Weights, rows: { envoy: number[], band: number[] }, loose: number, tries: number }} OathsDraw */
/** What a seed draws: weights in WEIGHT_MIN..WEIGHT_MAX until exactly one selection holds (refused after DRAW_TRIES), the names' rows, how many would hold without the parley. @param {number} seed @returns {OathsDraw | null} */
export function drawOaths(seed) {
  const lo = tune('puzzles.oaths.WEIGHT_MIN');
  const span = tune('puzzles.oaths.WEIGHT_MAX') - lo + 1;
  const rows = stream(seed, 'names');
  const named = { envoy: KINDS.envoy.map(() => pick(rows(), 3)), band: KINDS.band.map(() => pick(rows(), 3)) };
  for (let t = 0; t < tune('puzzles.oaths.DRAW_TRIES'); t++) {
    const r = stream(sub(seed, `weights:${t}`), 'draw');
    const weights = { envoy: KINDS.envoy.map(() => lo + pick(r(), span)), band: KINDS.band.map(() => lo + pick(r(), span)) };
    if (solutions(weights).length === 1) return { weights, rows: named, loose: solutions(weights, { parley: false }).length, tries: t + 1 };
  }
  return null;
}
/** A stone's name from the bank (a placeholder row answers the bundle's). @param {string} side @param {string} kind @param {number} row */
export const stoneName = (side, kind, row) => ({ text: STONE_BANK[side][kind][row] ?? STONE_BANK[side][kind][0], placeholder: STONE_BANK[side][kind][row] == null });
export const OATHS_NUMBERS = Object.freeze(['puzzles.oaths.STONES', 'puzzles.oaths.PER_SIDE', 'puzzles.oaths.PICK', 'puzzles.oaths.WEIGHT_MIN', 'puzzles.oaths.WEIGHT_MAX', 'puzzles.oaths.DRAW_TRIES']);
export const LAWS = Object.freeze(['Two hands to an oath: four clauses, two a side, the two weights of each side equal.', 'The curse falls on the breaker: exactly one curse clause, laid by the side that broke the last oath.', 'Like answers like: a hostage only by captives returned, tribute only by tribute; neither stands alone.']);
export const PARLEY = Object.freeze(['The envoys will not give the hostage under any treaty.', 'Ghorbash will accept no treaty without recognition of his clan name.']);
/** @param {number} seed @param {OathsDraw} d */
export function oathsInstanceFrom(seed, d) {
  const stones = SIDES.flatMap((side) => KINDS[side].map((kind, i) => ({ id: `stone:${side}:${kind}`, side, kind, weight: d.weights[side][i], name: stoneName(side, kind, d.rows[side][i]) })));
  const carriers = [carrier('handout', 'malacaths_laws', 'puzzles.oaths.laws', [...LAWS, ...PARLEY].join('\n')), ...stones.map((s) => carrier('stone', s.id, 'puzzles.oaths.stone', `${s.name.text} (${s.weight})`))];
  const props = [prop('treaty_scale', { envoy: [], band: [] })];
  const sel = solutions(d.weights)[0];
  const answer = { envoy: sel.envoy, band: sel.band, sum: sumOf(d.weights, 'envoy', sel.envoy), weights: d.weights, loose: d.loose };
  return makeInstance('weight_of_oaths', seed, configHash('weight_of_oaths', OATHS_NUMBERS.map(tune)), carriers, props, answer);
}
/** generate: null when the seed is refused. @param {number} seed */
export function oathsInstance(seed) { const d = drawOaths(seed); return d ? oathsInstanceFrom(seed, d) : null; }
/** The bundle's worked weights: Passage 3 + Recognition 4 = No raids 3 + Curse 4 = 7. */
export const WORKED_WEIGHTS = Object.freeze({ envoy: Object.freeze([2, 3, 5, 4]), band: Object.freeze([5, 3, 1, 4]) });
export const workedOathsDraw = () => ({ weights: { envoy: [...WORKED_WEIGHTS.envoy], band: [...WORKED_WEIGHTS.band] }, rows: { envoy: [0, 0, 0, 0], band: [0, 0, 0, 0] }, loose: solutions(WORKED_WEIGHTS, { parley: false }).length, tries: 1 });
/** layTreaty: the one act - two stones a side on the scale. @param {{ answer: { weights: Weights } }} instance @param {Selection} s */
export function layTreaty(instance, s) {
  const pickN = tune('puzzles.oaths.PICK');
  for (const side of SIDES) { const ks = s[side] ?? []; if (ks.length !== pickN || new Set(ks).size !== pickN || ks.some((k) => !KINDS[side].includes(k))) return { kind: 'refused', word: 'not_two_and_two' }; }
  const b = broken(instance.answer.weights, s);
  const parley = b.find((x) => x === 'envoys_keep_the_hostage' || x === 'ghorbash_demands_recognition');
  if (parley) return { kind: 'refused', word: parley };
  if (!b.length) return { kind: 'right', fork: 'ally_season', season: true, favour: 'malacath' };
  return { kind: 'wrong', consequence: 'oathbreaker', broken: b, cheated: b.includes('law2_curse'), attack: true, marked: 'envoy' };
}
/** The boss fork the campaign applies to Ghorbash's row. @param {ReturnType<typeof layTreaty>} verdict */
export const oathsFork = (verdict) => (verdict.kind === 'right' ? { puzzle: 'weight_of_oaths', variant: 'ally_season' } : null);
