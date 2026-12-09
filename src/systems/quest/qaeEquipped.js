// QUEST-3: EquippedWithItem.cs - `player equipped with item class C subclass S`, an always-on trigger over the
// player's equip table (Helpers.Contains: the group and the template's index among the worn - a template not in
// its group answers no item, as GetGroupIndex's -1 matches no GroupIndex). Quest items are not excluded here, as
// the equip table's are not. Jagget's 2.0.0 (github.com/Jagget/QuestActionsExtension at 56a407e), restated.
import { ActionTemplate } from './actions.js';
import { ITEM_GROUPS } from '../../characters/equipRules.js';
import { playerOf } from './qaeCommon.js';

const GROUP_NAME_OF = Object.freeze(Object.fromEntries(Object.entries(ITEM_GROUPS).map(([name, n]) => [n, name])));
const EQUIPPED = /player equipped with item class (?<itemClass>\d+) subclass (?<itemSubClass>\d+)/;

/** Helpers.Contains over ItemEquipTable.EquipTable: a worn item of the class whose template is the subclass. */
export function equippedWith(entity, itemClass, itemSubClass) {
  const group = GROUP_NAME_OF[itemClass];
  if (!group) return false;
  return (entity?.items ?? []).some((it) => it && it.equipSlot != null && it.group === group && it.templateIndex === itemSubClass);
}

export class EquippedWithItem extends ActionTemplate {
  static typeName = 'EquippedWithItem';
  get saveShape() { return [['itemClass'], ['itemSubClass']]; }
  constructor(parentQuest) {
    super(parentQuest);
    this.isTriggerCondition = true;
    this.isAlwaysOnTriggerCondition = true;
    this.itemClass = 0; this.itemSubClass = 0;
  }
  get pattern() { return EQUIPPED; }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const a = new EquippedWithItem(parentQuest);
    a.itemClass = Number(m.groups.itemClass);
    a.itemSubClass = Number(m.groups.itemSubClass);
    return a;
  }
  checkTrigger(_caller) {
    const e = playerOf(this.parentQuest?.hooks);
    return e ? equippedWith(e, this.itemClass, this.itemSubClass) : false;
  }
}

export const qaeEquippedTemplates = () => [new EquippedWithItem(null)];
