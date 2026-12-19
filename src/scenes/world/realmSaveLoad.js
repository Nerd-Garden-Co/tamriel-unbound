// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the homes' layouts asked, the arena's displaced deeds and homes moved, the layout pins, the quick load, the pose, the classic import (the world.js split, WORLD-SPLIT section 3).
// makeRealmSaveLoad(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { ARENA_LOCATION, ARENA_REGION, inArenaCell } from '../../world/arena/arenaCity.js';
import { ARENA_TEXT } from '../../systems/arena/arenaText.js';
import { arenaHomeFor, emptyArenaScene, moveArenaRecords } from '../../systems/arena/arenaMove.js';
import { ensureWorldDataPack, worldDataPacksMissing } from '../modWorldData.js';
import { admitPinnedPacks, HOME_LAYOUTS_RETRIES, HOME_LAYOUTS_WAIT_MS, layoutRecordsOf, layoutStampOfMapId, PINS_DROPPED_LINE, pinsFrom, setLayoutPins } from '../../systems/layoutPins.js';
import { longitudeLatitudeToMapPixel } from '../../formats/mapsFile.js';
import { wrapAngle } from '../../world/mat4.js';
import { setWorldMinutes, worldMinutes } from '../../systems/worldTick.js';
import { resetVitalsDetector } from '../../ui/hud/hudVitals.js';
import { ActionTextBox } from '../../ui/actionText.js';
import { assignShipToPlayer, SHIP_INTERIOR_MAP_IDS } from '../../systems/banking.js';
import { createSceneCache } from '../../systems/sceneCache.js';
import { resetTimeScale, timeScale as worldTimeScale } from '../../systems/timeScale.js';
import { buildingSummaries } from '../../world/buildingSummaries.js';
import { reportModCompatibilityIssues } from '../../systems/immersiveFootsteps.js';
import { betterAmbience } from '../../systems/betterAmbience.js';
import { isOnlinePage } from '../../systems/online/onlineLane.js';
import { inEther } from '../../world/ethericSea.js';
import { undergroundWakeSpot, undergroundWakeText } from '../../systems/deathRespawn.js';
import { dungeonPixelFor, restorePlayer, restoreSessionState } from '../../systems/save/save.js';
import { quickLoadSlot, slotLoaded } from '../../systems/save/saveSlots.js';
import { mwViewLoadPose } from '../../player/mwView.js';
import { REPOSITION } from '../../systems/ship.js';
import { loadSpellIndex } from '../../systems/chargenSession.js';
import { rememberTransportOf } from './rememberTransportHost.js';
import { worldCoordToMapPixel } from '../../world/streamingWorld.js';
import { hintTravel } from '../../net/travelHint.js';
import { CAMP_TEXT, packSavedFires } from '../../systems/survival/camp.js';
import { bankCabinCandidates, readBankCabinLink } from '../../systems/boatCabinOwnership.js';
import { cabinSceneName, savedCabinBoat } from '../../systems/sailingCabin.js';
import { parkedCaravanAt } from '../caravanRoom.js';
import { COME_SAIL_AWAY_VENDOR } from '../../systems/comeSailAway/comeSailAway.js';
import { closeShipyard } from '../../ui/naval/navalPlunderDoor.js';
import { restoreModSaveRecords } from '../../systems/modSaveData.js';
import { getInt } from '../../systems/settings/settings.js';
import { STREAMING_TERRAIN_SCALE } from '../../world/terrain/terrainSampler.js';
import { fetchBytes } from '../shared.js';
import { floorLanding } from '../../player/enterExit.js';
import { playerEntity, surfacePlayer } from '../../characters/playerEntity.js';
import { autoBuildArms } from '../../combat/weapon/weaponRig.js';
import { applyWeaponPose } from '../../combat/playerWeapon.js';
import { checkpointLanded, holdRealmDeeds, homeClaimLayout, homeSceneName, moveArenaHomes } from '../../systems/online/onlineHomes.js';
import { realmGoldAct } from '../../systems/realmSaves.js';
import { CARAVAN_TEXT } from '../../systems/caravanRoom.js';
import { characterIdOf } from '../../systems/characterId.js';
import { messageBox } from '../../systems/notify.js';
import { discoverBuilding, discoveredBuildings, pruneDiscoveryLayouts, undiscoverBuilding } from '../../systems/discovery.js';
import { importClimateWeathers } from '../../systems/weather/weatherSim.js';
import { classicSaveToSnapshot, takePendingClassicSave } from '../../systems/classicSave.js';
import { readTokens as readRscTokens, RSC } from '../../formats/textRsc.js';
import { flushStateChange as dwFlushStateChange } from '../../systems/deepWater/deepWaterPlayer.js';
import { loadFinished as dwLoadFinished, loadStarted as dwLoadStarted } from '../../world/deepWater/deepWaterRuntime.js';
import { OCEAN_HOLES_VENDOR } from '../../world/oceanHoles.js';
import { localizedText } from '../../systems/textManager.js';
import { arenaGiveOwn, arenaRefund } from './arenaGold.js';
import { arriveOrStand, journeyStoodText } from '../../systems/travel/arrivalSafety.js';
import { legacyCabinItems } from './legacyBook.js';
import { csaCall, csaHelmLeft, shipPermanentScenes } from './sailing.js';
import { scaleOf } from './pixels.js';
import { pickedSaveSnap } from './hero.js';

