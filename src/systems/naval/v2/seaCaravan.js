// @ts-check
// NAVAL-V2 SEA CARAVANS (owner addition 2026-11-29; owner rule: "an addition not changing the existing system we built
// for land merchant wagons and caravans"): a player's ship as a caravan vessel over the land group-travel SEAMS
// (src/net/travelGroup.js, read here, never edited): the captain invites players aboard (seats = the class's berths),
// accepted riders fast-travel with the ship at the captain's speed, a ship is the substitute for a port not yet
// visited as the wagon is on land, the full-party gate applies as on land; escorts owned by party members sail the
// convoy formation; the harbour office hires a sea passage on an AI merchant's convoy; roaming convoys and lone ships
// sail the lanes independent of players. Its own word `sg` (never `tg`), its own pref, its own pins. Off: nothing.
import { createInviteBook, groupTravelGate, makePlan, TG_KIND, TRAVEL_GROUP_TUNABLES } from '../../../net/travelGroup.js';
import { HULL } from '../navalShips.js';
import { classByIdV2 } from './classes.js';
import { convoySpec, convoyCargo, CONVOY_CHANCE } from './convoy.js';
import { t } from '../../textManager.js';
import { isFeatureHeld } from '../../heldFeatures.js';
import { getPref } from '../../uiPrefs.js';
import { NAVAL_V2_HELD_ID } from './switch.js';

export const SEA_CARAVAN_PREF = 'naval-sea-caravans';
/** The caravans' one switch: their own pref, under naval-v2's hold (a v2 addition parks with v2). */
export function navalSeaCaravansOn() {
  if (isFeatureHeld(NAVAL_V2_HELD_ID)) return false;
  return getPref(SEA_CARAVAN_PREF) === true;
}
export const SG_KIND = 'ship';
export const SG_WORD = 'sg';
/** A hull's berths for riders (the captain's seat is his own). */
export const BERTHS = Object.freeze({ [HULL.Rowboat]: 1, [HULL.LargeBoat]: 3, [HULL.SmallShip]: 6, [HULL.LargeGalley]: 8, [HULL.Carrack]: 8 });
export const SEA_TUNABLES = Object.freeze({
  'seaCaravan.fare.perKm': 6,
  'seaCaravan.fare.least': 40,
  'seaCaravan.passage.minutesPerKm': 4,
  'seaCaravan.encounter.perLane': 0.15,
  'seaCaravan.roam.despawnM': 2200,
  'seaCaravan.roam.maxConvoys': 2,
});
export const SEA_TEXT = Object.freeze({
  invite: () => t('naval.v2.sea.invite', 'Invite aboard'),
  hire: (fare) => t('naval.v2.sea.hire', 'Book a sea passage ({fare} gold)', { fare }),
  noPassage: () => t('naval.v2.sea.noPassage', 'No merchant sails that way today.'),
  refuseNotAboard: (names) => t('naval.v2.sea.refuseNotAboard', 'Not everyone is aboard: {names}', { names }),
});
/** The berths of a ship by her hull (a class's `berths` row first). @param {{ hull?: number, classId?: string|null }} [o] */
export const berthsOf = ({ hull = 0, classId = null } = {}) => /** @type {any} */ (classByIdV2(classId ?? '', true))?.berths ?? BERTHS[hull] ?? 1;
/** The ride book: the land invite book bounded by the berths (composition, the land law untouched). @param {{ hull?: number, classId?: string|null }} [o] */
export const createShipRideBook = ({ hull = 0, classId = null } = {}) => createInviteBook({ seats: () => berthsOf({ hull, classId }), ttl: TRAVEL_GROUP_TUNABLES['travelGroup.invite.ttlMs'] });
/**
 * The sea gate: a ship is the wagon's substitute (no visited gate), and the full party must be aboard - every
 * member seated and ready. `members` { id, name, aboard, ready }. Off: refused outright (nothing sails).
 */
