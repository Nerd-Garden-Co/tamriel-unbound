// @ts-check
// ER-6 (design "The five skill lines"): Horsemanship, Husbandry, Wayfinding, Veterinary, Cavalry, each 0-100 and each
// technique a skill book. A character caps at two lines mastered and a third half-learned (the other two dabble), so a
// top rider needs a breeder, a vet and a crew. A book read opens a technique's practice gate; PRACTICE_USES uses of the
// related action grant it. The lines also climb by use, slower as they fill.
import { tune } from './riderTunables.js';

export const LINES = Object.freeze(['horsemanship', 'husbandry', 'wayfinding', 'veterinary', 'cavalry']);
/** The techniques per line in the design's order; a technique's place in its line is the level its book needs. */
export const LINE_TECHNIQUES = Object.freeze({
  horsemanship: Object.freeze(['light-seat', 'rate-the-horse', 'push-timing', 'drafting', 'tailing', 'night-riding', 'snowy-river-seat', 'sailors-blindfold', 'race-off']),
  husbandry: Object.freeze(['horse-sense', 'join-up', 'foal-reading', 'pedigree-reading', 'stone-and-ribbon-crafting', 'stud-management']),
  wayfinding: Object.freeze(['ribbon-sight', 'route-memory', 'terrain-reading', 'weather-sense', 'herd-tracking', 'map-making']),
  veterinary: Object.freeze(['field-care', 'lameness-grading', 'brand-reading', 'blood-testing', 'farriery', 'feed-science']),
  cavalry: Object.freeze(['charge', 'mounted-strike', 'formation', 'stand-fast-training', 'bombproofing']),
});
export const TECHNIQUES = Object.freeze(LINES.flatMap((l) => LINE_TECHNIQUES[l]));

/** @typedef {Record<string, number>} Lines */
/** @typedef {{ lines: Lines, read: readonly string[], granted: readonly string[], practice: Record<string, number> }} Rider */

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const lvl = (lines, l) => clamp(Number.isFinite(lines?.[l]) ? lines[l] : 0, 0, tune('endurance.line.MASTER_AT'));

/** A fresh rider: every line at 0 (a race's Horsemanship start is raceBuild.js's row), nothing read or granted. */
export function newRider(lines = {}) {
  const out = {};
  for (const l of LINES) out[l] = lvl(lines, l);
  return { lines: out, read: [], granted: [], practice: {} };
}

/** The line a technique belongs to and its place, or null. */
export function techniqueOf(id) {
  for (const l of LINES) { const i = LINE_TECHNIQUES[l].indexOf(id); if (i >= 0) return { line: l, index: i }; }
  return null;
}

/** The line level a technique's book needs: its place x LEVEL_PER_TECH. */
export const techniqueLevelNeeded = (id) => { const t = techniqueOf(id); return t ? t.index * tune('endurance.line.LEVEL_PER_TECH') : null; };

/** The lines ranked by level, ties in LINES order. @param {Lines} lines */
export const rankedLines = (lines) => [...LINES].sort((a, b) => lvl(lines, b) - lvl(lines, a) || LINES.indexOf(a) - LINES.indexOf(b));

/**
 * The two-mastered rule as a cap: a line may reach MASTER_AT while fewer than MASTERED_MAX OTHER lines stand past
 * HALF_AT; else HALF_AT while fewer than MASTERED_MAX + HALF_MAX other lines stand past DABBLE_CAP; else DABBLE_CAP.
 * @param {Lines} lines
 */
export function lineCap(lines, line) {
  if (!LINES.includes(line)) return 0;
  const others = LINES.filter((l) => l !== line);
  const pastHalf = others.filter((l) => lvl(lines, l) > tune('endurance.line.HALF_AT')).length;
  if (pastHalf < tune('endurance.line.MASTERED_MAX')) return tune('endurance.line.MASTER_AT');
  const pastDabble = others.filter((l) => lvl(lines, l) > tune('endurance.line.DABBLE_CAP')).length;
  if (pastDabble < tune('endurance.line.MASTERED_MAX') + tune('endurance.line.HALF_MAX')) return tune('endurance.line.HALF_AT');
  return tune('endurance.line.DABBLE_CAP');
}

/** The skill class a line reads as for a book's grade: the top two primary, the third major, the rest misc. @param {Lines} lines */
export function lineClass(lines, line) {
  const i = rankedLines(lines).indexOf(line);
  return i < 0 ? 'misc' : i < 2 ? 'primary' : i === 2 ? 'major' : 'misc';
}

/** Mastered, half-learned and dabbling lines as the sheet shows them. @param {Lines} lines */
export function masteryState(lines) {
  const mastered = LINES.filter((l) => lvl(lines, l) >= tune('endurance.line.MASTER_AT'));
  const half = LINES.filter((l) => lvl(lines, l) > tune('endurance.line.DABBLE_CAP') && lvl(lines, l) < tune('endurance.line.MASTER_AT'));
  const dabbling = LINES.filter((l) => lvl(lines, l) <= tune('endurance.line.DABBLE_CAP'));
  return { mastered, half, dabbling, caps: Object.fromEntries(LINES.map((l) => [l, lineCap(lines, l)])) };
}

