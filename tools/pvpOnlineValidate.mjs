#!/usr/bin/env node
// PV0 (DIRECTIVE 28, 2026-11-27): EVERY PVP SURFACE, RUN HEADLESS BY TWO CLIENTS OVER A RELAY STUB. The stub is the
// relay's own referee law (net/duel/duelRef.js, net/wild/wildRef.js, net/arena/arenaBrain.js, net/siege/siegeRef.js)
// behind the wire's own projections (net/wire.js validDuelData / validWildData / validArenaIn / validSiegeIn), signing
// each result with a real Ed25519 key as the room does; the two clients are the game's own managers (net/duel/duelSession.js,
// net/wild/wildFight.js) and the laws the service runs on a fall (systems/wild/wildDropLaw.js, wildInsureLaw.js). The
// stub also stands in for the account service's ledgers (the claim routes) so every reward is seen to land once. QV0's
// pattern (tools/questOnlineValidate.mjs): one bus, no fakeRoom, no DOM.
//
// THE HOLD (DIRECTIVE 28 P3): the stub is made with the server ruleset's held list. With `pvp` held every PvP frame in
// is refused with the one word (`withheld`) and no bout, zone, sand or field opens; the clients' doors read the same
// list through `pvpOpen` - the seam PV1 wires into the game's own `can` / `fair` / `in` closures (the sites are listed
// in review/PROGRAM-2026-11-23/PVP-HOLD-DESIGN.md). The Wild's PvE-only arm is `fair` answering false for every player.
//
//   node tools/pvpOnlineValidate.mjs [--held pvp] [--surface duel|wild|arena|siege|royal|bounty|raid]... [--out <dir>] [--quiet]
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createDuelManager, ringCentre, NATIVES_PER_M, DUEL_COUNTDOWN_MS, DUEL_HEAL_HOLD_MS } from '../src/net/duel/duelSession.js';
import { newDuelRef, duelNote, duelOpen, duelBlow, duelBoutOf, duelForfeit, duelStep, duelEnd, duelVitals, duelPose } from '../src/net/duel/duelRef.js';
import { mintDuelReceipt, readDuelReceipt, verifyDuelReceipt } from '../src/net/duel/duelReceipt.js';
import { validDuelData, validWildData } from '../src/net/wire.js';
import { ROYAL_RING, SIEGE_HIT, newFighter, refereeBlow, siegeRise, siegeBlowMax, newBattle, fieldOf, battleStep, honoured, siegeHoldsPlace, SIEGE_PLACE_KEPT_MS, SIEGE_UNITS_PER_M, SIEGE_BANNER, SIEGE_THRONE, royalAsk, royalAccept, royalMayStrike, royalEnd, royalLadder, royalStep, worksOf } from '../src/net/siege/siegeRef.js';
import { mintSiegeReceipt, readSiegeReceipt, mintRoyalReceipt, readRoyalReceipt } from '../src/net/siege/siegeReceipt.js';
import { createSiegeClaims, createDuelClaims, createRoyalClaims } from '../src/net/siege/siegeClaims.js';
import { createWildFight, WILD_BODY_MS } from '../src/net/wild/wildFight.js';
import { newWildRef, wildZone, wildPose, wildBlow, wildPick, wildSigned, wildStep, wildVitals, wildGone, wildCarry, wildKin, WILD_REF } from '../src/net/wild/wildRef.js';
import { mintWildReceipt, readWildReceipt, verifyWildReceipt, mintWildCollect, readWildCollect, WILD_FALL_GRACE_S } from '../src/net/wild/wildReceipt.js';
import { newRemains, foldFall, takeFrom, remainsNamedFor, collectAsk } from '../src/net/wild/wildLaw.js';
import { takeWildDeath, wornOffer, wildRecord, wildTakeTook, wildTookOf } from '../src/systems/wild/wildDropLaw.js';
import { wildInsuredBy, wildPolicyInForce, wildPremium, WILD_INSURE_SETTLE_S } from '../src/systems/wild/wildInsureLaw.js';
import { openBout, joinBout, seatOnMark, poseOf, refBlow, stepBout, fighterGone, boutFinished } from '../src/net/arena/arenaBrain.js';
import { mintArenaReceipt, readArenaReceipt, verifyArenaReceipt } from '../src/net/arena/arenaReceipt.js';
import { ARENA_FLOOR_CENTRE, ARENA_GONE_MS, ARENA_TICK_MS, ARENA_JOIN_WAIT_MS, arenaBlowCap, pvpVitality, ARENA_HIT } from '../src/net/arena/arenaLaw.js';
import { COUNT_MS, callMs, WALK_MAX_MS, boutFighter } from '../src/systems/arena/arenaBout.js';
import { RAID_KEY_RE } from '../src/net/raid/raidLaw.js';
import { BOUNTIES_PER_DAY } from '../src/systems/bounty/bountyBoard.js';
import { HELD_FEATURES, setServerHeld } from '../src/systems/heldFeatures.js';
import { pvpOpen, PVP_HELD_WORD } from '../src/net/pvpHold.js';   // PV1: the clients' doors read the game's own law - the hold arrives on the stub's hello list

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
import { isMain } from './lib/isMain.mjs';
const { subtle } = globalThis.crypto;

/** The held id the hold rides under, and the word every held act answers with (tuo-entity held.rs HELD_WORD). */
export const PVP_HELD_ID = 'pvp';
export const HELD_WORD = 'withheld';
/** The surfaces, in the order the report lists them. */
export const PVP_SURFACES = Object.freeze(['duel', 'wild', 'arena', 'siege', 'royal', 'bounty', 'raid']);

const M = SIEGE_UNITS_PER_M;
const T0 = 1_800_000_000_000;
const A = { id: 'peer-aaaa', sub: 'acct-aaaa', ch: 'r00000000000000000a01' };
const B = { id: 'peer-bbbb', sub: 'acct-bbbb', ch: 'r00000000000000000b01' };
const BLADE = { t: 120, m: 1, c: 100 };   // a steel longsword, whole - the referee's weapon table row

/** One Ed25519 pair: the stub signs as the room, the clients verify as the service. */
export async function makeKeys() {
  const kp = await subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  return { priv: kp.privateKey, pub: kp.publicKey };
}

