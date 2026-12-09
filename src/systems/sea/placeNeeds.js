// @ts-check
// THE PLACE-NEEDS TABLES - content/trade/*.csv read as rows (drop-in, operator-shipped;
// players never load content), the place types the DFU data and the TUO places map to, and the lookups the demand law
// reads. A table with one bad row is refused whole (the QUESTLINE-FORMAT rule): the problems are listed, nothing is
// repaired. The browser installs the shipped folder through tradeContent.js; node reads the files itself.
import { LOCATION_TYPES, DUNGEON_TYPES } from '../../formats/mapsFile.js';
import { seaGoodById } from './seaGoods.js';
import { SEA_DEMAND_TUNABLES as T } from './demandTunables.js';

export const TRADE_TABLES = Object.freeze(['place_needs', 'place_makes', 'good_weights', 'season_mults', 'event_mults', 'npc_buyers', 'pay_curves']);
export const PLACE_TYPES = Object.freeze(['city', 'village', 'hamlet', 'castle', 'fort', 'temple', 'hall:fighters', 'hall:mages', 'hall:thieves', 'hall:tuo', 'mine', 'farm', 'port', 'lighthouse', 'camp:lawful', 'camp:bandit']);
export const EVENT_IDS = Object.freeze(['siege', 'raid', 'festival', 'plague', 'winter_storm', 'war_zone']);
/** gameDate.js SEASONS' order (Fall 0, Spring 1, Summer 2, Winter 3). */
export const SEASON_NAMES = Object.freeze(['Fall', 'Spring', 'Summer', 'Winter']);
export const BUYER_FACTIONS = Object.freeze(['crown', 'merchants', 'temple', 'guild', 'commoners', 'camp']);
export const HALL_KINDS = Object.freeze(['fighters', 'mages', 'thieves', 'tuo']);

const COLUMNS = Object.freeze({
  place_needs: ['place_type', 'good', 'need_per_week', 'restock_days', 'pay_curve_id'],
  place_makes: ['place_type', 'good', 'makes_per_week'],
  good_weights: ['good', 'place_type', 'weight'],
  season_mults: ['good', ...SEASON_NAMES],
  event_mults: ['event', 'good', 'mult', 'days'],
  npc_buyers: ['place_type', 'title', 'faction', 'dialogue_bank', 'stands_at'],
  pay_curves: ['id', 'k_unmet', 'k_stocked', 'floor', 'cap'],
});

/** A csv as rows keyed by its header; quoted fields, a BOM, CRLF tolerated; a blank line skipped. */
export function parseCsv(text) {
  const src = String(text ?? '').replace(/^﻿/, '');
  const lines = [];
  let row = [], field = '', quoted = false;
  const endField = () => { row.push(field); field = ''; };
  const endRow = () => { endField(); lines.push(row); row = []; };
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') { if (src[i + 1] === '"') { field += '"'; i++; } else quoted = false; } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') endField();
    else if (c === '\n') endRow();
    else if (c !== '\r') field += c;
  }
  if (field !== '' || row.length) endRow();
  const [head, ...rest] = lines.filter((l) => l.some((f) => f.trim() !== ''));
  if (!head) return [];
  const keys = head.map((h) => h.trim());
  return rest.map((l) => Object.fromEntries(keys.map((k, i) => [k, (l[i] ?? '').trim()])));
}

const num = (s) => (s === '' || s == null ? null : Number(s));
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const typeOk = (pt) => PLACE_TYPES.includes(pt);
const goodOk = (g) => !!seaGoodById(g);

