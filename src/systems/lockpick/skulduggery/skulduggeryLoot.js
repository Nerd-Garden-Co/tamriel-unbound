// @ts-check
// M2-9: SKULDUGGERY - THE HOUSE CONTAINERS, pure, off the IL (vendor/skulduggery/il/).
//   TheftItems_OnLootSpawned (IL_1894): a HouseContainers (5) spawn: n = Luck / 10 - Range(1, 40); while n > 0 a
//   BurglaryLoot item, n -= 2. Dice100(Luck / 10): a gold stack of Range(max(1, Luck / 10), Luck x 10).
//   Dice100(Luck / 10): a Map (287) made and thrown away (pinned). Dice100(Luck / 10): q = Range(1, Quality); Range(0,
//   100) > 50 a random weapon of q, else random armour of q; condition Range(0.3, 0.75) x max.
//   BurglaryLoot (IL_19d0): r = Quality + Range(0, 90): > 70 a gem, > 30 jewellery, > 10 a religious item, else k =
//   Range(0, 10): > 8 a book, > 5 a potion, > 2 an ingredient, else clothing; condition (int)Range(0.3, 1.1) x max -
//   the cast comes first, so 0 or the maximum (pinned), never over it.
import { dice100 } from '../../../combat/formulas.js';

export const HOUSE_CONTAINERS = 5;
export const MAP_TEMPLATE = 287;
export const LOOT_KINDS = Object.freeze(['gem', 'jewellery', 'religious', 'book', 'potion', 'ingredient', 'clothing']);

/** One BurglaryLoot draw: `{ kind, conditionShare }` (the share of max condition: 0 or 1). */
export function burglaryLoot(quality, rolls = Math.random) {
  const r = (Number(quality) || 0) + Math.floor(rolls() * 90);
  let kind;
  if (r > 70) kind = 'gem';
  else if (r > 30) kind = 'jewellery';
  else if (r > 10) kind = 'religious';
  else {
    const k = Math.floor(rolls() * 10);
    kind = k > 8 ? 'book' : k > 5 ? 'potion' : k > 2 ? 'ingredient' : 'clothing';
  }
  const conditionShare = Math.trunc(0.3 + rolls() * 0.8);
  return { kind, conditionShare: Math.min(1, conditionShare) };
}

/** The whole spawn: `{ items: [{kind, conditionShare}], gold, mapDiscarded, gear: { weapon|armor, quality, conditionShare } | null }`.
 * @param {Record<string, any>} [o]
 */
export function houseContainerLoot({ containerType, luck = 50, quality = 1, rolls = Math.random } = {}) {
  const out = { items: [], gold: 0, mapDiscarded: false, gear: null };
  if (containerType !== HOUSE_CONTAINERS) return out;
  const tenth = Math.trunc((Number(luck) || 0) / 10);
  let n = tenth - (1 + Math.floor(rolls() * 39));
  while (n > 0) { out.items.push(burglaryLoot(quality, rolls)); n -= 2; }
  if (dice100(tenth, rolls())) {
    const lo = Math.max(1, tenth), hi = (Number(luck) || 0) * 10;
    out.gold = hi > lo ? lo + Math.floor(rolls() * (hi - lo)) : lo;
  }
  if (dice100(tenth, rolls())) out.mapDiscarded = true;
  if (dice100(tenth, rolls())) {
    const q = 1 + Math.floor(rolls() * Math.max(0, (Number(quality) || 0) - 1));
    const weapon = Math.floor(rolls() * 100) > 50;
    out.gear = { kind: weapon ? 'weapon' : 'armor', quality: q, conditionShare: 0.3 + rolls() * 0.45 };
  }
  return out;
}
