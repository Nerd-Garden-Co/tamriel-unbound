// MB-L3b: The Penwick Papers' loot adjustment, the law off the IL [Loot::AddItems, ::AddItem, ::AddSoulTrap,
// ::AddPotionOfSeekingItems, ::AddLightingItems, ::AddArrows, ::AddGrapplingHook]: what a slain foe's loot gains by its
// kind. The items are (group, index) pairs the host builds; the rolls are read in the IL's order.
import { PENWICK_TUNABLES } from './penwickTunables.js';

const T = PENWICK_TUNABLES;

export const PENWICK_NAME = 'Penwick';
export const HOOK_TEMPLATE = 544;
export const RECIPE_ITEM = Object.freeze([27, 4]);
export const LAMP = Object.freeze([9, 248]);
export const OIL = Object.freeze([9, 252]);
export const CANDLE = Object.freeze([9, 247]);
export const ARROWS = Object.freeze([3, 131]);
export const SOUL_NONE = 65535;
/** The Potion of Seeking's four ingredients [Seeking::SetPotionProperties]. */
export const SEEKING_INGREDIENTS = Object.freeze([[15, 12], [16, 24], [21, 68], [17, 51]]);
export const ADD_FLAGS = Object.freeze({ position: 2, noStack: false });

export const rollsOf = (list) => {
  let i = 0;
  const next = () => { if (i >= list.length) throw new Error('rollsOf: ran out'); return list[i++]; };
  return { dice100: (c) => Math.trunc(next() * 100) < c, rangeInt: (min, max) => min + Math.trunc(next() * (max - min)), get used() { return i; } };
};

/** One item on a roll [::AddItem]. */
const addItem = (out, rolls, chance, group, index) => { if (rolls.dice100(chance)) { out.push({ item: [group, index] }); return true; } return false; };

/** A found soul trap [::AddSoulTrap]: emptied on 70, over 100 or over 5 x level; soulValue is Reanimate's reading of the trapped soul. */
export function addSoulTrap(out, rolls, chance, level, soulValue) {
  if (!rolls.dice100(chance)) return;
  const empty = rolls.dice100(T['penwick.loot.soulEmptyChance']) || soulValue > T['penwick.loot.soulValueMax'] || soulValue > T['penwick.loot.soulPerLevel'] * level;
  out.push({ soulTrap: true, soul: empty ? SOUL_NONE : 'kept' });
}

/** The recipe, the potion and the four ingredients [::AddPotionOfSeekingItems]. */
export function addSeeking(out, rolls, chance) {
  if (rolls.dice100(Math.trunc(chance / T['penwick.loot.recipeDivisor']))) out.push({ item: RECIPE_ITEM, recipe: 'seeking' });
  if (rolls.dice100(Math.trunc(chance / T['penwick.loot.potionDivisor']))) out.push({ potion: 'seeking' });
  for (const [g, i] of SEEKING_INGREDIENTS) addItem(out, rolls, chance, g, i);
}

/** Light in a dungeon [::AddLightingItems]: the lamp with fuel then oil while 60 holds, or candles while 50 holds. */
export function addLighting(out, rolls, inDungeon) {
  if (!inDungeon) return;
  if (rolls.dice100(T['penwick.loot.lampChance'])) {
    out.push({ item: LAMP, condition: rolls.rangeInt(0, T['penwick.loot.lampFuelMax']) });
    while (rolls.dice100(T['penwick.loot.oilChance'])) out.push({ item: OIL });
    return;
  }
  while (rolls.dice100(T['penwick.loot.candleChance'])) out.push({ item: CANDLE });
}

export function addArrows(out, rolls) {
  if (rolls.dice100(T['penwick.loot.arrowChance'])) out.push({ item: ARROWS, count: rolls.rangeInt(T['penwick.loot.arrowMin'], T['penwick.loot.arrowMax']) });
}

export function addHook(out, rolls, chance, hookKnown) {
  if (hookKnown && rolls.dice100(chance)) out.push({ item: [27, HOOK_TEMPLATE] });
}

/**
 * The foe's extra loot [::AddItems]. p: {name, mobileId, known, level, inDungeon, hookKnown, soulValue, rolls}.
 * A Penwick-named creature (a minion) and an unknown kind give nothing. Returns {drops, rollsUsed}.
 */
export function lootAdjustment(p) {
  const out = [];
  const rolls = rollsOf(p.rolls);
  const half = Math.trunc(p.level / 2);
  const light = () => addLighting(out, rolls, p.inDungeon);
  const item = (chance, g, i) => addItem(out, rolls, chance, g, i);
  const soul = (chance) => addSoulTrap(out, rolls, chance, p.level, p.soulValue);
  if (p.name.includes(PENWICK_NAME) || !p.known) return { drops: out, rollsUsed: 0 };
  switch (p.mobileId) {
    case 139: light(); addSeeking(out, rolls, 12 + half); break;
    case 135: light(); addSeeking(out, rolls, 12 + half); addHook(out, rolls, 5 + half, p.hookKnown); break;
    case 138: light(); addSeeking(out, rolls, half); addHook(out, rolls, 3 + half, p.hookKnown); break;
    case 137: light(); addHook(out, rolls, 3 + half, p.hookKnown); break;
    case 133: case 136: light(); break;
    case 141: case 142: case 144: case 145: light(); addArrows(out, rolls); break;
    case 132: case 140: case 143: light(); item(28, 20, 62); item(24, 16, 30); item(27, 15, 13); item(15 + p.level, 17, 42); break;
    case 128: case 131: item(27, 21, 73); item(25, 20, 63); item(25, 14, 7); item(p.level * 2, 18, 46); soul(p.level); break;
    case 129: case 130: case 134: soul(p.level - 8); break;
    case 20: item(30, 18, 47); break;
    case 6: item(30, 17, 41); break;
    case 19: item(50, 18, 49); break;
    case 7: case 12: case 24: item(30, 17, 61); break;
    case 21: item(30, 17, 61); soul(9); break;
    case 32: item(30, 17, 45); soul(15); break;
    case 33: item(30, 17, 45); soul(20); break;
    case 30: case 31: soul(13); break;
    case 5: item(40, 20, 56); break;
    case 10: item(40, 19, 36); break;
    case 14: item(40, 19, 34); break;
    case 9: item(30, 17, 33); break;
    case 18: item(35, 17, 39); break;
    case 23: item(35, 17, 38); break;
    case 16: item(40, 17, 50); break;
    default: break;
  }
  return { drops: out, rollsUsed: rolls.used };
}