export function seaTravelGate({ leader, members = [], on = true }) {
  if (!on) return { ok: false, why: 'off', missing: [] };
  const land = groupTravelGate({ kind: TG_KIND.wagon, leader, members: members.map((m) => ({ id: m.id, name: m.name, visited: true })) });
  if (!land.ok) return land;
  const missing = members.filter((m) => !m.aboard || !m.ready).map((m) => m.name || m.id);
  return missing.length ? { ok: false, why: 'notAboard', missing } : { ok: true, sea: true };
}
export const seaGateText = (gate) => (!gate || gate.ok ? null : gate.why === 'notAboard' ? SEA_TEXT.refuseNotAboard(gate.missing.join(', ')) : null);
/** The passage: minutes at the captain's speed (the class's over the merchant's), the fare by the lane's length. */
export function seaPassage({ km, speed = 5, merchant = false }) {
  const k = Math.max(0, Number(km) || 0);
  const minutes = Math.round((k * SEA_TUNABLES['seaCaravan.passage.minutesPerKm'] * 5) / Math.max(1, speed));
  const fare = merchant ? Math.max(SEA_TUNABLES['seaCaravan.fare.least'], Math.round(k * SEA_TUNABLES['seaCaravan.fare.perKm'])) : 0;
  return { minutes, fare };
}
/** The captain's plan as the land plan is made (the land's `makePlan`, the sea's kind): every rider's clock moves by it. */
export const seaPlan = ({ id, x, y, opts, km, speed, name = '' }) => ({ ...makePlan({ kind: SG_KIND, id, x, y, opts, minutes: seaPassage({ km, speed }).minutes, fare: 0, name }), sea: true });
/** The harbour office's hire: a passenger's ride on an AI merchant's convoy, or null when none sails the lane. */
export function passageOffer({ laneKind, level, r, km, on = true }) {
  const spec = convoySpec(laneKind, level, r, on);
  if (!spec || spec.faction !== 'merchant') return null;
  const cls = classByIdV2(spec.merchant.classId, on);
  const p = seaPassage({ km, speed: cls?.speed ?? 5, merchant: true });
  return { id: 'passage', spec, minutes: p.minutes, fare: p.fare, label: SEA_TEXT.hire(p.fare), cargo: convoyCargo(spec, on) };
}
/** My word on the wire (`sg`): the ship's kind, berths, seated riders, the plan. Null off. */
/** @param {{ hull?: number, classId?: string|null, riders?: string[], plan?: any, on?: boolean }} o */
export function seaWord({ hull = 0, classId = null, riders = [], plan = null, on = true }) {
  if (!on) return null;
  return { k: SG_KIND, b: berthsOf({ hull, classId }), r: riders.slice(0, berthsOf({ hull, classId })), p: plan };
}
/** A peer's `sg` read: null for a word that is not a ship's. */
export const hearSeaWord = (raw) => (raw && raw.k === SG_KIND ? { berths: Math.max(0, raw.b | 0), riders: Array.isArray(raw.r) ? raw.r : [], plan: raw.p ?? null } : null);
/** ROAMING: a convoy met on the route - rolled once a lane crossed, bounded by the room's roamers. */
export function encounterRoll(lanesCrossed, r, { roaming = 0, on = true } = {}) {
  if (!on || roaming >= SEA_TUNABLES['seaCaravan.roam.maxConvoys']) return null;
  for (let i = 0; i < Math.max(0, lanesCrossed | 0); i++) if (r() < SEA_TUNABLES['seaCaravan.encounter.perLane']) return { lane: i, convoy: r() < CONVOY_CHANCE / (CONVOY_CHANCE + 0.5) };
  return null;
}
/** The roamer's life: persistent for the room while seen, gone past despawnM of every player. */
export const roamerStands = (distToNearestPlayer) => distToNearestPlayer <= SEA_TUNABLES['seaCaravan.roam.despawnM'];
/** A party member's escort in a player convoy: owned by the member (: or a guild), station by order. */
export const partyEscort = (uid, owner, station) => ({ uid, owner, station, holder: { kind: 'ai', id: null } });
