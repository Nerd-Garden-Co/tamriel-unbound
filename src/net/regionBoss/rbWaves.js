// @ts-check
// REGION BOSSES B1: THE WAVES - three on the boss's health, the row's own kin: the relay keeps each add's number, kind,
// MobileType, size, health and where it rose (the gate's rim law), and its fall; the add's walk and bite are the client's
// own foe AI (B3 stands them as host foes), so no add moves or strikes on this wire. While a caster stands the drink
// cannot be broken. Pure.
import { HOST_HP_MIN, HOST_SPAWN_CLEAR, HOST_GAP_M, HOST_GONE, HP_SEND_MS, RIM_SWEEP, hostTeamHpFor } from '../gate/gateBrain.js';
import {
  RB_RIM_R, RB_RISE_MS, RB_WAVES_AT, RB_WAVE1_KIN_BASE, RB_WAVE1_KIN_PER, RB_WAVE1_KIN_MAX, RB_WAVE2_CASTER_BASE, RB_WAVE2_CASTER_PER,
  RB_WAVE2_CASTER_MAX, RB_WAVE2_KIN, RB_WAVE3_SHIELD_BASE, RB_WAVE3_SHIELD_PER, RB_WAVE3_SHIELD_MAX, RB_WAVE3_KIN, RB_KIN_S, RB_CASTER_S, RB_SHIELD_S,
} from './rbLaw.js';

/** An add's kind on the wire. */
export const RB_ADD_KIND = Object.freeze({ kin: 0, caster: 1, shield: 2 });
export const RB_ADD_KIND_KEYS = Object.freeze(['kin', 'caster', 'shield']);
export const RB_ADD_TEAM_S = Object.freeze([RB_KIN_S, RB_CASTER_S, RB_SHIELD_S]);
export const RB_WAVES = RB_WAVES_AT.length;
export { HOST_GONE, HOST_HP_MIN };

export const newRbHost = () => ({ n: 0, ads: [], hSent: '', hSentAt: 0 });

/** How many of each kind wave `n` (1..3) raises for `living` fighters. */
export function rbWaveCounts(n, living) {
  const m = Math.max(0, living | 0);
  if (n === 1) return { kin: Math.min(RB_WAVE1_KIN_MAX, RB_WAVE1_KIN_BASE + Math.ceil(m / RB_WAVE1_KIN_PER)), caster: 0, shield: 0 };
  if (n === 2) return { kin: RB_WAVE2_KIN, caster: Math.min(RB_WAVE2_CASTER_MAX, RB_WAVE2_CASTER_BASE + Math.floor(m / RB_WAVE2_CASTER_PER)), shield: 0 };
  if (n === 3) return { kin: RB_WAVE3_KIN, caster: 0, shield: Math.min(RB_WAVE3_SHIELD_MAX, RB_WAVE3_SHIELD_BASE + Math.floor(m / RB_WAVE3_SHIELD_PER)) };
  return { kin: 0, caster: 0, shield: 0 };
}
/** The next wave due at the fraction the boss stands at (0 none). */
export const rbWaveDue = (waves, frac) => (waves < RB_WAVES && frac <= RB_WAVES_AT[waves] ? waves + 1 : 0);
/** The row's entries of a kind, cycled: the i-th add of that kind. */
export function rbKinEntry(kin, kind, i) {
  const of = kin.filter((k) => k.k === kind);
  if (!of.length) return null;
  return of[i % of.length];
}

