// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - Travel Options' reads, the Overworld's journey doors, the fare's bag, the Motherlodes and the ore card, the map's one construction, the guild halls revealed (the world.js split, WORLD-SPLIT section 3).
// makeTravelWays(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
import { revenantMapMarks } from '../../systems/revenant/revenant.js';
import { worldDataPacksMissing } from '../modWorldData.js';
import { REGION_NAMES } from '../../formats/mapsFile.js';
import { questTracker } from '../../ui/quest/questTracker.js';
import { marksOn, questMapMarks } from '../../ui/quest/questMarks.js';
import { modSetting } from '../../systems/modSettings.js';
import { sharedClockOn, worldMinutes } from '../../systems/worldTick.js';
import { ownsShip } from '../../systems/banking.js';
import { createTravelMapWindow } from '../../ui/travel/travelMapDoor.js';
import { TRAVEL_OPTIONS_VENDOR } from '../../systems/travel/travelOptions.js';
import { HUD_TEXT_POP_DELAY } from '../../ui/hud/hudText.js';
import { timeScale as worldTimeScale } from '../../systems/timeScale.js';
import { buildingSummaries } from '../../world/buildingSummaries.js';
import { oreMapTip } from '../../ui/oreMapTip.js';
import { TRANSPORT_HORSE, TRANSPORT_SMALL_CART } from '../../systems/shopStock.js';
import { deductGold, goldAmount, totalGoldAmount } from '../../systems/court.js';
import { TRAVEL_VIEW_TEXT } from '../travelView.js';
import { travellerKin } from '../../systems/travel/travelViewFilters.js';
import { pathsDataPoint, playerOnPathAt } from '../../systems/travel/travelPaths.js';
import { isShipMark } from '../../systems/travellerMarks.js';
import { mwViewFirstPerson } from '../../player/mwView.js';
import { isOnShip } from '../../systems/ship.js';
import { raidMapMarks } from '../../ui/eventMapMarks.js';
import { mapPixelToWorldCoords } from '../../world/streamingWorld.js';
import { SURVEYOR } from '../../net/professionLaw.js';
import { lodeMapMarks } from '../../ui/lodeMapMark.js';
import { raidingPartiesOn, raidRelayState, raidState } from '../../systems/raidingParties.js';
import { playerEntity, staffPowers } from '../../characters/playerEntity.js';
import { sheetHolderOf } from '../../combat/weapon/weaponRig.js';
import { poiMapMarks } from '../../ui/poi/poiMapMark.js';
import { hallFactionsOf } from '../../net/npcHallBook.js';
import { hubAtMapId } from '../../systems/region/regionHubs.js';
import { tierPhrase } from '../../systems/dungeon/dungeonTier.js';
import { dungeonTierLabel } from '../../world/dungeon/dungeonLabel.js';
import { vendorWaypoint } from '../../systems/vendorWaypoint.js';
import { wildHere } from '../../systems/wild/wildZone.js';
import { activeMemberships, joinedGuildOfGroup } from '../../systems/guild/guilds.js';
import { GUILD_FACTION_IDS } from '../../systems/guild/guildFactions.js';
import { GUILD_GROUPS } from '../../formats/factionFile.js';
import { freeShipTravel, freeTavernRooms } from '../../systems/guild/guildServices.js';
import { orderOf } from '../../systems/guild/guildVariants.js';
import { revealGuildHallsOnMap, revealingMemberships, revealTuoHallsOnMap } from '../../systems/guild/guildHallReveal.js';
import { BUILDING_TYPES as TALK_BUILDING_TYPES } from '../../world/buildingNames.js';
import { diseaseCount } from '../../systems/diseases.js';
import { poisonCount } from '../../systems/poisons.js';
import { discoveredBuildings } from '../../systems/discovery.js';
import { exploredGeneration, exploredJourney, isSeen, seenMask } from '../../systems/explored.js';
import { pressed } from '../../ui/input.js';
import { getLocalizedFactionName } from '../../systems/textManager.js';
import { eventLocalTime } from './time.js';
import { hasTransport } from './heldItems.js';
import { immersiveSettingsIfOn } from './travelAsks.js';
import { needsDangerNow } from './hero.js';
import { setJourneyProbe } from '../../net/travelHint.js';

