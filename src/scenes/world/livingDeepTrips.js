// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the living world's journeys - the hideouts near, the trips of a town and the road's news, the visits and the visitors, the carried word and its slices, the lanes and the sailors, the crews ashore, the divers in the deep and the remains (the world.js split, WORLD-SPLIT section 3).
// makeLivingDeepTrips(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { maskMapId } from '../../systems/travel/travelPorts.js';
import { livingWorldOn } from '../../systems/livingWorld/livingSwitch.js';
import { diversAt, divesIn, NEWS_DAYS, newsOf, paceScale, placeCycle, setsOut, townTrips, TRIP_REACH_PX, awayOf as tripAwayOf, visitorsOf as tripVisitorsOf, fallenIn, INN_TYPE, innGuestsOf, placeName } from '../../systems/livingWorld/trips.js';
import { turnKey } from '../../systems/livingWorld/lives.js';
import { berthOf, crewsAshore, portPackets, sailorAt } from '../../systems/livingWorld/portCrews.js';
import { clearedOf as deepClearedOf, routeOf as deepRouteOf, DIVE_CLEAR_MIN, stopOfMinute } from '../../systems/livingWorld/deepRoute.js';
import { createDungeonDivers } from '../dungeonDivers.js';
import { createDeepRemains, apartOf as deepRemainsApartOf } from '../livingWorld/deepRemains.js';
import { PERSON_MOVE_SPEED } from '../../characters/mobile/mobilePerson.js';
import { ChoiceWindow } from '../../ui/talkWindow.js';
import { skyMinutes } from '../../systems/worldTick.js';
import { amGroupRollOwner } from '../../systems/campEncounters.js';
import { LANE_DWELL_S, laneWay, packetAt, packetsAt } from '../../systems/naval/seaLanes.js';
import { livingFoeWord, livingRemainsLay } from './living.js';

