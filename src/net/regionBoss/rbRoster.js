// @ts-check
// REGION BOSSES B0: the roster - two bosses a region, a table the server ruleset may replace whole (S38). Written by
// tools/rb-scan.mjs from the owner's design table over the ARENA2 scan; read here; held to its invariants by
// test/net/regionBoss/rbRoster.test.js and the Rust twin (Tables/tuo/region_bosses.json).
import table from './rbRoster.json' with { type: 'json' };
import { ENEMY_BASICS } from '../../characters/enemy/enemyBasics.js';
import { REGION_NAMES } from '../../formats/mapsTables.js';
import { RB_TIERS, RB_TIER_NAMES, rbTierOf, rbBossLevel, rbSizeOf } from './rbTiers.js';
import { RB_HELD_IDS, rbKinFor, rbMovesetFor, rbSignature2For, rbElementFor } from './rbKin.js';
import { RB_SLOTS, RB_NO_EVENT_REGIONS, rbPickIndex, MAP_W, MAP_H } from './rbPick.js';

export { RB_TIERS, RB_TIER_NAMES, RB_TIER_OVERRIDES, rbTierOfLevel, rbTierOf, rbBossLevel, rbSizeOf } from './rbTiers.js';
export { RB_HELD_IDS, RB_CASTER_IDS, rbKinFor, rbMovesetFor, rbSignature2For, rbElementFor } from './rbKin.js';
export { RB_SALT, RB_SLOPE_MAX, RB_REGION_MIN_PIXELS, RB_NO_EVENT_REGIONS, RB_SLOTS, rbSlopeOk, rbLevelPixels, rbPickIndex, rbPixelXY } from './rbPick.js';

/** @typedef {{t:number, k:'kin'|'caster'|'shield', size:number}} RbKin */
/** @typedef {{region:number, name:string, slot:'a'|'b', base:number, baseName:string, tier:'T1'|'T2', level:number, title:string, size:number, hpX:number, dmgX:number, armourAdd:number, el:string|null, moveset:{p1:string[], p2:string[]}, signature2:string|null, kin:RbKin[], pixel:{x:number, y:number, climate:number, n:number, i:number}}} RbRow */

export const RB_ROSTER_VERSION = 1;
/** Every row, in the file's order (region ascending, slot a before b). */
export const rbRows = () => /** @type {RbRow[]} */ (table.rows);
/** The regions the scan proved (two rows each), ascending. */
export const rbRegions = () => /** @type {number[]} */ (table.regions.map((r) => r.region));
/** The scan's word on a region: its majority climate and its pixel counts. */
export const rbRegionScan = (region) => table.regions.find((r) => r.region === region) ?? null;
/** The site word the server's body carries (tuo-contests region_boss/site.rs): `rboss:<region>:<slot>`. */
export const RB_SITE_PREFIX = 'rboss:';
export const rbSiteWord = (row) => `${RB_SITE_PREFIX}${row.region}:${row.slot}`;
/** The row a site word names, or null for any other site (a camp's, a rite's) or an unknown row. */
export function rbRowOfSite(site) {
  if (typeof site !== 'string' || !site.startsWith(RB_SITE_PREFIX)) return null;
  const m = /^(\d+):([ab])$/.exec(site.slice(RB_SITE_PREFIX.length));
  if (!m) return null;
  const region = Number(m[1]);
  return rbRows().find((r) => r.region === region && r.slot === m[2]) ?? null;
}
/** A region's pair, or null where the scan proved no ground. */
export function rbRosterOf(region) {
  const a = rbRows().find((r) => r.region === region && r.slot === 'a');
  const b = rbRows().find((r) => r.region === region && r.slot === 'b');
  return a && b ? { a, b } : null;
}

const isClass = (id) => (id & 128) !== 0;
const validBase = (id) => Number.isInteger(id) && ((id >= 0 && id <= 42) || id === 145);
const validKin = (id) => Number.isInteger(id) && ((id >= 0 && id <= 42) || (id >= 128 && id <= 146));

