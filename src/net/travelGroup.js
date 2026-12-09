// @ts-check
// THE GROUP TRAVEL LAW, pure. Design:
// review/PROGRAM-2026-11-23/GROUP-TRAVEL-DESIGN.md. The seats under it are WAGONS1's (systems/wagon/wagonSeats.js), the
// party's round PARTY-TRAVEL's (systems/party/partyTravelLaw.js); this adds the owner's INVITE, the party GATE, the
// PLAN every traveller reads the same way, the PLACEMENTS at the far end and the clock applied once. No DOM, no clock
// of its own. The Rust twin is GT1's.
import { MAX_SEATS, validPeerId } from '../systems/wagon/wagonSeats.js';
import { tripBits, tripOptionsOf, BESIDE_OFFSETS } from '../systems/party/partyTravelLaw.js';
import { t } from '../systems/textManager.js';

export const TRAVEL_GROUP_TUNABLES = Object.freeze({
  'travelGroup.seats.max': MAX_SEATS,          // a wagon's bed - the wire's bound on a seat index
  'travelGroup.invite.ttlMs': 30_000,          // an invite unanswered lapses (RIDE_ASK_TTL_MS's twin)
  'travelGroup.ask.ttlMs': 4_000,              // the party's visited answers are waited for this long
  'travelGroup.plan.holdMs': 30_000,           // a plan stands on the leader's word past `go` (GO_HOLD_MS's twin)
  'travelGroup.travelling.maxMs': 45_000,      // a peer marked travelling is unmarked at the latest here
  'travelGroup.spread.m': 1.5,                 // a party's ring beside the leader (BESIDE_STEP)
  'travelGroup.walk.unitsPerS': 7 * 40,        // the walk-speed bound a peer's drawn place may move a second (wire units in a cell: 7 m/s times 40)
});

export const TG_KIND = Object.freeze({ wagon: 'wagon', party: 'party' });
export const TG_SEAT_ACTS = Object.freeze(['accept', 'decline', 'leave', 'off', 'ready']);
/** Why a gate refuses. */
export const TG_REFUSE = Object.freeze({ unvisited: 'unvisited', unanswered: 'unanswered', full: 'full', expired: 'expired', notLeader: 'notLeader', nobody: 'nobody' });

export const TRAVEL_GROUP_TEXT = Object.freeze({
  invite: () => t('travelGroup.invite', 'Invite to ride'),
  inviteName: (who) => t('travelGroup.inviteName', 'Invite {who} to ride', { who }),
  leave: () => t('travelGroup.leave', 'Leave wagon'),
  putOff: (who) => t('travelGroup.putOff', 'Put {who} off', { who }),
  invited: (who) => t('travelGroup.invited', '{who} invites you to ride in the back of their wagon.', { who }),
  inviting: (who) => t('travelGroup.inviting', 'You invite {who} to ride in the back of your wagon.', { who }),
  lapsed: (who) => t('travelGroup.lapsed', 'Your invite to {who} lapsed.', { who }),
  full: () => t('travelGroup.full', 'There is no seat free in the back.'),
  travelAsParty: () => t('travelGroup.travelAsParty', 'Travel as party'),
  refuseUnvisited: (names) => t('travelGroup.refuseUnvisited', 'The party cannot travel there: {names} have not been there.', { names }),
  refuseUnanswered: (names) => t('travelGroup.refuseUnanswered', 'The party cannot travel yet: {names} have not answered.', { names }),
  modeLine: (who, mode) => t('travelGroup.modeLine', '{who} chose the way: {mode}.', { who, mode }),
  cautious: () => t('travelGroup.mode.cautious', 'cautiously'),
  reckless: () => t('travelGroup.mode.reckless', 'recklessly'),
  inns: () => t('travelGroup.mode.inns', 'at inns'),
  camp: () => t('travelGroup.mode.camp', 'camping out'),
  ship: () => t('travelGroup.mode.ship', 'by ship'),
  land: () => t('travelGroup.mode.land', 'over land'),
  eliteCarried: () => t('travelGroup.eliteCarried', 'The leader knows the way: the party travels on their discovery.'),
});

