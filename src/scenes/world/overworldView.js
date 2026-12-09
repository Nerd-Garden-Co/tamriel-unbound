// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the frame's light pool and its culls (the yards, the ship flats), the travel view's gate and where it reads, its ground, the places it plates, the carriages and seats, the isles past the Veil (the world.js split, WORLD-SPLIT section 3).
// createOverworldView(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
import { wodLightColors } from '../../world/worldOfDaggerfall/worldOfDaggerfall.js';
import { WATER_BYTE } from '../../world/roadsProducer.js';
import { capFadePairs, nearestLights, rangesFor } from '../../world/city/cityLights.js';
import { adoptLight } from '../../render/lightId.js';
import { multiply } from '../../world/mat4.js';
import { aabbOutside } from '../../render/frustum.js';
import { batchSphere, batchVisible, spherePlanes } from '../../render/bounds.js';
import { ringHeight } from '../../render/farRing.js';
import { checkLocationDiscovered as travelCheckDiscovered } from '../../ui/travel/travelMapWindow.js';
import { locationSummaryAt as travelLocationSummaryAt } from '../../systems/map/mapDirectory.js';
import { immersiveTravelLoaded } from '../../systems/immersiveTravel.js';
import { ETHER_SEA_NAME, inEther } from '../../world/ethericSea.js';
import { etherPlaceIsle } from '../../world/etherPlaces.js';
import { cliffFadeAt } from '../../world/landforms.js';
import { TRAVEL_VIEW_TEXT, travelViewLine } from '../travelView.js';
import { CURTAIN_FOOT_MARGIN_M } from '../../render/rainCurtains.js';
import { locationWorldRect, worldCoordToMapPixel } from '../../world/streamingWorld.js';
import { CULL_DETAIL_PX } from '../comeSailAway/comeSailAwayPool.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { seatAtMapId } from '../../systems/town/townSeats.js';
import { seatTipOf } from '../../net/townSeatLaw.js';
import { hasCarriageGate } from '../../world/immersiveTravelGates.js';
import { wildHallAt } from '../../systems/wild/wildDungeons.js';
import { spawnedHallMapId } from '../../net/wire.js';
import { discoveryGeneration, hasDiscoveredLocationId } from '../../systems/discovery.js';
import { DECOR_DRAW, decorCullVerdict } from '../decor/decorRoom.js';

