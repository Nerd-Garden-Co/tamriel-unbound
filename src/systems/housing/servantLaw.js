// @ts-check
// HOUSE-2 (HOUSING-DESIGN.md 5.4, Q11): THE SERVANT - RuneScape's butler as a `servant` station: hired at the house by
// its owner at the Expert rank for the licence (`housing.servant.fee`, M2-13's row), he fetches materials from the
// character's bank into the build for a wage a fetch (`housing.servant.wage`), so many items a fetch, and is dismissed
// with nothing back. Pure: the record, the bank and the gold in, the verdict and the moved goods out; the service moves
// the gold. An existing resident flat stands for him (no art).
import { tune as ctune } from './construction/tunables.js';

export const SERVANT_TUNABLES = Object.freeze({
  'housing.servant.rank': 75,       // the `building` rank a servant's bell needs (5.3: the Expert's)
  'housing.servant.fetchMax': 20,   // items one fetch carries
  'housing.servant.fetchKinds': 1,  // 1 = materials alone (the recipes' keys); 0 = any stackable
});
let _over = null;
export function tune(key) {
  const v = _over?.[key] ?? SERVANT_TUNABLES[key] ?? (key.startsWith('housing.servant.') ? ctune(key) : undefined);
  if (v === undefined) throw new Error(`housing.servant: no tunable ${key}`);
  return v;
}
export function withTune(overrides, fn) {
  const prev = _over;
  _over = { ...(prev ?? {}), ...overrides };
  try { return fn(); } finally { _over = prev; }
}
export const SERVANT_STATES = Object.freeze(['none', 'hired', 'dismissed']);
const MATERIAL_RE = /^(plank|nails|cloth|stone|gold):[a-z]+$/;
export const isMaterialKey = (k) => typeof k === 'string' && MATERIAL_RE.test(k);

/** HIRE judged: the owner's verdict, the rank, the house with no servant yet, the fee in hand. */
/** @param {any} [o] */
export function servantHireOk({ house, verdict = null, rank = 0, gold = 0 } = {}) {
  if (!verdict?.ok) return { error: verdict?.why ?? 'housing-no-verdict' };
  if (house?.servant?.state === 'hired') return { error: 'servant-hired' };
  if (rank < tune('housing.servant.rank')) return { error: 'servant-rank' };
  const fee = tune('housing.servant.fee');
  if (gold < fee) return { error: 'housing-gold' };
  return { ok: true, fee, servant: { state: 'hired', fetches: 0, paid: 0 } };
}
/** A FETCH judged: so many items of the bank's materials into the bag for the wage; what the bank lacks is left short. */
/** @param {any} [o] */
export function servantFetchOk({ house, asks = [], bank = {}, gold = 0 } = {}) {
  if (house?.servant?.state !== 'hired') return { error: 'servant-none' };
  const wage = tune('housing.servant.wage');
  if (gold < wage) return { error: 'housing-gold' };
  const max = tune('housing.servant.fetchMax');
  let room = max;
  const moved = [], short = [];
  for (const [key, n] of asks) {
    if (!Number.isSafeInteger(n) || n <= 0) continue;
    if (tune('housing.servant.fetchKinds') === 1 && !isMaterialKey(key)) return { error: 'servant-kind' };
    const have = bank[key] ?? 0;
    const take = Math.min(n, have, room);
    if (take > 0) { moved.push([key, take]); room -= take; }
    if (take < n) short.push([key, n - take]);
    if (room <= 0) break;
  }
  if (!moved.length) return { error: 'servant-short', short };
  return { ok: true, wage, moved, short, servant: { ...house.servant, fetches: house.servant.fetches + 1, paid: house.servant.paid + wage } };
}
/** The bag and the bank after a fetch. */
export function servantFetchApply({ bag = {}, bank = {} }, moved) {
  const b = { ...bag }, k = { ...bank };
  for (const [key, n] of moved) { b[key] = (b[key] ?? 0) + n; k[key] = (k[key] ?? 0) - n; if (k[key] <= 0) delete k[key]; }
  return { bag: b, bank: k };
}
/** DISMISSED: the owner's word; the licence is spent.
 *  @param {any} [o] */
export function servantDismissOk({ house, verdict = null } = {}) {
  if (!verdict?.ok) return { error: verdict?.why ?? 'housing-no-verdict' };
  if (house?.servant?.state !== 'hired') return { error: 'servant-none' };
  return { ok: true, servant: { ...house.servant, state: 'dismissed' }, back: 0 };
}