export function makeLivingDeepTrips(cx) {
  const { livingBaseRate, livingCycleOf, livingDied, livingDungeonsIndex, livingMemoFresh, livingPlaceOf, livingScale, livingSlay, livingTownOfId, livingTownsIndex, livingTurnsFresh, mapDict, maps, params } = cx;

  const livingRouts = () => cx.livingRelations.turns().routed;
  /** The hideouts about native (`x`, `z`): of the regions of the towns within eight pixels. */
  const livingHideoutsNear = (x, z) => {
    const px = Math.floor(x / 32768), py = 499 - Math.floor(z / 32768);
    const regions = new Set(cx.livingTripWorld.townsNear(px, py, 8).map((t) => t.region | 0));
    return [...regions].flatMap((r) => cx.livingHideoutsOf(r));
  };

  const livingCovered = (c) => { if (c === undefined) cx._livingCoverPending = true; return !!c; };

  const livingTripsOf = (town, day) => {
    livingMemoFresh();   // a new network, new ways
    livingTurnsFresh();
    livingWordFresh();   // LW16: the town's news kept with the roads
    const o = { mpm: PERSON_MOVE_SPEED / livingBaseRate(), memo: cx._livingTripMemo };
    const noon = day * 1440 + 240 + 720;
    const trips = townTrips(town, noon, cx.livingTripWorld, o);
    const roadVisitors = tripVisitorsOf(town, day, cx.livingTripWorld, o);
    const guests = town.type === INN_TYPE ? innGuestsOf(town, day, cx.livingTripWorld, o) : [];   // LW9: the inn on the road's guests
    if (trips === undefined || roadVisitors === undefined || guests === undefined) return undefined;
    const visitors = roadVisitors.concat(guests.filter((g) => !roadVisitors.some((v) => v.res.id === g.res.id)));
    // LW4: who holds each traveller's place today (a holder the road takes with no road to meet it on is gone abroad,
    // the whole cycle), and each one's away windows by their own id
    const roster = cx.livingTripWorld.rosterOf(town);
    const scale = paceScale(o.mpm);
    const holders = new Map(), away = new Map();
    for (const res of roster) {
      const k = placeCycle(res, roster, day, scale);
      const pl = livingPlaceOf(res, k);
      const h = pl.holder && pl.dies && setsOut(pl.holder, town, k, cx.livingTripWorld, o) === false ? null : pl.holder;
      holders.set(res.id, h);
      if (!h) continue;
      const w = tripAwayOf(h, trips);
      if (w.length) away.set(h.id, w);
    }
    // LW4: the town's news of the road - its own parties' troubles of the last days, each known once they were home
    const { told, news } = livingRoadNewsAt(town, noon, o);
    // the towns of its road - where its people's trips of these days were bound - for its talk's {place}
    const places = [...new Set([...trips, ...told].map((tr) => placeName(tr.to)).filter(Boolean))].sort();   // AUDIT LW-II E7: never "the wild" (a hunter's: no town)
    return { away, visitors, holders, news, places };
  };
  /** LW4: a town's news of the road at minute `t` - its own parties' troubles of the last NEWS_DAYS days, each known once
   *  they were home (trips.js newsOf); LW7 a fight the player turned (`helped`); LW12 a band by its name. */
  const livingRoadNewsAt = (town, t, o) => {
    const noon = Math.floor((t - 240) / 1440) * 1440 + 240 + 720;
    const k = `${town.mapId >>> 0}:${noon}`;
    let told = cx._livingToldKept.get(k);
    if (!told) {
      told = [];
      let whole = true;
      for (let d = 0; d <= NEWS_DAYS; d++) { const tr = townTrips(town, noon - d * 1440, cx.livingTripWorld, o); if (tr) told.push(...tr); else whole = false; }
      if (whole) { if (cx._livingToldKept.size > 2000) cx._livingToldKept.clear(); cx._livingToldKept.set(k, told); }   // LW16: kept while the roads' memo stands
    }
    const won = cx.livingRelations.turns().won;
    return { told, whole: cx._livingToldKept.get(k) === told, news: newsOf(told, t).map((n) => ({ ...n, foe: n.band ?? (n.foe != null ? livingFoeWord(n.foe, 2) : ''), helped: won.has(n.enc) })) };   // AUDIT LW-II B4: whether every day of it was read
  };
  /**
   * LW16: THE WORD CARRIED - THE VISITS a town has had these NEWS_DAYS days (carried.js carriedNews' `visits`): each
   * party come in from a town about, where from, when it came in and set out, its town's news of the road when it set
   * out, and a courier's (`relay`, when `relay` is asked) the visits its own town had had by then - one hop, never two.
   * A generator, worked a slice a frame (`livingCarriedStep`): the towns about, cold, cost tens of milliseconds.
   * @param {any} town @param {number} day @param {any} o @param {boolean} relay
   */
  function* livingVisitsGen(town, day, o, relay) {
    /** @type {any[] & { partial?: boolean }} */
    const out = [];
    const seen = new Set();
    for (let d = 0; d <= NEWS_DAYS; d++) {
      // the towns about read a town a slice (townTrips keeps each day's: the visitors' read after them is the book's)
      const noon = (day - d) * 1440 + 240 + 720;
      for (const near of cx.livingTripWorld.townsNear(town.px ?? 0, town.py ?? 0, TRIP_REACH_PX)) { if (townTrips(near, noon, cx.livingTripWorld, o) === undefined) out.partial = true; yield; }
      const vs = livingVisitorsCached(town, day - d, o);
      if (vs === undefined) out.partial = true;   // a way still asked: the word worked again later
      yield;
      for (const v of vs ?? []) {
        const tr = v.trip;
        if (!tr?.from || seen.has(tr.id)) continue;
        seen.add(tr.id);
        const courier = tr.party.some((m) => m.job === 'courier');
        const from = { mapId: tr.from.mapId, region: tr.from.region, name: tr.from.name ?? '' };
        const heard = relay && courier ? yield* livingVisitsGen(tr.from, Math.floor((tr.outT0 - 240) / 1440), o, false) : [];
        if (heard.partial) out.partial = true;
        const fromNoon = Math.floor((tr.outT0 - 240) / 1440) * 1440 + 240 + 720;
        for (let b = 0; b <= NEWS_DAYS; b++) { townTrips(tr.from, fromNoon - b * 1440, cx.livingTripWorld, o); yield; }   // its town's news, a day a slice
        const said = livingRoadNewsAt(tr.from, tr.outT0, o);
        if (!said.whole) out.partial = true;   // AUDIT LW-II B4: a day of its town's news still asked - the word worked again
        out.push({ id: tr.id, from, inT: tr.outT1, outT0: tr.outT0, courier, news: said.news, ...(heard.length ? { relay: heard } : {}) });
        yield;
      }
    }
    return out;
  }

  const livingVisitorsCached = (town, day, o) => {
    const k = `${town.mapId >>> 0}:${day}`;
    if (cx._livingVisitorsKept.has(k)) return cx._livingVisitorsKept.get(k);
    const vs = tripVisitorsOf(town, day, cx.livingTripWorld, o);
    if (vs !== undefined) { if (cx._livingVisitorsKept.size > 2000) cx._livingVisitorsKept.clear(); cx._livingVisitorsKept.set(k, vs); }   // a way still asked: asked again
    return vs;
  };

  /** LW16: the visits a town's word carries on `day` - null while they are worked (the town tells its own meanwhile). */
  const livingCarriedOf = (town, day) => {
    livingWordFresh();
    const k = `${town.mapId >>> 0}:${day}`;
    let e = cx._livingCarried.get(k);
    if (e?.visits?.partial && performance.now() - e.at > LIVING_CARRIED_RETRY_MS) e = null;   // a way asked then: again, now
    if (!e) {
      if (cx._livingCarried.size > 16) { for (const x of cx._livingCarried.values()) if (x.visits) cx._livingCarriedLast.set(x.map, x.visits); cx._livingCarried.clear(); }
      const was = cx._livingCarried.get(k)?.visits;
      if (was) cx._livingCarriedLast.set(town.mapId >>> 0, was);
      e = { gen: livingVisitsGen(town, day, { mpm: PERSON_MOVE_SPEED / livingBaseRate(), memo: cx._livingTripMemo }, true), visits: null, at: 0, map: town.mapId >>> 0 };
      cx._livingCarried.set(k, e);
    }
    // AUDIT LW-II B11: while it is worked again (a way asked then, a turn of fate, a new day) the town tells the word it
    // had - its strangers' regard and words never blink out for the frames the working takes
    return e.visits ?? cx._livingCarriedLast.get(town.mapId >>> 0) ?? null;
  };

  /** LW16: how long a word worked while a way was still asked stands before it is worked again (real ms). */
  const LIVING_CARRIED_RETRY_MS = 5000;
  /** LW16: the kept word made again with the roads (a new network, a turn of fate, another character's record). */
  let _livingWordV = null;
  const livingWordFresh = () => {
    livingMemoFresh();
    livingTurnsFresh();
    const v = `${cx.livingWays.generation}|${cx.livingRelations.turnsVersion()}`;
    if (_livingWordV === v && _livingWordRel === cx.livingRelations) return;
    if (_livingWordRel !== cx.livingRelations) cx._livingCarriedLast.clear();   // another character's record: nothing of the last's
    else for (const x of cx._livingCarried.values()) if (x.visits) cx._livingCarriedLast.set(x.map, x.visits);
    _livingWordV = v; _livingWordRel = cx.livingRelations;
    cx._livingCarried.clear(); cx._livingVisitorsKept.clear(); cx._livingToldKept.clear();
  };
  let _livingWordRel = null;

  /** LW16: the carried word worked for at most `budgetMs` of a frame. @param {number} budgetMs */
  const livingCarriedStep = (budgetMs) => {
    const t0 = performance.now();
    for (const e of cx._livingCarried.values()) {
      while (!e.visits) {
        if (performance.now() - t0 >= budgetMs) return;
        let r;
        try { r = e.gen.next(); } catch (err) { console.warn('[living] the carried word', /** @type {any} */ (err)?.message ?? err); r = { done: true, value: null }; }   // AUDIT LW-II B13: a throw wedged the slice for good
        if (r.done) { e.visits = r.value ?? Object.assign([], { partial: true }); e.at = performance.now(); cx._livingCarriedLast.set(e.map, e.visits); }   // AUDIT LW-II-2 W7: the town's last word, the next day's told it until its own is done
      }
    }
  };

  const _livingLaneCounts = new Map();
  const livingLaneWay = (lane) => { let way = cx._laneWays.get(lane.key); if (way === undefined) { way = laneWay(lane, cx.laneOpen, cx.laneOpenNative); cx._laneWays.set(lane.key, way); } return way; };
  const livingLaneCount = (lane) => {
    let n = _livingLaneCounts.get(lane.key);
    if (n === undefined) { const way = livingLaneWay(lane); n = way ? packetsAt(lane, way, 0).length : 0; _livingLaneCounts.set(lane.key, n); }
    return n;
  };
  const livingPacketAt = (b) => { const way = livingLaneWay(b.lane); return way ? packetAt(b.lane, way, cx.raidNowMs(), b.k, b.count) : null; };
  const livingSailing = () => !!cx.naval?.enabled && !!mapDict;
  let _livingTownByPort = null;
  const livingTownOfPort = (portId) => {
    if (!_livingTownByPort) { _livingTownByPort = new Map(); for (const t of livingTownsIndex().values()) if (t.port) _livingTownByPort.set(maskMapId(t.mapId), t); }
    return _livingTownByPort.get(portId) ?? null;
  };
  const livingSailorsOf = (portId) => {
    const town = livingTownOfPort(portId);
    return town ? cx.livingTripWorld.rosterOf(town).filter((r) => r.job === 'sailor') : [];
  };

  const _livingBerths = new Map();
  /** Where one of a port's sailors is now ('home', 'sea', 'abroad'), null for anyone else or the ships not sailing. */
  const livingAshore = (town, res) => {
    if ((typeof cx._lanesReady !== 'undefined' && !cx._lanesReady) || res.job !== 'sailor' || res.town !== town?.mapId || !town?.port || !livingSailing()) return null;   // its own sailors: a visiting crew is the crews' own
    const portId = maskMapId(town.mapId);
    let book = _livingBerths.get(portId);
    if (!book) { book = { packets: portPackets(cx.laneNet(), portId, livingLaneCount), sailors: livingSailorsOf(portId) }; _livingBerths.set(portId, book); }
    return sailorAt(berthOf(res, book.sailors, book.packets), portId, livingPacketAt).at;
  };
  /** The hands of the packets lying at a port from elsewhere, each ashore from her making fast to her sailing (the
   *  clock's minutes, at its rate now). */
  const livingCrews = (town) => {
    if ((typeof cx._lanesReady !== 'undefined' && !cx._lanesReady) || !town?.port || !livingSailing()) return [];   // II
    const nowS = cx.raidNowMs() / 1000, t = skyMinutes(), rate = livingBaseRate();
    const day = Math.floor((t - 240) / 1440);
    return crewsAshore(maskMapId(town.mapId), cx.laneNet(), livingLaneCount, livingPacketAt, livingSailorsOf).flatMap((c) => {
      const res = livingPlaceOf(c.res, livingCycleOf(c.res, day)).holder;   // LW7: the place's holder now - a newcomer after a death, none while it stands empty
      return res ? [{ res: res.id === c.res.id ? c.res : res, berth: c.berth, inT: t - Math.max(0, nowS - (c.until - LANE_DWELL_S)) * rate, outT: t + Math.max(0, c.until - nowS) * rate }] : [];
    });
  };
  /** LW4: the character's turn key of a traveller's place on a trip - the place's (the census roster's slot) of the
   *  trip's cycle. The roads' fights, the divers met and (LW6b) the remains in the deep read it. */
  const livingTripTurnKey = (res, trip) => {
    const town = livingTownOfId(res.town);
    const roster = town ? cx.livingTripWorld.rosterOf(town) : [];
    const place = roster.find((r) => r.slot === res.slot) ?? res;
    return turnKey(place, placeCycle(place, roster, Math.floor(trip.outT0 / 1440), livingScale()));
  };

  const livingDungeonHere = () => {
    const loc = cx.modes?.dungeonCtx?.abyss?.location?.();   // LW-FIX1: the dungeon's summary is its abyss seam's (DungeonSummary.LocationData) - it has no `location` of its own
    if (!loc) return null;
    const row = maps.getLocation(loc.regionIndex, loc.locationIndex);
    livingDungeonsIndex();
    return row?.mapTableData ? cx._livingDungeonById.get(row.mapTableData.mapId >>> 0) ?? null : null;
  };
  // The dive's route over this dungeon's stops (the pool's own, in a company's order:
  // systems/livingWorld/deepRoute.js), kept by trip for the pool; the stops a dive left within DIVE_CLEAR_MIN, read
  // at the dungeon's build (the modes host's `deepCleared`).
  let _deepRoutes = new Map(), _deepRoutesPool = null;
  const livingDeepRoute = (trip) => {
    const d = cx._dungeonPool();
    const stops = d?.deepStops?.() ?? [];
    if (!stops.length || !trip?.dive) return null;
    if (_deepRoutesPool !== d) { _deepRoutes = new Map(); _deepRoutesPool = d; }
    let r = _deepRoutes.get(trip.id);
    if (r === undefined) { const e = d.deepEntry?.(); r = deepRouteOf(stops, e ? { x: e.x, y: e.y, z: e.z } : { x: stops[0].x, z: stops[0].z }, trip); _deepRoutes.set(trip.id, r); }   // the door's floor too (deepRoute.js yOf)
    return r;
  };
  const livingDeepCleared = (loc, stops, entry) => {
    // AUDIT LW-II D5: online none - a room's dungeon is the room's (its stream says which foe is dead and what a pile
    // holds), and a read at each reader's own build minute over its own book (cold, it has the ways still to ask) cannot
    // promise every reader the same set: the authority's dead reached a joiner as kit-rolled corpses, a joiner's were
    // stood up again by the stream with their packs emptied
    if (!livingWorldOn() || params.has('online') || !stops?.length || !loc?.mapTableData) return null;
    // AUDIT LW-II-2 D7: nor the Ocean Holes abyss - a CLONE of its template (cloneDungeon keeps the template's map table;
    // RenameDungeon writes the abyss's own id only once the build stands), so its dives were the template's. The build's
    // one mark is the mod's own word on its loot (ShouldUpgradeLoot: the abyss building, bound, or a Recall landing in it)
    if (cx.ohAbyss?.shouldUpgradeLoot()) return null;
    livingDungeonsIndex();
    const here = cx._livingDungeonById.get(loc.mapTableData.mapId >>> 0);
    if (!here) return null;
    const tBuild = skyMinutes();
    const from = entry ? { x: entry.x, y: entry.y, z: entry.z } : { x: stops[0].x, z: stops[0].z };   // the way out's last leg at the door's own floor
    const dives = divesIn(here, tBuild - DIVE_CLEAR_MIN, tBuild, cx.livingTripWorld, { mpm: PERSON_MOVE_SPEED / livingBaseRate(), memo: cx._livingTripMemo }).dives;
    return deepClearedOf(dives.map((tr) => deepRouteOf(stops, from, tr)), tBuild);
  };
  const livingDiversStep = (now) => {
    const d = cx._dungeonPool();
    if (!d?.spawnLooseFoe || !livingWorldOn()) { if (cx.livingDivers) { cx.livingDivers.clear(); cx.livingDivers = null; } return; }
    if (cx.livingDivers?.pool !== d) {
      cx.livingDivers?.clear();
      cx.livingDivers = Object.assign(createDungeonDivers({
        spawn: (type, feet, o) => d.spawnLooseFoe(type, feet, { yawRad: o.yaw, allied: true, gender: o.gender, level: o.level }),
        remove: (f) => d.removeLooseFoe(f),
        inPool: (f) => d.foes.includes(f),
        leader: () => (cx.playerSpawned ? { feet: [cx.player.pos[0], cx.player.pos[1], cx.player.pos[2]], yaw: cx.cam.yaw } : null),
        spot: (from, dx, dz) => { const q = [from[0], from[1], from[2]]; try { d.collider?.move(q, dx, 0, dz, 1.8); } catch { /* the player's own spot */ } return [q[0], q[1], q[2]]; },
        owner: () => amGroupRollOwner(cx.online?.id ?? null, cx.player.feetAt(), cx.peersNear() ?? [], 200),
        relations: () => cx.livingRelations,
        turnKeyOf: livingTripTurnKey,
        dies: (res, trip) => cx.livingTroubleWorld.dies(res, trip),
        day: () => Math.floor((skyMinutes() - 240) / 1440),
        say: (text) => d.hudSay?.(text),
        door: cx._livingRoadsDoor,
        spawnFoe: (type, feet, o) => d.spawnLooseFoe(type, feet, { yawRad: o.yaw, allied: false, gender: o.gender, level: o.level }),   // LW7b: one who draws on the player
        slay: livingSlay,
        died: livingDied,   // AUDIT-C3: one cut down beside the player died at their side, at that minute
        // met where their route has them, heard at their fight, a choice at their door, a rival to the player's finds
        route: livingDeepRoute,
        floor: (x, y, z) => d.floorAt?.(x, y, z) ?? [x, y, z],
        clearLine: (a, b) => d.clearLine?.(a, b) ?? false,
        ring: (feet) => d.ringAt?.(feet),
        choose: (lines, options) => cx.modes?.dungeonCtx?.showOverlay?.(new ChoiceWindow({ lines, options })),
        stopPile: (key) => d.stopPile?.(key) ?? null,
      }), { pool: d });
      cx._livingDiversAt = -Infinity;
    }
    if (now - cx._livingDiversAt >= 1000) {
      cx._livingDiversAt = now;
      const here = livingDungeonHere();
      livingTurnsFresh();   // LW-FIX1: the books fresh below too
      livingMemoFresh();   // AUDIT-B8
      cx._livingDiversList = here ? diversAt(here, skyMinutes(), cx.livingTripWorld, { mpm: PERSON_MOVE_SPEED / livingBaseRate(), memo: cx._livingTripMemo }).divers : [];
    }
    cx.livingDivers.frame(cx._livingDiversList, skyMinutes());
  };

  const livingRemainsStep = (now) => {
    const d = cx._dungeonPool();
    if (!d?.layRemains || !livingWorldOn()) { if (cx.livingRemains) { cx.livingRemains.clear(); cx.livingRemains = null; } return; }
    if (cx.livingRemains?.pool !== d) {
      cx.livingRemains?.clear();
      cx._livingRemainsPlace.clear();
      cx.livingRemains = Object.assign(createDeepRemains({
        spots: () => d.restingSpots(),
        laid: (key) => cx.livingRelations.turns().laid.has(key),
        mark: (key) => cx.livingRelations.turn('laid', key),
        lay: (res, feet, key) => livingRemainsLay(d, res, feet, key),
        pileOf: (key) => d.remainsPile?.(key) ?? null,   // a pile a load restored, found again
        there: (feet) => d.pileNear(feet, 0.6),
        count: (pile) => pile?.items?.length ?? 0,   // taken from - spent
        feet: () => (cx.playerSpawned ? [cx.player.pos[0], cx.player.pos[1], cx.player.pos[2]] : null),
        say: (text) => d.hudSay?.(text),
        townName: (res) => livingTownOfId(res.town)?.name ?? '',
        // where the dice's end fell - the stop on the dive's route its minute reaches, on its floor
        placeOf: (r) => {   // AUDIT LW-II D9: kept by the remains' key (the floor's five rays once, not each beat)
          if (cx._livingRemainsPlace.has(r.key)) return cx._livingRemainsPlace.get(r.key);
          const s = stopOfMinute(livingDeepRoute(r.trip), r.t);
          const at = s ? d.floorAt?.(s.x, s.y, s.z) ?? null : null;
          // AUDIT LW-II-2 D6: one dive's fallen share its minute, so its stop - each a pace apart (deepRemains.js apartOf),
          // walked out from the stop's floor as the divers' own `spot` is (never into a wall)
          const dx = at ? deepRemainsApartOf(r) : 0;
          if (dx) { try { d.collider?.move(at, dx, 0, 0, 1.8); } catch { /* the stop's own floor */ } }
          if (cx._livingRemainsPlace.size > 256) cx._livingRemainsPlace.clear();
          cx._livingRemainsPlace.set(r.key, at);
          return at;
        },
      }), { pool: d });
      cx._livingRemainsAt = -Infinity;
    }
    if (now - cx._livingRemainsAt >= 1000) {
      cx._livingRemainsAt = now;
      const here = livingDungeonHere();
      livingTurnsFresh();   // LW-FIX1: a turn made below (a diver slain) makes the books again here as in the street
      livingMemoFresh();   // AUDIT-B8
      const turns = cx.livingRelations.turns();
      cx._livingRemainsList = here ? fallenIn(here, skyMinutes(), cx.livingTripWorld, { mpm: PERSON_MOVE_SPEED / livingBaseRate(), memo: cx._livingTripMemo }).remains.filter((r) => {
        const key = livingTripTurnKey(r.res, r.trip);
        return !turns.fallen.has(key) && !turns.spared.has(key) && !turns.slain.has(key) && !turns.died.has(key) && !cx.livingDivers?.stood(r.trip.id, r.res.id);   // LW-FIX1: and the player's own dead (the pool's corpses)
      }) : [];
    }
    cx.livingRemains.frame(cx._livingRemainsList);
  };

  return { livingRouts, livingHideoutsNear, livingCovered, livingTripsOf, livingCarriedOf, livingCarriedStep, livingLaneWay, livingTownOfPort, livingAshore, livingCrews, livingTripTurnKey, livingDeepCleared, livingDiversStep, livingRemainsStep };
}
