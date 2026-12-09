// @ts-check
// NAVAL-V2 host glue: the v2 laws under src/systems/naval/v2/ stood on
// navalHost.js's seams - the sail ladder and its canvas on the helm's way, leaks and fire stages stepped after the
// damage, the rake on a bow/stern entry, the gage and the heel's elevation room for the HUD, the boarding flow's
// prompt/tally/ransom, the crews' v2 worth, the convoys' and escorts' brains over the captains' `course`, the sea
// event bus. Everything answers its v1 value while the switch is off, so the v1 pins never move.
import { navalV2On } from '../../systems/naval/v2/switch.js';
import { createSailChange, moreSail, lessSail, canvasShare, turnBonus, changeSeconds, stateOf, stateOfCsa, HOVE_TO } from '../../systems/naval/v2/sailStates.js';
import { createLeaks, createFireStages, strikesByCanvas } from '../../systems/naval/v2/leaks.js';
import { entryFace, rakeOf, rakeDamage, FACES } from '../../systems/naval/v2/rake.js';
import { weatherGage, elevationRoom, cannotElevate, heelBand, heelTowardShooter, GAGE_WORDS, GAGE } from '../../systems/naval/v2/gage.js';
import { prepareToBoard, boardingWonV2, fightCard, ransomOf, ransomPaid, scuttleOf } from '../../systems/naval/v2/boardingFlow.js';
import { crewWorthV2, handFallEvent } from '../../systems/naval/v2/crewJobs.js';
import { createSeaEvents } from '../../systems/naval/v2/seaEvents.js';
import { createSharesBook, sharesRow, articlesOfPort } from '../../systems/naval/v2/crewPay.js';
import { createLarder, rationsRow } from '../../systems/naval/v2/crewFood.js';
import { rigOf } from '../../systems/naval/v2/rigs.js';
import { readRig, rigPose, rigDamageOf } from '../../systems/naval/v2/rigging.js';   // SEA-H2 (NAVAL-H's Left 2): the rig's pose seam
import { convoySpec, convoyOrders, convoyStation, CONVOY_CHANCE } from '../../systems/naval/v2/convoy.js';
import { createHoist, escortOrders, escortSummon } from '../../systems/naval/v2/signals.js';
import { gunRowOf } from '../../systems/naval/v2/engines.js';
import { CREW_ORDERS, MORALE_EVENT } from '../../systems/naval/shipCrew.js';
import { CREW_PER_HAND } from '../../systems/naval/navalBoarding.js';
import { FIRE_STACK, SHIP_STATES, WATERLINE_BAND } from '../../systems/naval/navalDamage.js';
import { TEMPERS } from '../../systems/naval/navalAI.js';
import { SHIP_CLASSES, GUNS } from '../../systems/naval/navalShips.js';

/** The ladder's physical rungs on Come Sail Away: stowed, easy = the fore-and-aft alone, half and
 *  full = all set (the share tells them apart). */
const PHYSICAL = Object.freeze({ stowed: 0, easy: 1, half: 2, full: 2 });
const FOAM_EVERY_S = 1;

/**
 * @param {{ on?: () => boolean, waterStamp?: ((kind: string, ...a: any[]) => void) | null, random?: () => number, now?: () => number }} deps
 */