/** The plan's three choices in words, the owner's/leader's to make (S1). */
export function modeText(opts) {
  const o = tripOptionsOf(tripBits(opts));
  return [o.speedCautious ? TRAVEL_GROUP_TEXT.cautious() : TRAVEL_GROUP_TEXT.reckless(), o.sleepModeInn ? TRAVEL_GROUP_TEXT.inns() : TRAVEL_GROUP_TEXT.camp(), o.travelShip ? TRAVEL_GROUP_TEXT.ship() : TRAVEL_GROUP_TEXT.land()].join(', ');
}

// ── THE SEATS: the owner's invites over WAGONS1's book (an accepted invite is an ask the owner already said yes to)
/** Pure state over `now` handed in: who the owner invited (and when), bounded by the free seats. */
export function createInviteBook({ seats = () => TRAVEL_GROUP_TUNABLES['travelGroup.seats.max'], ttl = TRAVEL_GROUP_TUNABLES['travelGroup.invite.ttlMs'] } = {}) {
  const open = new Map();   // rider -> at
  return {
    /** The owner invites `rider`: refused when a seat is not free for them (`taken` the seats held, `pending` invites
     *  counted against them), when they already sit, or when one stands for them. */
    invite(rider, now, taken = []) {
      if (!validPeerId(rider)) return { ok: false, why: TG_REFUSE.nobody };
      if (taken.includes(rider)) return { ok: false, why: TG_REFUSE.full };
      if (open.has(rider)) return { ok: true, at: open.get(rider), again: true };
      if (taken.length + open.size >= seats()) return { ok: false, why: TG_REFUSE.full };
      open.set(rider, now);
      return { ok: true, at: now };
    },
    /** A rider's accept naming the invite's `at`: the invite is spent; false when none stands or it lapsed. */
    accept(rider, at, now) {
      const stood = open.get(rider);
      if (stood == null || stood !== at) return { ok: false, why: TG_REFUSE.nobody };
      open.delete(rider);
      if (now - stood > ttl) return { ok: false, why: TG_REFUSE.expired };
      return { ok: true };
    },
    decline(rider) { open.delete(rider); },
    /** Invites older than the ttl, dropped and answered. */
    lapse(now) { const out = []; for (const [r, at] of [...open]) if (now - at > ttl) { open.delete(r); out.push(r); } return out; },
    /** The owner's word: `[[rider, at], ...]`. */
    word: () => [...open.entries()].sort((a, b) => a[1] - b[1]),
    standsFor: (rider) => open.has(rider),
    clear() { open.clear(); },
  };
}

/** A rider's side: the invite heard from `owner` at `at` still stands at `now`. */
export const inviteStands = (at, now, ttl = TRAVEL_GROUP_TUNABLES['travelGroup.invite.ttlMs']) => Number.isFinite(at) && now - at <= ttl;

// ── THE GATE (P1): visited by all, or an elite dungeon the leader discovered; W2: a wagon's riders need not have been
/**
 * `members` are the travellers OTHER than the leader: `{ id, name, visited }` with `visited` true, false or null (no
 * answer yet). `elite` is the destination's elite record or null: `{ discoveredBy: (id) => boolean }`. A wagon group is
 * never gated (the wagon is the substitute for having been there). The answer names who is missing, by name.
 */
export function groupTravelGate({ kind, leader, members = [], elite = null }) {
  if (kind === TG_KIND.wagon) return { ok: true };
  if (!validPeerId(leader)) return { ok: false, why: TG_REFUSE.notLeader, missing: [] };
  if (elite && elite.discoveredBy?.(leader)) return { ok: true, elite: true };
  const unvisited = members.filter((m) => m.visited === false).map((m) => m.name || m.id);
  if (unvisited.length) return { ok: false, why: TG_REFUSE.unvisited, missing: unvisited };
  const unanswered = members.filter((m) => m.visited == null).map((m) => m.name || m.id);
  if (unanswered.length) return { ok: false, why: TG_REFUSE.unanswered, missing: unanswered };
  return { ok: true };
}

/** The refusal in words (null when the gate opened). */
export function gateText(gate) {
  if (!gate || gate.ok) return null;
  const names = (gate.missing ?? []).join(', ');
  return gate.why === TG_REFUSE.unanswered ? TRAVEL_GROUP_TEXT.refuseUnanswered(names) : TRAVEL_GROUP_TEXT.refuseUnvisited(names);
}