/** One table's rows typed and judged: `{ rows, problems }`; a problem names the table, the row and the fault. */
export function readTradeTable(name, text) {
  const problems = [];
  const at = (i, msg) => problems.push(`${name}.csv row ${i + 2}: ${msg}`);
  if (!TRADE_TABLES.includes(name)) return { rows: [], problems: [`${name}.csv: not a trade table (${TRADE_TABLES.join(', ')})`] };
  const raw = parseCsv(text);
  const cols = COLUMNS[name];
  if (raw.length && cols.some((c) => !(c in raw[0]))) return { rows: [], problems: [`${name}.csv: columns ${cols.join(', ')} required`] };
  const rows = raw.map((r, i) => {
    switch (name) {
      case 'place_needs': {
        const base = num(r.unit_base) ?? seaGoodById(r.good)?.base ?? null;
        const row = { placeType: r.place_type, good: r.good, needPerWeek: num(r.need_per_week), restockDays: num(r.restock_days), curve: r.pay_curve_id, base, note: r.note ?? '' };
        if (!typeOk(row.placeType)) at(i, `place_type "${row.placeType}"`);
        if (!goodOk(row.good)) at(i, `good "${row.good}"`);
        if (!isNum(row.needPerWeek) || row.needPerWeek <= 0) at(i, 'need_per_week must be > 0');
        if (!isNum(row.restockDays) || row.restockDays <= 0) at(i, 'restock_days must be > 0');
        if (!row.curve) at(i, 'pay_curve_id required');
        if (!isNum(base) || base <= 0) at(i, `no price for "${row.good}" (unit_base required for a ware)`);
        return row;
      }
      case 'place_makes': {
        const row = { placeType: r.place_type, good: r.good, makesPerWeek: num(r.makes_per_week), note: r.note ?? '' };
        if (!typeOk(row.placeType)) at(i, `place_type "${row.placeType}"`);
        if (!goodOk(row.good)) at(i, `good "${row.good}"`);
        if (!isNum(row.makesPerWeek) || row.makesPerWeek <= 0) at(i, 'makes_per_week must be > 0');
        return row;
      }
      case 'good_weights': {
        const row = { good: r.good, placeType: r.place_type, weight: num(r.weight) };
        if (!typeOk(row.placeType)) at(i, `place_type "${row.placeType}"`);
        if (!goodOk(row.good)) at(i, `good "${row.good}"`);
        if (!isNum(row.weight) || row.weight < 0 || row.weight > 3) at(i, 'weight 0..3');
        return row;
      }
      case 'season_mults': {
        const row = { good: r.good, mults: Object.fromEntries(SEASON_NAMES.map((s) => [s, num(r[s])])) };
        if (!goodOk(row.good)) at(i, `good "${row.good}"`);
        for (const s of SEASON_NAMES) if (!isNum(row.mults[s]) || row.mults[s] <= 0) at(i, `${s} must be > 0`);
        return row;
      }
      case 'event_mults': {
        const row = { event: r.event, good: r.good, mult: num(r.mult), days: num(r.days) };
        if (!EVENT_IDS.includes(row.event)) at(i, `event "${row.event}"`);
        if (!goodOk(row.good)) at(i, `good "${row.good}"`);
        if (!isNum(row.mult) || row.mult <= 0) at(i, 'mult must be > 0');
        if (!isNum(row.days) || row.days <= 0) at(i, 'days must be > 0');
        return row;
      }
      case 'npc_buyers': {
        const paysIn = (r.pays_in || 'gold').split('|').map((s) => s.trim()).filter(Boolean);
        const row = { placeType: r.place_type, title: r.title, faction: r.faction, bank: r.dialogue_bank, standsAt: r.stands_at, paysIn, note: r.note ?? '' };
        if (!typeOk(row.placeType)) at(i, `place_type "${row.placeType}"`);
        if (!/^[a-zA-Z]{2,24}$/.test(row.title)) at(i, `title "${row.title}"`);
        if (!BUYER_FACTIONS.includes(row.faction)) at(i, `faction "${row.faction}"`);
        if (!row.bank) at(i, 'dialogue_bank required');
        if (!row.standsAt) at(i, 'stands_at required');
        if (paysIn[0] !== 'gold') at(i, 'pays_in begins with gold');
        for (const g of paysIn.slice(1)) if (!goodOk(g)) at(i, `pays_in good "${g}"`);
        return row;
      }
      default: {
        const row = { id: r.id, kUnmet: num(r.k_unmet), kStocked: num(r.k_stocked), floor: num(r.floor), cap: num(r.cap) };
        if (!/^[a-z][a-zA-Z0-9_-]{0,31}$/.test(row.id ?? '')) at(i, `id "${row.id}"`);
        if (!isNum(row.kUnmet) || row.kUnmet < 1) at(i, 'k_unmet >= 1');
        if (!isNum(row.kStocked) || row.kStocked <= 0 || row.kStocked > 1) at(i, 'k_stocked in (0, 1]');
        if (!isNum(row.floor) || row.floor <= 0 || !isNum(row.cap) || row.cap < row.floor) at(i, 'floor > 0 and cap >= floor');
        return row;
      }
    }
  });
  if (name === 'place_needs' || name === 'good_weights' || name === 'place_makes') {
    const seen = new Set();
    rows.forEach((row, i) => { const k = `${row.placeType}:${row.good}`; if (seen.has(k)) at(i, `duplicate ${k}`); seen.add(k); });
  }
  if (name === 'pay_curves') { const seen = new Set(); rows.forEach((row, i) => { if (seen.has(row.id)) at(i, `duplicate ${row.id}`); seen.add(row.id); }); }
  if (name === 'place_needs') rows.forEach((row, i) => { if (row.curve && !row.curve.match(/^[a-z][a-zA-Z0-9_-]{0,31}$/)) at(i, `pay_curve_id "${row.curve}"`); });
  return { rows: problems.length ? [] : rows.map((r) => Object.freeze(r)), problems };
}

/** Every table from `{ name: text }` (a missing table is empty, never a problem); a refused table is empty. Place-needs
 *  rows naming a curve no pay_curves row carries are a problem of place_needs. */