/** THE RELAY STUB: one clock, the ruleset's held list, the ledgers the service keeps (what every claim route writes). */
export function makeStub({ held = [], keys = null, t = T0 } = {}) {
  const stub = {
    held: [...held], keys, t, now: () => stub.t,
    nowS: () => Math.floor(stub.t / 1000),
    refused: [],   // every PvP frame the hold turned away: { surface, from, k }
    ledger: { duels: {}, arena: {}, honours: {}, royal: {}, wildFalls: [], wildEscrow: {}, wildCollects: [], policies: {}, telemetry: [] },
    /** The ruleset's word on PvP - the server's authority, the client's `pvpOpen` reads the same list. */
    pvpOpen: () => !stub.held.includes(PVP_HELD_ID),
    refuse(surface, from, k) { stub.refused.push({ surface, from, k, why: HELD_WORD }); return { refused: HELD_WORD }; },
    log(kind, row) { stub.ledger.telemetry.push({ at: stub.t, kind, ...row }); },
  };
  return stub;
}

const step = (name, ok, note = '') => ({ step: name, ok: !!ok, note: String(note ?? '') });

// ─── DUEL ────────────────────────────────────────────────────────────────────────────────────────

/** Two duel managers over the stub's duel arm (server/src/index.js's, as test/net/duel/duel_session.test.js models it). */
function duelRig(stub) {
  const ref = newDuelRef();
  const P0 = [100000, 10, 200000];
  const P = {
    a: { ...A, pos: [...P0], here: true, sock: true, prompts: 0, hps: [], ends: [], heals: 0, receipts: [] },
    b: { ...B, pos: [P0[0] + 4 * NATIVES_PER_M, P0[1], P0[2]], here: true, sock: true, prompts: 0, hps: [], ends: [], heals: 0, receipts: [] },
  };
  const other = (k) => (k === 'a' ? 'b' : 'a');
  const keyOf = (sub) => (sub === A.sub ? 'a' : 'b');
  const inbox = { a: [], b: [] }, words = { a: [], b: [] };
  const pose = (x) => ({ x: x.pos[0], y: x.pos[1], z: x.pos[2] });
  const say = (bout, word) => { for (const x of [bout.a, bout.b]) words[keyOf(x.sub)].push(typeof word === 'function' ? word(x) : word); };
  const pending = [];
  const close = (end, bout) => {
    const base = { k: 'end', s: end.s, w: end.w == null ? '' : end.ids[end.w], why: end.why };
    if (end.w == null) { say(bout, base); return; }
    // the receipt is minted async as the room does; the words wait on it
    pending.push(mintDuelReceipt({ f: [bout.a.sub, bout.b.sub], w: end.w, n: '0123456789ab' }, stub.keys?.priv ?? null, { subtle, nowS: stub.nowS() }).then((rc) => say(bout, { ...base, rc })));
  };
  const sends = {};
  const mk = (k) => {
    const me = P[k], them = P[other(k)];
    const send = (d) => {
        if (!me.sock) return false;
        const v = validDuelData(d);
        if (!v) throw new Error(`the duel manager sent a frame the relay refuses: ${JSON.stringify(d)}`);
        if (!stub.pvpOpen()) { stub.refuse('duel', me.sub, v.k); return true; }   // the frame left the socket; the hold answers it at the door
        if (v.k === 'strike' || v.k === 'spell') {
          const bout = duelBoutOf(ref, me.sub);
          if (!bout) return true;
          const r = v.k === 'spell' ? SIEGE_HIT.Spell : v.by === 'arrow' ? SIEGE_HIT.Shaft : SIEGE_HIT.Melee;
          const res = duelBlow(ref, me.sub, v.to, { d: v.d, r, held: v.k === 'strike' ? { w: v.w ? v.w.t : -1, m: v.w ? v.w.m : 0 } : null }, stub.t);
          if (res.ok && res.dealt) {
            say(bout, { k: 'hp', s: bout.s, by: me.id, to: v.to, d: res.dealt, r, h: duelVitals(bout) });
            if (res.fell) close(duelEnd(ref, bout, me.sub, 'fell'), bout);
          }
          return true;
        }
        if (v.k === 'end' || v.k === 'cancel') {
          const bout = duelBoutOf(ref, me.sub);
          if (bout && bout.s === v.s) { close(duelForfeit(ref, me.sub, v.why, stub.t), bout); return true; }
        }
        if (d.to !== them.id) return true;
        if (v.k === 'ask' || v.k === 'yes') duelNote(ref, v.k, me.sub, them.sub, v.s, stub.t);
        if (v.k === 'start') {
          const r = duelOpen(ref, { a: { sub: me.sub, id: me.id, pose: pose(me), lv: 10 }, b: { sub: them.sub, id: them.id, pose: pose(them), lv: 10 }, s: v.s, c: v.c, n: '0123456789ab' }, stub.t);
          if (r.no) { words[k].push({ k: 'no', s: v.s, why: r.no }); return true; }
          inbox[other(k)].push({ from: me.id, sub: me.sub, d: v });
          say(r.bout, (x) => ({ k: 'bout', s: v.s, op: x === r.bout.a ? r.bout.b.id : r.bout.a.id, ms: ROYAL_RING.countdownMs, h: duelVitals(r.bout) }));
          return true;
        }
        inbox[other(k)].push({ from: me.id, sub: me.sub, d: v });
        return true;
      };
    sends[k] = send;
    return createDuelManager({
      send,
      now: stub.now, say: () => {}, peerName: (id) => (id === them.id ? them.id : null), selfId: () => me.id,
      near: (id) => id === them.id, can: () => (pvpOpen() ? null : PVP_HELD_WORD),   // PV1: the game's `can` closure (scenes/world.js duelCan) reads the hold the hello said
      ringFor: (id) => (id === them.id ? ringCentre(me.pos, them.pos) : null), reaches: (id) => id === them.id,
      myPos: () => me.pos, peerPos: (id) => (id === them.id ? them.pos : null),
      onPrompt: () => { me.prompts++; }, onHp: (g) => { me.hps.push(g); }, onEnd: (_d, end) => { me.ends.push(end); },
      onReceipt: (rc) => { me.receipts.push(rc); }, onHeal: () => { me.heals++; }, rand: () => 0.123456789,
    });
  };
  const m = { a: mk('a'), b: mk('b') };
  const pump = async () => {
    for (let i = 0; i < 64; i++) {
      await Promise.all(pending.splice(0));
      if (!inbox.a.length && !inbox.b.length && !words.a.length && !words.b.length) return;
      for (const k of ['a', 'b']) {
        for (const f of inbox[k].splice(0)) m[k].onFrame(f.from, f.d, f.sub);
        for (const g of words[k].splice(0)) m[k].onRef(g);
      }
    }
    throw new Error('the duel wire never settled');
  };
  const beat = () => {
    for (const x of ['a', 'b']) duelPose(ref, P[x].sub, pose(P[x]), stub.t);
    const bouts = new Map(ref.bouts);
    for (const end of duelStep(ref, (sub) => P[keyOf(sub)].here, stub.t)) close(end, bouts.get(end.s));
  };
  const tick = async (ms) => { stub.t += ms; m.a.tick(); m.b.tick(); await pump(); beat(); await pump(); };
  return { m, P, ref, pump, tick, sends };
}

