// @ts-check
// REGION BOSSES B1: the brain's numbers (contests.rboss.* in Rust - this tree carries them as constants, rbTiers' way),
// the 7 h clock from the kill (a hub record a boss, swept - the SD director's pattern, never the day clock), the fight's
// room in its pixel's cell, and the words. Pure.
import { gateHash, PIXEL_M, countdownText } from '../gate/gateLaw.js';
import { worldRoom } from '../wire.js';
import { REGION_NAMES } from '../../formats/mapsTables.js';

/** The roster's and the ring's one salt (rbPick reads it from here, so the relay's bundle never walks into the scanner). */
export const RB_SALT = 0x5b05;

// ── the ring and the body ───────────────────────────────────────────────
export const RB_RING_R = 28;
export const RB_REACH_R = 18;
/** Where a wave rises: short of the floor's rim so an add never stands off it. */
export const RB_RIM_R = RB_RING_R - 4;
/** The brain's own body a tier: what a melee reach and a cone are measured from (the drawn size is the row's; B3/B5 may
 *  pin a row's own). */
export const RB_BODY = Object.freeze({ T1: Object.freeze({ r: 1.5, h: 3.2 }), T2: Object.freeze({ r: 1.8, h: 5.0 }) });
export const RB_OPENING_MS = 6000;
export const RB_FAN_R_PX = 3;
/** Metres from the pixel's centre the ring's centre is laid, the gate's spread (its spot law, this salt). */
export const RB_SPOT_SPREAD_M = 200;

// ── phases and waves ────────────────────────────────────────────────────
export const RB_PHASE_AT = Object.freeze([0.5]);
export const RB_SHIELD_MS = 3000;
export const RB_P2_WINDUP = 0.85;
export const RB_WAVES_AT = Object.freeze([0.75, 0.5, 0.25]);
export const RB_WAVE1_KIN_BASE = 4;
export const RB_WAVE1_KIN_PER = 3;
export const RB_WAVE1_KIN_MAX = 10;
export const RB_WAVE2_CASTER_BASE = 1;
export const RB_WAVE2_CASTER_PER = 4;
export const RB_WAVE2_CASTER_MAX = 4;
export const RB_WAVE2_KIN = 2;
export const RB_WAVE3_SHIELD_BASE = 2;
export const RB_WAVE3_SHIELD_PER = 6;
export const RB_WAVE3_SHIELD_MAX = 4;
export const RB_WAVE3_KIN = 3;
export const RB_KIN_S = 3;
export const RB_CASTER_S = 6;
export const RB_SHIELD_S = 8;
/** How long each kind rises before it moves or strikes, by wire kind (kin, caster, shield). */
export const RB_RISE_MS = Object.freeze([800, 1500, 2500]);

// ── the drink and the stun ──────────────────────────────────────────────
export const RB_DRINK_HEAL = 0.12;
export const RB_DRINK_BREAK_SHARE = 0.03;
export const RB_DRINK_EVERY_MS = 45_000;
export const RB_DRINK_BELOW = 0.9;
export const RB_STUN_MS = 3000;
export const RB_STUN_HIT_X = 1.5;

// ── the marks' laws ─────────────────────────────────────────────────────
export const RB_STACK_MIN_SHARE = 0.15;
export const RB_SLAM_PUSH_M = 9;
export const RB_SLAM_PUSH_P2_M = 12;
export const RB_SLAM_PUSH_SIG_M = 14;
export const RB_SLAM_PUSH_MS = 400;

// ── the enrage and the reset ────────────────────────────────────────────
export const RB_ENRAGE_MS = 600_000;
export const RB_ENRAGE_PCT_X = 1.5;
export const RB_ENRAGE_WINDUP_X = 0.8;
export const RB_ENRAGE_STEP_PCT = 0.25;
export const RB_ENRAGE_STEP_WINDUP = -0.05;
export const RB_ENRAGE_PCT_CAP = 2.5;
export const RB_ENRAGE_WINDUP_FLOOR = 0.5;
export const RB_RESET_MS = 30_000;
/** The enrage's step `n` (0 none; 1 at RB_ENRAGE_MS, one more each minute): what every share and base is multiplied
 *  by, and every wind-up - capped, so a fight at its longest is still read on the floor. */
