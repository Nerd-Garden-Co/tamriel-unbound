// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the living street and the roads - the standing horses, the street's and the crews' people, the family's bodies, the indoors' step, the arms and the flats, the travellers and the caravans, the patrons read and named, the road's slain and caught, the bands' chests and the hideouts' host, the roads' host (the world.js split, WORLD-SPLIT section 3).
// makeLivingDeepStreet(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { REGION_RACES } from '../../formats/mapsFile.js';
import { LivingTown } from '../../systems/livingWorld/livingTown.js';
import { livingWorldOn } from '../../systems/livingWorld/livingSwitch.js';
import { knownCriminal } from '../../systems/standing.js';
import { turnKey } from '../../systems/livingWorld/lives.js';
import { createLivingRoads } from '../livingWorld/livingRoads.js';
import { createRoadTeams } from '../../world/road/roadTeams.js';
import { createCaravanHost, travellerOf, tripOfId } from '../caravanHost.js';
import { BAND_KEEP_M, bandChest, createHideouts } from '../hideouts.js';
import { patronWords } from '../../systems/livingWorld/patrons.js';
import { outlawBandAt } from '../../systems/livingWorld/outlaws.js';
import { stockShopShelf } from '../../systems/shopStock.js';
import { partyAt as livingPartyAt, townTrips as tripsOfTown } from '../../systems/livingWorld/trips.js';
import { createRoadFights, LIVE_M } from '../roadFights.js';
import { createRoadStands, FIGHT_NEAR_M } from '../roadStands.js';
import { PATROL_HALT_LINES } from '../../systems/livingWorld/lines.js';
import { lwSeed, lwRng, textSeed } from '../../systems/livingWorld/seed.js';
import { goldStack, addGoldPieces } from '../../systems/inventory.js';
import { createLivingIndoors } from '../livingWorld/livingIndoors.js';
import { classLookOf, createTravellerSprites } from '../../world/travellerSprites.js';
import { PERSON_MOVE_SPEED } from '../../characters/mobile/mobilePerson.js';
import { ChoiceWindow } from '../../ui/talkWindow.js';
import { advanceOwnMinutes, ownMinutes, skyMinutes, trustedWorldMinutes } from '../../systems/worldTick.js';
import { tallyCrimeGuildRequirements } from '../../systems/crimeGuilds.js';
import { areEnemiesNearby } from '../../systems/encounters.js';
import { amGroupRollOwner } from '../../systems/campEncounters.js';
import { mwViewHorseRig } from '../../player/mwView.js';
import { inventoryDoorReady } from '../../ui/inventoryDoor.js';
import { CONTAINER_IMAGES } from '../../ui/targetIconPanel.js';
import { isFamilyRes } from '../../systems/legacy/household.js';
import { fetchBytes } from '../shared.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { skyClassicMinutes } from '../../net/skyLaw.js';
import { RemotePlayers } from '../../net/remotePlayers.js';
import { BODY_BUILD_GATE, PeerBodies } from '../../net/peer/peerBodies.js';
import { createFamilyBodies, familyRoomSprites } from '../../world/familyBodies.js';
import { figureLook, personActor, personLook } from '../../characters/peopleBodies.js';
import { staticNpcData } from '../../characters/staticNpc.js';
import { morrowindDataCount, morrowindDataGeneration } from '../dataSource.js';
import { lowerRepForCrime } from '../../systems/court.js';
import { BUILDING_TYPES as TALK_BUILDING_TYPES } from '../../world/buildingNames.js';
import { tradeFrozenText } from '../../net/staffGlyph.js';
import { TREASURE_PILE_ARCHIVE } from '../../world/underwater/underwaterLoot.js';
import { localizedText } from '../../systems/textManager.js';
import { livingFoeWord } from './living.js';
import { crewFlatDrawn } from './sailing.js';

