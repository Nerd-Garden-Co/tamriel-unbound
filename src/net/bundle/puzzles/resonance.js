// @ts-check
// BUNDLE-P1 (bundle 05 "The Liminal Resonance"; PUZZLES-DESIGN.md section 5 row 3): four resonance stones in the
// Scar, three inscribed with a month (one under each Guardian), one the Serpent's "no season"; the Almanac maps
// month -> constellation -> Guardian -> socket; the omen's threatened Guardian's socket is sealed LAST; the Serpent
// stone fits every socket and belongs in none (set aside on the step for a small credit; seated it is anchor damage
// and an incursion); the enchanter's read fails to a wrong month with a second chance after a cooldown, and a
// Boethiah swap is caught by the second read. Pure; the inscriptions and the threatened Guardian are the server's.
import { tune } from './puzzleTunables.js';
import { pick, stream, sub, seededOrder } from './stream.js';
import { MONTHS, GUARDIANS, constellationOfMonth, guardianOfMonth, monthsOf } from './almanac.js';
import { makeInstance, carrier, prop, configHash } from './instance.js';

export const NO_SEASON = 'no season';
export const STEP = 'step';
/** @typedef {{ months: number[], threatened: string, order: number[] }} ResonanceDraw  months per Guardian in GUARDIANS order */
/** What a seed draws: one month under each Guardian, the threatened Guardian (the campaign's omen when given), the stones' lie. @param {number} seed */
export function drawResonance(seed, { threatened = /** @type {string|null} */ (null) } = {}) {
  const r = stream(seed, 'months');
  const months = GUARDIANS.map((g) => { const m = monthsOf(g); return m[pick(r(), m.length)]; });
  const t = threatened && GUARDIANS.includes(threatened) ? threatened : GUARDIANS[pick(stream(seed, 'omen')(), GUARDIANS.length)];
  return { months, threatened: t, order: seededOrder(sub(seed, 'stones'), GUARDIANS.length + 1) };
}
/** @typedef {{ id: string, inscription: string, month: number, guardian: string | null, socket: string }} Stone */
/** The stones a draw yields: ids by the lie, the Serpent last in the draw's list before shuffling. @param {ResonanceDraw} d @returns {Stone[]} */
export function stonesOf(d) {
  const true3 = d.months.map((m, i) => ({ id: '', inscription: MONTHS[m], month: m, guardian: GUARDIANS[i], socket: GUARDIANS[i] }));
  const all = [...true3, { id: '', inscription: NO_SEASON, month: -1, guardian: null, socket: STEP }];
  d.order.forEach((si, j) => { all[si].id = `stone:${j}`; });
  return all;
}
export const RESONANCE_NUMBERS = Object.freeze(['puzzles.resonance.STONES', 'puzzles.resonance.SOCKETS', 'puzzles.resonance.CREDIT_A', 'puzzles.resonance.CREDIT_PARTIAL', 'puzzles.resonance.CREDIT_STEP', 'puzzles.resonance.DAMAGE_D', 'puzzles.resonance.CARRY_TWO', 'puzzles.resonance.READ_COOLDOWN_S']);
/** @param {number} seed @param {ResonanceDraw} d */
export function resonanceInstanceFrom(seed, d) {
  const stones = stonesOf(d);
  const almanac = MONTHS.map((m, i) => { const c = constellationOfMonth(i); return `${m}: ${c.name} (${c.guardian})`; }).join('\n') + '\nThe Serpent: no season; it threatens the charges.';
  const carriers = [carrier('book', 'breton_almanac', 'puzzles.resonance.almanac', almanac), ...stones.map((s) => carrier('stone', s.id, 'puzzles.resonance.stone', s.inscription))];
  const props = [...GUARDIANS.map((g) => prop(`socket:${g}`, 'open')), prop(STEP, 'empty')];
  const answer = { sockets: Object.fromEntries(stones.map((s) => [s.id, s.socket])), months: Object.fromEntries(stones.map((s) => [s.id, s.month])), threatened: d.threatened, serpent: stones.find((s) => s.socket === STEP)?.id };
  return makeInstance('liminal_resonance', seed, configHash('liminal_resonance', RESONANCE_NUMBERS.map(tune)), carriers, props, answer);
}
export const resonanceInstance = (seed, inputs = {}) => resonanceInstanceFrom(seed, drawResonance(seed, inputs));
/** The bundle's worked instance: Hearthfire (Lady, Warrior), Rain's Hand (the Mage's own), Frostfall (Tower, Thief); the Thief threatened. */
export const workedResonanceDraw = () => ({ months: [8, 3, 9], threatened: 'thief', order: [0, 1, 2, 3] });
/** The socket a read month names (the scholar's step). @param {number} month */
export const socketOfMonth = (month) => guardianOfMonth(month);