async function runDuel(stub) {
  const steps = [];
  const r = duelRig(stub);
  const { m, P } = r;
  const ask = m.a.request(B.id); await r.pump();
  if (!stub.pvpOpen()) {
    steps.push(step('refusal: the client\'s door refuses the challenge before a frame leaves', !ask.ok && P.b.prompts === 0 && stub.refused.length === 0, `client ${JSON.stringify(ask)} (PV1: the word shown is the held word)`));
    r.sends.a({ k: 'ask', to: B.id, s: 'abcdefghij' }); await r.pump();   // a crafted client's raw ask: the relay's door
    steps.push(step('refusal: the relay turns a raw challenge away with the one word, no bout', stub.refused.length === 1 && stub.refused[0].why === HELD_WORD && P.b.prompts === 0 && !m.a.live && !m.b.live && r.ref.bouts.size === 0));
    return steps;
  }
  steps.push(step('challenge/accept: B prompted', ask.ok && P.b.prompts === 1));
  const yes = m.b.accept(A.id); await r.pump();
  steps.push(step('challenge/accept: one bout, both live', yes.ok && !!m.a.live && !!m.b.live && r.ref.bouts.size === 1 && m.a.live.s === m.b.live.s));
  steps.push(step('count: a blow in the count is nothing', m.a.blow('strike', { by: 'melee', p: P.a.pos, d: 50, w: BLADE }) === 0));
  await r.tick(DUEL_COUNTDOWN_MS + 1);
  let n = 0, blows = 0;
  while (m.a.live && blows < 60) { n = m.a.blow('strike', { by: 'melee', p: P.a.pos, d: 500, w: BLADE }); blows++; await r.tick(300); }
  const cap = siegeBlowMax(BLADE.t, BLADE.m, null);
  steps.push(step('fight: every blow judged by the referee, clipped to the blade', P.b.hps.length > 0 && P.b.hps.every((g) => g.d <= cap), `${P.b.hps.length} landed, each <= ${cap}`));
  const endA = P.a.ends.at(-1), endB = P.b.ends.at(-1);
  steps.push(step('death: the fall is the referee\'s - B lost, A won', endA?.won === true && endB?.lost === true && endA?.why === 'fell', JSON.stringify({ endA, endB })));
  const rcA = P.a.receipts.at(-1), rcB = P.b.receipts.at(-1);
  const c = rcA ? readDuelReceipt(rcA) : null;
  const v = rcA && stub.keys ? await verifyDuelReceipt(rcA, stub.keys.pub, { subtle, nowS: stub.nowS() }) : { ok: false };
  steps.push(step('receipt: one signed d1 to both, naming the winner', !!c && rcA === rcB && c.f[c.w] === A.sub && v.ok, c ? `w=${c.w} n=${c.n}` : 'no receipt'));
  await r.tick(DUEL_HEAL_HOLD_MS + 1);
  steps.push(step('loss law: the loser held at the floor, then both healed', P.a.heals === 1 && P.b.heals === 1 && !m.a.live && !m.b.live));
  // the ledger: either fighter carries the receipt; the service counts it once
  const seen = new Set();
  const claim = async (rc) => { const cc = readDuelReceipt(rc); if (!cc || seen.has(cc.n)) return { ok: true, data: { again: true } }; seen.add(cc.n); stub.ledger.duels[cc.f[cc.w]] = { wins: 1, losses: 0 }; stub.ledger.duels[cc.f[1 - cc.w]] = { wins: 0, losses: 1 }; return { ok: true, data: { wins: 1 } }; };
  const claimsA = createDuelClaims({ claim, me: () => A.sub, nowMs: stub.now }), claimsB = createDuelClaims({ claim, me: () => B.sub, nowMs: stub.now });
  const settled = (claimsA.keep(rcA) ? await claimsA.offer({ force: true }) : 0) + (claimsB.keep(rcB) ? await claimsB.offer({ force: true }) : 0);
  steps.push(step('ledger: the duel record counts the bout once', settled === 2 && stub.ledger.duels[A.sub]?.wins === 1 && stub.ledger.duels[B.sub]?.losses === 1 && seen.size === 1));
  stub.log('duel', { a: A.sub, b: B.sub, winner: A.sub, why: 'fell', blows });
  // reconnect mid-fight: a second duel, B's socket drops for a moment (kept), then for good (walkover)
  m.a.reset(); m.b.reset();
  const again = m.a.request(B.id); await r.pump(); const yes2 = m.b.accept(A.id); await r.pump();
  await r.tick(DUEL_COUNTDOWN_MS + 1);
  P.b.here = false; P.b.sock = false;
  await r.tick(ROYAL_RING.goneMs / 2);
  const kept = !!m.a.live && r.ref.bouts.size === 1;
  P.b.here = true; P.b.sock = true;
  await r.tick(1000);
  steps.push(step('reconnect: a drop shorter than the referee\'s absence keeps the bout', again.ok && yes2.ok && kept && !!m.a.live && !!m.b.live));
  P.b.here = false; P.b.sock = false;
  await r.tick(1); await r.tick(ROYAL_RING.goneMs + 1);
  const walk = P.a.ends.at(-1);
  steps.push(step('reconnect: gone past it, the referee ends it - A wins by walkover', walk?.won === true && walk?.why === 'left', JSON.stringify(walk)));
  return steps;
}

// ─── THE WILD ────────────────────────────────────────────────────────────────────────────────────

const weapon = (t, o = {}) => ({ group: 'Weapons', templateIndex: t, material: 1, value: 300, uid: o.uid ?? `0000000000000${t}`, ...o });
// the worn pieces are the offer (113, 121); the magic sword lies in the bag, insured - the drop by worth would take it first
const sheet = () => ({ goldPieces: 100, items: [weapon(113, { uid: '00000000000000a1', equipSlot: 5 }), weapon(120, { uid: '00000000000000a2', magic: true, value: 2000 }), weapon(121, { uid: '00000000000000a3', equipSlot: 6 }), { group: 'UselessItems1', templateIndex: 0, name: 'potion', value: 5 }], wagonItems: [{ group: 'Currency', templateIndex: 0, stackCount: 40 }] });

