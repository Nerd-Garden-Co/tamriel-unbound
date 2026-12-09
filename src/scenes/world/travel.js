// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the teleport core and its landings, the court's release, the ship's boarding and the linked cabin (the world.js split, WORLD-SPLIT section 3).
// createTravel(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
import { skyMinutes } from '../../systems/worldTick.js';
import { hudFade } from '../../ui/fadeLayer.js';
import { cacheScene, LOOT_CONTAINER_TYPES, restoreCachedScene, worldSceneName } from '../../systems/sceneCache.js';
import { ETHER_SEA_TITLE, inEther } from '../../world/ethericSea.js';
import { REPOSITION, shipMemory, shipRestorePos, shipTransition } from '../../systems/ship.js';
import { StreamingWorldState } from '../../world/streamingWorld.js';
import { deckPose as csaDeckPose, localOf as csaLocalOf } from '../comeSailAway/comeSailAwayAboard.js';
import { TRIGGER_MODEL as CSA_TRIGGER_MODEL } from '../../systems/comeSailAway/comeSailAwayBoat.js';
import { crossingTarget } from '../../systems/naval/etherCrossing.js';
import { raidPoolCleared } from '../../systems/raidingParties.js';
import { STREAMING_TERRAIN_SCALE, TERRAIN_SIZE } from '../../world/terrain/terrainSampler.js';
import { floorLanding, openGroundNear, standClear } from '../../player/enterExit.js';
import { setFoeSolidProbe } from '../../systems/foeReach.js';
import { arrivalWithin, ARRIVAL_TUNABLES, arriveOrStand, createArrivalSettle, journeyLostText, journeyStoodText, landBack, setArrivalStand, setLateBuild } from '../../systems/travel/arrivalSafety.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { setLoadingPlace } from '../../ui/loadingScreen.js';
import { teleported as dwTeleported } from '../../world/deepWater/deepWaterRuntime.js';
import { _sceneCache } from './sailing.js';
import { scaleOf, wodArrivalOf } from './pixels.js';

