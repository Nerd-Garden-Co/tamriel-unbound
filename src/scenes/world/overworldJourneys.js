// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the Overworld's journeys - a place by the roads, a spot walked or sailed to round the peaks, the crossing by boat and the ship's passage offered (the world.js split, WORLD-SPLIT section 3).
// makeOverworldJourneys(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
import { WATER_BYTE } from '../../world/roadsProducer.js';
import { sharedClockOn } from '../../systems/worldTick.js';
import { setTimeScale as setWorldTimeScale, timeScale as worldTimeScale } from '../../systems/timeScale.js';
import { giveOffer } from '../../ui/pendingOffer.js';
import { areEnemiesNearby } from '../../systems/encounters.js';
import { travelDays } from '../../systems/travel/travel.js';
import { shipPassageRows, TRAVEL_VIEW_TEXT, travelTripLine } from '../travelView.js';
import { TRAVEL_PATH_TEXT, travelPathUsesRoads } from '../../systems/travel/travelPathMode.js';
import { crossesWater, dryLine, planRoute, roadShare, routeLegs, SEA_KINDS, joinPoint, routeDrawPoints, routeGround } from '../../systems/travel/travelRoute.js';
import { createSeaHelm } from '../../systems/seaHelm.js';
import { dungeonApproach, lastLegStart, pixelBox } from '../../systems/travel/travelDungeons.js';
import { mapPixelToWorldCoords } from '../../world/streamingWorld.js';
import { BOAT_ACTIONS as CSA_BOAT_ACTIONS, hullFromMessage as csaHullFromMessage } from '../../systems/comeSailAway/comeSailAway.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { fareText } from '../../systems/party/partyTravelLaw.js';
import { YesNoBoxWindow } from '../../ui/yesNoBox.js';
import { travelMapPopUpState } from '../../systems/travel/travelMapState.js';
import { wildInside } from '../../systems/wild/wildZone.js';
import { BOAT_PARTS_TEMPLATE as CSA_PARTS_TEMPLATE } from '../../systems/comeSailAway/comeSailAwayItems.js';
import { csaCall } from './sailing.js';
import { tvCautious, tvLegMid, tvMooredDry, tvSeaAsk, tvSeaRig } from './travelAsks.js';

