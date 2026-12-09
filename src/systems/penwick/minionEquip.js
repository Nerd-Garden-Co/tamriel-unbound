// MB-L3c: a minion's equipment off the IL [PenwickMinion::ShouldEquip, ::TryGrabLoot, ::CheckEquipment]: the slot a found
// item would take (amulets for all, cloaks and staves for the liches, a shield or one-hand weapon for the skeleton),
// the player's dropped loot picked over first, then the minion's own bag; one change a check, every two seconds.
import { PENWICK_TUNABLES } from './penwickTunables.js';

const T = PENWICK_TUNABLES;

export const SLOT = Object.freeze({ amulet0: 0, amulet1: 1, cloak1: 14, cloak2: 16, rightHand: 19, leftHand: 21 });
export const MOBILE = Object.freeze({ skeletalWarrior: 15, lich: 32, ancientLich: 33 });
/** DFU's WeaponTypes: a staff plain or magic. */
export const STAFF_TYPES = Object.freeze([2, 3]);
/** DFU's ItemHands.Either. */
export const HANDS_EITHER = 1;
export const EQUIP_TEXT = Object.freeze({ MinionEquipsItem: 'MinionEquipsItem', MinionTakesItem: 'MinionTakesItem' });

const better = (equipped, slot, value) => (equipped[slot] === undefined ? true : value > equipped[slot]);
const pair = (equipped, a, b, value) => {
  if (equipped[a] === undefined) return a;
  if (value > equipped[a]) return a;
  if (equipped[b] === undefined) return b;
  if (value > equipped[b]) return b;
  return -1;
};

/**
 * [::ShouldEquip]: the slot the item takes, or -1. minion: { mobileId, equipped: { slot: value } }; item: { isEquipped,
 * condition, value, slot (the equip table's), isShield, hands, weaponType }.
 */
export function shouldEquip(minion, item) {
  if (item.isEquipped || item.condition === 0) return -1;
  const { mobileId, equipped } = minion;
  const slot = item.slot;
  const isLich = mobileId === MOBILE.lich || mobileId === MOBILE.ancientLich;
  if (slot > 14) {
    if (slot === SLOT.cloak2) return isLich ? pair(equipped, SLOT.cloak1, SLOT.cloak2, item.value) : -1;
    if (slot !== SLOT.rightHand && slot !== SLOT.leftHand) return -1;
  } else if (slot === SLOT.amulet0 || slot === SLOT.amulet1) {
    return pair(equipped, SLOT.amulet0, SLOT.amulet1, item.value);
  } else if (slot === SLOT.cloak1) {
    return isLich ? pair(equipped, SLOT.cloak1, SLOT.cloak2, item.value) : -1;
  } else return -1;
  if (mobileId === MOBILE.skeletalWarrior) {
    if (item.isShield) return better(equipped, SLOT.leftHand, item.value) ? SLOT.leftHand : -1;
    if (item.hands === HANDS_EITHER) return better(equipped, SLOT.rightHand, item.value) ? SLOT.rightHand : -1;
    return -1;
  }
  if (isLich && STAFF_TYPES.includes(item.weaponType)) return better(equipped, SLOT.rightHand, item.value) ? SLOT.rightHand : -1;
  return -1;
}

/**
 * [::TryGrabLoot]: the player's dropped loot within 2, the first item the minion would wear taken (the pile removed
 * when that empties it). containers: [{ playerOwned, items }]. null when nothing is taken.
 */
export function tryGrabLoot(minion, containers) {
  for (let c = 0; c < containers.length; c++) {
    const box = containers[c];
    if (!box.playerOwned) continue;
    for (let i = 0; i < box.items.length; i++) {
      const slot = shouldEquip(minion, box.items[i]);
      if (slot === -1) continue;
      return { container: c, item: i, slot, removeContainer: box.items.length === 1, text: EQUIP_TEXT.MinionTakesItem };
    }
  }
  return null;
}

/** [::CheckEquipment]: every two seconds, the loot first, else the first bag item worth wearing (its slot unequipped first). */
export function checkEquipment({ time, lastEquipTime, minion, containers, bag }) {
  if (!(time >= Math.fround(lastEquipTime + T['penwick.minion.equipInterval']))) return { due: false, lastEquipTime, grab: null, equip: null };
  const grab = tryGrabLoot(minion, containers);
  if (grab) return { due: true, lastEquipTime: time, reach: T['penwick.minion.lootReach'], grab, equip: null };
  for (let i = 0; i < bag.length; i++) {
    const slot = shouldEquip(minion, bag[i]);
    if (slot === -1) continue;
    return { due: true, lastEquipTime: time, reach: T['penwick.minion.lootReach'], grab: null, equip: { item: i, slot, text: EQUIP_TEXT.MinionEquipsItem } };
  }
  return { due: true, lastEquipTime: time, reach: T['penwick.minion.lootReach'], grab: null, equip: null };
}
