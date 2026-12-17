// @ts-check
// MOD-LAW: the two mod packs' one door - what a host may ask of the TUO Spellpack (systems/mods/spellpack/) and of DPS2's
// build law (systems/mods/dps2/) now that both stand in the tree. Held (`mod-law` on HELD_FEATURES), every answer is the
// game's before the packs: no record on a shelf, no book inscribed, no cast refused for the sky, no build mode. The
// spellpack's two seams (the finisher's price, the recoil) register at this door's import and read only the pack's own
// records by name, so a book without them is untouched.
import { isFeatureHeld } from '../heldFeatures.js';
import { inscribe, vendorStock, SPELLPACK_BY_NAME } from './spellpack/index.js';
import { createDecorPlacement } from './dps2/index.js';

export const MOD_LAW_ID = 'mod-law';

let _heldForTests = /** @type {boolean | null} */ (null);
/** A test's own seam: held or lifted whatever HELD_FEATURES says; null reads the list again. */
export function _setModLawHeldForTests(held) { _heldForTests = held; }
export const modLawOn = () => !(_heldForTests ?? isFeatureHeld(MOD_LAW_ID));

/** The Mages Guild's shelf: the pack's records a vendor lays beside SPELLS.STD's for this caster - the buffs always, a
 *  finisher only to one with a pool to pay for it; none while held. */
export const spellpackShelf = (entity) => (modLawOn() ? vendorStock(entity) : []);

/** The pack into a caster's book at once (a kit, a reward): how many records were new; none while held. */
export const inscribeSpellpack = (entity, opts = {}) => (modLawOn() ? inscribe(entity, opts) : 0);

/** The sky's refusal at the cast: a pack record marked for open sky is refused under a roof - the refusal's key, or
 *  null when the cast may go on (every other record, the open air, the hold). */
export const weatherCastRefusal = (record, { indoors = false } = {}) => {
  if (!modLawOn() || !indoors || !record?.name) return null;
  const rec = SPELLPACK_BY_NAME.get(record.name);
  return rec?.weatherOnly ? 'spellpack.cast.needsSky' : null;
};

/** A home yard's build mode over DPS2's controller (the ghost, the price, the cap), or null while held - the DECOR1e/DECOR2
 *  placement flow stands alone then. */
export const yardBuildMode = (deps = {}) => (modLawOn() ? createDecorPlacement(deps) : null);