export function makeOverworldJourneys(cx) {
  const { csa, csaHelmPress, csaHoldsTimeScale, csaJourneyHelm, csaOn, csaPixelAt, csaRuntime, csaTerrainOf, deepWaters, duelEnemyNear, exteriorFoePool, gamePaused, maps, partyTravelJourney, partyTravelRefusal, partyTripFare, partyWalkBegin, player, playerTravelPixel, state, terrainGen, townTalk, travelControlUI, travelViewAllowed, tvOwnsJourneys, tvPlaceRect, tvQuiet, tvSay, tvSea, tvSeaY, tvWater, wildMapMask, wod } = cx;

  /** `roads` (TO-ROADS x OW-PATH): by the roads whatever the Path switch says - the map's first-person pick (tvMapForcesRoads). */
  function travelViewRouteTo(summary, { roads = false } = {}) {
    const from = playerTravelPixel();
    // The Basic Roads mod's bytes or none: the port's own generated network (Basic Roads off) is not the mod's, as
    // the follow key and the static's paths already hold (`source`); with none, the journey goes across country.
    let means = tvSeaMeans();   // OWS2: a boat to cross the water in (at its helm, moored in reach, packed in the pack), or none
    const raw = terrainGen.roads();
    const roadNet = raw?.source === 'basic-roads' ? raw : null;
    // FREE walks across country (never onto a road it does not need) - and a free trip with no way falls back
    // to the roads, said, rather than refused
    let net = (roads || travelPathUsesRoads()) ? roadNet : null;
    let plan = planRoute(from, summary.pixel, { roads: net?.roads ?? null, tracks: net?.tracks ?? null, ...tvRouteGround(), sea: tvSeaAsk(means, 'land') });   // OW-MOUNTAINS: never across the peaks; OWS2: across the water in a boat
    if (!plan && !net && roadNet) { net = roadNet; plan = planRoute(from, summary.pixel, { roads: net.roads ?? null, tracks: net.tracks ?? null, ...tvRouteGround(), sea: tvSeaAsk(means, 'land') }); if (plan) townTalk.say(TRAVEL_PATH_TEXT.fellBack); }   // OW-PATH
    const dry = tvMooredDry(means, plan, () => planRoute(from, summary.pixel, { roads: net?.roads ?? null, tracks: net?.tracks ?? null, ...tvRouteGround() }));   // AUDIT OW5 S3
    if (dry) { plan = dry; means = null; }
    if (!plan) { tvSeaNoWay(from, summary.pixel, means, net, 'land', summary); return false; }
    const legs = tvJoinedLegs(from, plan, roads);
    const ok = cx.travelOptions.beginTravelAlongRoute({ legs, summary, name: summary.name }, tvCautious(), { quiet: tvQuiet });
    if (!ok) return false;
    partyWalkBegin({ pixel: summary.pixel });   // TV8: the party walks with me, if I lead one gathered
    cx.travelGovernor.reset();   // AUDIT DEEP T2-8: a new journey - the ceiling the last one learned is forgotten
    tvSeaBegin(means, plan.kinds);   // OWS2: the crossing armed when the route puts to sea
    const rect = tvPlaceRect(summary);
    cx.tvTrip.plan = { route: cx.travelOptions.route, summary, kinds: plan.kinds };
    // AUDIT TV A1: ONE POINT A LEG - the start, each leg's middle but the last (the place's own leg ends at the place), the
    // place - so `route.i`, a LEG index, cuts it where the traveller really is (a folded run is one straight leg anyway);
    // OW-ROADSIDE: a join is its own point (systems/travel/travelRoute.js routeDrawPoints, AUDIT OW3 J4: the spot's journey's too)
    cx.tvTrip.natives = routeDrawPoints(state.worldCoords(player.pos), legs, { x: rect.cx, z: rect.cz }, tvLegMid);
    cx.tvTrip.end = { x: rect.cx, z: rect.cz, label: summary.name, kind: 'dest' };
    cx.tvTrip.line = travelTripLine({ name: summary.name, share: roadShare(plan.kinds), sea: crossesWater(plan.kinds) });
    return true;
  }

  // OW-MOUNTAINS (Nerd-Garden-Co: "You shouldnt be able to navigate mountains"): an open step into the Mountain climate,
  // or up or down a steep rise, is refused (systems/travel/travelRoute.js openStepBlocked); the roads go over the passes.
  // AUDIT OW4 J3: the planner's ground READ ONCE (travelRoute.js routeGround: the climate and the small heightmap in two
  // byte tables, the sea and the peaks' law off them, and the land's pieces that answer "no way by land" at once) - the
  // two map files are the world's own, fixed for the session. J1: its `peakAt` is the start's own range's flood fill
  let _tvRouteGround = null;
  // (Nerd-Garden-Co: "Pathing doesnt go around mountains"): and the World of Daggerfall massifs - the pixels
  // the mod's list stands a Mountains layout on (WodWorld mountainPixels), less those a road or a track crosses (the
  // mod never stands a site on a path's pixel, LocationLoader.cs:146-151) - handed to the ground whenever the list or
  // the roads have changed since
  let _tvRocksFrom = null, _tvRocksRoads = null, _tvRocks = null;
  let _tvRocksMask = null;
  function tvWodRocks() {
    const src = wod ? wod.mountainPixels() : null;
    const net = terrainGen.roads();
    const wm = wildMapMask();
    if (src === _tvRocksFrom && net === _tvRocksRoads && wm === _tvRocksMask && _tvRocks) return _tvRocks;
    const n = src?.length || (wm?.region?.length ?? 0);
    if (!n) return null;
    const out = new Uint8Array(n);
    const onRoad = (i) => ((net?.roads?.[i] ?? 0) | (net?.tracks?.[i] ?? 0));
    if (src) for (let i = 0; i < n; i++) if (src[i] && !onRoad(i)) out[i] = 1;
    // The Wrothgarian mountains, on foot: inside the open zone nothing blocks (tvWildFree), and since mountains are
    // walkable (systems/travel/travelRoute.js) nothing blocks outside it either: the massifs' table is still handed
    // to the planner, whose step law no longer refuses it.
    _tvRocksFrom = src; _tvRocksRoads = net; _tvRocksMask = wm; _tvRocks = out;
    return out;
  }
  /** Inside the open zone nothing blocks a walker: its pixels read as plain flat ground (no Mountain climate, no steep rise). */
  const tvWildFree = (x, y) => { const m = wildMapMask(); return !!m && wildInside(m, x, y); };
  let _tvGroundWild = false;
  const tvRouteGround = () => {
    const wildOn = !!wildMapMask();
    if (wildOn !== _tvGroundWild) { _tvGroundWild = wildOn; _tvRouteGround = null; }   // the ground's tables are read once: re-read when the zone comes or goes (online or off)
    (_tvRouteGround ??= routeGround(
      (x, y) => (tvWildFree(x, y) && cx.woods.getHeightMapValue(x, y) > WATER_BYTE ? 0 : maps.getClimateIndex(x, y)),
      (x, y) => { const h = cx.woods.getHeightMapValue(x, y); return tvWildFree(x, y) && h > WATER_BYTE ? WATER_BYTE + 8 : h; },   // inside the zone: flat dry ground, water still water
      WATER_BYTE, 1000, 500, (x, y) => !tvWater(x, y))).setRocks(tvWodRocks());   // the land past the Bay walked, as the view shows it
    return _tvRouteGround;
  };

  function tvJoinedLegs(from, plan, roads = false) {
    plan = cx.tvFreePull(plan, roads);
    const legs = routeLegs(plan.pixels, plan.kinds, { ringAt: cx.tvRingAt });   // round a town the route passes through
    if (!legs.length || (plan.kinds[0] !== 'road' && plan.kinds[0] !== 'track')) return legs;   // THE MERGE: a launch (OWS2) is no road to join
    const c = (p) => { const o = mapPixelToWorldCoords(p.x, p.y); return { x: o.x + 16384, z: o.z + 16384 }; };
    const me = state.worldCoords(player.pos);
    return [{ x: from.x, y: from.y, kind: 'open', at: joinPoint({ x: me.x, z: me.z }, c(from), legs[0].at ?? c(legs[0])) }, ...legs];   // a first leg on a town's ring is joined toward its own point
  }
  /**
   * A walk to a spot. `door` (a spawned dungeon's exterior rect, native: travelViewSpawnWalk) makes it a walk to a
   * place's door: its pixel is a place's (never refused for the peaks, its step in exempt, since a spawn stands on a
   * Mountain pixel as a MAPS dungeon does, and its plate walked nowhere), and the spot is its edge faced to where the
   * route's last leg starts (dungeonApproach, lastLegStart), known only once the route is.
   */
  /** OWS2: `water` - the click landed on the sea: a spot on it, sailed to. `roads`: as travelViewRouteTo's (TO-ROADS x OW-PATH). */
  function travelViewWalkTo(point, pix, { door = null, water = false, roads = false } = {}) {
    let n = state.worldCoords(point);
    if (!door && !water && tvRouteGround().peakAt(pix.x, pix.y)) { tvSay(TRAVEL_VIEW_TEXT.mountains); return false; }   // OW-MOUNTAINS; OW-WOD-PATH: a World of Daggerfall massif's pixel too
    // OW-MOUNTAINS: to the spot's pixel round the peaks (the roads where they help), then to the spot itself
    const from = playerTravelPixel();
    const roadsRaw = terrainGen.roads(), roadNet = roadsRaw?.source === 'basic-roads' ? roadsRaw : null;   // AUDIT DEEP T2-7's law: Hazelnut's bytes or none
    let wnet = (roads || travelPathUsesRoads()) ? roadNet : null;   // FREE never asks the roads
    // OWS2: a spot across the water, one on it, or any from a helm is a route that may put to sea (the planner's sea
    // layers); THE MERGE: every other spot is still routed on land, round the peaks (OW-MOUNTAINS) - never the straight walk
    const means = tvSeaMeans();
    let seaAsk = means && (water || means.start === 'sea' || !dryLine(from, pix, tvWater)) ? tvSeaAsk(means, water ? 'sea' : 'land') : null;
    if (water && !seaAsk) { tvSeaNoWay(from, pix, null, null, 'sea'); return false; }
    // AUDIT OW3 J5: the step onto a SPOT is asked too (`goalExempt: false`) - a spot on a plateau was reached straight up
    // its cliff (a rise of 60 against the law's 16: the lag and the fall Nerd-Garden-Co hit); a place's own pixel stays exempt
    let plan = planRoute(from, pix, { roads: wnet?.roads ?? null, tracks: wnet?.tracks ?? null, ...tvRouteGround(), goalExempt: !!door, sea: seaAsk });
    if (!plan && !wnet && roadNet) { wnet = roadNet; plan = planRoute(from, pix, { roads: wnet.roads ?? null, tracks: wnet.tracks ?? null, ...tvRouteGround(), goalExempt: !!door, sea: seaAsk }); if (plan) townTalk.say(TRAVEL_PATH_TEXT.fellBack); }   // OW-PATH
    if (!plan) { tvSeaNoWay(from, pix, seaAsk ? means : null, wnet, water ? 'sea' : 'land'); return false; }
    const dry = water ? null : tvMooredDry(seaAsk ? means : null, plan, () => planRoute(from, pix, { roads: wnet?.roads ?? null, tracks: wnet?.tracks ?? null, ...tvRouteGround(), goalExempt: !!door }));   // AUDIT OW5 S3
    if (dry) { plan = dry; seaAsk = null; }
    let legs = tvJoinedLegs(from, plan, roads);
    // A spot on the sea in the traveller's own pixel, from afloat: the planner's one pixel is no step, so the route
    // had no leg at all, the crossing read its kind as land, landed the boat mid-sea and packed it from under the
    // traveller. One sea leg to the spot (its arrival the sea spot's square).
    if (!legs.length && seaAsk?.goal === 'sea') { legs = [{ x: pix.x, y: pix.y, kind: 'sea' }]; plan = { ...plan, kinds: ['sea'] }; }
    if (door) n = dungeonApproach(door, lastLegStart(legs, state.worldCoords(player.pos), tvLegMid), undefined, pixelBox(pix.x, pix.y));   // AUDIT OW4 D6; AUDIT OW5 J4: inside the walk's own pixel
    const ok = cx.travelOptions.beginTravelAlongRoute({ legs, point: { pixel: pix, x: n.x, z: n.z, door }, name: TRAVEL_VIEW_TEXT.spot }, tvCautious(), { quiet: tvQuiet });   // AUDIT OW5b D3: its door with it
    if (!ok) return false;
    partyWalkBegin({ pixel: pix, point: { x: n.x, z: n.z } });   // TV8
    cx.travelGovernor.reset();   // AUDIT DEEP T2-8: a new journey - the ceiling the last one learned is forgotten
    tvSeaBegin(seaAsk ? means : null, plan.kinds);   // OWS2: the crossing armed (a land route's stands it down)
    cx.tvTrip.plan = { route: cx.travelOptions.route, summary: null, kinds: plan.kinds };
    // AUDIT OW3 J4: the line the walk WALKS - one point a leg, as the place's (it was [traveller, spot], straight, and the
    // routed walk left it at its first bend)
    cx.tvTrip.natives = routeDrawPoints(state.worldCoords(player.pos), legs, { x: n.x, z: n.z }, tvLegMid);
    cx.tvTrip.end = { x: n.x, z: n.z, label: '', kind: 'target' };
    cx.tvTrip.line = travelTripLine({ spot: true, sea: !!plan && crossesWater(plan.kinds) });
    return true;
  }
  /** OW-ONLY: a Travel Options journey on the enhanced interface is the Overworld's - raised, silently, the frame nothing
   *  forbids it (no window, no foe, the view's own gate), whoever began it (the map, its resume, the follow key). */
  function tvJourneyUp() {
    // AUDIT OW3 J1: a journey that WALKS - the panel up and the autopilot driving; a panel left up over a stopped journey
    // (an interrupt that closes nothing) is no journey to raise the view over. a first-person journey is none
    if (!tvOwnsJourneys() || cx.travelView.state !== 'off' || !cx.travelOptions.isTravelActive || !cx.travelOptions.state?.autopilot) return;
    if (gamePaused() || (cx.modes?.modalWindowUp?.() ?? false) || duelEnemyNear() || areEnemiesNearby(exteriorFoePool()) || !travelViewAllowed().ok) return;
    cx.travelView.enter();
  }
  // The crossing. A journey whose route puts to sea (systems/travel/travelRoute.js, its sea layers) walks to the
  // shore and launches the boat (a packable one's parts put on the water by Come Sail Away's placing arm, aimed by
  // the journey: LaunchFromParts; or the boat at whose helm the traveller stands, or mine moored within reach,
  // boarded at the start), sails its sea legs through the mod's own keys (systems/seaHelm.js: the rudder, the sails
  // and the oars, pressed through the helm's one input seam as the mod's panel presses them), and at the landfall
  // leaves the helm by the mod's own key, steps ashore and packs a packable boat (a ship too, her deed in the pack,
  // else she is left moored where she landed); then the land legs are walked on. Everything else is the mod's: the
  // wind's pull, the oars' fatigue, the beach that stops a boat dead, the cargo's weight.
  const TV_SEA_MOORED_M = 60;    // my boat moored this near is boarded at a journey's start

  const TV_SEA_PROBE_S = 0.25;   // how often (real seconds) a launch leg looks for its water

  /** A scene point's water by the law Come Sail Away reads its boats' nodes with (the built ground's tile map, or Iliac
   *  Puddle No More's height under its line); ground not built is not water. */
  function tvSeaWaterAt(x, z) {
    const t = csaTerrainOf(csaPixelAt(x, z));
    if (!t || (!deepWaters && !t.tileMap)) return false;
    let w = false;
    csaCall(() => { w = csaRuntime.nodeReadingAt([x, tvSeaY(), z], t) === 0; });
    return w;
  }
  /** A boat that makes a crossing: sails, or a crew's oars (a lone rower tires long before a sea is crossed) - and a
   *  hold: under the mod's own handling the Carrack makes no way at all (the mod divides its cargo by a Cargo modifier
   *  it lacks - kept, CSA-D). AUDIT NAV2 F16: the responsive helm (HELM-WAY) gives her CARGO_HOLD_MISSING and sails her,
   *  so she crosses wherever the runtime's own word on the handling is responsive (this helm's, else the row's). */
  const tvSeaCrosses = (rig) => !!rig && (rig.sails > 0 || rig.crewed) && (rig.cargo > 0 || !!csaRuntime?.helmResponsive());
  /** The parts in the pack of a packable boat that crosses (the Large Boat's, and SHIP-PACK's ships' - the Rowboat's have
   *  no sail). */
  const tvSeaParts = () => (playerEntity.items ?? []).find((it) => it?.templateIndex === CSA_PARTS_TEMPLATE && tvSeaCrosses(csa.hullRig?.(csaHullFromMessage(it.message ?? 0)))) ?? null;
  /** THE BOAT a journey may cross the water in: at its helm now, mine moored within reach (boarded at the start), or a
   *  packable one's parts in the pack; `start` where the route begins (afloat or ashore), `again` whether a landfall
   *  packs it to launch again. Null: no boat, and the sea is refused as it always was. */
  function tvSeaMeans() {
    if (!csaRuntime || !csaOn()) return null;
    if (csaRuntime.isSailing()) {
      const b = csaRuntime.state.CurrentBoat;
      return tvSeaCrosses(tvSeaRig(b)) ? { start: 'sea', again: !!b.packable, boat: b, how: 'helm' } : null;
    }
    const feet = player.pos;
    for (const b of csaRuntime.AllBoats) {
      if (!b.GameObject?.activeSelf || b.inside || !tvSeaCrosses(tvSeaRig(b))) continue;
      const p = b.GameObject.position;
      if (Math.hypot(p[0] - feet[0], p[2] - feet[2]) <= TV_SEA_MOORED_M) return { start: 'sea', again: !!b.packable, boat: b, how: 'moored' };
    }
    return tvSeaParts() ? { start: 'land', again: true, boat: null, how: 'parts' } : null;
  }
  /**
   * SHIP-SAIL (Nerd-Garden-Co, of the Overworld taking the map's ship passage itself: "Shouldn't it already function
   * as such?"). The Overworld sails the player's own boats (OWS2); the map sells Daggerfall's passage. A PLACE across
   * the water the passage reaches from here is now OFFERED it where the walk is refused: priced as the map prices it
   * (partyTripFare - the popup headless over the one dep bag: its ship law, the Travel Options ports rule off meaning
   * DFU's passage from anywhere, the guild's blessing, the fare, the two-sided gold gate), refused by the map door's own
   * rungs (partyTravelRefusal), asked in a Yes/No box, and taken as the map takes it - a party gathered is asked first
   * (the map's own onTravel order), then the fade and fastTravelTo (partyTravelJourney). True when this answered the
   * refusal, false when the passage's own law refuses the place (the boat's line then stands).
   */
  function tvOfferPassage(place) {
    const fare = partyTripFare(place.pixel, { ...travelMapPopUpState(), travelShip: true });
    if (!fare.opts.travelShip) return false;
    const refused = partyTravelRefusal();
    if (refused) { tvSay(refused); return true; }
    if (giveOffer()) return true;   // the map door's GiveOffer rung (DaggerfallUI.cs:612): a pending offer handed over spends the press (AUDIT 28e)
    if (!fare.afford) { tvSay(`${TRAVEL_VIEW_TEXT.noWay} ${fareText(fare.computed, false, fare.coinsShort)}`); return true; }
    const pick = { pixel: place.pixel, name: place.name, mapId: place.mapId, regionIndex: place.regionIndex, locationIndex: place.locationIndex };
    const days = travelDays(fare.computed.minutes);   // MERGE (LIVED1 x SHIP-SAIL): the voyage's days, as the map counts them - online they are the traveller's own (fastTravelTo's advance bills them), OL2's "now" superseded
    // Yes is a new destination: the journey on the ground ends (the mod's own ClearTravelDestination: the panel
    // closes, the route and the autopilot go, a party's walk ends with it), or it went on driving from the far shore
    // back into the sea. No leaves me where I stood, the Overworld up again if it was (the box cut it down, and the
    // line this offer replaced was a HUD message the view stayed up under).
    const viewUp = !!cx.travelView && cx.travelView.state !== 'off';
    let sailed = false;
    townTalk.showOverlay(new YesNoBoxWindow({
      rows: shipPassageRows(place.name, fareText(fare.computed), days, fare.unwell, sharedClockOn()),
      onYes: () => {
        sailed = true;
        cx.travelOptions?.clearTravelDestination();
        if (!cx.partyTravel?.propose(pick, fare.opts, fare.computed)) partyTravelJourney(pick, fare.opts, fare.computed);
      },
    }), () => { if (viewUp && !sailed) cx.travelView?.enter(); });
    return true;
  }
  /** No route: would the water have made one? Then a place the map's ship passage reaches from here is offered it
   *  (SHIP-SAIL; SHIP-PORT: "a boat would carry you" said at a port read as no way to set sail), and otherwise a boat
   *  is said to be the way - with Come Sail Away on, the only boats there are. The passage is Daggerfall's own, so it
   *  is asked whatever that mod says (AUDIT 28e: it was asked only with the mod on). */
  function tvSeaNoWay(from, to, means, net, goal, place = null) {
    const sea = !means && !!planRoute(from, to, { roads: net?.roads ?? null, tracks: net?.tracks ?? null, ...tvRouteGround(), sea: { start: 'land', again: true, goal } });   // THE MERGE: a boat's way round the peaks too
    if (sea && place && tvOfferPassage(place)) return;
    const boat = sea && !!csaRuntime && csaOn();
    tvSay(boat ? TRAVEL_VIEW_TEXT.needBoat : goal === 'sea' ? TRAVEL_VIEW_TEXT.water : TRAVEL_VIEW_TEXT.noWay);
  }
  /** The journey's hand let go of the helm. */
  function tvSeaRelease() { csaJourneyHelm.held.clear(); csaJourneyHelm.row = false; }
  /** A journey begun: the crossing armed when it puts to sea or starts afloat (the moored boat boarded now: "You control
   *  the boat!"); any other stands it down. */
  function tvSeaBegin(means, kinds) {
    tvSeaRelease();
    tvSea.phase = null; tvSea.boat = null; tvSea.best = Infinity; tvSea.bestS = 0; tvSea.legAt = -1;
    tvSea.helm = createSeaHelm();
    tvSea.means = means && (crossesWater(kinds) || means.start === 'sea') ? means : null;
    if (tvSea.means?.how === 'moored') csaCall(() => csaRuntime.StartSailing(tvSea.means.boat));
  }
  /** The crossing stops the journey, saying why (the mod's own way: its panel closed, a line). */
  function tvSeaStop(line) {
    tvSeaRelease();
    tvSea.means = null;
    travelControlUI?.closeWindow?.();
    tvSay(line);
  }
  /** The leg's mark (the autopilot's own target's middle) in the scene. */
  function tvSeaMark() {
    const c = cx.travelOptions?.state?.autopilot?.destinationCentre;
    if (!c) return null;
    const [x, z] = state.localFromWorld(c.x, c.z);
    return [x, tvSeaY(), z];
  }

  /** THE CROSSING'S FRAME - before Travel Options' own, so a launch or a landfall made this frame is what its stops see. */
  function tvSeaFrame(dt) {
    const route = cx.travelOptions?.route;
    const live = !!tvSea.means && !!csaRuntime && !!route && !!travelControlUI?.isShowing && !!cx.travelOptions?.state?.autopilot;
    if (!live) {
      if (tvSea.wasLive) {   // the journey over - arrived, stopped, replaced: the hand off the helm, and the sails down
        tvSeaRelease();
        if (csaRuntime?.isSailing() && csaRuntime.state.sailPosition > 0) csaHelmPress(CSA_BOAT_ACTIONS.toggleSail);
      }
      tvSea.wasLive = false;
      tvSea.phase = null; tvSea.boat = null;   // AUDIT OWS A2: a landing the journey's end left behind holds nothing - the ocean stop's stand-down (atSea) reads it
      if (!route) tvSea.means = null;
      return;
    }
    tvSea.wasLive = true;
    // AUDIT OW5 G5: A FIRST-PERSON CROSSING KEEPS ITS JOURNEY'S CLOCK - Come Sail Away's own resets (the landfall's
    // disembark, a beaching, sails that cannot fill) set x1 under a panel still asking its rate, and with the view down
    // under First Person Travel nothing gave it back (the view's governor does when it is up; AUDIT OW4 J5 holds the
    // Overworld's own journey at x1 while it is down). Never over the helm's own time step (Come Sail Away holds it then)
    // OW6: its rate is the governor's - the mod's ask, or the enemies' hold under it (travelViewGovern, later this frame)
    if (!cx.travelView?.active && !tvOwnsJourneys() && !csaHoldsTimeScale() && worldTimeScale() !== (cx.tvHeld ?? cx.travelAsked)) setWorldTimeScale(cx.tvHeld ?? cx.travelAsked);
    const leg = route.legs[Math.min(route.i, route.legs.length - 1)] ?? null;
    const kind = leg?.kind ?? 'open';
    if (route.i !== tvSea.legAt) { tvSea.legAt = route.i; tvSea.best = Infinity; tvSea.bestS = 0; }
    if (tvSea.phase === 'landing') {   // the mod's disembark holds the traveller at the helm a second: then ashore
      if (csaRuntime.state.disembarking == null && !csaRuntime.isSailing()) cx.tvSeaAshore();
      return;
    }
    if (!csaRuntime.isSailing()) {
      tvSeaRelease();
      const now = performance.now() / 1000;
      if (SEA_KINDS.includes(kind) && kind !== 'landfall' && now >= tvSea.probeAt) { tvSea.probeAt = now + TV_SEA_PROBE_S; cx.tvSeaLaunch(); }
      return;
    }
    const boat = csaRuntime.state.CurrentBoat;
    if (!SEA_KINDS.includes(kind)) { cx.tvSeaLand(boat); return; }   // a land leg, still at the helm: ashore now
    cx.tvSeaSail(boat, kind, dt);
  }

  return { travelViewRouteTo, tvRouteGround, travelViewWalkTo, tvJourneyUp, tvSeaWaterAt, tvSeaParts, tvSeaRelease, tvSeaStop, tvSeaMark, tvSeaFrame };
}
