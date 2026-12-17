// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - fast travel, the above-ground quicksave and the world-move latch (the world.js split, WORLD-SPLIT section 3).
// makeTravelFast(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
import { layoutStampOfPixel, stampLayout } from '../../systems/layoutPins.js';
import { sharedClockOn, skyMinutes, worldMinutes } from '../../systems/worldTick.js';
import { setSyntheticTimeIncrease } from '../../systems/effectBroker.js';
import { hudFade } from '../../ui/fadeLayer.js';
import { ActionTextBox } from '../../ui/actionText.js';
import { maxFatigue } from '../../systems/statMods.js';
import { refuseLocalHeal, healsServed, applyHeal, HEAL } from '../../systems/playerHeal.js';
import { racialSunAverse } from '../../systems/vampirism.js';
import { clearTravelHint, hintTravel } from '../../net/travelHint.js';
import { careerSunAverse } from '../../systems/passiveSpecials.js';
import { reviveQuestBehaviour } from '../quest/questFoeHost.js';
import { composeSessionState, snapshotPlayer } from '../../systems/save/save.js';
import { QUICK_SAVE_NAME, requestScreenshot, saveSlot } from '../../systems/save/saveSlots.js';
import { arrivalClampMinutes, travelDays } from '../../systems/travel/travel.js';
import { hasSpecialAbility, SPECIAL_ABILITY } from '../../systems/rest/rest.js';
import { TRANSPORT_SMALL_CART } from '../../systems/shopStock.js';
import { deductGold, deductGoldPieces, CRIMES, setCrimeCommitted } from '../../systems/court.js';
import { TRAVEL_VIEW_TEXT } from '../travelView.js';
import { mwViewSaveCamera } from '../../player/mwView.js';
import { announceLevelUp } from '../../ui/levelUp/levelNotice.js';
import { isOnShip, REPOSITION } from '../../systems/ship.js';
import { CSA_ABOARD_GRACE, deckPose as csaDeckPose, localOf as csaLocalOf, worldOf as csaWorldOf } from '../comeSailAway/comeSailAwayAboard.js';
import { GO_LEAD_MS } from '../wagon/wagonRiders.js';
import { TG_KIND } from '../../net/travelGroup.js';
import { warmAshesOn, onPostFastTravel as warmAshesPostTravel, onPreFastTravel as warmAshesPreTravel } from '../../systems/warmAshesShips.js';
import { modSaveRecords } from '../../systems/modSaveData.js';
import { raisePlayerSkills, realmSaveSink } from '../shared.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { mergeWeaponPose, weaponPoseOf } from '../../combat/playerWeapon.js';
import { sayRealmSave } from '../../systems/realmSaves.js';
import { PARTY_ARRIVAL_TEXT, PartyArrivalUnavailable, supportedPartyPosition, waitForPartyArrival } from '../../systems/party/partyArrival.js';
import { YesNoBoxWindow } from '../../ui/yesNoBox.js';
import { applyClimateWeather, currentWeather, tickWeather } from '../../systems/weather/weatherSim.js';
import { getLocalizedLocationName, localizedText } from '../../systems/textManager.js';
import { stakedSaveRefusal } from '../../ui/gambitTableWords.js';
import { hasTransport } from './heldItems.js';
import { csaCall } from './sailing.js';
import { journeyLostText, landBackOrClear } from '../../systems/travel/arrivalSafety.js';

