// @ts-check
// The maker window's model, pure: state in, the view out, so the Rust twin replays the same window.
// Every law here is another file's; this only reads them in the window's order.
import { CRAFT_RECIPES, craftRecipeOf, resolveRecipe, fillCheck, fillSpends, legacyOfFill, normalFill, recipeDiscovered, isFoundUnit } from '../../net/craft/recipes.js';
import { legacyRecipe } from '../../net/craft/recipeTable.js';
import { slotsOf, fillOk } from '../../net/craft/slots.js';
import { assemble, effectiveTiers, lowerRung } from '../../net/craft/assembly.js';
import { STATION_TIERS, stationOf, stationBuildCost, stationRebuildCost, stationBuildCheck, stationUsable, stationSkin, heldAtOrAbove, newStation } from '../../net/craft/stations.js';
import { FINISHES, FINISH_GRADE_CAP, workGradeOf, precisionOf, finishOf, finishStep, craftBand, heatDiscipline } from '../../net/craft/heat.js';
import { CRAFTABLE_TIERS, ladderRank } from '../../net/craft/ladder.js';
import { parseGradedKey, DEFAULT_GRADE } from '../../net/craft/grades.js';
import { foundAsFill, foundFillKeyGraded } from '../../net/craft/rungs.js';
import { craftedAt, foundBest, pieceStats, mintCrafted, baseOf, LAW_FAMILIES } from '../../net/craft/statLaw.js';
import { bookCapacity, refillFromStores, paperOfPattern, PAPER_KEY, pageOfMade } from '../../net/craft/books.js';
import { booksCarried } from '../../systems/professions/recipeBookItems.js';
import { qualityOdds, qualitySteps, masterworkSpec, recipeOpen, FLAWLESS, ARMOR_PLATE } from '../../net/recipeLaw.js';
import { slotWord, stationWord, finishWord, craftRefusalWord, bookWord, pageLine, substitutedLine } from './craftWords.js';
import { rungWord, foundFillLine, RUNG_REFUSALS } from './rungWords.js';
import * as W from './makerWords.js';

/** @typedef {import('../../net/craft/stations.js').StationRecord} StationRecord */
/**
 * What the window hands the model. `stores` the Stores by graded key (or `held`); `stations` the built records standing
 * here; `town` whether a town station (the Hearth) stands here; `pack` the pack's items (found pieces, books); `heat` the
 * machine's state at this frame; `answer` the service's last craft answer; `book` the book and page picked by pack
 * index and page id; `found` the patterns this account has found.
 * @typedef {{ profession: string, pattern?: string|null, fill?: Record<string, any>|null, station?: string|null, stations?: readonly StationRecord[],
 *   town?: boolean, stores?: Record<string, number>, held?: (key: string) => number, pack?: readonly any[], ranks?: Record<string, number>,
 *   specs?: { 50?: string|null, 100?: string|null }, depth?: number, spec?: string|null, halls?: number, finish?: string|null,
 *   heat?: { heat: number, peak: number, band: number, inBand?: boolean }|null, answer?: any, book?: { book?: number|null, page?: string|null }|null,
 *   found?: Iterable<string>|null, name?: string|null, nameOf?: (key: string) => string, craftCount?: number, skillLevel?: number, owner?: string|null }} MakerState
 */

const heldOf = (/** @type {MakerState} */ s) => (typeof s.held === 'function' ? s.held : (/** @type {string} */ k) => s.stores?.[k] ?? 0);
const nameOf = (/** @type {MakerState} */ s) => (typeof s.nameOf === 'function' ? s.nameOf : (/** @type {string} */ k) => k);
const foundOf = (/** @type {MakerState} */ s) => (s.found ? new Set(s.found) : null);
const rankOf = (/** @type {MakerState} */ s, /** @type {string} */ profession) => s.ranks?.[profession] ?? 0;
const PREVIEW_SEED = 7;

