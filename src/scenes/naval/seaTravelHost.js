// @ts-check
// SEA-H (NAVAL-H's Left 3; NAVAL-DESIGN sea caravans, owner rule "an addition not changing the existing system"): THE SEA
// CARAVAN HOST - a player's ship as a caravan vessel over systems/naval/v2/seaCaravan.js, composed BESIDE the land
// travel group host (scenes/world/travelGroup.js) and never over it: the captain's ride book bounded by her berths,
// the invites on the plaque, the sea gate (the whole party aboard and ready, never a visited port), the plan every
// rider's clock moves by, the office's passage on an AI convoy, the roaming encounter on route, and its own word `sg`
// beside `tg`. The land file's guard (`if (navalSeaCaravansOn()) seaTravel.rows(owner)`) is GT1h's line, reported.
// Off (the pref, or no ship at the helm), every answer is nothing.
//
// deps = { on(), selfId(), name(id), now() (ms), shared() (the relay's clock), say(text), dirty(), hull() -> number | null,
//          classId() -> string | null, near() -> [{ id, distance }], aboard() -> [{ id, name, ready }], random(),
//          level(), roaming() -> number (the room's roamers) }
import { createInviteBook, inviteStands, makePlan, TRAVEL_GROUP_TEXT, TRAVEL_GROUP_TUNABLES } from '../../net/travelGroup.js';
import { berthsOf, seaTravelGate, seaGateText, seaPlan, passageOffer, seaWord, hearSeaWord, encounterRoll, SG_KIND, SEA_TEXT } from '../../systems/naval/v2/seaCaravan.js';
import { RIDE_ASK_REACH } from '../../systems/wagon/wagonSeats.js';

export const SEA_TRAVEL_ROW = Object.freeze({ invite: 'ship:invite' });

export function createSeaTravelHost(deps) {
  const on = () => !!deps.on?.() && deps.hull?.() != null;
  const me = () => deps.selfId?.() ?? null;
  const name = (id) => deps.name?.(id) || 'Someone';
  const berths = () => berthsOf({ hull: deps.hull?.() ?? 0, classId: deps.classId?.() ?? null });
  // the ship's ride book: the land invite book over her berths (seaCaravan.js createShipRideBook's composition, her hull read live)
  const book = createInviteBook({ seats: () => berths(), ttl: TRAVEL_GROUP_TUNABLES['travelGroup.invite.ttlMs'] });
  /** @type {Map<string, { berths: number, riders: string[], plan: any, at: number }>} */ const heard = new Map();
  /** @type {any} */ let plan = null;
  let lastKey = 'null';
  const changed = () => { const k = JSON.stringify(word() ?? null); if (k !== lastKey) { lastKey = k; deps.dirty?.(); } };
  const riders = () => (deps.aboard?.() ?? []).map((p) => p.id);

  /** The plaque's rows on my own ship: "Invite aboard" per peer in reach without a berth, while her berths last. */
  function rows(owner) {
    if (!on() || (owner !== '' && owner !== me())) return [];
    const seated = new Set(riders());
    const out = [];
    for (const p of deps.near?.() ?? []) {
      if (p.distance > RIDE_ASK_REACH || seated.has(p.id) || book.standsFor(p.id)) continue;
      out.push({ id: `${SEA_TRAVEL_ROW.invite}:${p.id}`, label: `${SEA_TEXT.invite()}: ${name(p.id)}` });
    }
    return out;
  }
  /** A press on one of my rows; false when the row is not mine. */
  function press(owner, id) {
    if (!on() || typeof id !== 'string' || !id.startsWith(`${SEA_TRAVEL_ROW.invite}:`)) return false;
    const rider = id.slice(SEA_TRAVEL_ROW.invite.length + 1);
    const r = book.invite(rider, deps.now(), riders());
    if (!r.ok) { deps.say?.(TRAVEL_GROUP_TEXT.full()); return true; }
    if (!r.again) deps.say?.(TRAVEL_GROUP_TEXT.inviting(name(rider)));
    changed();
    return true;
  }
  /** A rider's accept heard on their land word (`ac` naming me): seated through the book. */
  function accept(from, at) { const r = book.accept(from, at, deps.now()); if (r.ok) changed(); return r.ok; }
  /** A peer's `sg`: their ship's berths, riders and plan, kept while said. */
  function hear(from, raw) {
    if (!on()) return;
    const w = raw == null ? null : hearSeaWord(raw);
    if (w) heard.set(from, { ...w, at: deps.now() }); else heard.delete(from);
  }
  /** The sea gate for my journey: every member aboard and ready (the land wagon gate first). */
  function gate() {
    const members = (deps.aboard?.() ?? []).map((m) => ({ id: m.id, name: m.name ?? name(m.id), aboard: true, ready: !!m.ready }));
    const g = seaTravelGate({ leader: me(), members, on: on() });
    const text = seaGateText(g);
    if (text) deps.say?.(text);
    return g;
  }
  /** My plan as the land plan is made, in the sea's kind: the riders' clocks move by it. */
  function announce(id, pick, km, speed) {
    if (!on()) return null;
    plan = seaPlan({ id, x: pick.pixel.x, y: pick.pixel.y, opts: pick.opts ?? {}, km, speed, name: pick.name ?? '' });
    changed();
    return plan;
  }
  function arrived() { if (plan) { plan = null; changed(); } }
  /** The harbour office's hire: a passenger's ride on an AI merchant's convoy, or null when none sails the lane. */
  const passage = (laneKind, km) => (on() ? passageOffer({ laneKind, level: deps.level?.() ?? 1, r: deps.random ?? Math.random, km, on: true }) : null);
  /** A roaming convoy met on the route, rolled once a lane crossed. */
  const encounter = (lanesCrossed) => (on() ? encounterRoll(lanesCrossed, deps.random ?? Math.random, { roaming: deps.roaming?.() ?? 0, on: true }) : null);
  /** The plan the ship I ride in travels under, from its captain's word; null when none stands. */
  const planOf = (captain) => heard.get(captain)?.plan ?? null;
  function frame() {
    const now = deps.now();
    for (const r of book.lapse(now)) deps.say?.(TRAVEL_GROUP_TEXT.lapsed(name(r)));
    for (const [id, h] of [...heard]) if (!inviteStands(h.at, now) && !h.plan) heard.delete(id);
    changed();
  }
  /** My `sg`, for my foes frame - null off. */
  const word = () => (on() ? seaWord({ hull: deps.hull?.() ?? 0, classId: deps.classId?.() ?? null, riders: riders(), plan, on: true }) : null);

  return {
    on, rows, press, accept, hear, gate, announce, arrived, passage, encounter, planOf, frame, word, berths,
    invites: () => book.word(), kind: SG_KIND, _plan: () => plan, _heard: () => [...heard],
    clear() { book.clear(); heard.clear(); plan = null; changed(); },
  };
}
