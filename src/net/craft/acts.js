// @ts-check
// CRAFT-C2 (CRAFTING-DESIGN.md 9, S32): THE ACT BODIES the account service calls - `/v1/prof/craft` with a fill and a
// station, and `/v1/stations/{list,build,rebuild,use,fee,ledger}` - as PURE DECISIONS: state and dice in, the answer
// and the rows to write out. Nothing here reads a database or a clock; server-account/src/professions.js wraps each
// (the `rid` idempotency, the rate window, the Stores spend inside the one batch, the escrow write) the way
// craftAtAnvil wraps today's roll. The client runs the same bodies offline (no session) with its own seed, and for
// the window's preview online - the service's answer is the piece's.
//
// What the service must hold (the S32 row): `craft_stations` (sid, station, tier, owner, fee, uses, built, where),
// `station_ledger` (sid, owner, user, fee, at) and the fill spent under its graded keys at the pattern's counts.
import { rankOfXp } from '../professionLaw.js';
import { qualityOdds, rollQuality, qualitySteps, masterworkSpec, recipeOpen, craftCount, carriesMark, makerMark, FLAWLESS } from '../recipeLaw.js';
import { resolveRecipe, fillCheck, fillSpends, recipeDiscovered, legacyOfFill, normalFill } from './recipes.js';   // CRAFT-C3: a found piece in a slot
import { assemble, heaviestSlot } from './assembly.js';
import { finishOf, workGradeOf, burnOutcome, precisionOf } from './heat.js';
import { stationOf, stationBuildCheck, stationBuildCost, stationRebuildCost, stationFeeOk, stationBuilt, newStation, stationUse, stationUsable, stationRebuild, stationSetFee, stationFeeEntry, heldAtOrAbove } from './stations.js';
import { CRAFTABLE_TIERS } from './ladder.js';
import { bookTierOf, bookBindCost, pageOfMade, pageCheck, refillFromStores, bookWrite, paperOfPattern, PAPER_KEY } from './books.js';   // CRAFT-C5: the recipe books
import { craftRecipeOf } from './recipes.js';
import { repairPlan, repairProfessionOf } from './repair.js';   // CRAFT-C4: the sink - a station repair, a salvage
import { salvageYield } from './salvage.js';

/** @typedef {import('./stations.js').StationRecord} StationRecord */
/** @typedef {import('./slots.js').Fill} Fill */
/** @typedef {import('./books.js').Page} Page */
/** @typedef {import('./books.js').Book} Book */
/** The service's context: the character's ranks by profession, its choices (`{ 50, 100 }` of the craft's track), what the
 *  Stores hold at a graded key, the dice (a unit in [0, 1) a call), the station record the craft stands at (null = by
 *  hand), the halls' steps, C3's depth and spec ceiling, the patterns this account has found.
 *  @typedef {{ ranks?: Record<string, number>, specs?: { 50?: string|null, 100?: string|null }, held?: (key: string) => number, dice?: () => number,
 *    station?: StationRecord|null, halls?: number, spec?: string|null, found?: ReadonlySet<string>|null, now?: number }} CraftCtx */

const DICE = () => 0.5;
/** CRAFT-C2b: THE WORD a body carries to ask this craft of the service (`v`) - a body without it is the old route's
 *  (clean, heartwood, dye: professions.js craftAtAnvil) for one deploy, until C6's windows retire the old acts. */
export const CRAFT_ASK_V = 'c2';
/** The precision a client claims, read as the finish word - never more than +1 (heat.js FINISH_STEPS); a claim off
 *  [0, 1], or none, is a Plain finish; `cold` and `burned` are the machine's own words and pass through. */