export function rbEnrageOf(n) {
  if (!(n > 0)) return { pct: 1, windup: 1 };
  const r6 = (v) => Math.round(v * 1e6) / 1e6;
  return {
    pct: r6(Math.min(RB_ENRAGE_PCT_CAP, RB_ENRAGE_PCT_X + RB_ENRAGE_STEP_PCT * (n - 1))),
    windup: r6(Math.max(RB_ENRAGE_WINDUP_FLOOR, RB_ENRAGE_WINDUP_X + RB_ENRAGE_STEP_WINDUP * (n - 1))),
  };
}
/** The enrage step due at `now` for a fight enraging at `enrageAt`. */
export const rbEnrageStep = (enrageAt, now) => (now >= enrageAt ? Math.floor((now - enrageAt) / 60_000) + 1 : 0);

// ── the 7 h clock (hub records, service authority) ──────────────────────
export const RB_RESPAWN_MS = 7 * 3600 * 1000;
export const RB_SWEEP_MS = 30_000;
export const RB_EV_FRESH_MS = 60_000;
export const RB_SAY_RECENT_MS = 900_000;
export const RB_TOP_MAX = 3;
export const RB_EV_PREFIX = 'rbev:';
export const RB_RECEIPT_PREFIX = 'rbrc:';
export const rbEvKey = (g, s) => `${RB_EV_PREFIX}${g}:${s}`;
export const rbReceiptKey = (sub) => `${RB_RECEIPT_PREFIX}${sub}`;
/** @typedef {{ph: 'stands'|'fallen', at: number, fellAt: number, nextAt: number, top: string[], n: number}} RbEvRecord */

/** The hub's first word of a boss: standing from now. */
export const rbEvFirst = (now) => /** @type {RbEvRecord} */ ({ ph: 'stands', at: now, fellAt: 0, nextAt: now, top: [], n: 0 });
/** Where the record stands at `now` - its own word, except a fallen one whose return is due (a sweep not yet run). */
export function rbPhase(rec, now) {
  if (!rec) return 'fallen';
  if (rec.ph === 'fallen' && now < rec.nextAt) return 'fallen';
  return 'stands';
}
/** The boss fell: fallen now, standing again RB_RESPAWN_MS on - a reset never comes here (the fight keeps its record). */
export function rbEvFell(rec, now, { top = [], n = 0 } = {}) {
  if (rec && rbPhase(rec, now) !== 'stands') return null;
  const names = (Array.isArray(top) ? top : []).slice(0, RB_TOP_MAX).map((t) => String(t ?? '').slice(0, 24));
  return /** @type {RbEvRecord} */ ({ ph: 'fallen', at: now, fellAt: now, nextAt: now + RB_RESPAWN_MS, top: names, n: Number.isSafeInteger(n) ? Math.max(0, n) : 0 });
}
/** The sweep's move: a fallen record past its return stands - null when nothing is due. */
export function rbEvSweep(rec, now) {
  if (!rec || rec.ph !== 'fallen' || now < rec.nextAt) return null;
  return /** @type {RbEvRecord} */ ({ ...rec, ph: 'stands', at: now });
}
/** The staff's dial (the mod page's events tab): a phase and a return set by hand.
 *  @param {RbEvRecord|null} rec @param {number} now @param {{ph?: 'stands'|'fallen', nextAt?: number}} [o] */
export function rbEvSet(rec, now, { ph, nextAt } = {}) {
  const base = rec ?? rbEvFirst(now);
  const phase = ph === 'fallen' ? 'fallen' : ph === 'stands' ? 'stands' : base.ph;
  const next = Number.isSafeInteger(nextAt) ? nextAt : phase === 'fallen' ? Math.max(base.nextAt, now + RB_RESPAWN_MS) : now;
  return /** @type {RbEvRecord} */ ({ ...base, ph: phase, at: now, nextAt: next, fellAt: phase === 'fallen' ? base.fellAt || now : base.fellAt });
}
/** What the sweep does with a record at `now`: 'stand' it, or nothing until `at`. */
export function rbDue(rec, now) {
  if (!rec || rec.ph !== 'fallen') return { act: null, at: 0 };
  return now >= rec.nextAt ? { act: 'stand', at: rec.nextAt } : { act: null, at: rec.nextAt };
}
/** When it stands (stood) from, when it fell, when it returns - a fallen record stands from its return. */
export const rbTimes = (rec, now) => ({ standsAt: rec ? (rec.ph === 'fallen' ? rec.nextAt : rec.at) : now, fellAt: rec?.fellAt ?? 0, nextAt: rec?.nextAt ?? now });
/** Said on hello: every record whose own word is fallen (a sweep not yet run still says so), and a standing one changed
 *  within RB_SAY_RECENT_MS. */
