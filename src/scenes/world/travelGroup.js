// @ts-check
// THE GROUP TRAVEL HOST SEAM - one client's both ends of net/travelGroup.js over the world host's
// bag. The word rides the cell foes frame (`tg`, net/travelGroupFrames.js); the seats under it are WAGONS1's
// (scenes/wagon/wagonRiders.js: an accepted invite is an ask the owner already said yes to), the party's round
// PARTY-TRAVEL's (systems/party/partyTravel.js propose: the gate here runs BEFORE it). The world.js one-liners that
// bind this are listed in review/PROGRAM-2026-11-23/GT0-report.md; world.js itself is the coordinator's.
//
// deps = { selfId(), name(id), now() (ms, the host's frame clock), shared() (the relay's clock, ms - plan ids), say(text),
//          dirty() (my word moved: the next foes frame carries it), riders (scenes/wagon/wagonRiders.js), seats() (my
//          wagon's seat count), near() -> [{ id, distance }] (online peers in reach of my wagon), visited(px) -> boolean
//          (systems/explored.js isSeen on my own map), elite(px) -> { discoveredBy(id) } | null, gathered() ->
//          [{ acct, name, peers }] (the party members near me - the rest law's own), leads() (I lead the party),
//          peers() -> the session's peer records (online.peers.values()), toggles() (my travel map's three choices) }
import { RIDE_ROW } from '../wagon/wagonRiders.js';
import { RIDE_TEXT } from '../../systems/wagon/wagonSeats.js';
import {
  TRAVEL_GROUP_TUNABLES, TRAVEL_GROUP_TEXT, TG_KIND, createInviteBook, inviteStands, groupTravelGate, gateText, makePlan, planOptions,
  planStands, createClockBook, rejoinOf, modeText,
} from '../../net/travelGroup.js';
import { validTravelGroupWord, travelGroupWordOf, travelGroupWordKey } from '../../net/travelGroupFrames.js';
import { createTravellingSet, holdTravelling, releaseTravelling } from '../../net/peer/peerTravel.js';

export const TG_ROW = Object.freeze({ invite: 'wagon:invite', leave: 'wagon:leave', off: 'wagon:off' });