export function createNavalV2(deps = {}) {
  const random = deps.random ?? Math.random;
  let on = false;
  const events = createSeaEvents({ waterStamp: deps.waterStamp ?? null });
  const hoist = createHoist();
  /** @type {Map<string, any>} id -> { id, spec, merchantId, escortIds, engaged } */
  const convoys = new Map();
  /** @type {any[]} the ransom rows held */
  let ransoms = [];
  let ransomSeq = 0;
  let escortSeq = 0;

  const beginFrame = () => { const door = deps.on?.(); on = door == null ? navalV2On() : !!door; events.on = on; return on; };
  const boat = (st) => (st.v2 ??= { sail: createSailChange(), leaks: createLeaks(), fire: createFireStages(), shock: false, pay: createSharesBook(), larder: createLarder(), articles: 'shares' });
  const boatSnapshot = (st) => (st?.v2 ? { sail: st.v2.sail.snapshot(), leaks: st.v2.leaks.snapshot(), pay: st.v2.pay.snapshot(), larder: st.v2.larder.snapshot(), articles: st.v2.articles } : null);
  const boatRestore = (st, r) => { if (!st || !r) return; const v = boat(st); v.sail.restore(r.sail); v.leaks.restore(r.leaks); v.pay.restore(r.pay); v.larder.restore(r.larder); v.articles = r.articles === 'wage' ? 'wage' : 'shares'; };
  /** The Fleet page's and the office's rows for a boat of mine: her articles, the shares owed, her larder. */
  const officeRows = (st, { purse = 0, crew = 0, stretch = 1 } = {}) => (on && st ? { articles: boat(st).articles, shares: sharesRow(boat(st).pay, purse), rations: rationsRow(boat(st).larder, crew, purse, { stretch }), larder: boat(st).larder.whole } : null);
  const take = (st, gold, { quartermaster = false, day = 0 } = {}) => (on && st ? boat(st).pay.take(gold, { quartermaster, day, on: true }) : 0);
  const payShares = (st, purse) => (on && st ? boat(st).pay.payOut(purse, { on: true }) : { paid: 0, left: 0, lift: 0 });
  const buyRations = (st, n) => (on && st ? boat(st).larder.buy(n) : 0);
  const articlesFor = (st, crown) => { if (on && st) boat(st).articles = articlesOfPort({ crown }); };
  const vessel = (e) => (e.v2 ??= { leaks: createLeaks(), fire: createFireStages(), shock: false, foam: 0 });

  // ── the helm ──
  const wayK = (st) => (on && st ? boat(st).sail.canvasNow(true) * boat(st).leaks.wayK() : 1);
  const turnK = (st) => (on && st ? turnBonus(boat(st).sail.state, true) : 1);
  /** MoreSail / LessSail under v2: the rung walked, Come Sail Away's own calls made at the physical steps. Answers
   *  whether the step was the ladder's (false: the mod's own ladder runs). */
  function ladder(dir, csa, st, { squareHandled = false, trim = 1 } = {}) {
    if (!on || !csa || !st) return false;
    const v = boat(st);
    const was = v.sail.to ?? v.sail.state;
    const next = dir > 0 ? moreSail(was) : lessSail(was);
    if (next === was) { csa.hudText?.(dir > 0 ? 'All sail is set.' : 'The sails are stowed.'); return true; }
    v.sail.order(next, changeSeconds(trim, true));
    const from = PHYSICAL[was] ?? 2, to = PHYSICAL[next] ?? 2;
    if (from === 0 && to > 0) csa.RaiseSails?.();
    if (to === 0 && from > 0) csa.LowerSails?.();
    if (squareHandled && ((from === 1 && to === 2) || (from === 2 && to === 1))) csa.ToggleSquareSails?.();
    if (from > 0 && to > 0 && (!squareHandled || (from === 2 && to === 2))) csa.hudText?.(`${stateOf(next).label}.`);
    return true;
  }
  /** The ladder read back from the mod's own state (a save, a rung walked by the mod's keys). */
  const sync = (st, csaState, hasSquare, squareStowed, heaveTo, squareHandled = hasSquare) => {
    if (!on || !st || heaveTo) return;
    const v = boat(st);
    if (v.sail.changing) return;
    const up = (csaState?.sailPosition ?? 0) !== 0;
    const phys = !up ? 0 : hasSquare && squareHandled ? (squareStowed ? 1 : 2) : 1;
    const mine = Math.min(PHYSICAL[v.sail.state] ?? 2, hasSquare && squareHandled ? 2 : 1);
    if (phys === mine) return;
    v.sail.order(phys === 0 ? 'stowed' : phys === 1 && hasSquare && squareHandled ? 'easy' : stateOfCsa({ sailPosition: 1, squareStowed: false, hasSquare, heaveTo: false }), 0);
  };

  // ── damage: leaks, rake, the heel's band ──
  /** A hit landed on `who` (a sea entry or a boat state): the zone reread under the heel's band, a holed zone a leak. */
  function hit(who, { zone, point, seaY, local, h, heel = 0, yaw = 0, shooterPos = null, herPos = null, radius = 0 }) {
    if (!on || !who) return { zone, rake: null, leak: false };
    const toward = shooterPos && herPos ? heelTowardShooter(heel, yaw, shooterPos, herPos) : 0;
    let z = zone;
    if (z === 'hull' && Number.isFinite(point?.[1]) && Number.isFinite(seaY) && point[1] - seaY < heelBand(toward, true)) z = 'holed';
    const face = local && h ? entryFace(local, h, radius) : FACES.side;
    const rake = rakeOf(face, true);
    const slot = who.ship ? vessel(who) : boat(who);
    const leak = z === 'holed' ? slot.leaks.add(toward, true) : false;
    if (rake.hull > 1 && point) events.rakeSpray(point);
    return { zone: z, rake: rake.hull > 1 || rake.men > 1 ? { ...rake, face } : null, leak };
  }
  const raked = (hurt, r) => (on && r ? rakeDamage(hurt, r) : hurt);
  const canvasStrikes = (ship) => () => on && strikesByCanvas(ship.cls.faction, ship.temper, ship.damage.sailShare(), true);

  /** A sea ship's step after her damage: the flood under her hands, her fires' stages. Answers { founder, shock, lost }. */
  function stepVessel(e, dt) {
    const out = { founder: false, shock: false, lost: false };
    if (!on || !e?.ship) return out;
    const s = e.ship, v = vessel(e), state = s.damage.state;
    const afloat = state === SHIP_STATES.afloat;
    const order = s.mode === 'engage' || s.mode === 'board' ? CREW_ORDERS.guns : CREW_ORDERS.repair;
    const r = v.leaks.step(dt, { hands: Math.round(s.damage.crew / CREW_PER_HAND), order: v.shock ? CREW_ORDERS.guns : order, struck: !afloat });
    if (r === 'founder' && afloat) out.founder = true;
    if (v.leaks.leaks > 0 && afloat) { v.foam += dt; if (v.foam >= FOAM_EVERY_S) { v.foam = 0; events.leakFoam(s.pos, v.leaks.leaks); } }
    const f = v.fire.step(dt, s.damage.fires?.length ?? (s.damage.fire > 0 ? 1 : 0), FIRE_STACK, true);
    if (f === 'shock') { v.shock = true; out.shock = true; }
    if (f === 'lost') out.lost = true;
    if (s.damage.fire <= 0) v.shock = false;
    return out;
  }
  /** A boat of mine's step: her leaks plugged at her order by her Carpenter's worth. */
  function stepBoat(st, dt, { order = CREW_ORDERS.stand, hands = 0, plug = 1 } = {}) {
    const out = { founder: false, shock: false, lost: false };
    if (!on || !st) return out;
    const v = boat(st);
    v.sail.step(dt);
    const struck = st.damage.state === SHIP_STATES.wrecked;
    if (v.leaks.step(dt, { hands, order: v.shock ? CREW_ORDERS.guns : order, plug, struck }) === 'founder' && !struck) out.founder = true;
    const f = v.fire.step(dt, st.damage.fires?.length ?? (st.damage.fire > 0 ? 1 : 0), FIRE_STACK, true);
    if (f === 'shock') { v.shock = true; out.shock = true; }
    if (f === 'lost') out.lost = true;
    if (st.damage.fire <= 0) v.shock = false;
    return out;
  }
  const depthK = (who) => (on && who ? (who.ship ? vessel(who) : boat(who)).leaks.depthK() : 0);
  const leaksOf = (who) => (on && who ? (who.ship ? vessel(who) : boat(who)).leaks.wire() : null);

  // ── the HUD's words ──
  const hudShip = (st) => {
    if (!on || !st) return null;
    const v = boat(st);
    return { sailState: v.sail.state, sailLabel: stateOf(v.sail.state).label, sailTo: v.sail.to, canvas: v.sail.canvasNow(true), leaks: v.leaks.wire(), shock: v.shock };
  };
  const gage = (myPos, herPos, wind) => (on && myPos && herPos ? weatherGage(myPos, herPos, wind) : null);
  const gageWord = (g) => (g ? GAGE_WORDS[g]?.() ?? null : null);
  /** The aim's room under the heel: 'heeled' when the solution asks more elevation than the battery has. */
  const aimRoom = (side, heel, gunKey, elevation) => {
    if (!on) return null;
    const gun = GUNS[gunKey] ?? gunRowOf(gunKey);
    if (!gun) return null;
    const room = elevationRoom(side, heel, gun, true);
    return cannotElevate(elevation, room) ? 'heeled' : null;
  };

  // ── boarding ──
  const prepare = (range, relSpeed, herState, nimble = false) => (on ? prepareToBoard({ range, relSpeed, herState, nimble, on: true }) : null);
  const won = (tally, faction, temper) => (on ? boardingWonV2(tally, { faction, temper: temper ?? TEMPERS.bold, on: true }) : null);
  const card = (theirs, ours) => (on ? fightCard(theirs, ours) : null);
  const fallEvent = (worth) => (on && handFallEvent(worth) === MORALE_EVENT.knocked ? 'knocked' : 'handLost');
  const worthOf = (hands, away, morale) => (on ? crewWorthV2(hands, { away: away ?? null, morale, on: true }) : null);

  // ── the prize ──
  const ransomFor = (cls, crown, captainSlain) => (on ? ransomOf(cls, crown, { captainSlain, on: true }) : null);
  const scuttleFor = (cls, seed) => (on ? scuttleOf(cls, seed, true) : null);
  function holdRansom(row, name) {
    if (!row) return null;
    const r = { id: `ransom:${++ransomSeq}`, name, ...row };
    ransoms.push(r);
    return r;
  }
  /** Paid at a harbour office: the row settled, { paid, refused, row }. */
  function settleRansom(id, officeCrown) {
    const i = ransoms.findIndex((r) => r.id === id);
    if (i < 0) return null;
    const row = ransoms[i];
    const r = ransomPaid(row, officeCrown, random);
    ransoms.splice(i, 1);
    return { ...r, row };
  }

  // ── convoys (the owner's addition) and escorts ──
  const laneKindOf = (w) => (w?.ether ? 'deep' : w?.deep ? 'deep' : w?.nearPort ? 'coast' : 'trade');
  /** The director's roll beside its own (navalDirector.js step): a convoy on the lane, or null. */
  function rollConvoy({ rng, laneKind, level, player, seaY, isOpenWater, wind, ring = [650, 1000] }) {
    if (!on || rng() >= CONVOY_CHANCE) return null;
    const spec = convoySpec(laneKind, level, rng, true);
    if (!spec) return null;
    const a = rng() * Math.PI * 2, d = ring[0] + rng() * (ring[1] - ring[0]);
    const pos = [player[0] + Math.sin(a) * d, seaY, player[2] + Math.cos(a) * d];
    const yaw = Math.atan2(player[0] - pos[0], player[2] - pos[2]) + (rng() < 0.5 ? 1 : -1) * (0.6 + rng() * 0.9);
    const merchant = { pos, yaw, sails: 0.6 };
    const ships = [{ classId: spec.merchant.classId, pos, yaw, role: 'merchant' }];
    for (const esc of spec.escorts) {
      const st = convoyStation(esc.station, merchant, wind);
      if (!isOpenWater(st[0], st[2])) continue;
      ships.push({ classId: esc.classId, pos: [st[0], seaY, st[2]], yaw, role: 'escort', station: esc.station });
    }
    if (!ships.every((s) => isOpenWater(s.pos[0], s.pos[2]))) return null;
    return { id: `convoy:${spec.laneKind}:${Math.floor(rng() * 0xffffffff) >>> 0}`, spec, ships };
  }
  function registerConvoy(id, spec, merchantId, escorts) {
    convoys.set(id, { id, spec, merchantId, escorts, engaged: null });
  }
  /** One frame of every convoy's brain: each ship's course and sail told to her captain through `ship.convoy`. */
  function convoysFrame(sea, { wind, contacts }) {
    if (!on) return;
    for (const c of [...convoys.values()]) {
      const m = sea.get(c.merchantId);
      if (!m || m.ship.damage.state === SHIP_STATES.sunk) { convoys.delete(c.id); continue; }
      const escorts = c.escorts.map((x) => ({ ...x, e: sea.get(x.id) })).filter((x) => x.e && x.e.ship.damage.state === SHIP_STATES.afloat);
      const convoy = {
        spec: c.spec, engaged: c.engaged,
        merchant: { pos: m.ship.pos, yaw: m.ship.yaw, speed: m.ship.speed, sails: m.ship.sails, course: m.ship.course ? Math.atan2(m.ship.course[0] - m.ship.pos[0], m.ship.course[1] - m.ship.pos[2]) : null },
        escorts: escorts.map((x) => ({ pos: x.e.ship.pos, yaw: x.e.ship.yaw, speed: x.e.ship.speed, station: x.station, mode: x.e.ship.mode })),
      };
      const o = convoyOrders(convoy, { contacts: contacts.filter((k) => k.id !== c.merchantId && !c.escorts.some((x) => x.id === k.id)), wind, odds: 1, temper: m.ship.temper ?? TEMPERS.wary });
      c.engaged = convoy.engaged;
      if (m.ship.damage.state === SHIP_STATES.afloat && m.ship.mode === 'cruise') m.ship.convoy = { mode: o.merchant.mode, yaw: o.merchant.yaw, want: [m.ship.pos[0] + Math.sin(o.merchant.yaw) * 200, m.ship.pos[2] + Math.cos(o.merchant.yaw) * 200], sails: o.merchant.sails };
      escorts.forEach((x, i) => { if (x.e.ship.mode === 'cruise') x.e.ship.convoy = o.escorts[i]; });
    }
  }
  /** The Fleet's Summon with `escort`: the ledger ship's spec under the captains' brain, `owner` me. */
  function escortSpec(rec, owner) {
    const s = escortSummon(rec, owner);
    const cls = SHIP_CLASSES.find((c) => c.faction === 'navy' && c.hull === rec.hull) ?? SHIP_CLASSES.find((c) => c.hull === rec.hull) ?? SHIP_CLASSES.find((c) => c.id === 'navyCutter');
    return cls ? { ...s, classId: cls.id, i: escortSeq++ } : null;
  }
  /** One frame of my escorts' brains: station on my boat, the hoist standing, the nearest enemy. */
  function escortsFrame(entries, leader, { enemy = null, now = 0 }) {
    if (!on || !leader) return;
    const n = entries.length;
    entries.forEach((e, i) => {
      if (e.ship.damage.state !== SHIP_STATES.afloat || e.ship.mode !== 'cruise') return;
      e.ship.convoy = escortOrders({ pos: e.ship.pos, i, n }, leader, { signal: hoist.standing(now), enemy });
    });
  }

  const snapshot = () => ({ ransoms: ransoms.map((r) => ({ ...r })), hoist: hoist.signal });
  const restore = (r) => { ransoms = Array.isArray(r?.ransoms) ? r.ransoms.filter((x) => x && typeof x === 'object').map((x) => ({ ...x })) : []; ransomSeq = ransoms.length; };
  const rig = (cls, variant) => (on ? rigOf(cls, true, variant) : null);
  function rigPoseOf(names, { sailState = 'full', apparentWind = 0, apparentSpeed = 1, heel = 0, roll = 0, sailShare = 1 } = {}) {
    if (!on) return null;
    const rig = readRig(Array.isArray(names) ? names.filter((n) => typeof n === 'string' && n) : []);
    return rigPose(rig, { sailState, apparentWind, apparentSpeed, heel, roll, damage: rigDamageOf(rig, sailShare, true), on: true });
  }

  return {
    beginFrame, get on() { return on; }, events, hoist, convoys,
    boat, vessel, wayK, turnK, ladder, sync, hit, raked, canvasStrikes, stepVessel, stepBoat, depthK, leaksOf,
    hudShip, gage, gageWord, aimRoom, GAGE, WATERLINE_BAND,
    prepare, won, card, fallEvent, worthOf,
    ransomFor, scuttleFor, holdRansom, settleRansom, ransoms: () => ransoms.map((r) => ({ ...r })),
    laneKindOf, rollConvoy, registerConvoy, convoysFrame, escortSpec, escortsFrame, rig, rigPoseOf,
    canvasShare, snapshot, restore, boatSnapshot, boatRestore, officeRows, take, payShares, buyRations, articlesFor,
  };
}
