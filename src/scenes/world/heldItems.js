// WORLD-HOIST: pure helpers hoisted verbatim out of src/scenes/world.js's bootWorld - heldItems (tools/world-hoist.mjs, WORLD.JS TIDY 2).
// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).
import { playerEntity } from '../../characters/playerEntity.js';
import { addGoldPieces, addItem, totalWeight } from '../../systems/inventory.js';
import { mintCondition, setItemFields } from '../../systems/item/itemTemplates.js';
import { createRandomArmor, createRandomClothing, createRandomGem, createRandomJewellery, createRandomPotion, createRandomReligiousItem, createRandomWeapon } from '../../systems/loot/loot.js';
import { wagonKgFor } from '../../systems/wagon/wagonKinds.js';

  /** AUDIT 31 H5: every list of the save a crafted piece can be in - the pack, the home's things, the wagon, and a
   *  repairer's hands (DFU's OtherItems) - so a piece is minted, put back and dropped once wherever it lies. */
  const pieceLists = () => [playerEntity.items, playerEntity.furnishings, playerEntity.wagonItems, playerEntity.otherItems].filter(Array.isArray);

  const heldProvenances = () => new Set(pieceLists().flat().map((it) => it?.provenance).filter(Boolean));

  /** FillRandomItem's ItemBuilder call for a kind, minted as the constructor mints (the template's name, value, condition). */
  function dwLootItem(kind) {
    const level = Math.max(1, playerEntity.level | 0), gender = playerEntity.gender ?? 'male', roll = Math.random;
    const item = kind === 'religious' ? createRandomReligiousItem(roll) : kind === 'potion' ? createRandomPotion(roll)
      : kind === 'jewellery' ? createRandomJewellery(roll) : kind === 'gem' ? createRandomGem(roll)
        : kind === 'clothing' ? createRandomClothing(gender, roll) : kind === 'weapon' ? createRandomWeapon(level, roll) : createRandomArmor(level, roll);
    return item ? mintCondition(setItemFields(item)) : null;
  }

  /** the driven wagon's load, a share of its limit. */
  const wagonLoadShare = () => { const lim = wagonKgFor(playerEntity); return lim > 0 ? totalWeight(playerEntity.wagonItems ?? []) / lim : 0; };

  /** ItemCollection.Contains(ItemGroups.Transportation, template) -
   *  the same one-line test ui/native/nativeInventory.js's wagon gate uses. */
  const hasTransport = (template) => (playerEntity.items ?? []).some((it) => it.templateIndex === template);

  const _heldItemIndex = (dfItem) => {
    const items = playerEntity.items ?? [];
    const direct = items.indexOf(dfItem);
    if (direct >= 0) return direct;
    if (!dfItem?.questItem) return -1;
    return items.findIndex((it) => it.questItem
      && it.questUID === dfItem.questUID
      && it.questSymbol?.name === dfItem.questSymbol?.name);
  };

  /**
   * The fight on this screen (scenes/gate/gateCourt.js): the boss where the relay says he stands, his telegraphs, his
   * voice and his bar, and the player's own side of every attack, judged against these feet, taken through the
   * dungeon context's door as any foe's blow is.
   */
  /** WB5: a spoil into the pack - the gold to the purse, an item to the items (the one door the spew, the gather and
   *  a crash's recovery all take). */
  const takeSpoil = (p) => { if (p.kind === 'gold') addGoldPieces(playerEntity, p.gold); else if (p.item) addItem(playerEntity.items, p.item); };

  /** AUDIT WBX S4: the spoils given outside a court, one tab at a time - two tabs of one account on one device each
   *  checked the store before the other had written it, and both gave them (the Web Locks API; without it, at once). */
  const spoilsLock = (fn) => { const locks = globalThis.navigator?.locks; return locks?.request ? locks.request('wb5.spoils', () => fn()) : Promise.resolve().then(fn); };

export { pieceLists, heldProvenances, dwLootItem, wagonLoadShare, hasTransport, _heldItemIndex, takeSpoil, spoilsLock };
