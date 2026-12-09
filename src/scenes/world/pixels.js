// WORLD-HOIST: pure helpers hoisted verbatim out of src/scenes/world.js's bootWorld - pixels (tools/world-hoist.mjs, WORLD.JS TIDY 2).
// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).
import { blockBuildingCount } from '../../systems/talk/talkTopics.js';
import { BUILDING_TYPES as TALK_BUILDING_TYPES } from '../../world/buildingNames.js';
import { ecotoneOwner } from '../../world/ecotone.js';
import { DEFAULT_TERRAIN_SCALE } from '../../world/terrain/terrainSampler.js';
import { wodSiteId } from '../../world/worldOfDaggerfall/wodShared.js';

  const palaceIn = (b) => {
    const list = b.dfBlock?.rmbBlock?.fldHeader?.buildingDataList ?? [];
    const n = Math.min(list.length, blockBuildingCount(b.dfBlock));
    for (let i = 0; i < n; i++) if (list[i]?.buildingType === TALK_BUILDING_TYPES.Palace) return true;
    return false;
  };

  const wodArrivalOf = (list) => ({ keys: new Set(list.map((p) => `${p.px},${p.py}`)), origin: [0, 0, 0], loadAt: null });

  const wodSiteOf = (p, w) => wodSiteId(p.px, p.py, w.oid ?? 'x', w.oidN ?? 0);

  const hitDistance = (hit) => (hit && Number.isFinite(hit.dist) ? hit.dist : null);

  /** AUDIT WATER-NEXT H1: THE TileMap THE BED IS CARVED BY - the one the water draws from: the cap's, where Deep Waters
   *  patched one, else the pixel's own. A tile the cap clipped votes dry, so the bed comes up to its bank at the clip's
   *  edge, where the mod's floor is fitted to the vanilla shore - carved under it, the ground stood metres below the floor
   *  it should meet, and the gap between them was open. */
  function bedBytesOf(p) { return p._dwBytes ?? p.tilemapBytes; }

  /** the ground queue's order - the cap's pixels after the rest (a stable sort: near first within each),
   *  so the renderer swaps to the clip program once a frame, not at every coastal pixel. */
  function dwClipLast(a, b) { return (a._dwBytes ? 1 : 0) - (b._dwBytes ? 1 : 0); }

  /** TERRAIN-SCALE1: the scale a record without its own stamp was written on - the prefab's, before the stamp. */
  const scaleOf = (stamp) => (stamp > 0 ? stamp : DEFAULT_TERRAIN_SCALE);

  /** ECOTONE1: the ground archive that owns a border pixel's pixel-local point (metres) - the climate the ground's border
   *  gives it (world/ecotone.js ecotoneOwner over the pixel's 3x3, `ecoGround`), so a blade grows, and takes its colour,
   *  where the ground under it is drawn from. */
  const borderGround = (p, x, z) => {
    const g = p.ecoGround;
    const [dx, dz] = ecotoneOwner(p.px, p.py, x, z, (ax, az) => g[(az + 1) * 3 + ax + 1]);
    return g[(dz + 1) * 3 + dx + 1];
  };

export { palaceIn, wodArrivalOf, wodSiteOf, hitDistance, bedBytesOf, dwClipLast, scaleOf, borderGround };