export function claimedFinish(/** @type {unknown} */ precision) {
  if (precision === 'cold' || precision === 'burned') return precision;
  if (typeof precision === 'string' && ['flawless', 'clean', 'plain', 'rough'].includes(precision)) return precision;
  if (typeof precision === 'number' && Number.isFinite(precision) && precision >= 0 && precision <= 1) return finishOf(precision);
  if (precision && typeof precision === 'object' && 'heat' in precision) {
    const p = precisionOf(/** @type {any} */ (precision));
    return p.kind === 'finish' ? finishOf(p.p) : p.kind;
  }
  return 'plain';
}
/**
 * `/v1/prof/craft` {recipe, fill?, station?, precision, name?} -> {ok, pattern, recipe, fill, spends, A, ceilings, G, rung, finish,
 * seed, count, maker, marked, station} | {error}. `recipe` a legacy id (its default fill) or a pattern id with `fill`.
 * The dice are drawn in one order the twin replays: the work roll, the seed, then (burned, from Masterwork) the slag.
 * @param {{ recipe: unknown, fill?: Fill|null, station?: string|null, precision?: unknown, name?: string|null }} ask
 * @param {CraftCtx} ctx
 */
export function craftAct({ recipe, fill = null, station = null, precision = 'plain', name = null }, ctx = {}) {
  const { ranks = {}, specs = {}, held = () => 0, dice = DICE, halls = 0, spec = null, found = null } = ctx;
  const res = resolveRecipe(recipe, fill);
  if (!res) return { error: 'bad-recipe' };
  const { row, legacy } = res;
  if (!recipeDiscovered(row, found)) return { error: 'recipe-hidden' };
  const r = legacy ?? legacyOfFill(row, res.fill);
  if (!r) return { error: 'bad-recipe' };
  const rank = ranks[r.profession] ?? ranks[row.profession] ?? 0;
  if (!recipeOpen(r, rank, specs)) return { error: 'prof-rank' };
  // the station: the record handed in (a built one with a use left), else by hand / the town's Hearth by its word
  const rec = ctx.station ?? (station ? newStation({ sid: station, station }) : null);
  if (station && !rec) return { error: 'station-tier' };   // a station word no table knows
  const stationId = rec?.station ?? 'hand';
  if (!stationOf(stationId)) return { error: 'station-tier' };
  if (!stationUsable(rec ?? null) && rec) return { error: 'station-spent' };
  // the fill (an assembly) or the legacy spend (arrows, a siege work - no rung, the law of before)
  const assembled = !!row.family;
  if (assembled) { const bad = fillCheck(row, res.fill); if (bad) return bad; }
  const useFill = assembled ? /** @type {Fill} */ (normalFill(row, res.fill)) : null;   // CRAFT-C3: a found piece reads as its make's graded key from here on
  const spends = assembled ? fillSpends(row, /** @type {Fill} */ (useFill), res.extra) : r.inputs.map((i) => ({ key: i.key, n: i.n }));
  const short = spends.filter((s) => !(/** @type {any} */ (s).found) && heldAtOrAbove(held, s.key) < s.n);   // CRAFT-C3: a found piece is the pack's, never the Stores'
  if (short.length) return { error: 'fill-short', short: short.map((s) => [s.key, s.n - heldAtOrAbove(held, s.key)]) };
  // the finish the client claims, the roll the service makes
  const finish = claimedFinish(precision);
  const u = dice();
  const seed = Math.floor(dice() * 4294967296) >>> 0;
  const pre = assembled ? assemble({ family: row.family, fill: useFill, station: stationId, G: FLAWLESS, spec }) : null;
  if (finish === 'cold') return { ok: false, cold: true, pattern: row.id, recipe: r.id, station: stationId, A: pre?.A ?? 0, ceilings: pre?.ceilings ?? null };
  if (finish === 'burned') {
    const reach = pre ? lowest(pre.ceilings.material, pre.ceilings.station) : 'common';
    const burn = burnOutcome(reach, dice());
    const lost = burn.lost === 'all_slots' ? spends : (() => { const h = heaviestSlot(row.family, useFill); const unit = h && useFill ? useFill[h] : null; return unit ? [{ key: unit.key, n: Math.max(1, row.slots[h ?? ''] ?? 1) }] : spends.slice(0, 1); })();
    return { ok: false, burned: true, pattern: row.id, recipe: r.id, station: stationId, lost, slag: burn.slag, A: pre?.A ?? 0, ceilings: pre?.ceilings ?? null };
  }
  // the finish IS the clean act now (one step, never two): the recipe law's other steps (the family's spec, a Warforged
  // ingot, Hardened Leather) and the halls' stand beside it; heat.js lays the finish's own step and the cap on
  const steps = qualitySteps(r, { clean: false, spec50: specs[50] ?? null, heartwood: false }) + Math.max(0, halls | 0);
  const G = workGradeOf({ rolled: rollQuality(u, qualityOdds(rank - r.rank, { masterwright: masterworkSpec(specs[100] ?? null, r) })), steps, finish });
  const out = assembled ? assemble({ family: row.family, fill: useFill, station: stationId, G, spec }) : null;
  const maker = makerMark(name);
  return {
    ok: true, pattern: row.id, recipe: r.id, fill: useFill, spends, A: out?.A ?? 0, ceilings: out?.ceilings ?? null,
    G, rung: out?.rung ?? null, finish, seed, count: craftCount(r, specs[100] ?? null, specs[50] ?? null), maker,
    marked: carriesMark(r, G, specs[100] ?? null), station: stationId, stationAfter: rec ? stationUse(rec) : null,
    fee: rec && ctx.now != null ? stationFeeEntry(rec, 'user', ctx.now) : null,
  };
}
const lowest = (/** @type {string} */ a, /** @type {string} */ b) => (CRAFTABLE_TIERS.indexOf(a) <= CRAFTABLE_TIERS.indexOf(b) ? a : b);

