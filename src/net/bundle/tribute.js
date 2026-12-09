// @ts-check
// BUNDLE-B2-3 (design bundle spec 03 section 5; REQ-RIT-04; owner Q10: shards are a 4th custody type, never gold or
// Marks): TRIBUTE CUSTODY - a Bloodshard batch has one owner and one state (CARRIED, DROPPED, IN_TRANSIT, BANKED,
// EXPIRED, VOID); a split retires the parent and its children carry the same total; a death drops max(1,
// floor(50%)) of the carried units from stable token order; a drop is claimed by an eligible participant after the
// access delay and before it expires; a transfer is a hand-off on the same side, never to oneself, never across; a
// deposit banks; judgment expires every unbanked unit; an abort voids; the conservation invariant holds over every
// step; a carried or transiting batch refuses Recall, fast travel, mail and the instance door with one word. Pure.
import { tune } from './bundleTunables.js';

export const STATES = Object.freeze(['carried', 'dropped', 'in_transit', 'banked', 'expired', 'void']);
/** The doors a carrier is refused at (5) and the one refusal word (trade_pack.js's `trade_refusal` pattern). */
export const TRAVEL_DOORS = Object.freeze(['recall', 'fast_travel', 'mail', 'instance_exit']);
export const CARGO_HELD_WORD = 'withheld_cargo';
/** The drop rule (5), deathEvents.js's arithmetic: max(1, floor(share x carried)) of a carrier's, none of none. */
export const dropUnits = (carried) => (carried >= 1 ? Math.max(1, Math.floor(carried * tune('contests.bundle.tithe.DROP_SHARE'))) : 0);

/** @typedef {{ id: number, parent: number|null, units: number, owner: string, state: string, live: boolean, droppedAt: number|null, side: string|null }} Batch */
/** @typedef {{ next: number, minted: number, banked: number, batches: Batch[] }} TributeLedger */
/** @returns {TributeLedger} */
export const newTributeLedger = () => ({ next: 1, minted: 0, banked: 0, batches: [] });

const liveOf = (l, owner, state) => l.batches.filter((b) => b.live && b.owner === owner && b.state === state);
export const carriedOf = (l, owner) => liveOf(l, owner, 'carried').reduce((s, b) => s + b.units, 0);
const push = (l, b) => { l.batches.push(b); return b.id; };

/**
 * MINT to a carrier's ritual inventory; what the cap refuses becomes a bounded local drop at once (never hidden
 * duplication). Answers the carried batch id (or null when every unit overflowed).
 */
export function mintTo(l, owner, units, nowMs, side = null) {
  if (!(units > 0) || !Number.isSafeInteger(units)) return null;
  const room = Math.max(0, tune('contests.bundle.tithe.CARRY_CAP') - carriedOf(l, owner));
  const keep = Math.min(units, room);
  const over = units - keep;
  l.minted += units;
  let id = null;
  if (keep > 0) id = push(l, { id: l.next++, parent: null, units: keep, owner, state: 'carried', live: true, droppedAt: null, side });
  if (over > 0) push(l, { id: l.next++, parent: null, units: over, owner, state: 'dropped', live: true, droppedAt: nowMs, side });
  return id;
}

/** A DEATH's drop (5): max(1, floor(share x carried)) from stable token order, each touched batch split atomically. Answers the units dropped. */
export function dropOnDeath(l, owner, nowMs) {
  let toDrop = dropUnits(carriedOf(l, owner));
  const dropped = toDrop;
  for (const b of [...liveOf(l, owner, 'carried')].sort((a, c) => a.id - c.id)) {
    if (toDrop <= 0) break;
    const take = Math.min(b.units, toDrop);
    b.live = false;
    push(l, { id: l.next++, parent: b.id, units: take, owner, state: 'dropped', live: true, droppedAt: nowMs, side: b.side });
    if (b.units - take > 0) push(l, { id: l.next++, parent: b.id, units: b.units - take, owner, state: 'carried', live: true, droppedAt: null, side: b.side });
    toDrop -= take;
  }
  return dropped;
}

