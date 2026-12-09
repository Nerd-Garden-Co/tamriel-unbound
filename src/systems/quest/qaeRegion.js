// QAE-2: PlayerCurrentRegionIs.cs - `player current-region-index is N`, an always-on trigger over the region the
// player stands in (the-tale-continues TTCmynisera:361). Headless (no world) the index is -1 and nothing matches.
import { ActionTemplate } from './actions.js';
import { parseInt as questParseInt } from './parseUtils.js';

export class PlayerCurrentRegionIs extends ActionTemplate {
  static typeName = 'PlayerCurrentRegionIs';
  get saveShape() { return [['index']]; }
  constructor(parentQuest) {
    super(parentQuest);
    this.isTriggerCondition = true;
    this.isAlwaysOnTriggerCondition = true;
    this.index = 0;
  }
  get pattern() { return /player current-region-index is (?<index>\d+)/; }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const a = new PlayerCurrentRegionIs(parentQuest);
    a.index = questParseInt(m.groups.index);
    return a;
  }
  checkTrigger(_caller) {
    return (this.parentQuest?.hooks?.world?.currentRegionIndex?.() ?? -1) === this.index;
  }
}

export const qaeRegionTemplates = () => [new PlayerCurrentRegionIs(null)];