/** `/v1/stations/build` {station, sid, fee?, where?} -> {ok, record, spends} | {error, short?}. `depth` C3's tally for the pattern. */
export function stationBuildAct(/** @type {{ station: string, sid: string, owner: string, fee?: number, where?: string|null }} */ { station, sid, owner, fee = 0, where = null }, /** @type {{ depth?: number, held?: (key: string) => number, now?: number }} */ { depth = 0, held = () => 0, now = 0 } = {}) {
  if (!stationBuilt(station)) return { error: 'station-tier' };
  const bad = stationBuildCheck({ station, depth, held });
  if (bad) return bad;
  if (!stationFeeOk(station, fee)) return { error: 'station-fee' };
  const record = newStation({ sid, station, owner, fee, built: now, where });
  return record ? { ok: true, record, spends: (stationBuildCost(station) ?? []).map(([key, n]) => ({ key, n })) } : { error: 'station-tier' };
}
/** `/v1/stations/rebuild` {sid} -> {ok, record, spends} | {error}: the owner's, at uses 0, a quarter of the build. */
export function stationRebuildAct(/** @type {{ record: StationRecord|null, by: string }} */ { record, by }, /** @type {{ held?: (key: string) => number, now?: number }} */ { held = () => 0, now = 0 } = {}) {
  if (!record) return { error: 'station-none' };
  if (record.owner !== by) return { error: 'station-owner' };
  const next = stationRebuild(record, now);
  if (!next) return { error: 'station-not-spent' };
  const cost = stationRebuildCost(record.station) ?? [];
  const short = cost.filter(([k, n]) => heldAtOrAbove(held, k) < n);
  if (short.length) return { error: 'station-build-short', short: short.map(([k, n]) => [k, n - heldAtOrAbove(held, k)]) };
  return { ok: true, record: next, spends: cost.map(([key, n]) => ({ key, n })) };
}
/** `/v1/stations/use` {sid, by} -> {ok, record, fee} | {error}: one use off, the fee to the owner's escrow (null for a free station). */
export function stationUseAct(/** @type {{ record: StationRecord|null, by: string }} */ { record, by }, /** @type {{ now?: number }} */ { now = 0 } = {}) {
  if (!record) return { error: 'station-none' };
  const next = stationUse(record);
  if (!next) return { error: 'station-spent' };
  return { ok: true, record: next, fee: stationFeeEntry(record, by, now) };
}
/** `/v1/stations/fee` {sid, by, fee} -> {ok, record} | {error}: the owner sets it, within the tier's most. */
export function stationFeeAct(/** @type {{ record: StationRecord|null, by: string, fee: number }} */ { record, by, fee }) {
  if (!record) return { error: 'station-none' };
  if (record.owner !== by) return { error: 'station-owner' };
  const next = stationSetFee(record, fee);
  return next ? { ok: true, record: next } : { error: 'station-fee' };
}
/** `/v1/stations/ledger` {owner, rows} -> {ok, owed, rows}: an owner's escrow - every fee paid at their stations, summed. */
export function stationLedgerAct(/** @type {{ owner: string, rows: readonly { sid: string, owner: string, user: string, fee: number, at: number }[] }} */ { owner, rows }) {
  const mine = rows.filter((r) => r.owner === owner);
  return { ok: true, owed: mine.reduce((s, r) => s + r.fee, 0), rows: mine };
}
/** `/v1/stations/list` {records, where?, owner?} -> {ok, stations}: what stands here (or everywhere), spent ones marked. */
export function stationListAct(/** @type {{ records: readonly StationRecord[], where?: string|null, owner?: string|null }} */ { records, where = null, owner = null }) {
  const out = records.filter((r) => (where == null || r.where === where) && (owner == null || r.owner === owner))
    .map((r) => ({ ...r, usable: stationUsable(r), ceiling: stationOf(r.station)?.ceiling ?? null }));
  return { ok: true, stations: out };
}
/** The rank a track's XP stands at, re-said for the service's wrapper (professionLaw's). */
export { rankOfXp };

