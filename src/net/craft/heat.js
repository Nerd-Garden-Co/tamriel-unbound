// @ts-check
// CRAFT-C2 (CRAFTING-DESIGN.md 4): THE ONE HEAT MACHINE'S OUTCOME SCALE - what a finish is WORTH. The machine itself
// is systems/craftMinigame.js (built 3 Nov: a heat gauge, a sliding band, a finish); this is the law that reads where
// the finish landed and says what it does to the craft:
//
//   p = 1 - |heat - peak| / (band / 2)      when the heat stands in the band
//   Flawless >= 0.85  +1 step, and the Exquisite door (a grade-4 roll may stand)
//   Clean    >= 0.55  +1 (today's `clean`)       Plain >= 0.25  0       Rough  < 0.25  -1
//   Cold (under the band): retry, nothing lost.  Burned (over it): the burn table below.
//
// Server authority stays as today: the precision is the client's CLAIM worth at most one step; the dice are the
// service's (recipeLaw qualityOdds / rollQuality); the work grade G in 0..4 comes back. PURE: its own table beside the
// machine's; the six older acts (HEAT_ACT strikes, PLANE, STITCH, CHISEL, FACET, the pan) are retired to the machine by
// the maker windows (C6) - their attribute band becomes the machine's `skillLevel` input here.
import TABLE from './tables/craft_minigame.json' with { type: 'json' };
import { MINIGAME, createCraft, effectiveBand } from '../../systems/craftMinigame.js';
import { FLAWLESS } from '../recipeLaw.js';
import { CRAFTABLE_TIERS, rungOf } from './ladder.js';
import { STATION_BAND_PER_TIER } from './stations.js';

/** @type {{ disciplines: Record<string, { heatRate: number, coolRate: number, bandBase: number, peakSkew: number }>, discipline_of: Record<string, string>,
 *   finish: Record<string, number>, steps: Record<string, number>, grade_cap: Record<string, number>, burn: { below_fine: string, fine_up: string, destroy_from: string, destroy: number } }} */
const T = /** @type {any} */ (TABLE.CRAFT_MINIGAME);

/** The disciplines' parameter sets - the machine's five (held equal to craftMinigame.MINIGAME by test) and three more. */
export const HEAT_DISCIPLINES = Object.freeze(Object.fromEntries(Object.entries(T.disciplines).map(([k, v]) => [k, Object.freeze({ ...v })])));
/** A profession's discipline on the machine (outfitting plays as tailoring). */
export const heatDiscipline = (/** @type {string} */ profession) => (T.discipline_of[profession] ?? (HEAT_DISCIPLINES[profession] ? profession : 'alchemy'));
/** The four finishes, best first, with the precision each starts at. */
export const FINISHES = Object.freeze(['flawless', 'clean', 'plain', 'rough']);
export const FINISH_AT = Object.freeze({ ...T.finish });
export const FINISH_STEPS = Object.freeze({ ...T.steps });
/** The work grade a finish lets stand: Flawless opens the top grade (design 4's "a grade-4 roll may stand"), every
 *  other finish caps the craft at Keen. */
export const FINISH_GRADE_CAP = Object.freeze({ ...T.grade_cap });
export const BURN = Object.freeze({ ...T.burn });

/** The precision of a finish at `heat` for a band `band` wide about `peak`: `{ kind: 'finish', p }` in the band, `cold`
 *  under it, `burned` over it. The machine's own test is the same three (craftMinigame finish()). */
export function precisionOf(/** @type {{ heat: number, peak: number, band: number }} */ { heat, peak, band }) {
  const half = Math.max(1e-9, band / 2);
  if (!Number.isFinite(heat)) return { kind: /** @type {'cold'} */ ('cold'), p: 0 };
  if (heat < peak - half) return { kind: /** @type {'cold'} */ ('cold'), p: 0 };
  if (heat > peak + half) return { kind: /** @type {'burned'} */ ('burned'), p: 0 };
  return { kind: /** @type {'finish'} */ ('finish'), p: Math.max(0, Math.min(1, 1 - Math.abs(heat - peak) / half)) };
}
/** The finish word a precision earns. */
export function finishOf(/** @type {number} */ p) {
  if (!Number.isFinite(p)) return 'rough';
  if (p >= FINISH_AT.flawless) return 'flawless';
  if (p >= FINISH_AT.clean) return 'clean';
  if (p >= FINISH_AT.plain) return 'plain';
  return 'rough';
}
/** A finish's step on the work-grade roll; a word off the table is Rough's. */
export const finishStep = (/** @type {unknown} */ finish) => FINISH_STEPS[/** @type {string} */ (finish)] ?? FINISH_STEPS.rough;
/** Whether a finish counts as today's `clean` act (the honest bound, worth one step). */
export const finishClean = (/** @type {unknown} */ finish) => finishStep(finish) >= 1;
/**
 * THE WORK GRADE OF A CRAFT: the service's roll, then the steps the recipe law already counts (recipeLaw qualitySteps,
 * with `clean` = the finish's, and the halls' - the caller sums them as `steps`), then the finish's own step, clamped
 * to the grade the finish lets stand. The roll is the service's (rollQuality on qualityOdds); this reads it.
 * @param {{ rolled: number, steps?: number, finish?: string }} craft
 */