export function makeTravelWays(cx) {
  setJourneyProbe(() => !!cx.travelOptions?.isTravelActive || (cx.tvWalking ?? 0) > 0);   // every walked journey is Travel Options' (the map's, the Overworld's, the party's), and so is the keys' travel under the Overworld (x60 / x100 strides the server's pace law cannot judge): the Go lane waits for its end
  const { TEST_GODMODE, _townOfMapId, built, cam, chapterSheet, hallBook, homeLayoutsOnline, itHere, locationIndex, mapDict, maps, motherlodeBook, params, player, playerTravelOrigin, playerTravelPixel, profBook, refreshTravelOptionsSettings, regionHubs, seatBook, seatHere, state, teleportTo, terrainGen, townTalk, travelOriginMapId, travellerBook, tvSeaY, walkMode, weaponRig } = cx;

  /**
   * Roads now travel at x100 and non-roads at x60. Does the traveller stand on a road or a track: inside one of the
   * lanes leaving their map pixel (systems/travel/travelPaths.js playerOnPathAt, Travel Options' own geometry), on
   * whichever network the land was painted with (the Basic Roads mod's, or the port's own: the same compass)? The
   * rate law's question for a journey with no route to say it (the mod's straight walks) and for the keys' travel.
   */
  function travellerOnRoad() {
    const net = terrainGen.roads();
    if (!net) return false;
    const wc = state.worldCoords(walkMode ? player.pos : cam.pos), mp = playerTravelPixel();
    return playerOnPathAt(pathsDataPoint(net, mp.x, mp.y), wc.x, wc.z, mp.x, mp.y) !== 0;
  }

  /** TO1 (:1438-1445): the Follow Paths key, on its PRESS edge, once. KB1: it is the registry's FollowPaths action
   *  (systems/inputActions.js MOD_ACTIONS), read off the frame's down ring like every other press - so a rebind moves
   *  it, a combo resolves, any key works (the old read built `Key` + a letter, so a custom bind that was not a letter
   *  never fired), and Travel Options switched off answers nothing. TO-ONLINE: the SAME door as
   *  beginAcceleratedTravel's, which has no online stand-down, so neither does this. */
  function travelFollowPressed() { return !cx.naval?.aboard?.() && pressed(cx.latch.edge, cx.keys, 'FollowPaths'); }   // SPYGLASS: aboard, K is the glass's - a deck has no road

  /** AUDIT OW5 G2 (the audit before the merge): THE OVERWORLD'S OWN LINES OUTLAST ITS CLOCK. A HUD line counts down in
   *  game time (CSA-G: PopupText's Time.deltaTime), so at a journey's x10 "You have found X." (five seconds) was up for
   *  half of one and a refusal for a fifth - gone before it was read. Held the time asked, at the scale it is said at.
   *  Declared, not a const: the map's doors say through it from closures (BOOT-TDZ). */
  function tvSay(line, seconds = HUD_TEXT_POP_DELAY) { townTalk.say(line, seconds * Math.max(1, worldTimeScale())); }
  /** (Super-Dungeons.md section 12): ONE LINE ON ENTERING A DUNGEON, ONLINE - its tier and the size the room built
   *  it at ("Elite Dungeon, Small"), the dungeon's own word (world/dungeon/dungeonLabel.js); none over a place the port made.
   *  The page's flag, not `onlineOn`: a load into a dungeon can stand before that is declared (questWorld's reason). */
  function dungeonTierSay() {
    if (!params.has('online')) return;
    const line = tierPhrase(dungeonTierLabel(cx.modes?.dungeonLocation ?? null));
    if (line) townTalk.say(line, 4);
  }
  /** OW-ONLY: whether a walked trip is the OVERWORLD's (the enhanced interface, Travel Options on) - its refusal then is
   *  the answer, never the classic ground journey's nor DFU's fast travel (AUDIT OW3 J2: one question, both doors; since
   *  TO-ROADS a first-person route refuses so too, and the doors ask tvRoutesJourneys, below).
   *  OW-TOGGLE (Nerd-Garden-Co: "bring back the original travel option as a toggle. Off by default."): never while
   *  First-Person Travel is on (the port's own key on the mod's pane) - the journey is then the mod's own, on the ground,
   *  as before OW-ONLY (TO-ROADS: or, with its roads on, the Overworld's route walked there), and the view neither rises
   *  with it (tvJourneyUp) nor stops it (the view's onLower), nor holds its clock at x1 (travelViewGovern), all asking
   *  this. AUDIT OW5 T1: read LIVE, so a flip takes effect at once - read with the mod's settings at boot, it waited for
   *  the page to load again (a save loaded in play kept the old answer).
   *  Declared, not a const: the map's doors ask it from closures (BOOT-TDZ). */
  function tvOwnsJourneys() { return !!cx.travelOptions && !modSetting(TRAVEL_OPTIONS_VENDOR, 'GeneralOptions.FirstPersonTravel') && !!cx.travelView; }
  /** TO-ROADS (FIELD BUGS the Discord: "Travel Options First Person doesn't follow roads like
   *  Overworld Travel Options does"): whether a walked trip picked on the map is ROUTED - the Overworld's own planner and
   *  leg walker (travelViewRouteTo / travelViewWalkTo, the one construction: no second planner), with its gates, its
   *  refusals said and done (never the straight walk, never DFU's fast travel) and its party walk (TV8). The Overworld's
   *  journeys always are (tvOwnsJourneys); First-Person Travel's are while its roads key is on (the port's own, OFF, read
   *  live) - walked in first person with the view left down, because the view's own doors (tvJourneyUp, the view's
   *  onLower, travelViewGovern) ask tvOwnsJourneys and never this. The classic skin keeps Travel Options exactly. THE FOUR
   *  HOSTS: this one alone, as TO1's seam is (its record, above the mod's construction, names the other three). Declared,
   *  not a const: the map's doors ask it from closures (BOOT-TDZ). */
  function tvRoutesJourneys() { return tvOwnsJourneys() || (!!cx.travelOptions && !!modSetting(TRAVEL_OPTIONS_VENDOR, 'GeneralOptions.FirstPersonTravelFollowsRoads') && !!cx.travelView); }
  /**
   * A journey the map routes for First-Person Travel (its roads key on) goes by the roads whatever the Overworld's
   * Path switch says: the key is named for them, and the switch stands on the Overworld's bar, which such a journey
   * never raises. The Overworld's own clicks, plates and walks keep the switch (travelPathUsesRoads). Declared, not a
   * const: the map's doors ask it from closures.
   */
  function tvMapForcesRoads() { return !tvOwnsJourneys() && tvRoutesJourneys(); }
  /** AUDIT OW4 J4: THE MAP'S RESUME, on the enhanced interface, is the journey PLANNED AGAIN from where the traveller
   *  stands - a place by the roads round the peaks (travelViewRouteTo, as the Overworld's own 'dest' plate takes it up),
   *  a spot walked to again (travelViewWalkTo) - refused, in the view's words, where the view may not rise. The mod's
   *  resume (travelOptions.js resumeRoute) walks STRAIGHT from wherever the traveller is to the next leg, asking neither
   *  the peaks nor the sea: after Return and a walk by hand, a fight or a respawn it headed over the mountains. The
   *  classic skin, and a journey of the mod's own (no route), keep the mod's resume. AUDIT OW5 J1: the re-plan is the
   *  ROUTE's, whoever owns the journey - under First Person Travel a route the Overworld planned (a click in the view
   *  raised by hand, a party's walk) walked straight over the peaks again; a map pick under the switch has no route, but
   *  with its roads on (TO-ROADS), and then it is this one's too. */
  function travelViewResume() {
    const r = cx.travelOptions?.route;
    if (!r || !cx.travelView) { cx.travelOptions?.resumeTravel(); return; }
    const why = cx.travelViewAllowed();
    if (!why.ok) { if (why.why) tvSay(why.why); return; }
    if (!cx.travelViewCanGo()) return;
    const roads = tvMapForcesRoads();   // TO-ROADS x OW-PATH: the map's Resume of a first-person route is by the roads
    if (r.summary) cx.travelViewRouteTo(r.summary, { roads });
    // A spawn's walk resumed is its door again (never refused for the peaks). The walk's own door is read off the
    // live index: a far found spawn's walk (its pixel never built) resumed as a spot ("the mountains cannot be
    // crossed"), and a spot clicked on a place's pixel resumed as that place's door.
    else if (r.point) cx.travelViewWalkTo(cx.tvSceneOf(r.point.x, r.point.z, 0), r.point.pixel, { door: r.point.door ?? null, roads });
  }
  /** TO1: THE OTHER ARRIVAL. `fastTravelTo` is DFU's - gold, a
   *  teleport, a clock advanced by the estimate, a fade. This is the
   *  mod's: the player is put on the road and WALKS, and the clock
   *  advances because time really passes. The two share the door
   *  (`onTravel`) and fork on the popup's own word.
   *
   *  The refusal ladder the travel map runs before it opens
   *  (:4782-4823 - art, enemies nearby, an offer standing, a vampire in
   *  daylight, a racial block) is not repeated here: this is only ever
   *  reached FROM that map, through a popup it opened. The follow key
   *  has its own, which is the mod's (TravelOptionsMod.cs:1438-1445).
   *
   *  ONLINE IT RUNS TOO (TO-ONLINE, Nerd-Garden-Co: "travel options
   *  uses instant travel for the online mod, which shouldn't be the
   *  case"). Departure 9 stood it down on `sharedClockOn()` for a
   *  reason that does not survive the code: it said a journey would
   *  move the world's clock, which is not one player's to move - but
   *  under the shared clock `playerTicker` reads the relay and
   *  fabricates nothing from `dt` (systems/worldTick.js, WORLD5's own
   *  law), so the journey CANNOT move it. What the stand-down actually
   *  bought was the fallback, and the fallback is DFU's fast travel
   *  with `noWorldTime` - a teleport that arrives at once and costs
   *  nothing, which is cheaper than the ride it refused. So the ride
   *  runs, and the online world is left exactly as it was: no new rule,
   *  no clock touched, no cap invented. The one thing that differs
   *  online is the acceleration, and it differs by the world's own
   *  arithmetic rather than by anything decided here - `travelScale`
   *  reaches the traveller and the calendar offline, and
   *  online the calendar is the relay's and ignores it. (The frame's
   *  ticker line is where that scaling is applied; it is not quoted
   *  here, because a source-text pin greps for it and a comment that
   *  spells it out satisfies that pin without the code doing so - which
   *  is exactly how this note first went vacuous.) */
  function beginAcceleratedTravel(pick, opts, { coords = false, estimateMinutes = null } = {}) {
    if (!cx.travelOptions) return false;
    if (!cx.exploredTravelGate(pick?.pixel ?? null).ok) return true;   // FOG OF WAR: no set-out into the unseen - refused here, never DFU's fast travel in its stead
    // Ground travel is removed altogether: on the enhanced interface a picked place is the Overworld's own journey
    // (by the roads, round the peaks), and the view rises the moment the map is down (tvJourneyUp); a picked spot the
    // same. First-Person Travel's with its roads on is the same journey, the view left down.
    if (tvRoutesJourneys()) {
      const why = cx.travelViewAllowed();
      if (!why.ok) { if (why.why) tvSay(why.why); return false; }
      if (!cx.travelViewCanGo()) return false;
      if (!coords) {
        const summary = cx.tvPlaceSummary(pick.pixel.x, pick.pixel.y);
        return summary ? cx.travelViewRouteTo(summary, { roads: tvMapForcesRoads() }) : false;   // TO-ROADS x OW-PATH
      }
      const o = mapPixelToWorldCoords(pick.pixel.x, pick.pixel.y);
      const at = cx.tvSceneOf(o.x + 16384, o.z + 16384, 0);
      // AUDIT OW3 J7: THE WATER, refused as the view's own click refuses it (its words) - the pixel's byte (the planner's
      // own sea, which it never asks of the goal) or the spot under the sea's surface. A coordinate pick on the sea walked
      // the traveller out into it
      if (cx.tvWater(pick.pixel.x, pick.pixel.y) || at[1] <= tvSeaY() + cx.TV_SEA_EPS_M) { tvSay(TRAVEL_VIEW_TEXT.water); return false; }
      return cx.travelViewWalkTo(at, pick.pixel, { roads: tvMapForcesRoads() });
    }
    // AUDIT FB1007b C2: from a wall the pick is answered with the refusal - never DFU's fast travel in its stead (the
    // callers fall through to it on false)
    if (cx.climbingNow()) { tvSay(TRAVEL_VIEW_TEXT.climbing); return true; }
    // WAGONS2 (FINAL AUDIT): nor from a seat in another's wagon - the classic arm (First-Person Travel off the roads, the
    // classic skin) set out with the motor held, the world's time raised and the body pinned to the seat
    if (cx.wagonRiders?.seated()) { tvSay(TRAVEL_VIEW_TEXT.rider); return true; }
    if (coords) cx.travelOptions.beginTravelToCoords(pick.pixel, !!opts?.speedCautious);
    else {
      cx.travelOptions.beginTravel({
        pixel: pick.pixel, name: pick.name, mapId: pick.mapId,
        regionIndex: pick.regionIndex, locationIndex: pick.locationIndex,
      }, !!opts?.speedCautious, estimateMinutes);
    }
    return true;
  }

  /** The owner's travel law: a party member's journey to the leader is WALKED, as a pick on the map is - never the
   *  jump. To the leader's place when their pixel holds one I know (the map's own place journey: its door, when they
   *  are inside), else to the spot their pose stands on in that pixel's open air. The spot is read once, here: a walk is
   *  planned once, round the peaks and by the roads, and a leader who has moved on by its end is offered again by the
   *  session's own watch (systems/party/partyTravel.js). A spot on the water is sailed to as the Overworld's own click
   *  on the sea is - in a boat of mine, or refused in its words. The classic skin keeps Travel Options' own walk.
   *  True when a journey set out. */
  function beginLeaderWalk(pick, opts) {
    const walked = { ...opts, travelShip: false, playerControlled: true };
    const place = cx.tvPlaceSummary(pick.pixel.x, pick.pixel.y);
    const spot = place ? null : pick.besideAt?.() ?? null;
    if (!spot || !tvRoutesJourneys()) {
      const target = place ? { pixel: place.pixel, name: place.name, mapId: place.mapId, regionIndex: place.regionIndex, locationIndex: place.locationIndex } : pick;
      return beginAcceleratedTravel(target, walked, { coords: !place }) && !!cx.travelOptions?.isTravelActive;
    }
    if (!cx.exploredTravelGate(pick.pixel).ok) return false;
    const why = cx.travelViewAllowed();
    if (!why.ok) { if (why.why) tvSay(why.why); return false; }
    if (!cx.travelViewCanGo()) return false;
    const at = cx.tvSceneOf(spot.x, spot.z, 0);
    const water = cx.tvWater(pick.pixel.x, pick.pixel.y) || at[1] <= tvSeaY() + cx.TV_SEA_EPS_M;
    return cx.travelViewWalkTo(at, pick.pixel, { water, roads: tvMapForcesRoads() });
  }

  /** THE TRAVEL POPUP'S OWN DEP BAG - every read ui/travel/travelPopUp.js prices a trip with and
   *  its gold check asks, lifted out of buildTravelMapWindow's bag (which spreads it, so both maps read it as before)
   *  so the party's journeys price a trip through the SAME popup without opening a map (partyTripFare). One bag: a
   *  fare the map charges and a fare the party's prompt names cannot drift apart. */
  function travelFareDeps() {
    return {
      lockedToggles: () => cx.travelGroupHost?.lockedToggles() ?? null,   // S1: a rider's toggles are the owner's, read-only
      // the popup's GuildManager.FastTravel fold reads the
      // player's guild memberships off the entity.
      playerEntity: () => playerEntity,
      // GetGoldAmount is coins PLUS letters of credit; the popup's
      // second test and its label want the coins alone.
      gold: () => totalGoldAmount(playerEntity),
      goldPieces: () => goldAmount(playerEntity),
      // Items.Contains(Transportation, Horse / Small_cart)
      // (DaggerfallTravelPopUp.cs:216-217) - a town's Stable and Wagon
      // Yard sell both (MERCHANT-YARDS; DFU's General Store did), so the
      // calculator's transport modifier is real.
      hasHorse: () => hasTransport(TRANSPORT_HORSE),
      hasCart: () => hasTransport(TRANSPORT_SMALL_CART),
      // `DaggerfallBankManager.OwnsShip || GuildManager.FreeShipTravel()`
      // (DaggerfallTravelPopUp.cs:219), read at OnPush like the two
      // above. FreeShipTravel is base-false everywhere and overridden
      // only by the knightly orders (KnightlyOrder.cs:167-170: rank 6),
      // so the order slot of the membership book is the only one that
      // can answer yes; the record keys by GROUP and carries the
      // guild's name, so the order is recoverable from it (the tavern
      // window's free-rooms read does the same).
      hasShip: () => {
        if (ownsShip(playerEntity)) return true;
        const km = joinedGuildOfGroup(activeMemberships(playerEntity), GUILD_GROUPS.KnightlyOrder);
        const order = km?.guild?.startsWith('Order:') ? orderOf(km.guild.slice('Order:'.length)) : null;
        return !!order && freeShipTravel(order, km);
      },
      // TravelTimeCalculator.cs:163 - `GetGuild(KnightlyOrder)
      // .FreeTavernRooms()`, read inside CalculateTripCost, so the inn
      // nights of a fare are waived for the same knight the tavern
      // window already houses free. The order is recovered from the
      // membership exactly as hasShip above does; the region is
      // PlayerGPS.CurrentLocation.RegionIndex, which is 0 in open
      // wilderness because CurrentLocation is a default struct there.
      freeTavernRooms: () => {
        const km = joinedGuildOfGroup(activeMemberships(playerEntity), GUILD_GROUPS.KnightlyOrder);
        const order = km?.guild?.startsWith('Order:') ? orderOf(km.guild.slice('Order:'.length)) : null;
        if (!order) return false;
        const px = playerTravelPixel();
        return freeTavernRooms(order, km, {
          regionIndex: locationIndex.get(`${px.x},${px.y}`)?.regionIndex ?? 0,
          orderRegion: townTalk.factionDict?.get(order.factionId)?.region ?? null,
        });
      },
      diseaseCount: () => diseaseCount(playerEntity),
    needsDanger: () => needsDangerNow(),   // the needs at their worst, by the HUD's own reading
      poisonCount: () => poisonCount(playerEntity),
      noWorldTime: () => sharedClockOn(),   // online the trip takes no world time, and the popup says so
      // TO1: the mod itself, and the six reads its additions to the
      // map need. Every one is guarded on the other side - with
      // Travel Options off `travelOptions` answers null and the map is
      // DFU's own, whole.
      travelOptions: () => { refreshTravelOptionsSettings(); return cx.travelOptions; },   // the live keys as they stand at the map's open
      // D1: PlayerGPS.CurrentLocation's MapId (null in open
      // wilderness, the C#'s !Loaded) and TransportManager.IsOnShip - the
      // two reads IsNotAtPort / HasNoOceanTravel need and never had.
      // (Discord: "a player is at a port but unable
      // to set sail"): ON THE SHIP, the port it was boarded at. The deck is
      // "Your Ship" (2,2 or 5,5), in neither port list, so the passage was
      // refused from the deck ("since there's no port") while every trip
      // from it is reckoned from the boarding pixel - and By land walked
      // out onto the sea into the mod's ocean stop ("maybe you should
      // travel on a ship"). The mod reads PlayerGPS.CurrentLocation and
      // meets the same dead end; its own HasNoOceanTravel names IsOnShip,
      // the passage from the deck it meant (DEPARTURE, Travel-Options.md).
      currentLocationMapId: () => travelOriginMapId(),
      isOnShip: () => isOnShip(playerEntity, playerEntity.boardShipPosition ?? null, playerTravelPixel()),
    };
  }

  /** Whether this character's Mining stands under the Motherlode Sense, online with the professions open. */
  const lodeSense = () => !!motherlodeBook && profBook?.state.open === true && profBook.track('mining').specs?.[100] === 'motherlode-sense';

  const lodeMapMarksNow = () => {
    if (!lodeSense()) return [];
    return lodeMapMarks(motherlodeBook.sensedAll(cx._lodesSensed), Math.floor((Date.now() + cx._sharedOffsetMs) / 1000), cx.lodeWords);
  };
  /** (ui/oreMapTip.js): A BARE PIXEL'S ORE CARD on the held map - its veins, its dungeons', its kingdom's own and
   *  whether the witnesses have vouched for its ground. The ground's witnessed state is the book's (net/profBook.js
   *  pixel); one the book has not heard today is asked once, after the pointer has rested on it ORE_ASK_MS, through the
   *  gathering host (gatherHost.askPixels - a pixel it stands is stood again on the answer, as its own ask does), and
   *  the card asked again (`again`) when the word comes. A pixel asked is never asked again on this page: a refused or
   *  silent ask leaves the card saying the rule, not a loop. */
  const ORE_ASK_MS = 400;
  const _oreAsked = new Set();
  let _oreAskTimer = null;
  const oreMapAt = (px, py, again) => {
    const fact = profBook?.state?.open === true ? profBook.pixel(px, py) : null;
    const k = `${px},${py}`;
    if (!fact && profBook?.state?.open === true && cx.gatherHost && !_oreAsked.has(k)) {
      clearTimeout(_oreAskTimer);
      _oreAskTimer = setTimeout(() => {
        if (_oreAsked.has(k)) return;
        _oreAsked.add(k);
        cx.gatherHost?.askPixels([[px, py]]).then(() => again?.(), () => {});
      }, ORE_ASK_MS);
    }
    const surveyed = profBook?.state?.open === true && profBook.track('mining').specs?.[100] === SURVEYOR;   // MINE-PERKS
    return oreMapTip({ climate: maps.getClimateIndex(px, py), region: maps.getRegionIndexAt(px, py), fact, surveyed });
  };
  /** ONE construction for the map, because G5 gave it a second opener
   *  and the dependency list is long enough that two copies would
   *  drift (the ONE CONSTRUCTION SEAM rule). U61: the DOOR now forks
   *  the skin inside this one seam - the host says what it HAS
   *  (woods rides along for the overworld's relief) and never which
   *  map that adds up to. */
  /** AUDIT SD III (D7): the held map's tier labels, by place (`region:index`) - a dungeon's tier and size are its own
   *  for good, read once a page. */
  const _tierLabels = new Map();
  function buildTravelMapWindow(extra = {}) {
    // The map is read in the head: if you are in third person and use the map, it transitions you to first person and
    // then opens the map, for both Morrowind and non-Morrowind. Every door into the map (the key, the journal's goto,
    // the guild's teleport) reaches this builder, and only after its own refusals (enemies near, the sun, a pending
    // offer), so the camera moves for a map that opens and never for a press that was refused. The seam picks the
    // body (player/mwView.js).
    mwViewFirstPerson();
    return createTravelMapWindow({
      maps, mapDict, woods: cx.woods,
      roads: () => terrainGen.roads(),   // ROADS 7: the map draws the network
      // GetPlayerTravelPosition, not PlayerGPS's raw pixel: DFU's travel map reads it for the crosshair (:864), the
      // player's region (:1611) and the journey itself, and aboard a ship all three answer the boarding point.
      getPlayerPixel: playerTravelOrigin,
      getClimateIndex: (x, yy) => maps.getClimateIndex(x, yy),
      // the popup's own reads - the fare, the gold, the transports, the Travel Options mod - one bag with
      // the party's journeys, which price a trip through the same popup without a map (travelFareDeps, above).
      ...travelFareDeps(),
      // SOC6 (Nerd-Garden-Co: "Party members should be able to be seen on the
      // world map, regardless of their location"): MY PARTY, AS MARKS.
      // A function and not a list, because the map may stand open for a
      // minute while members travel, step into a dungeon, drop offline,
      // join or leave - both skins read it on their own refresh. The
      // host says WHERE and WHO; neither map is told what a party is.
      party: () => cx.partyMarkers(),
      waypointCtx: () => cx.waypointCtx(),   // WAYPOINTS: who I am on a shared waypoint, and which kinds I can share
      travellers: () => travellerBook.live(Date.now()).filter((t) => !cx.social?.inMyParty(cx.social.accountOfPeer(t.id))).map((t) => ({ id: t.id, name: t.name, ...t.p, ship: isShipMark(t.p), kin: travellerKin({ friend: !!cx.social?.isFriendPeer(t.id), gt: t.gt }, cx.myGuildTag()), lv: t.lv ?? null })),   // OW-KIN / OW-WHO: who they are to me, and their Renown   // OWS1: one at sea drawn as a ship   // TV3: the region's travellers, as the view draws them - AUDIT DEEP T3-9: bar my party, whom the map already rings as theirs
      travellerHidden: (t) => cx.wildHidesPlayer({ kin: t.kin, pixel: t }),   // WILD1: in or near the open zone only my party and my guild are seen (the map asks of each row)
      wildMask: () => cx.wildMapMask(),   // WILD1: the open zone's fog and red line (ui/wild/wildMapInk.js)
      explored: () => ({ mask: seenMask(), gen: exploredGeneration(), seen: isSeen }),   // FOG OF WAR: the seen pixels, for the fog (ui/map/fogOfWar.js)
      exploredGate: (px) => (TEST_GODMODE && staffPowers().god ? { ok: true } : exploredJourney(px)),   // FOG OF WAR: the gate's answer without its HUD line, for the panel's own refusal
      exploredRegion: (r) => cx.regionProgress(r),   // FOG OF WAR: a region's explored share, on its line
      wildDungeons: () => cx.wildActiveNow(),
      wildGiants: () => cx.wildGiantMarks(),
      zoneFirst: () => wildHere() && !!cx.wildMapMask() && cx.modes?.mode !== 'dungeon',   // V in the zone opens the zone map   // the zone's eight giants where they walk
      wildLocks: () => { const now = Date.now(), out = new Set(); for (const [h, u] of cx._wdunLocks) if (u > now && !(cx._wildMine?.dungeon === h && cx._wildMine.until > now)) out.add(h); return out.size ? out : null; },   // MARK
      wildHallSummaries: () => cx.wildHallSummaries(),   // PVPDUNGEONS: the halls as place rows - marked like every place, for everyone in the zone
      wildCrows: () => (cx._wdunCrows.size ? new Set(cx._wdunCrows.keys()) : null),   // PVPDUNGEONS: crows over every hall a body lies in - the hub's word, everyone's deaths   // PVPDUNGEONS: crows over the hall a death lies in (mine; the room's other deaths need the relay)   // PVPDUNGEONS: the day's open halls, marked on the world map and the zone map
      wildRemains: () => cx.wildRemainsMarks(),   // WILD1: where my remains lie, and for how long
      // THE OBLIVION GATE'S RING - a function for the party's reason (the countdown moves while the map stands
      // open); null offline and while no gate is marked, and both maps draw nothing
      gate: () => cx.gateOmen?.mapMark() ?? null,
      // The towns under attack: every raid running now on the raids' own clock, at its town, with the card a hover
      // asks for (ui/eventMapMarks.js). A function for the gate's reason; none while the mod is off. The enhanced map
      // alone draws them.
      raids: () => (raidingPartiesOn() ? raidMapMarks(raidState().raids, worldMinutes(), { regionName: (r) => REGION_NAMES[r] ?? '', localTime: sharedClockOn() ? eventLocalTime : null, relay: raidRelayState }) : []),   // TIME1: online the withdrawal in local time
      serpent: () => cx.serpentOmen?.mapMark() ?? null,   // SERPENT1: the sea serpent's ring, in the sea's colours - the held map alone draws it
      rbosses: () => cx.regionBosses?.mapMarks() ?? [],   // REGION BOSSES B3: a ring per standing region boss, with its card; the region line is regionBosses.regionLine(g)
      sd: () => cx.sdHost?.mapMark() ?? null,   // SD2c: a found Super dungeon's ring, in its omen's brass - the held map alone draws it
      // GUIDE5: WHERE THE QUESTS POINT - every active quest's place the player's map holds, the followed one filled
      // (ui/quest/questMarks.js); a function for the gate's reason (a step logged while the map stands open). The enhanced
      // map alone draws them: a player who chose DFU's own maps chose DFU's look.
      quests: () => (marksOn() ? questMapMarks(questTracker.views, questTracker.shown()?.id ?? null, cx.questPixel) : []),
      // BOUNTY1 (Nerd-Garden-Co: "board quests can be a green circle", then black - green is the party's): each held bounty's pixel, on both maps
      bounties: () => [...(cx.bountyHost?.mapMarks() ?? []), ...(cx.legacyHost?.mapMarks() ?? [])],   // and where the house's fallen lie, ringed as a hunt is
      // RVN7c: each revenant lair heard of - a blood-red circle, on both maps
      revenants: () => revenantMapMarks(),
      // MINE-PERKS (Professions-Arc 43): a Motherlode Sense's day's Motherlodes - each on its pixel from the day's start,
      // its ore and its hour (ui/lodeMapMark.js); none without the Sense, nor with the professions shut
      lodes: () => lodeMapMarksNow(),
      pois: () => poiMapMarks(cx.poiHost?.marks() ?? []),   // the approved POIs that ask to be marked
      // the trader's waypoint - its town's pixel, the house's owner and the town, on both maps (ui/vendor/vendorMapMark.js)
      vendor: () => { const wp = vendorWaypoint(); const t = wp ? _townOfMapId.get(wp.map) : null; return t ? { px: t.px, py: t.py, label: `Trader: ${wp.owner || 'a'}'s house`, town: t.name } : null; },
      // each region's hub, marked and named - online alone (systems/region/regionHubs.js); offline the map is DFU's
      hubAt: params.has('online') ? (summary) => hubAtMapId(regionHubs, summary?.mapID ?? summary?.mapId) : null,
      // a dungeon's tier and size on the label and in the I box - online alone, where the tiers differ
      // AUDIT SD III (D7): kept by place - the maps hand a fresh location each ask, so the label's own memory never held
      // one, and every pointer move over a dungeon read its record again (a large one's layout drawn again with it)
      tierAt: params.has('online') ? (summary) => {
        if (!summary) return null;
        const key = `${summary.regionIndex}:${summary.locationIndex ?? summary.mapIndex}`;
        if (!_tierLabels.has(key)) _tierLabels.set(key, dungeonTierLabel(maps.getLocation(summary.regionIndex, summary.locationIndex ?? summary.mapIndex)));
        return _tierLabels.get(key);
      } : null,
      // each seat's ring (and a crown's crown, a March's and a Free Land's second ring) - while the seats are open
      seatAt: seatBook ? (summary) => seatHere(summary?.mapID ?? summary?.mapId) : null,
      carriageAt: (summary) => cx.carriageTown(summary?.mapID ?? summary?.mapId),   // a carriage town's wheel
      oreAt: profBook ? oreMapAt : null,   // bare ground's ore card - online, where the professions are
      // TO1: the mod itself rides travelFareDeps (above); the reads its additions to this window need follow.
      // I4: ...and the door ACTS on the refusal it can still get
      // (the popup was minted before the online state could change).
      onTravelToCoords: (pick, opts) => { if (TEST_GODMODE && staffPowers().god && pick?.pixel) { teleportTo(pick); return; } if (!beginAcceleratedTravel(pick, opts, { coords: true }) && !tvRoutesJourneys()) townTalk.say('You cannot travel there now.'); },   // AUDIT OW3 J2: the Overworld said its own refusal (TO-ROADS: a first-person route's too)
      onResumeTravel: () => { travelViewResume(); },   // AUDIT OW4 J4: the Overworld's journey planned again from where the traveller stands
      onForgetTravel: () => { cx.travelOptions?.clearTravelDestination(); },   // the held map's Forget it - the journey ended, asked no more
      // H1: the map's H boxes the help in the WINDOW'S OWN box
      // (the I key's slot), because a townTalk overlay over the map would
      // stand in the map's own slot; the rows are the mod's own lines.
      helpRows: () => (cx.travelOptions ? cx.travelOptions.helpText().split('\n') : null),
      // I4: a bare-pixel journey has no DFU fast travel to fall
      // back on, so the coordinates popup opens only where the host will
      // honour it. which is now everywhere the mod is on -
      // the journey no longer stands down on the shared clock, so the
      // door no longer has to. It still asks `beginAcceleratedTravel`'s
      // own question, because that is the function that would refuse.
      coordsAllowed: () => !!cx.travelOptions,
      // TravelOptionsMapWindow.cs:472 - `GuildManager.GetGuild(MagesGuild).Rank`.
      // CHAP4b: and a seat's rank at its own chapter's hall - the paid teleport is the hall's service, pushed from there
      magesGuildRank: () => Math.max(joinedGuildOfGroup(activeMemberships(playerEntity), GUILD_GROUPS.MagesGuild)?.rank ?? 0, cx.seatRankHere(GUILD_FACTION_IDS.MagesGuild) ?? 0),
      payTeleport: (cost) => { deductGold(playerEntity, cost); },
      // :384-388 - the place's OWN discovered buildings, the port's
      // discovery store keyed the same way (systems/discovery.js).
      // I6: the discovery store is keyed `${regionIndex}:${name}`
      // by every writer (this host's own discoveryLocationId, exterior.js,
      // townTalk's reveal) - it was read here by NUMERIC map id, so the I
      // key answered "no knowledge" for every place in the game, a city
      // whose every shop the player had entered included.
      discoveredBuildings: (summary) => {
        if (!summary) return [];
        const loc = maps.getLocation(summary.regionIndex, summary.locationIndex ?? summary.mapIndex);
        return loc?.name ? discoveredBuildings(`${summary.regionIndex}:${loc.name}`) : [];
      },
      // :432-433 - DFU reads `exteriorAutomapBuildingType<Type>` out of
      // its own text table; the port has the enum and no such table, so
      // the enum's own name is spaced out ("GeneralStore" -> "General
      // Store"). Recorded.
      buildingTypeName: (t) => (Object.keys(TALK_BUILDING_TYPES).find((k) => TALK_BUILDING_TYPES[k] === t) ?? String(t)).replace(/([a-z])([A-Z])/g, '$1 $2'),
      // the mod's reads - its DisableNormalTravel over the player's own map, and PlayerGPS for its laws
      immersiveSettings: immersiveSettingsIfOn,
      itHere,
      // The Morrowind held pose. When the Morrowind arm is the thing drawn on screen, the held map hands its sheet to
      // the rig (combat/fpArm.js holdPaper) and lays its ink over the sheet's projected corners; on the classic body
      // the sprite lane stands. Asked per open, never snapshot: the arm can be built, unloaded or hidden between two
      // presses of the key. The holder is combat/weapon/weaponRig.js's, the one every door on every host hands over;
      // it was written here alone, and the M-key sheets had none.
      holder: sheetHolderOf(() => weaponRig),
      ...extra,
      // the sheet's Overworld door - shown where the view can rise (the open air, the enhanced lane), and taken
      // once the sheet is down (the commit's own moment, AUDIT MAP-FIELD's one home)
      onTravelView: () => { cx.travelView?.enter(); },
      travelViewAllowed: () => !extra.immersive && !!cx.travelView && cx.travelViewAllowed().ok,   // a driver's map has no Overworld door
    });
  }
  /** AUDIT 63 F9: RevealGuildHallOnMap on this host (ThievesGuild.cs
   *  :241-247 / DarkBrotherhood.cs:250-256). DFU runs it from Join and
   *  from the two location events its RegisterEvents subscribes
   *  (:197-206), so it fires here on the join and on every entry into a
   *  location rect - the streaming host's own edge, the same pair
   *  F062/F089 already play. The building pool is the FULL set
   *  (BuildingDirectory.GetBuildingsOfFaction, :147-154), which is the
   *  summaries walk the town map builds from, not the talk directory's
   *  doors. */
  const revealMemberGuildHalls = ({ witness = false } = {}) => {
    if (witness) chapterSheet?.refresh();   // CHAP3c: the chapter sheet asked at a town's entry, for its halls' prices
    const px = playerTravelPixel();
    const key = `${px.x},${px.y}`;
    const dfLoc = locationIndex.get(key);
    const b = built.get(key);
    if (!dfLoc || !b?.locBlocks) return;
    // The location this edge fired for, resolved NOW - the wait below
    // is a microtask and the player must not be re-read after it.
    const locationId = `${dfLoc.regionIndex}:${dfLoc.name}`;
    const buildings = buildingSummaries(dfLoc.exterior?.buildings ?? [], b.locBlocks,
      { locationName: dfLoc.name, regionName: maps.getRegionName(dfLoc.regionIndex), locationIndex: dfLoc.locationIndex ?? 0 });
    // AUDIT 63 F9 (review round): THE NAME IS A FILE READ, so the
    // reveal WAITS on it - the same gate the fixed-city host already
    // carries (exterior.js). GetGuildName -> GetAffiliation
    // (Guild.cs:165-176) reads PlayerEntity.FactionData, which DFU has
    // parsed long before any guild object exists, and its
    // "unknown-guild" fallback (:175) answers a MISSING RECORD, never
    // an unread faction file. This host only fire-and-forgets
    // townTalk.ensureLoaded() at boot, so an enter-rect edge could run
    // first and stamp `displayName: 'unknown-guild', isOverrideName:
    // true` into the discovery record snapshotDiscovery saves - a
    // placeholder plate on the town map that outlives the load.
    Promise.resolve(townTalk.ensureFactions?.()).then(() => {
      revealTuoHallsOnMap(locationId, buildings);   // the halls named for everyone (online only)
      revealGuildHallsOnMap(revealingMemberships(playerEntity), locationId, buildings,   // AUDIT CHAP2 D4: either book's
        { factionName: (id) => { const n = townTalk.factionDict?.get(id)?.name; return n == null ? '' : getLocalizedFactionName(id, n); } });   // L10N3e: GetGuildName's GetFactionData, a translation's name for the id (ThievesGuild.cs:246, DarkBrotherhood.cs:255, PersistentFactionData.cs:176)
      // (Chapters-Arc 4): and online, at the entry edge, the town's guild halls read off these same buildings are
      // reported - once a UTC day a town, the Chapters' witnesses (net/npcHallBook.js). A town with none reports nothing.
      // AUDIT CHAP2 U1: only off the layout every client stands in - the homes' own gate (WD3): a town whose pinned layout
      // is not heard yet, or whose pack did not load, is another town's buildings, and an account's first answer stands.
      // U2: the region the town's own board reads (openNoticeBoard - the politic map at its pixel), so its chapter's writs
      // post where its board asks for them
      if (witness && hallBook && (!homeLayoutsOnline || (cx._homeLayoutsApplied && !worldDataPacksMissing().length))) {
        const factions = hallFactionsOf(buildings, townTalk.factionDict ?? null);
        const region = (() => { try { return maps.getRegionIndexAt(px.x, px.y); } catch { return null; } })();
        if (factions.length && Number.isInteger(region)) hallBook.witness({ key: dfLoc.mapTableData.mapId >>> 0, region, factions });
      }
    }).catch(() => {});
  };

  return { travellerOnRoad, travelFollowPressed, tvSay, dungeonTierSay, tvOwnsJourneys, tvRoutesJourneys, beginAcceleratedTravel, beginLeaderWalk, travelFareDeps, lodeSense, buildTravelMapWindow, revealMemberGuildHalls };
}