// ─── CRAFT-C5: THE RECIPE BOOKS (CRAFTING-DESIGN.md "Recipe books") ───

/** `/v1/books/bind` {tier} -> {ok, tier, spends} | {error, short?}: a book bound at the bench of paper and leather (books.js
 *  bind), the Stores charged at the grades held or better. The client mints the item off the answer (recipeBookItems.js). */
export function bookBindAct(/** @type {{ tier: unknown }} */ { tier }, /** @type {{ held?: (key: string) => number }} */ { held = () => 0 } = {}) {
  const row = bookTierOf(tier);
  if (!row) return { error: 'book-tier' };
  const cost = bookBindCost(row.id) ?? [];
  const short = cost.filter(([k, n]) => heldAtOrAbove(held, k) < n);
  if (short.length) return { error: 'book-bind-short', short: short.map(([k, n]) => [k, n - heldAtOrAbove(held, k)]) };
  return { ok: true, tier: row.id, spends: cost.map(([key, n]) => ({ key, n })) };
}
/** "Save recipe": the Made of a successful craft (craftAct's answer) written into a book carried as a page under `id` (the
 *  client's 16 hex) -> {ok, page, pages} | {error}: `page-made` the answer is no assembled craft (a refusal, cold, burned,
 *  a legacy work), `book-tier` / `book-full` / `page-dup` the book's. Client-side alone: the page proves nothing - a
 *  re-use runs the normal law - so the service keeps no page. */
export function bookSaveAct(/** @type {{ book: Book|null, made: unknown, id: string }} */ { book, made, id }) {
  const page = pageOfMade(made, id);
  if (!page) return { error: 'page-made' };
  const w = bookWrite(book, page);
  return 'error' in w ? w : { ok: true, page, pages: w.pages };
}
/**
 * "Use recipe": `/v1/books/use` {page, station?, precision?, name?} -> craftAct's answer with `page` (its id) and
 * `substituted` ([slot, asked, used] where a lesser grade stood in) | {error}. The page is checked against its pattern
 * (books.js pageCheck - the service's validation of a re-use), the slots re-filled from the Stores (refillFromStores),
 * the page's pattern counted FOUND (a page read is a schematic - discovery.js), then the normal craft runs: a shortcut,
 * never a stat guarantee. The station and finish are the caller's (the page's are what it was made at, a suggestion).
 * @param {{ page: unknown, station?: string|null, precision?: unknown, name?: string|null }} ask @param {CraftCtx} ctx
 */
