// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the Overworld's presses - the gate, the pick, the marks, the attack asked, the places' and dungeons' lists, the dungeons' models, the bounties' and waypoints' walks, the find (the world.js split, WORLD-SPLIT section 3).
// makeOverworldPicks(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
import { isClimateFreeModel, NO_CLIMATE_REMAP } from '../../world/customModels.js';
import { getWorldClimateSettings } from '../../formats/mapsFile.js';
import { applyClimate } from '../../world/climateSwaps.js';
import { layoutLocation } from '../../world/locationLayout.js';
import { transformedAabb } from '../../render/frustum.js';
import { areEnemiesNearby } from '../../systems/encounters.js';
import { inEther } from '../../world/ethericSea.js';
import { etherPlaceRows } from '../../world/etherPlaces.js';
import { spawnedMapId, spawnsDungeon } from '../../world/spawnedDungeons.js';
import { RITE_TEXT } from '../riteHost.js';
import { dungeonEntranceModel, dungeonModelSet, grownModelMatrix, modelFoot, owDungeonDrawn, owDungeonGrow, startDungeonLoads } from '../../systems/travel/travelDungeonModels.js';
import { TRAVEL_VIEW_TEXT } from '../travelView.js';
import { hideTravelViewConfirm, showTravelViewConfirm, travelViewConfirmOpen } from '../../ui/travel/travelViewHud.js';
import { isWaypointFollowed, mapPointToNative, nativeToMapPoint, shownWaypoints, waypointById } from '../../systems/map/mapWaypoints.js';
import { openWaypointMenu } from '../../ui/waypointMenu.js';
import { fineMoveHeld, pickTakesPlace, travelPathMode } from '../../systems/travel/travelPathMode.js';
import { canvasPoint, classifyPick, groundHit } from '../../player/travelPick.js';
import { farDistanceText, farPlaces, PIXEL_KM, settlementPixels, TV_FAR_RANGE } from '../../systems/travel/travelFarPlaces.js';
import { dungeonFoundText, dungeonRows, dungeonToFind, filedSpawns, nearDungeons, spawnedPixels } from '../../systems/travel/travelDungeons.js';
import { worldViewportRect } from '../../ui/hud/hudLarge.js';
import { rayDirFromScreen } from '../../player/tapRay.js';
import { locationWorldRect, worldCoordToMapPixel } from '../../world/streamingWorld.js';
import { getLocationTerrainTileOrigin } from '../../world/terrain/terrainTiles.js';
import { WILD_TEXT } from '../../systems/wild/wildZone.js';
import { discoverLocation, hasDiscoveredLocationId } from '../../systems/discovery.js';
import { remapSubMeshes } from '../../world/texRemap.js';
import { tvSpawnFound } from './travelAsks.js';