// ── the anchor (the verifier's state) ──
/** @typedef {{ answer: any, seated: Map<string, string>, aside: Set<string>, reads: Map<string, number>, readUntil: Map<string, number>, swapped: Set<string>, notches: number, incursion: boolean, damage: number, done: boolean }} Anchor */
/** @param {ReturnType<typeof resonanceInstance>} instance @returns {Anchor} */
export const newAnchor = (instance) => ({ answer: instance.answer, seated: new Map(), aside: new Set(), reads: new Map(), readUntil: new Map(), swapped: new Set(), notches: 0, incursion: false, damage: 0, done: false });
/** readStone: the enchanter's check; a failed read names a wrong month (seeded off the stone and the read's count) until the cooldown passes; a read after a swap reads the stone as it is. @param {Anchor} a @param {string} id @param {boolean} success @param {number} nowMs */
export function readStone(a, id, success, nowMs) {
  if (!(id in a.answer.months)) return { word: 'no_such', month: null };
  if ((a.readUntil.get(id) ?? -Infinity) > nowMs) return { word: 'cooling', month: null };
  const n = (a.reads.get(id) ?? 0) + 1;
  a.reads.set(id, n);
  const truth = a.answer.months[id];
  if (success) { a.swapped.delete(id); return { word: n > 1 ? 'second_read' : 'read', month: truth, inscription: truth < 0 ? NO_SEASON : MONTHS[truth] }; }
  a.readUntil.set(id, nowMs + tune('puzzles.resonance.READ_COOLDOWN_S') * 1000);
  const wrong = (truth < 0 ? 0 : truth + 1 + pick(stream(sub(0, `${id}:${n}`), 'misread')(), MONTHS.length - 1)) % MONTHS.length;
  return { word: 'misread', month: wrong, inscription: MONTHS[wrong] };
}
/** sabotage: a Boethiah cultist marks a stone as swapped in a carrier's pack (the sabotage objective's verified act). @param {Anchor} a @param {string} id */
export function sabotage(a, id) { if (!(id in a.answer.months) || a.seated.has(id)) return 'no_such'; a.swapped.add(id); return 'swapped'; }
const truesSeated = (a) => [...a.seated.keys()].filter((id) => a.answer.sockets[id] !== STEP).length;
/** seat: the mason's act. @param {Anchor} a @param {string} socket @param {string} id */
export function seat(a, socket, id) {
  if (a.done) return 'closed';
  if (!(id in a.answer.sockets) || !GUARDIANS.includes(socket)) return 'no_such';
  if (a.seated.has(id) || a.aside.has(id)) return 'already_placed';
  if ([...a.seated.values()].includes(socket)) return 'occupied';
  if (a.answer.sockets[id] === STEP) { a.seated.set(id, socket); a.damage += tune('puzzles.resonance.DAMAGE_D'); a.incursion = true; a.done = true; return 'serpent_seated'; }
  if (a.answer.sockets[id] !== socket) { a.notches += 1; return 'rejected'; }
  if (socket === a.answer.threatened && truesSeated(a) < GUARDIANS.length - 1) { a.notches += 1; return 'too_soon'; }
  a.seated.set(id, socket);
  if (truesSeated(a) === GUARDIANS.length) a.done = true;
  return a.done ? 'sealed' : 'seated';
}
/** setAside: the Serpent on the step. @param {Anchor} a @param {string} id */
export function setAsideStone(a, id) {
  if (a.done) return 'closed';
  if (!(id in a.answer.sockets)) return 'no_such';
  if (a.seated.has(id) || a.aside.has(id)) return 'already_placed';
  if (a.answer.sockets[id] !== STEP) { a.notches += 1; return 'not_the_serpent'; }
  a.aside.add(id);
  return 'set_aside';
}
/** The campaign's credit as the anchor stands: A for three true, PARTIAL for two, STEP for the Serpent set aside; damage D when the Serpent sits. @param {Anchor} a */
export function resonanceVerdict(a) {
  const trues = truesSeated(a);
  const credit = (trues >= GUARDIANS.length ? tune('puzzles.resonance.CREDIT_A') : trues === GUARDIANS.length - 1 ? tune('puzzles.resonance.CREDIT_PARTIAL') : 0) + (a.aside.size ? tune('puzzles.resonance.CREDIT_STEP') : 0);
  if (a.incursion) return { kind: 'wrong', consequence: 'anchor_damage', damage: a.damage, incursion: true, credit };
  if (trues >= GUARDIANS.length) return { kind: 'right', credit, rank: 'wardkeeper', title: 'Resonant' };
  return { kind: 'partial', credit, notches: a.notches };
}
/** The carry law's words: a resonance stone is exposed cargo (CARRY_TWO: a two-player carry or a pack animal). */
export const carryLaw = () => ({ blocksRecall: true, blocksStealth: true, lootable: true, carriers: tune('puzzles.resonance.CARRY_TWO') > 0 ? 2 : 1 });
