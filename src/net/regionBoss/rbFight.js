// @ts-check
// REGION BOSSES B1: THE FIGHT RECORD and the words that move it between beats - a fighter in (the gate's claim and seat
// law, the tier's shares), a blow on the boss (the gate's hand and purse, the drink's interrupt count), a blow on an add,
// a heal credited, the receipt earned. Checkpointed whole: plain numbers and strings. Pure.
import {
  dpsRef, clampLv, BUCKET_DEPTH_X, GATE_HIT_HZ_MAX, HIT_KINDS, MELEE_REACH, POSE_SLACK, HOST_GONE, standsAt, restoreShare, freeSeat,
  topDealers, damageChart, spendBlow, spendPurse, earned, earnedBy, healRef, HEAL_DEPTH_X, HEAL_REFILL_S,
} from '../gate/gateBrain.js';
import { RB_TIERS } from './rbTiers.js';
import { RB_ATTACKS } from './rbMechanics.js';
import { rbLeapAt } from './rbStrike.js';
import { RB_BODY, RB_OPENING_MS, RB_ENRAGE_MS, RB_REACH_R, RB_STUN_HIT_X, inBossRing } from './rbLaw.js';
import { newRbHost, rbCasterStands } from './rbWaves.js';

const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

/**
 * A fresh fight for a roster row: nobody in it, the body at the ring's centre facing the door, no health until someone
 * brings some. The row's own numbers ride the record so a relay checkpoint needs no roster.
 * @param {import('./rbRoster.js').RbRow} row @param {number} now
 */
export function newRbFight(row, now) {
  const T = RB_TIERS[row.tier] ?? RB_TIERS.T1;
  return {
    v: 1, g: row.region, s: row.slot, boss: row.base, tier: row.tier, title: row.title, level: row.level, size: row.size, el: row.el ?? null,
    set: { p1: [...row.moveset.p1], p2: [...row.moveset.p2] }, sig2: row.signature2 ?? null, kin: row.kin.map((k) => ({ t: k.t, k: k.k, size: k.size })),
    body: { r: RB_BODY[row.tier]?.r ?? RB_BODY.T1.r, h: RB_BODY[row.tier]?.h ?? RB_BODY.T1.h }, speed: T.speed, ttkS: T.ttkS, seats: T.sharesMax,
    startedAt: now, phase: 1, shieldUntil: 0, hp: 0, max: 0,
    pos: [0, 0], yaw: 0, move: null, atk: null, lastA: -1, runA: 0, freeAt: 0, nextAt: now + RB_OPENING_MS, seq: 0,
    target: null, targetAt: 0, marks: [],
    waves: 0, host: newRbHost(),
    /** @type {{at: number, took: number, spell: boolean}|null} */
    drink: null,
    drinkAt: 0, enrageAt: now + RB_ENRAGE_MS, enr: 0, emptySince: 0, resets: 0, stunUntil: 0,
    queue: [], pending: null,
    /** @type {Record<string, any>} */
    players: {},
    liveMs: 0,
    /** @type {Record<string, number>} */
    threat: {},
    /** @type {{at: number, top: string[], n: number, dm?: ReturnType<typeof damageChart>}|null} */
    fell: null,
    rc: null,
    lastHpAt: 0, lastHpSent: -1, lastStateAt: now, lastTickAt: now,
  };
}

/** A fighter steps in: the gate's claim at the fraction the boss stands at, its first claim kept, the tier's seats
 *  (an idle one freed over `present`). A fight over, or one that does not admit, takes nobody new. */
export function joinRbFight(f, sub, name, lv, now, present = null, admits = true) {
  const known = f.players[sub];
  if (known) { if (typeof name === 'string' && name) known.name = name.slice(0, 24); if (!f.fell) { known.seenAt = now; restoreShare(f, known); } return true; }
  if (f.fell || !admits) return false;
  if (Object.keys(f.players).length >= f.seats && !freeSeat(f, present)) return false;
  const level = clampLv(lv);
  const share = f.ttkS * dpsRef(level);
  const frac = standsAt(f);
  const fresh = frac >= 1;
  f.max += share;
  f.hp += share * frac;
  f.players[sub] = {
    name: String(name ?? '').slice(0, 24), lv: level, share, dealt: 0, clipped: 0,
    bucket: fresh ? BUCKET_DEPTH_X * dpsRef(level) : 0, bucketAt: now, rate: GATE_HIT_HZ_MAX, rateAt: now, stoodMs: 0, joinedAt: now,
    seenAt: now, retired: false, hits: 0, best: 0, falls: 0, down: false,
  };
  return true;
}

/** A point kept within `r` of the ring's centre. */
export function keepInRing(x, z, r = RB_REACH_R) {
  const d = Math.hypot(x, z);
  return d <= r ? [x, z] : [(x / d) * r, (z / d) * r];
}
/** Where the last said walk has taken the body by `now`. */
export function rbStepWalk(f, now) {
  const m = f.move;
  if (!m) return;
  const len = dist(m.x, m.z, m.tx, m.tz);
  if (len < 1e-6) { f.pos = [m.tx, m.tz]; return; }
  const along = Math.min(len, (Math.max(0, now - m.at) / 1000) * m.v);
  f.pos = keepInRing(m.x + ((m.tx - m.x) / len) * along, m.z + ((m.tz - m.z) / len) * along);
}
/** The body's place carried to `now` by the beat's own rule - a kill between beats names where it fell. */
export function rbSettleAt(f, now) {
  const a = f.atk;
  if (a && a.a === RB_ATTACKS.charge.id && now >= a.at) {
    const k = Math.min(1, (now - a.at) / RB_ATTACKS.charge.active), end = a.tg[0];
    if (end) f.pos = keepInRing(a.x + (end[0] - a.x) * k, a.z + (end[1] - a.z) * k);
  } else if (a && a.a === RB_ATTACKS.leap.id) { const p = rbLeapAt(a, now); if (p) f.pos = p; }
  else if (!a && f.move) rbStepWalk(f, now);
}

