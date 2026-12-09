// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the travel map's doors - the M key, the quest's way there, Immersive Travel's maps, the guild's teleport map, the portal stones (the world.js split, WORLD-SPLIT section 3).
// makeTravelMap(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
import { PORTAL_HOLD_TEXT, PORTAL_TEXT, portalHold, portalPlace, spendPortalStone } from '../../systems/portalStone.js';
import { LOCATION_TYPES } from '../../formats/mapsFile.js';
import { modSetting, modSettingsGeneration } from '../../systems/modSettings.js';
import { sharedClockOn, skyMinutes } from '../../systems/worldTick.js';
import { hudFade } from '../../ui/fadeLayer.js';
import { travelMapDoorReady } from '../../ui/travel/travelMapDoor.js';
import { readTravelOptionsSettings } from '../../systems/travel/travelOptions.js';
import { careerFastTravelBlock, racialFastTravelBlock } from '../../systems/vampirism.js';
import { giveOffer } from '../../ui/pendingOffer.js';
import { areEnemiesNearby } from '../../systems/encounters.js';
import { isOnlinePage, onlineLandTravelRefusal } from '../../systems/online/onlineLane.js';
import { immersiveTravelLoaded, IT_POPUP, readImmersiveTravelSettings } from '../../systems/immersiveTravel.js';
import { inEther } from '../../world/ethericSea.js';
import { setMidScreenText } from '../../ui/midScreenText.js';
import { isOnShip } from '../../systems/ship.js';
import { playerEntity, staffPowers, surfacePlayer } from '../../characters/playerEntity.js';
import { wildHallAt } from '../../systems/wild/wildDungeons.js';
import { localizedText } from '../../systems/textManager.js';
import { journeyLostText, travelBusyText } from '../../systems/travel/arrivalSafety.js';