export function createTravel(cx) {
  const { ARRIVAL_LIFT, ARRIVAL_REACH, OBSTRUCTED_ABOVE, _dwGuards, _dwRubbleCarry, _reskin, arrows, awaitedBuild, built, cam, cameraRecoiler, campFromNatives, campToNatives, camps, captainLedger, cityGuards, climbFeel, collider, csaOn, csaOnTeleport, csaPreJump, csaReanchor, csaRuntime, csaSyncColliders, destroyPixel, doorToken, droppedLoot, droppedTorches, dwFreeRubble, ensureBankCabinLink, exteriorFoes, groundFrameHeight, groundFrameNative, hazeGl, heatHaze, hitEffects, landform, locationIndex, locationLandingFor, lockOn, magic, navalStow, navalTransition, player, playerTravelPixel, queue, refreshSeason, restandHeight, seasons, setTransportModeHere, snowfall, state, syncTopics, townTalk, tvSeaY, walkMode, windfall, wod, wodCarry, wodSlots } = cx;

  // `modEvent` names the Seasons mod's event this teleport IS in
  // DFU - 'travel' (DaggerfallTravelPopUp.OnPostFastTravel, the travel
  // popup's arm alone) or 'load' (SaveLoadManager.OnLoad, a quickload
  // and the classic import) - and null for the rest (the court release,
  // the ship, the recall, the teleport service, a quest's respawn, the
  // cemetery), which raise neither in DFU: their terrains'
  // OnInstantiateTerrain is the only word the mod hears, and the
  // per-pixel build raises that. Every teleport used to raise the
  // travel event: a forced apply and a rebuild of the season's atlases
  // on each, and the load's own two-step apply never on a load.
  /** AUDIT CAPTAIN'S SEA G2/P7: the landing _teleportToPixel made for a pixel this game does not stream ('ether': past the
   *  Veil, 'edge': past the map), said once the player stands - or null. */
  let _unstreamedLanding = null;   // declared above its door (BOOT-TDZ2's law)
  let _latchSince = 0;
  let _walking = false;   // a walked journey's panel was up on the last frame
  setFoeSolidProbe((p) => collider.insideSolid(p));   // the exterior's solids hold the street's foes, which the travel map counts
  const _settle = createArrivalSettle({ collider, player, queue: () => queue, now: () => performance.now() / 1000, dry: (floor) => floor >= tvSeaY() });
  // A jump with no way back that failed for good (arriveOrStand) is set down here: the motor held over the pixel the
  // frame stands on, and once that pixel has built the body stood on open ground at the arm's own point (a load's
  // saved place, the abyss's) or its location's edge. A pixel that never builds holds the motor no longer than its
  // bound: the body is let go at the location's edge, where its ground will stand.
  let _standing = null;
  setArrivalStand((native) => {
    _standing = { px: state.current.x, py: state.current.y, native, since: performance.now() / 1000 };
    if (walkMode) cx._seasonHoldKey = `${state.current.x},${state.current.y}`;
  });
  // a build that lands after its bound, once the way back moved the frame, publishes a pixel the unload never reaches
  // (it walks `state.loaded` alone); the stream's own pump lets such a pixel go the same way
  setLateBuild((entry) => {
    if (!entry || built.get(`${entry.px},${entry.py}`) !== entry || state.loaded.has(`${entry.px},${entry.py}`)) return;
    destroyPixel(entry.px, entry.py);
    console.warn(`[travel] pixel ${entry.px},${entry.py} landed past its bound once the frame had moved - let go`);
  });
  function standNow({ px, py, native }) {
    const key = `${px},${py}`, ready = built.has(key);
    // the arm's own point counts only on the pixel the frame stands on (a teardown that threw before it moved keeps the
    // old frame, where a point of the new place lies far off any ground)
    const near = native ? state.localFromWorld(native.x, native.z) : null;
    const own = near && near[0] >= 0 && near[0] < TERRAIN_SIZE && near[1] >= 0 && near[1] < TERRAIN_SIZE ? near : null;
    const landing = own && ready ? null : locationLandingFor(px, py);
    const raw = landing?.edgePos ?? (own ? [own[0], player.pos[1], own[1]] : player.pos);
    const dry = (floor) => floor >= tvSeaY();
    const pos = openGroundNear(collider, raw[0], raw[2], { dry }) ?? openGroundNear(collider, raw[0], raw[2]) ?? standClear(collider, floorLanding(collider, raw), { dry });
    if (cx._seasonHoldKey === key) cx._seasonHoldKey = null;
    if (walkMode) { player.spawn(pos[0], pos[1], pos[2]); cx.playerSpawned = true; }
    cam.pos = [pos[0], pos[1] + (walkMode ? 0 : 40), pos[2]];
    if (landing) cam.yaw = landing.yaw;
    console.warn(`[travel] a failed arrival set down at ${pos[0].toFixed(1)},${pos[2].toFixed(1)}${ready ? '' : ' - its pixel never built'}`);
  }
  // the frame's word on the arrival, before it holds the motor: a latch no arrival has tended for twice the build's bound
  // is let go (an await that never settled kept every mover refusing for good), and an outdoor landing the late
  // colliders closed round is stood clear - indoors the exterior's solids are not the body's
  function arrivalFrame() {
    if (cx._seasonStraightening && performance.now() / 1000 - _latchSince > 2 * ARRIVAL_TUNABLES['world.travel.arrival.build_timeout_s']) {
      cx._seasonStraightening = false;
      console.warn('[travel] the arrival latch outlived its build - let go');
    }
    if (cx._seasonStraightening) return;
    if ((cx.modes?.mode ?? 'exterior') !== 'exterior') { _settle.disarm(); _walking = false; _standing = null; return; }
    if (_standing && (built.has(`${_standing.px},${_standing.py}`) || performance.now() / 1000 - _standing.since > ARRIVAL_TUNABLES['world.travel.arrival.stand_wait_s'])) { const at = _standing; _standing = null; standNow(at); }
    // a walked journey (the map's default land trip) ends where the body walked, a landing nothing tested: the late
    // structures stand round it as round a jump's
    const walking = !!cx.travelOptions?.isTravelActive;
    if (_walking && !walking && walkMode) _settle.arm();
    _walking = walking;
    const moved = _settle.frame();
    if (moved) console.warn(`[travel] a late collider closed round the landing - stood clear at ${moved[0].toFixed(1)},${moved[2].toFixed(1)}`);
  }
  /** AUDIT CAPTAIN'S SEA G2/P7: A PIXEL THE WORLD DOES NOT STREAM - a save made past the Veil loaded under the sea's kill
   *  door, a continent's loaded with its land off - lands where the world stands: past the Veil at the way home (the last
   *  crossing out's waters, else the open Abecean), else the Bay's own nearest pixel; said once it stands
   *  (`_unstreamedLanding`). Its load list held no pixel, and the build threw on it (the start menu's Load: "boot
   *  failed"). The pixel to land at instead, or null where `px`,`py` streams. */
  const _streamedLanding = (px, py) => {
    if (StreamingWorldState.streams(px, py)) return null;
    const home = inEther(px, py) ? crossingTarget('home', captainLedger.crossedFrom()) : { px: Math.max(0, Math.min(999, Math.floor(px) || 0)), py: Math.max(0, Math.min(499, Math.floor(py) || 0)) };
    console.warn(`[world] pixel ${px},${py} does not stream in this game - landed at ${home.px},${home.py}`);
    _unstreamedLanding = inEther(px, py) ? 'ether' : 'edge';
    return home;
  };
  async function _teleportToPixel(px, py, localPos = null, { grounded = false, arriveMinutes = null, reposition = REPOSITION.None, travelStart = null, modEvent = null, resolveArrival = null } = {}) {
    // CameraRecoiler's StreamingWorld_OnInitWorld (:178-183): "player can be moved by one system or another with
    // swaying active", so the sway does not ride a fast travel, a teleport or a load's landing to the new place.
    cameraRecoiler.reset();
    climbFeel.reset();   // AUDIT CLIMB-ARC F6: no climb's turn or cue rides a teleport
    // AUDIT CAPTAIN'S SEA G2/P7: a pixel this game does not stream lands where the world stands - before the helm's word
    const unstreamed = _streamedLanding(px, py);
    if (unstreamed) { px = unstreamed.px; py = unstreamed.py; localPos = null; resolveArrival = null; }
    dwTeleported(performance.now() / 1000); doorToken.jumping();   // OnTeleportToCoordinates' grace   // a jump - the next room's token minted while the destination streams
    if (modEvent !== 'load') navalStow();   // a jump's sea stowed first - never a load's
    // (FIELD BUGS): the helm let go before the jump, so the landing below is the last word on where
    // the player stands. A load's start (OnStartLoad) and a fast travel (OnPreFastTravel) let it go themselves, and a
    // party's journey only once its arrival is certain (`resolveArrival`, fastTravelTo) - every other jump here
    if (modEvent == null && !resolveArrival) csaPreJump();
    csaOnTeleport();   // OnTeleportToCoordinates - the waves, a tenth of a second on
    navalTransition();   // NAV-H: the sea at the old place is gone with it (its ships were never a save's)
    // AUDIT OW5 J2 (the audit before the merge): A JUMP STOPS A ROUTE'S WALK - a fast travel taken from the map mid-journey,
    // a guild's teleport, a Recall, a respawn, the party's journey to its leader, the staff's /tp. The port's own route
    // journey (the Overworld's, a party's walk) aims at its current LEG, which a jump leaves behind: it walked on from the
    // new place straight at the old leg, over the peaks, the view risen over it. Stopped through the panel (the mod's
    // Camp: its destination kept), the map's Resume plans it again from here (AUDIT OW4 J4). A load keeps nothing to stop,
    // and a journey of the mod's own (no route) still aims at its destination from wherever it stands, as the mod does
    if (modEvent !== 'load' && cx.travelOptions?.route && cx.travelOptions.isTravelActive) cx.travelOptions.messages.pauseTravel();
    cx.modes?.abortTransition?.();   // a door build still in flight lands in the world being left - it frees itself instead of publishing
    // A1: a fast travel is where the calendar jumps WEEKS - straighten
    // the season BEFORE the destination pixel builds, or the arrival
    // is skinned for the month the player left and the frame loop
    // rebuilds it a moment later. ROAD-Ar (R1): off the ARRIVAL clock,
    // which the caller passes - performFastTravel raises time AFTER
    // TeleportToCoordinates (:333, :344) and the port keeps that order,
    // so the one clock still reads the departure date here and reading
    // it straightened nothing. No re-skin sweep either way: the
    // teardown below is a real unload (CollectLooseObjects and all).
    refreshSeason(arriveMinutes ?? skyMinutes());   // TIME1: the sky's
    cx._seasonStraightening = true;   // ...and no frame polls it back off the live clock until the destination stands
    _latchSince = performance.now() / 1000; _settle.disarm(); _standing = null;
    // A throw anywhere in the teardown, or a build that never lands, left the latch up for good: the frame held the
    // motor, and every mover (fast travel, the guild, Recall, boarding, /unstuck) refused under a black screen
    let dest;
    try {
      _reskin.clear();   // ...and the frame's own re-skin has nothing left to re-skin
      cx._seasonHoldKey = null;    // ...nor a held motor: the spawn below re-anchors it anyway
      cx._wasInLocationRect = false;   // F062: ResetState (:398-401) - no exit event on arrival
      if (modEvent !== 'load') cx.routByJump();   // RVN10 (Feud-Arc.md 21.2): a jump out of a fight routs me - never a load's
      // AUDIT 39: CleanupUntrackedObjects (StreamingWorld.cs:1620-1644,
      // on SaveLoadManager_OnStartLoad) - "remove loose enemies,
      // missiles, etc. on load or new game" - and the same sweep a
      // teleport reaches through ClearStreamingWorld (:993-998). The
      // destroyPixel loop below is NOT it: its pool hook is
      // collectPixel, which frees corpse batches and clears corpse
      // flags and never touches the live records, so a quickload
      // mid-fight left the fight standing and restoreWorld spawned the
      // save's copies on top of it. The distance cull spares anything
      // that has detected you, so nothing else was going to.
      cx.handOverSiteFoes();
      exteriorFoes.clearLive();
      wodCarry.clear();   // WOD3/WOD4: a sweep is an unload - nothing carries past it
      for (const list of _dwRubbleCarry.values()) for (const r of list) dwFreeRubble(r);   // AUDIT DW-F: nor does a rebuild's rubble
      _dwRubbleCarry.clear();
      _dwGuards.clear();   // AUDIT DW-F: the guards went with clearLive (above)
      wodSlots.clear();   // AUDIT BRANCH (WoD) L1-3: ClearStreamingWorld - every slot pooled out of range, so the teardown below pools nothing
      cityGuards.clearLive();
      lockOn.unlock();   // AUDIT 62 F16: destroy()/removeFoe empties the pool WITHOUT flagging `dead`, so lockOn's death break never fires on the orphan the lock still holds
      raidPoolCleared();   // FIELD BUGS RAID-WORD: the raiders and defenders the sweep took (exteriorFoes and cityGuards clearLive, above) hold the raid's places no longer
      magic.clearMissiles();
      arrows.arrows.length = 0;   // the flights own no GL objects - the mesh is the host's cache
      // PERF-EXT21: AND THE GRASS FIELD. `state.init` below re-anchors the
      // scene with no offset to ride, so a field kept across it would stand
      // the old place's blades - at the old place's heights - wherever they
      // fell in the new one. It always did: this sweep never reached the
      // field, and the first pixel crossing after the arrival was what threw
      // it away. The crossing keeps its field now (shiftOrigin), so the new
      // world's empty field is said here, and the next frame starts one.
      cx.labGrassField = null;
      // BLOOD1 AUDIT 2 : THE BLOOD GOES WITH THE WORLD. The
      // ring, the chunks in the air and the ceilings' drips are all in
      // SCENE space, and `state.init` below starts a NEW scene frame -
      // mapOrigin moved, x/z compensation zeroed - with no recentre
      // offset to ride. Every mark laid before a fast travel, a quickload
      // or a teleport kept its old local coordinates in the new frame, so
      // a fight's blood reappeared at the same spot in the next town,
      // floating or buried wherever the ground differed. The interior
      // host clears its pool on every door for this reason; this is the
      // world host's door. clear() is safe HERE (the dungeon's is not):
      // this pool is built with no `onSpawn`, so it owns its splash
      // batches and this is the one place they are freed.
      hitEffects.clear();
      // AUDIT LW-II-2 H9: AND A BAND'S HIDEOUT STOOD, let go beside the camps - its tents, fire and pile in the old frame, its
      // people the old place's. The open-world frame let it go a second later, the camp stood in the new frame meanwhile
      cx._livingHideoutsHost?.clear();
      // AUDIT SURV-TIERS (the third pass): AND THE CAMPS, the same frame's. A camp stands in scene space too, spared by
      // the pixel sweep (AUDIT SURV B: the pool outlives the streaming), and `state.init` below moved the origin under it
      // with no offset to ride: a tent pitched by Daggerfall stood beside the traveller in Wayrest, and the next save
      // and the wire said so. The player's own go through natives across the new frame and stand where they were
      // pitched; a peer's come back on their owner's next word.
      const campsHeld = camps.snapshot(campToNatives);
      camps.destroyAll();
      for (const key of [...built.keys()]) {
        const [bx, by] = key.split(',').map(Number);
        destroyPixel(bx, by);
        state.release(bx, by);
      }
      queue.length = 0;
      queue.push(...state.init(px, py));
      if (wod) wodSlots.step(px, py, state.terrainDistance, StreamingWorldState.onMap);   // AUDIT BRANCH (WoD) L1-3: InitWorld's first UpdateWorld
      cx._wodArrival = wodArrivalOf(queue);   // WOD6: this arrival's first grid, its player at the new frame's origin
      camps.restore(campsHeld, campFromNatives);   // AUDIT SURV-TIERS (the third pass): the camps, in the new frame
      // P9: THE CACHE'S INVALIDATION, STATED. `state.init`
      // re-anchors the floating origin by up to 32,768 units and returns
      // no offset, so the recenter bump at the frame's end cannot see
      // this one - and the door cache keys on that generation. It is
      // safe today only INCIDENTALLY: the loop above destroys every
      // built pixel first and each removal bumps the counter, so the
      // cache is empty by the time the origin moves. That is a law
      // resting on the order of two unrelated statements. One bump here
      // and the cache is invalid because the ORIGIN moved, which is the
      // reason, rather than because a splice happened to run first.
      cx.doorGeneration += 1;   // WORLD-HOVER: the origin was re-anchored, so every door's WORLD matrix moved with it
      cx.terrainGen.readAhead(queue);   // the world cache's records for the new grid, read before their builds ask
      cx.bountyFarms?.destroyAll();   // the frame moves under it - it stands again from the bounty, in the new one
      cx.quays?.destroyAll();   // QUAYS: and the quays - stood again off the harbours found in the new one
      cx.lefay?.destroyAll();   // and the monument - stood again the next frame that finds Privateer's Hold built
      cx.poiHost?.destroyAll();   // and the POIs - stood again the next frame off the new anchor
      cx.merchantYards?.destroyAll();   // and the yards - stood again the next frame, in the new frame
      cx.portHost?.destroyAll();   // SHIPYARDS: and the shipyards and lighthouses, the same
      cx.wardenShows?.destroyAll();   // WARDEN1: and a throw in flight - its team set down where it landed
      cx.riteHost?.destroyAll();   // and the faithful's circle - its faithful went with the live pools; it stands again the next frame
      csaReanchor(state.initOffset);   // FIELD-CSA1: and every placed boat with it
      // AUDIT ENVIRONS I2: AND THE SNOW, THE WIND AND THE HAZE, by the same move. Each keeps scene places a recentre
      // carries (their offsetOrigin), and `state.init` gives none to ride: the snow's window and ring held the old place's
      // tracks round the arrival - its first stamp a trench from the departure, written to the save at the arrival's
      // places - and the leaves in the air blew on at the new pixel. The arrival's haze reads its layer afresh.
      snowfall.offsetOrigin(state.initOffset);
      windfall.offsetOrigin(state.initOffset);
      hazeGl?.offsetOrigin(state.initOffset);
      heatHaze.reset();
      cx._streamSince = null;   // PERF-EXT24 (the review): the sweep ended the old world's stream - the new one's two seconds start at its first pump
      // (FIELD BUGS "Respawning high in the air after death"): THE EYE STANDS ON THE NEW PIXEL
      // WHILE IT BUILDS. The frames of the awaits below feed `cam.pos` to the streamer, which reads it in the new frame -
      // whose own pixel is the square [0, TERRAIN_SIZE) - and an eye outside that square is a pixel change: the whole new
      // world moved 819.2 over mid-build, and the landing, reckoned on the pixel at its unmoved place, stood over a
      // neighbour not yet built, where the floor ray found nothing and the arrival hung ARRIVAL_LIFT up (TL2's edge
      // landing the same) - a 42-unit fall, 185 health off a body revived at half. An open-world eye is always in the
      // square (the origin follows it); a dungeon's, a castle's or the drowned dungeon's is at that interior's own
      // coordinates, and the respawn, Recall, a quest's teleport and the cemetery all leave a dungeon for here
      const eye = walkMode ? player.pos : cam.pos;
      if (!(eye[0] >= 0 && eye[0] < TERRAIN_SIZE && eye[2] >= 0 && eye[2] < TERRAIN_SIZE)) {
        if (walkMode) player.spawn(TERRAIN_SIZE / 2, player.pos[1], TERRAIN_SIZE / 2);
        cam.pos = walkMode ? player.eyeAt() : [TERRAIN_SIZE / 2, cam.pos[1], TERRAIN_SIZE / 2];
      }
      cx._loadingDest = { x: px, y: py }; setLoadingPlace(cx.placeAtPixel(px, py));   // LOAD1: the loading screen's place, named before the build is waited on
      const first = queue.shift();
      if (cx.seasonsActive && modEvent === 'travel') await seasons.onPostFastTravel().catch((e) => console.warn('[seasons] travel:', e?.message ?? e));   // SIB1: OnPostFastTravel, off the arrival month (SIB2: the travel popup's arm alone)
      if (cx.seasonsActive && modEvent === 'load') await seasons.onLoad().catch((e) => console.warn('[seasons] load:', e?.message ?? e));   // SaveLoadManager.OnLoad - the forced apply now, the unforced one next frame (seasons.tick)
      dest = await arrivalWithin(awaitedBuild(first.px, first.py));
    } finally { cx._seasonStraightening = false; }
    if (cx.seasonsActive && modEvent === 'travel') seasons.onUpdateTerrainsEnd();   // SIB1: StreamingWorld.OnUpdateTerrainsEnd's after-travel refresh (nothing stale stands, so it asks for no rebuild)
    // TeleportToMapPixel stores the reposition method and calls InitWorld (:1076-1095); Update() applies it only once
    // the terrain update has finished (:266-295). So the RandomStartMarker arm runs here, against the pixel that has
    // just been built (its location origin, its blocks' start markers, and the streamer's new compensation) and never
    // against the pixel being left.
    // Both marker methods take this arm: Update()'s two cases fall through to the one PositionPlayerToLocation() call
    // (:279-282), and the travel hint is carried only by the one TeleportToMapPixel caches it for (:1078-1083).
    const wantsLanding = reposition === REPOSITION.RandomStartMarker
      || reposition === REPOSITION.DirectionFromStartMarker;
    const hint = reposition === REPOSITION.DirectionFromStartMarker ? travelStart : null;
    const landing = wantsLanding ? locationLandingFor(px, py, { travelStart: hint }) : null;
    const local = landing?.pos ?? localPos;
    // `grounded` is StreamingWorld.RepositionPlayer's own last argument
    // (:1587, :1592), which the location arm derives from the
    // LocationType: TRUE for every location but HomeYourShips.
    const ground = landing ? landing.grounded : grounded;
    // PositionPlayerToLocation ends in FixStanding (StreamingWorld
    // :1597-1608): the arrival is snapped to what is under it, not
    // dropped from 2u up. The pixel is built by now, so the collider
    // has its terrain and its blocks; nothing beneath leaves the +2
    // (and gravity) as the fallback it always was.
    const raw = local ?? [TERRAIN_SIZE / 2, dest.centerHeight + state.compensation[1] + 2, TERRAIN_SIZE / 2];
    // The entrance point is computed on the location's flat origin plane and FixStanding drops it onto whatever the
    // terrain actually is; a landing without grounded stands exactly where it was told (the ship's deck, which is
    // above the water the terrain would give). The arrival's ray starts well above the raw and reaches well below it,
    // since a hillside village's edge is not within ten units of the flat, in either direction. The first hit is
    // still the surface.
    let pos = walkMode && (!local || ground) ? floorLanding(collider, raw, ARRIVAL_REACH, ARRIVAL_LIFT) : raw;
    // The floor the ray found is checked against the location's own flat, because players could spawn inside the
    // building geometry. A marker standing in a building's footprint puts a roof under the ray (a floor well above
    // the flat) and the player was placed on or in the geometry. That landing is refused, and the arrival falls back
    // to the edge landing, which stands outside the blocks by construction. On a valid marker the floor is the flat
    // and nothing changes. The edge is that of the side the landing already chose; a second side roll put the player
    // at one wall facing another's way.
    if (walkMode && landing && pos[1] - raw[1] > OBSTRUCTED_ABOVE) {
      const eraw = landing.edgePos;
      pos = floorLanding(collider, eraw, ARRIVAL_REACH, ARRIVAL_LIFT);
      console.warn(`[travel] start marker at ${raw[0].toFixed(1)},${raw[2].toFixed(1)} stands in geometry (floor ${(pos[1] - raw[1]).toFixed(1)} above the flat) - landing at the edge instead`);
    }
    // ...and the edge can be a roof too - or, for a location with no markers, the very point just refused - or stand on
    // a neighbour pixel not built yet (an 8-block town's edge is 10 m into it), where the ray met nothing and the body
    // hung ARRIVAL_LIFT up for a long fall. Open ground round the edge instead.
    if (walkMode && landing && pos[1] - raw[1] > OBSTRUCTED_ABOVE) pos = openGroundNear(collider, landing.edgePos[0], landing.edgePos[2], { dry: (floor) => floor >= tvSeaY() }) ?? pos;
    // (FIELD BUGS a player: "I got stuck inside a mountain during fast travel"): a floor the ray
    // found INSIDE a rock - a World of Daggerfall mountain's inner face, or under the crown of one standing in the
    // ground - stands the body where the rock's walls cannot be seen and hold it. The nearest open ground instead.
    if (walkMode && (!local || ground)) {
      const open = standClear(collider, pos, { dry: (floor) => floor >= tvSeaY() });
      if (open !== pos) {
        console.warn(`[travel] landing at ${pos[0].toFixed(1)},${pos[2].toFixed(1)} stands inside a rock - on open ground ${Math.hypot(open[0] - pos[0], open[2] - pos[2]).toFixed(0)} away instead`);
        pos = open;
      }
    }
    // Party journeys validate after the pixel builds but BEFORE its terrain
    // landing is committed. A missing hull must not expose the seabed fallback.
    const resolved = resolveArrival ? await resolveArrival(pos) : null;
    if (resolved) pos = resolved.pos;
    if (walkMode) { player.spawn(pos[0], pos[1], pos[2]); cx.playerSpawned = true; }
    cam.pos = [pos[0], pos[1] + (walkMode ? 0 : 40), pos[2]];
    // PositionPlayerToLocation sets the facing itself, through
    // PlayerMouseLook.SetFacing (:1552-1584), so the yaw lands with the
    // position rather than being left to the caller.
    if (resolved?.yaw != null) cam.yaw = resolved.yaw;
    else if (landing) cam.yaw = landing.yaw;
    if (walkMode && (!local || ground) && !resolved) _settle.arm();   // the neighbours and the late structures stand after this
    // Q4-v: StreamingWorld.OnInitWorld - the world re-initialised at a
    // new origin (fast travel, quickload); CreateFoe's pending waves
    // invalidate across live AND scheduled quests.
    cx.questBridge?.onInitWorld();
    // AUDIT CAPTAIN'S SEA G2/P7: a landing made for a pixel this game does not stream, said where the player now stands
    // (below the arrival's statements, which the party's boat pins run over stand-ins: partyBoatTeleportFix)
    if (_unstreamedLanding) {
      townTalk.say(_unstreamedLanding === 'ether' ? `${ETHER_SEA_TITLE} is closed in this game - you wake in the Bay's waters.` : 'That ground does not stand in this game - you wake at the edge of the Iliac Bay.', 7);
      _unstreamedLanding = null;
    }

    // TK-v: TalkManager's OnMapPixelChanged / OnLoadEvent (:3593-3597,
    // :3616-3620) - a new world origin means a new building list and a
    // stale topic list
    cx.npcSession.onWorldChanged();
    // JAN1 (a player: "sometimes speaking to people gives this interaction
    // menu ... until i leave the building and re-enter"): the DIRECTORY
    // half of that same law. syncTopics runs in the EXTERIOR frame alone
    // (under the modal return), so a restore that lands the player INSIDE
    // a building - worldQuickLoad's building arm, and the boot ?load that
    // takes it before the frame loop has even started - mounted the
    // interior with `topics` still null, and nothing could re-sync until
    // the player walked back out. The Where-is directory stayed empty for
    // the whole visit and openTalkWindow's door dropped every NPC in the
    // building onto the keyed greeting chain. cam.pos is at the arrival
    // and the destination pixel is built, so the pixel walk answers here;
    // the frame loop's own call is then a no-op.
    syncTopics();
  }

  /**
   * DaggerfallCourtWindow.PositionPlayerAtLocationEntrance (:452-463) -
   * where the court puts you down.
   *
   *     DFPosition mapPixel = PlayerGPS.CurrentMapPixel;
   *     if (ContentReader.HasLocation(mapPixel.X, mapPixel.Y, out _))
   *         StreamingWorld.TeleportToCoordinates(x, y, RandomStartMarker);
   *
   * Three things are load-bearing and all three were missing. The
   * HasLocation guard: arrested in the wilderness (a guard chased you
   * out of the rect), the release moves you nowhere at all rather than
   * dumping you at a terrain origin. The TELEPORT, to the SAME pixel:
   * DFU re-initialises the world around you, which is this host's
   * _teleportToPixel - the guards, the missiles and the loose foes go
   * with it. And RandomStartMarker, which is StreamingWorld's
   * PositionPlayerToLocation (world/locationEntrance.js): a random side
   * of the town's rectangle, facing in, snapped to the nearest start
   * marker for a city.
   *
   * The markers are the location's own archive-199 record-10 editor
   * flats - the same flats buildPixel already collects for the exterior
   * NPCs - read in the LOCATION frame and handed the law with the
   * location origin, so the arithmetic below is entirely DFU's.
   */
  function positionPlayerAtLocationEntrance() {
    if (cx.worldMoveBusy()) return;   // AUDIT 68 S22: a load in flight moves the prisoner itself
    const px = playerTravelPixel();
    const dfLoc = locationIndex.get(`${px.x},${px.y}`);
    if (!dfLoc?.exterior?.exteriorData) return;   // HasLocation false - DFU teleports nowhere
    // (a player through Nerd-Garden-Co: "twice once I served my
    // sentence the game loaded me outside of a room and falling into the
    // void!"). YOU CAN BE ARRESTED INDOORS, and this is where that ended.
    //
    // The indoor watch does not carry its own court flow: it asks the
    // WORLD host for one through the `onGuardHit` seam, on purpose
    // (worldModes.js, onPlayerHurt - "the arrest interception is the
    // WORLD host's ... rather than growing a second copy"). So the whole
    // sentence can be served with `modes.mode` still 'interior' - which
    // is exactly what happens when the crime was stealing, because
    // stealing is something you do inside a shop.
    //
    // The release then teleported to the town's start marker with the
    // INTERIOR still standing: the player landed at the exterior's
    // coordinates inside a building's scene, outside its geometry, and
    // fell. Every other `_teleportToPixel` caller that can be reached
    // from indoors leaves first - teleportTo says so in as many words
    // ("you cannot teleport out of a building", G5's own note on
    // TransitionExterior) - and this one alone did not.
    //
    // It is not a departure to add it: DFU cannot be inside here at all.
    // PlayerEnterExit re-parents the player on the transition its own
    // teleport raises, so the C# has no separate line to port; the port's
    // mode machine is a seam DFU does not have, and a seam has to be
    // told. `forceExitToExterior` no-ops when already outside (its own
    // `wasInside` guard), so the wilderness and open-street arrests are
    // untouched.
    cx.modes?.forceExitToExterior();
    void teleportOrStand(px.x, px.y, null, { reposition: REPOSITION.RandomStartMarker });   // the release has no way back: set down by the town's edge
  }

  // a host jump with no way back of its own (the court's release, the cemetery's turn): tried again, then set down and said
  async function teleportOrStand(px, py, localPos = null, opts = undefined, native = null) {
    if (await arriveOrStand(() => _teleportToPixel(px, py, localPos, opts), native)) return true;
    townTalk.say(journeyStoodText());
    return false;
  }

  function cacheExteriorScene(pixel) {
    cacheScene(_sceneCache(), worldSceneName(pixel.x, pixel.y), {
      lootContainers: droppedLoot.snapshotWorld((pos) => state.worldCoords(pos))
        .map((sp) => ({ ...sp, containerType: LOOT_CONTAINER_TYPES.DroppedLoot, y: groundFrameNative(sp.nativeX, sp.nativeZ, sp.y - state.compensation[1]) })),   // AUDIT LANDFORMS C1: DFU's frame
      droppedTorches: droppedTorches.snapshot((pos) => { const wc = state.worldCoords(pos); return [wc.x, groundFrameHeight(pos[1] - state.compensation[1], pos[0], pos[2]), wc.z]; }),
      terrainScale: STREAMING_TERRAIN_SCALE,   // TERRAIN-SCALE1: the ground these heights stand on
    });
  }
  /** A scene never cached answers null and the arrival stands as the
   *  streamer built it - which is every first visit. */
  function restoreExteriorScene(pixel) {
    const arrived = restoreCachedScene(_sceneCache(), worldSceneName(pixel.x, pixel.y));
    if (!arrived) return false;
    // TERRAIN-SCALE1: an entry a save carried from before the stamp stood on the prefab's 1.5 - stood again on today's
    // ground, which the arrival has just built
    const was = scaleOf(arrived.terrainScale);
    const restand = (nx, nz, y) => { const [x, z] = state.localFromWorld(nx, nz); return restandHeight(y, x, z, was); };   // LANDFORM1: the row's lift put back on
    droppedLoot.restoreWorld(arrived.lootContainers.map((c) => ({ ...c, y: restand(c.nativeX, c.nativeZ, c.y) })),
      (nx, nz) => state.localFromWorld(nx, nz), state.compensation[1]);
    droppedTorches.restore(arrived.droppedTorches.map((t) => { const p = t.position; return { ...t, position: [p[0], restand(p[0], p[2], p[1]), p[2]] }; }), (p) => { const [lx, lz] = state.localFromWorld(p[0], p[2]); return [lx, p[1] + state.compensation[1], lz]; });   // HT1
    // AUDIT SURV B: no camps here - the pool never lost them (the sweep spares a placed camp), and a cache entry
    // written before a tent was packed would have stood it again
    return true;
  }
  /** WA1: `TransportManager.TransportMode = Ship` from CODE - Warm Ashes' ambush boards you, its "Leave Ship" puts you
   *  ashore. The picker's Ship row is outdoors-only, so this door was only ever knocked on from the street; a quest
   *  action can run below decks. DFU's UpdateMode would teleport the streaming world out from under a player still
   *  inside - the port leaves the building first, as every teleport here does (forceExitToExterior), then sails. */
  function shipTransportMode() {
    if ((cx.modes?.mode ?? 'exterior') !== 'exterior') cx.modes?.forceExitToExterior();
    return boardOrDisembark();
  }
  async function enterLinkedBankCabin({ loading = false } = {}) {
    if (!csaOn() || !csaRuntime || (!loading && cx.worldMoveBusy())) return false;
    const result = ensureBankCabinLink();
    if (result.status !== 'linked') return false;
    const link = result.link;
    if (link.type !== playerEntity.ownedShip) return false;
    const boat = csaRuntime.AllBoats.find((b) => b.uid === link.uid && b.hull === link.hull && !b.inside);
    if (!boat?.MapPixel) { townTalk.say('Summon your linked ship from Holdings > Fleet, or place her parts, first.'); return true; }
    if (csaRuntime.isSailing()) { townTalk.say('Leave the helm before entering the cabin.'); return true; }
    cx.modes?.forceExitToExterior({ cacheScene: !loading });
    cx.cabinLink.close();
    const wasMoving = cx._teleporting; cx._teleporting = true;
    hudFade.smashHUDToBlack();
    const feet = walkMode ? player.pos : cam.pos;
    const setOut = { pixel: { ...playerTravelPixel() }, native: state.worldCoords(feet), y: feet[1] - state.compensation[1], yaw: cam.yaw };
    try {
      try {
        await _teleportToPixel(boat.MapPixel.X, boat.MapPixel.Y);
      } catch (e) {
        // the cabin's jump threw past its caller, the body unlanded: back where it set out, as boarding's
        console.warn('[ship] the cabin\'s jump failed:', e?.message ?? e);
        townTalk.say(journeyLostText(await landBack(_teleportToPixel, state, setOut)));
        return true;
      }
      const trigger = boat.BoardTriggers?.[0];
      if (!trigger) { townTalk.say('Your linked ship has no boarding point.'); return true; }
      csaSyncColliders();
      csaRuntime.activate(CSA_TRIGGER_MODEL.board, { node: trigger, root: boat.GameObject, distance: 0 }, 'grab');
      const origin = state.worldCoords(boat.GameObject.position);
      const cabin = { v: 1, uid: boat.uid, hull: boat.hull, origin: [origin.x, boat.GameObject.position[1] - state.compensation[1], origin.z],
        deck: csaLocalOf(csaDeckPose(boat), player.pos), yaw: cam.yaw };
      if (!await cx.modes?.enterSailingCabin(cabin)) townTalk.say('Your linked ship cabin could not be entered.');
    } finally { cx._teleporting = wasMoving; hudFade.fadeHUDFromBlack(); }
    return true;
  }
  async function boardOrDisembark() {
    if (cx.worldMoveBusy()) return;   // AUDIT 68 S22
    if (await enterLinkedBankCabin()) return;
    const here = playerTravelPixel();
    const t = shipTransition(playerEntity, {
      boardShipPosition: playerEntity.boardShipPosition ?? null,
      mapPixel: here,
      position: shipMemory({ mapPixel: here, pos: [player.pos[0], groundFrameHeight(player.pos[1] - state.compensation[1], player.pos[0], player.pos[2]) + state.compensation[1], player.pos[2]], yaw: cam.yaw, terrainScale: STREAMING_TERRAIN_SCALE }, state.compensation[1]),   // AUDIT LANDFORMS C1: its height in DFU's frame   // TERRAIN-SCALE1 (audit): the ground `pos` stood on; AUDIT 68 S22: its height without the streamer's compensation
    });
    if (!t) return;
    // No boarding across the Veil: "Your Ship" is the Bay's (its two pixels in region 31), and the board is a
    // teleport, so from past the Veil the transport's Ship row and Warm Ashes' raid carried a captain over and home
    // again without the crossing, the boat left behind. Leaving the ship always goes back where it was boarded
    // (`boardShipPosition`), whichever side that is.
    if (!playerEntity.boardShipPosition && cx.veilRefused(t.go)) return;
    // TR-AUDIT F-F1: READ the reposition rather than infer it from
    // `restore`. StreamingWorld's RandomStartMarker is
    // PositionPlayerToLocation, which puts you at a random SIDE of the
    // location at that pixel and falls back to the terrain origin only
    // when the pixel has none (:1437-1447).
    //
    // MEASURED, against the owner's real MAPS.BSA: the two
    // ship pixels are NOT open sea. Map pixel (2,2) carries region 31
    // ("High Rock sea coast") location index 1, "Your Ship", mapId
    // 1050578, LocationTypes.HomeYourShips (14), 1x1, block
    // SHIPAA00.RMB; map pixel (5,5) carries region 31 index 2, "Your
    // Ship", mapId 2102157, block SHIPAA01.RMB - and those two mapIds
    // are systems/banking.js SHIP_INTERIOR_MAP_IDS exactly. Nothing
    // else in the 62 regions stands on either pixel.
    //
    // So the fallback never runs and this arrival is an ORDINARY
    // location arrival: `reposition` rides into the teleport core, the
    // core runs the location arm once the destination pixel is built,
    // and HomeYourShips' own two booleans (useNearestStartMarker true,
    // grounded false - :1462-1464) put the player on the deck at a
    // random side of the ship's block rather than at a terrain origin
    // dropped to sea level. The pin is tr4_ship.test.js's data gate.
    // AUDIT 68 S22: the height is stood in the arrival's frame (compensation[1] survives state.init); a memory
    // written raw, before the flag, cannot be recovered and is GROUNDED.
    const legacy = t.reposition === REPOSITION.None && !t.restore.compensationFree;
    const localPos = t.reposition === REPOSITION.None ? (shipRestorePos(t.restore, state.compensation[1]) ?? t.restore.pos) : null;
    // A10 - THE SCENE CACHE ROUND THE TELEPORT (:382-388, :393-398).
    // BOTH arms of the ship do the same three things in the same
    // order: CacheScene(world.SceneName) with SceneName still naming
    // the pixel you are LEAVING, the teleport, then
    // RestoreCachedScene(world.SceneName) with SceneName now naming
    // the pixel you have ARRIVED at. DFU's own comment says why the
    // pair is safe here - "ship is special case, cache will not be
    // cleared" - and the port already carries that half at the
    // map-pixel seam below (the to/from-ship exception on
    // clearSceneCache).
    //
    // Without it the port DECIDED but never CACHED: _teleportToPixel
    // destroys every built pixel and collectPixel takes the loose
    // piles with it, so a chest dropped on the dock was gone the
    // moment you boarded and gone again when you came back. The pair
    // makes the two pixels a hand-off - the departure's piles wait in
    // the cache until the return, and the ship's own deck likewise.
    //
    // The port's exterior scene state is the loose piles, carried as
    // DFU carries them: LootContainerData_v1 entries with
    // LootContainerTypes.DroppedLoot (:558-566). NATIVE coordinates,
    // because a pile that came back in local ones would land wherever
    // the floating origin happened to be.
    hudFade.smashHUDToBlack();   // WA1: UpdateMode's ship arm opens black (TransportManager.cs:364) - and the quest machine holds while it fades back (QuestMachine.Update)
    const feet = walkMode ? player.pos : cam.pos;
    const setOut = { pixel: { ...here }, native: state.worldCoords(feet), y: feet[1] - state.compensation[1], yaw: cam.yaw };
    cacheExteriorScene(here);
    try {
      await _teleportToPixel(t.go.x, t.go.y, localPos, { reposition: t.reposition, grounded: legacy });
    } catch (e) {
      // a boarding whose deck never stood left the screen black and the body unlanded: back where it set out, said
      console.warn('[ship] the boarding failed:', e?.message ?? e);
      const back = await landBack(_teleportToPixel, state, setOut);
      if (back) restoreExteriorScene(here);
      hudFade.clearFade();
      townTalk.say(journeyLostText(back));
      return;
    }
    // TERRAIN-SCALE1 (audit): a deck remembered by a save from before the stamp stood on the prefab's 1.5 - the
    // teleport stood the player on it verbatim (not grounded); stood again now, over the pixel just built
    if (localPos && !legacy && (scaleOf(t.restore?.terrainScale) !== STREAMING_TERRAIN_SCALE || landform)) {   // LANDFORM1: or with the row's lift to put back on
      const c = state.compensation[1];
      const y = restandHeight(localPos[1] - c, localPos[0], localPos[2], scaleOf(t.restore.terrainScale)) + c;
      if (walkMode) player.spawn(localPos[0], y, localPos[2]);
      cam.pos = [localPos[0], y + (walkMode ? 0 : 40), localPos[2]];
    }
    restoreExteriorScene(t.go);
    if (t.restore) cam.yaw = t.restore.yaw;
    playerEntity.boardShipPosition = t.boardShipPosition;
    setTransportModeHere(t.mode);
    hudFade.fadeHUDFromBlack();   // WA1: ...and closes on FadeHUDFromBlack (:401), the arrival awaited, as teleportTo's is
  }

  return { _teleportToPixel, teleportOrStand, positionPlayerAtLocationEntrance, cacheExteriorScene, restoreExteriorScene, shipTransportMode, enterLinkedBankCabin, boardOrDisembark, arrivalFrame };
}