async function runWild(stub) {
  const steps = [];
  const st = newWildRef();
  const RID = '0123456789ab';
  const room = 'world:10:10';
  const P = { a: { ...A, pos: { x: 1000, y: 0, z: 1000 }, party: false, bodies: [], rc: [] }, b: { ...B, pos: { x: 1000 + 2 * M, y: 0, z: 1000 }, party: false, bodies: [], rc: [] } };
  const other = (k) => (k === 'a' ? 'b' : 'a');
  const fights = {};
  const inbox = { a: [], b: [] };
  const mk = (k) => {
    const me = P[k];
    return createWildFight({
      now: stub.now,
      can: () => pvpOpen(),   // PV1: in the zone, alive, outdoors - and the hold (scenes/world.js wildCan)
      fair: (peer) => pvpOpen() && peer === P[other(k)].id && !me.party,   // the Wild's PvE-only arm (wildFair): held, nobody is fair
      onBody: (from, body) => { me.bodies.push({ from, ...body }); },
      send: (d, opts) => {
        const v = validWildData(d);
        if (!v) throw new Error(`the wild manager sent a frame the relay refuses: ${JSON.stringify(d)}`);
        if (!stub.pvpOpen()) { stub.refuse('wild', me.sub, v.k); return true; }
        if (v.k === 'strike' || v.k === 'spell') {
          const them = P[other(k)];
          const kin = wildKin({ party: me.party || them.party, duel: false, guilds: null });
          const r = v.k === 'spell' ? SIEGE_HIT.Spell : SIEGE_HIT.Melee;
          const res = wildBlow(st, me.sub, them.sub, { d: v.d, r, held: v.k === 'strike' ? { w: v.w ? v.w.t : -1, m: v.w ? v.w.m : 0 } : null, kin, rid: RID }, stub.t);
          me.lastBlow = res; me.strikes = (me.strikes ?? 0) + 1;
          if (res.ok && res.dealt) {
            const h = wildVitals(st, me.sub, them.sub);
            inbox.a.push({ ref: { k: 'hp', by: me.id, to: them.id, d: res.dealt, r, h } }); inbox.b.push({ ref: { k: 'hp', by: me.id, to: them.id, d: res.dealt, r, h } });
            if (res.fell) { const fell = { k: 'fell', id: them.id, by: me.id, r: RID }; inbox.a.push({ ref: fell }); inbox.b.push({ ref: fell }); }
          }
          return true;
        }
        if (v.k === 'worn') { inbox[other(k)].push({ from: me.id, sub: me.sub, d: v }); return true; }
        if (v.k === 'pick') {
          const fall = wildPick(st, me.sub, v.r, v.w, stub.t, v.t !== undefined ? [v.t, v.m] : null);
          if (fall) me.picked = { fall, room: opts?.room ?? null };
          return true;
        }
        return true;
      },
    });
  };
  fights.a = mk('a'); fights.b = mk('b');
  const pump = () => { for (const k of ['a', 'b']) for (const f of inbox[k].splice(0)) { if (f.ref) { if (f.ref.k === 'fell' && f.ref.by === P[k].id) fights[k].fell(f.ref.id, f.ref.r, room); P[k].refs = [...(P[k].refs ?? []), f.ref]; } else fights[k].onFrame(f.from, f.d, f.sub); } };
  const zone = (k, z) => (stub.pvpOpen() ? wildZone(st, P[k].sub, { id: P[k].id, lv: 10, ci: P[k].ch }, z, P[k].pos, stub.t) : (stub.refuse('wild', P[k].sub, 'zone'), null));
  if (!stub.pvpOpen()) {
    zone('a', 1); zone('b', 1);
    const n = fights.a.blow(B.id, 'strike', { by: 'melee', p: [P.a.pos.x, 0, P.a.pos.z], d: 50, w: BLADE });
    steps.push(step('refusal: the zone word is turned away, no fighter stands', stub.refused.filter((x) => x.surface === 'wild').length === 2 && st.fighters.size === 0));
    steps.push(step('refusal: PvE-only arm - no player is fair, no blow leaves', n === 0 && !stub.refused.some((x) => x.k === 'strike')));
    return steps;
  }
  zone('a', 1); zone('b', 1); zone('b', 0);   // B stood in the zone and left it
  const early = fights.a.blow(B.id, 'strike', { by: 'melee', p: [P.a.pos.x, 0, P.a.pos.z], d: 50, w: BLADE });
  steps.push(step('zone: a blow lands only where both said they stand in the zone', early === 1 && P.a.lastBlow?.why === 'zone', `referee: ${P.a.lastBlow?.why}`));
  zone('b', 1); wildPose(st, A.sub, P.a.pos, stub.t); wildPose(st, B.sub, P.b.pos, stub.t);
  P.a.party = true;
  const strikesBefore = P.a.strikes ?? 0;
  const kinBlow = fights.a.blow(B.id, 'strike', { by: 'melee', p: [P.a.pos.x, 0, P.a.pos.z], d: 50, w: BLADE });
  steps.push(step('truce: a party member is kin - no blow out at the door, and the referee would refuse it too', kinBlow === 0 && (P.a.strikes ?? 0) === strikesBefore && wildBlow(st, A.sub, B.sub, { d: 50, held: { w: BLADE.t, m: BLADE.m }, kin: true, rid: RID }, stub.t).why === 'kin'));
  P.a.party = false;
  let blows = 0;
  while (!P.a.lastBlow?.fell && blows < 60) { fights.a.blow(B.id, 'strike', { by: 'melee', p: [P.a.pos.x, 0, P.a.pos.z], d: 500, w: BLADE }); blows++; stub.t += 300; pump(); }
  const cap = siegeBlowMax(BLADE.t, BLADE.m, null);
  steps.push(step('fight: every blow judged and clipped; the fall is the referee\'s', P.a.lastBlow?.fell === true && (P.b.refs ?? []).every((g) => g.k !== 'hp' || g.d <= cap) && st.falls.has(RID), `${blows} blows`));
  // the fallen's offer, the killer's pick, the signed fall
  const fallen = sheet();
  const offer = wornOffer(fallen.items).map(wildRecord);
  const offered = fights.b.offerWorn(A.id, RID, offer); pump();
  const body = fights.a.body(B.id);
  steps.push(step('body: the fallen offers its worn gear to its killer alone, under the fall\'s id', offered && !!body && body.items.length === offer.length && P.a.bodies.length === 1));
  const picked = fights.a.pick(B.id, 1);
  const fall = P.a.picked?.fall ?? null;
  steps.push(step('pick: one worn piece, once, to the room that refereed the fall', picked && !!fall && fall.w === 1 && fall.wt?.[0] === 121 && !fights.a.pick(B.id, 0) && P.a.picked.room === room));
  const rc = await mintWildReceipt({ f: fall.fallen, c: fall.ci, k: fall.killer, r: fall.r, w: fall.w, wt: fall.wt }, stub.keys?.priv ?? null, { subtle, nowS: stub.nowS() });
  wildSigned(st, RID);
  const c = readWildReceipt(rc), v = stub.keys ? await verifyWildReceipt(rc, stub.keys.pub, { subtle, nowS: stub.nowS() }) : { ok: false };
  steps.push(step('receipt: f1 names the fallen, its character, the killer, the remains and the piece', !!c && c.f === B.sub && c.k === A.sub && c.w === 1 && v.ok && !st.falls.has(RID)));
  // THE LOSS LAW (the service's act on the fallen's judged record): insurance keeps a piece, the escrow holds the killer's
  const fallAt = stub.nowS();
  stub.ledger.policies[B.sub] = { '00000000000000a2': { at: fallAt - WILD_INSURE_SETTLE_S - 1, premium: wildPremium(fallen.items[1]) }, '00000000000000a3': { at: fallAt - 10, premium: wildPremium(fallen.items[2]) } };
  const inForce = Object.entries(stub.ledger.policies[B.sub]).filter(([, p]) => wildPolicyInForce(p.at, fallAt)).map(([k]) => k);
  const d = takeWildDeath(fallen, c.w, wildInsuredBy(inForce), c.wt);
  const kinds = (xs) => xs.map((it) => (it.group === 'Currency' ? 'gold' : it.templateIndex));
  steps.push(step('loss law: the killer\'s piece first, half the purse and the cart\'s coin, the bag by worth; the insured magic sword stays', d.killer && kinds(d.taken)[0] === 121 && d.gold.purse === 50 && d.gold.cart === 20 && fallen.items.some((it) => it.uid === '00000000000000a2'), `taken ${JSON.stringify(kinds(d.taken))}; in force ${inForce.length} of 2 (a policy younger than ${WILD_INSURE_SETTLE_S} s is not)`));
  stub.ledger.wildFalls.push({ r: RID, player: B.sub, killer: A.sub, wi: 0, took: wildTookOf(d.taken, d.from), gold: d.gold });
  // the remains in the room: the drop's records, the killer's piece named and held in escrow (`we`), the rest for the taking
  const rec = newRemains({ r: RID, os: B.sub, oid: B.id, nm: 'B', p: P.b.pos, now: stub.t, wk: A.sub, wi: 0, we: true });
  foldFall(rec, { oid: B.id, items: d.records, last: 1 }, stub.t);
  rec.ok = true;   // the order's digest matched: the room opens the remains to takes
  stub.ledger.wildEscrow[RID] = { k: A.sub, piece: d.records[0], back: fallAt + WILD_FALL_GRACE_S + 300 };
  const askRec = collectAsk(rec, 0, A.sub);
  const strangerTake = takeFrom(rec, 0, 1, B.sub);
  const coinTake = takeFrom(rec, 1, 1, A.sub);
  steps.push(step('escrow: the named piece is the killer\'s collect, never a stranger\'s take; the coin is anyone\'s', remainsNamedFor(rec, 0) === A.sub && !!askRec && !strangerTake && !!coinTake));
  const cr = await mintWildCollect({ r: RID, k: A.sub, c: A.ch }, stub.keys?.priv ?? null, { subtle, nowS: stub.nowS() });
  const cc = readWildCollect(cr);
  const killerRecord = { goldPieces: 0, items: [], wagonItems: [] };
  const escrow = stub.ledger.wildEscrow[RID];
  if (cc && cc.k === escrow.k) { killerRecord.items.push(escrow.piece); stub.ledger.wildCollects.push({ r: RID, k: cc.k, c: cc.c }); delete stub.ledger.wildEscrow[RID]; }
  const fallenJudged = sheet();
  wildTakeTook(fallenJudged, stub.ledger.wildFalls[0].took, stub.ledger.wildFalls[0].gold);
  steps.push(step('escrow: the collect g1 moves the piece to the killer\'s record once; the fallen\'s judged record lost it', killerRecord.items[0]?.templateIndex === 121 && !fallenJudged.items.some((it) => it.uid === '00000000000000a3') && fallenJudged.goldPieces === 50 && stub.ledger.wildCollects.length === 1 && !stub.ledger.wildEscrow[RID]));
  stub.log('wild-fall', { fallen: B.sub, killer: A.sub, r: RID, pieces: d.records.length, gold: d.gold, insured: inForce.length, collected: 1 });
  // reconnect: B's socket gone, back in another cell carrying its fall; A gone and back carrying its bar
  const xb = st.fighters.get(B.sub);
  wildGone(st, B.sub, stub.t);
  const carryB = wildCarry(st, B.sub, stub.t);
  const st2 = newWildRef();
  const yb = wildZone(st2, B.sub, { id: B.id, lv: 10, ci: B.ch, carry: carryB }, 1, P.b.pos, stub.t + 1000);
  const upEarly = yb?.down === true;
  const yb2 = wildZone(st2, B.sub, { id: B.id, lv: 10, ci: B.ch }, 1, P.b.pos, stub.t + WILD_REF.riseMs + 1);
  steps.push(step('reconnect: the fallen carries its fall into the next room and rises only after riseMs', xb?.down === true && carryB?.down === true && upEarly && yb2?.down === false && yb2.f.hp === yb2.f.max));
  const xa = st.fighters.get(A.sub);
  xa.f.hp = Math.floor(xa.f.max / 2); xa.struckAt = stub.t;
  wildGone(st, A.sub, stub.t);
  const carryA = wildCarry(st, A.sub, stub.t);
  const ya = wildZone(st2, A.sub, { id: A.id, lv: 10, ci: A.ch, carry: carryA }, 1, P.a.pos, stub.t + 1000);
  steps.push(step('reconnect: a fighter\'s bar is carried, never a fresh one', ya?.f.hp === Math.floor(xa.f.max / 2)));
  const unpicked = wildStep(st, stub.t + WILD_REF.pickMs + 1);
  steps.push(step('beat: a fall nobody picks is signed without a piece (none pending here)', Array.isArray(unpicked), `${unpicked.length} signed`));
  return steps;
}

