// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the Recall anchor across contexts and the guild's teleport (the world.js split, WORLD-SPLIT section 3).
// makeTravelRecall(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
import { revenantRoutedEvent, revenantRoutSweep, revenantSay } from '../../systems/revenant/revenant.js';
import { ARENA_TEXT } from '../../systems/arena/arenaText.js';
import { ChoiceWindow } from '../../ui/talkWindow.js';
import { hudFade } from '../../ui/fadeLayer.js';
import { makeAnchor, teleportPlan, WORLD_CONTEXT } from '../../systems/teleportAnchor.js';
import { SD_REALM_TEXT } from '../../world/superDungeon/sdRealm.js';
import { SD_NO_MARK } from '../../world/superDungeon/sdDungeon.js';
import { COURT_TEXT } from '../../world/gate/gateArena.js';
import { setMidScreenText } from '../../ui/midScreenText.js';
import { REPOSITION } from '../../systems/ship.js';
import { mapPixelToWorldCoords } from '../../world/streamingWorld.js';
import { STREAMING_TERRAIN_SCALE } from '../../world/terrain/terrainSampler.js';
import { playerEntity, surfacePlayer } from '../../characters/playerEntity.js';
import { CARAVAN_TEXT } from '../../systems/caravanRoom.js';
import { applyClimateWeather, currentWeather } from '../../systems/weather/weatherSim.js';
import { getLocalizedLocationName } from '../../systems/textManager.js';
import { scaleOf } from './pixels.js';
import { standClear } from '../../player/enterExit.js';
import { journeyLostText, landBackOrClear, travelBusyText } from '../../systems/travel/arrivalSafety.js';
import { hintTravel } from '../../net/travelHint.js';