export function createOverworldView(cx) {
  const { CITY_LIGHT_COLOR_F32, _inAnyLocationRect, built, cam, captainLedger, deepWaters, dwPlayer, etherPlaceClone, etherSea, heightAt, landform, locationIndex, mapDict, maps, params, player, playerTravelPixel, renderer, seatBook, seatHere, state, townSeats, tvSeaY, walkMode, wildActiveNow, wildHallStand } = cx;

  const snowOutside = (box, x, y, z) => aabbOutside(cx._planes, box, x, y, z);   // SNOWFALL1 (AUDIT ENVIRONS G6): a blanket tile's bounds against the frame's frustum

  // (the owner: "prob caused by placed objects by players"): A YARD'S PIECE IS CULLED AS THE
  // TOWN'S OWN MODELS ARE - the pixel walk's law (EV3 and SHADOW-REACH): off screen and out of every shadow's reach,
  // nothing; off screen in a shadow's reach, the maps alone. Every piece of every yard within YARD_DRAW_M was a draw a
  // frame, behind the eye or not, and a caster every shadow walk asked - sixty a home, and a town of furnished yards.
  // The yards draw before the walk makes `_planes`, so their test makes its own planes from the frame's matrices (kept
  // for the tap ray before the draw), once a frame: the same `spherePlanes` over the same product. AUDIT PERF-YARD 3:
  // keyed on the view matrix itself, which every frame mints anew (lookAt, the shake's) - not on the frame's timestamp,
  // which two frames share under a coarsened clock (a turn on the second frame culled by the first frame's planes).
  // (Nerd-Garden-Co: "For carts, wagons, etc, we need culling"): the same pass's carts and wagons - mine,
  // the other players', the road's teams, the cart - and the camps' and the hideouts' tents are asked this same test.
  const _yardPlanes = new Float32Array(24), _yardPv = new Float32Array(16);
  let _yardPlanesOf = null;
  function yardCull(box) {
    if (!cx.cullOn || !cx._lastProj || !cx._lastView) return DECOR_DRAW;
    if (_yardPlanesOf !== cx._lastView) { spherePlanes(multiply(cx._lastProj, cx._lastView, _yardPv), _yardPlanes); _yardPlanesOf = cx._lastView; }
    return decorCullVerdict(_yardPlanes, box, _yardReach);
  }
  const _yardReach = (box) => renderer.shadowReach(box);

  const _wodLitCount = () => {
    let m = 0;
    for (const p of built.values()) m += p.wodLights?.length ?? 0;
    return m;
  };
  /** Refill the pool from `from` with the mod's lights under the live
   *  translation; answers the new live length. */
  const _wodFill = (from) => {
    let n = from;
    for (const p of built.values()) {
      if (!p.wodLights?.length) continue;
      const t = state.pixelTranslation(p.px, p.py, cx._lightT);
      for (const l of p.wodLights) {
        const e = cx._sceneLights[n] ?? (cx._sceneLights[n] = { x: 0, y: 0, z: 0 });
        e.x = l.x + t[0]; e.y = l.y + t[1]; e.z = l.z + t[2]; e.wodRange = l.range; e.wodColor = l.color;
        adoptLight(e, l);   // LIGHT-ID: the pool's entry is this light's this frame (the pool refills in `built`'s order)
        n++;
      }
    }
    return n;
  };
  /** AUDIT PRE-MERGE 0928 R2: the boats' lit lanterns into the pool after the mod's lights, each with its own range and
   *  colour (the fields _wodSelect reads past the lanterns) - ranked with the street's, as indoors; answers the new length. */
  const _csaFill = (from, lights) => {
    let n = from;
    for (const l of lights) {
      const e = cx._sceneLights[n] ?? (cx._sceneLights[n] = { x: 0, y: 0, z: 0 });
      e.x = l.x; e.y = l.y; e.z = l.z; e.wodRange = l.range; e.wodColor = l.color;
      adoptLight(e, l);   // LIGHT-ID: and a boat's lantern its own, as she sails
      n++;
    }
    return n;
  };
  /** The lanterns (pool [0, lanterns), the animator's ranges and the
   *  shared colour) and the mod's lights (after them, their own ranges and
   *  colours) through the one nearest-N selection, with its colour arm. */
  const _wodSelect = (lanterns, total) => {
    cx._litRanges = rangesFor(cx._litRanges, total);   // LA-LIGHTS1: the lanterns' ranges are in [0, lanterns) already, each its own animator slot's
    for (let i = lanterns; i < total; i++) cx._litRanges[i] = cx._sceneLights[i].wodRange;
    // F4: on the lane, one light past the cap, for its fade - the mod's town popped its lanterns as the base did
    return nearestLights(cx._sceneLights, cam.pos, renderer.maxPointLights + (renderer.lightingLane ? 1 : 0), cx._litRanges, (l, i) => (i < lanterns ? CITY_LIGHT_COLOR_F32 : l.wodColor), 0, total);
  };
  /** The composed set onto the per-light colour channel: whatever
   *  withPlayerLights prepended wears the shared colour, the selection its own.
   *  F4: and on the lane each of the selection's lights its share of the cap's fade (capFadePairs). */
  const _wodSetLights = (data, sel) => {
    const lead = data.length / 4 - sel.data.length / 4;
    const colors = wodLightColors(data.length / 4, lead, sel.colors, CITY_LIGHT_COLOR_F32);
    renderer.setPointLights(data, CITY_LIGHT_COLOR_F32, (renderer.lightingLane && capFadePairs(data, lead, cam.pos, renderer.maxPointLights, colors)) || colors);
  };
  /**
   * PERF-ON2 / PERF-CROWD: is this billboard batch outside the frame?
   *
   * ONE test for every batch the host submits by hand - the peers, and
   * the whole live crowd (townspeople, the watch, the foes, the ground
   * piles, the blow effects, the dropped torches, the camps). The world's
   * OWN flats have had this since EV3; these lists never did, so a
   * townsman behind the camera was a draw, two texture binds and its
   * uniforms every frame, and a town is full of them.
   *
   * GHOST1: THE TEST IS `batchVisible`, not a copy of it. The batch's own
   * sphere, lifted half a height for the bottom anchor, with the whole
   * argument for the lift written where it lives (render/bounds.js). This
   * host and the billboard pass each hand-rolled that lift while the
   * shadow replay and the air pass's emitters - the other readers of the
   * same sphere - had none, so the passes disagreed about the same sprite
   * and a culled flat kept its bloom. A ghost campfire.
   *
   * A batch with no bounds is always drawn, as `batchVisible` has it.
   */
  const billboardOutside = (b) => !batchVisible(cx._planes, b);
  /** SHIP-FLATS (FIELD BUGS #7, "Sometimes performance issues when looking at AI ships"): the boats' and the
   *  sea's ships' flats - a galley's fifty, her lanterns half of them, the crews' - went to the billboard pass from every
   *  ship out to 1.9 km, three GL calls a flat, where her hull's own meshes are left undrawn under a pixel (AUDIT NAV1's
   *  CULL_DETAIL_PX). The flats take the hull's law: a flat whose sphere is under a pixel across, at the drawing
   *  buffer's height from this frame's eye, is not drawn. */
  const _shipFlatSphere = new Float64Array(4);
  function pushSeenShipFlats(list, out) {
    const P = renderer._proj, eye = renderer._camPos;
    const pxPerM = P ? P[5] * (renderer.gl?.drawingBufferHeight ?? 0) / 2 : 0;   // a metre's pixels a metre off
    for (const b of list) {
      const sp = pxPerM > 0 ? batchSphere(b, _shipFlatSphere) : null;
      if (sp && sp[3] > 0 && 2 * sp[3] * pxPerM < CULL_DETAIL_PX * Math.hypot(sp[0] - eye[0], sp[1] - eye[1], sp[2] - eye[2])) continue;   // under a pixel
      out.push(b);
    }
  }

  // (Nerd-Garden-Co: "When opening the map, there should be a toggle to go to
  // the overworld style map ... Every detail like weather patterns, should be 1:1 in this mode"): THE TRAVEL VIEW. A
  // render eye lifted under the clouds over the traveller - `cam.pos` stays on their head, so the grid streams, the
  // weather is read and the rain falls where they stand - with the input it owns while up and every way out
  // (scenes/travelView.js). This host alone: THE FOUR HOSTS RULE's record is that file's header.
  const travelViewAllowed = () => {

    if (params.has('fly') || !walkMode || !cx.playerSpawned) return { ok: false };
    if ((cx.modes?.mode ?? 'exterior') !== 'exterior') return { ok: false, why: TRAVEL_VIEW_TEXT.indoors };
    if (!((playerEntity.health ?? 0) > 0)) return { ok: false };
    if (dwPlayer?.submerged) return { ok: false, why: TRAVEL_VIEW_TEXT.underwater };
    return { ok: true };
  };
  const travelViewWhere = () => {
    const px = playerTravelPixel();
    const region = (etherSea && inEther(px.x, px.y) ? ETHER_SEA_NAME : maps.getRegionName(maps.getRegionIndexAt(px.x, px.y))) || '';   // the sea's own name past the Veil
    const loc = locationIndex.get(`${px.x},${px.y}`);
    const inside = loc?.name && _inAnyLocationRect(walkMode ? player.pos : cam.pos);
    return travelViewLine({ place: inside ? loc.name : null, near: !inside && loc?.name ? loc.name : null, region });
  };

  const tvQuiet = () => !!cx.travelView?.active;

  // (tvPlates - the known places about the traveller - is hoisted beside `travelView`: a load clears it, BOOT-TDZ)
  const tvSceneOf = (nx, nz, lift = 0) => {
    const [x, z] = state.localFromWorld(nx, nz);
    const h = heightAt(x, z);
    if (Number.isFinite(h)) return [x, h + lift, z];
    // TV3: past the built grid, the far ring's own macro height for the pixel (render/farRing.js ringHeight) - the
    // ground the view shows out there - under the grid's current compensation
    const px = worldCoordToMapPixel(nx, nz);
    // AUDIT CAPTAIN'S SEA G5: past the map the ground the ring reads there (the continent's, the Eltheric Ocean's) - an isle's
    // plate stood at the sea's height under its silhouette
    const ground = (px.x >= 0 && px.y >= 0 && px.x < 1000 && px.y < 500) || !!cx.woods.isTamrielGround || !!cx.woods.etherLaw?.(px.x, px.y);
    const byte = ground ? cx.woods.getHeightMapValue(px.x, px.y) : 0;
    const fade = landform && ground ? cliffFadeAt((bx, by) => cx.woods.getHeightMapValue(bx, by), px.x, px.y) : 1;   // AUDIT LANDFORMS II I1: faded beside the sea, as the ring is
    return [x, ringHeight(byte, !!landform, fade) + state.pixelTranslation(px.x, px.y)[1] + lift, z];   // LANDFORM1: the raised massif
  };
  /** (AUDIT TV D3): the land's height at a scene point - the built grid's, the far ring's past it. */
  // AUDIT DEEP R-4: on the SEA, its surface (and the margin with it - the sea is flat and known): the seabed Deep Waters
  // carves under clear water is no floor for a veil, whose foot the surface (no depth written) never cuts
  // (tvSeaY, the sea's surface, stands beside `state` - FIELD BUGS UNSTUCK-OUT's audit: the boot's load reads it)
  const tvGroundAt = (x, z) => {
    const n = state.worldCoords([x, 0, z]);
    const g = tvSceneOf(n.x, n.z)[1];
    if (!deepWaters) return g;
    // AUDIT DEEP2 D4: at EVERY point, not in sea pixels alone - a storm over a coast took a beach sample, and a carved cell
    // in a land pixel answered the seabed, so the veil hung down to it through a surface that writes no depth; nothing
    // but the seabed lies under the sea, and land over it cuts the veil by its own depth
    return Math.max(g, tvSeaY() + CURTAIN_FOOT_MARGIN_M);
  };
  /** (FIELD BUGS): a town with a carriage at its gate, by its map id - while Immersive Travel is
   *  loaded (online it is always). Kept per id until the location index moves (a spawn stood or taken back). */
  const _carriageOf = new Map();
  let _carriageGen = -1;
  const carriageTown = (mapId) => {
    if (!immersiveTravelLoaded() || !Number.isFinite(mapId)) return false;
    if (_carriageGen !== cx._locIndexGen) { _carriageOf.clear(); _carriageGen = cx._locIndexGen; }
    const id = mapId & 0xfffff;
    let on = _carriageOf.get(id);
    if (on === undefined) { on = hasCarriageGate(locationIndex.get(`${id % 1000},${Math.floor(id / 1000)}`)); _carriageOf.set(id, on); }
    return on;
  };
  /** (FIELD BUGS): a town that can be taken - its card for the Overworld's hover (who holds it,
   *  this week's battle), or null; while the seats are open (seatHere). */
  const _seatTipFns = new Map();
  /** ...as a function the readout asks only of the plate under the pointer (one kept a town), or null for no seat. */
  const seatTipAt = (mapId) => {
    if (seatBook?.open !== true || !seatAtMapId(townSeats, mapId)) return null;
    let f = _seatTipFns.get(mapId);
    if (!f) _seatTipFns.set(mapId, (f = () => seatTipOf(seatHere(mapId))));
    return f;
  };
  // The isles' places on the overworld, so the player can zoom out into the overworld as in the Iliac Bay for easy
  // travel. Past the Veil no place is a row of the Bay's dictionary: an isle's town or ruin is its own
  // (world/etherPlaces.js), the index's once its pixel has built, else its clone, marked and never stood
  // (etherPlaceClone). Known as the Eltheric knows a place: its isle on the captain's charts (etherHost.js `sight`
  // within three pixels, a harbourmaster's chart, a corsair's papers: the chart's own isles), or the place found.
  const tvEtherPlace = (px, py) => { const isle = etherPlaceIsle(px, py); return isle ? (locationIndex.get(`${px},${py}`) ?? etherPlaceClone(isle)) : null; };
  const tvEtherKnown = (loc) => captainLedger.isCharted(loc.ether) || hasDiscoveredLocationId(loc.mapTableData.mapId);
  /** AUDIT ETHER-OW C2-2: WHAT IS KNOWN, as the Overworld's lists key it - DFU's finds and the captain's charts: an isle
   *  charted by sight, a harbourmaster's chart or a corsair's papers is a plate at once, never a pixel later. */
  const tvKnownGen = () => `${discoveryGeneration()}:${captainLedger.chartedCount()}`;
  const tvPlaceSummary = (px, py) => {
    // ETHER-OW: past the Veil, an isle's place - known, it is its own summary (HALL-JOURNEY's way), its region the isles'
    if (etherSea && inEther(px, py)) {
      const loc = tvEtherPlace(px, py);
      return loc && tvEtherKnown(loc) ? { pixel: { x: px, y: py }, name: loc.name, mapId: loc.mapTableData.mapId, regionIndex: loc.regionIndex, locationIndex: loc.locationIndex, loc } : null;
    }
    // A zone hall is no row of the map's dictionary (it is spawned, by the day): it is its own summary, always known,
    // so the Overworld walks to its door as to any place's. (Begin journey did nothing for one.)
    const hall = wildHallAt(wildActiveNow(), px, py) ? wildHallStand(px, py) : null;
    if (hall) return { pixel: { x: px, y: py }, name: hall.name, mapId: spawnedHallMapId(px, py), regionIndex: maps.getRegionIndexAt(px, py), locationIndex: -1, loc: hall };
    const loc = locationIndex.get(`${px},${py}`);
    const row = loc?.name ? travelLocationSummaryAt(mapDict, px, py) : null;
    if (!row || !travelCheckDiscovered(row)) return null;   // DFU's own law: an undiscovered place has no name to go to
    return { pixel: { x: px, y: py }, name: loc.name, mapId: row.mapID, regionIndex: row.regionIndex, locationIndex: row.mapIndex, loc };
  };
  const tvPlaceRect = (summary) => {
    const r = locationWorldRect(summary.loc, summary.pixel.x, summary.pixel.y);
    return { minX: r.minX - cx.TV_PLACE_GROW, maxX: r.maxX + cx.TV_PLACE_GROW, minZ: r.minZ - cx.TV_PLACE_GROW, maxZ: r.maxZ + cx.TV_PLACE_GROW, cx: (r.minX + r.maxX) / 2, cz: (r.minZ + r.maxZ) / 2 };
  };
  // off the map is the sea where the world streams nothing there (DFU's empty edge), and the ground's own
  // bytes where TAMRIEL2 streams the land beyond the Bay - `woods` is its composed reader then, the sea past the frame
  const tvWater = (px, py) => (!cx.woods.isTamrielGround && !cx.woods.etherLaw?.(px, py) && (px < 0 || py < 0 || px >= 1000 || py >= 500)) || cx.woods.getHeightMapValue(px, py) <= WATER_BYTE;   // AUDIT CAPTAIN'S SEA G5: the Eltheric Ocean's isles land, whatever the continent's switch says
  /** The trip is over when Travel Options no longer walks it - arrived, stopped, or replaced by a journey of its own. */
  const tvTripLive = () => !!cx.tvTrip.plan && !!cx.travelOptions?.route && cx.travelOptions.route === cx.tvTrip.plan.route;

  return { snowOutside, yardCull, _wodLitCount, _wodFill, _csaFill, _wodSelect, _wodSetLights, billboardOutside, pushSeenShipFlats, travelViewAllowed, travelViewWhere, tvQuiet, tvSceneOf, tvGroundAt, carriageTown, seatTipAt, tvEtherPlace, tvKnownGen, tvPlaceSummary, tvPlaceRect, tvWater, tvTripLive };
}
