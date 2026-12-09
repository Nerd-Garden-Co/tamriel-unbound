// @ts-check
// REGION BOSSES B1: THE BRAIN - one pure beat over the fight record (rbFight.js): the gate's shape (net/gate/gateBrain.js
// stepBrain), the relay's clock in, an injected [0,1) source, frames out, the state moved in place. The ring is flat
// (the court mesh on the terrain), so the body's whole world is a point, a facing, a health, the clocks (the enrage's,
// the reset's) and the fighters' feet.
import {
  STEP_MAX_MS, HP_SEND_MS, STATE_SEND_MS, ABSENT_RETIRE_MS, THREAT_PICK, THREAT_DECAY, TARGET_HOLD_MS, BREATH_MS, TURN_BREATH_MS,
  REPEAT_WALK_MS, MOVE_RESAY_M, MOVE_RESAY_MS, POSE_SLACK, HOST_GONE, retireShare, restoreShare, chooseAttack, wrapYaw,
} from '../gate/gateBrain.js';
import { RB_ATTACKS, RB_ATTACK_BY_ID, rbAttacksFor, rbDrinkDue, rbTurnOf, rbWindupOf, rbPushOfEntry } from './rbMechanics.js';
import {
  RB_RING_R, RB_REACH_R, RB_OPENING_MS, RB_PHASE_AT, RB_SHIELD_MS, RB_DRINK_HEAL, RB_DRINK_BREAK_SHARE, RB_STUN_MS, RB_RESET_MS, RB_ENRAGE_MS,
  rbEnrageStep, inBossRing,
} from './rbLaw.js';
import { keepInRing, rbStepWalk, rbSettleAt, rbDrinkBroken } from './rbFight.js';
import { rbWaveDue, rbRaiseWave, rbHostHpFrames, rbHostGone, rbHostStateOf } from './rbWaves.js';

const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const r2 = (v) => Math.round(v * 100) / 100;
const living = (f, bodies) => bodies.filter((b) => !b.dead && f.players[b.sub] && inBossRing(b.x, b.z, POSE_SLACK));

/** THREAT_PICK of the time the living fighter with the most threat, else a random living one. */
export function rbPickTarget(f, live, rng) {
  if (!live.length) return null;
  if (rng() < THREAT_PICK) { const t = rbTopThreat(f, live); if (t) return t; }
  return live[Math.floor(rng() * live.length) % live.length];
}
/** The living fighter with the most threat, or null when none has any. */
export function rbTopThreat(f, live) {
  let best = null, t = 0;
  for (const b of live) { const v = f.threat[b.sub] ?? 0; if (v > t) { t = v; best = b; } }
  return best;
}
/** Is there anything a reset would undo? */
export const rbDirty = (f) => f.hp < f.max - 1e-6 || f.waves > 0 || f.phase > 1 || f.enr > 0 || !!f.drink || !!f.atk || f.host.ads.length > 0 || Object.keys(f.threat).length > 0;

/**
 * ONE BEAT. `bodies` the fighters' poses in the ring's frame ({sub, x, z, dead}), `rng` a [0,1) source. Answers the
 * frames to fan, in order ({k, ...} - the relay stamps `t: 'rboss', g, s`).
 */
