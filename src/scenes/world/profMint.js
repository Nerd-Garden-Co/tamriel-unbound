// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - profMint (tools/world-carve.mjs, WORLD.JS TIDY 3).
// makeProfMint(deps) takes the host names the moved text captured, by name, and gives back the definitions world.js binds where they stood.
// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).
import { playerEntity } from '../../characters/playerEntity.js';
import { brewItems, brewedText } from '../../systems/alchemyItems.js';
import { deductGold, totalGoldAmount } from '../../systems/court.js';
import { addItem } from '../../systems/inventory.js';
import { materialCountLabel, withdrawIntoPack } from '../../systems/professions/profItems.js';
import { craftedText, isCraftedFurniture, mintPieces } from '../../systems/smithItems.js';
import { heldProvenances } from './heldItems.js';
import { t } from '../../systems/textManager.js';

export function makeProfMint({ carryHands, carryOpts, profBook, saveSoon, townTalk }) {
  /** PROF1: withdrawn from the Stores into the pack - the items the law names, minted as DFU mints them (law 3: they
   *  never go back). */
  const profMint = (key, n) => {
    // a carrying book's withdrawal is the bag's first, then the pack's (the hands above say where each went)
    if (profBook?.carrying?.()) {
      // AUDIT BAG1 B5: what found no room still comes - into the pack, over its weight, as a withdrawal always came - for
      // the service counted it carried, and a unit counted and never minted was lost to the character (the hands'
      // own `give`, which a smelt's carry-out mints through too)
      const got = carryHands.give(key, n);
      const put = got.bag + got.pack;
      if (put) townTalk.say(`${put} ${materialCountLabel(key, put)} taken from the Stores into your ${got.bag && got.pack ? 'bag and pack' : got.pack ? 'pack' : 'bag'}.`);
      if (got.over) townTalk.say(`${got.over} more into your pack, past what you can carry.`);
      return;
    }
    // PROF7: a Butcher's meat spoils half as fast (PROF0 3.3) - the Stores keep no unit's maker, so a Butcher's withdrawal
    // is a Butcher's meat
    // PROF9: and a Provisioner's provisions never spoil (3.3) - the foods a Provisioner takes from the Stores
    const got = withdrawIntoPack(playerEntity, key, n, undefined, carryOpts(key));
    if (got) { townTalk.say(`${got} ${materialCountLabel(key, got)} taken from the Stores into your pack.`); saveSoon.changed(); }
  };

  /**
   * A craft's pieces into the pack (systems/smithItems.js), each once, by its provenance id: a piece the pack already
   * holds (another tab minted it) is not minted again. And the station's fee is kept with the craft, paid here by the
   * tab that mints it, on whichever answer lets it go (a kept craft settled a day later paid none).
   */
  const profMintCraft = (data, kept = null) => {
    if (kept?.fee > 0) { deductGold(playerEntity, Math.min(kept.fee, totalGoldAmount(playerEntity))); saveSoon.changed(); }
    // PROF12: a brew's potions - DFU's own (systems/alchemyItems.js), into the pack; a kept brew's too, when its word comes
    if (typeof data?.potion === 'string') {
      const potions = brewItems(data);
      for (const it of potions) addItem((playerEntity.items ??= []), it, 'back');
      if (potions.length) { townTalk.say(`${brewedText(data)}.`); saveSoon.changed(); }
      return;
    }
    // PROF4: the home's things too - a crafted table waits there (DECOR2b's furnishings), never in the pack; arrows carry
    // no provenance and join the quiver
    const have = heldProvenances();   // AUDIT 31 H5: wherever in the save it lies
    const pieces = mintPieces(data).filter((it) => !it.provenance || !have.has(it.provenance));
    for (const it of pieces) {
      if (isCraftedFurniture(it)) (playerEntity.furnishings ??= []).push(it);
      else addItem((playerEntity.items ??= []), it, 'back');
    }
    if (pieces.length) { townTalk.say(craftedText(pieces)); saveSoon.changed(); }
  };
  /** A kept craft settled later (no press to say it): its station fee said with the gold it took. */
  const profMintCraftSettled = (data, kept = null) => {
    const before = totalGoldAmount(playerEntity);
    profMintCraft(data, kept);
    const paid = before - totalGoldAmount(playerEntity);
    if (paid > 0) townTalk.say(t('prof.keptCraftFee', 'You pay the station {amount} gold for a kept craft.', { amount: paid }));   // the settle's fee was taken silently
  };
  return { profMint, profMintCraft, profMintCraftSettled };
}
