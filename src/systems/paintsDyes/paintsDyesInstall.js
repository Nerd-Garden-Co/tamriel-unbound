// M2-9: PAINTS AND DYES - THE INSTALL: the two use handlers ahead of the ladder (the port's chooseTarget seam stands in
// for DaggerfallListPickerWindow), the shelf draw on the container-loot door, the 21 pictures on the texture door.
// The host answers enemiesNearby and the new-game re-dye (startGameDye) at its own two seams.
import { PAINT_TEMPLATE, DYE_TEMPLATE, PAINTS_DYES_VENDOR, PAINTS_DYES_PICTURES, paintsDyesOn, paintsDyesTextureUrl } from './paintsDyesRows.js';
import { usePot, applyPot, potTargets, targetLabel } from './paintsDyesLaw.js';
import { shelfPots } from './paintsDyesLaw.js';
import { registerItemUseHandler } from '../item/itemTemplates.js';
import { registerContainerLootHandler } from '../containerLoot.js';
import { addVendorTextures } from '../textureReplacement.js';
import { itemLongName } from '../item/itemInfo.js';
import { hudText } from '../notify.js';

let _enemiesNearby = () => false;
/** The host's AreEnemiesNearby. */
export function setPaintsDyesHost({ enemiesNearby } = {}) { _enemiesNearby = typeof enemiesNearby === 'function' ? enemiesNearby : () => false; }

/** The pot's UseItem: refused (a text), a picker (chooseTarget), or the piece dyed when the aim is handed in. */
export function usePotItem(pot, collection, { target = null, chooseTarget = false, localItems = null } = {}) {
  if (!paintsDyesOn()) return null;
  const pack = Array.isArray(localItems) ? localItems : Array.isArray(collection) ? collection : [];
  if (target != null) {
    const piece = typeof target === 'number' ? pack[target] : target;
    const r = applyPot(pot, piece, Array.isArray(collection) ? collection : pack);
    if (!r) return null;
    return { kind: 'paintDye', text: null, dye: r.dye, sound: r.sound, consumed: r.spent };
  }
  const r = usePot(pot, pack, { enemiesNearby: _enemiesNearby() });
  if (!r) return null;
  if (r.refused) { hudText(r.text); return { kind: 'refused', refused: true, text: r.text }; }
  const targets = r.pick.map((t) => pack[t.index]);
  return { kind: 'chooseTarget', item: pot, targets, labels: r.pick.map((t) => targetLabel(itemLongName(pack[t.index]), t.equipped)) };
}

let _installed = false;
export function installPaintsDyes() {
  if (_installed) return;
  _installed = true;
  registerItemUseHandler(PAINT_TEMPLATE, usePotItem);
  registerItemUseHandler(DYE_TEMPLATE, usePotItem);
  registerContainerLootHandler(PAINTS_DYES_VENDOR, (a) => {
    if (!paintsDyesOn()) return;
    for (const pot of shelfPots({ containerType: a.containerType, buildingType: a.buildingType, quality: a.quality, rolls: a.rolls ?? Math.random })) a.items.push(pot);
  });
  const load = async (archive, dye) => { const r = await fetch(paintsDyesTextureUrl(archive, dye)); return new Uint8Array(await r.arrayBuffer()); };
  addVendorTextures(PAINTS_DYES_PICTURES.map(({ archive, dye }) => ({ archive, record: 0, frame: 0, dye, standIn: true, lazy: true, gate: paintsDyesOn, fileName: `${archive}_0-0${dye ? `_${dye}` : ''}`, load: () => load(archive, dye) })));
}
export function _resetPaintsDyesInstall() {
  _installed = false;
  registerItemUseHandler(PAINT_TEMPLATE, null);
  registerItemUseHandler(DYE_TEMPLATE, null);
  registerContainerLootHandler(PAINTS_DYES_VENDOR, null);
}
export { potTargets };
