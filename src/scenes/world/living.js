// WORLD-HOIST: pure helpers hoisted verbatim out of src/scenes/world.js's bootWorld - living (tools/world-hoist.mjs, WORLD.JS TIDY 2).
// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).
import { enemyDisplayName } from '../../characters/enemy/enemyBasics.js';
import { goldStack } from '../../systems/inventory.js';
import { isAmmunition, mintCondition, setItemFields } from '../../systems/item/itemTemplates.js';
import { mintKeepsake } from '../../systems/livingWorld/keepsake.js';
import { foeWord } from '../../systems/livingWorld/lines.js';
import { livingWorldOn } from '../../systems/livingWorld/livingSwitch.js';
import { lwRng, textSeed } from '../../systems/livingWorld/seed.js';
import { createRandomArmor, createRandomWeapon, enemyLootTableKey, generateItems as generateLootItems } from '../../systems/loot/loot.js';
import { skyMinutes } from '../../systems/worldTick.js';
import { classLookOf } from '../../world/travellerSprites.js';

  /** The Living World's day of the sky's minute (livingTown.js dayOf: a day starts at 04:00). */
  const livingRegardDay = () => Math.floor((skyMinutes() - 240) / 1440);

  /** A foe's word for the town's talk and a mark ("Orcs", "a Giant"). */
  const livingFoeWord = (type, n) => foeWord(enemyDisplayName(type) ?? '', n);

  /** LW6b: a fallen diver's remains in the dungeon `d` at `feet` - their class's corpse picture, and what they carried:
   *  their class's own loot table at their level, a weapon and a piece of armour, their purse. */
  const livingRemainsLay = (d, res, feet, key = res.id) => {
    const look = classLookOf(res);
    const corpse = look?.basics?.corpseTexture;
    if (!corpse) return null;
    const level = Math.max(1, res.level | 0);
    const rolls = lwRng(textSeed(key), 0x676f6f64);   // 'good' - the same goods each time they are laid (never a reroll for leaving)
    const items = generateLootItems(enemyLootTableKey(res.cls, look.basics.lootTableKey ?? '-'), { level, gender: res.sex ?? 'male' }, rolls);
    // their weapon and their armour minted as every other piece the port hands out (the item's fields, its
    // condition), never an arrow for a weapon
    for (const raw of [createRandomWeapon(level, rolls), createRandomArmor(level, rolls)]) if (raw && !isAmmunition(raw)) items.push(mintCondition(setItemFields(raw)));
    items.push(goldStack(5 + Math.floor(rolls() * 20 * level)));
    items.push(mintKeepsake(res));   // their own keepsake, for their household
    return d.layRemains(items, feet, { archive: corpse.archive, record: corpse.record }, key);   // tagged with its key
  };

  const livingDeedOf = (person, near = null) => {
    const town = livingWorldOn() ? person?.living?.town : null;
    if (!town?.slain) return;
    if (!person.guard) { town.slain(person); return; }
    town.struck(person);
  };

  const livingStruckPool = (pool) => (livingWorldOn() ? pool.map((e) => ({ ...e, disable: () => { livingDeedOf(e.person, e.pos); e.disable(); } })) : pool);

export { livingRegardDay, livingFoeWord, livingRemainsLay, livingDeedOf, livingStruckPool };
