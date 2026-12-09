// @ts-check
// THE MATERIAL GRADE - the Wurm chain's
// one law. Every unit the ground gives carries a grade g in 0..4 (Rough, Plain, Choice, Prime, Flawless); the Stores
// key carries it as a `#g` suffix, and the BARE KEY IS PLAIN, so every record, writ, listing and pin written before
// this round stays lawful.
//
// PURE and a LEAF: it imports its own table and nothing else, so the account service, the gather hosts, the works and
// the assembly can all ask it without pulling a ladder behind them. The numbers are the table's
// (tables/craft_grades.json, the `{"CRAFT_GRADES": doc}` form crates/tuo-tables runtime.rs loads and a server ruleset
// replaces wholesale - S31); nothing here writes one down twice.
//
// THE GRADE NEVER TOUCHES A STAT. It enters a piece only through the assembly (C2), where a slot's effective tier is
// `tier_s + GRADE_STEP[g_s]`: it moves the rung ceiling, never damage or armour.
import TABLE from './tables/craft_grades.json' with { type: 'json' };

/** @typedef {{ names: string[], step: number[], worth: number[], default: number, key_suffix: string,
 *   harvest: { base_by_band: number[], node: Record<string, number>, clean: number, tool: Record<string, number[]> },
 *   refine: { clean: number, cap: string } }} GradeTable */
const T = /** @type {GradeTable} */ (TABLE.CRAFT_GRADES);

/** The five grades' words, lowest first (design 2; the owner's decision of 2026-11-23). */
export const GRADE_NAMES = Object.freeze([...T.names]);
export const GRADE_MIN = 0;
export const GRADE_MAX = GRADE_NAMES.length - 1;
/** A bare key's grade - Plain. A key written before this round reads as one of these. */
export const DEFAULT_GRADE = T.default;
/** What a grade does to a slot's effective tier in the assembly (C2 reads this; design 2's GRADE_STEP). */
export const GRADE_STEP = Object.freeze([...T.step]);
/** What a graded unit is worth against a Plain one (C5's market and writ law multiplies by this; C1 only names it). */
export const GRADE_WORTH = Object.freeze([...T.worth]);
/** The suffix that carries the grade on a Stores key. */
export const GRADE_SUFFIX = T.key_suffix;

export const gradeOk = (/** @type {unknown} */ g) => Number.isInteger(g) && /** @type {number} */ (g) >= GRADE_MIN && /** @type {number} */ (g) <= GRADE_MAX;
export const clampGrade = (/** @type {number} */ g) => Math.max(GRADE_MIN, Math.min(GRADE_MAX, Math.trunc(g)));
/** A grade's word - "Prime". Null for no grade at all. */
export const gradeName = (/** @type {number} */ g) => (gradeOk(g) ? GRADE_NAMES[g] : null);
/** A graded unit's label: "Prime Mithril Ingot"; a Plain one is its plain name, as it was before this round. */
export const gradeLabel = (/** @type {number} */ g, /** @type {string} */ name) =>
  (gradeOk(g) && g !== DEFAULT_GRADE ? `${GRADE_NAMES[g]} ${name}` : name);
/** A graded unit's worth from a Plain one's (C5; rounded, never below 1 for a material worth anything). */
export const gradedValue = (/** @type {number} */ value, /** @type {number} */ g) =>
  (gradeOk(g) && value > 0 ? Math.max(1, Math.round(value * GRADE_WORTH[g])) : value);

// ─── THE KEY (design 2: `ingot:iron#3`; the bare key is Plain) ────────

/** One spelling of a grade: a single digit of the ladder, nothing padded, nothing signed (AUDIT 30 L1's law for the
 *  herb keys, kept: `ingot:iron#03` is no key). */
const SUFFIX_RE = /^(.+)#([0-9])$/;

/**
 * A Stores key read as `{ key, grade }` - the BARE key and the grade it carries - or null for a key no grade law
 * spells. A key with no suffix is Plain; it is NOT refused, because every key written before this round has none.
 * @param {unknown} key
 * @returns {{ key: string, grade: number }|null}
 */
export function parseGradedKey(key) {
  if (typeof key !== 'string' || key.length === 0) return null;
  const m = SUFFIX_RE.exec(key);
  if (!m) return key.includes(GRADE_SUFFIX) ? null : { key, grade: DEFAULT_GRADE };   // a stray `#` is no key
  const grade = Number(m[2]);
  if (!gradeOk(grade) || m[1].includes(GRADE_SUFFIX)) return null;   // past the ladder, or two suffixes
  return { key: m[1], grade };
}
/** The bare key under a graded one - what the material registry is asked for. The key itself when it carries none. */
export const bareKey = (/** @type {unknown} */ key) => parseGradedKey(key)?.key ?? null;
/** The grade a key carries - Plain for a bare one, null for a key no grade law spells. */
export const gradeOfKey = (/** @type {unknown} */ key) => parseGradedKey(key)?.grade ?? null;
/** The key a bare key and a grade make. Plain has ONE spelling - the bare key - so the Stores hold one row for it and
 *  every cap, median and pin written before this round still counts the same units. */
