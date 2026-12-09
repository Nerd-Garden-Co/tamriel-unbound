// @ts-check
// REGION BOSSES B2: THE CLOCK ON THE CLIENT, THE RING ON THE WIRE, AND B2'S OWN NUMBERS. The hub's records (rbLaw.js
// rbev shape) reach a client as `ev` (one moved) and `evs` (the hello's sheaf); this keeps them by boss and answers what
// the Timers, the held map's region line and the host ask. The ring's centre on the wire is derived from the row here so
// the relay (which subtracts it from a pose) and the client (which lays the court mesh at it) agree without a texture.
// rbLaw.js carries B1's numbers (read, never redefined); the spoils' and the carrier's are new, so they live here. Pure.
import { PIXEL_UNITS } from '../wire.js';
import { PIXEL_M } from '../gate/gateLaw.js';
import { rbSpotLocal, rbPhase, rbEvOfRow, rbRegionLine, rbEvKey } from './rbLaw.js';
import { rbTableOf as rbRosterOf, rbTableRegions as rbRegions } from './rbTable.js';

// ── the spoils (owner, 2026-11-23: no new gear - legendary/rare pieces, gold and a gem at the 8% law) ─────────────────
/** The drop table's row a tier draws from (systems/loot/dropRates.json contests). */
export const RB_RATES_ROW = Object.freeze({ T1: 'rbossT1', T2: 'rbossT2' });
/** Gold a kill pays, by the boss's level and tier, within RB_GOLD_SPREAD either way; gems, one. */
export const RB_GOLD_PER_LEVEL = Object.freeze({ T1: 300, T2: 400 });
export const RB_GOLD_SPREAD = 0.2;
export const RB_GEMS = 1;
/** What a stander's Renown is of a dealer's (the serpent's law). */
export const RB_STOOD_RENOWN = 0.5;
/** The gold a draw in [0,1) names for a tier and level - round to the gold piece. */
export const rbGoldOf = (tier, level, u) => Math.round((RB_GOLD_PER_LEVEL[tier] ?? RB_GOLD_PER_LEVEL.T1) * Math.max(1, level | 0) * (1 - RB_GOLD_SPREAD + 2 * RB_GOLD_SPREAD * Math.min(0.999999, Math.max(0, u))));

// ── the relay's own ───────────────────────────────────────────────────
/** Metres past the floor an `in` is heard from (the serpent's generous ADMIT_R, scaled to a ring). */
export const RB_ADMIT_PAD_M = 12;
/** How long a cell keeps a fallen fight for a late `in` (its receipt again) - the serpent's two hours. */
export const RB_FIGHT_KEEP_MS = 2 * 3600 * 1000;
/** A fight checkpointed at most this often between the words that force one (the gate's CHECKPOINT_MS). */
export const RB_CHECKPOINT_MS = 2000;

// ── the carrier ───────────────────────────────────────────────────────
export const RB_CLAIMS_KEY = 'rb2.claims';
export const RB_SETTLED_KEY = 'rb2.settled';
export const RB_CLAIMS_MAX = 24;
export const RB_SETTLED_MAX = 32;
export const RB_CLAIM_RETRY_MS = 10 * 60 * 1000;
export const RB_ME_POLL_MS = 1000;

// ── the ring on the wire ──────────────────────────────────────────────
/** Pose units a metre (PIXEL_UNITS over a pixel's metres - 40). */
export const RB_UNITS_PER_M = PIXEL_UNITS / PIXEL_M;
/**
 * The ring's centre in the wire's units for a roster row: the pixel's centre (cellRoomOfWire's own arithmetic, the
 * north-up map) plus the spot's spread laid along the wire's own axes - east on x, the second component on +z - so the
 * ring's frame is the plain difference from it over RB_UNITS_PER_M, the court's and the serpent's handedness.
 * @param {{pixel: {x: number, y: number}, region: number, slot: 'a'|'b'}} row @returns {[number, number]}
 */
export function rbRingWire(row) {
  const [dx, dz] = rbSpotLocal(row.region, row.slot);
  return [(row.pixel.x + 0.5) * PIXEL_UNITS + dx * RB_UNITS_PER_M, (499 - row.pixel.y + 0.5) * PIXEL_UNITS + dz * RB_UNITS_PER_M];
}
/** A pose (wire units) in the ring's frame (metres about its centre). */
export const rbRingFrameOf = (centre, p) => ({ x: (p.x - centre[0]) / RB_UNITS_PER_M, z: (p.z - centre[1]) / RB_UNITS_PER_M });
/** A ring point (metres) back on the wire. */
export const rbWireOfRing = (centre, x, z) => ({ x: centre[0] + x * RB_UNITS_PER_M, z: centre[1] + z * RB_UNITS_PER_M });

// ── the records a client holds ────────────────────────────────────────
/**
 * The client's copy of the hub's records, fed by the `ev` and `evs` frames (net/wire.js validRbOut) - the Timers source,
 * the region line and the host's admit read it. A boss with no word yet is unknown (null), never assumed standing.
 */
export function createRbClock() {
  /** @type {Map<string, import('./rbLaw.js').RbEvRecord>} */
  const recs = new Map();
  const rec = (g, s) => recs.get(rbEvKey(g, s)) ?? null;
  return {
    /** A frame heard: the record kept (an older `at` never over a newer). Answers whether one moved. */
    hear(m) {
      if (!m || typeof m !== 'object') return false;
      if (m.k === 'evs' && Array.isArray(m.rows)) { let moved = false; for (const row of m.rows) { const r = rbEvOfRow(row); if (r && this.put(row[0], row[1], r)) moved = true; } return moved; }
      if (m.k === 'ev') return this.put(m.g, m.s, { ph: m.ph === 'fallen' ? 'fallen' : 'stands', at: m.at, nextAt: m.nextAt, fellAt: m.fellAt, top: Array.isArray(m.top) ? m.top : [], n: m.n });
      return false;
    },
    put(g, s, r) {
      const had = rec(g, s);
      if (had && had.at > r.at) return false;
      recs.set(rbEvKey(g, s), r);
      return true;
    },
    rec,
    phase: (g, s, now) => (rec(g, s) ? rbPhase(rec(g, s), now) : null),
    /** A region's pair and their records, for the Timers (`rboss` source) and the region line - null for a region with no bosses. */
    region(g) {
      const pair = rbRosterOf(g);
      return pair ? { region: g, pair, recs: { a: rec(g, 'a'), b: rec(g, 'b') } } : null;
    },
    regionLine(g, now) { const r = this.region(g); return r && r.recs.a && r.recs.b ? rbRegionLine(r.pair, r.recs, now) : null; },
    /** Every boss the client knows standing now, `[{g, s, row, rec}]` - the map's marks. */
    standing(now) {
      const out = [];
      for (const g of rbRegions()) { const pair = rbRosterOf(g); if (!pair) continue; for (const s of /** @type {const} */ (['a', 'b'])) { const r = rec(g, s); if (r && rbPhase(r, now) === 'stands') out.push({ g, s, row: pair[s], rec: r }); } }
      return out;
    },
    size: () => recs.size,
  };
}