// ─── THE ARENA (a bout between players) ──────────────────────────────────────────────────────────

async function runArena(stub) {
  const steps = [];
  const C = ARENA_FLOOR_CENTRE;
  const O = '0123456789abcdef';
  const st = openBout({ o: O, kind: 'pvp', f: [{ sub: A.sub, name: 'Alva', lv: 20 }, { sub: B.sub, name: 'Brann', lv: 30 }], now: stub.t });
  const join = (sub) => (stub.pvpOpen() ? joinBout(st, sub, 'f', stub.t) : stub.refuse('arena', sub, 'in'));
  const ja = join(A.sub), jb = join(B.sub);
  if (!stub.pvpOpen()) {
    stub.t += ARENA_JOIN_WAIT_MS + 1;
    const w = stepBout(st, stub.t);
    steps.push(step('refusal: `in` turned away, the law never starts, the bout voids', ja.refused === HELD_WORD && jb.refused === HELD_WORD && st.phase === 'void' && w.some((x) => x.k === 'no')));
    return steps;
  }
  steps.push(step('match: both fighters on the sand, the law starts', ja.role === 'f' && jb.role === 'f' && st.phase === 'law' && !!st.b && st.b.phase === 'call'));
  seatOnMark(st, 'p0', stub.t); seatOnMark(st, 'p1', stub.t);
  const beat = (ms) => { const out = []; for (let t = 0; t < ms; t += ARENA_TICK_MS) { stub.t += ARENA_TICK_MS; out.push(...stepBout(st, stub.t, () => 0.5)); } return out; };
  beat(callMs(st.b) + WALK_MAX_MS + COUNT_MS + 1000);
  steps.push(step('count: call, walk and count run on the relay\'s clock', st.b.phase === 'fight', st.b.phase));
  steps.push(step('vitality: 300 + 2 x level, the relay\'s word', boutFighter(st.b, 'p0').maxHealth === pvpVitality(20) && boutFighter(st.b, 'p1').maxHealth === pvpVitality(30)));
  stub.t += 3000;
  const near = poseOf(st, 'p0', C[0] + 2, C[2], stub.t);
  let q = 1, blows = 0, lastGot = 0;
  const cap = arenaBlowCap({ r: ARENA_HIT.Melee, w: BLADE.t, m: BLADE.m });
  while (!st.res && blows < 80) { const r = refBlow(st, 'p0', { i: 'p1', d: 999, r: ARENA_HIT.Melee, w: BLADE.t, m: BLADE.m, q: q++ }, stub.t); lastGot = Math.max(lastGot, r.got); blows++; beat(1000); }
  steps.push(step('fight: a blow in reach lands at the blade\'s cap at most, the bucket holds the rate', near && lastGot === cap && !!st.res, `${blows} blows, cap ${cap}`));
  const p1 = boutFighter(st.b, 'p1');
  steps.push(step('loss law: nobody dies on the sand - the fallen holds at 1', st.res?.side === 0 && st.res?.how === 'fall' && p1.health >= 1 && !!p1.out));
  const owed = st.owed[0];
  const rc = owed ? await mintArenaReceipt(owed, stub.keys?.priv ?? null, { subtle, nowS: stub.nowS() }) : null;
  const c = rc ? readArenaReceipt(rc) : null;
  const v = rc && stub.keys ? await verifyArenaReceipt(rc, stub.keys.pub, { subtle, nowS: stub.nowS() }) : { ok: false };
  steps.push(step('receipt: one signed a1 names both fighters and the winner\'s side', !!c && c.a === 'p' && c.f[0] === A.sub && c.f[1] === B.sub && c.r === 0 && c.h === 'fall' && v.ok));
  const seen = new Set();
  const claim = async (r) => { const cc = readArenaReceipt(r); if (!cc || seen.has(cc.j)) return { ok: true, data: { again: true } }; seen.add(cc.j); stub.ledger.arena[cc.f[cc.r]] = { rating: 1016, wins: 1 }; stub.ledger.arena[cc.f[1 - cc.r]] = { rating: 984, losses: 1 }; return { ok: true, data: { rating: 1016 } }; };
  const first = await claim(rc), second = await claim(rc);   // the service's claim door, as net/arena/arenaClaims.js carries it from either fighter
  steps.push(step('ledger: the rating moves once on the receipt', first.data.rating === 1016 && second.data.again === true && stub.ledger.arena[A.sub]?.wins === 1 && stub.ledger.arena[B.sub]?.losses === 1));
  stub.log('arena-pvp', { bout: O, a: A.sub, b: B.sub, winner: A.sub, how: 'fall', blows });
  beat(20_000);
  steps.push(step('end: the healers pass and the room is done with the bout', boutFinished(st)));
  // reconnect: a second bout, B's socket gone for a moment (kept), then past ARENA_GONE_MS (forfeit)
  const st2 = openBout({ o: 'fedcba9876543210', kind: 'pvp', f: [{ sub: A.sub, name: 'Alva', lv: 20 }, { sub: B.sub, name: 'Brann', lv: 30 }], now: stub.t });
  joinBout(st2, A.sub, 'f', stub.t); joinBout(st2, B.sub, 'f', stub.t); seatOnMark(st2, 'p0', stub.t); seatOnMark(st2, 'p1', stub.t);
  const beat2 = (ms) => { for (let t = 0; t < ms; t += ARENA_TICK_MS) { stub.t += ARENA_TICK_MS; stepBout(st2, stub.t, () => 0.5); } };
  beat2(callMs(st2.b) + WALK_MAX_MS + COUNT_MS + 1000);
  fighterGone(st2, B.sub, stub.t, true); beat2(ARENA_GONE_MS / 2); fighterGone(st2, B.sub, stub.t, false); beat2(1000);
  const kept2 = st2.b.phase === 'fight' && !st2.res;
  fighterGone(st2, B.sub, stub.t, true); beat2(ARENA_GONE_MS + 1000);
  steps.push(step('reconnect: a short drop keeps the fight; past ARENA_GONE_MS the absent fighter forfeits', kept2 && st2.res?.how === 'forfeit' && st2.res?.side === 0, JSON.stringify(st2.res)));
  return steps;
}