export function makeTravelRecall(cx) {
  const { _teleportToPixel, applyWeather, arenaBouts, cacheExteriorScene, cam, caravanDoorLanding, climateAt, collider, fieldXZ, groundFrameHeight, maps, player, playerTicker, playerTravelPixel, restandHeight, restoreExteriorScene, state, townTalk, tvSeaY, walkMode, weatherOverride } = cx;

  // The Recall anchor, across contexts. Teleport.cs whole. The prompt, the anchor on the entity and the consume
  // shipped first, and anything the player set anywhere but outdoors was refused with a line saying cross-host recall
  // pended. That refusal was most of the spell: Recall exists to bookmark the room you cleared out and come back to
  // it.
  // The law is systems/teleportAnchor.js: the anchor's shape, IsSameInterior, and the plan. This is the host half,
  // and it is the only place in the port that can do it: every arm of the plan is a door this host already owns (the
  // mode teardown, the pixel teleport, the interior re-entry the quickload uses, the dungeon mount the quest
  // respawner uses), and none of them exist in the mounted modes.
  /** SetAnchor (:100-117): the outer host's world half, the mounted
   *  mode's inside half, one record. */
  function setRecallAnchor() {
    if (cx.modes?.gateArenaDay?.() != null) { setMidScreenText(COURT_TEXT.noMark); return; }   // WB3b: a mark in a place that ends with the day
    if (cx.modes?.sdRealmSlot?.() != null) { cx.sdSay(SD_REALM_TEXT.noMark); return; }   // SD5a: nor in the Shattered Hour
    if (cx.modes?.dungeonLocation?.superTier) { cx.sdSay(SD_NO_MARK); return; }   // AUDIT SD IV (F2): nor in a Hollow - a later one may stand on its pixel
    const inside = cx.modes?.anchorContext?.() ?? { worldContext: WORLD_CONTEXT.Exterior, local: null, buildingKey: 0, interior: null };
    const pf = walkMode && cx.playerSpawned ? player.pos : cam.pos;
    // A dungeon's local frame is its own, so its world coordinates come from the streamer's pixel rather than the
    // player's feet: "only one dungeon per map pixel allowed" (:211) makes the pixel the whole identity. Outside and
    // inside a building the frame is the exterior's (the unified frame), so the feet answer.
    const inDungeon = inside.worldContext === WORLD_CONTEXT.Dungeon;
    const wc = inDungeon ? null : state.worldCoords(pf);
    const pixel = inDungeon ? { x: state.current.x, y: state.current.y } : playerTravelPixel();
    const corner = mapPixelToWorldCoords(pixel.x, pixel.y);
    playerEntity.anchorPosition = makeAnchor({
      worldContext: inside.worldContext,
      pixel,
      nativeX: wc ? wc.x : corner.x,
      nativeZ: wc ? wc.z : corner.z,
      // ROAD-Ar (R2): the height goes in COMPENSATION-FREE, and
      // anchorLanding re-adds the live compensation on the way out.
      // That encoding IS this port's RestoreWorldCompensationHeight
      // (:137-143): DFU stores the raw Unity height and must put the
      // streaming world back to the offset it was measured against
      // before InitWorld, while an anchor stated in the compensation-
      // free frame survives any recenter between the set and the cast.
      // So there is no restore call here and no compensation on the
      // anchor - see makeAnchor's note, which is where the law lives.
      // AUDIT LANDFORMS C1: DFU's frame - outside, and in a building (the exterior's frame); a dungeon's feet are its own
      // frame's, and its anchor lands on `local` alone (AUDIT LANDFORMS II F4: they were asked the lift as a scene point)
      y: inDungeon ? pf[1] - state.compensation[1] : groundFrameHeight(pf[1] - state.compensation[1], pf[0], pf[2]),
      terrainScale: STREAMING_TERRAIN_SCALE,   // TERRAIN-SCALE1: the ground that height stands on
      local: inside.local,
      yaw: cam.yaw, pitch: cam.pitch,
      buildingKey: inside.buildingKey,
      interior: inside.interior, dungeon: inside.dungeon ?? null,   // INSTANCES (the audit): a dungeon's room and layout, which the Recall hands back
    });
  }

  /**
   * RestorePosition's landing, in the frame the arrival speaks.
   * A dungeon anchor's `local` is the landing: a dungeon's frame is its own, built at the same origin every mount, so
   * the transform written at anchor time is still valid at recall time.
   * Everything else, outside and inside a building alike (the unified frame makes an interior position a plain world
   * position), lands off the native coordinates through the arrival origin, which is the quickload's own law and the
   * only shape that survives a floating-origin recenter between the anchor and the cast.
   */
  const anchorLanding = (a) => {
    if (a.insideDungeon && a.local) return [...a.local];
    const [lx, lz] = state.localFromWorld(a.nativeX, a.nativeZ);
    return [lx, restandHeight(a.y ?? 2, lx, lz, scaleOf(a.terrainScale)) + state.compensation[1], lz];   // TERRAIN-SCALE1: an anchor set before the stamp stood on the prefab's 1.5; LANDFORM1: and the row's lift put back on
  };

  /** RVN10: ROUTED BY A JUMP - a Recall or a teleport taking me out of a fight:
   *  each engaged special of the pool I leave (the door's) routed and told, before its sweep takes it. A respawn's jump
   *  routs nobody (the death ended every fight - systems/harmMark.js endPlayerFights). */
  function routByJump() {
    for (const { r, f } of revenantRoutSweep(playerEntity)) revenantSay(revenantRoutedEvent(r, { archive: f.archive ?? f.mobileArchive ?? null }), (l) => townTalk.say(l));
  }
  // a jump whose arrival failed (a build past world.travel.arrival.build_timeout_s, a throw in the teardown) let the
  // latch go but left the body unplaced in the new pixel's frame, the black up: back where it set out, as a fast travel is
  const departure = () => (walkMode ? { pixel: { ...playerTravelPixel() }, native: state.worldCoords(player.pos), y: player.pos[1] - state.compensation[1], yaw: cam.yaw } : null);
  async function lostJump(error, setOut, cachedScene) {
    console.warn('[travel] the jump failed:', error?.message ?? error);
    const back = await landBackOrClear(_teleportToPixel, state, setOut);
    if (back && cachedScene) restoreExteriorScene(setOut.pixel);
    hudFade.clearFade();
    townTalk.say(journeyLostText(back));
  }
  /** TeleportPlayer (:119-164) + the respawner's tail (:228-256). */
  async function recallToAnchor() {
    if (cx.worldMoveBusy()) return;   // AUDIT 68 S22
    if (cx._recalling) return;
    // AUDIT ARENA-LADDER A5: NO RECALL OFF THE SAND - my bout holds me as its doors do (the duel's law: no door, no rest, no
    // travel). Recall tore the floor down under a losing bout, which went unsaid: no loss, no run lost, the climb untouched.
    if (arenaBouts.holds()) { townTalk.say(ARENA_TEXT.refuse.travel); return; }
    if (cx.modes?.sdRealmSlot?.() != null) { cx.sdSay(SD_REALM_TEXT.noRecall); return; }   // SD5a (Super-Dungeons.md section 7): nothing answers a Recall in the Hour - its ways are the Rift's
    const anchor = playerEntity.anchorPosition;
    const plan = teleportPlan(anchor, {
      ...(cx.modes?.insideContext?.() ?? { insideBuilding: false, insideDungeon: false, buildingKey: 0 }),
      pixel: playerTravelPixel(),
    });
    // "Anchor must be set" - the 4001 box (:268-275). The cast is
    // spent either way; DFU refunds nothing.
    if (!plan) { townTalk.say('You must set an anchor first.'); return; }
    if (plan.kind !== 'same-interior' && (cx.wildTeleportRefused(plan.anchor?.pixel ?? null) || cx.veilRefused(plan.anchor?.pixel ?? null))) return;   // PVPDUNGEONS: no Recall into, out of or inside the zone - AUDIT CAPTAIN'S SEA P6: nor across the Veil
    const wildTrip = plan.kind === 'same-interior' ? { ok: true, fee: 0 } : cx.wildTravelGate(plan.anchor.pixel);   // WILD3: Recall is a fast journey too
    if (!wildTrip.ok) return;
    if (plan.kind !== 'same-interior' && !cx.exploredTravelGate(plan.anchor?.pixel ?? null).ok) return;   // FOG OF WAR: never to an anchor in the unseen
    cx.wildTravelPaid(wildTrip);
    cx._recalling = true;
    let setOut = null, jumped = false;
    try {
      if (plan.kind === 'same-interior') {
        // ":129-134 - Just need to move player." Nothing is torn down
        // and nothing is loaded: the room you are standing in IS the
        // anchor's room.
        cx.modes?.setPlayerLocalPosition?.(anchorLanding(anchor));
        cam.yaw = plan.yaw; cam.pitch = plan.pitch;
        playerEntity.playerTeleportedIntoDungeon = plan.teleportedIntoDungeon;   // :216, the dungeon arm alone
        playerEntity.anchorPosition = null;   // consumed on arrival, both DFU arms (:133)
        surfacePlayer();
        return;
      }
      // "Cache scene before departing" (:145-151), the three-way arm.
      // Outside: the streaming scene by name. Inside a building:
      // the interior, which forceExitToExterior's own cacheScene arm
      // writes (PlayerEnterExit.cs:860, the same write the real door
      // makes). Inside a dungeon: NOTHING, because DFU takes
      // TransitionDungeonExteriorImmediate there and dungeons are not
      // scene-cached at all.
      routByJump();   // RVN10 (21.2): out of a fight - the pool I leave asked before a mode's teardown takes it (a dungeon's, a building's)
      if (plan.cacheScene === 'exterior') cacheExteriorScene(playerTravelPixel());
      if ((cx.modes?.mode ?? 'exterior') !== 'exterior') {
        cx.modes?.forceExitToExterior({ cacheScene: plan.cacheScene === 'building' });
      }
      const a = plan.anchor;
      setOut = departure();
      hintTravel('RECALL', a.pixel);   // the anchor's own place, corrected by its stand-clear: the Go lane hears the Recall, never a stale row
      cx._wodInside = plan.arrive === 'dungeon' || plan.arrive === 'building';   // WOD6: an arrival that lands inside
      await _teleportToPixel(a.pixel.x, a.pixel.y, null, plan.arrive === 'building' ? { reposition: REPOSITION.RandomStartMarker } : undefined);   // a door that cannot be restored keeps this landing: the town's edge, not the centre's roofs
      jumped = true;
      // RestorePositionHelper's three arms (PlayerEnterExit.cs
      // :622-655), in its own order: dungeon first, then building
      // with doors, then outside.
      let landed = false, outOfCaravan = null;
      if (plan.arrive === 'dungeon') {
        // The dungeon mount: StartDungeonInterior through the one door the quest respawner uses (:626-630
        // RespawnPlayer with insideDungeon true). The anchor's local transform lands after it, which is the
        // respawner's RestorePosition (:242).
        landed = !!(await cx.modes?.startInDungeon?.({ recorded: a.dungeon ?? {} }));   // INSTANCES (the audit): the room and layout the anchor was set in - an anchor from before records the public room
        if (landed) {
          // `landed` implies modes existed, but the wave-37 law is the
          // GUARD ON THE OBJECT above its declaration - hold the shape.
          cx.modes?.setPlayerLocalPosition(anchorLanding(a));
        } else {
          // No entrance at the anchor's pixel: DFU's "all else fails"
          // exterior landing (:645-655), the same fallback the quest
          // respawner takes.
          townTalk.say('The way underground is closed. Repositioning player.');
        }
      } else if (plan.arrive === 'building') {
        // ":632-643 - Start in building", off the anchor's own
        // exteriorDoors, through the identical seam the quickload
        // re-entry uses. A door that cannot be found is DFU's
        // reposition arm (:615-620) - say the line and keep the
        // teleport's landing, never the inside position on the
        // outside collider.
        landed = !!(await cx.modes?.restoreInterior?.(a.interior ? { ...a.interior, layout: a.layout } : a.interior, anchorLanding(a)));   // WD3 (AUDIT WD3 S5): with the layout the anchor was set in
        if (!landed && !(outOfCaravan = caravanDoorLanding(a.interior))) townTalk.say('Building has no exterior doors. Repositioning player.');
        else if (!landed) townTalk.say(CARAVAN_TEXT.outside);
      }
      if (!landed) cx._wodInside = false;   // WOD6: it landed outside after all
      if (landed) {
        cam.pos = player.eyeAt();   // EV1: the interpolated render eye
      } else if (plan.arrive !== 'dungeon' && (plan.arrive !== 'building' || outOfCaravan)) {
        // The exterior landing: the anchor's native coordinates back through the arrival origin, the quickload's own
        // shape, or, for an anchor set in a caravan, the ground behind its rear door (the native point is inside the
        // wagon's body).
        const [lx, ly, lz] = outOfCaravan?.position ?? anchorLanding(a);
        const [fx, fy, fz] = walkMode ? standClear(collider, [lx, ly, lz], { dry: (floor) => floor >= tvSeaY() }) : [lx, ly, lz];   // an anchor a solid has stood round since
        if (walkMode) { player.spawn(fx, fy, fz); cx.playerSpawned = true; }
        cam.pos = [fx, fy + (walkMode ? 0 : 40), fz];
      }
      // A dungeon anchor whose entrance could not be found keeps
      // _teleportToPixel's own landing: its stored height is in the
      // DUNGEON's frame and means nothing on the terrain, so writing
      // it here would drop the player through the world. DFU's
      // "all else fails" arm respawns at the world coordinates and
      // FixStanding snaps it; the pixel teleport already did both.
      cx.ohAbyss?.onRespawnerComplete();   // OH-D: RaiseOnRespawnerCompleteEvent - the mod subscribed at its Install, before this cast's own handler below
      // "Restore final position and unwire event" (:242) - the pose
      // rides the transform, exactly as RestorePosition sets it.
      cam.yaw = a.yaw ?? cam.yaw; cam.pitch = a.pitch ?? cam.pitch;
      // ":246 - Set 'teleported into dungeon' flag when anchor is
      // inside a dungeon." The flag lives on the entity beside the
      // anchor; its save-envelope field is the import lane's.
      playerEntity.playerTeleportedIntoDungeon = plan.teleportedIntoDungeon;
      // "Restore scene cache on arrival" (:248-252). The condition is
      // the LANDING, not the anchor - `if
      // (!playerEnterExit.IsPlayerInside)` - so a building or dungeon
      // arm that repositioned outside restores the exterior scene
      // too, which is right: that is where the player ended up. That
      // is also why teleportPlan carries no field for it; only this
      // side knows. The building arm needs nothing here anyway:
      // restoreInterior runs RestoreCachedScene itself, at the moment
      // the building's key is known (PlayerEnterExit.cs:804).
      if (!landed) restoreExteriorScene(a.pixel);
      playerEntity.anchorPosition = null;   // consumed on arrival, both DFU arms
      surfacePlayer();
    } catch (error) {
      cx._wodInside = false;
      if (jumped) {   // the box calls this unawaited, so a throw after the core landed has to end here
        console.warn('[travel] the Recall threw after it landed:', error?.message ?? error);
        hudFade.clearFade();
        townTalk.say(journeyLostText(false));
        return;
      }
      await lostJump(error, setOut, plan.cacheScene === 'exterior');   // the anchor is spent only by an arrival
    } finally {
      cx._recalling = false;
    }
  }

  /** PromptPlayer (:81-98): the 4000 anchor/teleport box, with
   *  AllowCancel - DFU's own QoL, and its own comment says the cast
   *  is not refunded. Every host routes its Recall arrival here.
   *  `teleportOrSetAnchor` is a TEXT.RSC ID (:32), not a localization
   *  key, so the box's line is record 4000 verbatim - Internal_RSC.csv
   *  :4819, whose one [/center] is the centring ChoiceWindow does. */
  function teleportPrompt() {
    townTalk.showOverlay(new ChoiceWindow({
      lines: ['Do you want to Teleport or Set an Anchor?'],
      options: [
        { code: 'KeyA', label: 'A - set anchor', action: () => setRecallAnchor() },
        { code: 'KeyT', label: 'T - teleport', action: () => { if (cx.worldMoveBusy()) townTalk.say(travelBusyText()); else recallToAnchor(); } },   // a Recall refused for a journey still landing was silent
        { code: 'Escape', label: 'Esc - cancel', action: () => {} },
      ],
    }));
  }

  async function teleportTo(pick) {
    if (cx.worldMoveBusy()) return;   // AUDIT 68 S22
    if (cx._teleporting) return;
    if (cx.wildTeleportRefused(pick.pixel) || cx.veilRefused(pick.pixel)) return;   // PVPDUNGEONS: the guild's teleport never into, out of or inside the zone - AUDIT CAPTAIN'S SEA P6: nor across the Veil
    const wildTrip = cx.wildTravelGate(pick.pixel);   // WILD3: the guild's teleport is a fast journey too
    if (!wildTrip.ok) return;
    if (!cx.exploredTravelGate(pick.pixel).ok) return;   // FOG OF WAR: no teleport into the unseen
    cx.wildTravelPaid(wildTrip);
    cx._teleporting = true;
    try {
      cx.modes?.forceExitToExterior();
      const setOut = departure();
      // AUDIT 64 F19: TeleportAway names the reposition EXPLICITLY -
      // `TeleportToCoordinates((int)destinationPos.X, (int)destinationPos.Y,
      // RepositionMethods.RandomStartMarker)` (:143), where the overload's
      // own default is Origin (StreamingWorld.cs:368) - so this is the
      // third caller of PositionPlayerToLocation the port has a host for,
      // not a landing choice of the port's. Without it the guild teleport
      // put the player down at the terrain tile's dead centre, which for a
      // city is inside its block grid.
      try {
        await _teleportToPixel(pick.pixel.x, pick.pixel.y, null,
          { reposition: REPOSITION.RandomStartMarker });
      } catch (error) {
        await lostJump(error, setOut);
        return false;
      }
      if (!weatherOverride) {
        applyClimateWeather(maps.getClimateIndex(pick.pixel.x, pick.pixel.y), Math.floor(playerTicker.classicMinutes), fieldXZ(), climateAt);   // WEATHER2a: over the ground the arrival lands on; WEATHER2b: the field's word there
        if (currentWeather() !== cx.weather) applyWeather(currentWeather());
      }
      surfacePlayer();
      // TeleportAway's last line (:150). The window smashed the screen to black before it handed the destination over
      // (ui/teleportPopUp.js's `_yes`, :137), so the black has covered the streamer's whole rebuild; this lifts it.
      // DFU raises the fade immediately after CloseWindow because TeleportToCoordinates has already returned; here
      // the arrival is awaited, which is the same instant.
      hudFade.fadeHUDFromBlack();
      townTalk.say(`You arrive at ${getLocalizedLocationName(pick.mapId, pick.name)}.`);   // L10N3e: the place as shown, by its MapId - the pick keeps the canonical name the journey is keyed by
      return true;
    } finally {
      cx._teleporting = false;
    }
  }

  return { anchorLanding, routByJump, teleportPrompt, teleportTo };
}