export function stepRbBrain(f, now, bodies, rng) {
  const out = [];
  const dt = Math.min(STEP_MAX_MS, Math.max(0, now - f.lastTickAt));
  f.lastTickAt = now;
  if (f.fell) return out;
  const here = living(f, bodies);
  for (const b of here) f.players[b.sub].stoodMs += dt;
  for (const b of bodies) { const p = f.players[b.sub]; if (!p) continue; if (b.dead && !p.down) p.falls = (p.falls ?? 0) + 1; p.down = !!b.dead; }
  if (here.length) { f.liveMs += dt; f.emptySince = 0; } else if (!f.emptySince && Object.keys(f.players).length) f.emptySince = now;
  for (const b of bodies) { const p = f.players[b.sub]; if (p && inBossRing(b.x, b.z, POSE_SLACK)) { p.seenAt = now; restoreShare(f, p); } }
  for (const p of Object.values(f.players)) if (!p.retired && now - (p.seenAt ?? p.joinedAt) > ABSENT_RETIRE_MS) retireShare(f, p);
  const keep = Math.pow(1 - THREAT_DECAY, dt / 1000);
  for (const k of Object.keys(f.threat)) { f.threat[k] *= keep; if (f.threat[k] < 0.5) delete f.threat[k]; }
  // THE RESET: no living body in the ring this long - a fight meant to be lost, many times; the 7 h record never moves
  if (f.emptySince && now - f.emptySince >= RB_RESET_MS) { if (rbDirty(f)) resetFight(f, now, out); return out; }
  if (!here.length && !f.atk) return heldBeat(f, now, out);
  // THE ENRAGE: the clock's, a step a minute from RB_ENRAGE_MS
  const en = rbEnrageStep(f.enrageAt, now);
  if (en > f.enr) { f.enr = en; out.push({ k: 'enr', n: en, at: now }); }
  // THE TURN: half its health crossed - the ward, the signature under it, then wave 2; a mechanic in flight is superseded
  if (f.max > 0 && f.phase < 2 && f.hp / f.max <= RB_PHASE_AT[0]) {
    f.phase = 2;
    f.shieldUntil = now + RB_SHIELD_MS;
    f.move = null; f.atk = null; f.drink = null; f.marks = []; f.stunUntil = 0;
    out.push({ k: 'ph', ph: f.phase, at: now, sh: f.shieldUntil });
    const [first, ...rest] = rbTurnOf(2, f.sig2);
    f.queue = rest;
    f.pending = null;
    beginTurn(f, first, now, here, rng, out);
  }
  // THE WAVES on its health - one a pending turn names waits for the turn
  for (let n = rbWaveDue(f.waves, f.max > 0 ? f.hp / f.max : 1); n && !turnNames(f, n); n = rbWaveDue(f.waves, f.hp / f.max)) rbRaiseWave(f, n, here, rng, now, out);
  // THE DRINK: broken by the burst (no caster standing) - a stun; else it lands and heals
  if (f.drink && f.atk?.a === RB_ATTACKS.drink.id) {
    if (now < f.atk.at && rbDrinkBroken(f, RB_DRINK_BREAK_SHARE)) {
      f.drink = null; f.atk = null; f.move = null; f.target = null;
      f.stunUntil = now + RB_STUN_MS;
      f.nextAt = f.stunUntil;
      out.push({ k: 'dr', broke: true, at: now, su: f.stunUntil });
    } else if (now >= f.atk.at) {
      f.hp = Math.min(f.max, f.hp + RB_DRINK_HEAL * f.max);
      f.drink = null;
      const h = Math.round(f.hp);
      out.push({ k: 'dr', healed: true, h, m: Math.round(f.max), at: now });
      f.lastHpSent = h; f.lastHpAt = now;
    }
  }
  if (now < f.stunUntil) return heldBeat(f, now, out);
  // a mechanic in flight: the charge runs its lane, the leap lands where it falls; the rest hold until recovered
  if (f.atk) {
    rbSettleAt(f, now);
    if (now < f.atk.until) return heldBeat(f, now, out);
    f.runA = f.atk.a === f.lastA ? (f.runA ?? 0) + 1 : 1;
    f.lastA = f.atk.a;
    f.freeAt = now;
    f.atk = null; f.target = null; f.marks = [];
    f.nextAt = now + BREATH_MS;
    if (f.queue.length) { f.pending = f.queue.shift(); f.nextAt = now + TURN_BREATH_MS; }
  }
  if (f.pending && now >= f.nextAt) {
    const next = f.pending;
    f.pending = null;
    if (next.wave) { if (f.waves < next.wave) rbRaiseWave(f, next.wave, here, rng, now, out); f.pending = f.queue.shift() ?? null; f.nextAt = now + TURN_BREATH_MS; }
    else beginTurn(f, next, now, here, rng, out);
    return heldBeat(f, now, out);
  }
  // choose: a target kept a while, and what the set allows from here - else walk at it
  if (now >= f.nextAt && !f.pending) {
    let target = f.target ? here.find((b) => b.sub === f.target) ?? null : null;
    if (!target || now - f.targetAt >= TARGET_HOLD_MS) { target = rbPickTarget(f, here, rng); f.target = target?.sub ?? null; f.targetAt = now; }
    if (target) {
      const frac = f.max > 0 ? f.hp / f.max : 1;
      if (rbDrinkDue(f.set, f.phase, frac, now - f.drinkAt)) { f.move = null; begin(f, RB_ATTACKS.drink, now, null, here, rng, out); }
      else {
        const gap = dist(target.x, target.z, f.pos[0], f.pos[1]) - f.body.r;
        const near = here.filter((b) => dist(b.x, b.z, f.pos[0], f.pos[1]) <= RB_ATTACKS.slam.r).length;
        if (now - (f.freeAt ?? 0) >= REPEAT_WALK_MS) f.runA = 0;
        const can = rbAttacksFor(f.set, f.phase, gap, near, f.lastA, f.runA);
        if (can.length) { f.move = null; begin(f, chooseAttack(can, rng), now, target, here, rng, out); }
        else walkToward(f, target, now, out);
      }
    } else if (f.move) {
      rbStepWalk(f, now);
      f.move = null;
      out.push({ k: 'mv', x: r2(f.pos[0]), z: r2(f.pos[1]), tx: r2(f.pos[0]), tz: r2(f.pos[1]), v: 0, at: now });
    }
  }
  rbStepWalk(f, now);
  return heldBeat(f, now, out);
}

