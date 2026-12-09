// @ts-check
// GO-LOOK: the Go wire's EntityLook (race index, gender index, face, equip slots) as the relay's look (net/wire.js validLook),
// so a peer on the Go gateway is drawn as themselves by the same doll code the relay's peers use. Unknown templates and
// groups fall out, exactly as validLook drops them.
import { RACES } from '../systems/races.js';
import { templateGroups } from '../systems/item/itemLaw.js';
import { LOOK_GROUPS } from './wire.js';

const RACE_NAME = Object.fromEntries(Object.entries(RACES).map(([name, idx]) => [idx, name]));

/** @param {{race?: number, gender?: number, face?: number, equip?: Array<{slot: number, templateIndex: number, material?: number, dye?: number, variant?: number}>}|null} look */
export function goLookToLook(look) {
  if (!look) return null;
  const items = [];
  for (const e of look.equip ?? []) {
    const group = templateGroups(e.templateIndex).find((g) => LOOK_GROUPS.includes(g));
    if (!group) continue;
    const it = { templateIndex: e.templateIndex, group, equipSlot: e.slot };
    if (e.material) it.material = e.material;
    if (e.dye) it.dye = e.dye;
    if (e.variant) it.variant = e.variant;
    items.push(it);
  }
  return { race: RACE_NAME[look.race] ?? 'Breton', gender: look.gender === 1 ? 'female' : 'male', faceIndex: look.face ?? 0, items };
}