export function readTradeTables(files) {
  const tables = {}, problems = [];
  for (const name of TRADE_TABLES) {
    const r = readTradeTable(name, files?.[name] ?? '');
    tables[name] = r.rows; problems.push(...r.problems);
  }
  const curves = new Set(tables.pay_curves.map((c) => c.id));
  const bad = tables.place_needs.filter((r) => !curves.has(r.curve));
  if (bad.length) { problems.push(...bad.map((r) => `place_needs.csv ${r.placeType}:${r.good}: pay_curve_id "${r.curve}" has no pay_curves row`)); tables.place_needs = []; }
  return { tables: Object.freeze(tables), problems };
}

const EMPTY = Object.freeze(Object.fromEntries(TRADE_TABLES.map((n) => [n, Object.freeze([])])));
let _tables = EMPTY;
/** The tables in force (the shipped folder once a host installs it; none until then). */
export const tradeTables = () => _tables;
export function installTradeTables(tables) { _tables = tables ? Object.freeze({ ...EMPTY, ...tables }) : EMPTY; return _tables; }
export function _resetTradeTablesForTests() { _tables = EMPTY; }

/**
 * THE PLACE TYPE of where the player stands: the TUO place first (a quay, a lighthouse, a camp, a fort, a hall), then the
 * DFU location or dungeon type. Null where nothing buys (a lone tavern, a crypt, open country).
 * @param {{ at?: string|null, locationType?: number|null, dungeonType?: number|null, hallKind?: string|null, campKind?: string|null }} [ctx]
 */
export function placeTypeOf(ctx = {}) {
  switch (ctx.at) {
    case 'quay': return 'port';
    case 'lighthouse': return 'lighthouse';
    case 'fort': return 'fort';
    case 'hall': return HALL_KINDS.includes(ctx.hallKind ?? '') ? `hall:${ctx.hallKind}` : null;
    case 'camp': return ctx.campKind === 'band' ? 'camp:bandit' : ctx.campKind === 'camp' ? 'camp:lawful' : null;
    default: break;
  }
  if (Number.isInteger(ctx.dungeonType) && ctx.dungeonType !== DUNGEON_TYPES.NoDungeon) {
    switch (ctx.dungeonType) {
      case DUNGEON_TYPES.HumanStronghold: case DUNGEON_TYPES.RuinedCastle: return 'castle';
      case DUNGEON_TYPES.Prison: return 'fort';
      case DUNGEON_TYPES.Mine: return 'mine';
      default: return null;
    }
  }
  switch (ctx.locationType) {
    case LOCATION_TYPES.TownCity: return 'city';
    case LOCATION_TYPES.TownHamlet: return 'hamlet';
    case LOCATION_TYPES.TownVillage: return 'village';
    case LOCATION_TYPES.HomeFarms: return 'farm';
    case LOCATION_TYPES.ReligionTemple: return 'temple';
    case LOCATION_TYPES.DungeonKeep: case LOCATION_TYPES.HomeWealthy: return 'castle';
    default: return null;
  }
}

export const needsOf = (placeType, tables = tradeTables()) => tables.place_needs.filter((r) => r.placeType === placeType);
export const needRowOf = (placeType, good, tables = tradeTables()) => tables.place_needs.find((r) => r.placeType === placeType && r.good === good) ?? null;
export const makesOf = (placeType, good, tables = tradeTables()) => tables.place_makes.find((r) => r.placeType === placeType && r.good === good)?.makesPerWeek ?? 0;
export const weightOf = (good, placeType, tables = tradeTables()) => tables.good_weights.find((r) => r.good === good && r.placeType === placeType)?.weight ?? 0;
/** A curve by id; an id no row carries answers the tunables' defaults. */
export function curveOf(id, tables = tradeTables()) {
  const c = tables.pay_curves.find((r) => r.id === id);
  return c ? { kUnmet: c.kUnmet, kStocked: c.kStocked, floor: c.floor, cap: c.cap } : { kUnmet: T['seaDemand.curve.kUnmet'], kStocked: T['seaDemand.curve.kStocked'], floor: T['seaDemand.curve.floor'], cap: T['seaDemand.curve.cap'] };
}
export const seasonMultOf = (good, season, tables = tradeTables()) => tables.season_mults.find((r) => r.good === good)?.mults?.[season] ?? 1;
/** The product of every staged event's multiplier on a good (an event twice counts once). */
export function eventMultOf(good, events, tables = tradeTables()) {
  let k = 1;
  for (const e of new Set(events ?? [])) k *= tables.event_mults.find((r) => r.event === e && r.good === good)?.mult ?? 1;
  return k;
}
export const eventDaysOf = (event, tables = tradeTables()) => Math.max(0, ...tables.event_mults.filter((r) => r.event === event).map((r) => r.days));
export const buyersOf = (placeType, tables = tradeTables()) => tables.npc_buyers.filter((r) => r.placeType === placeType);