export function createTravelGroupHost(deps) {
  const invites = createInviteBook({ seats: () => deps.seats?.() ?? 0 });
  const clockBook = createClockBook();
  const travelling = createTravellingSet();
  /** @type {Set<string>} */ const held = new Set();   // the peers frozen this frame, so a release happens once
  const me = () => deps.selfId?.() ?? null;
  const name = (id) => deps.name?.(id) || 'Someone';
  /** @type {any} */ let plan = null;        // my own standing plan (an owner's or a leader's)
  /** @type {any} */ let go = null;          // my own `go` word while it stands
  /** @type {any} */ let arrive = null;      // my own `arr` word while it stands
  let planAt = -Infinity;
  /** @type {Map<string, { plan: any, go: any, arr: any, at: number }>} */ const heardPlans = new Map();   // leader id -> their standing word
  /** @type {Map<string, { owner: string, at: number }>} */ const heardInvites = new Map();   // owner id -> the invite standing for me
  /** @type {any} */ let accept = null;      // my accept word, said until the owner seats me
  /** @type {any} */ let ready = null;       // my ready word for the plan I answered
  /** @type {string|null} */ let leaveWord = null;
  /** @type {Map<string, number>} */ const answers = new Map();   // peer id -> visited bit, for my open ask
  /** @type {{ resolve: (g: any) => void, members: any[], until: number } | null} */ let ask = null;
  let lastKey = travelGroupWordKey(null);

  const changed = () => { const k = travelGroupWordKey(word()); if (k !== lastKey) { lastKey = k; deps.dirty?.(); } };

  // ── THE OWNER: invites over the riders' book
  /** The plaque's rows: on my own wagon, one per peer in reach without a seat; on the wagon I sit in, "Leave wagon". */
  function acts(owner, kind, kept, seats = deps.seats?.() ?? 0) {
    if (kept || !(seats > 0)) return [];
    if (owner !== '' && owner !== me()) return deps.riders?.seatedIn?.()?.owner === owner ? [{ id: TG_ROW.leave, label: TRAVEL_GROUP_TEXT.leave() }] : [];
    const taken = new Set((deps.riders?.passengers?.() ?? []).map((e) => e[0]));
    const rows = [];
    for (const p of deps.near?.() ?? []) {
      if (taken.has(p.id)) rows.push({ id: `${TG_ROW.off}:${p.id}`, label: TRAVEL_GROUP_TEXT.putOff(name(p.id)) });
      else if (!invites.standsFor(p.id)) rows.push({ id: `${TG_ROW.invite}:${p.id}`, label: TRAVEL_GROUP_TEXT.inviteName(name(p.id)) });
    }
    return rows;
  }
  /** A press on one of my rows; false when the row is not mine. */
  function press(owner, id) {
    if (id === TG_ROW.leave) { if (deps.riders?.seatedIn?.()?.owner === owner) { leaveWord = owner; deps.riders.getDown(); changed(); } return true; }
    if (typeof id !== 'string') return false;
    if (id.startsWith(`${TG_ROW.off}:`)) { const rider = id.slice(TG_ROW.off.length + 1); deps.riders?.forget?.(rider); deps.say?.(RIDE_TEXT.left(name(rider))); deps.dirty?.(); return true; }
    if (!id.startsWith(`${TG_ROW.invite}:`)) return false;
    const rider = id.slice(TG_ROW.invite.length + 1);
    const r = invites.invite(rider, deps.now(), (deps.riders?.passengers?.() ?? []).map((e) => e[0]));
    if (!r.ok) { deps.say?.(TRAVEL_GROUP_TEXT.full()); return true; }
    if (!r.again) deps.say?.(TRAVEL_GROUP_TEXT.inviting(name(rider)));
    changed();
    return true;
  }

  // ── THE RIDER: an invite heard, taken by a press on the owner's wagon (the ask the owner already answered)
  /** The invite standing for me from `owner`, or null. */
  const inviteFrom = (owner) => { const i = heardInvites.get(owner); return i && inviteStands(i.at, deps.now()) ? i : null; };
  /**
   * Take the invite from `owner`: my accept word stands, and the ask that seats me is said (the owner's word names me
   * in its seats within a frame or two).
   */
  function takeInvite(owner, distance = 0) {
    const inv = inviteFrom(owner);
    if (!inv) return false;
    accept = [owner, inv.at];
    heardInvites.delete(owner);
    deps.riders?.press?.(owner, RIDE_ROW.ask, distance);
    changed();
    return true;
  }

  // ── THE WORD IN: a peer's `tg` off their foes frame
  function hear(from, raw) {
    const w = raw == null ? null : validTravelGroupWord(raw);
    const now = deps.now();
    const my = me();
    // their invites naming me
    const inv = w?.inv?.find((e) => e[0] === my) ?? null;
    if (inv) { if (heardInvites.get(from)?.at !== inv[1]) { heardInvites.set(from, { owner: from, at: inv[1] }); deps.say?.(TRAVEL_GROUP_TEXT.invited(name(from))); } }
    else if (heardInvites.has(from) && !accept) heardInvites.delete(from);
    // their plan / go / arrive, kept while said
    if (w?.plan || w?.go || w?.arr) {
      const was = heardPlans.get(from);
      const rec = { plan: w.plan ?? was?.plan ?? null, go: w.go ?? was?.go ?? null, arr: w.arr ?? was?.arr ?? null, at: was && was.plan?.id === w.plan?.id ? was.at : now };
      heardPlans.set(from, rec);
      if (rec.plan && rec.plan.id !== was?.plan?.id) onPlanHeard(from, rec.plan);
      if (rec.go && rec.go.id !== was?.go?.id) travelling.mark(from, now);
      if (rec.arr && rec.arr.id === rec.go?.id) travelling.clear(from);
    } else if (heardPlans.has(from) && w === null) heardPlans.delete(from);
    // their accept of my invite: the ask WAGONS1's book seats them by, said yes to at once
    if (w?.ac && w.ac[0] === my) {
      const r = invites.accept(from, w.ac[1], now);
      if (r.ok) { deps.riders?.hear?.(from, { a: my }); deps.riders?.accept?.(from); deps.dirty?.(); changed(); }
    }
    // their answer to my ask
    if (w?.rd && w.rd[0] === my && ask && plan && w.rd[1] === plan.id) answers.set(from, w.rd[2]);
    if (w?.lv === my) deps.riders?.forget?.(from);
  }
  /** A plan heard from a leader: a party member answers with their own map (visited or not); a rider reads the mode. */
  function onPlanHeard(from, p) {
    if (p.k === TG_KIND.party) { ready = [from, p.id, deps.visited?.({ x: p.x, y: p.y }) ? 1 : 0]; changed(); }
    deps.say?.(TRAVEL_GROUP_TEXT.modeLine(name(from), modeText(planOptions(p))));
  }

  // ── THE LEADER'S ASK (P1): the plan said, the answers gathered, the gate judged
  /** The party's gate for a journey to `pick` under `opts`: a promise of the gate (`{ ok }` or `{ ok: false, why,
   *  missing }`), said in words when refused. Resolves at once when nobody is gathered or I do not lead. */
  function partyGate(pick, opts, computed) {
    const members = (deps.gathered?.() ?? []).map((m) => ({ acct: m.acct, name: m.name, peers: m.peers ?? [] }));
    if (!deps.leads?.() || !members.length || !pick?.pixel) return Promise.resolve({ ok: true });
    const elite = deps.elite?.(pick.pixel) ?? null;
    if (elite?.discoveredBy?.(me())) { deps.say?.(TRAVEL_GROUP_TEXT.eliteCarried()); return Promise.resolve({ ok: true, elite: true }); }
    if (ask) ask.resolve({ ok: false, why: 'busy' });
    plan = makePlan({ kind: TG_KIND.party, id: Math.round(deps.shared?.() ?? deps.now()), x: pick.pixel.x, y: pick.pixel.y, opts, minutes: computed?.minutes ?? 0, fare: computed?.totalCost ?? 0, name: pick.name ?? '' });
    planAt = deps.now();
    answers.clear();
    changed();
    return new Promise((resolve) => { ask = { resolve, members, until: deps.now() + TRAVEL_GROUP_TUNABLES['travelGroup.ask.ttlMs'] }; });
  }
  function judgeAsk(now, final = false) {
    if (!ask || !plan) return;
    const members = ask.members.map((m) => { const bit = m.peers.map((id) => answers.get(id)).find((v) => v != null); return { id: m.acct, name: m.name, visited: bit == null ? null : bit === 1 }; });
    const g = groupTravelGate({ kind: TG_KIND.party, leader: me(), members });
    if (g.ok || g.why !== 'unanswered' || final) {
      const r = ask; ask = null;
      if (!g.ok) { deps.say?.(gateText(g)); plan = null; changed(); }
      r.resolve(g);
      return;
    }
    if (now >= ask.until) judgeAsk(now, true);
  }

  // ── THE JOURNEY: the plan on my word, `go`, `arrive`, the clock once
  /** An owner's journey with riders (WAGONS1 announce said `go` on `hv`): the plan rides beside it. */
  function announce(kind, id, pick, opts, computed, leadMs) {
    plan = makePlan({ kind, id, x: pick.pixel.x, y: pick.pixel.y, opts, minutes: computed?.minutes ?? 0, fare: computed?.totalCost ?? 0, name: pick.name ?? '' });
    planAt = deps.now();
    go = { id, at: Math.round(deps.shared?.() ?? deps.now()), lead: leadMs | 0 };
    arrive = null;
    changed();
    return plan;
  }
  /** Landed: said once at the far end so a rider back mid-travel lands with the group. */
  function arrived(px) { if (plan && go) { arrive = { id: plan.id, x: px.x | 0, y: px.y | 0 }; changed(); } }
  /** The minutes MY clock moves for the plan I travel under - once per plan (a reconnect, a second frame: 0). */
  const clockOnce = (p) => (p ? clockBook.take(p) : 0);
  /** The plan the wagon I sit in (or the party I follow) travels under, from its leader's word; null when none stands. */
  function planOf(leader) { const h = heardPlans.get(leader); return h?.plan && planStands(h.at, deps.now()) ? h.plan : null; }
  /** S1: a rider's journey takes the owner's choices and the plan's minutes, never their own map's. */
  function riderFare(leader, fallbackToggles) { const p = planOf(leader); return p ? { opts: planOptions(p), minutes: p.min } : { opts: fallbackToggles, minutes: null }; }
  /** W2: a wagon rider's landing is never gated on their own map (the wagon is the substitute). */
  const landingExempt = (pick) => !!pick?.taxi;
  /** Back mid-travel: the journey to take with the group, or null. */
  function rejoin(leader, mine) { const h = heardPlans.get(leader); return h ? rejoinOf({ plan: h.plan, heardAt: h.at, now: deps.now(), mine }) : null; }

  // ── EACH FRAME
  function frame() {
    const now = deps.now();
    for (const r of invites.lapse(now)) deps.say?.(TRAVEL_GROUP_TEXT.lapsed(name(r)));
    for (const [o, i] of [...heardInvites]) if (!inviteStands(i.at, now)) heardInvites.delete(o);
    if (accept && deps.riders?.seatedIn?.()?.owner === accept[0]) accept = null;
    if (plan && !planStands(planAt, now)) { plan = null; go = null; arrive = null; }
    if (ready && !heardPlans.has(ready[0])) ready = null;
    if (leaveWord && !deps.riders?.seatedIn?.()) leaveWord = null;
    for (const [id, h] of [...heardPlans]) if (!planStands(h.at, now)) heardPlans.delete(id);
    travelling.sweep(now);
    if (ask) judgeAsk(now);
    for (const p of deps.peers?.() ?? []) {
      if (!p?.id) continue;
      if (travelling.is(p.id, now)) { holdTravelling(p); held.add(p.id); } else if (held.delete(p.id)) releaseTravelling(p);
    }
    changed();
  }

  /** My `tg`, for my foes frame. */
  function word() {
    return travelGroupWordOf({ invites: invites.word(), plan, go, arrive, accept, ready, leave: leaveWord });
  }

  return {
    acts, press, hear, frame, word, partyGate, announce, arrived, clockOnce, planOf, riderFare, landingExempt, rejoin, takeInvite, inviteFrom,
    /** V1: the peers frozen and hidden now. */
    travelling: (id) => travelling.is(id, deps.now()),
    travellingSet: travelling,
    /** A rider's read-only toggles: the plan's, while I sit in a wagon whose owner said one. */
    lockedToggles: () => { const o = deps.riders?.seatedIn?.()?.owner; const p = o ? planOf(o) : null; return p ? planOptions(p) : null; },
    clear() { invites.clear(); heardInvites.clear(); heardPlans.clear(); answers.clear(); plan = go = arrive = accept = ready = null; leaveWord = null; if (ask) { ask.resolve({ ok: false, why: 'cleared' }); ask = null; } travelling.clearAll(); changed(); },
    _state: () => ({ plan, go, arrive, accept, ready, ask: !!ask }),
  };
}
