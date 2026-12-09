// @ts-check
// M2-5 ((a)): `offer starting equipment` - the port's own quest action the opening quest line's step
// carries (quest/questPatches.js, _STARTIB's sea chest and _STARTHD's start-up): the player's bag made usable by
// Usable Starting Equipment's law (usableStartingEquipment/useConvert.js) and the class's starting set topped up
// (startingSets.js), each change said on the HUD. Runs once, on the player's own copy of the quest (a start's
// quest is never shared), so online every player is offered their own set - the server's say on the grant is a
// server row. With the pack off the action completes and the quest goes on.
import { ActionTemplate } from './actions.js';
import { playerOf } from './qaeCommon.js';
import { t } from '../textManager.js';
import { convertEquipment } from '../usableStartingEquipment/useConvert.js';
import { startingSetFor, ensureStartingSet, startingSetsOn } from '../usableStartingEquipment/startingSets.js';
import { templateByIndex } from '../item/itemTemplates.js';

const PATTERN = /^\s*offer starting equipment\s*$/;
const nameOf = (row) => templateByIndex(row.templateIndex)?.name ?? `#${row.templateIndex}`;

/** The HUD's words for a receipt and the rows given. */
export function offerLines(receipt, given) {
  const lines = [];
  for (const r of receipt.rebuilt) lines.push(t('quest.startingSet.rebuilt', '{item} made over so you can wield it.', { item: nameOf(r.to) }));
  for (const g of receipt.garments) lines.push(t('quest.startingSet.garment', '{item} was no use to you; you keep {garment} instead.', { item: nameOf(g.from), garment: nameOf(g.to) }));
  for (const l of receipt.lost) lines.push(t('quest.startingSet.lost', '{item} was no use to you; sold for {gold} gold.', { item: nameOf(l.from), gold: l.gold }));
  for (const g of given) lines.push(t('quest.startingSet.given', 'You receive {item}.', { item: nameOf(g) }));
  return lines;
}

export class OfferStartingEquipment extends ActionTemplate {
  static typeName = 'OfferStartingEquipment';
  get saveShape() { return []; }
  constructor(parentQuest) { super(parentQuest); this.allowRearm = false; }
  get pattern() { return PATTERN; }
  createNew(source, parentQuest) {
    if (!this.test(source)) return null;
    return new OfferStartingEquipment(parentQuest);
  }
  update(_caller) {
    const hooks = this.parentQuest?.hooks;
    const player = playerOf(hooks);
    if (player?.career && startingSetsOn()) {
      const rolls = this.parentQuest?.rolls ?? Math.random;
      const receipt = convertEquipment(player, player.career, rolls);
      const given = ensureStartingSet(player, startingSetFor(player), rolls);
      for (const line of offerLines(receipt, given)) hooks?.addHUDText?.(line);
    }
    this.setComplete();
  }
}

/** The template, for a machine to register beside the extension's (questActionsExtension.js). */
export const startingEquipmentTemplates = () => [new OfferStartingEquipment(null)];