export const gradedKey = (/** @type {string} */ key, /** @type {number} */ g) =>
  (gradeOk(g) && g !== DEFAULT_GRADE ? `${key}${GRADE_SUFFIX}${g}` : key);
/** The one spelling of a key: `ingot:iron#1` is Plain Iron, which is written `ingot:iron`. Null for no key. */
export function canonicalKey(/** @type {unknown} */ key) {
  const p = parseGradedKey(key);
  return p ? gradedKey(p.key, p.grade) : null;
}
/** Whether a key is written the one way the Stores keep it (the service's bound: it stores no second spelling). */
export const gradedKeyOk = (/** @type {unknown} */ key) => typeof key === 'string' && canonicalKey(key) === key;

// ─── THE HARVEST (design 2; the service rolls it at /v1/prof/harvest) ─

/** The grade a gatherer's attribute band starts from, by the ACT_BANDS index 0..3 (professionLaw attributeBand). */
export const GRADE_BASE_BY_BAND = Object.freeze([...T.harvest.base_by_band]);
/** What the node it came out of is worth: a sapling costs one, an old-growth, a deep or dungeon vein and a motherlode
 *  each give one. They STACK - a deep motherlode is worth two (design 2's table, read as written). */
export const NODE_STEPS = Object.freeze({ ...T.harvest.node });
/** The clean act's step, at the node and at the work alike. */
export const CLEAN_STEP = T.harvest.clean;
/** The tool's rung as a step: `[always, chance of one more]`. A tool below Fine - every found rung - gives none, which
 *  is why the chain closes on itself: a Flawless unit wants a crafted pick, which wants Flawless units. */
export const TOOL_STEPS = Object.freeze(Object.fromEntries(Object.entries(T.harvest.tool).map(([k, v]) => [k, Object.freeze([...(/** @type {number[]} */ (v))])])));

/** The node states' step, summed; an unknown state is worth nothing (never a throw - the client reports these).
 *  @param {readonly string[]} [nodes] */
export function nodeStep(nodes = []) {
  if (!Array.isArray(nodes)) return 0;
  let step = 0;
  for (const n of nodes) step += NODE_STEPS[n] ?? 0;
  return step;
}
/** A tool rung's step on a unit `u` in [0, 1): its sure part, and its chance of one more.
 *  @param {string|null} [rung] a rarity id (the four crafted rungs alone give a step) @param {number} [u] */
export function toolStep(rung, u = 1) {
  const t = typeof rung === 'string' ? TOOL_STEPS[rung] : null;
  if (!t) return 0;
  return t[0] + (Number.isFinite(u) && u >= 0 && u < t[1] ? 1 : 0);
}
/**
 * THE GRADE A HARVEST IS BORN AT (design 2):
 *   g = clamp( GRADE_BASE[band] + nodeStep + (clean ? 1 : 0) + toolStep, 0, 4 )
 * `band` the gatherer's ACT_BANDS index, `nodes` the node's states, `clean` the act's honest bound, `tool` the rung of
 * the tool in hand, `u` the service's unit for the tool's chance. The service rolls this; the client's node state and
 * tool rung are a CLAIM worth at most +1 each (S31).
 * @param {{ band?: number, nodes?: readonly string[], clean?: boolean, tool?: string|null }} act
 * @param {number} [u]
 */
export function harvestGrade({ band = 1, nodes = [], clean = false, tool = null } = {}, u = 1) {
  const base = GRADE_BASE_BY_BAND[Number.isInteger(band) ? band : 1] ?? GRADE_BASE_BY_BAND[1];
  return clampGrade(base + nodeStep(nodes) + (clean ? CLEAN_STEP : 0) + toolStep(tool, u));
}

// ─── THE REFINE (design 2; the service rolls it at /v1/prof/smelt) ────

/** The clean act's step at a work - the same one. */
export const REFINE_CLEAN_STEP = T.refine.clean;
/**
 * THE GRADE A WORK PASSES ON (design 2):
 *   g_out = min( min(g_inputs) + (clean ? 1 : 0), max(g_inputs) )
 * A refiner can EQUALISE a batch - lift its worst unit to its best - and never exceed its best. That is the whole
 * chain: Flawless ingots need Flawless ore, which needs a deep or old-growth node, a clean act and a Superior+ tool.
 * Null for no inputs - a work with nothing in it makes nothing.
 * @param {readonly number[]} grades every input unit's grade
 * @param {{ clean?: boolean }} [opts]
 */
export function refineGrade(grades, { clean = false } = {}) {
  if (!Array.isArray(grades) || grades.length === 0) return null;
  let lo = GRADE_MAX;
  let hi = GRADE_MIN;
  for (const g of grades) {
    if (!gradeOk(g)) return null;   // a batch with a unit no grade law spells refines to nothing
    if (g < lo) lo = g;
    if (g > hi) hi = g;
  }
  return Math.min(lo + (clean ? REFINE_CLEAN_STEP : 0), hi);
}