/** CLAIM a drop: an eligible participant, after the access delay, before the expiry; the cap applies as at a mint. */
export function claimDrop(l, batchId, by, nowMs, { eligible = true, side = null } = {}) {
  const b = l.batches.find((x) => x.id === batchId && x.live);
  if (!b || b.state !== 'dropped' || !eligible) return false;
  const age = nowMs - (b.droppedAt ?? 0);
  if (age < tune('contests.bundle.tithe.CLAIM_DELAY_S') * 1000 || age >= tune('contests.bundle.tithe.DROP_EXPIRY_S') * 1000) return false;
  if (b.units > tune('contests.bundle.tithe.CARRY_CAP') - carriedOf(l, by)) return false;
  b.state = 'carried';
  b.owner = by;
  b.droppedAt = null;
  b.side = side;
  return true;
}

/** EXPIRE every drop past the delay. Answers how many units expired. */
export function expireDrops(l, nowMs) {
  let n = 0;
  for (const b of l.batches.filter((x) => x.live && x.state === 'dropped' && nowMs - (x.droppedAt ?? 0) >= tune('contests.bundle.tithe.DROP_EXPIRY_S') * 1000)) { b.state = 'expired'; n += b.units; }
  return n;
}

/** TRANSFER (5): a hand-off starts a transit (a batch in transit cannot enter a second), on the same side, never to oneself; the end lands it with the receiver. */
export function handoffStart(l, batchId, to, { sameSide = true } = {}) {
  const b = l.batches.find((x) => x.id === batchId && x.live);
  if (!b || b.state !== 'carried' || !sameSide || to === b.owner) return false;
  b.state = 'in_transit';
  return true;
}
export function handoffEnd(l, batchId, to, { capacityOk = true } = {}) {
  const b = l.batches.find((x) => x.id === batchId && x.live && x.state === 'in_transit');
  if (!b) return false;
  b.state = 'carried';
  if (capacityOk) b.owner = to;
  return true;
}

/** DEPOSIT: every carried batch of the owner banks; answers the units (the caller's `bank` on the ritual ledgers reads it). */
export function deposit(l, owner) {
  let n = 0;
  for (const b of liveOf(l, owner, 'carried')) { b.state = 'banked'; n += b.units; }
  l.banked += n;
  return n;
}

/** JUDGMENT: freeze then expire every unbanked unit, no payout. */
export function expireUnbanked(l) {
  let n = 0;
  for (const b of l.batches.filter((x) => x.live && (x.state === 'carried' || x.state === 'dropped' || x.state === 'in_transit'))) { b.state = 'expired'; n += b.units; }
  return n;
}
/** ABORT: void every live token that is not banked or expired, with audit. */
export function voidAll(l) {
  let n = 0;
  for (const b of l.batches.filter((x) => x.live && x.state !== 'banked' && x.state !== 'expired')) { b.state = 'void'; n += b.units; }
  return n;
}

export const sumOf = (l, state) => l.batches.filter((b) => b.live && b.state === state).reduce((s, b) => s + b.units, 0);
/** THE INVARIANT (5): minted = carried + dropped + in_transit + banked + expired + void over live leaves, all >= 0, B = banked. */
export function conserved(l) {
  const live = STATES.reduce((s, st) => s + sumOf(l, st), 0);
  return l.minted === live && l.batches.every((b) => b.units >= 0) && l.banked === sumOf(l, 'banked');
}

/** The one owner rule: no live token has two owners (a batch is a row; a retired parent is not live). */
export const oneOwner = (l) => l.batches.filter((b) => b.live).every((b) => typeof b.owner === 'string');

/** A CARRIER's door (5): Recall, fast travel, mail and the instance door refuse while a carried or transiting batch exists. */
export function travelRefusal(l, owner, door) {
  if (!TRAVEL_DOORS.includes(door)) return null;
  const held = l.batches.some((b) => b.live && b.owner === owner && (b.state === 'carried' || b.state === 'in_transit'));
  return held ? CARGO_HELD_WORD : null;
}

/** The ritual bag (the UI seam): the owner's live batches as the window reads them. */
export const ritualBag = (l, owner, nowMs) => l.batches.filter((b) => b.live && b.owner === owner && (b.state === 'carried' || b.state === 'in_transit')).map((b) => ({ token: b.id, units: b.units, state: b.state, expiresAt: b.droppedAt == null ? null : b.droppedAt + tune('contests.bundle.tithe.DROP_EXPIRY_S') * 1000, carriedMs: nowMs }));
