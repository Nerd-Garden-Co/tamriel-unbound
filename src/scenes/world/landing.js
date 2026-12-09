// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - landing (tools/world-carve.mjs, WORLD.JS TIDY 3).
// makeLanding(deps) takes the host names the moved text captured, by name, and gives back the definitions world.js binds where they stood.
// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).
import { downProbe, exteriorSurfaces, rayDistanceFor } from '../../player/exteriorSurface.js';
import { partyArrivalBeside } from '../../systems/party/partyArrival.js';
import { isOnFoot } from '../../systems/transport.js';
import { locationArrivalLanding, locationStartMarkers } from '../../world/locationEntrance.js';
import { collectBlockFlats } from '../../world/rmbFlats.js';
import { mapPixelToWorldCoords } from '../../world/streamingWorld.js';
import { getLocationTerrainTileOrigin } from '../../world/terrain/terrainTiles.js';
import { isDeckBucket } from './sailing.js';

export function makeLanding({ built, collider, heightAt, locationIndex, player, playerGroundSample, state, tileSide, tvSeaY }) {
  /** ROAD-B (b3): PlayerMotor.Update's three exterior surface reads,
   *  run together the way DFU runs them (:367-369) - one downward
   *  raycast from the controller centre plus one PlayerTileMapIndex.
   *
   *  The raycast is what stops a ship, a bridge or a levitating player
   *  from swimming while merely ABOVE water (:501-503), and the port's
   *  two surfaces map onto Unity's two straight across: the terrain is
   *  this host's `heightAt` floor (DaggerfallTerrain, no triangles),
   *  and every building and model is a collider mesh bucket (the
   *  StaticGeometry tag, GameObjectHelper.cs:430-435).
   *
   *  playerGroundTile above is the tilemap half and already carries
   *  the floating origin; it answers null off a built pixel, which
   *  playerTileMapIndex reads as DFU's -1. */
  const _SURFACE_DOWN = [0, -1, 0];

  const exteriorSurfaceNow = () => {
    const cy = player.pos[1] + player.height / 2;   // transform.position on a CharacterController
    const rayDistance = rayDistanceFor(isOnFoot(player.transportMode));
    const _ground = playerGroundSample();
    const _down = collider.raycastHit([player.pos[0], cy, player.pos[2]], _SURFACE_DOWN, rayDistance * 2);
    const surf = exteriorSurfaces({
      inside: false,
      rawTile: _ground?.tile ?? null,
      feet: _ground?.feet ?? null,   // the player swims where the surface is drawn under the feet
      waterWalking: !!player.waterWalking,   // PlayerEntity.IsWaterWalking (:590)
      probe: downProbe({
        centreY: cy,
        terrainY: heightAt(player.pos[0], player.pos[2], true),   // DW-D: GetOnExteriorGroundMethod wants a DaggerfallTerrain - never the carved sea's floor (and the mod gates the terrain collider off over it)
        meshDist: _down.dist,
        rayDistance,
      }),
    });
    // the model the feet stand on is a hull - a boat's or a sea ship's deck (the footsteps' wooden floor)
    surf.deck = surf.staticGeometry && isDeckBucket(_down.key);
    return surf;
  };

  /** StreamingWorld's RandomStartMarker landing for the location that
   *  stands on a BUILT map pixel, in that pixel's own local frame.
   *
   *  PositionPlayerToLocation (:1437-1467) reads the DFLocation, builds
   *  the location origin DFU builds at :1452-1453 - the tile origin in
   *  world units, y = 2.0f * MeshReader.GlobalScale - and hands the law
   *  the block dimensions plus the location's start markers. buildPixel's
   *  own `locOrigin` is that same vector with the pixel's average height
   *  already in it, so it is preferred whenever the pixel is standing.
   *
   *  The markers are the location's archive-199 record-10 editor flats,
   *  the same flats buildPixel already collects for the exterior NPCs,
   *  read in the LOCATION frame and handed the law with the origin, so
   *  the arithmetic is entirely DFU's.
   *
   *  Null is DFU's "No location found, fail back to terrain origin"
   *  (:1441-1446) - the caller's own default landing stands in for it. */
  function locationLandingFor(px, py, { noMarkers = false, travelStart = null } = {}) {
    const key = `${px},${py}`;
    const dfLoc = locationIndex.get(key);
    if (!dfLoc?.exterior?.exteriorData) return null;
    const b = built.get(key);
    const tilePos = getLocationTerrainTileOrigin(dfLoc);
    const origin = b?.locOrigin
      ? [b.locOrigin[0], b.locOrigin[1], b.locOrigin[2]]
      : [tilePos.x * tileSide, 2.0 * 0.025, tilePos.y * tileSide];
    const startMarkers = b?.locBlocks && !noMarkers
      ? locationStartMarkers(b.locBlocks.map((bl) => ({
        originX: bl.originX, originZ: bl.originZ, flats: collectBlockFlats(bl.dfBlock, 0),
      })))
      : [];
    // The side pick's DirectionFromStartMarker inputs. `worldPos` is LocalPlayerGPS.WorldX/WorldZ as
    // PositionPlayerToLocation reads them (TeleportToMapPixel has already moved the GPS to the destination pixel,
    // StreamingWorld.cs:1084-1086), and `travelStart` is the pair it cached off the departure a line earlier
    // (:1078-1083).
    const at = locationArrivalLanding(dfLoc, {
      origin,
      startMarkers,
      travelStart,
      worldPos: travelStart ? mapPixelToWorldCoords(px, py) : null,
    });
    if (!at) return null;
    // The location frame IS the built pixel's local frame; only the
    // vertical compensation the streamer carries has to be added back.
    return { pos: [at.pos[0], at.pos[1] + state.compensation[1] + 2, at.pos[2]], yaw: at.yaw, grounded: at.grounded,
      edgePos: [at.edge[0], at.edge[1] + state.compensation[1] + 2, at.edge[2]] };   // AUDIT 68 S22: TL2's fallback, on the side `yaw` faces
  }

  /**
   * The teleport core fast travel and the quickload share: destroy every built pixel, re-origin the streamer (its own
   * verbatim ResetStreamingWorld), build the destination pixel, and land the player at the pixel centre, or at an
   * exact local position.
   */
  // how far an ARRIVAL looks for its floor - up and down - against
  // the ten units an ordinary door step uses. A location's flat and the
  // terrain ten units past its edge can differ by far more on a steep site.
  const ARRIVAL_LIFT = 40;

  const ARRIVAL_REACH = 240;

  /** Resolve against the same capsule that will stand on the destination. */
  function partyBesideLanding(w, seat = 0) {
    if (!w) return null;
    const [lx, lz] = state.localFromWorld(w.x, w.z);
    return partyArrivalBeside([lx, w.y + state.compensation[1], lz], collider, seat, tvSeaY() - 0.1);
  }

  // a floor this far ABOVE the raw landing is a roof, not the ground - a step or a doorsill is under a unit; a house is
  // many. The raw stands 2 over the location's flat, so this is 3 over the flat: at 3 over the raw a stall's roof or a
  // garden wall's top up to 5 m passed as ground.
  const OBSTRUCTED_ABOVE = 1;
  return { _SURFACE_DOWN, exteriorSurfaceNow, locationLandingFor, ARRIVAL_LIFT, ARRIVAL_REACH, partyBesideLanding, OBSTRUCTED_ABOVE };
}