export function makeTravelFast(cx) {
  const { HCC_VENDOR, _spawnLedger, _teleportToPixel, applyWeather, arrestFlow, cacheExteriorScene, cam, campToRecord, camps, cityGuards, climateAt, collider, csa, csaAboard, csaBoatId, csaBoatUnderMe, csaPeers, csaRuntime, csaSyncColliders, droppedLoot, droppedTorches, exteriorFoes, fieldXZ, fishingHost, groundFrameHeight, groundFrameNative, hccOn, hccRuntime, hccRuntimeOn, magic, makeCharSheetWindow, maps, navalStow, partyBesideLanding, player, playerTicker, playerTravelPixel, state, townTalk, tvSeaY, upkeep, walkMode, weaponRig, weatherOverride } = cx;

  // a journey whose arrival failed threw past the landing: the body stood at the departure's local spot in the new frame
  // (often inside the town), the screen stayed black and nothing caught it. Back where it set out, the black lifted, said
  async function lostJourney(error, setOut) {
    console.warn('[travel] the journey failed:', error?.message ?? error);
    const back = await landBackOrClear(_teleportToPixel, state, setOut);
    hudFade.clearFade();
    townTalk.say(journeyLostText(back));
    return false;
  }
  /** a pick may carry `besideAt` - a follower's journey to the party leader lands beside them, read once
   *  the core has built the pixel - and `besideText`, the arrival's line when it did. True once the journey arrived;
   *  nothing (falsy) when it never left. */
  let _goLeadBusy = false;   // WAGONS2 (AUDIT): fastTravelTo is waiting out GO_LEAD_MS for my riders' clients to hear `go`
  async function fastTravelTo(pick, opts, computed) {
    if (worldMoveBusy()) return;   // AUDIT 68 S22: before the gold goes
    if (cx._traveling) return;
    if (_goLeadBusy) return;   // WAGONS2 (AUDIT): a journey already telling my riders - `_traveling` rises only past the lead, and a second ask in it set out twice
    // A rider seated in another's wagon goes where it goes: their own fast travel (a map's, a ship's passage)
    // teleported the pinned body away, its motor held at the far end until the owner's word lapsed. The journey that
    // follows the owner is the party's own (`besideAt`).
    if (typeof pick.besideAt !== 'function' && cx.wagonRiders?.seated()) { cx.tvSay(TRAVEL_VIEW_TEXT.rider); hudFade.clearFade(); return false; }
    const wildTrip = cx.wildTravelGate(pick.pixel, computed?.piecesCost ?? 0);   // WILD3: never into or out of the open zone; inside it, the fee and the wait
    if (!wildTrip.ok) { hudFade.clearFade(); return false; }
    const taxi = !!cx.travelGroupHost?.landingExempt(pick) || !!opts?.immersive;   // a wagon's rider, or a driver's or a captain's trip: carried, not walked
    if (!taxi && !cx.exploredTravelGate(pick.pixel).ok) { hudFade.clearFade(); return false; }   // FOG OF WAR: a fast journey, the party's too, lands only where I have been or read of; GT0 W2: a wagon's rider is carried
    // DaggerfallTravelPopUp.OnPreFastTravel [IL_a1d8], the mod's one subscription for a journey: the following team's
    // pose is cached to ride along, or it waits at the departure with FollowFastTravel off. Before `_traveling` rises
    // (the runtime's ready() reads it) and before the gold goes.
    const partyArrival = walkMode && typeof pick.besideAt === 'function';
    const departure = partyArrival ? {
      pixel: { ...playerTravelPixel() }, native: state.worldCoords(player.pos),
      y: player.pos[1] - state.compensation[1], yaw: cam.yaw,
      boat: csaBoatUnderMe(), local: null,
    } : null;
    if (departure?.boat) departure.local = csaLocalOf(csaDeckPose(departure.boat), player.pos);
    const setOut = !partyArrival && walkMode ? { pixel: { ...playerTravelPixel() }, native: state.worldCoords(player.pos), y: player.pos[1] - state.compensation[1], yaw: cam.yaw } : null;
    cx._partyTravelOriginBoat = departure?.boat ?? null;
    cx._partyArrivalPending = partyArrival;
    let hccPostDue = false;
    // whether my wagon goes on this journey (the mod's word - driven, or its team following along; with the mod
    // off the cart goes where its owner goes) - read before the Pre below moves the pair, and worn by the journey's days
    const upkeepWagonWent = hccOn() ? !!hccRuntimeOn()?.wagonGoesOnJourney?.() : hasTransport(TRANSPORT_SMALL_CART);
    // Riders in my wagon go where I go: told before I leave the room (their clients set out on the word) and only
    // when my wagon goes too. A parked one, or a following team left at the departure, keeps none (its riders were
    // carried off and landed with no wagon, their motor held till the owner's word lapsed).
    if (!partyArrival && !hccRuntimeOn()?.wagonGoesOnJourney?.() && cx.wagonRiders?.release()) cx._hccDirty = true;
    if (!partyArrival && cx.wagonRiders?.announce(pick.pixel)) { cx.travelGroupHost?.announce(TG_KIND.wagon, cx.wagonRiders.go()[2], pick, opts, computed, GO_LEAD_MS); cx._hccDirty = true; _goLeadBusy = true; try { await new Promise((r) => setTimeout(r, GO_LEAD_MS)); } finally { _goLeadBusy = false; } }
    try {
      hccRuntimeOn()?.handlePreFastTravel();
      hccPostDue = true;   // the Post is owed once the Pre ran
      cx._traveling = true;
      navalStow();   // stow cargo before a successful journey packs the helm
      if (csaRuntime && !partyArrival) csaCall(() => csaRuntime.OnPreFastTravel());
      fishingHost.sceneReset();   // FISH-H (WIRE-11): OnPreFastTravel [IL_0f24]
      // DeductFastTravelGold (:469-473): the inn nights come out of
      // COIN, and only what is left may be paid with a letter of
      // credit - "Taverns only accept gold pieces".
      const payFare = () => {
        deductGoldPieces(playerEntity, computed.piecesCost ?? 0);
        deductGold(playerEntity, computed.totalCost - (computed.piecesCost ?? 0));
      };
      if (!partyArrival) payFare();
      cx.wildTravelPaid(wildTrip);   // WILD3: the mountain road's fee, and its ten minutes begin
      // WA1: RaiseOnPreFastTravelEvent (DaggerfallTravelPopUp.cs:328) - after DeductFastTravelGold, before the teleport:
      // Warm Ashes' OnPreFastTravel reads the journey's ocean pixels and the ship toggle
      if (warmAshesOn()) warmAshesPreTravel({ oceanPixels: computed.oceanPixels ?? 0, travelShip: !!opts.travelShip });
      // performFastTravel (:330-332): "Cache scene first, if fast travelling while on ship": the deck's piles wait in
      // the cache for the return, as boarding's own hand-off keeps them (the ship-port passage opened from the deck,
      // and this step was never carried, so what lay on the deck went with the torn-down pixel).
      if (isOnShip(playerEntity, playerEntity.boardShipPosition ?? null, playerTravelPixel())) cacheExteriorScene(playerTravelPixel());
      // ROAD-Ar (R1): the ARRIVAL minute rides the teleport. RaiseTime
      // is below, exactly where performFastTravel puts it (:344, after
      // TeleportToCoordinates at :333) - so the core is handed the
      // minute the clock is about to reach and straightens the season
      // from THAT, instead of skinning the destination for the month
      // the player left and having the next frame's tickSeason tear
      // the whole just-built grid down again.
      // (Nerd-Garden-Co, the second time: "when traveling, sometimes
      // you'll spawn inside building geometry"): THE ARRIVAL NEVER ASKED
      // FOR THE REPOSITION. performTravel teleports with a reposition
      // method (DaggerfallTravelPopUp.cs:333 - DirectionFromStartMarker,
      // whose facing hint is the slice locationEntrance.js records as
      // its own; without the hint DFU's arm is the plain random side,
      // which is RandomStartMarker), and PositionPlayerToLocation then
      // stands the player just outside the location's rectangle or at
      // its nearest start marker. This call passed none, so `landing`
      // was null and the arrival was the DEFAULT point - the pixel's
      // centre, which for every location is the centre of the town, and
      // for many the middle of a building. TL2's roof guard was gated
      // on `landing` and so never ran on the one path it was written
      // for. The same door the court release and the ship already take.
      // AUDIT 64 F18 (integrated over TL3 the same day): TL3 took
      // RandomStartMarker as the method; the lane read :334 as
      // DirectionFromStartMarker with the cached departure, and that is
      // the arm kept - TL3's landing rides with it, and SIB2's travel
      // event too.
      // AUDIT 64 F18: performFastTravel's teleport is
      // `TeleportToCoordinates((int)endPos.X, (int)endPos.Y,
      // RepositionMethods.DirectionFromStartMarker)` (:334) and the port
      // passed no reposition at all, so the ordinary way to move landed
      // the player at the destination tile's dead CENTRE - inside a city's
      // block grid, with the departure facing kept and floorLanding free
      // to snap onto a roof. The method is PositionPlayerToLocation: an
      // edge landing a tenth of a block outside the rectangle, facing in,
      // snapped to the nearest start marker for a city.
      //
      // travelStart is TeleportToMapPixel's own cache (:1078-1083), taken
      // off LocalPlayerGPS BEFORE the GPS moves to the destination - so it
      // is read here, ahead of the jump, and it is what tilts the side
      // pick towards the side the journey came from.
      const travelStart = state.worldCoords(walkMode ? player.pos : cam.pos);
      if (taxi) hintTravel('TAXI', pick.pixel);   // a carriage or a seafarer may land where I never was: the Go lane takes a taxi's word for its town
      let beside = null;
      try {
        await _teleportToPixel(pick.pixel.x, pick.pixel.y, null,
          { arriveMinutes: sharedClockOn() ? skyMinutes() : worldMinutes() + computed.minutes,
            reposition: REPOSITION.DirectionFromStartMarker,
            travelStart, modEvent: 'travel',
            resolveArrival: partyArrival ? async (fallback) => {
              const resolved = await waitForPartyArrival(() => {
                csaPeers.frame(0); csaSyncColliders();
                const target = pick.besideAt();
                beside = partyBesideLanding(target, pick.besideSeat);
                if (beside) return beside;
                // Preserve the ordinary outside/entrance fallback on dry,
                // supported ground, including a swimming or flying leader.
                return supportedPartyPosition(collider, fallback, tvSeaY() + 0.05);
              }, { onWait: () => { cx._partyWaitLine = PARTY_ARRIVAL_TEXT.waiting; townTalk.say(PARTY_ARRIVAL_TEXT.waiting); } });
              // Stop/pack a departure helm only after success is certain. Its
              // own position write is replaced by the validated spawn below.
              if (csaRuntime) csaCall(() => {
                const sameOwnedHull = departure.boat && csa.boats.includes(departure.boat)
                  && resolved.groundKey?.startsWith(`csaBoat:${csaBoatId(departure.boat)}:`);
                if (sameOwnedHull) csaRuntime.StopSailing();
                else csaRuntime.OnPreFastTravel();
              });
              return resolved;
            } : null });
      } catch (error) {
        if (!partyArrival) return lostJourney(error, setOut);
        // Restore the departure in the newly rebuilt origin frame. A guest's
        // departure hull is retained locally across the room transition.
        clearTravelHint();   // the jump that failed set a TAXI word: this way back, landed or thrown, is no taxi's, and one that lands where it set out leaves no gap for the pose to spend it on
        await _teleportToPixel(departure.pixel.x, departure.pixel.y, null, {
          resolveArrival: () => {
            csaSyncColliders();
            const local = state.localFromWorld(departure.native.x, departure.native.z);
            const pos = departure.boat && departure.local
              ? csaWorldOf(csaDeckPose(departure.boat), departure.local)
              : [local[0], departure.y + state.compensation[1], local[1]];
            return { pos, yaw: departure.yaw };
          },
        });
        if (departure.boat) csaAboard.board(departure.boat, CSA_ABOARD_GRACE);
        hudFade.clearFade();
        townTalk.say(PARTY_ARRIVAL_TEXT.returned);
        if (!(error instanceof PartyArrivalUnavailable)) console.warn('[party-travel] arrival failed:', error);
        return false;
      }
      if (partyArrival) {
        payFare();
        const boat = [...csa.peerBoats, ...csa.boats].find((b) => typeof beside?.groundKey === 'string'
          && beside.groundKey.startsWith(`csaBoat:${csaBoatId(b)}:`));
        if (boat) csaAboard.board(boat, CSA_ABOARD_GRACE);
      }
      hccPostDue = false; hccRuntimeOn()?.handlePostFastTravel();
      // cautious arrival heals in full; magicka honors NoRegenSpellPoints
      // AUDIT WORLD5 C14: the heal is the trip's NIGHTS - DFU's cautious traveller arrives rested because the days
      // passed. LIVED1: online they pass too - on the character's own clock (the advance below), with every cost the
      // days carry (effects run out, the needs, the curses, a room and a loan run on) - so the heal is paid for again,
      // as a rest's is. [SUPERSEDES C14's online withholding, which answered a trip that took no time at all.]
      if (opts.speedCautious) {
        playerEntity.fatigue = maxFatigue(playerEntity);
        if (healsServed()) {   // online the bars are the server's: its heal door raises them (clamped); with no door the nights stay paid and the heal is said once
          const noMana = hasSpecialAbility(playerEntity.career, SPECIAL_ABILITY.NoRegenSpellPoints);
          applyHeal(playerEntity, HEAL.TRAVEL, { health: (playerEntity.maxHealth ?? 0) - (playerEntity.health ?? 0), magicka: noMana ? 0 : (playerEntity.maxMagicka ?? 0) - (playerEntity.magicka ?? 0) });
        } else refuseLocalHeal();
      }
      // RaiseTime through the ONE clock: the U24 advance runs the same
      // tick, so magic rounds and disease days catch up inside the jump.
      //
      // AUDIT 63 F13: and they catch up under
      // EntityEffectBroker.SyntheticTimeIncrease, which
      // DaggerfallTravelPopUp_OnPostFastTravel raises
      // (EntityEffectBroker.cs:846-847). DFU raises it ONCE, at :383,
      // AFTER every RaiseTime this method makes - the trip (:344) and
      // all three arrival clamps (:355, :367, :374) - so the single
      // broker Update that follows covers the whole jump. The port
      // spends that jump in TWO advances, each of which claims its own
      // window, so the flag is raised before each of them; the claim
      // itself retires it (effectBroker.js).
      // online the world's clock is nobody's and a trip moves it not at all - the arrival is the world's now.
      // LIVED1: the trip's days are the CHARACTER's own time: the advance moves their clock and the tick walks the
      // journey on it (the rounds under the synthetic shield, the diseases and the incubations, the needs, the
      // calendar's own arms), exactly as offline. [SUPERSEDES WORLD5's "no jump, no catch-up window" for the
      // character: only the world's half stands still.] The arrival clamp below stays the world's sky's.
      setSyntheticTimeIncrease(true); playerTicker.advance(computed.minutes);
      if (upkeepWagonWent) upkeep.journey(travelDays(computed.minutes));   // the road's days on the wagon that went - never to breaking (a journey always arrives)
      // W1 review: DFU fast travel never fires the respawner's direct
      // re-roll - TeleportToCoordinates raises OnInitWorld, whose
      // weather half applies the destination climate's ARRAY slot
      // (WeatherManager.cs:524-543). Applied after the clock advance
      // so a date-crossing trip lands on the ARRIVAL day's array: the
      // advance above runs the tick, whose day block (S41) re-rolls
      // the zones and raises updateWeatherFromClimateArray, and the
      // tickWeather here is the drain that applies it.
      if (!weatherOverride) {
        tickWeather(Math.floor(playerTicker.classicMinutes), maps.getClimateIndex(pick.pixel.x, pick.pixel.y));
        applyClimateWeather(maps.getClimateIndex(pick.pixel.x, pick.pixel.y), Math.floor(playerTicker.classicMinutes), fieldXZ(), climateAt);   // WEATHER2a: over the ground the arrival lands on; WEATHER2b: the field's word there
        if (currentWeather() !== cx.weather) applyWeather(currentWeather());
      }
      const clamp = arrivalClampMinutes(playerTicker.classicMinutes, {
        speedCautious: opts.speedCautious,
        // V2b: the vampirism arc LANDED - a sun-damaged racial
        // override arrives at dusk, never in daylight (the law has
        // supported this parameter since the F-slice; only the wiring
        // waited).
        //
        // AUDIT 64 F20: and the SECOND arm of DFU's disjunction, which
        // the wiring left out - DaggerfallTravelPopUp.cs:351 is
        // `HasVampirism() || PlayerEntity.Career.DamageFromSunlight`,
        // under the comment at :350 ("Vampires and characters with
        // Damage from Sunlight disadvantage never arrive between 6am
        // and 6pm regardless of travel type"). The two are separately
        // sourced - the racial arm off the compound race, the career
        // arm off the class's own CFG bit (the burn read both until
        // left it the career's: passiveSpecials.js:"sinks?.hurt?.(SUN_DAMAGE_AMOUNT)").
        // the racial arm asks the hood (vampirism.js
        // racialSunAverse), so a hooded vampire lands in the day it
        // travelled into; and so does the career's arm
        // (passiveSpecials.js careerSunAverse).
        sunAverse: racialSunAverse(playerEntity) || careerSunAverse(playerEntity),
      });
      if (clamp > 0 && !sharedClockOn()) { setSyntheticTimeIncrease(true); playerTicker.advance(clamp); }   // AUDIT 63 F13: the arrival clamp is inside DFU's one shielded Update too
      cx._lastEncMinutes = Math.floor(playerTicker.ownMinutes);   // X-slice: PreventEnemySpawns parity - no spawn catch-up for the traveled window
      // performFastTravel's tail (:380): RaiseSkills fires after the arrival clamp, so a trip that lands at 7:10am
      // raises against the arrival minute rather than the departure one. It is the same one home the rest window's
      // close calls, because DFU calls the same PlayerEntity.RaiseSkills at both.
      raisePlayerSkills(playerEntity, {
        say: (m) => townTalk.say(m),
        // The mastery box (RaiseSkills :1390-1401): TEXT.RSC 4020 and the Arena fanfare when a primary skill lands on
        // 100. The arrival raise owes it exactly as the rest-end raise does.
        lines: (id) => townTalk.lines(id),
        box: (rows) => townTalk.showOverlay(new ActionTextBox(rows)),
        ask: (rows, onYes, onNo, opts = {}) => townTalk.showOverlay(new YesNoBoxWindow({ rows, onYes, onNo, ...opts })),   // the Master Skills box - DFU's Yes/No or OK box (both skins)
        onLevelUp: () => announceLevelUp(playerEntity, {   // the arrival raise takes the same fork as the other two
          say: (m) => townTalk.say(m),
          open: () => townTalk.showOverlay(makeCharSheetWindow()),
        }),
      });
      // performFastTravel's very last line before the event (:381). The popup smashed the screen to black on the
      // frame the day counter emptied (ui/travel/travelPopUp.js's tick, :242); this is the half-second lerp back to
      // clear, and it runs after RaiseSkills exactly as DFU orders them, so a level-up box raised by the arrival is
      // pushed onto a screen that is still black, and the fade it clears is the one that has not started.
      hudFade.fadeHUDFromBlack();
      // AUDIT 64 F22 - DaggerfallTravelPopUp_OnPostFastTravel
      // (PlayerEntity.cs:2455-2459): "Clear crime state post fast
      // travel". PlayerEntity subscribes it at :211, and it is a
      // SECOND clearer, distinct from PlayerGPS_OnExitLocationRect
      // (:2449-2453, court.js's clearCrimeOnLocationExit) - which the
      // teleport core structurally cannot raise, because it drops
      // _wasInLocationRect itself (ResetState, PlayerGPS.cs:398-401)
      // so no rect edge fires across the jump. Without this the
      // departure town's crime rides to the destination: the watch's
      // despawn law is gated on it (cityGuards.js) and the arrest box
      // levies it (arrestFlow.js), in the ARRIVAL region.
      //
      // Raised where DFU raises it - RaiseOnPostFastTravelEvent
      // (DaggerfallTravelPopUp.cs:383) is the method's last statement,
      // after RaiseSkills (:380) and FadeHUDFromBlack (:381) - and
      // through the ONE setter, because DFU assigns the
      // `CrimeCommitted` PROPERTY (:2458), whose setter is
      // SetCrimeCommitted (:189, :2346-2354).
      //
      // NOT the teleport arm: DaggerfallTeleportPopUp is a plain
      // popup that never runs performFastTravel, so a guild teleport
      // keeps the crime in DFU too.
      setCrimeCommitted(playerEntity, CRIMES.None);
      arrestFlow.crimeCleared();   // a surrender box a guard raised as the journey committed asks about THIS crime - it goes with it
      townTalk.say(beside && pick.besideText ? pick.besideText : `You arrive at ${getLocalizedLocationName(pick.mapId, pick.name)}.`);   // L10N3e: the place as shown, by its MapId - the pick keeps the canonical name the journey is keyed by
      cx.travelGroupHost?.arrived(playerTravelPixel());   // landed - a rider back mid-travel lands with the group
      if (warmAshesOn()) warmAshesPostTravel();   // WA1: RaiseOnPostFastTravelEvent (:383) - Warm Ashes' CheckforEncounters arms its 0.05s coroutine
      if (csaRuntime) csaCall(() => csaRuntime.OnPostFastTravel());   // (the audit): ComeSailAway.OnPostFastTravel, the same event's - ResetTimeScale(false)
    } finally {
      try { if (hccPostDue) hccRuntimeOn()?.handlePostFastTravel(); }
      finally {
        cx._traveling = false;
        cx._partyArrivalPending = false;
        cx._partyTravelOriginBoat = null;
      }
    }
    return true;
  }
  // P-slice: the ABOVE-GROUND QUICKSAVE (F9/F11, the dungeon's
  // bindings). The envelope is the dungeon's snapshotPlayer - entity,
  // items, spells, conditions, faction rep, the T4 discovery store -
  // plus this host's world half: the map pixel and the NATIVE world
  // coordinates (stable across every floating-origin recenter) with
  // the compensation-free height. One classic slot, shared with the
  // dungeon key: loading a save from the other side restores the
  // CHARACTER and says so (cross-side travel-on-load pends with the
  // dungeon's own note).
  /** Save(name, saveName) over the host's own envelope; F9 is the
   *  QuickSave name (QuickSave() = Save(Name, quickSaveName)) and the
   *  slot window's saveAs passes the typed one. */
  function worldQuickSave(saveName = QUICK_SAVE_NAME, { quiet = false, sink = null } = {}) {   // REALM P0.5: a quiet checkpoint takes no shot and says only a failure; P1.3: a realm character's goes to the service
    // AUDIT OH-F B4: never a save inside the descent (one frame in DFU): it would write the swimmer on the template's
    // land with the mod's record not yet Active. AUDIT REALM2 M5: said to a save pressed, never to the quiet checkpoint
    if (cx.ohAbyss?.entering) { if (!quiet) townTalk.say('You cannot save now.'); return false; }   // cannotSaveNow (Internal_Strings)
    // Nor inside a journey. DFU's fast travel is one frame (TeleportToCoordinates, then RaiseTime:
    // DaggerfallTravelPopUp.cs :333, :344) and here the teleport is awaited, frames running, before the clock moves:
    // a save between them (the online checkpoint, the page's exit save, a key) wrote the arrival's place with the
    // departure's clock and needs, and a load of it was there for nothing. The checkpoint tries again when next due.
    if (cx._traveling) { if (!quiet) townTalk.say('You cannot save now.'); return false; }
    // AUDIT NAV1 (B14): nor in a boarding or on a ship of the sea's deck - the sea is never a save's, and the load set the
    // player over open water, the ship and her prize gone
    if (cx.naval?.saveRefused?.()) { if (!quiet) townTalk.say('You cannot save now.'); return false; }
    // AUDIT CARDS-2 H1: nor with chips on a card table - the purse is short the buy-in and the chips are in no save
    if (cx.modes?.cardTableLive?.()) { if (!quiet) townTalk.say('You cannot save with chips on the table.'); return false; }
    // CARDS10: nor with a card staked on a game of Iliac Hand - the card it may cost is in no save
    if (cx.modes?.iliacStaked?.()) { if (!quiet) townTalk.say('You cannot save with a card staked on the table.'); return false; }
    if (cx.modes?.gambitStaked?.()) { if (!quiet) townTalk.say(stakedSaveRefusal()); return false; }   // KG3: gold staked on The King's Gambit (Kings-Gambit.md 5.7)
    const pf = walkMode && cx.playerSpawned ? player.pos : cam.pos;
    const wc = state.worldCoords(pf);
    // IS1 (AUDIT 26 F221): the inside-building half (SerializablePlayer
    // .cs:183-187) - resolved FIRST, because interiorSaveData writes
    // the live scene into the entity's P1 cache and snapshotPlayer is
    // about to read it. Null anywhere but interior mode. The world arm
    // below stays valid either way: the exterior pixel stands under
    // the building with its pools alive, and P8's unified frame makes
    // the inside position a plain world position.
    const interior = cx.modes?.interiorSaveData?.() ?? null;
    // WD3: the load re-enters this building by its door, which names a building only in its town's layout - the
    // layout rides with it, and the load keeps the town in it (applyLayoutPins); none for classic
    if (interior) { const at = playerTravelPixel(); stampLayout(interior, layoutStampOfPixel(at.x, at.y)); }
    // ...and the interior host's live enemies with it. SaveLoadManager.cs:865's enemyData is unconditional, and the
    // fourth host's two pools rode nothing. Natives through the same converter the outdoor pools take, with the
    // compensation shed per record: the pile/foe/guard law three lines below.
    const interiorPools = cx.modes?.interiorPoolSnapshot?.((pos) => state.worldCoords(pos)) ?? null;
    if (interior && interiorPools) {
      const shed = (rows) => (rows ?? []).map((r) => ({ ...r, y: groundFrameNative(r.nativeX, r.nativeZ, r.y - state.compensation[1]) }));   // AUDIT LANDFORMS C1: DFU's frame
      interior.foes = shed(interiorPools.foes);
      interior.guards = shed(interiorPools.guards);
    }
    // The rig in the player's hands. DFU has one WeaponManager for every WorldContext and
    // SerializablePlayer.cs:175-176 reads it wherever the save is taken; this host has four rigs and was reading its
    // own exterior one unconditionally, so an F9 pressed inside a shop recorded the street's sheath and hand. The
    // mode host answers for the rig that is actually drawn and null outside interior mode (the dungeon owns its own
    // composer, dungeonContext.js:"damage = trunc(5 * (distance - 5))"), so exterior mode and a pre-seam mode host
    // compose exactly as before, per field.
    const wp = cx.modes?.weaponPose?.() ?? null;
    const snap = snapshotPlayer(playerEntity, {
      interior,
      classicMinutes: Math.floor(playerTicker.ownMinutes),   // LIVED1: the save's clock is the character's own (every marker it holds is on it); save.js adds the world's minute beside it online
      readiedSpellIndex: magic.readiedIndex(),
      // B4: quest (Q4-v: machine + notebook + one-time list) and talk
      // (SaveDataConversation WHOLE, :368-375: the mill + questor-post
      // dict (TK-i), dictQuestInfo (TK-ii), npcsWithWork +
      // castleNPCsSpokenTo (TK-iv)) through the ONE composer both
      // hosts call - two inline copies of this envelope is exactly
      // how the dungeon half drifted to saving neither.
      ...composeSessionState({ questBridge: cx.questBridge, talk: { mill: cx.rumorMill, tree: cx.topicTree, session: cx.npcSession }, spawnLedger: _spawnLedger }),   // TTL1: the spawned-dungeon clocks ride every save
      // AUDIT 26 F222/F223/F101: the POSE - weaponDrawn
      // (SerializablePlayer :175, restored Sheathed = !weaponDrawn),
      // yaw/pitch/isCrouching (PlayerPositionData_v1 :212-214).
      // the camera's two persisted halves ride the pose - the
      // reference saves the first/third flag in its own REC_CAM_ record
      // (worldimp.cpp:425-427) and the zoom distance through the camera
      // script's onSave (camera.lua:350-352).
      // and the TRANSPORT MODE, SerializablePlayer.cs:179's
      // own line beside the weapon and the boarding memory the port
      // already took (:180 -> snap.boardShipPosition). The mode lives
      // on the motor, host-owned like the weapon, so it rides the pose
      // bag rather than the entity envelope.
      // AUDIT 63 F25: the SECOND line of that pair. DFU writes the
      // sheath and the HAND together - SerializablePlayer.cs:175-176
      // `data.weaponDrawn = !weaponManager.Sheathed;` /
      // `data.usingLeftHand = !weaponManager.UsingRightHand;` - and
      // restores them together at :420-421. The port carried only the
      // first line, so a player fighting with the left-hand weapon
      // loaded back on the right hand's item (or bare fists). The
      // port stores the POSITIVE sense because PlayerWeapon holds
      // `usingRightHand`; it is the same bit.
      // (FIELD BUGS): and the FALL, which DFU never
      // keeps - a save a metre above the ground loaded from rest and
      // billed one metre. The motor's own record, null off a fall
      // (motor.js fallSnapshot); the load lands it with the position.
      pose: { yaw: cam.yaw, pitch: cam.pitch, crouching: !!player.crouching, ...mergeWeaponPose(wp, weaponPoseOf(weaponRig.playerWeapon)), camera: mwViewSaveCamera(), transport: player.transportMode, fall: player.fallSnapshot() },   // SL-2: the pair off the LIVE rig (the mode seam above), else this host's own - PER FIELD, which is mergeWeaponPose's whole job
      modData: { [HCC_VENDOR]: hccRuntime.getSaveData(), ...modSaveRecords() },   // WA1: every registered mod's record beside it (systems/modSaveData.js)   // AUDIT HCC H3: the mod's own record (WagonSaveData, GetSaveData [IL_9354]) in DFU's per-mod slot - written whatever the switch says, so a save taken with the mod off keeps the horse's name and the parked wagon for when it comes back on
      locationKey: 'world',
      world: {
        pixel: playerTravelPixel(), nativeX: wc.x, nativeZ: wc.z, y: groundFrameHeight(pf[1] - state.compensation[1], pf[0], pf[2]),   // AUDIT LANDFORMS C1: every height below in DFU's frame
        // P2-slice (items-2): loose piles ride the envelope in
        // NATIVES with the compensation-free height, the player
        // half's exact law.
        piles: droppedLoot.snapshotWorld((pos) => state.worldCoords(pos)).map((sp) => ({ ...sp, y: groundFrameNative(sp.nativeX, sp.nativeZ, sp.y - state.compensation[1]) })),
        droppedTorches: droppedTorches.snapshot((pos) => { const wc = state.worldCoords(pos); return [wc.x, groundFrameHeight(pos[1] - state.compensation[1], pos[0], pos[2]), wc.z]; }),
        camps: camps.snapshot(campToRecord),   // SURV3: my camps, in natives   // HT1: the mod's own save data rides the envelope
        // Live enemies ride the envelope: DFU's SaveData_v1 carries enemyData wherever the player stands (:865,
        // restored :1006). Saved nowhere, a quickload during a wilderness ambush or a guard pursuit despawned every
        // attacker with the spawn catch-up suppressed, a free escape from any outdoor fight. Natives, the pile law;
        // the compensation-free height rides per record.
        foes: exteriorFoes.snapshotWorld((pos) => state.worldCoords(pos)).map((sf) => ({ ...sf, y: groundFrameNative(sf.nativeX, sf.nativeZ, sf.y - state.compensation[1]) })),
        guards: cityGuards.snapshotWorld((pos) => state.worldCoords(pos)).map((sg) => ({ ...sg, y: groundFrameNative(sg.nativeX, sg.nativeZ, sg.y - state.compensation[1]) })),
      },
    });
    const into = sink ?? realmSaveSink();   // REALM P1.3: a realm character's save is the service's checkpoint, never a local slot
    if (into) { const said = into(snap); if (!quiet) sayRealmSave(said, (t) => townTalk.say(t)); return true; }   // AUDIT REALM2 C2: the realm's answer, not a hope
    const r = saveSlot(playerEntity.name, saveName, snap);
    // The shot is deferred to frame end (SaveGame's two WaitForEndOfFrame yields): the frame loop's
    // capturePendingScreenshot delivers it once the save window has popped, HUD in shot exactly as the C# leaves it.
    if (r.ok && !quiet) requestScreenshot(r.key);
    if (!r.ok || !quiet) townTalk.say(r.ok ? localizedText('gameSaved', 'Game saved.') : 'Save failed (storage full or disabled).');
    return r.ok;
  }
  /** AUDIT 63r F24, the EXTERIOR half of SerializableEnemy.cs
   *  :206-217 - questFoeHost.reviveQuestBehaviour is the shared law,
   *  this is only the machine this host owns. No stand list is needed
   *  here: the ActiveGameObjectDatabase walk (`questFoeInstances`)
   *  reads the pool itself, so a revived foe is reachable the moment
   *  spawnFoe lands it. */
  const _reviveQuestBehaviour = (data) => reviveQuestBehaviour(cx.questBridge?.machine ?? null, data);

  /** AUDIT 68 S22: IS THE WORLD BEING MOVED - one question for every mover. The private latches never asked each
   *  other, so F11 during a fast travel's build ran a second teleport and the travel's tail landed on the LOADED
   *  character. The core's own window is the arrival latch (WOD6's `arriving` reads it too); a death is never refused. */
  function worldMoveBusy() {
    // AUDIT OH-F B4: and the abyss's descent - TryEnterPit's GPS move and TransitionDungeonInterior are one frame in
    // DFU, so no load, Recall, quest teleport or jail move can land inside them; here they await, and the others wait
    return cx._seasonStraightening || cx._traveling || cx._teleporting || cx._recalling || cx._respawning || cx._loading || !!cx.ohAbyss?.entering;
  }

  return { fastTravelTo, worldQuickSave, _reviveQuestBehaviour, worldMoveBusy };
}