const r2 = (v) => Math.round(v * 100) / 100;
const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
/** Up to `n` spots on the rim, each clear of the living and of the wave's others - the dice's angles, then a sweep. */
export function rbRimSpots(n, live, rng) {
  const at = (a) => /** @type {[number, number]} */ ([r2(Math.sin(a) * RB_RIM_R), r2(Math.cos(a) * RB_RIM_R)]);
  /** @type {[number, number][]} */
  const spots = [];
  const take = ([x, z]) => { if (live.some((b) => dist(b.x, b.z, x, z) < HOST_SPAWN_CLEAR) || spots.some((q) => dist(q[0], q[1], x, z) < HOST_GAP_M)) return; spots.push([x, z]); };
  for (let tries = 0; spots.length < n && tries < n * 40; tries++) take(at(rng() * 2 * Math.PI));
  for (let k = 0; spots.length < n && k < RIM_SWEEP; k++) take(at(((k + 0.5) / RIM_SWEEP) * 2 * Math.PI));
  return spots;
}

/**
 * Wave `n` rises: its counts over the living fighters `live` (their levels size each kind's health - the gate's team law,
 * shared over the kind), each add at a rim spot. Said in one word: `wave {n, ads: [[i, k, h, m, x, z, t, sz]...], at}`.
 */
export function rbRaiseWave(f, n, live, rng, now, out) {
  const H = f.host, C = rbWaveCounts(n, live.length), lvs = live.map((b) => f.players[b.sub].lv);
  const plan = [];
  for (const kind of RB_ADD_KIND_KEYS) {
    const count = C[kind];
    if (!count) continue;
    const m = hostTeamHpFor(RB_ADD_TEAM_S[RB_ADD_KIND[kind]], lvs, count);
    for (let i = 0; i < count; i++) { const e = rbKinEntry(f.kin, kind, i) ?? rbKinEntry(f.kin, 'kin', i); if (e) plan.push({ kind, t: e.t, sz: e.size, m }); }
  }
  const spots = rbRimSpots(plan.length, live, rng);
  const ads = [];
  spots.forEach(([x, z], j) => {
    const q = plan[j], k = RB_ADD_KIND[q.kind], i = ++H.n;
    H.ads.push({ i, k, t: q.t, sz: q.sz, h: q.m, m: q.m, x, z, up: now + RB_RISE_MS[k] });
    ads.push([i, k, q.m, q.m, x, z, q.t, q.sz]);
  });
  f.waves = n;
  out.push({ k: 'wave', n, ads, at: now });
  H.hSent = rbHostKey(H); H.hSentAt = now;
}
const rbHostKey = (H) => H.ads.map((a) => `${a.i}:${Math.ceil(a.h)}`).join(',');
/** Each add's health as it moves, at most every HP_SEND_MS - one word an add (`ad {i, h}`). */
export function rbHostHpFrames(f, now, out) {
  const H = f.host;
  if (!H || now - (H.hSentAt ?? 0) < HP_SEND_MS) return;
  const key = rbHostKey(H);
  if (key === H.hSent) return;
  const was = new Map(H.hSent.split(',').filter(Boolean).map((s) => s.split(':')).map(([i, h]) => [Number(i), Number(h)]));
  for (const a of H.ads) if (was.get(a.i) !== Math.ceil(a.h)) out.push({ k: 'ad', i: a.i, h: Math.ceil(a.h) });
  H.hSent = key; H.hSentAt = now;
}
/** The adds `which` picks gone, one word each (`ad {i, gone}` - how, HOST_GONE). */
export function rbHostGone(f, now, out, w = HOST_GONE.crumbled, which = () => true) {
  const H = f.host;
  if (!H?.ads?.length) return;
  const gone = H.ads.filter(which);
  H.ads = H.ads.filter((a) => !gone.includes(a));
  for (const a of gone) out.push({ k: 'ad', i: a.i, gone: w, at: now });
  H.hSent = rbHostKey(H);
}
/** Does a caster stand (risen or rising, alive)? */
export const rbCasterStands = (f) => !!f.host?.ads?.some((a) => a.k === RB_ADD_KIND.caster && a.h > 0);
/** The adds as the state says them: `[i, k, h, m, x, z, t, sz]` each. */
export const rbHostStateOf = (H) => (H?.ads ?? []).map((a) => [a.i, a.k, Math.ceil(a.h), a.m, a.x, a.z, a.t, a.sz]);
