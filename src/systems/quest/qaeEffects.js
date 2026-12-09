// QUEST-3: MagicEfectKeyIsOn.cs - `magic-effect key <key> is on foe _foe_` / `... is on player`, an always-on
// trigger: a live effect of that DFU key in any bundle on the target (EntityEffectManager.EffectBundles' liveEffects).
// The port's active entries carry the classic effect (`entry.effect`: type, subType), whose DFU key is
// spellEffects.js dfuEffectKeyOf; the parse throws on a key no registry row names, as EntityEffectBroker's
// HasEffectTemplate refuses it. A foe's entity answers through `hooks.resourceEffectKeys(foe)` (the keys on the
// standing spawn), null where none stands. Jagget's 2.0.0 (56a407e), restated.
import { ActionTemplate } from './actions.js';
import { Symbol as QuestSymbol } from './symbol.js';
import { SPELL_MAKER_EFFECTS, dfuEffectKeyOf } from '../spell/spellEffects.js';
import { firstMatch, playerOf } from './qaeCommon.js';

const EFFECT_ON = Object.freeze([
  /magic-effect key (?<effectKey>[a-zA-Z0-9_.-]+) is on foe (?<aFoe>[a-zA-Z0-9_.-]+)/,
  /magic-effect key (?<effectKey>[a-zA-Z0-9_.-]+) is on (?<player>player)/,
]);

/** EntityEffectBroker.HasEffectTemplate: a key the registry answers. */
export const effectKeyKnown = (key) => SPELL_MAKER_EFFECTS.some((e) => dfuEffectKeyOf(e.type, e.subType) === key);
/** The DFU keys of an entity's live effects (an entry with no classic effect - a mod bundle's - carries none). */
export const liveEffectKeys = (entity) => (entity?.activeEffects ?? []).map((a) => (a?.effect ? dfuEffectKeyOf(a.effect.type, a.effect.subType) : null)).filter(Boolean);

export class MagicEfectKeyIsOn extends ActionTemplate {
  static typeName = 'MagicEfectKeyIsOn';
  get saveShape() { return [['aFoe', 'sym'], ['player'], ['effectKey']]; }
  constructor(parentQuest) {
    super(parentQuest);
    this.isTriggerCondition = true;
    this.isAlwaysOnTriggerCondition = true;
    this.aFoe = null; this.player = false; this.effectKey = '';
  }
  get pattern() { return EFFECT_ON[1]; }
  test(source) { return firstMatch(EFFECT_ON, source); }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const key = m.groups.effectKey ?? '';
    if (!key || !effectKeyKnown(key)) throw new Error(`MagicEfectKeyIsOn: magic-effect key ${key} does not exist`);
    const a = new MagicEfectKeyIsOn(parentQuest);
    a.aFoe = m.groups.aFoe != null ? new QuestSymbol(m.groups.aFoe) : null;
    a.player = m.groups.player != null;
    a.effectKey = key;
    return a;
  }
  checkTrigger(_caller) {
    const hooks = this.parentQuest?.hooks;
    let keys;
    if (this.player) {
      const e = playerOf(hooks);
      if (!e) return false;
      keys = liveEffectKeys(e);
    } else {
      const foe = this.parentQuest?.getFoe?.(this.aFoe) ?? null;
      if (!foe) return false;
      keys = hooks?.resourceEffectKeys?.(foe) ?? null;
      if (!keys) return false;
    }
    return keys.includes(this.effectKey);
  }
}

export const qaeEffectsTemplates = () => [new MagicEfectKeyIsOn(null)];
