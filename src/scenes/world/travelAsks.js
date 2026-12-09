// WORLD-HOIST: pure helpers hoisted verbatim out of src/scenes/world.js's bootWorld - travelAsks (tools/world-hoist.mjs, WORLD.JS TIDY 2).
// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).
import { hasDiscoveredLocationId } from '../../systems/discovery.js';
import { immersiveTravelLoaded, readImmersiveTravelSettings } from '../../systems/immersiveTravel.js';
import { travelMapPopUpState } from '../../systems/travel/travelMapState.js';
import { mapPixelToWorldCoords } from '../../world/streamingWorld.js';

  /** the mod's settings while it is on, else null - the player's own map's DisableNormalTravel reads them. */
  const immersiveSettingsIfOn = () => (immersiveTravelLoaded() ? readImmersiveTravelSettings() : null);   // AUDIT IT1 W4: loaded for the game

  // AUDIT DEEP T2-3: a journey from the view travels the way the player's own map last said - cautiously, it stops at low
  // health and fatigue as the mod's does (it went reckless always, and never stopped); X-7: its arrival is a line while
  // the view is up, the mod's box once the player has come down
  const tvCautious = () => !!travelMapPopUpState().speedCautious;

  /** A leg's pixel middle, native - the drawn route's point for a leg with no join of its own (routeDrawPoints). */
  const tvLegMid = (p) => { const o = mapPixelToWorldCoords(p.x, p.y); return [o.x + 16384, o.z + 16384]; };

  const tvSeaRig = (b) => ({ sails: b.Sails.length, crewed: !!b.crewed, cargo: b.modifierCargoThreshold });

  /**
   * A moored boat is taken only where the route puts to sea. A boat moored in reach starts the search afloat (`start:
   * 'sea'`), so a trip with no water on the way was begun at its helm (boarded, landed at once and packed, a crewed
   * ship left moored, the bar saying "by sea") before the walk began. A plan whose steps never sail is planned again
   * on land (`replan`), and that one taken when there is one: the boat left where it lies. Null: keep the plan as it
   * is.
   */
  function tvMooredDry(means, plan, replan) {
    if (means?.how !== 'moored' || !plan || plan.kinds.includes('sea')) return null;
    return replan();
  }

  /** The planner's ask: where the traveller starts, whether a landfall packs the boat, where the journey ends. */
  const tvSeaAsk = (means, goal) => (means ? { start: means.start, again: means.again, goal } : null);

  /** AUDIT OW3 D1: what the spawned feature has told the player of a spawn - its pixel's line (announceNearbySpawns, this
   *  session), or the pixel entry's filing in the store (syncTopics' discoverLocation, the same crossing, saved): the
   *  store's is its name too. Nothing else - a spawn not yet said is not marked (that feature never says one next door). */
  const tvSpawnFound = (s) => hasDiscoveredLocationId(s.loc.mapTableData.mapId);

export { immersiveSettingsIfOn, tvCautious, tvLegMid, tvSeaRig, tvMooredDry, tvSeaAsk, tvSpawnFound };
