// @ts-check
// the lair a start stood this character in, by start key and map pixel, kept in DFU's per-mod save
// slot so a quest parsed after a reload (the _TUTOR_TUO guide's stands, a _START<XX>'s `_lair_`) resolves the same
// dungeon. A host records BEFORE the start's quests parse: a Place resolves once, and one that pended stays pending.
// No host in this tree stands a province's lair yet (the land past the Bay's starts host went with that land), so a
// province's Place pends until one records; the Bay's resolves by DFU's own row and never asks here.
import { registerModSaveData } from '../systems/modSaveData.js';
import { startByKey } from '../systems/starts/starts.js';

export const START_SITE_VENDOR = 'TUOStarts';

/** A kept record: `{ [startKey]: { px, py } }`, each pixel an integer pair; anything else is none. */
export function sanitizeStartSites(data) {
  const out = {};
  for (const [key, at] of Object.entries(data && typeof data === 'object' ? data : {})) {
    if (startByKey(key)?.site && Number.isInteger(at?.px) && Number.isInteger(at?.py)) out[key] = { px: at.px, py: at.py };
  }
  return out;
}

/**
 * @param {{ locationAt: (px: number, py: number) => any, sized?: (loc: any) => any, register?: typeof registerModSaveData }} deps
 *   `locationAt` - the host's location on a map pixel (its index: a MAPS.BSA row or a clone stood on empty land);
 *   `sized` - the quest layer's sizing of a dungeon (world.js questWorld.maps: DFU's smaller-dungeon law), identity by default
 */
export function createStartSiteHost({ locationAt, sized = (loc) => loc, register = registerModSaveData }) {
  let kept = {};
  register(START_SITE_VENDOR, {
    newSaveData: () => ({}),
    getSaveData: () => ({ ...kept }),
    restoreSaveData: (data) => { kept = sanitizeStartSites(data); },
  });
  return {
    /** The start host's record: `start` woke this character in the dungeon on pixel (px, py). */
    record: (start, px, py) => { if (start?.site && Number.isInteger(px) && Number.isInteger(py)) kept[start.key] = { px, py }; },
    kept: () => ({ ...kept }),
    /** The dungeon `start` stood this character in (its dfLocation, `dungeon.blocks` on it, sized as the quest layer sizes
     *  one), or null: a start with no site (the Bay's, the commission in hand), one the character never took, a pixel
     *  the world no longer stands a dungeon on. */
    startSiteLocation: (start) => {
      const at = start?.site ? kept[start.key] : null;
      const loc = at ? locationAt(at.px, at.py) : null;
      return loc?.hasDungeon && loc.dungeon?.blocks ? sized(loc) : null;
    },
  };
}
