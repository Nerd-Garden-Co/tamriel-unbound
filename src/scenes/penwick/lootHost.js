// the loot HOOK's HOST [Loot::EnemyEntity_OnLootSpawned, ::AddItems] over systems/penwick/lootDrops.js: the
// pool's EnemyLootSpawned raised for a slain foe answered with the mod's extra drops as acts the scene mints through
// the item door (a soul trap filled or emptied, the Potion of Seeking and its recipe, the lamp with its fuel, oil and
// candles underground, arrows, the Skulduggery hook once known). `deps`: roll(), level(), inDungeon(), hookKnown(),
// knownKind(mobileType) (the kind is in the mod's table), soulValueOf(mobileType) (Reanimate's reading).
import { lootAdjustment } from '../../systems/penwick/lootDrops.js';

/** The rolls a loot call may read at most (the law reads them in the IL's order and says how many it took); the oil
 *  and candle loops are open-ended, so the budget is wide and both trees draw all of it. */
export const LOOT_ROLLS = 64;

export function createLootHost(deps) {
  let acts = [];
  const emit = (a) => { acts.push(a); return a; };
  return {
    drain() { const a = acts; acts = []; return a; },
    /** The hook: ev {mobileType, name, lootTableKey, items}; the drops minted onto the foe's loot. */
    onLootSpawned(ev) {
      const rolls = Array.from({ length: LOOT_ROLLS }, () => deps.roll());
      const r = lootAdjustment({ name: ev.name ?? '', mobileId: ev.mobileType, known: deps.knownKind(ev.mobileType), level: deps.level(), inDungeon: deps.inDungeon(), hookKnown: deps.hookKnown(), soulValue: deps.soulValueOf(ev.mobileType), rolls });
      for (const d of r.drops) {
        if (d.soulTrap) emit({ act: 'soulTrap', mobileType: ev.mobileType, kept: d.soul === 'kept' });
        else if (d.potion) emit({ act: 'potion', recipe: d.potion });
        else if (d.recipe) emit({ act: 'recipe', item: d.item, recipe: d.recipe });
        else if (d.condition !== undefined) emit({ act: 'item', item: d.item, condition: d.condition });
        else if (d.count !== undefined) emit({ act: 'item', item: d.item, count: d.count });
        else emit({ act: 'item', item: d.item });
      }
      return { drops: r.drops.length, rollsUsed: r.rollsUsed };
    },
  };
}
