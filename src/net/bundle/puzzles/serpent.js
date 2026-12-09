// @ts-check
// BUNDLE-P1 (bundle 05 "Hogithum - The Serpent's Hour"; PUZZLES-DESIGN.md section 5 row 6): twelve plaques carved
// with a constellation's figure go into the Dusk Ring's twelve month sockets from Morning Star at the north stone; at
// dusk a seeded glimmer stands beside one CHARGE (never a Guardian) and the Serpent plaque goes into that socket's
// second slot; at dawn the glimmer has moved to another charge (never the same twice) and the plaque follows inside
// the dawn window; rivals may lift plaques (theft, the Wild's law); both readings earn the prophecy naming the
// campaign scheduler's drawn theme, never leaked before the window. Pure; the targets and the verse are the server's.
import { tune } from './puzzleTunables.js';
import { pick, stream, sub, seededOrder } from './stream.js';
import { MONTHS, CHARGES, CONSTELLATIONS, GUARDIANS, SERPENT, constellationById } from './almanac.js';
import { makeInstance, carrier, prop, configHash } from './instance.js';

export const THEMES = Object.freeze(['night_of_knives', 'age_of_embers', 'oath_fulfilled', 'curse_of_the_oathbreaker', 'feral_moon', 'sundering']);
/** The verse bank per theme: three rows for content (Q16); a placeholder row answers with the theme's name. */
export const VERSE_BANK = Object.freeze(Object.fromEntries(THEMES.map((t) => [t, Object.freeze([null, null, null])])));
export const NORTH = 0;
/** @typedef {{ dusk: string, dawn: string, theme: string, verseRow: number, lie: number[] }} SerpentDraw */
/** What a seed draws: the dusk charge, the dawn charge among the other eight, the theme (the campaign's when given), the verse row, the loose plaques' lie. @param {number} seed */
export function drawSerpent(seed, { theme = /** @type {string|null} */ (null) } = {}) {
  const r = stream(seed, 'glimmer');
  const dusk = pick(r(), CHARGES.length);
  const rest = CHARGES.map((_, i) => i).filter((i) => i !== dusk);
  const dawn = rest[pick(r(), rest.length)];
  const t = theme && THEMES.includes(theme) ? theme : THEMES[pick(stream(seed, 'theme')(), THEMES.length)];
  return { dusk: CHARGES[dusk].id, dawn: CHARGES[dawn].id, theme: t, verseRow: pick(stream(seed, 'verse')(), 3), lie: seededOrder(sub(seed, 'plaques'), CONSTELLATIONS.length) };
}
/** The socket (0..11, Morning Star at the north stone) a constellation belongs in. @param {string} id */
export const socketOf = (id) => constellationById(id)?.month ?? -1;
export const SERPENT_NUMBERS = Object.freeze(['puzzles.serpent.PLAQUES', 'puzzles.serpent.SOCKETS', 'puzzles.serpent.DUSK_WINDOW_MIN', 'puzzles.serpent.DAWN_WINDOW_MIN']);
/** The verse of a theme's row, or the placeholder naming the theme. @param {string} theme @param {number} row */
export const verseOf = (theme, row) => { const v = VERSE_BANK[theme]?.[row] ?? VERSE_BANK[theme]?.[0]; return v ? { text: v, placeholder: false } : { text: `(the four lines of the ${theme.replaceAll('_', ' ')} - the content owner's row)`, placeholder: true }; };
/** @param {number} seed @param {SerpentDraw} d */
export function serpentInstanceFrom(seed, d) {
  const plaques = d.lie.map((ci, j) => ({ id: `plaque:${j}`, figure: CONSTELLATIONS[ci].id }));
  const almanac = MONTHS.map((m, i) => `${m}: ${CONSTELLATIONS.find((c) => c.month === i).name}`).join('\n') + '\nThe Serpent threatens the charges, never a Guardian.';
  const carriers = [carrier('book', 'breton_almanac', 'puzzles.serpent.almanac', almanac), ...plaques.map((p) => carrier('plaque', p.id, 'puzzles.serpent.figure', `figure:${p.figure}`)), carrier('plaque', 'plaque:serpent', 'puzzles.serpent.figure', `figure:${SERPENT.id}`)];
  const props = MONTHS.map((_, i) => prop(`socket:${i}`, { plaque: null, serpent: false }));
  const answer = { months: Object.fromEntries(plaques.map((p) => [p.id, socketOf(p.figure)])), dusk: d.dusk, dawn: d.dawn, duskSocket: socketOf(d.dusk), dawnSocket: socketOf(d.dawn), theme: d.theme, verse: verseOf(d.theme, d.verseRow) };
  return makeInstance('serpents_hour', seed, configHash('serpents_hour', SERPENT_NUMBERS.map(tune)), carriers, props, answer);
}
export const serpentInstance = (seed, inputs = {}) => serpentInstanceFrom(seed, drawSerpent(seed, inputs));
/** The bundle's worked instance: dusk beside the Lady (Hearthfire), dawn beside the Apprentice (Sun's Height). */
export const workedSerpentDraw = () => ({ dusk: 'lady', dawn: 'apprentice', theme: 'sundering', verseRow: 0, lie: CONSTELLATIONS.map((_, i) => i) });