export function makeRealmSaveLoad(cx) {

  /** WD3: an answer that did not come in time is asked again, a few times, further apart; the towns it pins are built
   *  again where they stand (applyLayoutPins). */
  // Never given up: until the towns are heard no home is bought, and no home's room furnished (its building key names
  // a building of the town's layout, which may not be the one standing; worldModes.js homeLayoutsHeard), so the
  // asking goes on at the longest wait once the first few have passed.
  function askHomeLayoutsAgain(attempt) {
    if (!cx.homesApi || cx._serverLayoutRecords !== null) return;
    if (attempt === HOME_LAYOUTS_RETRIES + 1) console.warn('[layout] the homes\' towns are not heard yet - no home is bought or furnished until they are; still asking');
    setTimeout(() => {
      if (cx._serverLayoutRecords !== null) return;
      cx.homesApi.layouts().catch(() => null).then((heard) => { if (!cx.takeHomeLayouts(heard)) askHomeLayoutsAgain(attempt + 1); });
    }, HOME_LAYOUTS_WAIT_MS * Math.min(attempt, HOME_LAYOUTS_RETRIES));
  }
  /** AUDIT WD3 O1: the towns asked now (a claim the service refused for its town's layout), their pins answered. */
  let _hearing = null, _heardAskedAt = -Infinity;
  function hearHomeLayouts() {
    if (!cx.homesApi) return Promise.resolve(null);
    // AUDIT WD3 B7: one ask at a time, and not again within HOME_LAYOUTS_WAIT_MS - a door pressed again and again asks once
    if (_hearing) return _hearing;
    if (Date.now() - _heardAskedAt < HOME_LAYOUTS_WAIT_MS) return Promise.resolve(null);
    _heardAskedAt = Date.now();
    _hearing = cx.homesApi.layouts().catch(() => null).then((heard) => cx.takeHomeLayouts(heard)).finally(() => { _hearing = null; });
    return _hearing;
  }
  /** (Nerd-Garden-Co: "Move them to a new house"): a deed whose house stood in Daggerfall's cell (4,3) - where the arena
   *  stands now, in every layout - moved once to a house of its kind in the city, with everything in it
   *  (systems/arena/arenaMove.js). Offline only; an online home is the account service's. */
  /**
   * Daggerfall as it stands now, for a move out of the arena's cell: its buildings (the arena's cell holds none), its
   * map id, the type the old block gave a key, its place in the discoveries, or null where the city stands no arena
   * (a read of it that failed). One read for the offline deed and the online home alike.
   */
  function arenaCityNow() {
    const city = cx.maps.getLocation(ARENA_REGION, ARENA_LOCATION);
    const ed = city?.exterior?.exteriorData;
    if (!ed?.arenaTook) return null;
    const list = [];
    for (let y = 0; y < ed.height; y++) for (let x = 0; x < ed.width; x++) {
      const dfBlock = cx.blocks.getBlockByName(cx.maps.getRmbBlockName(city, x, y));
      if (dfBlock) list.push({ dfBlock, x, y });
    }
    const summaries = buildingSummaries(city.exterior.buildings, list, { locationIndex: city.locationIndex, locationName: city.name, regionName: city.regionName });
    const took = cx.blocks.getBlockByName(ed.arenaTook);
    const locId = `${city.regionIndex}:${city.name}`;
    return {
      city, summaries, mapId: city.mapTableData.mapId, locId,
      oldTypeOf: (key) => took?.rmbBlock?.fldHeader?.buildingDataList?.[key & 0xff]?.buildingType ?? null,
      // the cell's discovered buildings are forgotten whatever the save holds - the cell has none to find now
      forgetCell: () => { for (const b of discoveredBuildings(locId)) if (inArenaCell(b.buildingKey)) undiscoverBuilding(locId, b.buildingKey); },
    };
  }
  function moveArenaDeed() {
    try {
      const now = arenaCityNow();
      if (!now) return null;
      const { summaries, mapId, locId, forgetCell } = now;
      const held = new Set([
        ...(playerEntity.rentedRooms ?? []).filter((r) => r?.mapId === mapId).map((r) => r.buildingKey),
        ...(cx.questBridge?.machine?.getAllActiveQuestSites?.() ?? []).filter((q) => q?.mapId === mapId).map((q) => q.buildingKey),
        ...(playerEntity.otherItems ?? []).map((it) => it?.repairData).filter((d) => d?.mapId === mapId).map((d) => d.buildingKey),
      ]);
      forgetCell();
      const moved = moveArenaRecords({
        houses: playerEntity.houses, summaries, held, scenes: (playerEntity.sceneCache ??= createSceneCache()),   // _sceneCache's own law - that const is declared after the boot walk reaches here
        oldTypeOf: now.oldTypeOf,
        isActiveQuestBuilding: (b) => !!cx.questBridge?.machine?.isActiveQuestBuilding?.(mapId, b.buildingKey, b.buildingType),
      }, {
        undiscoverCell: forgetCell,
        discover: (to) => discoverBuilding(locId, to, `${playerEntity.name ?? ''}'s residence`),
        addNote: (to) => cx.questBridge?.notebook?.addNote(ARENA_TEXT.deedMovedNote.replace('%s', to.name || 'a house in Daggerfall')),
        notice: () => { const show = () => { try { cx.townTalk.showOverlay(new ActionTextBox([...ARENA_TEXT.deedMoved])); } catch { setTimeout(show, 500); } }; show(); },
        // ARENA2: what stood in the old house - the owner's own things back where they live (furniture among the
        // furnishings, the rest in the pack), the catalogue's placed pieces paid back whole into the city's bank account
        giveOwn: arenaGiveOwn,
        refund: arenaRefund,
      });
      if (moved) console.log(`[arena] the deed to house ${moved.from} moved to ${moved.to} (${moved.name})`);
      return moved;
    } catch (e) {
      console.warn('[arena] the displaced deed could not be moved:', e?.message ?? e);
      return null;
    }
  }
  /** ARENA4b (Nerd-Garden-Co: "Move them to a new house"): ONLINE, A HOME OF THIS CHARACTER'S (or a guild hall it keeps) IN
   *  DAGGERFALL'S CELL (4,3), moved by this client - picked here by the offline move's rule over the city as its homes'
   *  layout stands it (systems/arena/arenaMove.js arenaHomeFor), carried by the account service (server-account/src/homes.js
   *  arenaMoveHome) inside a realm act, its old scene emptied into the new house as the offline deed's is, the bank's
   *  letter and the notebook's line (systems/online/onlineHomes.js moveArenaHomes). Once a boot, after the homes' towns land and
   *  once the world stands (its checkpoint can write): before that a realm act's checkpoint would refuse. */
  async function moveArenaHomesOnline() {
    if (cx._arenaHomesAsked || !cx.onlineHomes || !cx.homesApi) return null;
    cx._arenaHomesAsked = true;
    for (let i = 0; !(cx.playerSpawned && cx.modes && cx._bootLoaded && !cx._loading) && i < 1200; i++) await new Promise((r) => { setTimeout(r, 250); });   // `modes` is declared far below: read only once the world stands
    try {
      const now = arenaCityNow();
      if (!cx.playerSpawned || !cx._bootLoaded || cx._loading) { cx._arenaHomesAsked = false; return null; }   // HOTFIX 1003d: never the boot's stand-in character (characterIdOf mints one) - asked again at the next landing
      const me = characterIdOf(playerEntity); if (!now || !me) return null;
      const scenes = (playerEntity.sceneCache ??= createSceneCache());
      const moved = await moveArenaHomes({
        homes: cx.onlineHomes, api: cx.homesApi, mapId: now.mapId >>> 0, character: me,
        realm: cx.realmSession ? { act: (o) => realmGoldAct({ ...o, session: cx.realmSession, checkpoint: () => cx.onlineCheckpoint() }) } : null,
        pick: (from, held) => arenaHomeFor({ mapId: now.mapId, oldKey: from, oldType: now.oldTypeOf(from) }, now.summaries, {
          held, isActiveQuestBuilding: (b) => !!cx.questBridge?.machine?.isActiveQuestBuilding?.(now.mapId, b.buildingKey, b.buildingType),
        }),
        nameOf: (key) => now.summaries.find((b) => b.buildingKey === key)?.name ?? '',
        emptyScene: (from, to) => emptyArenaScene(scenes, homeSceneName(now.mapId, from), homeSceneName(now.mapId, to), { layout: layoutStampOfMapId(now.mapId) }),   // FIELD BUGS the new house's record in the layout the homes' towns stand in - the one it was picked in, and is visited in
        hooks: {
          giveOwn: arenaGiveOwn, credit: arenaRefund,
          discover: (key, hall) => { now.forgetCell(); const b = now.summaries.find((x) => x.buildingKey === key); if (b) discoverBuilding(now.locId, b, hall ? null : `${playerEntity.name ?? ''}'s residence`); },   // a hall found, never named a residence
          notice: (lines) => { const show = () => { try { cx.townTalk.showOverlay(new ActionTextBox([...lines])); } catch { setTimeout(show, 500); } }; show(); },
          note: (text) => cx.questBridge?.notebook?.addNote(text),
          say: (line) => cx.townTalk.say(line),
          checkpoint: () => cx.onlineCheckpointLanded(),   // the emptied scene in the save before the move is said read - AUDIT PRE-MERGE 1003 O10: the realm's answer to its put, not the hand-over
        },
      });
      for (const m of moved) console.log(`[arena] the online home ${m.from} moved to ${m.to}${m.made ? '' : ' (read again)'}`);
      if (moved.length) cx.legacyOnlineHomesRead();   // AUDIT LEGACY III W5: a home moved is the line's to learn again (the registry's own write is not its onWrote)
      return moved;
    } catch (e) {
      console.warn('[arena] the displaced online home could not be moved:', e?.message ?? e);
      return null;
    }
  }
  /**
   * FIELD BUGS KNIGHT-HOUSE (the Discord: "Houses earned through Knightly Orders still possibly purchaseable?
   * ... I don't want to risk my Knight House being bought out from under me"): ONLINE, EVERY DEED THE REALM GAVE THIS
   * CHARACTER (a Knightly Order's house - systems/online/onlineHomes.js realmDeedsOf) IS HELD BY THE ACCOUNT SERVICE, so no other
   * player may claim its building - once a boot, after the homes' towns land (a hold names its building in its town's
   * layout) and once the world stands with the character loaded (moveArenaHomesOnline's gates); the service reads the deed
   * off the record the boot loaded. A house given before the hold existed, and one whose hold at the grant was lost, are
   * held here; a hold made already answers `repeat`.
   */
  async function holdRealmDeedsOnline() {
    if (cx._deedsHeldAsked || !cx.onlineHomes) return null;
    cx._deedsHeldAsked = true;
    for (let i = 0; !(cx.playerSpawned && cx.modes && cx._bootLoaded && !cx._loading) && i < 1200; i++) await new Promise((r) => { setTimeout(r, 250); });   // `modes` is declared far below: read only once the world stands
    if (!cx.playerSpawned || !cx._bootLoaded || cx._loading) { cx._deedsHeldAsked = false; return null; }   // never the boot's stand-in character - asked again at the next landing
    try {
      const held = await holdRealmDeeds(cx.onlineHomes, { houses: playerEntity.houses });
      for (const d of held) if (!d.r?.ok) console.warn(`[homes] the deed to house ${d.buildingKey} is not held: ${d.r?.error}`);
      return held;
    } catch (e) {
      console.warn('[homes] the deeds could not be held:', e?.message ?? e);
      return null;
    }
  }
  /** FIELD BUGS THE HOUSE AN ORDER HAS JUST GIVEN, HELD (scenes/worldModes.js holdGrantedHouse) -
   *  once the checkpoint carrying its deed has landed, since the service reads the deed off the record. */
  async function holdGrantedDeed({ region, mapId, buildingKey }) {
    if (!cx.onlineHomes || !checkpointLanded(await cx.onlineCheckpointLanded())) return { ok: false, error: 'offline' };   // no record holds it yet: the next boot holds it
    return cx.onlineHomes.holdDeed({ region, mapId, buildingKey, layout: homeClaimLayout(mapId) });
  }
  /**
   * WD3: THE SAVE'S TOWNS, IN THE LAYOUTS ITS THINGS WERE MADE IN (systems/layoutPins.js). Called once a save's
   * player and quests are restored and before its place is built: the deeds, the rented rooms, the active quests'
   * building sites, the repair tickets, an anchor set indoors and the save's own building name the towns they hold,
   * each in the layout it was stamped with; a town whose layout the mods loaded for this game would change is pinned
   * to it. A pack a pin lets in is fetched first (a mod switched off since a house was bought under it). Each town whose
   * answer changed is read again into the index and, if it stands, built again; a town whose layout moved since its
   * discoveries were made forgets them (systems/discovery.js). `extras` is the restore's - the inside save's building.
   */
  async function applyLayoutPins(extras = null) {
    if (!cx.homeLayoutsOnline) moveArenaDeed();   // before the pins are read - a deed the arena displaced names its new house
    const gen = ++cx._pinsGen;
    // ONLINE THE TOWNS ARE THE ROOM'S: only the service's homes hold one (every client the same pins - a save's own
    // records would stand one player's town apart from the room's); offline, the save's
    const records = cx.homeLayoutsOnline ? (cx._serverLayoutRecords ?? []) : layoutRecordsOf({
      houses: playerEntity.houses, rooms: playerEntity.rentedRooms,
      sites: cx.questBridge?.machine?.getAllActiveQuestSites?.() ?? [],
      questors: cx.questBridge?.machine?.getAllActiveQuestors?.() ?? [],   // AUDIT WD3 S3
      repairs: (playerEntity.otherItems ?? []).map((it) => it?.repairData).filter(Boolean),
      anchor: playerEntity.anchorPosition,
      inside: extras?.interior && extras?.world?.pixel ? { pixel: extras.world.pixel, layout: extras.interior.layout } : null,
    });
    const pins = pinsFrom(records);
    // The packs a pin lets in, on the door before the pins answer for them: a pin into a pack that will not load is
    // dropped, and its town stands as the mods loaded for the game serve it. The towns whose pin this session cannot
    // honour are held back (a pack that will not load dropped from its pin, its records asleep; layoutPins.js
    // admitPinnedPacks, lifted so its law is run in a test).
    const { dropped, heldBack } = await admitPinnedPacks(pins, ensureWorldDataPack);
    // AUDIT WD3 B6: said, once a game - a house, a room or a quest whose town could not be stood as it was left (its
    // records sleep there: banking.js deedStands, systems/layoutPins.js recordStands)
    if (dropped && !cx._pinsDroppedSaid) {
      cx._pinsDroppedSaid = true;
      // the boot's first pins land before the town's talk is made - said once it stands
      const say = () => { try { cx.townTalk.say(PINS_DROPPED_LINE); } catch { setTimeout(say, 500); } };
      say();
      console.warn(`[layout] ${dropped} town(s) could not be kept in a save's layout - their packs did not load`);
    }
    for (const [k, pin] of [...pins]) if (!pin.in.size && !pin.out.size) pins.delete(k);
    if (gen !== cx._pinsGen) return false;   // AUDIT WD3 R3: a later call (newer records) overtook this one while its packs loaded
    const changed = setLayoutPins(pins, { heldBack, missing: worldDataPacksMissing() });   // II their records sleep (layoutPins.js recordHeldBack) - and a record made in a layout whose pack did not load this session
    let rebuilt = 0;
    for (const key of changed) {
      const pixelKey = cx._layoutKeyPixel.get(key);
      if (!pixelKey) continue;
      const loc = cx.maps.getLocation(key % 100, Math.floor(key / 100));
      if (!loc?.exterior?.exteriorData) continue;
      cx.locationIndex.set(pixelKey, loc);
      cx._locIndexGen += 1;   // AUDIT OW4 D5: a reader keeping a list off the index sees the change
      if (cx.built.has(pixelKey)) {
        const [px, py] = pixelKey.split(',').map(Number);
        cx.destroyPixel(px, py, { collectLoose: false });
        cx.queue.push({ px, py });
        rebuilt++;
      }
    }
    // AUDIT WD3 S4: online, a town's layout is not known until the service has said it - nothing is forgotten before
    const forgotten = cx.homeLayoutsOnline && cx._serverLayoutRecords === null ? 0 : pruneDiscoveryLayouts();
    // AUDIT WD3 S5: a quest's building site whose town stands in another layout than it was chosen in is chosen again in
    // it (online, never before the service has said the towns' layouts)
    const reseated = cx.homeLayoutsOnline && cx._serverLayoutRecords === null ? 0 : (cx.questBridge?.machine?.reseatMovedSites?.() ?? 0);
    if (reseated) console.log(`[layout] ${reseated} quest site(s) chosen again where their town's layout moved`);
    cx.homesLearned();   // QUEST-HOME: and one a player's home now, not yet reached, chosen again in its own town (a load's sites included)
    if (pins.size || changed.size) console.log(`[layout] ${pins.size} town(s) kept in a save's layout (${[...pins.values()].map((p) => p.why).join(', ') || 'none'}); ${changed.size} read again, ${rebuilt} rebuilt${forgotten ? `; ${forgotten} discovered building(s) forgotten where a layout moved` : ''}`);
    else if (forgotten) console.log(`[layout] ${forgotten} discovered building(s) forgotten where a layout moved`);
    return true;
  }
  async function worldQuickLoad({ mostRecent = false, key = null, snap: picked = null } = {}) {
    if (cx._loading) return;
    if (cx.worldMoveBusy()) { cx.townTalk.say('Loading is disabled while travelling.'); return; }   // AUDIT 68 S22: never a second teleport beside one in flight
    // (world/exterior + building interior, which routes
    // straight to this same function - see worldModes.js's `quickLoad:
    // host.quickLoad`): guarded HERE, at the source, not only in the
    // enhanced pane (paneLoad's own loadingPrevented read) - F9/F11
    // reach this function directly through routeKey (ui/input.js),
    // with no pane in the way, exactly the gap dungeonContext.js's own
    // quickLoad closes for the dungeon half of the game. Loading a
    // save while a live online session is running would hand every
    // other peer a player whose room the loaded save knows nothing
    // about.
    //
    // Gated on `online` (the LIVE session, null until onlineStart's
    // first frame) rather than `onlineOn` (the URL flag, true from the
    // very start of boot): this same function is ALSO the boot-time
    // "Load Game" / "Play Online with an existing character" loader
    // (params.has('load') below), which runs before any session
    // exists - an earlier draft gated on `onlineOn` and silently
    // discarded that boot load whenever the URL carried ?online,
    // leaving the player on an empty default entity (no name, no
    // class, no gear) for the rest of the session: exactly a boot
    // load, not an in-play one, and `online` is what tells them apart.
    if (cx.online) { cx.townTalk.say('Loading is disabled during online play.'); return; }
    // SaveLoadManager.OnLoad -> ClearTravelDestination (TravelOptionsMod.cs:378), which closes the panel and so drops
    // the scale (OnClose -> InterruptTravel). Before the first await, so a journey's autopilot can never drive the
    // loaded character toward the old destination at the old acceleration. The hook was never wired.
    cx.travelOptions?.clearTravelDestination();
    if (worldTimeScale() !== 1) resetTimeScale();
    cx.crewAshore.clear();   // AUDIT CC-A8: the party out of every pool before the save lands - a dungeon's patches its foes by number, and a companion in the list took another's record
    cx.clearSworn();   // the sworn too
    // The latch goes up before the first await. This guard and the latch below it used to be separated by
    // straight-line code alone, one synchronous run, so `if (_loading) return;` and `_loading = true` were
    // effectively atomic and two F9s in a frame could not both get through. An `await` between them for the spell
    // table is a door: both calls read `_loading === false`, both suspended, and both came back to run a whole load
    // over the same entity. The fix for a silent data loss must not open a re-entry.
    // Everything below is inside the try/finally that clears it, so the two early returns release the latch on their
    // way out rather than wedging quickload for the session.
    cx._loading = true;
    try {
      const snap = picked ?? (key != null || mostRecent ? pickedSaveSnap({ key, mostRecent })   // MW-EARLY: the pick the boot's early build read (AUDIT MW-EARLY F3: the boot hands its one parse in)
        : quickLoadSlot(playerEntity.name, undefined, playerEntity.characterId ?? null));   // CHARID1: my own QuickSave, never a namesake's
      if (!snap) { cx.townTalk.say('No saved game.'); return; }
      // THE WINDOWS DOWN BEFORE THE SAVE IS READ (closeWindowsForLoad: the street's slot, and
      // what waits under any death screen) - and before the first await, where a window left up could still be played.
      // A window holds what it took off the old game (the pack's drops, a counter's staged goods, a loot window's pile);
      // its close hands that back, and a close AFTER the restore handed it to the loaded game - the pack the save
      // restored plus the pile the close minted. Closed here, its close lands on the old game the restore replaces (the
      // pack is the save's once restored; where the load teleports, a pile it mints is swept with every other -
      // droppedLoot.restoreWorld). The death screen stays: closeDeathScreen takes it down below, its view handed back.
      cx.closeWindowsForLoad();
      // the table this save is READ WITH, before it is read. The
      // boot fires `loadMagicRegistries` and does not await it (every
      // other consumer is a later frame), so a quickload in the first
      // seconds of a session arrived with `spellsByIndex` still null.
      // Awaiting here costs nothing once it has resolved and is the
      // difference between reading a save and destroying one.
      if (!cx.spellsByIndex) await cx._magicRegistries.catch(() => null);
      // A door build still in flight belongs to the game being replaced: abandon it and wait for it to unwind (its
      // context freed, any seams it borrowed handed back) before the save is read over the entity it was building
      // for.
      cx.modes?.abortTransition?.();
      await cx.modes?.transitionSettled?.();
      cx.closeWindowsForLoad();   // AUDIT DUPE-LOAD: and once more after the last await - a window opened while the load waited (a door's build, the spell table) goes too
      if (cx.csaRuntime) csaCall(() => cx.csaRuntime.OnStartLoad());   // CSA-D: ComeSailAway.OnStartLoad - the riders dropped, the helm left; CSA-J (the audit): AHEAD of the save's player (SaveLoadManager.cs:1378, the restore at :1497) - its StopSailing hands a lent ship back, and after restorePlayer it took the loaded character's own
      const extras = restorePlayer(playerEntity, snap, cx.spellsByIndex);
      if (!extras) { cx.townTalk.say('Save version mismatch.'); return; }
      autoBuildArms(playerEntity);   // the loaded character's arms (a boot into ?load has no chargenDone until here)
      cx.hccRuntime.handleStartLoad();   // AUDIT HCC H3: SaveLoadManager.OnStartLoad [IL_a714] - the old character's horse, name and parked wagon end HERE, before any await, on every branch below
      cx.wagonRiders?.clear(); cx.travelGroupHost?.clear();   // WAGONS2 (AUDIT): a load ends every ride - mine in another's wagon, and my riders' seats (the loaded character's wagon is the save's)
      cx.upkeep.reset();   // AUDIT STEED1: the old character's breaths and its keep's clock end with it - a load is no span skipped
      // CameraRecoiler's SaveLoadManager_OnStartLoad (:185-191): the
      // incoming character does not inherit the old one's reel.
      cx.cameraRecoiler.reset();
      resetVitalsDetector();   // BLOOD AUDIT 5: nor the difference between the two healths as a blow (VitalsChangeDetector.cs:139-158)
      cx.player.stopAutorun();   // AUDIT 27h S2: nor the old one's autorun latch - F11 off a death screen came back running at the sea
      cx.climbFeel.reset();   // AUDIT CLIMB-ARC F6: nor the old climb's turn and cues a load
      dwLoadStarted();   // DW-D: DeepWaterRuntime.OnStartLoad (SaveLoadManager raises it once a load is under way) - no swim hand until OnLoad
      if (cx.dwPlayer) { cx.dwPlayer.saveLoad(cx.player); dwFlushStateChange(); }   // AUDIT DW-F: OutdoorSwimDriver.OnSaveLoad on OnStartLoad
      cx.arrestFlow.abandon();   // AUDIT DISC28 AR-1: nor the old one's surrender question or trial - DaggerfallCourtWindow.OnPop's resets, never ReleaseFromPrison (arrestFlow.js abandon)
      cx.closeDeathScreen();   // (issue #642): F11 off a street death loaded UNDER the screen - down before any await
      cx._deathWasOnline = null;
      // IS1: a load never runs UNDER a mounted mode - RespawnPlayer
      // destroys the standing interior first (PlayerEnterExit
      // .cs:453-459). The dying scene is NOT cached on the way out:
      // the entity's cache is already the SAVE's own (restorePlayer
      // above), and DFU's load path deregisters rather than
      // serializes it (:464).
      if ((cx.modes?.mode ?? 'exterior') !== 'exterior') cx.modes?.forceExitToExterior({ cacheScene: false, load: true });   // AUDIT REST II H1: a load, said - a Recall out of a dungeon passes cacheScene false too
      setWorldMinutes(extras.classicMinutes ?? worldMinutes());
      cx.magic.setReadiedByIndex(extras.readiedSpellIndex ?? null, cx.spellsByIndex);
      // Q4-v: the quest envelope rides the same slot; a pre-Q4-v save
      // has no quest key and the live machine stands (recorded). A
      // restored session is never a NEW game, whatever the chargen
      // flow later reports. B4: the restore half moved into
      // restoreSessionState (systems/save/save.js) so the dungeon host
      // runs the identical law; the TK-i/TK-ii/TK-iv null-arm
      // recordings moved with it.
      // AUDIT 63 F28: `entity` is the orphaned-quest-item sweep's
      // subject - RemoveAllOrphanedItems (SaveLoadManager.cs:1518)
      // runs inside the composer, after the quest machine is restored,
      // exactly where LoadGame runs it.
      if (restoreSessionState(extras, { questBridge: cx.questBridge, talk: { mill: cx.rumorMill, tree: cx.topicTree, session: cx.npcSession }, entity: playerEntity, spawnLedger: cx._spawnLedger })) cx._questStarted = true;
      await applyLayoutPins(extras);   // WD3: the save's towns in the layouts its things were made in, before its place is built
      let csaElsewhere = false;   // (the audit): the load did not land where its save stood
      if (extras.locationKey === 'world' && extras.world?.pixel) {
        const w = extras.world;
        cx._wodInside = !!extras.interior;   // WOD6: an inside save lands inside
        // a load has no departure to go back to: an arrival that failed twice is set down on open ground by the save's place
        hintTravel('LOAD', w.pixel);   // a load names its travel kind: the realm judges the re-stand as a load, never a bare resync
        const arrived = await arriveOrStand(() => cx._teleportToPixel(w.pixel.x, w.pixel.y, null, { modEvent: 'load' }), { x: w.nativeX, z: w.nativeZ });   // SaveLoadManager.OnLoad
        if (!arrived) cx.townTalk.say(journeyStoodText());
        // TERRAIN-SCALE1: every height below stood on ground drawn at the
        // save's own scale; each is stood again on today's (restandHeight -
        // exact over the arrival pixel, which is built by now, and over the
        // building an inside save re-enters)
        const was = scaleOf(extras.terrainScale);
        const today = was === STREAMING_TERRAIN_SCALE && !cx.landform;   // LANDFORM1: every height DFU's frame - the row's lift goes back on
        const restandNative = (nx, nz, y) => { const [x, z] = cx.state.localFromWorld(nx, nz); return cx.restandHeight(y, x, z, was); };
        // a list the envelope does not carry passes through as it came, and a record without its position is the restore's to refuse
        const restandRows = (rows) => (today || !Array.isArray(rows) ? rows : rows.map((r) => (r ? { ...r, y: restandNative(r.nativeX, r.nativeZ, r.y) } : r)));
        const restandAt = (key) => (rows) => (today || !Array.isArray(rows) ? rows : rows.map((r) => { const p = r?.[key]; return Array.isArray(p) ? { ...r, [key]: [p[0], restandNative(p[0], p[2], p[1]), p[2]] } : r; }));
        if (extras.interior) { extras.interior.foes = restandRows(extras.interior.foes); extras.interior.guards = restandRows(extras.interior.guards); }
        const [lx, lz] = cx.state.localFromWorld(w.nativeX, w.nativeZ);
        const ly = cx.restandHeight(w.y ?? 2, lx, lz, was) + cx.state.compensation[1];
        // IS1: an inside save re-enters its building BEFORE the player
        // lands - the Respawner's building arm (PlayerEnterExit
        // .cs:559-567) with RestorePosition landing the saved
        // transform raw. A door that cannot be found takes DFU's own
        // reposition arm (:615-621): say the line and keep the
        // teleport's default landing, never the inside position on the
        // outside collider.
        // AUDIT 63 F24: the interior host's ENEMY record travels with
        // the door identity now, so the re-entry takes the converters
        // too - it suppresses its own marker-foe walk while the record
        // is landing (GameObjectHelper.cs:1073-1076) and overlays the
        // saved pools once the fresh ones are minted.
        if (extras.interior?.caravanRoom) extras.interior = { ...extras.interior, caravanAt: parkedCaravanAt(extras.modData?.[cx.HCC_VENDOR] ?? null) };   // WAGONS2 (AUDIT): the save's caravan where it was parked (the runtime's is restored after)
        const inside = extras.interior && arrived
          ? await (cx.modes?.restoreInterior?.(extras.interior, [lx, ly, lz], {
            fromNative: (nx, nz) => cx.state.localFromWorld(nx, nz), yOffset: cx.state.compensation[1],
            sailingBoat: savedCabinBoat(extras.interior.sailingCabin, extras.modData?.[COME_SAIL_AWAY_VENDOR]),
          }) ?? false)
          : false;
        if (!inside) cx._wodInside = false;
        if (inside) {
          cx.playerSpawned = true;
          cx.cam.pos = [lx, ly, lz];
        } else if (extras.interior && arrived) {
          const out = cx.caravanDoorLanding(extras.interior);
          if (!out) cx.townTalk.say('Building has no exterior doors. Repositioning player.');
          else {   // WAGONS2 (FINAL AUDIT): a caravan's room that cannot come back stands its player behind its rear door
            cx.townTalk.say(CARAVAN_TEXT.outside);
            const [x, y, z] = out.position;
            if (cx.walkMode) { cx.player.spawn(x, y, z); cx.playerSpawned = true; }
            cx.cam.pos = [x, y + (cx.walkMode ? 0 : 40), z];
          }
        } else if (arrived) {
          if (cx.walkMode) { cx.player.spawn(lx, ly, lz); cx.playerSpawned = true; }
          cx.cam.pos = [lx, ly + (cx.walkMode ? 0 : 40), lz];
        }
        // The saved fall lands with the saved position: the building re-entered (its core's spawn) or the street (the
        // spawn above). The door's reposition is no place the save stood, so it carries none, nor does a body set
        // down where its arrival failed.
        if (cx.walkMode && arrived && (inside || !extras.interior)) cx.player.restoreFall(extras.pose?.fall);
        // P2-slice (items-2): the teleport's teardown collected every
        // live pile (the reference's sweep); the envelope re-mints the
        // saved ones at their native spots.
        cx.droppedLoot.restoreWorld(restandRows(w.piles), (nx, nz) => cx.state.localFromWorld(nx, nz), cx.state.compensation[1]);
        cx.droppedTorches.restore(restandAt('position')(w.droppedTorches), (p) => { const [lx, lz] = cx.state.localFromWorld(p[0], p[2]); return [lx, p[1] + cx.state.compensation[1], lz]; });   // HT1
        cx.bountyFarms?.destroyAll();   // a load - the farms stand again from the loaded bounties
        cx.quays?.destroyAll();   // QUAYS: and the quays, off the harbours found again
        cx.lefay?.destroyAll();   // LEFAY1: and the monument - its collider down, stood again off the loaded world (a flower in the air lands nowhere: thrown before the restore - AUDIT LEFAY1 B1)
        cx.poiHost?.destroyAll();   // and the POIs - their colliders down, stood again off the loaded world
        cx.merchantYards?.destroyAll();   // and the yards, their colliders down, stood again off the loaded world
        cx.portHost?.destroyAll(); closeShipyard();   // SHIPYARDS: and the shipyards and lighthouses, and the shipmaster's window over a world gone
        // SHIPYARDS: stood again at once off the loaded world, the player already where the save stood them - the frame
        // steps the player before its pools stand, so a save made on a lighthouse's gallery found no floor for a frame
        cx.portFrame();
        cx.wardenShows?.destroyAll();   // WARDEN1: and a throw in flight
        cx.camps.dropOwn();   // AUDIT SURV-TIERS (the third pass): the save says which camps are mine - the pitch after it is undone, not kept beside the gear it gave back
        cx.camps.restore(restandAt('pos')(w.camps), cx.campFromNatives);   // SURV3
        // F216/F217: the pools re-mint through their one spawn chain,
        // then overlay the saved truth (SerializableEnemy's own
        // rebuild-then-set shape). Async behind the art; the teleport
        // above already tore the old pools down with the pixel.
        // AUDIT 63r F24: the exterior pool's quest link is RECORDED
        // (exteriorFoes.snapshotWorld's `questResource`) but was
        // restored nowhere - the option bag only reached the interior
        // caller, so a reloaded exterior quest foe stood and fought
        // while its task ticked forever. SerializableEnemy.cs:206-217
        // is one law for every context: re-add the behaviour, restore
        // it, and drop it again when the record names no quest.
        cx.exteriorFoes.restoreWorld(restandRows(w.foes), (nx, nz) => cx.state.localFromWorld(nx, nz), cx.state.compensation[1],
          { reviveQuestBehaviour: cx._reviveQuestBehaviour });
        cx.cityGuards.restoreWorld(restandRows(w.guards), (nx, nz) => cx.state.localFromWorld(nx, nz), cx.state.compensation[1]);
        // WOD6: SaveLoadManager.OnLoad, raised last - the markers hear it at the loaded player's centre
        { const s = cx.walkMode && cx.playerSpawned; const f = s ? cx.player.pos : cx.cam.pos; cx.wodOnLoad([f[0], f[1] + (s ? cx.player.height / 2 : 0), f[2]]); }
      } else if (String(extras.locationKey ?? '').startsWith('dungeon:')) {
        // #1 (Nerd-Garden-Co: "When playing online it doesnt place
        // you where you last saved"): a save taken INSIDE a dungeon - the
        // world-hosted dungeon's own envelope, keyed dungeon:<id> with a
        // dungeon-local position - came home to "saved elsewhere" and
        // the start cell, from the Load door and the Online door alike.
        // DFU's load respawns at the save's own map pixel and re-enters
        // the dungeon BEFORE it restores the position: RespawnPlayer's
        // insideDungeon arm (PlayerEnterExit.cs:534-537 -
        // TeleportToCoordinates, GetLocation, StartDungeonInterior) and
        // RestorePosition after it (SerializablePlayer.cs:441-454). The
        // envelope names its pixel now (dungeonContext's composer); one
        // from before it did is found by its id across the index.
        // AUDIT REST II H6: the camps I left standing OUTSIDE ride a dungeon save too, and a load stands the save's
        // (standSavedOuterCamps - AUDIT REST III A1: the one home, the dungeon's own load's too)
        const standOuterCamps = () => cx.standSavedOuterCamps(extras);
        // AUDIT REST II H5: a load that does not enter the dungeon carries my Campfires out of it (packSavedFires) - the
        // save stood them there, and the restored pack has none
        const carrySavedFires = () => {
          const items = packSavedFires(extras.world?.camps);
          if (!items.length) return;
          (playerEntity.items ??= []).push(...items);
          cx.townTalk.say(CAMP_TEXT.carriedOut);
        };
        const pixel = extras.dungeon?.pixel ?? dungeonPixelFor(extras.locationKey, cx.locationIndex.values(), (mt) => longitudeLatitudeToMapPixel(mt.longitude, mt.latitude));
        csaElsewhere = !pixel;   // (the audit): a dungeon this world cannot find is no landing at the save's place
        if (!pixel) cx.townTalk.say('(saved in a dungeon this world cannot find - character restored; travel there yourself)');
        else if (cx.onlineOn && !(pixel.x === getInt('Startup', 'StartCellX') && pixel.y === getInt('Startup', 'StartCellY'))) {
          // An online page never puts a character back inside a dungeon: it wakes them at the nearest temple, town or
          // graveyard to it (the death respawn's own search, over the region the dungeon stands in), on that place's
          // start marker. The tutorial dungeon is the exception (read off the configured start cell): a character
          // saved in the Hold reloads into it. A save in the drowned dungeon wakes nearest its door, the pit, not the
          // borrowed template's.
          const ohSaved = extras.modData?.[OCEAN_HOLES_VENDOR];
          const from = ohSaved?.Active && Number.isFinite(ohSaved.PitMapX) && Number.isFinite(ohSaved.PitMapY) ? { x: ohSaved.PitMapX, y: ohSaved.PitMapY } : pixel;
          const wake = inEther(from.x, from.y) ? { kind: 'dungeon', mapPixel: { x: from.x, y: from.y } } : undergroundWakeSpot(cx.maps.getRegion(cx.maps.getRegionIndexAt(from.x, from.y))?.mapTable ?? [], from);   // ETHER-PLACES: an isle's ruin wakes at its own door - the region's search would read the Alik'r's past the map
          const woke = await arriveOrStand(() => cx._teleportToPixel(wake.mapPixel.x, wake.mapPixel.y, null, { modEvent: 'load', reposition: REPOSITION.RandomStartMarker }));   // a failed arrival set down by the place's edge
          // WOD6 (audit): a load all the same - SaveLoadManager.OnLoad, last, at the landed player
          { const s = cx.walkMode && cx.playerSpawned; const f = s ? cx.player.pos : cx.cam.pos; cx.wodOnLoad([f[0], f[1] + (s ? cx.player.height / 2 : 0), f[2]]); }
          cx.townTalk.say(woke ? undergroundWakeText(wake.kind) : journeyStoodText());
          csaElsewhere = true;
          standOuterCamps(); carrySavedFires();   // AUDIT REST II H5 + H6: woken outside - my fires come with me
        } else {
          cx._wodInside = true;   // WOD6: a dungeon save lands inside - no marker hears this load
          const arrived = await arriveOrStand(() => cx._teleportToPixel(pixel.x, pixel.y, null, { modEvent: 'load' }));   // SaveLoadManager.OnLoad - a failed arrival set down by its door, never mounted over a world not there
          const entered = arrived && await (cx.modes?.startInDungeon?.({ locationKey: extras.locationKey, fromLoad: true, recorded: extras.dungeon ?? {} }) ?? false);   // StartDungeonInterior: the enter marker first, the saved position over it; the SAVED dungeon's door, not the first one loaded
          if (entered) { cx.playerSpawned = true; await cx.modes?.restoreDungeonSave?.(extras); }   // AUDIT OH-F B1: RestoreEnemyData whole before the mod loop below
          else { cx._wodInside = false; cx.townTalk.say(arrived ? '(the dungeon has no entrance here - character restored at its door)' : journeyStoodText()); }   // WOD6: it landed outside after all
          if (!entered) csaElsewhere = true;   // (the audit): outside at its door, not where the save stood
          if (!entered) carrySavedFires();   // AUDIT REST II H5: my fires with me
          standOuterCamps();   // AUDIT REST II H6: the save's camps outside, in or out
        }
        if (!pixel) { standOuterCamps(); carrySavedFires(); }   // AUDIT REST II H5 + H6: a dungeon this world cannot find - restored outside, my fires with me
      } else if (extras.locationKey && extras.locationKey !== 'world') {
        cx.townTalk.say('(saved elsewhere - character restored; travel there yourself)');
        csaElsewhere = true;
      }
      cx.ohAbyss?.onRespawnerComplete();   // OH-D: RestorePositionHelper's respawn completes (LoadInProgress) before the mod loop restores the save's record
      if (cx.csaRuntime) await cx.csa.preload();   // CSA-J (the audit): SpawnBoat is synchronous in the C# - the boats' models in before the mod loop, so a load's boats stand at once and no floating-origin shift can land while they are held (the hold stays for models that never come)
      if (csaElsewhere) extras.modData = csaHelmLeft(extras.modData);   // (the audit): landed elsewhere - the helm let go before the mod loop reads it
      // AUDIT HCC H3: RestoreSaveData [IL_93ac] once the save's place stands - a world save, a dungeon save, a wake
      // at a temple alike; a save without the record stays the fresh start OnStartLoad made above
      const hccRecord = extras.modData?.[cx.HCC_VENDOR] ?? null;
      if (hccRecord) cx.hccRuntime.restoreSaveData(hccRecord);
      restoreModSaveRecords(extras.modData, cx.csaModLoadFailed);   // WA1: SaveLoadManager's mod loop (:1524-1535) - the save's record, else the mod's NewSaveData; its try per mod (:1536-1540)
      if (csaElsewhere && cx.csaRuntime && extras.modData?.[COME_SAIL_AWAY_VENDOR]?.TemporaryShip) csaCall(() => cx.csaRuntime.ReturnTemporaryShip());   // AUDIT PRE-MERGE 0928 C1: the helm let go (above) - the ship it lent taken back, as StopSailing takes it (IL_b0e7-IL_b121); RestoreSaveData reads TemporaryShip only for a helm it takes, so the save's character kept a sellable ship
      // AUDIT 26 F222/F223/F101: the pose lands with the position -
      // RestorePosition sets yaw/pitch/isCrouching and
      // Sheathed = !weaponDrawn (:420-421). Presence-gated: an old
      // envelope leaves the live pose standing.
      applyPose(extras.pose);
      cx._lastEncMinutes = Math.floor(cx.playerTicker.ownMinutes);   // no spawn catch-up across a load (DFU LoadInProgress)
      surfacePlayer();
      if (cx.csaOn() && cx.csaRuntime && !cx.csaRuntime.state.TemporaryShip) {
        const oldBankType = SHIP_INTERIOR_MAP_IDS.indexOf(cx._questLoc()?.mapTableData?.mapId);
        if (cx.modes?.mode === 'interior' && oldBankType >= 0 && oldBankType === playerEntity.ownedShip && !cx.modes?.roomIdentity?.()?.privateRoom) {
          // The just-restored room is live, not in the cache. Cache it before
          // linking, and only leave it when there is one launched destination.
          const prior = readBankCabinLink(playerEntity.boatCabinLink);
          const choices = bankCabinCandidates(oldBankType, cx.csaRuntime.AllBoats, legacyCabinItems());
          const choice = prior?.type === oldBankType ? prior : choices.length === 1 ? choices[0] : null;
          const launched = choice && cx.csaRuntime.AllBoats.some((b) => b.uid === choice.uid && b.hull === choice.hull && !b.inside && b.MapPixel);
          if (launched && !playerEntity.sceneCache?.scenes.has(cabinSceneName(choice.uid))) {
            cx.modes?.forceExitToExterior();
            await cx.enterLinkedBankCabin({ loading: true });
          }
        } else if (cx.modes?.mode === 'exterior') cx.ensureBankCabinLink();
      }
      cx.townTalk.say(localizedText('gameLoaded', 'Game loaded.'));
      slotLoaded(playerEntity.characterId ?? null);   // AUDIT ONLINE2 F3: the pack is the save's - the spoils' crash door asks again
      // SaveLoadManager.OnLoad's listeners - Better Ambience's fog and rain source (four frames on), and
      // Immersive Footsteps' ModCompatibilityWarning_OnLoadSave.
      betterAmbience.onLoad();
      reportModCompatibilityIssues({ showText: (lines) => messageBox(lines) });   // through the one door - still a PUSH over what is open, which is the seam's default and B5's law for every DaggerfallUI.MessageBox
      dwLoadFinished(performance.now() / 1000);   // DW-D: DeepWaterRuntime.OnLoad - 1.5 s more (a load that throws raises none, as DFU's does not)
      if (cx.dwPlayer) { cx.dwPlayer.saveLoad(cx.player); dwFlushStateChange(); }   // AUDIT DW-F: ...and OutdoorSwimDriver.OnSaveLoad on OnLoad - the save's crouch is back, so it stands
      cx.oceanHoles?.saveLoaded();   // OH-B: OceanHoles.OnSaveLoaded - the queue dropped, every loaded terrain promoted again
      cx.fishingHost.sceneReset();   // FISH-H (WIRE-11): OnSaveLoaded [IL_0974] - the rod away with its cast
      if (cx.csaRuntime) csaCall(() => cx.csaRuntime.OnLoad());   // CSA-C: ComeSailAway.OnLoad - the boats' visibility (a record still waiting on the models runs it when it lands)
    } finally {
      cx._loading = false;
    }
  }
  /** The ONE pose-apply (quickload + the classic import share it). */
  /** AUDIT OW5b D4: THE OVERWORLD FORGETS THE ABANDONED RUN ON EVERY LOAD - its chases, the crossing's hand on the helm,
   *  its lists, the view itself, the spawns it was told of. They sat in applyPose past `if (!pose) return;`, so a save
   *  without a pose (an older envelope) loaded with the last run's chases still running, its rudder held, its "?"s. */
  function overworldLoadReset() {
    cx.tvRaid.chase.clear(); cx.tvRaid.spent.clear(); cx.tvRaid.list = []; cx.tvRaid.at = -Infinity; cx.tvRaid.peer.clear(); cx.tvRaid.spentAt.length = 0;   // OWS3: no chase across a load; OW6: nor what the peers said, nor what I was saying
    cx.csaJourneyHelm.held.clear(); cx.csaJourneyHelm.row = false; cx.tvSea.means = null; cx.tvSea.phase = null; cx.tvSea.boat = null; cx.tvSea.wasLive = false;   // AUDIT OWS A1: nor a crossing's hand on the helm - a load into a dungeon's boat kept its rudder held
    cx.tvPlates = { at: null, list: [] };   // AUDIT DEEP T2-4: the loaded character's discoveries - never the plates the last one knew
    cx.tvFar = { at: null, near: -1, list: [] };   // TV5: nor the far places
    cx.tvDng = { at: null, dg: -1, list: [] };   // TV6: nor the dungeons
    cx.tvFind = { at: null, dg: -1, n: -1, list: [] };   // AUDIT OW5 D1: nor the find's
    cx.tvBandSeen = { at: null, life: -1, list: [] }; cx._bandChase.clear(); cx._bandSpent.clear(); cx._bandMake.clear(); cx._bandPos.clear(); cx._bandPeer.clear(); cx._bandSpentAt.length = 0; cx.wildBands.prune(() => false);   // TV7: nor the bands - AUDIT-F3: nor what they had noticed (a band that chased the abandoned run chased again on the first frame, from wherever it stood)
    cx.travelView?.exit('load', true);   // AUDIT DEEP X-3: a load under the travel view cuts it first - its release put the head back over the camera the save restores
    cx._owSay.sp.clear(); cx._owSay.dg.clear();   // OW6L: nor what the abandoned run still owed its cell (the loaded ledger is the save's)
    cx.tvDngModels = { at: null, dg: -1, n: -1, list: [] }; for (const e of cx._tvDngModel.values()) e.hold.release(); cx._tvDngModel.clear();   // OW-DUNGEONS: nor their models, once the view is cut
    // AUDIT OW4 D3: NOR THE SPAWNS THE ABANDONED RUN WAS TOLD OF - the Overworld marks a spawn once its pixel's line was
    // said (tvSpawnKnown), and that set outlived every load: another save's character saw "?"s where the last one had
    // walked. The loaded character's own are in the store its save restored (the same crossing files them, syncTopics).
    cx._announcedSpawnPixels.clear();
  }
  function applyPose(pose) {
    overworldLoadReset();   // AUDIT OW5b D4: a load without a pose is a load all the same
    if (!pose) return;
    // A save is a door too. A quickload or a classic import carrying a non-numeric or absurd `yaw` wrote it straight
    // into `cam.yaw`, which feeds fpArm's turn wrap and some twenty `Math.sin(cam.yaw)` sites, so a corrupted save
    // hung the arm's loop with no socket in sight, and a string yaw NaN-poisons the forward vector to this day. The
    // wrap cannot hang any more; this is the bound the wire has and the save did not.
    if (Number.isFinite(pose.yaw)) cx.cam.yaw = wrapAngle(pose.yaw);
    cx.cam.pitch = pose.pitch ?? cx.cam.pitch;
    if (pose.crouching != null) cx.player.crouching = !!pose.crouching;
    // AUDIT 63 F25/F31: the sheath AND the hand, SerializablePlayer
    // .cs:420-421's two lines, as the one pair they are there. HARD2c:
    // they used to sit thirteen lines apart here - F25 is what that
    // cost - and the flag-only and presence-gated laws they each
    // restated now live once, with their citations, in
    // combat/playerWeapon.js's applyWeaponPose.
    applyWeaponPose(cx.weaponRig.playerWeapon, pose);
    // SL-2 (AUDIT 65): ...and the SAME pair into the interior rig, the
    // one the player's hands actually hold inside a building. DFU has
    // ONE WeaponManager for every WorldContext (SerializablePlayer
    // .cs:420-421 sets it once, whatever the context), so this is the
    // one bit landing in every rig rather than a second restore. NOT
    // mode-gated on purpose: worldQuickLoad runs forceExitToExterior
    // FIRST (:4184) and re-enters the building after (:4217), so an
    // OUTDOOR save loaded while the player was standing indoors would
    // otherwise leave the interior rig holding the outgoing session's
    // drawn weapon for the next door. Flag-only, like the two above.
    cx.modes?.applyWeaponPose?.(pose);
    // (SerializablePlayer.cs:423) The mount comes back through the one builder, so the riding sprite, the hoof loop,
    // the ride bob and the no-climbing-from-a-saddle rule re-arm with it. A pose without the field (an older save,
    // the classic import) leaves the live mode standing.
    if (pose.transport != null) cx.setTransportModeHere(pose.transport);
    rememberTransportOf(cx).onLoad();
    // The saved camera is forced, exactly as the reference applies its REC_CAM_ flag on load
    // (statemanagerimp.cpp:617-618 togglePOV when the live view differs). A pose without one (an older save, the
    // classic import; a Daggerfall .SAV carries no Morrowind camera) leaves the live camera standing.
    mwViewLoadPose(pose.camera, (cx.modes?.mode ?? 'exterior') !== 'exterior');   // both lanes - the Morrowind restore above, and the sprite camera's OnLoad (with PlayerEnterExit.IsPlayerInside)
  }
  /**
   * SAV3: the classic-save import arm - StartFromClassicSave's game
   * half over the SAV2 converter. The menu's flow stashed the opened
   * SaveGames; this host owns the live deps (SPELLS.STD, the faction
   * dict, MAPS.BSA) so the conversion runs HERE, then the import rides
   * the ONE restore seam like any load.
   *
   * THE FOUR HOSTS, named per the 17e rule: world.js (this host) is
   * WIRED - StartFromClassicSave always lands the import in the
   * EXTERIOR world at the position record's X/Z
   * (EnableExteriorParent + TeleportToWorldCoordinates, :529-534),
   * whatever the save's environment byte says, so worldModes.js
   * (interiors) and dungeonContext.js mount NO import arm by DFU's own
   * law, and exterior.js is the block-viewer probe host with no boot
   * params at all - all three deliberately unwired.
   */
  async function classicLoadBoot() {
    const saveGames = takePendingClassicSave();
    if (!saveGames) return false;
    // The deps the converter wants are async loads this host already
    // owns - await them so a fast boot cannot import a spell-less,
    // guild-less character.
    if (!cx.spellsByIndex) cx.spellsByIndex = await loadSpellIndex(fetchBytes);
    await cx.townTalk.ensureFactions?.();
    let bundle;
    try {
      bundle = classicSaveToSnapshot(saveGames, {
        spellsByIndex: cx.spellsByIndex, online: isOnlinePage(),   // an online import is a new online character (the law's system)
        factionStore: cx.townTalk.factionDict ? { dict: cx.townTalk.factionDict } : null,
        resolveLocation: (regionIndex, locationIndex) => {
          const region = cx.maps.getRegion(regionIndex);
          const row = region?.mapTable?.[locationIndex];
          if (!row) return null;
          return {
            mapId: row.mapId,
            regionName: cx.maps.getRegionName(regionIndex) ?? '',
            locationName: region.mapNames?.[locationIndex] ?? '',
          };
        },
        regionLocationCounts: Array.from({ length: 62 }, (_, i) => cx.maps.getRegion(i)?.locationCount ?? 0),
      });
    } catch (e) {
      console.warn('[world] classic save import failed:', e?.message ?? e);
      cx.townTalk.say('Could not import the classic save.');
      return false;
    }
    const extras = restorePlayer(playerEntity, bundle.snap, cx.spellsByIndex);
    if (!extras) return false;
    autoBuildArms(playerEntity);   // the classic save's character too
    // StartFromClassicSave.cs:616 -
    // `Banking.DaggerfallBankManager.AssignShipToPlayer(saveVars
    // .PlayerOwnedShip)`, and AssignShipToPlayer is TWO statements
    // (DaggerfallBankManager.cs:488-497): the deed AND both of the
    // ship's scenes on the permanent list. The converter carries only
    // the deed (classicSave.js's `ownedShip`, with `sceneCache: null`),
    // and restorePlayer mints an EMPTY permanent set from that null -
    // so an imported ship's two scenes were ordinary, and the first
    // world move past its pixel threw away everything left aboard,
    // where a ship BOUGHT in the same session kept it. The ordering is
    // DFU's too: NewCharacterCleanup's ClearSceneCache(true) (:468)
    // runs first and the ship's scenes are added after (:616), which
    // here is after restorePlayer has minted the cache.
    assignShipToPlayer(playerEntity, playerEntity.ownedShip, { addPermanentScene: shipPermanentScenes });
    setWorldMinutes(extras.classicMinutes ?? worldMinutes());
    // The quest machine's 64 classic globals, SET in place -
    // machine.hooks captured the Map reference at construction, so
    // the entries move, never the Map (ImportClassicGlobalVars).
    if (cx.questBridge?.machine?.globalVars) {
      for (const [i, v] of bundle.globalVars) cx.questBridge.machine.globalVars.set(i, v);
    }
    // The six-zone weather array, already masked and swapped by the
    // converter (:631-644); the first exterior frame wears it.
    importClimateWeathers(bundle.climateWeathers);
    // "Only import classic rumours when loading in game" (OpenSave
    // :256-260) - each RUMOR.DAT record through the mill's own
    // ImportClassicRumor, whose three skip gates do the filtering.
    for (const rumor of saveGames.rumorFile?.rumors ?? []) {
      cx.rumorMill.importClassicRumor(rumor, (bytes) => readRscTokens(bytes, 0, RSC.EndOfRecord));
    }
    // "Set player to world position": the import always lands exterior at the CharacterPositionRecord's world X/Z
    // (:528-534). Classic world units are the port's native units; the pixel teleport rebuilds the streaming origin
    // and the local spawn lands inside it, the quickload arm's own shape.
    if (bundle.position) {
      const px = worldCoordToMapPixel(bundle.position.worldX, bundle.position.worldZ);
      const arrived = await arriveOrStand(() => cx._teleportToPixel(px.x, px.y, null, { modEvent: 'load' }), { x: bundle.position.worldX, z: bundle.position.worldZ });   // a classic import is a load (StartFromClassicSave raises OnLoad)
      if (!arrived) cx.townTalk.say(journeyStoodText());
      const [lx, lz] = cx.state.localFromWorld(bundle.position.worldX, bundle.position.worldZ);
      // The classic worldY does not translate (different vertical
      // frames); FixStanding's own answer - land on what is there -
      // is what PositionPlayerToLocation ends in anyway (:1597-1608).
      const raw = [lx, 2 + cx.state.compensation[1], lz];
      const ly = cx.walkMode ? floorLanding(cx.collider, raw)[1] : raw[1];
      if (cx.walkMode && arrived) { cx.player.spawn(lx, ly, lz); cx.playerSpawned = true; }
      if (arrived) cx.cam.pos = [lx, ly + (cx.walkMode ? 0 : 40), lz];
      cx.wodOnLoad(cx.walkMode ? [lx, ly + cx.player.height / 2, lz] : cx.cam.pos);   // WOD6: StartFromClassicSave raises OnLoad too
    }
    applyPose(bundle.snap.pose);
    cx._lastEncMinutes = Math.floor(cx.playerTicker.ownMinutes);   // no spawn catch-up across a load
    surfacePlayer();
    cx.townTalk.say(`Loaded classic save: ${bundle.saveName || bundle.snap.name}.`);
    return true;
  }

  return { askHomeLayoutsAgain, hearHomeLayouts, arenaCityNow, moveArenaDeed, moveArenaHomesOnline, holdRealmDeedsOnline, holdGrantedDeed, applyLayoutPins, worldQuickLoad, overworldLoadReset, applyPose, classicLoadBoot };
}