// ── THE PLAN (S1): the owner's/leader's one choice, read by every traveller the same way
/** `id` the round's stamp (the owner's `go` number for a wagon, the party round's `at`); `min` the classic minutes the
 *  journey takes as the leader's map priced it - every traveller's clock moves by THIS, not their own fare's. */
export function makePlan({ kind, id, x, y, opts, minutes, fare = 0, name = '' }) {
  return { k: kind, id, x: x | 0, y: y | 0, o: tripBits(opts), min: Math.max(0, Math.round(minutes || 0)), fare: Math.max(0, Math.round(fare || 0)), n: String(name ?? '').slice(0, 40) };
}
export const planOptions = (plan) => tripOptionsOf(plan?.o);
/** Whether a plan still stands on its sayer's word at `now`, from when it was first heard (`heardAt`). */
export const planStands = (heardAt, now, hold = TRAVEL_GROUP_TUNABLES['travelGroup.plan.holdMs']) => Number.isFinite(heardAt) && now - heardAt <= hold;

/** THE CLOCK, ONCE: a traveller's clock moves by the plan's minutes the first time that plan is applied and never
 *  again - a reconnect mid-travel, a second `go` frame, the arrival all read the same id. */
export function createClockBook() {
  const applied = new Set();
  return {
    /** The minutes to advance for `plan` now: its minutes the first time, 0 after. */
    take(plan) { const key = `${plan.k}:${plan.id}`; if (applied.has(key)) return 0; applied.add(key); return plan.min; },
    applied: (plan) => applied.has(`${plan.k}:${plan.id}`),
    clear() { applied.clear(); },
  };
}

// ── THE PLACEMENTS (V1): one arrival, together
/**
 * Where each traveller stands at the far end. A wagon's riders take their SEATS again (`seatOf(id)` -> seat index; the
 * seat's spot is the wagon's, drawn where it lands - the rider's host pins them there, WAGONS1); a party spreads on the
 * ring beside the leader (BESIDE_OFFSETS scaled to `spread`), in seat order, so no two land on one spot. `at` is the
 * leader's feet (scene metres); the answer maps id -> `{ seat }` or `{ pos: [x, y, z], yaw }`.
 */
export function placementsOf({ kind, at, members = [], seatOf = (/** @type {string} */ _id) => null, spread = TRAVEL_GROUP_TUNABLES['travelGroup.spread.m'] }) {
  const out = new Map();
  members.forEach((id, i) => {
    if (kind === TG_KIND.wagon) { const seat = seatOf(id); if (Number.isInteger(seat) && seat >= 0) out.set(id, { seat }); return; }
    const [ox, oz] = BESIDE_OFFSETS[i % BESIDE_OFFSETS.length];
    const scale = spread / Math.hypot(ox, oz);
    const dx = ox * scale, dz = oz * scale;
    out.set(id, { pos: [at[0] + dx, at[1], at[2] + dz], yaw: Math.atan2(-dx, -dz) });
  });
  return out;
}

// ── THE LANDING AND THE RECONNECT
/** When the group lands, from the leader's `go`: the lead the leader waits for the riders to hear the word, then the
 *  jump; a traveller reads its own arrival off this, never off the leader's pose mid-journey. */
export const arrivalOf = (goAt, leadMs) => goAt + Math.max(0, leadMs | 0);

/** A client back mid-travel (a blip, a refresh) reads the leader's standing plan and `go`: it lands with the group when
 *  the plan is theirs (`mine`: the round they were in) and still stands; else it stays where it is. */
export function rejoinOf({ plan, heardAt, now, mine }) {
  if (!plan || !mine || plan.k !== mine.k || plan.id !== mine.id) return null;
  if (!planStands(heardAt, now)) return null;
  return { x: plan.x, y: plan.y, opts: planOptions(plan), minutes: plan.min };
}

// ── THE PEER VIEW (V1): a traveller is frozen and hidden from `go` to its arrival
/** The most a drawn place may move in one frame of `dtS` without being a jump (wire units in a cell). */
export const walkBound = (dtS, unitsPerS = TRAVEL_GROUP_TUNABLES['travelGroup.walk.unitsPerS']) => Math.max(0, dtS) * unitsPerS;