/**
 * The invariants over a roster, as words (none = sound). `eligible` is the scan's region list; without one the file's
 * own is read. Pure, so the test and the tool share it.
 * @param {RbRow[]} rows
 * @param {number[]} [eligible]
 * @returns {string[]}
 */
export function rbRosterInvariants(rows, eligible = rbRegions()) {
  const out = [];
  const want = new Set(eligible);
  for (const r of want) if (RB_NO_EVENT_REGIONS.includes(r)) out.push(`region ${r}: a world event in the open zone`);
  const seen = new Map();
  for (const r of rows) seen.set(`${r.region}:${r.slot}`, (seen.get(`${r.region}:${r.slot}`) ?? 0) + 1);
  for (let g = 0; g < REGION_NAMES.length; g++) {
    const n = RB_SLOTS.map((s) => seen.get(`${g}:${s}`) ?? 0);
    if (want.has(g) && (n[0] !== 1 || n[1] !== 1)) out.push(`region ${g}: ${n.join('+')} rows, two wanted`);
    if (!want.has(g) && (n[0] || n[1])) out.push(`region ${g}: rows without ground`);
  }
  const pixels = new Set();
  rows.forEach((r, k) => {
    const at = `row ${k} (${r.region}${r.slot})`;
    if (k > 0 && (rows[k - 1].region > r.region || (rows[k - 1].region === r.region && rows[k - 1].slot >= r.slot))) out.push(`${at}: out of order`);
    if (r.name !== REGION_NAMES[r.region]) out.push(`${at}: name`);
    if (!validBase(r.base)) out.push(`${at}: base ${r.base}`);
    if (RB_HELD_IDS.includes(r.base)) out.push(`${at}: held base ${r.base}`);
    if (!RB_TIER_NAMES.includes(r.tier)) out.push(`${at}: tier ${r.tier}`);
    const basics = ENEMY_BASICS[r.base];
    const lv = basics?.level ?? 0;
    if (rbTierOf(r.base, lv) !== r.tier) out.push(`${at}: tier ${r.tier} off the level band (${lv})`);
    if (r.level !== rbBossLevel(r.tier, isClass(r.base) ? 0 : lv)) out.push(`${at}: level`);
    const T = RB_TIERS[r.tier];
    if (T && (r.size !== rbSizeOf(r.tier, basics?.behaviour === 'Flying') || r.hpX !== T.hpX || r.dmgX !== T.dmgX || r.armourAdd !== T.armourAdd)) out.push(`${at}: tier numbers`);
    if (r.el !== rbElementFor(r.base)) out.push(`${at}: element`);
    if (JSON.stringify(r.moveset) !== JSON.stringify(rbMovesetFor(r.slot, r.base))) out.push(`${at}: moveset`);
    if (r.signature2 !== rbSignature2For(r.base)) out.push(`${at}: signature2`);
    if (JSON.stringify(r.kin) !== JSON.stringify(rbKinFor(r.base, r.tier))) out.push(`${at}: kin`);
    if (!r.kin.length) out.push(`${at}: no kin`);
    for (const k of r.kin) {
      if (!validKin(k.t) || RB_HELD_IDS.includes(k.t)) out.push(`${at}: kin ${k.t}`);
      if ((ENEMY_BASICS[k.t]?.level ?? 0) > r.level) out.push(`${at}: kin ${k.t} stronger than the boss`);
    }
    const p = r.pixel;
    if (!p || !Number.isInteger(p.x) || !Number.isInteger(p.y) || p.x < 1 || p.y < 1 || p.x >= MAP_W - 1 || p.y >= MAP_H - 1) out.push(`${at}: pixel`);
    else {
      const key = p.y * MAP_W + p.x;
      if (pixels.has(key)) out.push(`${at}: pixel shared`);
      pixels.add(key);
      const taken = r.slot === 'b' ? rows.find((o) => o.region === r.region && o.slot === 'a')?.pixel?.i ?? -1 : -1;
      if (p.i !== rbPickIndex(r.region, r.slot, p.n, taken)) out.push(`${at}: pixel off the roll`);
    }
    if (!r.title) out.push(`${at}: title`);
  });
  return out;
}