export function makeOverworldPicks(cx) {
  const { TV_FIND_REACH, _announcedSpawnPixels, _bandChase, _bandSpent, _spawnSalt, _tvBountyHold, _tvDngModel, _wildStrangerIds, arch, archAabb, blocks, built, canvas, cpuModels, csaAboard, duelEnemyNear, etherSea, exteriorFoePool, heightAt, locationIndex, mapDict, maps, params, pipeline, player, playerTravelPixel, renderer, riteHost, state, tileSide, travelViewRouteTo, travelViewWalkTo, tvEtherPlace, tvGroundAt, tvKnownGen, tvPlaceRect, tvPlaceSummary, tvSay, tvSceneOf, tvSeaY, tvSpawnAt, tvSpawnGone, tvTripLive, walkMode, waypointCtx, worldMoveBusy } = cx;

  // AUDIT FB1007b C2: NO JOURNEY SETS OUT FROM A WALL - a journey lets the hold go (CLIMB-TRAVEL), and a traveller who
  // set out from a handhold fell its height (a fresh character's health is a 12.5 m drop): refused and said, as a foe near
  // refuses it
  const climbingNow = () => !!(player.climb?.isClimbing || player.mantling || player.onWall || player.holdPending);
  function travelViewCanGo() {
    if (!cx.travelOptions) { tvSay(TRAVEL_VIEW_TEXT.noJourneys); return false; }
    if (climbingNow()) { tvSay(TRAVEL_VIEW_TEXT.climbing); return false; }   // AUDIT FB1007b C2
    if (duelEnemyNear() || areEnemiesNearby(exteriorFoePool())) { tvSay(TRAVEL_VIEW_TEXT.enemies); return false; }   // AUDIT DEEP2 B-4: a live duel too (DUEL1: no journey out of a duel)
    if (csaAboard.aboard) { tvSay(TRAVEL_VIEW_TEXT.passenger); return false; }   // OWS2: aboard another's boat, its helmsman steers
    if (cx.wagonRiders?.seated()) { tvSay(TRAVEL_VIEW_TEXT.rider); return false; }   // WAGONS2: seated in another's wagon, its driver steers - the Overworld's journeys and its walk carried a held motor
    return true;
  }
  /** THE TRAVELLER IN A TOWN'S NEIGHBOURHOOD - inside its rect grown by TV_NEAR_REACH: from here every ground
   *  click is a spot, so the town can be walked round and through by the metre. */
  const tvNearPlace = (summary) => {
    const r = locationWorldRect(summary.loc, summary.pixel.x, summary.pixel.y);
    const me = state.worldCoords(player.pos);
    return me.x >= r.minX - cx.TV_NEAR_REACH && me.x <= r.maxX + cx.TV_NEAR_REACH && me.z >= r.minZ - cx.TV_NEAR_REACH && me.z <= r.maxZ + cx.TV_NEAR_REACH;
  };

  function onTravelViewPick(clientX, clientY, e = null) {
    if (travelViewConfirmOpen()) { hideTravelViewConfirm(false); return; }   // a press on the map lets the question go
    cx._tvAttack = null;   // a walk elsewhere lets the attack go
    if (!cx.travelView?.eye || !cx._lastProj || !cx._lastView) return;
    if (!travelViewCanGo()) return;
    const [sx, sy] = canvasPoint(clientX, clientY, canvas.getBoundingClientRect());
    const dir = rayDirFromScreen(sx, sy, canvas.clientWidth, canvas.clientHeight, cx._lastProj, cx._lastView, cx.travelView.eye, worldViewportRect(canvas.clientWidth, canvas.clientHeight));
    if (!dir) return;
    const hit = groundHit(cx.travelView.eye, dir, (x, z) => heightAt(x, z));
    let pix = null, place = null, water = false;
    if (hit.point) {
      const n = state.worldCoords(hit.point);
      pix = worldCoordToMapPixel(n.x, n.z);
      // AUDIT TV A5: the grown rect reaches into the NEIGHBOURS (a city fills its pixel, so its whole margin is next door) -
      // the places of the 3x3 about the hit are asked, the nearest whose grown rect holds the click taken
      let best = Infinity;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const summary = tvPlaceSummary(pix.x + dx, pix.y + dy);
          if (!summary) continue;
          const r = tvPlaceRect(summary);
          if (!(n.x >= r.minX && n.x <= r.maxX && n.z >= r.minZ && n.z <= r.maxZ)) continue;
          const d = Math.hypot(n.x - r.cx, n.z - r.cz);
          if (d < best) { best = d; place = summary; }
        }
      }
      // (the player: "when moving near cities it always dictates me going right into the city"): the
      // town's journey only in ROADS mode, from outside its neighbourhood, with no fine-move key held - else the spot
      if (place && !pickTakesPlace({ hit: true, nearby: tvNearPlace(place), fine: fineMoveHeld(e), mode: travelPathMode() })) place = null;
      // AUDIT DEEP2 B-5: WATER IS WHERE THE CLICK LANDED, not its pixel's byte - the ground in a pixel is a blend of its
      // neighbours' bytes clamped at the sea, so a coastal pixel holds sea and sand both: a click on the sea in a land
      // pixel walked the traveller into it, and one on the sand in a sea pixel was refused. The sea is flat and known
      // (Deep Waters' surface, or the ground's own clamp); under it, or on it, is water.
      water = !place && hit.point[1] <= tvSeaY() + cx.TV_SEA_EPS_M;
    }
    const what = classifyPick({ hit, place, water });
    if (what.kind === 'place') travelViewRouteTo(what.place);
    else if (what.kind === 'ground') { if (cx.travelOptions?.settings?.targetCoordsAllowed === false) tvSay(TRAVEL_VIEW_TEXT.placesOnly); else travelViewWalkTo(hit.point, pix); }   // AUDIT DEEP T2-8: the mod's AllowTargetingMapCoordinates, as its maps hold it
    else if (what.kind === 'water') { if (cx.travelOptions?.settings?.targetCoordsAllowed === false) tvSay(TRAVEL_VIEW_TEXT.placesOnly); else travelViewWalkTo(hit.point, pix, { water: true }); }   // OWS2: a spot on the sea, sailed to - with a boat (else the refusal, or a boat's hint)
    else if (what.kind === 'far') tvSay(TRAVEL_VIEW_TEXT.far);
  }
  /** A plate's click: the same journey as a click on the town. */
  /**
   * (the player: "when you directly doubleclick the enemy on the overworld map it will ask you if you
   * want to attack (enemyname) yes or no and so you dont get slowdown anymore"): AN ENEMY'S MARKER, CLICKED. Once, it is
   * the ground under it (a walk there, as before its marker could be pressed); twice within TV_DOUBLE_CLICK_MS, a box asks
   * to attack it. Yes: a journey straight at it, that enemy (a band, and its chase; or a camp, every member) no longer
   * holding the clock (journeyThreats) - any other still does - and the meeting is the encounter as ever. No: nothing, the
   * Overworld back up (the ship's passage's own box, the same way). A journey anywhere else lets the attack go.
   */
  const TV_DOUBLE_CLICK_MS = 450;
  let _tvEnemyClick = null;   // { key, t } - the last press on an enemy's marker

  const tvEnemyMarkKey = (key) => key.startsWith('band:') || key.startsWith('camp:') || (key.startsWith('peer:') && _wildStrangerIds.has(key.slice(5)));   // PVPNEAR: a stranger's marker is an enemy's too
  /** The camp a live foe stands in, as travelViewCamps keys it (mine, or a peer's by the tags their frames carry). */
  const foeCampKey = (f) => (f?.site && f.site === riteHost?.siteNow() ? `rite:${f.site}` : f?.puppet ? (f._pupCamp ? `${f.puppet}:${f._pupCamp.id}` : null) : f?.campId != null ? `me:${f.campId}` : null);   // AUDIT WB12d (C15): the faithful by their rite
  /** The attacked enemy's marker: its name, and where it stands now (a scene point and its pixel) - or null, gone. */
  function tvAttackTarget(key) {
    if (key.startsWith('peer:')) {   // PVPNEAR: a stranger - a journey straight at them; at 100 m both are put in 3D (wildStrangersFrame)
      const id = key.slice(5), g = cx._wildStrangers.find((o) => o.id === id);
      if (!g) return null;
      const n = state.worldCoords(g.feet);
      return { kind: 'peer', id, label: WILD_TEXT.stranger, point: g.feet, pix: worldCoordToMapPixel(n.x, n.z) };
    }
    if (key.startsWith('band:')) {
      const id = key.slice(5);
      const b = cx.travelViewBands().find((o) => o.id === id) ?? [..._bandChase.values()].find((c) => c.band.id === id)?.band;
      const mk = b && !_bandSpent.has(b.id) ? cx.bandMake(b) : null;
      if (!mk) return null;
      const p = cx.bandPlace(b, cx.bandNowMs());
      const n = mk.mobileTypes.length;
      return { kind: 'band', id, label: n > 1 ? `the ${mk.name} band (${n})` : `the ${mk.name}`, point: tvSceneOf(p.x, p.z, 0), pix: worldCoordToMapPixel(p.x, p.z) };
    }
    const id = key.slice(5), c = cx.travelViewCamps().find((o) => o.key === id);
    if (!c) return null;
    const n = state.worldCoords(c.at);
    const m = /^(.*), (\d+)$/.exec(c.label ?? '');   // campLabel's "Orc camp, 4" - the box says "the Orc camp (4)"
    const label = c.kind === 'rite' ? RITE_TEXT.markAsk(c.n) : m ? `the ${m[1]} (${m[2]})` : `the ${c.label}`;   // AUDIT WB12d (C15): "Attack Dagon's Faithful (7)?"
    return { kind: 'camp', id, label, point: c.at, pix: worldCoordToMapPixel(n.x, n.z) };
  }
  function tvEnemyClick(key, e) {
    const t = performance.now();
    if (_tvEnemyClick?.key === key && t - _tvEnemyClick.t <= TV_DOUBLE_CLICK_MS) { _tvEnemyClick = null; tvAskAttack(key); return; }
    _tvEnemyClick = { key, t };
    if (e) onTravelViewPick(e.clientX, e.clientY, e);   // once: the ground under it, as a click there always was
  }
  function tvAskAttack(key) {
    const target = tvAttackTarget(key);
    if (!target || !travelViewCanGo()) return;
    // the Overworld's own question - the view stays up under it, its presses the block's (ui/travel/travelViewHud.js)
    showTravelViewConfirm({ rows: TRAVEL_VIEW_TEXT.attackAsk(target.label), yes: 'Yes', no: 'No', onYes: () => {
      const now = tvAttackTarget(key) ?? target;   // where it stands after the question (the clock ran on under it)
      if (!travelViewCanGo()) return;
      cx._tvAttack = { kind: now.kind, id: now.id };
      travelViewWalkTo(now.point, now.pix);
    } });
  }
  function onTravelViewMark(key, e = null) {
    if (travelViewConfirmOpen()) { hideTravelViewConfirm(false); return; }   // a press on the map lets the question go
    if (tvEnemyMarkKey(key)) { tvEnemyClick(key, e); return; }   // OW-ATTACK
    cx._tvAttack = null;   // a journey elsewhere lets the attack go
    // AUDIT DEEP2 B-1: the journey's own flag - its place again, from where the traveller stands (a stop's resume)
    if (key.startsWith('bounty:')) { travelViewBountyWalk(key.slice(7)); return; }   // a bounty's ring - a walk to its hunt
    if (key.startsWith('wp:')) { travelViewWaypointWalk(key.slice(3)); return; }   // WAYPOINTS: a flag - a walk to it
    if (key === 'dest') { const summary = tvTripLive() ? cx.tvTrip.plan?.summary : null; if (summary && travelViewCanGo()) travelViewRouteTo(summary); return; }
    if (key.startsWith('spawn:')) { travelViewSpawnWalk(key); return; }   // AUDIT OW3 D1: a spawn's plate - a walk to its door
    const plate = cx.tvPlates.list.find((p) => p.key === key) ?? cx.tvFar.list.find((p) => p.key === key) ?? cx.tvDng.list.find((p) => p.key === key && p.summary);   // TV5: a far place's plate is the same journey
    if (plate && travelViewCanGo()) travelViewRouteTo(plate.summary);
  }
  /** The known places whose pixels lie in the view's reach (the grid's own radius), rebuilt when the traveller's pixel
   *  changes; their plates stand over the town's middle. */
  function travelViewPlaces() {
    const at = playerTravelPixel();
    const dg = tvKnownGen();   // AUDIT DEEP2 B-3: a place found while standing on one pixel gets its plate now, not a pixel later (AUDIT ETHER-OW C2-2: or charted)
    if (cx.tvPlates.at && cx.tvPlates.at.x === at.x && cx.tvPlates.at.y === at.y && cx.tvPlates.dg === dg) return cx.tvPlates.list;
    const r = Math.max(1, state.terrainDistance ?? 3);
    const list = [];
    for (let y = at.y - r; y <= at.y + r; y++) {
      for (let x = at.x - r; x <= at.x + r; x++) {
        const summary = tvPlaceSummary(x, y);
        if (!summary || summary.loc?.wildHall) continue;   // (the owner: "it also shows as town right now too in white fonts"): a hall wears the dungeons' plate alone (travelViewDungeons)
        const rect = tvPlaceRect(summary);
        list.push({ key: `place:${summary.mapId}`, summary, x: rect.cx, z: rect.cz });
      }
    }
    cx.tvPlates = { at, dg, list };
    return list;
  }
  // TV5 (Nerd-Garden-Co: "Edge markers"; systems/travel/travelFarPlaces.js): THE FAR PLACES - the discovered settlements past
  // the grid, nearest first, rebuilt when the traveller's pixel (or the grid's reach) changes; each a plate held at the
  // screen's edge, its distance under its name, a click a journey there by the roads.
  let _tvSettlements = null;   // the world's settlements, gathered once, the first time the view asks
  function travelViewFarPlaces() {
    const at = playerTravelPixel();
    const near = Math.max(1, state.terrainDistance ?? 3);
    const dg = tvKnownGen();   // AUDIT DEEP2 B-3: and a far one found (a quest, a map) stands at the edge at once (AUDIT ETHER-OW C2-2: or charted)
    if (cx.tvFar.at && cx.tvFar.at.x === at.x && cx.tvFar.at.y === at.y && cx.tvFar.near === near && cx.tvFar.dg === dg) return cx.tvFar.list;
    // the map's settlements (gathered once - never an isle's, which the index holds only once built), and past the
    // Veil the port isles within the edge's range
    const settlements = (_tvSettlements ??= settlementPixels(locationIndex).filter((t) => !t.loc.ether));
    const list = farPlaces({ at, near, settlements: etherSea && inEther(at.x, at.y) ? [...settlements, ...etherPlaceRows(at, TV_FAR_RANGE, 'port')] : settlements, summaryOf: tvPlaceSummary })
      .map((f) => { const rect = tvPlaceRect(f.summary); return { key: f.key, summary: f.summary, x: rect.cx, z: rect.cz }; });
    cx.tvFar = { at, near, dg, list };
    return list;
  }
  // TV6 (Nerd-Garden-Co: "Discover on approach"; systems/travel/travelDungeons.js): THE DUNGEONS - every dungeon within the far
  // range, nearest first, rebuilt when the traveller's pixel changes or a place is found: a found one a far plate (its
  // name, its distance, a journey), the rest unnamed lairs where they lie. Within the grid a found one wears TV2's plate.
  // AUDIT OW3 D3: the fixed list is the MAP ROWS' (gathered once - MAPS.BSA does not change), never a snapshot of the
  // live index (streaming and the spawns change it: a spawn in it at the first ask stood for good, a later one never
  // did); the index is read afresh for each list, and the list is filtered before its twelve are taken (nearDungeons)
  let _tvDungeonRows = null;
  /** ETHER-OW: THE DUNGEONS TV6's law reads about the traveller - the map's rows, and past the Veil the ruin isles within
   *  `range` (their places' own rows, world/etherPlaces.js etherPlaceRows) - and what stands on a row's pixel: the
   *  index's, else past the Veil the isle's place (tvEtherPlace: marked, never built). */
  const tvDungeonRowsAt = (at, range = TV_FAR_RANGE) => {
    const bay = (_tvDungeonRows ??= dungeonRows(mapDict));
    return etherSea && inEther(at.x, at.y) ? [...bay, ...etherPlaceRows(at, range, 'ruin')] : bay;
  };
  const tvDungeonAt = (x, y) => locationIndex.get(`${x},${y}`) ?? (etherSea && inEther(x, y) ? tvEtherPlace(x, y) : null);
  const tvSpawnKnown = (s) => tvSpawnFound(s) || _announcedSpawnPixels.has(`${s.x},${s.y}`);
  /** AUDIT OW4 D4: the found spawns within the far range that the index does not hold (filedSpawns) - online alone, as
   *  the spawns are (spawnedDungeonAt's own gate). The store files a spawn under its pixel's id (spawnedMapId). */
  const tvFiledSpawns = (at) => (params.has('online') ? filedSpawns({ at, rolls: (x, y) => spawnsDungeon(_spawnSalt, x, y),
    filed: (x, y) => hasDiscoveredLocationId(spawnedMapId(_spawnSalt, x, y)), indexed: (x, y) => locationIndex.has(`${x},${y}`), stand: tvSpawnAt }) : []);
  function travelViewDungeons() {
    if (typeof cx._tvListsReady !== 'undefined' && !cx._tvListsReady) return [];   // II (typeof: a slice lifted without the flag reads as standing)
    const at = playerTravelPixel();
    const dg = tvKnownGen();   // AUDIT ETHER-OW C2-2: the finds and the charts
    // AUDIT OW3 D1/D3: and the grid's reach (what TV2 plates), and the index's churn - a spawn comes as its pixel streams
    // and goes when its time runs out or a road takes it back, on a pixel the traveller has not left (AUDIT OW4 D5: its
    // generation - the size missed one spawn gone and another come in the same window)
    const grid = Math.max(1, state.terrainDistance ?? 3), n = cx._locIndexGen;
    // AUDIT OW4 D2: and time - a kept spawn whose clock has run out since is dropped now, asked of the kept list each time
    if (cx.tvDng.list.some((g) => g.spawn && tvSpawnGone(g.px, g.py))) cx.tvDng.at = null;
    if (cx.tvDng.at && cx.tvDng.at.x === at.x && cx.tvDng.at.y === at.y && cx.tvDng.dg === dg && cx.tvDng.grid === grid && cx.tvDng.n === n) return cx.tvDng.list;
    const dungeons = tvDungeonRowsAt(at), locAt = tvDungeonAt, isFound = (x, y) => !!tvPlaceSummary(x, y);
    const placed = (g) => {
      const r = locationWorldRect(g.loc, g.x, g.y);
      return { key: g.key, row: g.row, loc: g.loc, found: g.found, spawn: g.spawn, summary: g.found && !g.spawn ? tvPlaceSummary(g.x, g.y) : null,
        px: g.x, py: g.y, x: (r.minX + r.maxX) / 2, z: (r.minZ + r.maxZ) / 2, rect: r };
    };
    const list = nearDungeons({ at, grid, dungeons, locAt, isFound, spawns: [...spawnedPixels(locationIndex), ...tvFiledSpawns(at)], spawnKnown: tvSpawnKnown,
      spawnFound: tvSpawnFound, spawnGone: (s) => tvSpawnGone(s.x, s.y) }).map(placed);
    cx.tvDng = { at, dg, grid, n, list };
    return list;
  }
  /**
   * The dungeons standing as models (systems/travel/travelDungeonModels.js
   * OW-DUNGEONS): nearDungeons' own law with none left to the grid (a found one there is a speck from the eye too)
   * and a standing Abyss Dungeon among the spawns (its own host stands and takes it, since it is known from its
   * rise), the nearest TV_DUNGEON_MODELS_MAX; read again, as nearDungeons is, when the pixel, the finds or the index
   * move.
   */
  function tvDungeonModelList() {
    if (typeof cx._tvListsReady !== 'undefined' && !cx._tvListsReady) return [];   // II (typeof: a slice lifted without the flag reads as standing)
    const at = playerTravelPixel(), dg = tvKnownGen(), n = cx._locIndexGen;   // AUDIT ETHER-OW C2-2: the finds and the charts
    if (cx.tvDngModels.list.some((g) => g.spawn && !g.loc?.superTier && tvSpawnGone(g.px, g.py))) cx.tvDngModels.at = null;   // AUDIT OW4 D2's law: a spawn whose time ran out goes
    if (cx.tvDngModels.at && cx.tvDngModels.at.x === at.x && cx.tvDngModels.at.y === at.y && cx.tvDngModels.dg === dg && cx.tvDngModels.n === n) return cx.tvDngModels.list;
    const near = nearDungeons({ at, dungeons: tvDungeonRowsAt(at), locAt: tvDungeonAt, isFound: (x, y) => !!tvPlaceSummary(x, y),
      spawns: [...spawnedPixels(locationIndex), ...tvFiledSpawns(at)], spawnKnown: (s) => !!s.loc?.superTier || tvSpawnKnown(s), spawnFound: tvSpawnFound,
      spawnGone: (s) => !s.loc?.superTier && tvSpawnGone(s.x, s.y), max: Infinity });
    const list = dungeonModelSet(near).map((g) => ({ key: g.key, px: g.x, py: g.y, loc: g.loc, spawn: g.spawn }));
    cx.tvDngModels = { at, dg, n, list };
    return list;
  }
  /** OW-DUNGEONS: a dungeon's model, loaded for the view - its blocks laid as its pixel's build lays them, its entrance
   *  model picked (dungeonEntranceModel), held by its own place (PLACE-LRU `owdungeon`) and dressed in its climate and
   *  the season as its pixel would (the bounty farm's way, BOUNTY-FARM); ready once its box is known. */
  function tvDungeonModelLoad(g) {
    const e = { key: g.key, px: g.px, py: g.py, ready: false, gpu: null, local: null, box: null, h: 0, texRemap: null, matrix: new Float32Array(16), hold: pipeline.holdPlace('owdungeon', g.key) };
    _tvDngModel.set(g.key, e);
    (async () => {
      const lay = layoutLocation(g.loc, maps, blocks, { enhanced: true, windmills: false });
      const tile = getLocationTerrainTileOrigin(g.loc);
      const meshOf = (id) => { const i = arch.getRecordIndex(id); return i === -1 ? null : arch.getMesh(i); };
      const pick = dungeonEntranceModel(lay.blocks, tile.x * tileSide, tile.y * tileSide, meshOf, true);
      if (!pick) return;
      const gpu = await e.hold.getGpuMesh(pick.modelIdNum);
      const cpu = cpuModels.get(pick.modelIdNum);
      if (!gpu || !cpu || _tvDngModel.get(g.key) !== e) return;
      const free = isClimateFreeModel(pick.modelIdNum);   // ARENA1's law, as the build's
      const texRemap = free ? NO_CLIMATE_REMAP : new Map();
      const climate = g.loc.climate?.climateType ?? getWorldClimateSettings(maps.getClimateIndex(g.px, g.py)).climateType;
      // (FIELD BUGS): the climate's pictures through the place's OWN door - held by its hold, and let go
      // with it. The host's `pipeline` is the pinned door (dataPipeline.js pinnedUpload), and every climate and season
      // picture of every dungeon the view ever stood stayed on the GPU for the session
      if (!free) await remapSubMeshes(gpu.subMeshes, texRemap, (a, r) => applyClimate(a, r, climate, cx.season), { getTexture: pipeline.getTexture, uploadRecord: e.hold.uploadRecord });
      if (_tvDngModel.get(g.key) !== e) return;
      const box = transformedAabb(archAabb(pick.modelIdNum, cpu.positions), pick.local);
      Object.assign(e, { ready: true, gpu, local: pick.local, box, h: Math.max(0.5, box[4] - Math.max(0, box[1])), texRemap });
    })().catch((err) => console.warn('[overworld] a dungeon\'s model', g.key, err?.message ?? err));
  }
  /**
   * The set kept in step (a new one's model asked for, one gone released), and each drawn grown with the eye's
   * distance (owDungeonGrow) about its foot, where its real one stands: over a built pixel on the real model's own
   * level, past the grid on the far ring's ground. No giant's shadow (the view's law, WAGON-HITCH B2). Under the view
   * alone: in play the world's own entrance is the model. `up` is the view fully up (the frame's `fullyUp`); the
   * loads start one a frame from then, the nearest first (startDungeonLoads), where they all used to start on the
   * view's first frame, a whole set's layouts, meshes and pictures inside one draw.
   */
  const _tvDngAt = [0, 0, 0];
  function drawTvDungeonModels(eye, up) {
    if (!eye) return;
    const list = tvDungeonModelList();
    const keep = new Set();
    for (const g of list) keep.add(g.key);
    startDungeonLoads(list, _tvDngModel, up, tvDungeonModelLoad);
    for (const [k, e] of _tvDngModel) if (!keep.has(k)) { e.hold.release(); _tvDngModel.delete(k); }
    for (const e of _tvDngModel.values()) {
      if (!e.ready) continue;
      const t = state.pixelTranslation(e.px, e.py, e.t ??= [0, 0, 0]);
      const foot = (e.foot ??= modelFoot(e.box));
      const level = built.get(`${e.px},${e.py}`)?.locOrigin ?? null;   // the real model's own level, where its pixel stands
      _tvDngAt[0] = t[0] + foot[0]; _tvDngAt[2] = t[2] + foot[2];
      if (level) _tvDngAt[1] = t[1] + level[1];
      else {   // past the grid: the far ring's ground, asked again only as the ground moves (TV3's tvSceneKept's way)
        const gen = cx.tvGroundGenNow();
        if (e.groundGen !== gen) { e.groundY = tvGroundAt(_tvDngAt[0], _tvDngAt[2]); e.groundGen = gen; }
        _tvDngAt[1] = e.groundY;
      }
      const g = owDungeonGrow(Math.hypot(eye[0] - _tvDngAt[0], eye[1] - _tvDngAt[1], eye[2] - _tvDngAt[2]), e.h);
      if (!owDungeonDrawn(g, !!level)) continue;
      renderer.drawMesh(e.gpu, grownModelMatrix(e.local, e.box, _tvDngAt, g, e.matrix), e.texRemap, { noShadow: true });
    }
  }
  /**
   * The view down, its models let go: every place released to its kind's shelf (the place LRU keeps
   * TV_DUNGEON_MODELS_MAX of them warm, so a view raised again where it was builds nothing again) and the map
   * emptied, so the next view starts its own one a frame; a load still in flight finds itself gone and stops
   * (tvDungeonModelLoad's own guards). They used to be held, undrawn, until a load.
   */
  function dropTvDungeonModels() {
    for (const e of _tvDngModel.values()) e.hold.release();
    _tvDngModel.clear();
  }
  /** AUDIT OW5 D1 (the audit before the merge): THE FIND ASKS EVERY UNFOUND DUNGEON IN ITS REACH - never the
   *  plates' list above, which keeps TV_DUNGEON_MAX with the FOUND first (AUDIT OW4 D7), so a traveller who had found a
   *  dozen about them never found another on approach. The dungeons within TV_FIND_REACH map pixels of the traveller's
   *  (a kilometre from the feet lies at most that far, wherever in their pixels the feet and the middle stand), uncapped,
   *  the game's own (the find never takes a spawn - AUDIT OW3 D1); read again when the pixel, the finds or the index move.
   *  AUDIT OW5b D1 found the same, and its own list gave way to this one at the merge (the "?" its second half keeps on
   *  the Overworld for such a keep is travelDungeons.js nearDungeons' own). */
  function travelViewFindList() {
    if (typeof cx._tvListsReady !== 'undefined' && !cx._tvListsReady) return [];   // II (typeof: a slice lifted without the flag reads as standing)
    const at = playerTravelPixel(), dg = tvKnownGen(), n = cx._locIndexGen;   // AUDIT ETHER-OW C2-2: the finds and the charts
    if (cx.tvFind.at && cx.tvFind.at.x === at.x && cx.tvFind.at.y === at.y && cx.tvFind.dg === dg && cx.tvFind.n === n) return cx.tvFind.list;
    const list = nearDungeons({ at, range: TV_FIND_REACH, max: Infinity, dungeons: tvDungeonRowsAt(at, TV_FIND_REACH),
      locAt: tvDungeonAt, isFound: (x, y) => !!tvPlaceSummary(x, y) }).filter((g) => !g.found).map((g) => {
      const r = locationWorldRect(g.loc, g.x, g.y);
      return { key: g.key, row: g.row, loc: g.loc, found: false, spawn: false, x: (r.minX + r.maxX) / 2, z: (r.minZ + r.maxZ) / 2 };
    });
    cx.tvFind = { at, dg, n, list };
    return list;
  }

  /** AUDIT OW3 D1: A SPAWN'S PLATE IS A WALK TO IT - TV2's spot journey (it stands in no MAPS table, so no place journey
   *  names it), ending at its exterior's edge on the traveller's side (dungeonApproach). Asked of the live list: a spawn
   *  whose time ran out since the plate was drawn is gone from it, and nothing is walked to.
   *  AUDIT OW4 D1/D6: walked as a PLACE (`door`: never refused for the peaks, its pixel's step exempt - a spawn stands
   *  on a Mountain pixel as a MAPS dungeon does, and its plate walked nowhere), to the edge its route's last leg comes
   *  in by (travelViewWalkTo aims it once the route is known); AUDIT OW4 D2: and asked its clocks at the click. */
  /**
   * A bounty's ring, clicked (it snaps, with a small snap radius): a walk to its hunt, which is a dungeon's or a
   * graveyard's door (the spawn's own walk), a farm standing its yard short of the farmhouse (never into its walls),
   * else the middle of the hunt's pixel.
   */
  const BOUNTY_SNAP_YARD_M = 20;
  function travelViewBountyWalk(id) {
    const s = _tvBountyHold.get(id)?.snap;
    if (!s || !travelViewCanGo()) return false;
    const pix = { x: s.px, y: s.py };
    if (s.place) {
      const loc = locationIndex.get(`${s.px},${s.py}`);
      if (loc) {
        const r = locationWorldRect(loc, s.px, s.py);
        return travelViewWalkTo(tvSceneOf((r.minX + r.maxX) / 2, (r.minZ + r.maxZ) / 2, 0), pix, { door: r });
      }
    }
    const house = s.farmKey ? (cx.bountyFarms?.anchorFor?.(s.farmKey) ?? null) : null;
    if (house) {
      const feet = player.feetAt();
      const d = Math.hypot(feet[0] - house[0], feet[2] - house[2]) || 1;
      const k = Math.min(1, BOUNTY_SNAP_YARD_M / d);
      return travelViewWalkTo([house[0] + (feet[0] - house[0]) * k, house[1], house[2] + (feet[2] - house[2]) * k], pix);
    }
    return travelViewWalkTo(tvSceneOf(s.x, s.z, 0), pix);
  }
  /** WAYPOINTS: a walk to a waypoint's point (a flag's click, a followed row's Go, the menu's Travel here). */
  function travelViewWaypointWalk(id) {
    const w = waypointById(id);
    if (!w || !cx.travelView?.active || !travelViewCanGo()) return false;
    const n = mapPointToNative(w.mx, w.my);
    return travelViewWalkTo(tvSceneOf(n.x, n.z, 0), worldCoordToMapPixel(n.x, n.z));
  }
  /** WAYPOINTS: each followed waypoint's distance, in the far places' own words - the block's followed list. */
  function travelViewFollowDist() {
    const here = state.worldCoords(player.pos), out = {};
    for (const w of shownWaypoints()) {
      if (!isWaypointFollowed(w.id)) continue;
      const n = mapPointToNative(w.mx, w.my);
      out[w.id] = farDistanceText((Math.hypot(n.x - here.x, n.z - here.z) / 32768) * PIXEL_KM);
    }
    return out;
  }
  /**
   * WAYPOINTS (the player: "with right mouseclick context menu"): A RIGHT CLICK ON THE OVERWORLD. On a flag,
   * that waypoint's menu (rename, colour, follow, travel, share, remove); on the land, the menu that adds one there - the
   * ground under the pointer by the pick's own ray. Any other mark's right click is the land under it.
   */
  function onTravelViewContext(clientX, clientY, key) {
    if (travelViewConfirmOpen()) { hideTravelViewConfirm(false); return; }
    const ctx = waypointCtx();
    const say = (t) => { if (t) tvSay(t, 4); };
    if (key?.startsWith('wp:') && waypointById(key.slice(3))) {
      openWaypointMenu({ x: clientX, y: clientY, id: key.slice(3), by: ctx.by, canKind: ctx.canKind, onNote: say, owner: 'overworld',
        onTravel: (w) => travelViewWaypointWalk(w.id) });
      return;
    }
    if (!cx.travelView?.eye || !cx._lastProj || !cx._lastView) return;
    const [sx, sy] = canvasPoint(clientX, clientY, canvas.getBoundingClientRect());
    const dir = rayDirFromScreen(sx, sy, canvas.clientWidth, canvas.clientHeight, cx._lastProj, cx._lastView, cx.travelView.eye, worldViewportRect(canvas.clientWidth, canvas.clientHeight));
    if (!dir) return;
    const hit = groundHit(cx.travelView.eye, dir, (x, z) => heightAt(x, z));
    if (!hit.point) { tvSay(TRAVEL_VIEW_TEXT.far); return; }
    const n = state.worldCoords(hit.point);
    openWaypointMenu({ x: clientX, y: clientY, point: nativeToMapPoint(n.x, n.z), by: ctx.by, canKind: ctx.canKind, onNote: say, owner: 'overworld' });
  }
  function travelViewSpawnWalk(key) {
    const g = travelViewDungeons().find((p) => p.key === key && p.found);
    if (!g || tvSpawnGone(g.px, g.py) || !travelViewCanGo()) return false;
    return travelViewWalkTo(tvSceneOf(g.x, g.z, 0), { x: g.px, y: g.py }, { door: g.rect });
  }
  /** TV6: THE FIND - an undiscovered dungeon within a kilometre of the traveller is discovered (the port's own store, the
   *  map and the Overworld read it) and said on the screen; the enhanced interface, outdoors, a few times a second. */
  let _tvFindAt = 0;
  function dungeonFindFrame(now) {
    if (now - _tvFindAt < 250) return;
    _tvFindAt = now;
    if ((cx.modes?.mode ?? 'exterior') !== 'exterior' || !walkMode || !cx.playerSpawned) return;
    // AUDIT OW3 D2: NOT WHILE THE WORLD IS BEING MOVED - a fast travel, a Recall, a respawn or a load re-anchors the origin
    // first and stands the player frames later (_teleportToPixel awaits the destination's build), so their feet read in
    // the new frame lay up to a kilometre from where they land: a dungeon there was found, said and saved, unapproached
    if (worldMoveBusy()) return;
    const n = state.worldCoords(player.pos);
    const g = dungeonToFind({ feet: { x: n.x, z: n.z }, list: travelViewFindList(), mid: (d) => d });   // AUDIT OW5 D1: never the plates' capped list
    if (!g) return;
    if (discoverLocation(g.row.mapID, { regionName: maps.getRegionName(g.row.regionIndex), locationName: g.loc.name })) tvSay(dungeonFoundText(g.loc.name), 5);
  }

  return { climbingNow, travelViewCanGo, onTravelViewPick, foeCampKey, onTravelViewMark, travelViewPlaces, travelViewFarPlaces, travelViewDungeons, drawTvDungeonModels, dropTvDungeonModels, travelViewWaypointWalk, travelViewFollowDist, onTravelViewContext, dungeonFindFrame };
}
