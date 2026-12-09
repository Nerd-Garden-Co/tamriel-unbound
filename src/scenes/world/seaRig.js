// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the boot's rigging below the realm - the hub's shard and channel link, the quest's first start, the sea test and the ride-out, the feet, the talk's topics and the port towns' docks (the world.js split, WORLD-SPLIT section 3).
// createSeaRig(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { maskMapId } from '../../systems/travel/travelPorts.js';
import { reportModCompatibilityIssues } from '../../systems/immersiveFootsteps.js';
import { betterAmbience } from '../../systems/betterAmbience.js';
import { portPlaceRows, sceneToLocationXZ } from '../../world/portSites.js';
import { SHIPYARD as SHIPYARD_LAYOUT } from '../../world/shipyardModel.js';
import { buildingCompassDirection } from '../../systems/talk/talk.js';
import { TRANSPORT_MODES } from '../../systems/transport.js';
import { seaTestSpawn, TEST_SEA, TEST_SEA_TEXT } from '../../systems/testRoom.js';
import { TERRAIN_SIZE } from '../../world/terrain/terrainSampler.js';
import { floorLanding } from '../../player/enterExit.js';
import { storedSession } from '../../net/accountClient.js';
import { appStorage } from '../../systems/appStorage.js';
import { messageBox } from '../../systems/notify.js';
import { discoverLocation } from '../../systems/discovery.js';
import { isChannelBus, shardOf } from '../../net/hubShards.js';
import { rrEnabled } from '../../systems/roleplayRealism/rrInstall.js';
import { rrFortProximityLines } from '../../systems/roleplayRealism/rrQuestLine.js';
import { setLastLocationKeyTo } from '../../systems/worldDataVariants.js';
import { startTutorialTour } from '../../ui/tutorialPopup.js';
import { csaCall } from './sailing.js';