// ── the ring (the verifier's state) ──
/** @typedef {{ answer: any, sockets: Map<number, string>, serpentAt: number | null, duskRead: boolean, dawnRead: boolean, thefts: { socket: number, plaque: string, by: string }[], duskMs: number, dawnMs: number, done: boolean }} Ring */
/** @param {ReturnType<typeof serpentInstance>} instance @param {{ duskMs: number, dawnMs: number }} windows */
export const newRing = (instance, { duskMs, dawnMs }) => /** @type {Ring} */ ({ answer: instance.answer, sockets: new Map(), serpentAt: null, duskRead: false, dawnRead: false, thefts: [], duskMs, dawnMs, done: false });
const inWindow = (at, nowMs, key) => nowMs >= at && nowMs < at + tune(key) * 60_000;
export const duskOpen = (ring, nowMs) => inWindow(ring.duskMs, nowMs, 'puzzles.serpent.DUSK_WINDOW_MIN');
export const dawnOpen = (ring, nowMs) => inWindow(ring.dawnMs, nowMs, 'puzzles.serpent.DAWN_WINDOW_MIN');
const ordered = (ring) => ring.sockets.size === MONTHS.length;
/** placePlaque: a figure into a month socket. @param {Ring} ring @param {number} socket @param {string} plaqueId */
export function placePlaque(ring, socket, plaqueId) {
  if (ring.done) return 'closed';
  if (!(plaqueId in ring.answer.months) || !Number.isInteger(socket) || socket < 0 || socket >= MONTHS.length) return 'no_such';
  if ([...ring.sockets.values()].includes(plaqueId)) return 'already_placed';
  if (ring.sockets.has(socket)) return 'occupied';
  if (ring.answer.months[plaqueId] !== socket) return 'rejected';
  ring.sockets.set(socket, plaqueId);
  return ordered(ring) ? 'ordered' : 'placed';
}
/** removePlaque: a plaque lifted from the ring; by anyone but the ring's keepers it is theft under the Wild's law. @param {Ring} ring @param {number} socket @param {string} by 'keeper' | an account */
export function removePlaque(ring, socket, by) {
  if (ring.done) return 'closed';
  if (ring.serpentAt === socket) { ring.serpentAt = null; if (by !== 'keeper') ring.thefts.push({ socket, plaque: 'plaque:serpent', by }); return by === 'keeper' ? 'lifted' : 'stolen'; }
  const p = ring.sockets.get(socket);
  if (!p) return 'empty';
  ring.sockets.delete(socket);
  if (by !== 'keeper') { ring.thefts.push({ socket, plaque: p, by }); return 'stolen'; }
  return 'lifted';
}
/** placeSerpent: the Serpent plaque into a socket's second slot inside a window. @param {Ring} ring @param {number} socket @param {number} nowMs */
export function placeSerpent(ring, socket, nowMs) {
  if (ring.done) return 'closed';
  if (!Number.isInteger(socket) || socket < 0 || socket >= MONTHS.length) return 'no_such';
  if (!ordered(ring)) return 'ring_unordered';
  const c = CONSTELLATIONS.find((x) => x.month === socket);
  if (GUARDIANS.includes(c.id)) return 'guardian';
  if (duskOpen(ring, nowMs)) {
    if (ring.duskRead) return 'already_read';
    if (socket !== ring.answer.duskSocket) return 'wrong';
    ring.serpentAt = socket; ring.duskRead = true;
    return 'dusk_read';
  }
  if (dawnOpen(ring, nowMs)) {
    if (!ring.duskRead) return 'dusk_missed';
    if (socket !== ring.answer.dawnSocket) return 'wrong';
    ring.serpentAt = socket; ring.dawnRead = true; ring.done = true;
    return 'omen_complete';
  }
  return 'no_window';
}
/** The prophecy fragment: the theme's verse once both readings stand, never before. @param {Ring} ring */
export const prophecy = (ring) => (ring.done ? { theme: ring.answer.theme, verse: ring.answer.verse } : null);
/** The verdict of a word. @param {string} word */
export const serpentVerdict = (word) => (word === 'omen_complete' ? { kind: 'right' } : ['wrong', 'rejected', 'guardian'].includes(word) ? { kind: 'wrong', consequence: 'rejected' } : ['no_window', 'closed'].includes(word) ? { kind: 'closed' } : { kind: 'refused', word });
/** The bard's vigil: the social act that clears Battle Exhaustion (medicine.js's social clear) through the night. */
export const VIGIL = Object.freeze({ act: 'bard_vigil', clears: 'battle_exhaustion' });
export const SERPENT_REWARDS = Object.freeze({ information: 'prophecy_fragment', chronicle: 'first_omen' });