export const rbSayOnHello = (rec, now) => !!rec && (rec.ph === 'fallen' || now - rec.at < RB_SAY_RECENT_MS);
/** The hub's word of one boss, and of many (hello). */
export const rbEvFrame = (g, s, rec) => ({ t: 'rboss', k: 'ev', g, s, ph: rec.ph, at: rec.at, nextAt: rec.nextAt, fellAt: rec.fellAt, top: rec.top, n: rec.n });
export const rbEvsFrame = (rows) => ({ t: 'rboss', k: 'evs', rows: rows.map(({ g, s, rec }) => [g, s, rec.ph, rec.at, rec.nextAt, rec.fellAt, rec.top, rec.n]) });
/** A hello row read back into a record. */
export const rbEvOfRow = (row) => (Array.isArray(row) && row.length >= 8 ? /** @type {RbEvRecord} */ ({ ph: row[2] === 'fallen' ? 'fallen' : 'stands', at: row[3], nextAt: row[4], fellAt: row[5], top: Array.isArray(row[6]) ? row[6] : [], n: row[7] }) : null);

// ── the room ────────────────────────────────────────────────────────────
export const RB_FIGHT_PREFIX = 'region-boss:';
const RB_FIGHT_KEY = /^region-boss:(\d{1,2}):([ab])$/;
export const rbFightKey = (g, s) => `${RB_FIGHT_PREFIX}${g}:${s}`;
export const isRbFightKey = (key) => RB_FIGHT_KEY.test(String(key ?? ''));
export const rbFightOfKey = (key) => { const m = RB_FIGHT_KEY.exec(String(key ?? '')); return m ? { g: Number(m[1]), s: m[2] } : null; };
/** The cell room a boss's fight lives in: its pixel's (the serpent's law). */
export const rbRoomOf = (row) => worldRoom(row.pixel.x, row.pixel.y);
const unit = (...ns) => gateHash(RB_SALT, ...ns) / 2 ** 32;
/** Where the ring's centre is laid in its pixel, metres east and south of the pixel's centre. */
export const rbSpotLocal = (g, s) => [Math.round((unit(g, s === 'a' ? 0 : 1, 2) - 0.5) * RB_SPOT_SPREAD_M * 100) / 100, Math.round((unit(g, s === 'a' ? 0 : 1, 3) - 0.5) * RB_SPOT_SPREAD_M * 100) / 100];
/** Which way the ring's door faces: the body's first facing. */
export const rbYaw = (g, s) => unit(g, s === 'a' ? 0 : 1, 4) * 2 * Math.PI;
/** The ring's centre in world metres (the pixel's corner at (x, y) x PIXEL_M; the relay subtracts it from a pose). */
export const rbRingCentre = (row) => { const [dx, dz] = rbSpotLocal(row.region, row.slot); return [(row.pixel.x + 0.5) * PIXEL_M + dx, (row.pixel.y + 0.5) * PIXEL_M + dz]; };
export const inBossRing = (x, z, pad = 0) => Number.isFinite(x) && Number.isFinite(z) && x * x + z * z <= (RB_RING_R + pad) * (RB_RING_R + pad);

// ── the words ───────────────────────────────────────────────────────────
export const rbRegionName = (g) => REGION_NAMES[g] ?? `region ${g}`;
export const rbFellLine = ({ title, region, top = [], n = 0 }) => `${title} has fallen in ${rbRegionName(region)} - ${top.length ? top.join(', ') : 'none named'}${n > top.length ? ` and ${n - top.length} more` : ''}.`;
export const rbStandsLine = ({ title, region }) => `${title} stands again in ${rbRegionName(region)}.`;
export const rbStandsTimer = ({ title, region }) => `${title} stands - ${rbRegionName(region)}`;
export const rbReturnsTimer = ({ title, region }) => `${title} returns - ${rbRegionName(region)}`;
export const RB_TIMER_DETAIL = 'returns 7 h after it falls';
/** "3h 12m" / "12m" / the countdown's "0:40" under a minute. */
export function rbReturnsIn(ms) {
  const s = Math.max(0, Math.ceil((Number.isFinite(ms) ? ms : 0) / 1000));
  if (s < 60) return countdownText(ms);
  const min = Math.ceil(s / 60), h = Math.floor(min / 60), m = min % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}
/** The held map's region line: "Bosses: <a> stands / <b> returns in 3h 12m". */
export function rbRegionLine(pair, recs, now) {
  if (!pair) return null;
  const word = (row, rec) => (rbPhase(rec, now) === 'stands' ? `${row.title} stands` : `${row.title} returns in ${rbReturnsIn(rec.nextAt - now)}`);
  return `Terrors: ${word(pair.a, recs.a)} / ${word(pair.b, recs.b)}`;
}
