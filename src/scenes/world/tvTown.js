// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - tvTown (tools/world-carve.mjs, WORLD.JS TIDY 3).
// makeTvTown(deps) takes the host names the moved text captured, by name, and gives back the definitions world.js binds where they stood.
// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).
import { LOCATION_TYPES } from '../../formats/mapsFile.js';
import { locationRectsOf, ringPassPoints } from '../../systems/travel/travelOptions.js';
import { travelPathUsesRoads } from '../../systems/travel/travelPathMode.js';
import { hasCustomLocationPosition } from '../../world/locationLayout.js';
import { mapPixelToWorldCoords } from '../../world/streamingWorld.js';
import { setLocationTiles } from '../../world/terrain/terrainTiles.js';

export function makeTvTown({ _locationToBuild, blocks, built, maps, tvRouteGround }) {
  /**
   * A route whose first step is a road's (or a track's) is joined first at the nearest point of that first run, never
   * walked beside it to its far end (routes should not appear to travel alongside the road).
   */
  // the planner walks the pixel grid (diagonal, then straight), so a FREE journey bent at a pixel middle
  // on the way - toward the road or a place - though the way ahead was clear. In FREE mode an all-open route is pulled
  // taut: each stretch jumps to the farthest pixel the line of sight reaches without water or a blocked (mountain) step.
  function tvFreePull(plan, roads = false) {
    if (roads || travelPathUsesRoads() || !plan?.pixels || plan.pixels.length < 3 || plan.kinds?.some((k) => k !== 'open')) return plan;
    const g = tvRouteGround();
    const line = (a, b) => {   // 8-connected pixels a -> b (Bresenham)
      const out = [a]; let x = a.x, y = a.y;
      const dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y), sx = a.x < b.x ? 1 : -1, sy = a.y < b.y ? 1 : -1;
      let err = dx - dy;
      while (x !== b.x || y !== b.y) {
        const e2 = 2 * err;
        if (e2 > -dy) { err -= dy; x += sx; }
        if (e2 < dx) { err += dx; y += sy; }
        out.push({ x, y });
      }
      return out;
    };
    const clear = (a, b) => {
      const pts = line(a, b);
      for (let i = 1; i < pts.length; i++) {
        if (g.isWater(pts[i].x, pts[i].y)) return false;
        if (g.openBlocked(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y, i === 1 && g.peakAt(a.x, a.y))) return false;
      }
      return true;
    };
    const px = plan.pixels, keep = [px[0]];
    let i = 0;
    while (i < px.length - 1) {
      let j = px.length - 1;
      while (j > i + 1 && !clear(px[i], px[j])) j--;
      keep.push(px[j]);
      i = j;
    }
    return keep.length >= px.length ? plan : { ...plan, pixels: keep, kinds: keep.slice(1).map(() => 'open') };
  }

  /** (Nerd-Garden-Co: "Pathing doesnt follow the road around cities"): a location's rects - Travel Options'
   *  own (locationRectsOf: the town and its border ring), native - from the tile rect the pixel's build stamps
   *  (setLocationTiles over the location's own blocks), so a town a route passes far ahead of the streamed terrain has
   *  its ring too; the built pixel's own rect where it stands. Null for a pixel with no location, or none on the ground.
   *  Kept per pixel, and asked again when the pixel's location changes (a spawned dungeon's stand). */
  const _tvTownRects = new Map();

  function tvTownRects(x, y) {
    const key = `${x},${y}`;
    const loc = _locationToBuild(x, y) || null;
    const had = _tvTownRects.get(key);
    if (had && had.loc === loc) return had.rects;
    let rects = null;
    if (loc?.exterior?.exteriorData && loc.mapTableData) {
      const r = built.get(key)?.locationRect ?? setLocationTiles(loc, maps, blocks, new Uint8Array(128 * 128));
      if (r && Number.isFinite(r.xMin + r.xMax + r.yMin + r.yMax)) {
        const o = mapPixelToWorldCoords(x, y);
        rects = locationRectsOf(o.x, o.z, { x: r.xMin, y: r.yMin, width: r.xMax - r.xMin, height: r.yMax - r.yMin }, loc.mapTableData.locationType === LOCATION_TYPES.TownCity, hasCustomLocationPosition(loc));
      }
    }
    _tvTownRects.set(key, { loc, rects });
    return rects;
  }

  /** the points of a location's border ring a route through pixel (x, y) walks - in on the side it comes
   *  from, round, out on the side it leaves by (travelOptions.js ringPassPoints) - or null where the pixel holds none. */
  function tvRingAt(x, y, from, to) {
    const r = tvTownRects(x, y);
    if (!r) return null;
    const o = mapPixelToWorldCoords(x, y);
    return ringPassPoints(r.locationRect, r.locationBorderRect, from, to, { x: o.x + 16384, z: o.z + 16384 });
  }
  return { tvFreePull, _tvTownRects, tvTownRects, tvRingAt };
}
