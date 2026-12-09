// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - navalDeck (tools/world-carve.mjs, WORLD.JS TIDY 3).
// makeNavalDeck(deps) takes the host names the moved text captured, by name, and gives back the definitions world.js binds where they stood.
// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).
import { DECK_HEADROOM, mainLevel } from '../../systems/naval/navalDeck.js';
import { raycastColliders } from '../../world/prefabColliders.js';
import { hullBoxOf as navalHullBoxOf } from '../naval/navalHost.js';
import { navalDeckToWorld, navalWorldToDeck } from './sailing.js';

export function makeNavalDeck({ csa, csaColliderMesh, tvSeaY }) {
  /** Where a boat's deck is walkable: `n` standing spots from rays down onto its own colliders, spread along and across
   *  her, each [feet, yaw] facing her centre - the boarding's musters and a player set over her rail. */
  /** AUDIT NAV1 (B10): a deck spot is held while a body's capsule stands within this of it (m, questFoeHost.js
   *  entityOccupancy's own radius beside the capsule's). */
  const NAVAL_DECK_BODY_R = 0.45;

  /** LIVING CREW: a party's gap along a rail (m) - a body and a blade's room. */
  const NAVAL_RAIL_GAP = 1.3;

  function navalDeckSpots(boat, n = 8) {
    if (!boat?.GameObject) return [];
    // spread across her walkable deck (systems/naval/navalDeck.js) - never her outer bow, her lower deck or her
    // hold, as the box's blind rays stood them - each set down on her live colliders where she lies (her swell, her list)
    const deck = boat.MeshObject && csa.deckOf?.(boat.hull, boat.variant ?? 0);
    if (deck?.count) {
      const mid = deck.nearest(0, 0);
      const out = [];
      for (const at of deck.spots(n, mainLevel(deck))) {   // GALLEON: her main deck's - her castle up its flights her walk's, never a muster's
        const w = navalDeckToWorld(boat, at);
        const hit = raycastColliders(boat.GameObject, [w[0], w[1] + DECK_HEADROOM - 0.1, w[2]], [0, -1, 0], DECK_HEADROOM + 2.9, { triggers: false, geometry: csaColliderMesh });   // AUDIT NAV2 F33: from under the headroom her deck keeps (navalDeckPoint's)
        const c = mid ? navalDeckToWorld(boat, mid) : w;
        out.push([[w[0], (hit ? hit.point[1] : w[1]) + 0.05, w[2]], Math.atan2(c[0] - w[0], c[2] - w[2])]);
      }
      return out;
    }
    const box = navalHullBoxOf(boat, csa.models);
    if (!box) return [];
    const out = [];
    const cols = Math.max(2, Math.ceil(Math.sqrt(n * 3))), rows = Math.max(2, Math.ceil(n / cols) + 1);
    for (let i = 0; i < cols && out.length < n * 2; i++) {
      for (let j = 0; j < rows; j++) {
        const u = (i + 0.5) / cols * 2 - 1, v = (j + 0.5) / rows * 2 - 1;
        const x = box.c[0] + box.az[0] * u * box.h[2] * 0.8 + box.ax[0] * v * box.h[0] * 0.6;
        const z = box.c[2] + box.az[2] * u * box.h[2] * 0.8 + box.ax[2] * v * box.h[0] * 0.6;
        const top = box.c[1] + box.h[1] + 6;
        const hit = raycastColliders(boat.GameObject, [x, top, z], [0, -1, 0], box.h[1] * 2 + 12, { triggers: false, geometry: csaColliderMesh });
        if (!hit || hit.point[1] < tvSeaY() + 0.2) continue;   // the sea, not her deck
        out.push([[hit.point[0], hit.point[1] + 0.05, hit.point[2]], Math.atan2(box.c[0] - x, box.c[2] - z)]);
      }
    }
    // spread: every other spot first, so a short muster stands along the whole deck
    return [...out.filter((_, k) => k % 2 === 0), ...out.filter((_, k) => k % 2 === 1)].slice(0, n);
  }

  /** LIVING CREW (seamless boarding): a deck point of hers set down on her live colliders where she lies, facing her
   *  middle - `[feet, yaw]` (navalDeckSpots' own). AUDIT NAV2 F33: the ray starts under the headroom her deck keeps
   *  over every cell (DECK_HEADROOM), and reaches as far under it as it did - from 3 m up it met what stands over her
   *  deck higher than a head, and set 26 of the Carrack's 515 cells' points 2.1-2.7 m up on her bow structure (her
   *  musters and her landings there), the Large Galley's corners on her stern tent. */
  function navalDeckPoint(boat, deck, at) {
    const w = navalDeckToWorld(boat, at);
    const hit = raycastColliders(boat.GameObject, [w[0], w[1] + DECK_HEADROOM - 0.1, w[2]], [0, -1, 0], DECK_HEADROOM + 2.9, { triggers: false, geometry: csaColliderMesh });
    const c = navalDeckToWorld(boat, deck.nearest(0, 0));
    return [[w[0], (hit ? hit.point[1] : w[1]) + 0.05, w[2]], Math.atan2(c[0] - w[0], c[2] - w[2])];
  }

  /** Where a boarder lands on her deck: her MAIN deck's point nearest `feet` (AUDIT GN-D2, navalDeck.js `land`) - over
   *  her rail across from where he stood, never her middle a haul's length off - facing her middle; null with no deck. */
  function navalDeckLanding(boat, feet) {
    const deck = boat?.MeshObject && csa.deckOf?.(boat.hull, boat.variant ?? 0);
    if (!deck?.count || !feet) return null;
    const local = navalWorldToDeck(boat, feet);
    return navalDeckPoint(boat, deck, deck.land(local[0], local[2], local[1]));
  }

  /** `n` points along her rail on the side `toward` lies, spread fore and aft round the point across from it - where a
   *  party comes over, or my hands land - each facing her middle. AUDIT NAV2 F32: A CELL A POINT - her rail's point past
   *  her stem or her stern is her end row's (deck.rail clamps onto it), so a short rail answered one cell again and
   *  again and stood bodies on one another; fewer than `n` where her rail is short. */
  function navalRailSpots(boat, toward, n) {
    const deck = boat?.MeshObject && csa.deckOf?.(boat.hull, boat.variant ?? 0);
    if (!deck?.count || !toward || !(n >= 1)) return [];
    const t = navalWorldToDeck(boat, toward), side = t[0] >= 0 ? 1 : -1, k = Math.floor(n), out = [], taken = new Set();
    for (let i = 0; i < k; i++) {
      const at = deck.rail(side, t[2] + (i - (k - 1) / 2) * NAVAL_RAIL_GAP, undefined, mainLevel(deck)), cell = `${at[0]},${at[2]}`;   // her MAIN deck's rail, as her muster's (abeam the new galleon's castle all eight stood on her flights and her roof)
      if (taken.has(cell)) continue;
      taken.add(cell);
      out.push(navalDeckPoint(boat, deck, at));
    }
    return out;
  }
  return { NAVAL_DECK_BODY_R, NAVAL_RAIL_GAP, navalDeckSpots, navalDeckPoint, navalDeckLanding, navalRailSpots };
}
