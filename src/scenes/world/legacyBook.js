// WORLD-HOIST: pure helpers hoisted verbatim out of src/scenes/world.js's bootWorld - legacyBook (tools/world-hoist.mjs, WORLD.JS TIDY 2).
// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).
import { playerEntity } from '../../characters/playerEntity.js';
import { fleetBook } from '../../systems/fleet.js';
import { dateFromClassicMinutes, monthNames } from '../../systems/gameDate.js';
import { identityLine } from '../../ui/familyPages.js';

  // and the Fleet's book - HOLDINGS took a ship's deed out of the pack into it, so a ship laid up there
  // stopped counting, and a bank cabin auto-linked to the one ship afloat as if she were the only one of her size
  const legacyCabinItems = () => [...(playerEntity.items ?? []), ...(playerEntity.wagonItems ?? []), ...fleetBook()];

  const legacyIdentity = (p) => identityLine(p);   // AUDIT LEGACY III A12/F4/U6: the Family tab's own line - one wed in has no career of this house's (every spouse met read "Mage")

  /** A classic minute as the calendar says it: "14 Last Seed, 3E 405". */
  function legacyDateText(minutes) {
    const d = dateFromClassicMinutes(Math.max(0, Math.floor(minutes)));
    return `${d.day + 1} ${monthNames()[d.month]}, 3E ${d.year}`;
  }

  /** LEGACY4 + AUDIT LEGACY H1: whether `h` (legacyHere) stands in the dungeon a remains' `place` names - by its location
   *  AND the pixel it stands on (AUDIT FB1013d O1: a MADE dungeon is no table row - a spawn, a hall, the Arena's floor,
   *  the Hour and the Court are each locationIndex -1 of their region, so the body stood in every spawn of the fallen's
   *  region; inside, the GPS is the dungeon's own pixel - Ocean Holes' abyss its template's - as the map ring reads it)
   *  AND, where the row kept them, its own key and the size it was built at (AUDIT FB1013d B1: the Undercroft is its
   *  city's row on its city's pixel, Castle Daggerfall's; another size is another layout). A row from before keeps the
   *  row and the pixel. */
  const legacyInDungeonOf = (h, place) => h.mode === 'dungeon' && !!place?.dungeon && h.pixel?.x === place.pixel?.x && h.pixel?.y === place.pixel?.y && h.dungeon?.regionIndex === place.dungeon.regionIndex && h.dungeon?.locationIndex === place.dungeon.locationIndex && (place.dungeon.key == null || h.dungeon?.key === place.dungeon.key) && (place.dungeon.size == null || h.dungeon?.size === place.dungeon.size);

  /** AUDIT LEGACY: what the one played keeps - the pack, the wagon and the Materials Bag. */
  const legacyCarried = () => [...(playerEntity.items ?? []), ...(playerEntity.wagonItems ?? []), ...(playerEntity.bagItems ?? [])];

export { legacyCabinItems, legacyIdentity, legacyDateText, legacyInDungeonOf, legacyCarried };