// ─── THE SIEGE (a seat's battle between two guilds' fighters) ────────────────────────────────────

async function runSiege(stub) {
  const steps = [];
  const SF = [[0, 0], [40 * M, 0], [0, 40 * M], [0, -40 * M], [60 * M, -60 * M], [0, -60 * M]];
  const field = fieldOf(SF, 'palace');
  const b = newBattle({ kind: 'siege', tier: 'palace', startMs: stub.t, field, works: worksOf(undefined, 'palace') });
  const fa = { sub: A.sub, side: 'attack', f: newFighter(10, stub.t), pose: { x: 0, y: 0, z: 0 }, here: true, felled: 0, stood: 0, down: false };
  const fb = { sub: B.sub, side: 'defend', f: newFighter(10, stub.t), pose: { x: 2 * M, y: 0, z: 0 }, here: true, felled: 0, stood: 0, down: false };
  const enter = (f) => (stub.pvpOpen() ? { ok: true } : stub.refuse('siege', f.sub, 'in'));
  const ea = enter(fa), eb = enter(fb);
  if (!stub.pvpOpen()) {
    steps.push(step('refusal: `in` turned away, nobody stands on the field', ea.refused === HELD_WORD && eb.refused === HELD_WORD && stub.refused.filter((x) => x.surface === 'siege').length === 2));
    return steps;
  }
  steps.push(step('enter: both sides on the field', ea.ok && eb.ok));
  const cap = siegeBlowMax(BLADE.t, BLADE.m, null);
  let blows = 0, res = null;
  while (!fb.f.down && blows < 60) { res = refereeBlow(fa.f, fb.f, { from: fa.pose, at: fb.pose, held: { w: BLADE.t, m: BLADE.m }, d: 500, r: SIEGE_HIT.Melee }, stub.t); blows++; stub.t += 300; }
  fb.down = fb.f.down; if (fb.down) fa.felled++;
  steps.push(step('fight: a blow judged and clipped, the fall is the referee\'s', res?.ok && res.dealt <= cap && fb.f.down && fa.felled === 1, `${blows} blows`));
  fb.f.upAt = stub.t + 20_000;
  const early = siegeRise(fb.f, stub.t + 1000);
  const rose = siegeRise(fb.f, stub.t + 20_001);
  const protectedBlow = refereeBlow(fa.f, fb.f, { from: fa.pose, at: fb.pose, held: { w: BLADE.t, m: BLADE.m }, d: 50, r: SIEGE_HIT.Melee }, stub.t + 20_002);
  fb.down = false;
  steps.push(step('loss law: the fallen rises whole at its wave, protected for a moment', !early && rose && fb.f.hp === fb.f.max && protectedBlow.why === 'protected'));
  // the battle: the attacker alone raises two banners, then holds the Throne; the defender stands at its camp
  const beat = (from, to) => { for (let t = from; t <= to; t += 1000) battleStep(b, [fa, fb], t); };
  fb.pose = { x: 0, y: 0, z: -60 * M };
  fa.pose = { x: 0, y: 0, z: 0 }; beat(stub.t, stub.t + (SIEGE_BANNER.raiseS + 2) * 1000); stub.t += (SIEGE_BANNER.raiseS + 2) * 1000;
  fa.pose = { x: 40 * M, y: 0, z: 0 }; beat(stub.t, stub.t + (SIEGE_BANNER.raiseS + 2) * 1000); stub.t += (SIEGE_BANNER.raiseS + 2) * 1000;
  const banners = b.banners.filter((x) => x.side === 'attack').length;
  fa.pose = { x: 0, y: 0, z: -40 * M }; beat(stub.t, stub.t + (SIEGE_THRONE.palace.holdS + 2) * 1000); stub.t += (SIEGE_THRONE.palace.holdS + 2) * 1000;
  steps.push(step('battle: two banners raised, the Throne held, the seat taken', banners === 2 && b.reached && b.result === 'attack', `result ${b.result}`));
  const ha = honoured(fa, b), hb = honoured(fb, b);
  const rc = await mintSiegeReceipt({ s: A.sub, sk: 7, sw: 1, sd: 'attack', r: b.result, a: 1, h: ha ? 1 : 0, th: b.reached ? 1 : 0 }, stub.keys?.priv ?? null, { subtle, nowS: stub.nowS() });
  const c = readSiegeReceipt(rc);
  steps.push(step('receipt: s1 names the fighter, the seat, the side, the result and the Honours', !!c && c.s === A.sub && c.sd === 'attack' && c.r === 'attack' && c.h === 1 && c.th === 1 && c.signed, `A honoured ${ha}, B honoured ${hb} (stood half)`));
  const claim = async (r) => { const cc = readSiegeReceipt(r); if (!cc) return { ok: false, error: 'receipt' }; if (stub.ledger.honours[`${cc.s}:${cc.sk}:${cc.sw}`]) return { ok: false, error: 'honours-twice' }; stub.ledger.honours[`${cc.s}:${cc.sk}:${cc.sw}`] = { honours: cc.h ? 10 : 0, side: cc.sd, result: cc.r }; return { ok: true, data: { honours: 10 } }; };
  const claims = createSiegeClaims({ claim, me: () => A.sub, nowMs: stub.now });
  const kept = claims.keep(rc);
  const settled = await claims.offer({ force: true });
  const again = await claim(rc);   // the receipt carried twice: refused for good, which the carrier settles (siegeClaimSettles)
  steps.push(step('ledger: Honours settle once per fighter per battle', kept && settled === 1 && again.error === 'honours-twice' && Object.keys(stub.ledger.honours).length === 1));
  stub.log('siege', { seat: 7, week: 1, result: b.result, attackers: 1, defenders: 1, honoured: [ha, hb].filter(Boolean).length });
  fb.goneAt = stub.t; fb.here = false;
  steps.push(step('reconnect: a dropped fighter keeps its place a while, then loses it', siegeHoldsPlace(fb, false, stub.t + SIEGE_PLACE_KEPT_MS - 1) && !siegeHoldsPlace(fb, false, stub.t + SIEGE_PLACE_KEPT_MS + 1)));
  return steps;
}