export function workGradeOf({ rolled, steps = 0, finish = 'plain' }) {
  const cap = FINISH_GRADE_CAP[finish] ?? FINISH_GRADE_CAP.rough;
  const g = (Number.isInteger(rolled) ? rolled : 0) + Math.max(0, steps | 0) + finishStep(finish);
  return Math.max(0, Math.min(FLAWLESS, cap, g));
}
/** The rung's index on the machine's band (craftMinigame bandWidth: 0 common .. 4 exquisite): a found tier is 0, a
 *  crafted-only rung its k. */
export const bandIndexOf = (/** @type {unknown} */ rung) => rungOf(rung) ?? 0;
/** The band a craft is held in - the machine's law, the station's tier widening it by the stations table's step. */
export function craftBand(/** @type {{ profession: string, rung?: string, skillLevel?: number, stationTier?: number, craftCount?: number }} */ { profession, rung = 'common', skillLevel = 1, stationTier = 1, craftCount = 0 }) {
  return effectiveBand({ tierIndex: bandIndexOf(rung), discipline: heatDiscipline(profession), skillLevel, stationTier, craftCount });
}
/** What a BURNED finish costs, by the rung the attempt could have reached (design 4): below Fine the heaviest slot's
 *  units, from Fine every slot's, from Masterwork and a slag roll - `u` in [0, 1) the service's unit. */
export function burnOutcome(/** @type {string} */ ceiling, /** @type {number} */ u = 1) {
  const at = CRAFTABLE_TIERS.indexOf(ceiling);
  const fine = CRAFTABLE_TIERS.indexOf('fine');
  const destroyFrom = CRAFTABLE_TIERS.indexOf(BURN.destroy_from);
  const lost = at >= fine ? BURN.fine_up : BURN.below_fine;
  const slag = at >= destroyFrom && Number.isFinite(u) && u >= 0 && u < BURN.destroy;
  return { lost, slag };
}
/**
 * ONE CRAFT RUN FRAME FOR FRAME on the machine - the trace the twin replays (crafting_heat_pins): `frames` the
 * `[dt, feed]` pairs fed in order, then the finish. Answers the band the craft stood in, every frame's heat, where the
 * finish landed and what it earned.
 * @param {{ profession: string, rung?: string, skillLevel?: number, stationTier?: number, craftCount?: number, frames: readonly (readonly [number, boolean])[] }} run
 */
export function runCraft({ profession, rung = 'common', skillLevel = 1, stationTier = 1, craftCount = 0, frames }) {
  const discipline = heatDiscipline(profession);
  const craft = createCraft({ discipline, tierIndex: bandIndexOf(rung), skillLevel, stationTier, craftCount });
  const heats = [];
  for (const [dt, feed] of frames) { craft.tick(dt, feed); heats.push(round(craft.state().heat)); }
  const s = craft.state();
  const result = craft.finish();
  const prec = precisionOf({ heat: s.heat, peak: s.peak, band: s.band });
  const finish = prec.kind === 'finish' ? finishOf(prec.p) : null;
  return { discipline, band: round(s.band), peak: s.peak, heats, kind: result.kind, p: round(prec.p), finish, step: finish ? finishStep(finish) : null };
}
const round = (/** @type {number} */ x) => Math.round(x * 1e6) / 1e6;
/** The machine's own numbers, for the test that holds the table to them. */
export const MACHINE_DISCIPLINES = MINIGAME;
/** The band's step per station tier, re-said here so a reader of the heat has it beside the finish. */
export const HEAT_BAND_PER_STATION_TIER = STATION_BAND_PER_TIER;