/** Does a turn still to come name wave `n`? */
const turnNames = (f, n) => f.pending?.wave === n || f.queue.some((e) => e.wave === n);

/** The wipe: health whole, the first phase, no waves, no drink, the adds crumbled, the clocks fresh - the seats, the
 *  blows dealt and the time stood kept (a receipt is still owed at the kill). */
function resetFight(f, now, out) {
  f.resets = (f.resets ?? 0) + 1;
  f.phase = 1; f.shieldUntil = 0; f.stunUntil = 0;
  f.hp = f.max; f.idle = 1;
  f.pos = [0, 0]; f.yaw = 0; f.move = null; f.atk = null; f.target = null; f.targetAt = 0; f.marks = []; f.queue = []; f.pending = null;
  f.lastA = -1; f.runA = 0; f.freeAt = 0;
  rbHostGone(f, now, out, HOST_GONE.crumbled);
  f.waves = 0; f.drink = null; f.drinkAt = 0;
  f.enrageAt = now + RB_ENRAGE_MS; f.enr = 0;
  f.threat = {};
  f.emptySince = 0;
  f.nextAt = now + RB_OPENING_MS;
  out.push({ k: 'reset', at: now, n: f.resets });
  const h = Math.round(f.hp);
  out.push({ k: 'hp', h, m: Math.round(f.max) });
  f.lastHpSent = h; f.lastHpAt = now;
}

/** Walk at a target, stopping short of it by the body and a little. */
function walkToward(f, target, now, out) {
  rbStepWalk(f, now);
  const dx = target.x - f.pos[0], dz = target.z - f.pos[1], d = Math.hypot(dx, dz);
  const stop = Math.max(0, d - (f.body.r + 1));
  const [tx, tz] = keepInRing(f.pos[0] + (d > 0 ? (dx / d) * stop : 0), f.pos[1] + (d > 0 ? (dz / d) * stop : 0));
  const m = f.move;
  if (m && dist(m.tx, m.tz, tx, tz) < MOVE_RESAY_M && now - m.at < MOVE_RESAY_MS) return;
  f.move = { x: f.pos[0], z: f.pos[1], tx, tz, v: f.speed, at: now };
  if (d > 0) f.yaw = Math.atan2(dx, dz);
  out.push({ k: 'mv', x: r2(f.move.x), z: r2(f.move.z), tx: r2(tx), tz: r2(tz), v: f.speed, at: now });
}

/** One entry of the turn begun: the signature, a row named after it (the second line turned from the first), the slam
 *  with the turn's push. */
function beginTurn(f, entry, now, here, rng, out) {
  const A = RB_ATTACKS[entry?.a];
  if (!A) return;
  if (entry.turn) f.yaw = wrapYaw(f.yaw + entry.turn);
  const target = A.aim === 'target' && !entry.turn ? rbPickTarget(f, here, rng) : null;
  begin(f, A, now, target, here, rng, out, entry);
}

/** The fighter a mark falls on: the stack's never the top threat (when another stands), the buster's always it. */
function markFor(A, f, here, rng) {
  if (A === RB_ATTACKS.buster) return rbTopThreat(f, here) ?? here[Math.floor(rng() * here.length) % here.length] ?? null;
  const top = rbTopThreat(f, here), pool = here.length > 1 && top ? here.filter((b) => b !== top) : here;
  return pool[Math.floor(rng() * pool.length) % pool.length] ?? null;
}