/** The drink is being wound up now: a blow landed in it counts toward the break. */
const drinking = (f, now) => !!f.drink && !!f.atk && f.atk.a === RB_ATTACKS.drink.id && now < f.atk.at;

/**
 * A blow on the boss from `sub` at `pose` (the ring's frame), of kind `r`, claiming `d`: the gate's refusals (a stranger,
 * a fight over, the ward, the hand, a pose off the ring, a melee blow out of reach) and caps (a blow, the bucket); a
 * stunned boss takes it RB_STUN_HIT_X heavier; what lands in a drink's wind-up counts toward breaking it. Answers what
 * landed.
 */
export function applyRbHit(f, sub, d, r, pose, now, seq = null) {
  const p = f.players[sub];
  if (!p || f.fell || !Number.isFinite(d) || !(d > 0)) return 0;
  if (now < f.shieldUntil) return 0;
  if (!spendBlow(p, now, seq, 'b')) return 0;
  if (!pose || !Number.isFinite(pose.x) || !Number.isFinite(pose.z) || !inBossRing(pose.x, pose.z, POSE_SLACK)) return 0;
  const gap = dist(pose.x, pose.z, f.pos[0], f.pos[1]) - f.body.r;
  if (r === HIT_KINDS.Melee && gap > MELEE_REACH + POSE_SLACK) return 0;
  const want = d * (now < (f.stunUntil ?? 0) ? RB_STUN_HIT_X : 1);
  const got = spendPurse(p, want, f.hp, now);
  if (got > 0) { f.threat[sub] = (f.threat[sub] ?? 0) + got; p.hits = (p.hits ?? 0) + 1; p.best = Math.max(p.best ?? 0, got); }
  if (drinking(f, now)) { f.drink.took += got; if (r === HIT_KINDS.Spell && got > 0) f.drink.spell = true; }
  f.hp -= got;
  if (f.hp <= 1e-6 && f.max > 0) {
    rbSettleAt(f, now);
    f.hp = 0;
    f.fell = { at: now, top: topDealers(f, 3), n: Object.keys(f.players).length, dm: damageChart(f) };
    f.move = null; f.atk = null; f.drink = null; f.queue = []; f.pending = null; f.marks = [];
    f.host.ads = [];
  }
  return got;
}

/** A blow on add `i` (its place is the client's - the pose need only stand in the ring): the same hand and purse, counted
 *  as dealt and apart (`hd`); its fall said (`ad {i, gone}` - slain, by whom). Answers the frames. */
export function applyRbAddHit(f, sub, i, d, r, pose, now, seq = null) {
  const out = [];
  const p = f.players[sub], H = f.host, a = H && Number.isSafeInteger(i) ? H.ads.find((o) => o.i === i) ?? null : null;
  if (!p || f.fell || !a || !(a.h > 0) || !Number.isFinite(d) || !(d > 0)) return out;
  if (!spendBlow(p, now, seq, `a${i}`)) return out;
  if (!pose || !Number.isFinite(pose.x) || !Number.isFinite(pose.z) || !inBossRing(pose.x, pose.z, POSE_SLACK)) return out;
  const got = spendPurse(p, d, a.h, now);
  p.hd = (p.hd ?? 0) + got;
  a.h -= got;
  if (a.h > 1e-6) return out;
  H.ads = H.ads.filter((o) => o !== a);
  out.push({ k: 'ad', i: a.i, gone: HOST_GONE.slain, n: p.name, at: now });
  return out;
}

/** `sub` was healed `n` by `by` (another fighter) standing in the ring - believed within the gate's heal bucket, credited
 *  to the healer's chart line; never a part in the fight. */
export function applyRbHeal(f, sub, by, n, pose, now) {
  const p = f.players[sub], q = f.players[by];
  if (!p || !q || sub === by || f.fell || !Number.isFinite(n) || !(n > 0)) return 0;
  if (!pose || !Number.isFinite(pose.x) || !Number.isFinite(pose.z) || !inBossRing(pose.x, pose.z, POSE_SLACK)) return 0;
  const ref = healRef(p.lv), depth = HEAL_DEPTH_X * ref;
  p.hb = Math.min(depth, (Number.isFinite(p.hb) ? p.hb : depth) + (Math.max(0, now - (Number.isFinite(p.hbAt) ? p.hbAt : now)) / 1000) * (ref / HEAL_REFILL_S));
  p.hbAt = now;
  const got = Math.max(0, Math.min(n, p.hb));
  p.hb -= got;
  q.healed = (q.healed ?? 0) + got;
  return got;
}

/** Whether a drink in flight is broken: the blows believed in its wind-up sum RB_DRINK_BREAK_SHARE of the whole, or any
 *  spell landed - and no caster stands. */
export const rbDrinkBroken = (f, breakShare) => !!f.drink && !rbCasterStands(f) && (f.drink.took >= breakShare * f.max || f.drink.spell);

/** The receipt: the gate's law (dealt 2% of the share brought, or stood half the fight). */
export { earned as rbEarned, earnedBy as rbEarnedBy };