export function makeTravelMap(cx) {
  const { CANNOT_TRAVEL_ENEMIES_TEXT, CANNOT_TRAVEL_INDOORS_TEXT, TEST_GODMODE, _mode, cam, cityGuards, collider, csaBoatUnderMe, etherSea, exteriorFoes, hccRuntimeOn, maps, navalHostileNear, openEtherChart, player, playerTravelPixel, portalGates, townTalk, walkMode, worldMoveBusy } = cx;
  // Every journey these maps start is handed over on a black screen (the popups smash it first). One refused because
  // the world is still moving said nothing and stayed black, and one that threw was never caught: the player stood
  // under a black screen with every map pick doing nothing.
  const refusedBusy = () => { townTalk.say(travelBusyText()); hudFade.clearFade(); return Promise.resolve(false); };
  const lifted = (what) => (e) => { console.warn(`[travel] ${what} failed:`, e?.message ?? e); hudFade.clearFade(); townTalk.say(journeyLostText(false)); return false; };
  const fastTravelTo = (pick, opts, computed) => (worldMoveBusy() || cx._traveling ? refusedBusy()
    : cx.fastTravelTo(pick, opts, computed).then((went) => { if (!went) hudFade.clearFade(); return went; }, lifted('journey')));
  const teleportTo = (pick) => (worldMoveBusy() || cx._teleporting ? refusedBusy()
    : cx.teleportTo(pick).then((went) => { if (!went) hudFade.clearFade(); return went; }, lifted('teleport')));

  // The journal's Find Place target, armed before the door's refusals: FindPlace_OnButtonClick arms DFU's one travel
  // map window (GotoPlace) and then posts the open, so a refused open keeps it, and the next map to open takes it on
  // its first tick (DaggerfallTravelMapWindow.Update), whoever opened it.
  let _travelGoto = null;
  const toggleTravelMap = (gotoPlace = null) => {
    // The door answers whether a map opened: true once it is in the slot, false for every refusal, the contract every
    // door the enhanced journal hands off to keeps (a page that goes down for a window that could not open resumes).
    // Six refusals first say why, in DFU's words. A window already up with no place to go is silent, a pending quest
    // offer is shown instead (GiveOffer, DaggerfallUI.cs:612), and a party's travel question is asked; the journal's
    // door always carries its place, so it meets only the offer. FindPlace_OnButtonClick
    // (DaggerfallQuestJournalWindow.cs:353-363) closes the journal and posts dfuiOpenTravelMapWindow in the same
    // breath, so the journal is still the mounted overlay when the map is asked for, and a goto opens past the "an
    // overlay is up" guard the M key answers to.
    if (!gotoPlace && townTalk.overlayActive) return false;
    if (gotoPlace) _travelGoto = gotoPlace;
    // AUDIT PARTY-UI 1: IsPlayerInside, dfuiOpenTravelMapWindow's FIRST
    // test, asked by the DOOR. The keydown ladder's exterior-only gate
    // was the only one, and the doors that do not pass through it - the
    // Party tab's Travel map, the journal's Find Place on the interior
    // host (makeJournal) - opened the map on a building's floor or in a
    // dungeon, where it is still drawn and clicked, and fastTravelTo
    // never leaves the interior first. AUDIT PARTY-UI2 1: and SAID, as
    // DFU says it - AddHUDText with `cannotTravelIndoors`, whose door
    // here is townTalk.say. It was silent: a Find Place taken in a
    // building closed the journal on nothing.
    if ((cx.modes?.mode ?? 'exterior') !== 'exterior') { townTalk.say(localizedText('cannotTravelIndoors', CANNOT_TRAVEL_INDOORS_TEXT)); return false; }
    // (ui/etherChartWindow.js): past the Veil the map is the captain's chart of the Eltheric Ocean - the Bay's has
    // no sea there to show, and nothing on it is travelled to
    { const p = playerTravelPixel(); if (etherSea && inEther(p.x, p.y)) return openEtherChart(); }
    // The door decides which map this skin wears. The classic window needs its art: without it there is no map to
    // click, so the door says so rather than opening a blank one (the HUD/pause law: a missing IMG closes a door,
    // never the game); the enhanced overworld reads no art at all.
    if (!travelMapDoorReady()) { townTalk.say('(the travel map art is unavailable)'); return false; }
    // the refusal that sits ten lines ABOVE CheckFastTravel
    // in the same switch arm (DaggerfallUI.cs:604-609) - IsPlayerInside
    // first (the door's own test above, AUDIT PARTY-UI 1),
    // then AreEnemiesNearby, and only then GiveOffer, the sun-damage
    // box and the racial override. Ordered here as DFU orders it: no
    // walking out of a wilderness ambush by map. Same pool the rest
    // gate reads, and the STRICT variant - resting's slack distance is
    // the sleep rule, not this one.
    // DUEL1: and a duel opponent IS an enemy nearby (Nerd-Garden-Co: the ring "keeps them from going outside of the duel space") -
    // no travelling out of a duel by map
    if (cx.duelEnemyNear() || areEnemiesNearby([...cityGuards.guards, ...exteriorFoes.foes]) || navalHostileNear()) {   // NAV-H: a hostile ship in reach too
      townTalk.say(localizedText('cannotTravelWithEnemiesNearby', CANNOT_TRAVEL_ENEMIES_TEXT));
      return false;
    }
    // The rung the comment above already named and the code did not carry: `if (!GiveOffer())` (DaggerfallUI.cs:612)
    // sits between AreEnemiesNearby and the sun-damage box. A pending `give pc _item_ notify` offer is handed over
    // here and the press is spent: the map does not open, and the next press travels.
    if (giveOffer()) return false;
    // ONE clock for both sun rungs, so the two cannot disagree across a
    // minute boundary the way two separate reads could.
    const nowMin = Math.floor(skyMinutes());   // TIME1: the sky's sun
    // AUDIT 64 F21: the CAREER rung, the one the comment above has
    // named since and the code never carried -
    // DaggerfallUI.cs:614-621: `if (PlayerEntity.Career.DamageFromSunlight
    // && WorldTime.Now.IsDay)` shows the sunlightDamageFastTravelDay box
    // (:619) and RETURNS, and it sits ABOVE the racial override's
    // CheckFastTravel at :624-626. It is a separate rung, not a clause
    // of the racial one: DFU reads Career.DamageFromSunlight (DFCareer.cs's
    // own CFG bit, specialAdvantages.js:"secondary === 'fromSunlight'" here) where CheckFastTravel
    // reads the RacialOverrideEffect. Same localized key at both sites,
    // so the box says the same sentence.
    // LIVED1: online the day cannot be rested away - a rest moves the character's own clock, not the sky - so both
    // rungs add when the world's night falls, in real minutes (worldTick.js worldNightfallText; nothing offline).
    // a bare-headed career - a raised hood opens the door (vampirism.js careerFastTravelBlock), and the
    // refusal says so after DFU's line, as the racial rung's does.
    const cfb = careerFastTravelBlock(playerEntity, nowMin);
    if (cfb) { cx.sayWithNightfall(cfb.text); if (cfb.hint) townTalk.say(cfb.hint); return false; }
    // CheckFastTravel at the map's own door, where DFU calls it (DaggerfallUI.cs:625): a sun-damaged override cannot
    // fast travel by day, and the refusal is the override's own line. A bare-headed one is refused; a raised hood
    // opens the door (vampirism.js racialSunAverse), and the refusal says so after DFU's line. Online `nowMin` is the
    // shared clock's, whose day is one real hour no rest or trip can shorten.
    const ftb = racialFastTravelBlock(playerEntity, nowMin);
    if (ftb) { cx.sayWithNightfall(ftb.text); if (ftb.hint) townTalk.say(ftb.hint); return false; }
    // The fork. `playerControlled` is the popup's own word for a trip its three toggles say is walked
    // (ui/travel/travelPopUp.js callFastTravelGoldCheck); everything else is DFU's fast travel. Online, a member away
    // from the leader is asked first whether the journey is to the leader, and No opens the map
    // (systems/party/partyTravel.js mapOffer).
    if (!gotoPlace && cx.partyTravel?.mapOffer()) return false;
    cx._travelMap = cx.buildTravelMapWindow({ onTravel: (pick, opts, computed) => {
      if (TEST_GODMODE && staffPowers().god && pick?.pixel) { teleportTo(pick); return; } if (!computed?.tgGated && cx.social?.leads() && cx.nearPartyMembers().length) { cx.travelGroupHost.partyGate(pick, opts, computed).then((g) => { if (g.ok) cx._travelMap?.deps?.onTravel?.(pick, opts, { ...computed, tgGated: true }); else hudFade.clearFade(); }); return; }   // the party gate first - visited by all, or an elite dungeon the leader discovered; opened, this arm runs again with the gate spent so every rung below keeps its order; refused, the host said why and the pick is cancelled. TESTBUILD: god mode - the map's journey is instant, from anywhere to anywhere
      // (the owner: "happens only when youre already on the dungeon and press begin journey on the pixel where
      // you are"): a journey to the zone hall I already stand at is no journey - said, and nothing begun
      if (pick?.pixel && !pick.coords) {
        const at = playerTravelPixel();
        if (at && at.x === pick.pixel.x && at.y === pick.pixel.y && wildHallAt(cx.wildActiveNow(), at.x, at.y)) { townTalk.say('You are already there.'); setMidScreenText('You are already there.', 3); hudFade.clearFade(); return; }
      }
      if (cx.partyTravel?.propose(pick, opts, computed)) { hudFade.clearFade(); return; }   // "...the option for party members to ready up and travel together" - the leader's Begin with the party gathered asks them first (a walked trip is never a round: the session says no to it)
      if (opts?.playerControlled && cx.beginAcceleratedTravel(pick, opts, { estimateMinutes: computed?.minutes ?? null })) return;   // L5: the popup's estimate rides along for the panel's ETA
      // AUDIT OW3 J2: a walked trip the OVERWORLD refused (no way by land, the peaks, the water, foes near) is refused -
      // said, and done. It fell through to the fast travel below: a paid teleport straight past the mountain rule.
      // a first-person route's refusal the same - never the straight walk, never the teleport
      if (opts?.playerControlled && cx.tvRoutesJourneys()) return;
      if (isOnlinePage() && !opts?.travelShip) { townTalk.say(onlineLandTravelRefusal()); hudFade.clearFade(); } else fastTravelTo(pick, opts, computed);   // AUDIT TRAVEL-ONLINE T7: online a trip over land is never the teleport - the floor under the room's switches (systems/online/onlineLane.js)
    } });
    if (!cx._travelMap) { townTalk.say('(the travel map art is unavailable)'); return false; }
    cx._travelMap.openOnMe?.();   // the player's own map opens on them (the held map's; the classic keeps DFU's open)
    if (_travelGoto) { cx._travelMap.gotoPlace(_travelGoto); _travelGoto = null; }   // GotoPlace (:214-217), consumed on the map's first tick - AUDIT PARTY-UI2 1: this open's, or one a refused open kept
    townTalk.showOverlay(cx._travelMap);
    return true;
  };
  /** GUIDE2: THE JOURNAL'S WAY THERE on the enhanced skin - HandleQuestClicks' Yes (FindPlace_OnButtonClick), for a
   *  face that has already said where: the map door with the quest lens's `find` (the find-place box's own payload,
   *  ui/quest/questLens.js entryTarget), which both maps read off `siteDetails`. Answers whether a map opened. */
  const showQuestPlace = (find) => toggleTravelMap({ siteDetails: find });
  /**
   * The map the guild's teleport service opens: the same window, armed. Only this host answers, because only this
   * host has a streaming world to land in; the interior arm reads it off `host` and a host without one refuses the
   * service.
   */
  /** IT1: PLAYERGPS FOR IMMERSIVE TRAVEL - what its laws ask of where the player stands: CurrentMapPixel (the live
   *  pixel), CurrentMapID and CurrentLocationType (the location on it, 0 / None in the wild), CurrentRegionIndex (the
   *  pixel's region - AUDIT IT1 L1: PlayerGPS.cs:165-186's, politic 64 the High Rock sea coast's 31, which the ship
   *  rule's IsPlayerInTown asks for; the raw politic - 128 never answered it). */
  function itHere() {
    const px = playerTravelPixel();
    return {
      x: px.x, y: px.y,
      mapId: cx._musicLoc?.mapTableData?.mapId ?? 0,
      locationType: cx._musicLoc?.mapTableData?.locationType ?? LOCATION_TYPES.None,
      regionIndex: maps.getRegionIndexAt(px.x, px.y),
    };
  }
  /** IT1: CARRIAGETRAVELSERVICE / SHIPTRAVELSERVICE'S PUSH (systems/immersiveTravel.js immersiveTravelService) - the
   *  mod's own map, a driver's (`carriage`) or a captain's (`seafarer`), into the street's slot the merchant popup
   *  stood in. It is pushed past DaggerfallUI's travel-map door: none of that door's refusals but the enemies the
   *  service already asked (the sun, a quest's offer, a party's question) is the mod's. Its trips are DFU's fast
   *  travel, priced by the mod - online too: fast travel over land (onlineLane.js IT1), never through the travel map's floor. A party is not
   *  asked to ride along (PARTY-TRAVEL's round is the travel map's; a hired carriage is the hirer's). */
  function openImmersiveMap(kind) {
    // AUDIT IT1 W6: a map that does not open says why, as the travel map's door says its own - the popup had closed
    // on nothing (a click that landed after the player stepped indoors, the classic art not loaded)
    if ((cx.modes?.mode ?? 'exterior') !== 'exterior') { townTalk.say(localizedText('cannotTravelIndoors', CANNOT_TRAVEL_INDOORS_TEXT)); return null; }
    if (!travelMapDoorReady()) { townTalk.say('(the travel map art is unavailable)'); return null; }
    if (!immersiveTravelLoaded() || (kind !== IT_POPUP.carriage && kind !== IT_POPUP.seafarer)) return null;
    // AUDIT IT1 W2: ONLINE, THE SUN. Offline a sun-averse traveller who rides by day lands after dark - fastTravelTo's
    // arrival clamp (DaggerfallTravelPopUp.cs:350, "regardless of travel type") - so the mod asks nothing. Online the
    // world's clock skips that clamp and the travel map's door refuses them by day instead (LIVED1); a driver's map,
    // pushed past that door as the mod pushes it, refuses the same, said the same.
    if (sharedClockOn()) {
      const nowMin = Math.floor(skyMinutes());
      const cfb = careerFastTravelBlock(playerEntity, nowMin);   // HOOD-CAREER: bare-headed
      if (cfb) { cx.sayWithNightfall(cfb.text); if (cfb.hint) townTalk.say(cfb.hint); return null; }
      const ftb = racialFastTravelBlock(playerEntity, nowMin);
      if (ftb) { cx.sayWithNightfall(ftb.text); if (ftb.hint) townTalk.say(ftb.hint); return null; }
    }
    const settings = readImmersiveTravelSettings();
    const win = cx.buildTravelMapWindow({
      immersive: { kind, settings },
      travelOptions: () => null,   // the mod's map is DaggerfallTravelMapWindow's, not Travel Options'
      onTravel: (pick, opts, computed) => { fastTravelTo(pick, { ...opts, immersive: opts?.immersive ?? kind }, computed); },
    });
    if (!win) return null;
    townTalk.showOverlay(win);
    return win;
  }
  function openTeleportMap() {
    if (!travelMapDoorReady()) return null;
    if (cx.veilRefused()) return null;   // AUDIT CAPTAIN'S SEA P6: past the Veil its map's every place is across it
    let win = null;
    win = cx.buildTravelMapWindow({
      onTeleport: (pick) => { teleportTo(pick); },
      onClose: () => { if (cx.modes?.questOverlay === win) cx.modes?.showQuestOverlay?.(null); },
    });
    win?.activateTeleportationTravel();
    return win;
  }
  /**
   * The holds (systems/portalStone.js), here: portalHold's ladder over this host's own words: dead or a move under
   * way, my duel (an arena bout's hold with it), a siege's room (its wards: Teleport, Recall and Levitate do nothing
   * there), an enemy near (the travel map's own pool), a journey (Travel Options' or the Overworld's). The door, the
   * pick and the step all ask it (the step used to ask none of it, and the pick only some).
   */
  const portalHoldNow = () => portalHold({
    dead: !(playerEntity.health > 0), busy: worldMoveBusy() || cx._teleporting,
    duel: cx.duelEnemyNear(), siege: cx.inSiegeRoom(),
    enemies: areEnemiesNearby([...cityGuards.guards, ...exteriorFoes.foes]) || navalHostileNear(),
    journey: !!cx.travelOptions?.isTravelActive || cx.travelView.state !== 'off',
  });
  /** Why a portal may not open where I stand, or null: the open world's alone, the holds, the water, a boat's deck (a
   *  portal stands in the world's frame and would be sailed away from), and one of mine at a time. */
  const portalDoorRefusal = () => {
    if (_mode() !== 'exterior') return PORTAL_TEXT.notHere;
    const hold = portalHoldNow();
    if (hold) return PORTAL_HOLD_TEXT[hold];
    if (player.isPlayerSwimming) return PORTAL_TEXT.water;
    if (csaBoatUnderMe() || isOnShip(playerEntity, playerEntity.boardShipPosition ?? null, playerTravelPixel())) return PORTAL_TEXT.aboard;
    if (portalGates.mine()) return PORTAL_TEXT.standing;
    return null;
  };
  /** PORTAL1: A PORTAL STONE USED - asked at the door (portalDoorRefusal), then the travel map in teleport mode - the
   *  Mages Guild's, with no Travel Options fee: the stone is the fare - and a place picked there spends ONE stone
   *  (standPortal). A map closed without a pick spends nothing. Answers false when refused (the hotbar's refusal), the
   *  refusal said. */
  function openPortalStone(item, list) {
    const refuse = (line) => { townTalk.say(line); return false; };
    const why = portalDoorRefusal();
    if (why) return refuse(why);
    if (cx.veilRefused()) return false;   // AUDIT CAPTAIN'S SEA P6: past the Veil its map's every place is across it
    if (!travelMapDoorReady()) return refuse(PORTAL_TEXT.noMap);
    // the list it came from, read again at the pick - a load in between stands a new pack (AUDIT PRE-MERGE 0928 S2's
    // law); a companion's or a sworn revenant's own storage is its own list (AUDIT PORTAL1 I2)
    const live = list === playerEntity.wagonItems ? () => playerEntity.wagonItems
      : list === playerEntity.items || !Array.isArray(list) ? () => playerEntity.items : () => list;
    const win = cx.buildTravelMapWindow({
      travelOptions: () => null,   // the stone is the fare - never Travel Options' teleport fee
      onTeleport: (pick) => { standPortal(pick, item, live); },
    });
    if (!win) return refuse(PORTAL_TEXT.noMap);
    win.activateTeleportationTravel();
    townTalk.showOverlay(win);
    return true;
  }
  /** The pick: the door asked again (the world moved on while the map stood - a foe came, a duel was called, death),
   *  the place found (portalPlace: short of a wall, on the ground), ONE stone spent, the portal torn open, and - online
   *  - the next foes frame owed full, so the cell hears of it at once. The classic teleport box smashed the screen to
   *  black for an arrival that is not coming yet, so a black screen lifts; the held map smashes nothing, and nothing is
   *  faded there (AUDIT PORTAL1 U4: every pick on it flashed the screen black). */
  function standPortal(pick, item, live) {
    if (hudFade.backgroundColor[3] > 0 && !hudFade.fadeInProgress) hudFade.fadeHUDFromBlack();
    if (!pick?.pixel) return;
    const why = portalDoorRefusal();
    if (why) { townTalk.say(why); return; }
    if (cx.veilRefused(pick.pixel)) return;   // AUDIT CAPTAIN'S SEA P6
    const feet = walkMode && cx.playerSpawned ? player.feetAt() : cam.pos;
    const place = portalPlace(feet, cam.yaw, {
      ground: (o, d, m) => collider.surfaceHit(o, d, m)?.dist,   // the ground there - a mesh or the terrain, whichever is nearer (CAMP-GROUND's probe)
      wall: (o, d, m) => collider.raycastHit(o, d, m)?.dist,   // a wall, a fence, a house in the way
    });
    if (place.refused) { townTalk.say(PORTAL_TEXT[place.refused]); return; }
    if (!spendPortalStone(item, live())) { townTalk.say(PORTAL_TEXT.gone); return; }
    portalGates.open(place.at, { pixel: { x: pick.pixel.x, y: pick.pixel.y }, name: pick.name });
    cx._foesFullAt = -Infinity;
    surfacePlayer();
    townTalk.say(PORTAL_TEXT.opened(pick.name));
  }
  /**
   * The arrival: the screen black at once, the teleport a microtask on, off the frame's draw (the step is found
   * inside the frame, and the teleport's synchronous half tore down batches the same frame then drew; every other
   * teleport is called from input or deferred the same way). It is the guild's own (teleportTo), with the following
   * team's cache around it as every other journey's, and an arrival that failed lifts the black.
   */
  function portalArrive(g) {
    hudFade.smashHUDToBlack();
    Promise.resolve().then(async () => {
      if (worldMoveBusy() || cx._teleporting) { hudFade.clearFade(); return; }
      hccRuntimeOn()?.handlePreFastTravel();
      try { await teleportTo(g.dest); }
      finally { hccRuntimeOn()?.handlePostFastTravel(); }
    }).catch((e) => { console.warn('[portal] the arrival failed:', e?.message ?? e); hudFade.clearFade(); });
  }

  function refreshTravelOptionsSettings() {
    const g = modSettingsGeneration();
    if (g === cx._travelOptionsGen) return;
    cx._travelOptionsGen = g;
    cx.travelOptionsSettings = readTravelOptionsSettings(modSetting, cx.travelOptionsBoot);
    if (cx.travelOptions) cx.travelOptions.settings = cx.travelOptionsSettings;   // RATE-LAW: no limit dial to carry to the panel
  }

  return { toggleTravelMap, showQuestPlace, itHere, openImmersiveMap, openTeleportMap, portalHoldNow, openPortalStone, portalArrive, refreshTravelOptionsSettings };
}
