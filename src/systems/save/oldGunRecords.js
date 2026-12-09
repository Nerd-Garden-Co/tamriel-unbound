// @ts-check
// The Dwarven Thunderlock (560) and its Dwemer Pellet (561) left the game with the guns, and the drugs mod mints
// 560-567 now. A record of the old meaning still says group 'Weapons'; a drug never does (drugs/drugRows.js
// drugGroupOf), so the group alone tells the two apart. Such a record is dropped, never remapped: a gilded Hourlock is
// no stack of Indulcet.
export const OLD_GUN_TEMPLATES = Object.freeze([560, 561]);

export const isOldGunRecord = (/** @type {any} */ it) => it?.group === 'Weapons' && OLD_GUN_TEMPLATES.includes(it.templateIndex);

export function dropOldGunRecords(/** @type {any} */ list) {
  /** @type {number[]} */
  const gone = [];
  if (!Array.isArray(list)) return gone;
  for (let i = list.length - 1; i >= 0; i--) {
    if (!isOldGunRecord(list[i])) continue;
    gone.push(list[i].templateIndex);
    list.splice(i, 1);
  }
  return gone;
}