/** Begin a mechanic: where it lands and when, said now so every screen draws the wind-up at once. */
function begin(f, A, now, target, here, rng, out, entry = null) {
  const at = now + rbWindupOf(A, f.phase, f.enr);
  let tg = [], mk = [];
  if (target) f.yaw = Math.atan2(target.x - f.pos[0], target.z - f.pos[1]);
  if (A === RB_ATTACKS.charge) tg = [keepInRing(f.pos[0] + Math.sin(f.yaw) * A.len, f.pos[1] + Math.cos(f.yaw) * A.len)];
  else if (A === RB_ATTACKS.line) tg = [[f.pos[0] + Math.sin(f.yaw) * A.len, f.pos[1] + Math.cos(f.yaw) * A.len]];
  else if (A === RB_ATTACKS.leap) {
    const p = target ? [target.x, target.z] : [f.pos[0], f.pos[1]];
    tg = [keepInRing(p[0], p[1])];
    if (tg[0][0] !== f.pos[0] || tg[0][1] !== f.pos[1]) f.yaw = Math.atan2(tg[0][0] - f.pos[0], tg[0][1] - f.pos[1]);
  } else if (A === RB_ATTACKS.circles) {
    const live = [...here];
    for (let i = live.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)) % (i + 1); const t = live[i]; live[i] = live[j]; live[j] = t; }
    const first = live.slice(0, A.max);
    tg = first.map((b) => keepInRing(b.x, b.z, RB_RING_R));
    mk = first.map((b) => b.sub);
  } else if (A === RB_ATTACKS.stack || A === RB_ATTACKS.buster) {
    const m = markFor(A, f, here, rng);
    if (m) { tg = [keepInRing(m.x, m.z, RB_RING_R)]; mk = [m.sub]; f.yaw = Math.atan2(m.x - f.pos[0], m.z - f.pos[1]); }
  } else if (A === RB_ATTACKS.spread) { tg = here.map((b) => keepInRing(b.x, b.z, RB_RING_R)); mk = here.map((b) => b.sub); }
  f.atk = { i: ++f.seq, a: A.id, at, x: f.pos[0], z: f.pos[1], yw: f.yaw, tg, mk, until: at + A.active + A.recover, ...(A === RB_ATTACKS.slam ? { ps: rbPushOfEntry(f.phase, entry) } : {}) };
  f.marks = mk;
  if (A === RB_ATTACKS.drink) { f.drink = { at, took: 0, spell: false }; f.drinkAt = now; out.push({ k: 'dr', at, i: f.atk.i }); }
  out.push({ k: 'atk', ...rbAtkFrame(f.atk) });
}

/** A mechanic as the wire says it: its sequence, which, when it lands, where the body stood, its facing, its spots, the
 *  fighters it marks; the slam's push. */
export function rbAtkFrame(a) {
  return { i: a.i, a: a.a, at: a.at, x: r2(a.x), z: r2(a.z), yw: r2(a.yw), tg: a.tg.map((p) => [r2(p[0]), r2(p[1])]), mk: [...(a.mk ?? [])], ...(Number.isFinite(a.ps) ? { ps: a.ps } : {}) };
}
function hpFrame(f, now, out) {
  const h = Math.round(f.hp);
  if (h !== f.lastHpSent && now - f.lastHpAt >= HP_SEND_MS) { f.lastHpSent = h; f.lastHpAt = now; out.push({ k: 'hp', h, m: Math.round(f.max) }); }
}
function heldBeat(f, now, out) {
  hpFrame(f, now, out);
  rbHostHpFrames(f, now, out);
  if (now - f.lastStateAt >= STATE_SEND_MS) { f.lastStateAt = now; out.push(rbStateOf(f)); }
  return out;
}
/** The fall as the wire says it (the relay fans it after the receipts are minted). */
export const rbFellFrame = (f) => (f.fell ? { k: 'fell', at: f.fell.at, top: f.fell.top, n: f.fell.n, ...(f.fell.dm ? { dm: f.fell.dm } : {}) } : null);
/** The whole state (the `st` kind): on entering, and every STATE_SEND_MS. */
export function rbStateOf(f) {
  return {
    k: 'st', g: f.g, s: f.s, b: f.boss, tr: f.tier, ti: f.title, ph: f.phase, h: Math.round(f.hp), m: Math.round(f.max), x: r2(f.pos[0]), z: r2(f.pos[1]), yw: r2(f.yaw),
    mv: f.move ? { x: r2(f.move.x), z: r2(f.move.z), tx: r2(f.move.tx), tz: r2(f.move.tz), v: f.move.v, at: f.move.at } : null,
    atk: f.atk ? rbAtkFrame(f.atk) : null, sh: f.shieldUntil, n: Object.keys(f.players).length,
    wv: f.waves, ads: rbHostStateOf(f.host), dr: f.drink ? { at: f.drink.at } : null, en: f.enr, ea: f.enrageAt, rs: f.resets, su: f.stunUntil > 0 ? f.stunUntil : 0,
    fell: f.fell ? { at: f.fell.at, top: f.fell.top, n: f.fell.n, ...(f.fell.dm ? { dm: f.fell.dm } : {}) } : null,
    op: f.startedAt + RB_OPENING_MS, body: { r: f.body.r, h: f.body.h }, el: f.el,
  };
}
/** The attack rows by wire id, for a screen that reads a state. */
export { RB_ATTACK_BY_ID, RB_REACH_R };