export function bookUseAct({ page, station = null, precision = 'plain', name = null }, ctx = {}) {
  const row = craftRecipeOf(/** @type {any} */ (page)?.pattern);
  const bad = pageCheck(row, page);
  if (bad) return bad;
  const p = /** @type {Page} */ (page);
  const { fill, substituted } = refillFromStores(/** @type {any} */ (row), p, ctx.held ?? (() => 0));
  const found = new Set([...(ctx.found ?? []), p.pattern]);
  const out = craftAct({ recipe: p.pattern, fill, station: station ?? (ctx.station ? null : p.station), precision, name }, { ...ctx, found });
  return 'error' in out ? out : { ...out, page: p.id, substituted };
}
/** "Copy": a page of one book written into another -> {ok, page, pages, spends} | {error, short?}: the copy costs the
 *  pattern's paper (books.js paperOfPattern, PAPER_KEY) from the Stores - `book-paper-short` names the want; the page is
 *  checked against its pattern; `to` takes bookWrite's refusals. The service charges the paper (`/v1/books/copy`); the
 *  client writes the page. */
export function bookCopyAct(/** @type {{ page: unknown, to: Book|null }} */ { page, to }, /** @type {{ held?: (key: string) => number }} */ { held = () => 0 } = {}) {
  const row = craftRecipeOf(/** @type {any} */ (page)?.pattern);
  const bad = pageCheck(row, page);
  if (bad) return bad;
  const w = bookWrite(to, page);
  if ('error' in w) return w;
  const n = paperOfPattern(row);
  const have = heldAtOrAbove(held, PAPER_KEY);
  if (have < n) return { error: 'book-paper-short', short: [[PAPER_KEY, n - have]] };
  return { ok: true, page: /** @type {Page} */ (page), pages: w.pages, spends: [{ key: PAPER_KEY, n }] };
}

// ─── CRAFT-C4: THE SINK (CRAFTING-DESIGN.md 6) - repair and salvage ───

/** @typedef {import('./durability.js').Piece} Piece */
/**
 * `/v1/prof/repair` {item, station?} -> repair.js's plan with `spends` (the hit slot's units at a grade below the piece's)
 * | {error, short?}: the piece's refusals in the law's order (repair-not / repair-magic / repair-undamaged / repair-spent /
 * repair-station / repair-rank), then `repair-short` with the want. The station is the record handed in (a built one)
 * or the word (hand, hearth); the rank the pattern's profession's. The client lays the plan on the piece (repairApply);
 * the service answers the maximum IT computed (S52) and the client takes that one.
 * @param {{ item: Piece, station?: string|null }} ask @param {CraftCtx} ctx
 */
export function repairAct({ item, station = null }, ctx = {}) {
  const { ranks = {}, held = () => 0 } = ctx;
  const rec = ctx.station ?? (station ? newStation({ sid: station, station }) : null);
  if (station && !rec) return { error: 'station-tier' };
  const stationId = rec?.station ?? 'hearth';
  if (rec && !stationUsable(rec)) return { error: 'station-spent' };
  const plan = repairPlan(item, { station: stationId, rank: ranks[repairProfessionOf(item)] ?? 0 });
  if ('error' in plan) return plan;
  const short = plan.spends.filter((s) => heldAtOrAbove(held, s.key) < s.n);
  if (short.length) return { error: 'repair-short', short: short.map((s) => [s.key, s.n - heldAtOrAbove(held, s.key)]) };
  return { ...plan, station: stationId, stationAfter: rec ? stationUse(rec) : null, fee: rec && ctx.now != null ? stationFeeEntry(rec, 'user', ctx.now) : null };
}
/**
 * `/v1/prof/salvage` {item} -> {ok, pattern, family, grade, yields, prestige, botched} | {error}: what the piece comes apart
 * into (salvage.js) - the Stores' gain; `salvage-not` for a piece no pattern makes. Any piece a pattern makes salvages,
 * spent or broken or whole: the piece is gone, the client drops it, the service credits the Stores (capped per key).
 * @param {{ item: Piece }} ask
 */
export function salvageAct({ item }) {
  const y = salvageYield(item);
  if (!y || !y.yields.length) return { error: 'salvage-not' };
  return y;
}