/** Points onto a line, never past its cap. @param {Lines} lines */
export function gainLine(lines, line, points) {
  const out = { ...lines };
  if (!LINES.includes(line)) return out;
  out[line] = clamp(lvl(lines, line) + Math.max(0, Number.isFinite(points) ? points : 0), 0, lineCap(lines, line));
  return out;
}

/** What `uses` of a line's actions are worth at a level: USE_POINTS a use, shrinking as (1 - level / MASTER_AT)^USE_CURVE. */
export const useGain = (level, uses) => Math.max(0, Number.isFinite(uses) ? uses : 0) * tune('endurance.line.USE_POINTS') * Math.pow(1 - lvl({ x: level }, 'x') / tune('endurance.line.MASTER_AT'), tune('endurance.line.USE_CURVE'));

/** A line climbs by use. @param {Lines} lines */
export const lineUse = (lines, line, uses) => gainLine(lines, line, useGain(lvl(lines, line), uses));

/** Classic minutes one line point costs by use at a level (M2-11's ladder prices a book's point off this). */
export const lineGrindMinutes = (level) => tune('endurance.line.GRIND_MIN_BASE') * (1 + lvl({ x: level }, 'x') * tune('endurance.line.GRIND_PER_LEVEL'));

/** A book read: the technique's gate opens if the line stands at the book's level. @param {Rider} r */
export function readTechnique(r, id) {
  const refuse = (reason) => ({ ok: false, reason, rider: r });
  const t = techniqueOf(id);
  if (!t) return refuse('unknown-technique');
  if (r.granted.includes(id)) return refuse('granted');
  if (r.read.includes(id)) return refuse('read');
  if (lvl(r.lines, t.line) < /** @type {number} */ (techniqueLevelNeeded(id))) return refuse('level');
  return { ok: true, reason: null, rider: { ...r, read: [...r.read, id], practice: { ...r.practice, [id]: 0 } } };
}

/** Uses of the related action after the book: at PRACTICE_USES the technique is granted. @param {Rider} r */
export function practiceUse(r, id, uses = 1) {
  if (r.granted.includes(id)) return { ok: false, reason: 'granted', granted: false, rider: r };
  if (!r.read.includes(id)) return { ok: false, reason: 'unread', granted: false, rider: r };
  const n = (r.practice[id] ?? 0) + Math.max(0, Number.isFinite(uses) ? uses : 0);
  if (n < tune('endurance.line.PRACTICE_USES')) return { ok: true, reason: null, granted: false, rider: { ...r, practice: { ...r.practice, [id]: n } } };
  const practice = { ...r.practice }; delete practice[id];
  return { ok: true, reason: null, granted: true, rider: { ...r, read: r.read.filter((x) => x !== id), granted: [...r.granted, id], practice } };
}

/** What the granted techniques change on the day and in the yard; the ER-0 boon flags by their names. @param {readonly string[]} granted */
export function techniqueEffects(granted) {
  const has = (k) => granted.includes(k);
  return {
    lightSeat: has('light-seat'), rateTheHorse: has('rate-the-horse'), pushTiming: has('push-timing'), drafting: has('drafting'),
    tailingSave: has('tailing') ? tune('endurance.line.TAILING_HORSE_SAVE') : 0, leadSoundSave: has('tailing') ? tune('endurance.line.LEAD_SOUND_SAVE') : 0,
    nightRiding: has('night-riding'), snowyRiverDeg: has('snowy-river-seat') ? tune('endurance.line.SNOWY_RIVER_DEG') : 0, sailorsBlindfold: has('sailors-blindfold'),
    raceOffHeart: has('race-off') ? tune('endurance.line.RACE_OFF_HEART') : 0,
    horseSense: has('horse-sense'), joinUp: has('join-up'), foalReading: has('foal-reading'), pedigreeReading: has('pedigree-reading'), crafting: has('stone-and-ribbon-crafting'), studManagement: has('stud-management'),
    ribbonSight: has('ribbon-sight'), routeMemory: has('route-memory'), terrainReading: has('terrain-reading'), weatherSense: has('weather-sense'), herdTracking: has('herd-tracking'), mapMaking: has('map-making'),
    fieldCare: has('field-care'), lamenessGrading: has('lameness-grading'), brandReading: has('brand-reading'), bloodTesting: has('blood-testing'), farriery: has('farriery'), feedScience: has('feed-science'),
    charge: has('charge'), mountedStrike: has('mounted-strike'), formation: has('formation'), standFastTraining: has('stand-fast-training'), bombproofing: has('bombproofing'),
  };
}