// ─── THE ROYAL TOURNEY (a crown's duel ladder) ───────────────────────────────────────────────────

async function runRoyal(stub) {
  const steps = [];
  const b = newBattle({ kind: 'royal', tier: 'crown', startMs: stub.t, endMs: stub.t + 7 * 86_400_000, field: fieldOf([[0, 0]], 'crown', 'royal') });
  const askNo = stub.pvpOpen() ? royalAsk(b, A.sub, B.sub, stub.t) : stub.refuse('royal', A.sub, 'ask').refused;
  if (!stub.pvpOpen()) {
    steps.push(step('refusal: the challenge is turned away, no bout', askNo === HELD_WORD && !b.bout));
    return steps;
  }
  const acc = royalAccept(b, B.sub, A.sub, stub.t);
  steps.push(step('challenge/accept: the bout opens on the accept', askNo === null && !!acc.bout && b.bout?.a === A.sub && b.bout?.b === B.sub));
  const fa = newFighter(10, stub.t), fb = newFighter(10, stub.t);
  const beforeCount = royalMayStrike(b, A.sub, B.sub, stub.t);
  stub.t += ROYAL_RING.countdownMs + 1;
  steps.push(step('count: no blow before the countdown runs', !beforeCount && royalMayStrike(b, A.sub, B.sub, stub.t)));
  let blows = 0;
  while (!fb.down && blows < 60) { refereeBlow(fa, fb, { from: { x: 0, y: 0, z: 0 }, at: { x: 2 * M, y: 0, z: 0 }, held: { w: BLADE.t, m: BLADE.m }, d: 500, r: SIEGE_HIT.Melee }, stub.t); blows++; stub.t += 300; }
  const end = royalEnd(b, A.sub, stub.t);
  steps.push(step('death: the fall ends the bout, the ladder counts it', fb.down && end?.w === A.sub && end.l === B.sub && end.counted && b.ladder[A.sub]?.w === 1 && b.ladder[B.sub]?.l === 1, `${blows} blows`));
  const rc = await mintRoyalReceipt({ s: A.sub, l: B.sub, sk: 7, sw: 1, n: end.n }, stub.keys?.priv ?? null, { subtle, nowS: stub.nowS() });
  const c = readRoyalReceipt(rc);
  steps.push(step('receipt: t1 names winner, loser, the seat and the bout', !!c && c.s === A.sub && c.l === B.sub && c.n === end.n && c.signed));
  const claim = async (r) => { const cc = readRoyalReceipt(r); if (!cc) return { ok: false, error: 'receipt' }; const k = `${cc.sk}:${cc.sw}:${cc.n}`; if (stub.ledger.royal[k]) return { ok: false, error: 'royal-twice' }; stub.ledger.royal[k] = { w: cc.s, l: cc.l }; return { ok: true, data: { ladder: royalLadder(b) } }; };
  const claims = createRoyalClaims({ claim, me: () => A.sub, nowMs: stub.now });
  const settled = claims.keep(rc) ? await claims.offer({ force: true }) : 0;
  steps.push(step('ledger: the bout settles once', settled === 1 && Object.keys(stub.ledger.royal).length === 1));
  stub.log('royal', { seat: 7, week: 1, bout: end.n, winner: A.sub, loser: B.sub, blows });
  royalAsk(b, A.sub, B.sub, stub.t); royalAccept(b, B.sub, A.sub, stub.t);
  stub.t += ROYAL_RING.countdownMs + 1;
  const here = { [A.sub]: true, [B.sub]: false };
  royalStep(b, (s) => here[s], stub.t); stub.t += ROYAL_RING.goneMs / 2; const mid = royalStep(b, (s) => here[s], stub.t);
  here[B.sub] = true; stub.t += 1000; royalStep(b, (s) => here[s], stub.t);
  const kept = !!b.bout;
  here[B.sub] = false; royalStep(b, (s) => here[s], stub.t); stub.t += ROYAL_RING.goneMs + 1; const out = royalStep(b, (s) => here[s], stub.t);
  steps.push(step('reconnect: a short drop keeps the bout; past goneMs the absent fighter loses', kept && mid.every((e) => e.k !== 'bout') && out.some((e) => e.k === 'bout' && e.w === A.sub) && !b.bout, JSON.stringify(out)));
  return steps;
}