export function makeLivingDeepStreet(cx) {
  const { CANNOT_TRAVEL_ENEMIES_TEXT, _questRegionIndex, csaOn, hccThreats, livingBaseRate, livingCycleOf, livingDeadAt, livingDied, livingHideoutsNear, livingRouts, livingSlay, livingTownOfId, livingTripTurnKey, maps, marketBook, navalHostileNear, palette, params, playerAfloat, playerTravelPixel, renderer, voice } = cx;

  /** The street's frame ends the standing horses after its people are drawn and before its flats: the Stables' offered
   *  (the town's were in the pixel walk), the cut made, the horses drawn in a bind of their own. A function of the host's,
   *  not a statement of the frame's (PERF-V8). */
  function standingHorsesFrame(canvas, proj, view, eye, dt) {
    if (cx.merchantYards && cx._mode() === 'exterior') cx.merchantYards.offerHorses(cx.standingHorses);   // the Stables' horses (their flats ride livePersonBatches)
    if (cx.standingHorses.end(dt, { proj, view })) cx.standingHorses.draw(canvas, { eye, proj, view });
  }
  const offerStreetPerson = (a, b) => cx.streetPeople.offer(a, b);   // AUDIT MW-NPC II P1: the yards' keepers offered on it
  let _crewEye = [0, 0, 0], _crewDt = 0;   // the frame's eye and clock, set before the crews are walked
  const offerCrewPerson = (f, b) => {
    const look = b.conceal ? null : figureLook(f, cx.yardFigureCtx);
    if (look) cx.streetPeople.offer(personActor(f, look, b.origin, _crewEye, _crewDt), b);
    else b.castOnly = false;
  };
  /** The street's frame offers the crews (`on` - the people lane's frame is up), before the lane draws. A function of the
   *  host's, not a statement of the frame's (PERF-V8: the frame's bytecode keeps its quarter under V8's ceiling). */
  function offerCrews(eye, dt, on) {
    if (!csaOn() || cx._mode() !== 'exterior') return;
    _crewEye = eye; _crewDt = dt;
    cx.csa.people(on ? offerCrewPerson : crewFlatDrawn);
  }

  const streetLook = (pn) => {
    if (pn._mwLook !== undefined) return pn._mwLook;
    const dict = cx._questStore()?.dict ?? null;
    if (!dict) return null;   // never before the faction table: asked again
    return personLook(pn, staticNpcData(pn, { getFaction: (id) => dict.get(id) ?? null, raceOfCurrentRegion: () => REGION_RACES[_questRegionIndex()] + 1 }), dict.get(pn.factionID) ?? null);
  };

  const makeFamilyBodies = () => createFamilyBodies({
    dolls: new RemotePlayers({ renderer, deps: { fetchBytes, palette, getTexture: cx.getTexture, uploadRecordFrame: cx.uploadRecordFrame } }),
    bodies: new PeerBodies({ renderer, enabled: () => morrowindDataCount() > 0, generation: morrowindDataGeneration, collider: () => cx.collider, gate: BODY_BUILD_GATE }),   // on the page's one build queue
  });
  const _livingIndoorsDoor = {
    refuses: (p) => cx.livingIndoors?.town()?.refuses(p) ?? null,
    talked: (p) => cx.livingIndoors?.town()?.talked(p) ?? null,
    caught: (p) => cx.livingIndoors?.caught(p) ?? null,
    toned: (p, taste) => cx.livingIndoors?.town()?.toned(p, taste) ?? null,
    moment: (p) => cx.livingIndoors?.town()?.moment?.(p) ?? null,   // a household at home handed a keepsake
    regardCard: (p) => cx.livingIndoors?.town()?.regardCard?.(p) ?? null,   // AUDIT PLAIN-UI C2: the talk panel's regard, indoors too
  };
  const livingTownOfMap = (mapId) => {
    for (const p of cx.built.values()) if (p.population instanceof LivingTown && (p.population.o.town.mapId >>> 0) === (mapId >>> 0)) return p.population;
    return null;
  };
  const livingIndoorsStep = (dt) => {
    if (!livingWorldOn() || cx._mode() !== 'interior') { if (cx.livingIndoors?.size || cx.livingIndoors?.spots().length) cx.livingIndoors.clear(); return; }   // LW-FIX1: a room with nobody in it let go too (a house asleep) - the next way in sounds it again
    cx.livingIndoors ??= createLivingIndoors({
      sprites: familyRoomSprites(createTravellerSprites({ renderer, getTexture: cx.getTexture, uploadRecordFrame: cx.uploadRecordFrame, living: _livingIndoorsDoor, laneName: 'room' }), (cx.familyRoom ??= makeFamilyBodies()), _livingIndoorsDoor),   // part four: the line in its own body, the rest as before
      building: () => {
        const b = cx.modes?.interiorBuilding;
        const town = b ? livingTownOfMap(b.townMapId ?? 0) : null;
        if (!b || !town) return null;
        // LEGACY-HOME: a house of Project Legacy's family holds the line and no one else - the one played's own included
        if (cx.legacyHost?.isFamilyHouse({ mapId: b.townMapId ?? 0, buildingKey: b.buildingKey })) return { key: b.buildingKey, town, only: isFamilyRes };
        return cx.modes?.interiorCtx?.ownedRoom ? null : { key: b.buildingKey, town };   // AUDIT-E1: never a player's own room
      },
      collider: () => cx.modes?.interiorCollider ?? null,
      floorAt: (x, y, z) => { const d = cx.modes?.interiorCollider?.raycast([x, y, z], [0, -1, 0], 3); return Number.isFinite(d) ? y - d : null; },
      origin: () => cx.modes?.interiorCtx?.landing ?? null,   // the landing of the building's first door - a load made inside, another door, a peer: the room laid out the same
      waysIn: () => cx.modes?.interiorCtx?.waysIn ?? [],   // ...and every door's landing kept clear
      staticFeet: () => (cx.modes?.interiorCtx?.people ?? []).map((p) => [p.x, p.y, p.z]),   // AUDIT LW-ROOMS: every one, at their post at the hour or not
      questFeet: () => cx.modes?.interiorQuestFeet?.() ?? [],   // AUDIT-E7: and the quest's people - AUDIT LW-ROOMS: kept clear when one is placed, the reader's own
      doorsShut: (fn) => ((actions) => (actions?.withDoorsShut ? actions.withDoorsShut(fn) : fn()))(cx.modes?.interiorCtx?.actions),   // AUDIT LW-ROOMS: the room measured as its build hung it
      clock: skyMinutes,
      ready: () => !cx._loading && !cx.modes?.transitioning,
      beds: () => cx.modes?.interiorBeds ?? [],   // LW-LODGE: the tavern's rooms for its lodgers...
      rented: () => cx.modes?.rentedBedHere ?? -1,   // ...but the one the player rents
    });
    cx.livingIndoors.frame(dt, cx.player.pos, cx.cam.yaw, cx.cam.pos);
    voice.tick();
  };
  /** a resident's class sprite for the armed walk - its art loaded into the people's own texture table (the people
   *  pass reads its frames there), null until it is. */
  const _livingClassLoading = new Set();
  const livingArmOf = (res) => {
    const look = classLookOf(res);
    if (!look) return null;
    const tex = cx.personTex.get(look.archive);
    if (!tex) {
      if (!_livingClassLoading.has(look.archive)) { _livingClassLoading.add(look.archive); cx.getTexture(look.archive).then((t) => { if (t) cx.personTex.set(look.archive, t); }).catch(() => {}); }
      return null;
    }
    return { ...look, frameCount: (rec) => tex.getFrameCount(rec), sex: res.sex };
  };
  /** a still picture a resident stands as (an NPC flat - looks.js) - its art loaded into the people's own texture
   *  table as a class's is, and its record's frames; null until it is. */
  const livingFlatOf = (flat) => {
    const tex = cx.personTex.get(flat.archive);
    if (!tex) {
      if (!_livingClassLoading.has(flat.archive)) { _livingClassLoading.add(flat.archive); cx.getTexture(flat.archive).then((t) => { if (t) cx.personTex.set(flat.archive, t); }).catch(() => {}); }
      return null;
    }
    return { archive: flat.archive, record: flat.record, frameCount: Math.max(1, tex.getFrameCount(flat.record)) };
  };

  // LW11: THE CARAVAN'S DOOR - the counter, the deeds and their reports, the hold-up
  // and the escort (scenes/caravanHost.js), on this host's windows, its clock and its character's records
  const livingTripO = () => ({ mpm: PERSON_MOVE_SPEED / livingBaseRate(), memo: cx._livingTripMemo });
  /** A traveller by id (`L<map>.t<slot>`, a newcomer's with its `~<gen>`) - AUDIT LW-II C1: the newcomer minted, as the
   *  lives mint them (the roster holds the census's own alone). */
  const livingTravellerOf = (id) => travellerOf(id, livingTownOfId, cx.livingTripWorld.rosterOf);
  /** AUDIT LW-II C4: the player's own hand struck a resident down by minute `t` (relations.js `slain`, at their place
   *  and cycle) - never one who died beside them, nor one another hand took. */
  const livingSlainAt = (res, t) => {
    const slain = cx.livingRelations.turns().slain;
    if (!slain.size) return false;
    const h = slain.get(turnKey(res, livingCycleOf(res, Math.floor((t - 240) / 1440))));
    return h != null && h.t <= t;
  };
  /** The trip a traveller leads at minute `t` (on the road, or about to set out): their town's trips of the day. */
  const livingTripLedBy = (res, t) => {
    const town = res ? livingTownOfId(res.town) : null;
    return town ? (tripsOfTown(town, t, cx.livingTripWorld, livingTripO()) ?? []).find((tr) => tr.leader?.id === res.id && t < tr.backT1) ?? null : null;
  };

  /** AUDIT LW-II-2 C6/H1: the travel map's refusal of a journey (toggleTravelMap's AreEnemiesNearby, DUEL1's duel, NAV-H's
   *  hostile ship) - travelled on with a caravan refused as every journey is. */
  const livingTravelEnemies = () => cx.duelEnemyNear() || areEnemiesNearby([...cx.cityGuards.guards, ...cx.exteriorFoes.foes]) || navalHostileNear();
  /** LW11: the caravan host's step once a second - in the open world and (AUDIT LW-II C5b) the modal frame's too: an
   *  escort waited out indoors was never asked where its escort was, and paid at the town. */
  const caravanStep = (dt) => { if (livingWorldOn() && (cx._caravanT -= dt) <= 0) { cx._caravanT = 1; caravanHostOf().step(); } };
  const caravanHostOf = () => (cx._caravanHost ??= createCaravanHost({
    relations: () => cx.livingRelations, clock: () => skyMinutes(), day: (t) => Math.floor((t - 240) / 1440), roads: () => cx.livingRoads,
    findTrip: livingTripLedBy,
    tripById: (id, t) => tripOfId(id, t, livingTownOfId, (town, at) => tripsOfTown(town, at, cx.livingTripWorld, livingTripO())),   // AUDIT LW-II C1: undefined while they wait
    resOf: livingTravellerOf, slainAt: livingSlainAt,
    stock: (counter, trip) => stockShopShelf({ buildingType: counter.buildingType, quality: counter.quality }, playerEntity, { rolls: lwRng(textSeed(trip.id), 0x77617265) }),   // 'ware': the same roll all trip
    openTrade: (o) => { if (cx.staffGates().tradeFrozen) { cx.townTalk.say(tradeFrozenText()); return false; } return !!cx.modes?.openRoadTrade?.(o, o.mode ?? 'Buy'); },   // MOD PAGE M4 (S39)
    openLoot: ({ items }) => {
      if (!inventoryDoorReady()) { cx.townTalk.say('Inventory is still loading. Please try again.'); return false; }
      const w = cx.makeInventoryWindow({ loot: { items: () => items, containerImage: () => CONTAINER_IMAGES.Chest, playerOwned: false, stolenFrom: new Set(items) } });   // AUDIT S4: a robbed caravan's goods are its people's - the hold-up is a Theft, each of theirs taken marked as it lands
      if (!w) return false;
      cx.townTalk.showOverlay(w);
      return true;
    },
    choose: (lines, options) => cx.townTalk.showOverlay(new ChoiceWindow({ lines, options })),
    say: (text) => cx.townTalk.say(text),
    regionAt: (x, z) => maps.getRegionIndexAt(Math.floor(x / 32768), 499 - Math.floor(z / 32768)),
    charge: (region, crime) => { lowerRepForCrime(playerEntity, region, crime); tallyCrimeGuildRequirements(playerEntity, false, 1); },
    deadAt: livingDeadAt,
    here: () => (cx.playerSpawned && cx._mode() !== 'dungeon' ? cx.state.worldCoords(cx.walkMode ? cx.player.pos : cx.cam.pos) : null),   // AUDIT LW-II C5b: below, nowhere near a party; indoors at the building (an interior stands at its building's world matrix - a night at the inn the party lodges at is beside it)
    level: () => playerEntity.level ?? 1,
    pay: (gold) => addGoldPieces(playerEntity, gold),
    goldItem: (n) => goldStack(n),
    online: () => params.has('online'),
    // offline the escort travels on with the caravan to its next stop: the one clock moved as a journey moves it, the
    // player set down beside the party (online the world's clock is everyone's - LIVED1). AUDIT LW-II-2 C6/H1: AS A
    // JOURNEY GOES - offered only outdoors with nothing near (`travelFree`: the travel map's IsPlayerInside, then its
    // AreEnemiesNearby, a duel, a hostile ship) and refused here the same; reached inside all the same, out to the open
    // world first, as every teleport here goes (a lodged party's door at an inn moved the open world under the building),
    // and the teleport's failure caught. AUDIT LW-II-2 C7: at its town the party has no place (`stay`) - set down where it last walked
    travelFree: () => cx._mode() === 'exterior' && !livingTravelEnemies(),
    travelWith: (trip, until) => {
      if (params.has('online')) return false;
      if (livingTravelEnemies()) { cx.townTalk.say(localizedText('cannotTravelWithEnemiesNearby', CANNOT_TRAVEL_ENEMIES_TEXT)); return false; }
      if (cx._mode() !== 'exterior') cx.modes?.forceExitToExterior();
      advanceOwnMinutes(Math.max(0, until - skyMinutes()));
      const at = livingPartyAt(trip, Math.min(until, trip.outT1 - 1));
      if (at.x != null) cx.ohTeleportToWorld(/** @type {number} */ (at.x) + 120, /** @type {number} */ (at.z)).catch(() => {});
      return true;
    },
  }));
  // LW15: THE PATRONS DRAWN - the region's public traders and what the
  // service's patrons bought of them (market.js reckonPatrons, its `patrons`), read once each PATRON_READ_S of real time
  // while a living town stands online; each town's LivingTown asks its own (`patronsOf`): the sales told as sky minutes
  // (an online sky day is a real hour), the traders' doors
  const PATRON_READ_S = 600;
  /** AUDIT LW-II-2 W3: a region's read that failed is asked again this soon (real seconds), never a whole PATRON_READ_S on.
   *  PATRON-LOAD: the first retry - each failure in a row doubles it, to PATRON_READ_S: every client's minute was the
   *  service's load at the moment it could least bear it. */
  const PATRON_RETRY_S = 60;

  /** AUDIT LW-II-2 W3/H8: EACH REGION'S LAST READ - its real second, and whether it failed. One clock for every region left
   *  a region crossed into unread up to PATRON_READ_S (four living hours online: no browser, no patron walking in, where a
   *  reader who stood there longer had them), and a region asked while a read was out was dropped (ASYNC NEVER DROPS: it
   *  is remembered, `_livingPatronsWant`, and read once the one out settles). PATRON-LOAD: `fails` the failures in a row.
   *  @type {Map<number, { at: number, failed: boolean, fails: number }>} */
  const _livingPatronsRead = new Map();
  let _livingPatronsV = 0, _livingPatronsBusy = false, _livingPatronsNow = 0;
  /** AUDIT LW-II-2 W3: the region asked while a read was out - read once it settles. @type {number|null} */
  let _livingPatronsWant = null;
  /** AUDIT LW-II-2 W3: a region never read, or read PATRON_READ_S ago (a failed read PATRON_RETRY_S - PATRON-LOAD: doubled
   *  for each failure in a row before it, to PATRON_READ_S), is read now. */
  const livingPatronsDue = (region, nowS) => { const r = _livingPatronsRead.get(region); return !r || nowS - r.at >= (r.failed ? Math.min(PATRON_READ_S, PATRON_RETRY_S * 2 ** (r.fails - 1)) : PATRON_READ_S); };
  /**
   * The region whose traders are read: the one the player stands in, while a living town stands (a built LivingTown)
   * alone. In the wilderness, none: a read there was /vendors and up to PATRON_READ_STATEMENTS of the service's
   * reckoning each PATRON_READ_S, for towns nobody walks.
   */
  const livingPatronsRegion = () => {
    for (const b of cx.built.values()) if (b.population instanceof LivingTown) { const p = playerTravelPixel(); return p ? maps.getRegionIndexAt(p.x, p.y) : null; }
    return null;
  };
  const livingPatronsStep = (nowS, regionOf) => {
    if (!params.has('online') || !marketBook) return;
    _livingPatronsNow = nowS;
    const region = regionOf();
    if (region == null || region < 0 || !livingPatronsDue(region, nowS)) return;
    if (_livingPatronsBusy) { _livingPatronsWant = region; return; }   // AUDIT LW-II-2 W3: read when the one out settles
    livingPatronsRead(region, nowS);
  };
  /** LW15: a region's traders read - AUDIT LW-II-2 W3: marked read now, and failed where the service answered none. */
  const livingPatronsRead = (region, nowS) => {
    _livingPatronsBusy = true;
    const was = _livingPatronsRead.get(region);
    const mark = { at: nowS, failed: false, fails: was?.failed ? was.fails : 0 };   // the failures in a row carried
    _livingPatronsRead.set(region, mark);
    Promise.resolve(marketBook.vendors(region)).then((r) => {
      if (!r?.ok) { mark.failed = true; mark.fails++; return; }
      const rows = r.data?.rows ?? [];
      const byMap = new Map();
      for (const row of rows) {
        if (row.home?.entry !== 'public') continue;
        if (!byMap.has(row.map)) byMap.set(row.map, { told: [], traders: new Set() });
        byMap.get(row.map).traders.add(Number(row.buildingKey));
      }
      for (const p of r.data?.patrons ?? []) {
        const door = p.buildingKey;
        if (!Number.isSafeInteger(door)) continue;
        if (!byMap.has(p.map)) byMap.set(p.map, { told: [], traders: new Set() });
        // AUDIT LW-II B5: the sale's instant is the service's own (its UTC hour and minute) - this machine's offset to the
        // relay is for this machine's clock (Date.now) alone: added, a clock some minutes off moved the sale's day
        byMap.get(p.map).told.push({ door, t: skyClassicMinutes((p.hour * 3600 + p.minute * 60) * 1000), seed: p.seed });
      }
      // AUDIT LW-II B6/B7: each town's word in one order for every reader (the traders by their key - the rows came newest
      // listing first, and a new listing at another trader moved a browser's errand - the sales by their minute), its
      // version moved only when its word did (every read made every town's whole day again); a town of the region read
      // with nothing now (its trader shut, private, sold out) forgets what it had
      for (const [map, e] of byMap) {
        const told = e.told.sort((a, b) => a.t - b.t || a.seed - b.seed || a.door - b.door);
        const traders = [...e.traders].sort((a, b) => a - b);
        const sig = JSON.stringify([told, traders]);
        if (cx._livingPatrons.get(map)?.sig === sig) continue;
        cx._livingPatrons.set(map, { v: ++_livingPatronsV, told, traders, region, sig });
      }
      for (const [map, e] of cx._livingPatrons) if (e.region === region && !byMap.has(map)) cx._livingPatrons.delete(map);
    }).catch(() => { mark.failed = true; mark.fails++; }).finally(() => {
      _livingPatronsBusy = false;
      const want = _livingPatronsWant;   // AUDIT LW-II-2 W3: the region asked while it was out, read now (still due)
      _livingPatronsWant = null;
      if (want != null && livingPatronsDue(want, _livingPatronsNow)) livingPatronsRead(want, _livingPatronsNow);
    });
  };
  /** LW15: who of a town a patron's sale names, for the Vendor page - its LivingTown's dealt resident where the town
   *  stands (AUDIT LW-II B12: the one holding the place the day they come), else a townsperson of it.
   *  @param {{ map: number, seed: number, hour: number, minute: number }} pt */
  const livingPatronName = (pt) => {
    const lt = livingTownOfMap(pt.map);
    const t = skyClassicMinutes((pt.hour * 3600 + pt.minute * 60) * 1000);
    return patronWords(lt ? lt.patronOfSale(pt.seed, t) : null, livingTownOfId(pt.map >>> 0)?.name ?? '');
  };
  /** LW7/LW11: a traveller struck down - the hand's turn, and the road's report of it. */
  const livingRoadSlay = (res, t, seen) => { livingSlay(res, t, seen); caravanHostOf().slain(res, t); };
  /** LW3/LW11: a hand caught in a traveller's purse - their regard, and the road's report; no watch, so no town's crime
   *  (talk.js pickpocket sets one whenever it is handed no target: AUDIT LW-II-2 C15, townTalk puts back the flag that
   *  stood before it - this door cleared it to None, and any crime standing before the pickpocket with it) */
  const livingRoadCaught = (p) => {
    const id = cx.livingRoads?.caught(p) ?? null;
    if (p?.living?.res) caravanHostOf().caught(p.living.res, skyMinutes());
    return id;
  };

  /** The chest of a band (hideouts.js bandChest - AUDIT LW-II-2 C4/C5/P5): its take over the troubled trips of its leg's
   *  two towns of late, worked a town-day a step by the host's frame - goods drawn off a general store's roll on the
   *  band's own seed (the same chest each time it is stood) and the gold. */
  const livingBandChest = (band, t) => bandChest(band, t, {
    townOf: (id) => livingTownOfId(id),
    tripsOf: (town, at) => tripsOfTown(town, at, cx.livingTripWorld, livingTripO()),
    tripsWhole: (town, at) => tripsOfTown(town, at, cx.livingTripWorld, { ...livingTripO(), whole: true }),
    shelf: (o) => stockShopShelf({ buildingType: TALK_BUILDING_TYPES.GeneralStore, quality: 10 }, playerEntity, o),
    gold: (n) => goldStack(n),
  });
  /** The fights' own election: the lowest id of those within BAND_KEEP_M of it stands it (offline always) - AUDIT
   *  C13: KEEP, not LIVE: one standing it from past BAND_LIVE_M is still standing it, and a reader who saw none
   *  within LIVE stood its people beside them. */
  const livingHideoutOwner = (feet) => amGroupRollOwner(cx.online?.id ?? null, cx.player.feetAt(), (cx.peersNear() ?? []).filter((p) => Math.hypot(p.feet[0] - feet[0], p.feet[2] - feet[2]) <= BAND_KEEP_M), Infinity);
  const livingHideoutsHostOf = () => (cx._livingHideoutsHost ??= createHideouts({
    hideoutsNear: livingHideoutsNear,
    bandAt: (h, t) => outlawBandAt(h, t, livingRouts()),
    clock: () => skyMinutes(),
    here: () => (cx.playerSpawned ? cx.state.worldCoords(cx.walkMode ? cx.player.pos : cx.cam.pos) : null),
    ready: () => cx.online?.lane !== 'go' && !!cx.walkMode && !!cx.playerSpawned && !cx._loading && !cx.modes?.transitioning && cx._mode() === 'exterior' && !playerAfloat(),   // on the Go lane a band's camp is the server's to stand: stood here without its people it would lay their chest for the taking
    owner: livingHideoutOwner,
    sceneOf: (nx, nz) => cx.tvSceneOf(nx, nz, 0),
    // AUDIT LW-II C3: managed - this host owns their lives (the relevance cull took them as dead at 120 m, the camp stood
    // at 200: walked up to, a band was routed)
    spawn: (type, feet, o) => cx.exteriorFoes.spawnFoe(type, feet, { yaw: o.yaw, gender: o.gender, level: o.level, allied: false, loose: true, transient: true, managed: true }),
    remove: (f) => cx.exteriorFoes.removeFoe(f),
    inPool: (f) => cx.exteriorFoes.foes.includes(f),
    relations: () => cx.livingRelations,
    say: (text) => cx.townTalk.say(text),
    chest: livingBandChest,
    dropPile: (items, feet) => cx.droppedLoot.seedPile(items, feet, { archive: TREASURE_PILE_ARCHIVE, record: 0 }, null, null, { unsaved: true, owner: 'lw-hideout' }),
    removePile: (pile) => cx.droppedLoot.removePile(pile),
    engaged: (f) => !!f.ai?.detected && f.ai.targetIsLocalPlayer !== false,   // AUDIT LW-II-2 C14: on me - the pool's cull's own spare
    renderer, meshes: { getGpuMesh: cx.getGpuMesh, cpuModels: cx.cpuModels }, getTexture: cx.getTexture, uploadRecordFrame: cx.uploadRecordFrame,
  }));
  const livingRoadsOf = () => (cx.livingRoads ??= createLivingRoads({
    world: cx.livingTripWorld, mpm: PERSON_MOVE_SPEED / livingBaseRate(), clock: skyMinutes, baseRate: livingBaseRate,
    sceneOf: (nx, nz) => cx.tvSceneOf(nx, nz, 0),
    here: () => (cx.playerSpawned ? cx.state.worldCoords(cx.walkMode ? cx.player.pos : cx.cam.pos) : null),
    sprites: createTravellerSprites({ renderer, getTexture: cx.getTexture, uploadRecordFrame: cx.uploadRecordFrame, living: cx._livingRoadsDoor }),
    teams: createRoadTeams({ renderer, presentation: () => cx.hcc.presentation, collider: () => cx.collider, horses3d: mwViewHorseRig }),   // COATS3D: their horses 3D on the Morrowind lane   // the wagon trains, with Horse Cart and Cargo's own pieces
    memo: cx._livingTripMemo, relations: () => cx.livingRelations, playerName: () => playerEntity.name ?? '', weather: () => cx.weather,
    foeName: livingFoeWord,   // LW4: what besets a party, on its mark
    slay: livingRoadSlay,   // LW7: a traveller struck down - the hand's turn; LW11: and the road's report of it
    robbed: (tripId) => caravanHostOf().robbed(tripId),   // LW11: a caravan this character robbed carries a quarter
    // LW12: a traveller's greeting warns of a band whose hideout lies near, and the character has heard of it
    unheard: (t) => { const h = livingHideoutsHostOf(), here = cx.playerSpawned ? cx.state.worldCoords(cx.player.pos) : null; return here ? h.unheardNear(here.x, here.z, t) : null; },
    heard: (band) => livingHideoutsHostOf().heard(band),
    // THE FIGHT STOOD - a beset party near the player on foot, its foes the encounter pool's own and its armed the
    // player's allies, when this player stands it (the camps' election, by the players' own feet)
    fights: createRoadFights({
      // managed - the fight owns its bodies' lives (its LIVE_KEEP_M lets them go); the pool's relevance cull
      // (120 m) took them inside the fight's own reach, and the fight read every one of them fallen
      spawn: (type, feet, o) => cx.online?.lane !== 'go' && cx.exteriorFoes.spawnFoe(type, feet, { yaw: o.yaw, gender: o.gender, level: o.level, allied: o.allied, loose: true, transient: true, managed: true }),   // on the Go lane a road's fight is the server's to stand - a body stood here would be one no other player shares; the fight takes the refusal as no body
      remove: (f) => cx.exteriorFoes.removeFoe(f),
      inPool: (f) => cx.exteriorFoes.foes.includes(f),
      // the fight's own election - the lowest id of those within LIVE_M of IT (each player near it stands it or
      // none; centred on each player, a chain of three left the one beside it deferring to one too far to stand it)
      owner: (feet) => amGroupRollOwner(cx.online?.id ?? null, cx.player.feetAt(), (cx.peersNear() ?? []).filter((p) => Math.hypot(p.feet[0] - feet[0], p.feet[2] - feet[2]) <= LIVE_M), Infinity),
      ready: () => !!cx.walkMode && !!cx.playerSpawned && !cx._loading && !cx.modes?.transitioning && cx._mode() === 'exterior' && !playerAfloat(),
      sceneOf: (nx, nz) => cx.tvSceneOf(nx, nz, 0),
      clock: skyMinutes,
      relations: () => cx.livingRelations,
      turnKeyOf: livingTripTurnKey,
      dies: (res, trip) => cx.livingTroubleWorld.dies(res, trip),
      died: livingDied,   // AUDIT-C3: an ally cut down beside the player, at that minute
      door: cx._livingRoadsDoor,
    }),
    // THE ARMED BEYOND THE WALLS - a traveller who counts the player hostile draws on them, a friend comes to their
    // fight; each the encounter pool's own body while it stands (loose, transient), this character's alone to stand
    stands: createRoadStands({
      spawn: (type, feet, o) => cx.exteriorFoes.spawnFoe(type, feet, { allied: o.allied, yaw: o.yaw, gender: o.gender, level: o.level, loose: true, transient: true, managed: true }),   // AUDIT LW-III: its KEEP_M lets them go, never the cull
      remove: (f) => cx.exteriorFoes.removeFoe(f),
      inPool: (f) => cx.exteriorFoes.foes.includes(f),
      ready: () => cx.online?.lane !== 'go' && !!cx.walkMode && !!cx.playerSpawned && !cx._loading && !cx.modes?.transitioning && cx._mode() === 'exterior' && !playerAfloat(),   // a stand says its word as it is made - on the Go lane, where the road's armed are the server's to stand, nobody would come of it
      sceneOf: (nx, nz) => cx.tvSceneOf(nx, nz, 0),
      relations: () => cx.livingRelations,
      slay: livingRoadSlay, died: livingDied,
      deadAt: livingDeadAt,   // one a hand took is never stood again (the roads' parties are read once a second)
      fighting: () => hccThreats().some((q) => Math.hypot(q[0] - cx.player.pos[0], q[2] - cx.player.pos[2]) <= FIGHT_NEAR_M),
      say: (text) => cx.townTalk.say(text),
      door: cx._livingRoadsDoor,
      // LW9: a patrol's knight before a player its region knows for a criminal draws on them, with the law's word
      wanted: (res, trip) => (res.job === 'patrol' && trip?.from?.region != null && knownCriminal(playerEntity, trip.from.region, { ownNow: ownMinutes(), worldNow: trustedWorldMinutes() })
        ? PATROL_HALT_LINES[lwSeed(textSeed(res.id)) % PATROL_HALT_LINES.length] : null),
    }),
  }));
  /** the bodies on the road as the street's talk targets, beside the town's (`_livePersons`) - for the talk ray and
   *  the hover alone: the watch's conversion and the trample are the town's. */
  const _talkPersons = () => (cx.livingRoads && livingWorldOn() ? cx._livePersons.concat(cx.livingRoads.talkSeats()) : cx._livePersons);

  return { standingHorsesFrame, offerStreetPerson, offerCrews, streetLook, makeFamilyBodies, livingTownOfMap, livingIndoorsStep, livingArmOf, livingFlatOf, livingTravelEnemies, caravanStep, caravanHostOf, livingPatronsRegion, livingPatronsStep, livingPatronName, livingRoadCaught, livingHideoutsHostOf, livingRoadsOf, _talkPersons };
}