/** The patterns a profession's window lists, in the table's order - every assembled row; the locked ones with their hint. */
export function makerPatterns(/** @type {MakerState} */ state) {
  const found = foundOf(state);
  return CRAFT_RECIPES.filter((r) => r.profession === state.profession && r.family != null).map((r) => {
    const locked = !recipeDiscovered(r, found);
    const open = recipeOpen(legacyRecipe(r.recipes[0]), rankOf(state, r.profession), state.specs ?? null);
    return { id: r.id, word: r.pattern, family: r.family, rank: r.rank, tier: r.tier, station: r.station, locked, open, picked: state.pattern === r.id,
      line: W.patternLine({ word: r.pattern, rank: r.rank, locked, open }), hint: locked ? W.hiddenHint({ station: r.station }) : null };
  });
}
/** The Stores' candidates a slot may take, best effective tier first: `{ key, bare, grade, n, e, name, enough }`. */
export function slotCandidates(/** @type {MakerState} */ state, /** @type {string|null} */ family, /** @type {any} */ slot, /** @type {number} */ need) {
  const held = heldOf(state), name = nameOf(state);
  const keys = state.stores ? Object.keys(state.stores) : [];
  const out = [];
  for (const key of keys) {
    const n = held(key);
    if (!(n > 0) || !fillOk(slot, key)) continue;
    const p = parseGradedKey(key);
    if (!p) continue;
    const e = tierOf(family, slot, key);
    out.push({ key, bare: p.key, grade: p.grade ?? DEFAULT_GRADE, gradeWord: W.gradeWord(p.grade ?? DEFAULT_GRADE), n, e, name: name(key), enough: n >= Math.max(1, need), line: W.candidateLine({ name: name(key), n }) });
  }
  return out.sort((a, b) => (b.e ?? 0) - (a.e ?? 0) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}
/** One key's effective tier in a slot (assembly.js effectiveTiers over a one-slot fill). */
const tierOf = (/** @type {string|null} */ family, /** @type {any} */ slot, /** @type {string} */ key) => effectiveTiers(family, { [slot.id]: { key, n: 1 } }).find((s) => s.id === slot.id)?.e ?? null;
/** THE DEFAULT FILL: the pattern's legacy default (the first recipe's inputs), each slot then raised to the best the Stores
 *  hold for it that covers the count (CRAFTING-DESIGN.md 3: "assemblyOf auto-fill becomes the DEFAULT fill the player may
 *  change slot by slot"). An optional slot the Stores hold nothing for stays empty. */
export function defaultFill(/** @type {MakerState} */ state, /** @type {any} */ row) {
  const def = resolveRecipe(row.recipes[0])?.fill ?? {};
  /** @type {Record<string, { key: string, n: number }>} */
  const out = {};
  const rank = rankOf(state, row.profession);
  for (const s of slotsOf(row.family) ?? []) {
    const need = row.slots[s.id] ?? 0;
    const enough = slotCandidates(state, row.family, s, need).filter((c) => c.enough);
    // a material slot's unit names the legacy recipe (its rank): the best held that the rank opens, else the best held
    const best = enough.find((c) => s.grade_only || recipeOpen(legacyOfFill(row, { [s.id]: { key: c.key, n: 1 } }), rank, state.specs ?? null)) ?? enough[0] ?? null;
    const d = def[s.id];
    if (best) out[s.id] = { key: best.key, n: Math.max(1, need) };
    else if (d && need > 0) out[s.id] = { key: d.key, n: Math.max(1, need) };
  }
  return out;
}
/** THE SLOT BOARD of a pattern: each slot, what it takes, the candidates, the found pieces it would take, what fills it now. */
export function makerSlots(/** @type {MakerState} */ state, /** @type {any} */ row, /** @type {Record<string, any>|null} */ fill) {
  const name = nameOf(state);
  const nf = normalFill(row, fill);
  const tiers = effectiveTiers(row.family, nf);
  return (slotsOf(row.family) ?? []).map((s) => {
    const need = row.slots[s.id] ?? 0;
    const optional = need === 0 || row.optional.includes(s.id);
    const unit = nf[s.id] ?? null;
    const e = tiers.find((x) => x.id === s.id)?.e ?? null;
    const found = (state.pack ?? []).map((item, index) => ({ item, index, f: foundAsFill(item) })).filter((x) => x.f && fillOk(s, foundFillKeyGraded(x.f)))
      .map((x) => ({ index: x.index, key: foundFillKeyGraded(/** @type {any} */ (x.f)), grade: /** @type {any} */ (x.f).grade, name: typeof x.item?.name === 'string' ? x.item.name : name(/** @type {any} */ (x.f).key),
        line: foundFillLine(slotWord(s.id), name(/** @type {any} */ (x.f).key), /** @type {any} */ (x.f).rarity) }));
    const p = unit?.key ? parseGradedKey(unit.key) : null;
    const filled = unit && unit.key ? { key: unit.key, n: unit.n ?? Math.max(1, need), grade: p?.grade ?? DEFAULT_GRADE, gradeWord: W.gradeWord(p?.grade ?? DEFAULT_GRADE), e, found: isFoundUnit(unit),
      name: isFoundUnit(unit) && typeof unit.item?.name === 'string' ? unit.item.name : name(unit.key), line: W.filledLine({ name: isFoundUnit(unit) && typeof unit.item?.name === 'string' ? unit.item.name : name(unit.key), n: unit.n ?? Math.max(1, need), e }) } : null;
    return { id: s.id, word: slotWord(s.id), w: s.w, stat: s.stat, gradeOnly: s.grade_only, takes: [...s.fills], need, optional,
      line: W.slotLine({ word: slotWord(s.id), need, takes: [...s.fills], stat: s.stat, gradeOnly: s.grade_only }), candidates: slotCandidates(state, row.family, s, need), found, filled, e };
  });
}
/** THE STATION: what the craft stands at (by hand, the town's Hearth, a built record by sid), its ceiling, the options
 *  here, what may be built here and what it costs (stations.js), the rebuild of a spent one. */
export function makerStation(/** @type {MakerState} */ state) {
  const held = heldOf(state);
  const records = state.stations ?? [];
  const town = state.town !== false;
  const options = [{ sid: 'hand', station: 'hand' }, ...(town ? [{ sid: 'hearth', station: 'hearth' }] : []), ...records.map((r) => ({ sid: r.sid, station: r.station }))]
    .map((o) => { const rec = records.find((r) => r.sid === o.sid) ?? newStation({ sid: o.sid, station: o.station }); const t = stationOf(o.station); return { sid: o.sid, id: o.station, word: stationWord(o.station), tier: t?.tier ?? 0, ceiling: t?.ceiling ?? null, usable: stationUsable(rec), fee: rec?.fee ?? 0, uses: rec?.uses ?? null, mine: !!rec?.owner && rec.owner === state.owner }; });
  const want = state.station ?? (town ? 'hearth' : 'hand');
  const picked = options.find((o) => o.sid === want) ?? options[0];
  const record = records.find((r) => r.sid === picked.sid) ?? newStation({ sid: picked.sid, station: picked.id });
  const builds = STATION_TIERS.filter((t) => t.build).map((t) => ({ id: t.id, word: stationWord(t.id), tier: t.tier, ceiling: t.ceiling, feeMax: t.fee_max ?? 0,
    cost: (stationBuildCost(t.id) ?? []).map(([key, n]) => ({ key, n, held: heldAtOrAbove(held, key), name: nameOf(state)(key) })), check: stationBuildCheck({ station: t.id, depth: state.depth ?? 0, held }) }));
  const spent = !!record && !stationUsable(record);
  const rebuild = spent ? (stationRebuildCost(record.station) ?? []).map(([key, n]) => ({ key, n, held: heldAtOrAbove(held, key), name: nameOf(state)(key) })) : null;
  return { ...picked, record, options, builds, rebuild, line: W.stationLine({ word: picked.word, tier: picked.tier, ceiling: picked.ceiling, fee: picked.fee, uses: picked.uses }) };
}
/** The DFU material index a legacy recipe's piece is minted at (a weapon's own, a plate's past ARMOR_PLATE, the rest 0). */
export function materialIndexOf(/** @type {any} */ row, /** @type {any} */ r) {
  const m = Number.isInteger(r?.material) ? r.material : 0;
  if (row.kind === 'weapon' || row.kind === 'staff' || row.kind === 'bow') return m;
  if (row.kind === 'plate' || row.kind === 'shield') return Math.max(0, m - ARMOR_PLATE);
  return 0;
}
const STAT_IDS = /** @type {const} */ (['damage', 'toHit', 'armor', 'cond', 'weight', 'points', 'lines', 'power']);
/** A piece's stats beside the found ceiling at its material: the families either side carries. */
function statLines(/** @type {any} */ piece, /** @type {number} */ m, /** @type {any} */ row) {
  if (!piece || !LAW_FAMILIES.includes(row.family)) return null;
  const mine = pieceStats(piece);
  const found = foundBest(row, m)?.best ?? null;
  return STAT_IDS.filter((id) => (mine[id] ?? 0) !== 0 || (found?.[id] ?? 0) !== 0).map((id) => ({ id, mine: mine[id], found: found?.[id] ?? 0, line: W.statLine(id, mine[id], found?.[id] ?? 0) }));
}
/**
 * THE PREVIEW: the fill checked (the refusal, if any), the assembly A and its ceilings, the rung every finish would reach
 * with its odds (the work roll's odds - recipeLaw qualityOdds - through C2's steps and the finish's step and cap, then
 * the assemble law at each G), the grade odds per finish, the spends and what is short, and the stat preview (a dry mint
 * at the chosen finish's likeliest rung beside the found ceiling - statLaw craftedAt / foundBest).
 */
export function makerPreview(/** @type {MakerState} */ state, /** @type {any} */ row, /** @type {Record<string, any>|null} */ fill, /** @type {string} */ stationId) {
  const held = heldOf(state), name = nameOf(state);
  const nf = normalFill(row, fill);
  const bad = fillCheck(row, nf);
  const r = legacyOfFill(row, bad ? null : nf);
  const rank = rankOf(state, r?.profession ?? row.profession);
  const open = recipeOpen(r, rank, state.specs ?? null);
  const pre = assemble({ family: row.family, fill: bad ? null : nf, station: stationId, G: FLAWLESS, spec: state.spec ?? null });
  const reach = lowerRung(lowerRung(pre.ceilings.material, pre.ceilings.station), pre.ceilings.spec) ?? CRAFTABLE_TIERS[0];
  const spends = bad ? [] : fillSpends(row, nf);
  const short = spends.filter((s) => !(/** @type {any} */ (s).found) && heldAtOrAbove(held, s.key) < s.n).map((s) => ({ key: s.key, n: s.n - heldAtOrAbove(held, s.key), name: name(s.key) }));
  const odds = r ? qualityOdds(rank - r.rank, { masterwright: masterworkSpec(state.specs?.[100] ?? null, r) }) : [100, 0, 0, 0, 0];
  const steps = (r ? qualitySteps(r, { clean: false, spec50: state.specs?.[50] ?? null, heartwood: false }) : 0) + Math.max(0, (state.halls ?? 0) | 0);
  /** @type {Record<string, { finish: string, word: string, odds: [string, number][], grades: [number, number][], likely: string, line: string, gradeLine: string }>} */
  const atFinish = {};
  for (const finish of FINISHES) {
    /** @type {Map<string, number>} */ const rungs = new Map();
    /** @type {Map<number, number>} */ const grades = new Map();
    for (let q = 0; q < odds.length; q++) {
      if (!(odds[q] > 0)) continue;
      const G = workGradeOf({ rolled: q, steps, finish });
      const rung = bad ? reach : assemble({ family: row.family, fill: nf, station: stationId, G, spec: state.spec ?? null }).rung;
      rungs.set(rung, (rungs.get(rung) ?? 0) + odds[q]);
      grades.set(G, (grades.get(G) ?? 0) + odds[q]);
    }
    const rungOdds = /** @type {[string, number][]} */ ([...rungs].sort((a, b) => ladderRank(b[0]) - ladderRank(a[0])));
    const gradeOdds = /** @type {[number, number][]} */ ([...grades].sort((a, b) => a[0] - b[0]));
    const likely = rungOdds.reduce((best, x) => (x[1] > best[1] ? x : best), rungOdds[0])[0];
    atFinish[finish] = { finish, word: finishWord(finish), odds: rungOdds, grades: gradeOdds, likely, line: W.rungAtLine({ finish, odds: rungOdds }), gradeLine: W.gradeOddsLine(gradeOdds) };
  }
  const finish = state.finish && FINISHES.includes(state.finish) ? state.finish : 'clean';
  const m = materialIndexOf(row, r);
  const stats = bad || !r ? null : statLines(craftedAt(row, m, atFinish[finish].likely, PREVIEW_SEED), m, row);
  /** @type {{ code: string, word: string, slot?: string, short?: { key: string, n: number, name: string }[] }|null} */
  let refusal = null;
  if (bad) refusal = { code: bad.error, word: refusalWord(bad.error, rank, r), ...(bad.slot ? { slot: bad.slot } : {}) };
  else if (!open) refusal = { code: 'prof-rank', word: refusalWord('prof-rank', r?.rank ?? row.rank, r) };
  else if (short.length) refusal = { code: 'fill-short', word: refusalWord('fill-short', rank, r), short };
  return { A: pre.A, ceilings: pre.ceilings, reach, legacy: r?.id ?? null, material: m, rank, open, odds, steps, atFinish, finish, likely: atFinish[finish].likely, stats, spends, short, refusal,
    line: W.assemblyLine({ A: pre.A, material: pre.ceilings.material, station: pre.ceilings.station, spec: pre.ceilings.spec }) };
}
/** The refusal a code earns, in the window's words (craftWords, rungWords, the window's own). */
export function refusalWord(/** @type {string} */ code, /** @type {number} */ rank = 0, /** @type {any} */ r = null) {
  if (code === 'prof-rank') return W.rankLine(r?.rank ?? rank);
  if (RUNG_REFUSALS[/** @type {'fill-found'} */ (code)]) return RUNG_REFUSALS[/** @type {'fill-found'} */ (code)]();
  const word = craftRefusalWord(code);
  return word !== code ? word : W.moreRefusalWord(code) ?? code;
}
/** THE WORK: the machine's parameters for this craft (heat.js craftBand over the discipline, the rung reached, the skill, the
 *  station's tier, the depth) and, when the machine is lit, its reading with the precision dice as C2's law writes them. */
export function makerWork(/** @type {MakerState} */ state, /** @type {string} */ reach, /** @type {number} */ stationTier) {
  const discipline = heatDiscipline(state.profession);
  const band = craftBand({ profession: state.profession, rung: reach, skillLevel: state.skillLevel ?? 1, stationTier, craftCount: state.craftCount ?? 0 });
  const h = state.heat ?? null;
  if (!h) return { discipline, band, reach, lit: false, heat: null, dice: null, line: null };
  const prec = precisionOf(h);
  const finish = prec.kind === 'finish' ? finishOf(prec.p) : null;
  const dice = finish ? { finish, p: prec.p, step: finishStep(finish), cap: FINISH_GRADE_CAP[finish] ?? 0, line: W.diceLine({ finish, p: prec.p, step: finishStep(finish), cap: FINISH_GRADE_CAP[finish] ?? 0 }) } : null;
  return { discipline, band, reach, lit: true, heat: { ...h, kind: prec.kind, p: prec.p, finish }, dice, line: W.heatLine({ heat: h.heat, inBand: prec.kind === 'finish', finish: prec.kind === 'finish' ? finish : prec.kind, p: prec.p }) };
}
/** THE RESULT CARD of the service's answer: the piece made (its rung, work grade, finish, maker's mark, stats beside the
 *  found ceiling - a dry mint on the answer's seed), a cold or burned finish, or the refusal. Null for no answer. */
export function makerResult(/** @type {MakerState} */ state) {
  const a = state.answer;
  if (!a || typeof a !== 'object') return null;
  const name = nameOf(state);
  if (a.error) return { kind: 'refusal', code: a.error, word: refusalWord(a.error, 0, null), short: Array.isArray(a.short) ? a.short.map((/** @type {any} */ s) => ({ key: s[0], n: s[1], name: name(s[0]) })) : [] };
  if (a.cold) return { kind: 'cold', word: finishWord('cold') };
  if (a.burned) { const lost = (a.lost ?? []).map((/** @type {any} */ l) => ({ key: l.key, n: l.n, name: name(l.key) })); return { kind: 'burned', lost, slag: a.slag === true, word: W.burnedLine({ lost, slag: a.slag === true }) }; }
  const row = craftRecipeOf(a.pattern);
  const r = legacyRecipe(a.recipe);
  const m = row ? materialIndexOf(row, r) : 0;
  const base = row ? baseOf(row, m) : null;
  const piece = base ? mintCrafted(a, base) : null;
  const stats = row ? statLines(piece, m, row) : null;
  return { kind: 'made', pattern: a.pattern, word: row?.pattern ?? a.pattern, rung: a.rung ?? null, rungWord: a.rung ? rungWord(a.rung) : null, G: a.G ?? 0, gradeWord: W.workGradeWord(a.G ?? 0),
    finish: a.finish ?? 'plain', maker: a.maker ?? null, marked: a.marked === true, count: a.count ?? 1, signed: !!(piece?.legendary && a.maker), stats, page: a.page ?? null,
    substituted: Array.isArray(a.substituted) ? a.substituted.map((/** @type {[string, string, string]} */ s) => substitutedLine(s)) : [],
    line: W.resultLine({ pattern: row?.pattern ?? a.pattern, rung: a.rung ?? null, G: a.G ?? 0, finish: a.finish ?? 'plain', maker: a.maker ?? null }) };
}
/** THE RECIPE BOOK PANE: every book in the pack with its pages (C5 pagesInPack), the page picked and what its re-use would
 *  fill from the Stores (same keys, or the best lesser grade, flagged - refillFromStores), what a copy costs, whether the
 *  last answer may be saved. */
export function makerBooks(/** @type {MakerState} */ state, /** @type {any} */ row) {
  const held = heldOf(state);
  const books = booksCarried(state.pack ?? []).map((b) => ({ index: b.i, tier: b.book.tier, word: bookWord(b.book.tier), count: b.book.pages.length, capacity: bookCapacity(b.book.tier), room: bookCapacity(b.book.tier) - b.book.pages.length,
    line: W.bookLine({ word: bookWord(b.book.tier), count: b.book.pages.length, capacity: bookCapacity(b.book.tier) }),
    pages: b.book.pages.map((p) => ({ id: p.id, pattern: p.pattern, word: craftRecipeOf(p.pattern)?.pattern ?? p.pattern, station: p.station, finish: p.finish, maker: p.maker, rung: p.rung, mine: !!row && p.pattern === row.id,
      line: pageLine({ pattern: craftRecipeOf(p.pattern)?.pattern ?? p.pattern, maker: p.maker, rung: p.rung }), picked: state.book?.page === p.id })) }));
  const pickedBook = books.find((b) => b.index === state.book?.book) ?? null;
  const page = books.flatMap((b) => b.pages).find((p) => p.id === state.book?.page) ?? null;
  const pageRow = page ? craftRecipeOf(page.pattern) : null;
  const raw = page ? booksCarried(state.pack ?? []).flatMap((b) => b.book.pages).find((p) => p.id === page.id) ?? null : null;
  const use = page && pageRow && raw ? (() => { const u = refillFromStores(/** @type {any} */ (pageRow), raw, held); return { fill: u.fill, substituted: u.substituted.map((s) => substitutedLine(s)), station: page.station, finish: page.finish }; })() : null;
  const copy = pageRow ? { paper: paperOfPattern(pageRow), held: heldAtOrAbove(held, PAPER_KEY), line: W.copyLine({ paper: paperOfPattern(pageRow), held: heldAtOrAbove(held, PAPER_KEY) }), ok: heldAtOrAbove(held, PAPER_KEY) >= paperOfPattern(pageRow) } : null;
  const savable = !!pageOfMade(state.answer, '0000000000000000');
  const saveInto = savable ? books.filter((b) => b.room > 0).map((b) => b.index) : [];
  return { books, picked: pickedBook ? pickedBook.index : null, page, use, copy, savable, saveInto, empty: books.length === 0, emptyLine: books.length ? null : W.noBooksLine() };
}
/**
 * THE WHOLE VIEW. The pattern picked (or none: the list alone), its slot board over the fill (the default fill when the
 * state carries none), the station, the preview, the machine, the finish the claim will carry, the result card, the
 * book pane and the one refusal that stops Make.
 */
export function makerModel(/** @type {MakerState} */ state) {
  const skin = stationSkin(state.profession);
  const patterns = makerPatterns(state);
  const row = state.pattern ? craftRecipeOf(state.pattern) : null;
  const station = makerStation(state);
  const books = makerBooks(state, row);
  const result = makerResult(state);
  const head = W.skinWord(skin);
  if (!row || row.profession !== state.profession) {
    return { profession: state.profession, discipline: heatDiscipline(state.profession), skin, head, patterns, pattern: null, fill: null, slots: [], station, preview: null,
      work: makerWork(state, station.ceiling ?? CRAFTABLE_TIERS[0], station.tier), finish: state.finish ?? 'clean', result, books, refusal: { code: 'no-pattern', word: W.noPatternLine() }, canMake: false };
  }
  const locked = !recipeDiscovered(row, foundOf(state));
  const fill = state.fill ?? defaultFill(state, row);
  const slots = makerSlots(state, row, fill);
  const preview = makerPreview(state, row, fill, station.id);
  const work = makerWork(state, preview.reach, station.tier);
  const refusal = locked ? { code: 'recipe-hidden', word: craftRefusalWord('recipe-hidden') } : !station.usable ? { code: 'station-spent', word: craftRefusalWord('station-spent') } : preview.refusal;
  const finish = work.dice?.finish ?? (state.finish && FINISHES.includes(state.finish) ? state.finish : 'clean');
  return { profession: state.profession, discipline: work.discipline, skin, head, patterns, pattern: { id: row.id, word: row.pattern, family: row.family, rank: row.rank, tier: row.tier, locked, depth: state.depth ?? 0, depthLine: W.depthLine(state.depth ?? 0) },
    fill, slots, station, preview, work, finish, result, books, refusal, canMake: refusal == null };
}
/** THE ASK the window sends the C2 door for a view (accountClient craftFill's body, less the character and the rid). */
export function makerAsk(/** @type {MakerState} */ state, /** @type {ReturnType<typeof makerModel>} */ view, /** @type {unknown} */ precision = null) {
  if (!view.pattern) return null;
  return { recipe: view.pattern.id, fill: view.fill, station: view.station.sid, precision: precision ?? view.finish, name: state.name ?? null };
}
export { FINISHES as MAKER_FINISHES };