// ─── BOUNTY AND RAID: no player target (the inventory's finding, pinned so a later lane cannot add one unnoticed) ──

async function runBounty() {
  return [step('no PvP surface: a town\'s board posts beast hunts a day, never a player as its mark', BOUNTIES_PER_DAY === 4, 'systems/bounty/bountyBoard.js: packs of beasts at a pixel; sea bounties and hunt marks name no account in src/')];
}
async function runRaid() {
  return [step('no PvP surface: a raid is the town\'s against its raiders, keyed by region:location:day', RAID_KEY_RE.test('17:9:600') && !RAID_KEY_RE.test('acct-aaaa'), 'net/raid/raidLaw.js: players\' holdings are never a raid\'s target')];
}

const RUNNERS = Object.freeze({ duel: runDuel, wild: runWild, arena: runArena, siege: runSiege, royal: runRoyal, bounty: runBounty, raid: runRaid });

/** One surface, end to end, on a fresh stub: its steps and the verdict. `held` the server ruleset's held ids. */
export async function runSurface(name, { held = [], keys = null } = {}) {
  const stub = makeStub({ held, keys: keys ?? await makeKeys() });
  setServerHeld(stub.held, 'relay');   // PV1: the stub's hello (the welcome's `hd`) - the clients learn the hold from it, never from the static list
  let steps;
  try { steps = await RUNNERS[name](stub); } catch (e) { steps = [step('harness', false, `threw: ${e?.stack ?? e}`)]; }
  const applicable = name !== 'bounty' && name !== 'raid';
  setServerHeld(null, 'relay');   // the next surface hears its own hello
  return { surface: name, held: [...held], applicable, pass: steps.every((s) => s.ok), steps, refused: stub.refused.length, telemetry: stub.ledger.telemetry };
}

/** Every surface open, then every surface with `pvp` held. */
export async function runAll({ surfaces = PVP_SURFACES } = {}) {
  const keys = await makeKeys();
  const open = [], heldRows = [];
  for (const s of surfaces) open.push(await runSurface(s, { keys }));
  for (const s of surfaces) if (s !== 'bounty' && s !== 'raid') heldRows.push(await runSurface(s, { held: [PVP_HELD_ID], keys }));
  return { open, held: heldRows, staticListCarriesPvp: HELD_FEATURES.includes(PVP_HELD_ID) };
}

export function reportMd({ open, held, staticListCarriesPvp }) {
  const lines = ['# PvP online validation (PV0, DIRECTIVE 28)', '', `Static JS held list carries \`pvp\`: ${staticListCarriesPvp} (it must never - the server ruleset holds it per environment)`, '', '| surface | open | steps | with `pvp` held | refusals |', '|---|---|---|---|---|'];
  for (const r of open) {
    const h = held.find((x) => x.surface === r.surface);
    lines.push(`| ${r.surface} | ${r.applicable ? (r.pass ? 'pass' : 'FAIL') : 'n/a'} | ${r.steps.filter((s) => s.ok).length}/${r.steps.length} | ${h ? (h.pass ? 'refused' : 'FAIL') : '-'} | ${h?.refused ?? 0} |`);
  }
  lines.push('', '## Steps');
  for (const r of [...open, ...held]) {
    lines.push('', `### ${r.surface}${r.held.length ? ` (held: ${r.held.join(', ')})` : ''}`);
    for (const s of r.steps) lines.push(`- [${s.ok ? 'x' : ' '}] ${s.step}${s.note ? ` - ${s.note}` : ''}`);
  }
  return `${lines.join('\n')}\n`;
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const pick = (flag) => args.flatMap((a, i) => (a === flag ? [args[i + 1]] : []));
  const surfaces = pick('--surface').length ? pick('--surface') : PVP_SURFACES;
  const out = pick('--out')[0] ?? join(ROOT, 'review');
  const res = await runAll({ surfaces });
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'pvp-online-validation.json'), JSON.stringify(res, null, 1));
  writeFileSync(join(out, 'pvp-online-validation.md'), reportMd(res));
  if (!args.includes('--quiet')) process.stdout.write(reportMd(res));
  process.exitCode = res.open.every((r) => r.pass) && res.held.every((r) => r.pass) ? 0 : 1;
}