export function createSeaRig(cx) {
  const { params } = cx;

  // A CHANNEL LINK'S ROOM - the hub's or a region's (part two): this account's own shard of it (net/hubShards.js
  // shardOf, by the session's account, which the token's subject is) once a relay has said it keeps them; else the
  // channel itself, which tells a link of this build its shard (`hub`) when it does. Remembered between pages, so a page
  // joins its shard at once rather than by way of the bus. Any other room is itself.
  // AUDIT SCALE II C-2: REMEMBERED PER RELAY - the relay's own address beside the key. One flag for every relay let a
  // `?server=` visit to a staging relay with the shards send the next page on production to a shard production's relay
  // refuses (and a rolled-back staging relay pull production's page off its shards)
  const HUB_SHARDS_SEEN_KEY = 'dfjs.hubShards';
  const hubShardsSeenKey = () => `${HUB_SHARDS_SEEN_KEY}@${cx.online?.url ?? ''}`;
  const channelLinkRoom = (room) => {
    if (!isChannelBus(room)) return room;
    let seen = null;
    try { seen = appStorage()?.getItem?.(hubShardsSeenKey()) ?? null; } catch { seen = null; }
    return seen === '1' ? (shardOf(room, storedSession(appStorage())?.id) ?? room) : room;
  };

  const questInitAtGameStart = () => {
    if (cx._questStarted) return;
    if (!cx.questBridge) { cx._questStartPending = true; return; }
    cx._questStarted = true;
    cx.questBridge.initAtGameStart();
    startTutorialTour();   // TUT1: TUO's welcome tour, where DFU's _TUTOR__ spoke its first page (questBridge.js GAME_START_QUESTS)
    // StartGameBehaviour.OnStartGame's two listeners in Better Ambience (the fog, the rain source), and
    // Immersive Footsteps' ModCompatibilityWarning_OnStartGame - the box a DFU player sees with both strides on.
    betterAmbience.onStartGame();
    reportModCompatibilityIssues({ showText: (lines) => messageBox(lines) });   // through the one door - still a PUSH over what is open, which is the seam's default and B5's law for every DaggerfallUI.MessageBox
  };

  let rideOutEdge = null;   // resolved once the start pixel stands (its locOrigin exists by then); false = no location

  const seaTest = () => {
    if (cx.seaTestStage === 0) {
      if (!cx.navalOn()) { cx.seaTestWanted = false; cx.townTalk.say(TEST_SEA_TEXT.refused); return; }
      cx.seaTestStage = 1;
      // (owner incident 2026-11-29, "Water test dropped me into the water"): the shore pixel beside the Bay, never the open sea pixel
      const spawn = seaTestSpawn(params);
      cx._teleportToPixel(spawn.pixel.x, spawn.pixel.y).then(() => { cx.seaTestStage = 2; }, (e) => { cx.seaTestWanted = false; console.warn('[testroom] sea battle: the shore was not reached', e); });
      return;
    }
    if (cx.seaTestStage === 1) return;   // the shore still standing
    if (cx.seaTestStage === 2) {
      // feet on the beach facing the sea (or, under &afloat=1, in the water 50 m off it) - placed the frame the shore
      // stands, before the hulls are asked for, so a load without boats leaves the player ASHORE
      const spawn = seaTestSpawn(params), tr = cx.state.pixelTranslation(spawn.pixel.x, spawn.pixel.y);
      const fx = tr[0] + spawn.feet[0], fz = tr[2] + spawn.feet[1];
      const fy = spawn.afloat ? cx.tvSeaY() + 0.3 : (cx.surfaceAt(fx, fz) ?? cx.player.pos[1]);
      cx.player.spawn(fx, fy, fz); cx.cam.yaw = spawn.yaw; cx.lookFilter.settle();
      cx.seaTestStage = 2.5;
      return;
    }
    if (!cx.csa.ready()) return;   // her hulls still loading - the player stands on the beach meanwhile
    if (cx.seaTestStage === 2.5) {
      const spawn = seaTestSpawn(params), tr = cx.state.pixelTranslation(spawn.pixel.x, spawn.pixel.y);
      // afloat: the hull under the feet as before (her bow the way with the most sea); ashore: moored at the berth, bow seaward
      const at = spawn.afloat ? [cx.player.pos[0], cx.tvSeaY(), cx.player.pos[2]] : [tr[0] + spawn.berth[0], cx.tvSeaY(), tr[2] + spawn.berth[1]];
      let bow = [Math.sin(spawn.bow), 0, Math.cos(spawn.bow)], sea = -1;
      if (spawn.afloat) for (let k = 0; k < 8; k++) {   // the way with the most sea before land
        const a = (k * Math.PI) / 4, run = cx.tvSeaLandAlong(at, Math.sin(a), Math.cos(a));
        if (run > sea) { sea = run; bow = [Math.sin(a), 0, Math.cos(a)]; }
      }
      let boat = null;
      csaCall(() => { boat = cx.csaRuntime.PlaceBoat(at, bow, TEST_SEA.hull, 0, cx.csaTerrainOf(cx.csaPixelAt(at[0], at[2]))); });
      if (!boat) { cx.seaTestWanted = false; cx.townTalk.say(TEST_SEA_TEXT.refused); return; }
      if (spawn.afloat) csaCall(() => cx.csaRuntime.StartSailing(boat)); else cx.townTalk.say(TEST_SEA_TEXT.ashore, 4);
      cx.seaTestStage = 3;
      return;
    }
    if (!cx.csaRuntime?.isSailing() || !cx.naval) return;   // at her helm first
    cx.seaTestWanted = false;
    const f = cx.player.pos, heading = Math.atan2(cx.csaRuntime.state.CurrentBoat.GameObject.worldMatrix()[8], cx.csaRuntime.state.CurrentBoat.GameObject.worldMatrix()[10]);
    for (const off of [0.6, -0.6, 1.1, -1.1, 0, 1.6, -1.6, Math.PI]) {   // off her bow, on open water
      const b = heading + off;
      if (!cx.navalIsWater(f[0] + Math.sin(b) * TEST_SEA.range, f[2] + Math.cos(b) * TEST_SEA.range, TEST_SEA.hull)) continue;
      cx.naval.spawnShip(TEST_SEA.foe, { range: TEST_SEA.range, bearing: b });
      cx.townTalk.say(TEST_SEA_TEXT.begun);
      return;
    }
    cx.townTalk.say(TEST_SEA_TEXT.noRoom);
  };
  const rideOut = () => {
    if (rideOutEdge === null) rideOutEdge = cx.locationLandingFor(cx.startPixel.x, cx.startPixel.y, { noMarkers: true }) ?? false;
    const edge = rideOutEdge;
    const groundThere = !!edge && Number.isFinite(cx.heightAt(edge.pos[0], edge.pos[2]));
    if (edge && !groundThere && (cx.building || cx.queue.length || cx.inFlight.size)) return;   // the neighbour is still coming - next frame
    cx.rideOutWanted = false;
    if (groundThere) {
      const pos = floorLanding(cx.collider, edge.pos, cx.ARRIVAL_REACH, cx.ARRIVAL_LIFT);
      cx.player.spawn(pos[0], pos[1], pos[2]);
      cx.cam.yaw = edge.yaw;
    } else if (edge) {
      console.warn('[testroom] ride out: no terrain under the edge landing after the ring built - mounting where you stand');
    }
    cx.setTransportModeHere(TRANSPORT_MODES.Horse);
    console.log(`[testroom] ride out: mounted ${groundThere ? 'outside the location, facing it' : 'where you stand'}`);
  };

  // FindGroundPosition (CreateDroppedLootContainer): the pile lands
  // on the ground BELOW the player, not at the motor's height
  const dropFeet = () => {
    const p0 = cx.walkMode ? [...cx.player.pos] : [...cx.cam.pos];
    const d = cx.collider.raycast(p0, [0, -1, 0], 10);
    if (Number.isFinite(d)) p0[1] -= d;
    return p0;
  };

  // T3d: the Where-is directory follows the player's LOCATION PIXEL
  // (DFU's TalkManager builds its list for PlayerGPS.CurrentLocation).
  // On pixel crossing, townTalk's topics swap to the new pixel's
  // named-building data; doors and the player resolve in the pixel's
  // LOCATION frame (the floating origin is a pure translation, so the
  // compass answers survive - the invariance is pinned). Names ride
  // the pixel's OWN region; the People faction stays on the boot
  // region (the recorded cross-region flag).
  let _topicsKey = false;   // false = never synced (null topics is a real state)
  /**
   * The player in the location frame the building directory is built in: syncTopics owns that frame, so it hands the
   * same closure to the talk topics and to the compass reads below (one writer, one space). Null outside a location,
   * which is the wilderness.
   */
  let _talkPlayerPos = () => null;
  let _portDocksWait = null;   // SHIPYARDS-FOUND: the port town whose docks row waits on its harbour's sounding (docksWaitOf) - above syncTopics, its writer (BOOT-TDZ)
  function syncTopics() {
    let cur = null;
    for (const p of cx.built.values()) {
      const t = cx.state.pixelTranslation(p.px, p.py);
      const lx = cx.cam.pos[0] - t[0], lz = cx.cam.pos[2] - t[2];
      if (lx >= 0 && lz >= 0 && lx < TERRAIN_SIZE && lz < TERRAIN_SIZE) { cur = p; break; }
    }
    const key = cur ? `${cur.px},${cur.py}` : null;
    if (key === _topicsKey) {
      // SHIPYARDS-FOUND: a port town's docks row joins its directory once the book has sounded its harbour (a frame or more
      // after the crossing) - its places handed again then, once; a frame with none waiting asks nothing
      if (_portDocksWait && cur && docksBerthOf(_portDocksWait)) { const loc = _portDocksWait; _portDocksWait = null; cx.townTalk.setPorts(portPlacesOf(cur, loc)); }
      return;
    }
    // The crime clear moved to the frame loop's rect edge. It was read as this pixel crossing being
    // OnExitLocationRect, but DFU's event fires on leaving the widened town rect (PlayerGPS.cs:702-716), well inside
    // the same map pixel; guards were chasing a fleeing player all the way to the pixel border.
    _topicsKey = key;
    const dfLocation = key ? cx.locationIndex.get(key) : null;
    cx._musicLoc = dfLocation ?? null;   // the music context's location half
    // PlayerGPS.OnMapPixelChanged (TravelOptionsMod.cs:382, handler :425-429): the junction map's non-forced disable
    // and the rects for the pixel the player now stands in. And OnRegionIndexChanged (:383, :438-445) on the same
    // crossing, because the region is a property of the pixel. Four of the mod's five Start subscriptions had no
    // caller; the fifth (OnEncounter) is wired at the seam below.
    if (cx.travelOptions) {
      cx.travelOptions.onMapPixelChanged(cx.playerTravelPixel());
      const _region = cx._questRegionIndex();
      if (cx._travelRegionSeen !== null && _region !== cx._travelRegionSeen) cx.travelOptions.onRegionIndexChanged();
      cx._travelRegionSeen = _region;
    }
    // RR3: RoleplayRealism.PlayerGPS_OnMapPixelChanged (:270-297) - the fort's tracks, AddHUDText for 5 seconds
    if (rrEnabled()) { const _px = cx.playerTravelPixel(); for (const line of rrFortProximityLines(_px.x, _px.y)) cx.townTalk.say(line, 5); }
    // WorldDataVariants.SetLastLocationKeyTo - the location the variant getters answer for (PlayerGPS.cs's own call on the pixel change)
    if (dfLocation) setLastLocationKeyTo(dfLocation.regionIndex, dfLocation.locationIndex ?? 0);
    // TV-slice: entering a location's pixel DISCOVERS it (PlayerGPS
    // DiscoverCurrentLocation on the location-rect entry) - the write
    // half of the travel map's visibility law; fast-travel arrivals
    // land here too, so one writer covers both.
    if (dfLocation) {
      discoverLocation(dfLocation.mapTableData.mapId, {
        regionName: cx.maps.getRegionName(dfLocation.regionIndex), locationName: dfLocation.name,
      });
    }
    if (!cur || !dfLocation || !cur.locBlocks) { _talkPlayerPos = () => null; cx.townTalk.setTopics(null); return; }
    const { px, py } = cur;
    const lo = cur.locOrigin;
    _talkPlayerPos = () => {
      const t = cx.state.pixelTranslation(px, py);
      const pos = cx.walkMode && cx.playerSpawned ? cx.player.pos : cx.cam.pos;
      return [pos[0] - t[0] - lo[0], pos[1] - t[1] - lo[1], pos[2] - t[2] - lo[2]];
    };
    cx.townTalk.setTopics({
      exteriorBuildings: dfLocation.exterior.buildings,
      // the questor pool's SetLayoutData identities - the same
      // locationIndex npcSession's own guard reads (_questLoc()), and
      // the mapId SetLayoutData stamps into every NPCData.
      locationIndex: dfLocation.locationIndex ?? 0,
      mapId: dfLocation.mapTableData?.mapId ?? 0,
      blocks: cur.locBlocks,
      doors: cx.buildingDoors.filter((e) => e.pixelKey === key).map((e) => ({
        dfBlock: e.dfBlock, recordIndex: e.recordIndex,
        position: [e.door.matrix[12] - lo[0], e.door.matrix[13] - lo[1], e.door.matrix[14] - lo[2]],
      })),
      locationName: dfLocation.name,
      regionName: cx.maps.getRegionName(dfLocation.regionIndex),
      regionIndex: dfLocation.regionIndex,
      playerPos: () => _talkPlayerPos(),
      yards: cur.merchantYards ?? null,   // YARDS-FOUND: the town's Stable and Wagon Yard, rows of its directory (scenes/townTalk.js rebuildDirectory)
      ports: portPlacesOf(cur, dfLocation),   // SHIPYARDS: a port town's shipyard, crew hall, lighthouse and docks, rows of its directory too
    });
    _portDocksWait = docksWaitOf(dfLocation, cur?.px, cur?.py);
  }
  /**
   * SHIPYARDS-FOUND (Nerd-Garden-Co: "Everything should show on the map/overworld and be able to be asked by NPCs"): A
   * PORT TOWN'S PLACES AS ROWS OF ITS TALK DIRECTORY, in the location frame (systems/portPlaces.js portDirectoryRows): its
   * shipyard and lighthouse where the town's layout placed them, the CREW HALL at the crewmaster's table inside the
   * shipyard (world/shipyardModel.js SHIPYARD.points), and the DOCKS - the first berth's quay of the harbour the book has
   * sounded off this town's shore (systems/naval/harbourBook.js, the scene's frame: its pixel's translation and the
   * location's origin taken off), once it has; the frame hands them again as it is sounded (`docksWaitOf`).
   */
  function portPlacesOf(p, dfLocation) {
    const berth = dfLocation && p?.locOrigin ? docksBerthOf(dfLocation) : null;
    const docks = berth ? sceneToLocationXZ(berth, cx.state.pixelTranslation(p.px, p.py), p.locOrigin) : null;
    return portPlaceRows(p?.portSites, SHIPYARD_LAYOUT.points.crewmaster, docks, dfLocation?.name);
  }
  /** SHIPYARDS-FOUND: the first berth of the harbour the book has sounded off a town's shore - its scene point [x, z] -
   *  or null (none sounded yet, or a shore with no berth). */
  function docksBerthOf(dfLocation) {
    try { return cx.harbourBook.get(`port:${maskMapId(dfLocation.mapTableData?.mapId ?? 0)}`)?.harbour?.berths?.[0]?.pos ?? null; } catch { return null; }   // the book stands below the stream
  }
  /** SHIPYARDS-FOUND: the town whose docks row is still to come - one whose harbour the book sounds (csaIsPortTown, the
   *  book's own test: AUDIT SHIPYARDS L3-2 - the shipyard's test, asked here, kept a seat's docks to a second visit and
   *  waited for ever on a harbour the book never sounds) and has not sounded yet - or null; the frame hands the talk
   *  window its rows again once it is (`_portDocksWait`). */
  function docksWaitOf(dfLocation, px, py) {
    if (!dfLocation || docksBerthOf(dfLocation)) return null;
    try { return cx.csaIsPortTown(px, py) ? dfLocation : null; } catch { return null; }   // the book's test stands below the stream
  }
  /**
   * GetBuildingCompassDirection (TalkManager.cs:1203-1236), %di's local arm, the one both consumers ask for by that
   * name: the answer pipeline's GetKeySubjectLocationCompassDirection and questMacros' %di over a Place's building.
   * One closure, because the frame and the directory are this host's to hand over.
   */
  const talkBuildingCompassDirection = (buildingKey) => buildingCompassDirection({
    listBuildings: cx.townTalk.directory,
    playerPos: _talkPlayerPos(),
    isPlayerInside: (cx.modes?.mode ?? 'exterior') !== 'exterior',
    currentBuildingKey: cx.modes?.interiorBuilding?.buildingKey ?? 0,
  }, buildingKey);

  return { hubShardsSeenKey, channelLinkRoom, questInitAtGameStart, seaTest, rideOut, dropFeet, syncTopics, talkBuildingCompassDirection };
}
