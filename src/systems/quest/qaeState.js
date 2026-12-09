// QAE-2: the player-state triggers, always-on - CurrentStateIs.cs (`player current-state is <state>`),
// WhenHealthLevel.cs (`player health is less than N%` / `N pt`, and Health Quest Actions' `pchealth[p] lower than N`)
// and WhenFatigueLevel.cs (`player fatigue is less than N%` / `N pt`, the points scaled by the x64 multiplier).
// Harbinger451's urban encounters hold on `resting` (27 files), Adoring Fans on health/fatigue/beast/vampire.
//
// CurrentStateIs.cs's Pattern forgets the `|` three times at its tail - the ninth alternative is literally
// `player current-state is (?<IsInBeastForm>in beast form)player current-state is (?<Vampire>vampire)player
// current-state is (?<Wereboar>wereboar)player current-state is (?<Werewolf>werewolf)`, one string - so `in beast
// form`, `vampire`, `wereboar` and `werewolf` match nothing on their own and DFU drops those lines (Adoring Fans'
// 625 and 637 among them). The four arms are restated for the save envelope and CheckTrigger as the file has them.
//
// The flags are DFU's PlayerEntity properties. The port's entity carries isResting / isLoitering / readyToLevelUp /
// arrested / inPrison / isInBeastForm and the racial-override markers; god, no-clip and no-target modes are the
// host's (`hooks.playerState()` answers the whole record when it stands; the entity is read otherwise).
import { ActionTemplate } from './actions.js';
import { parseInt as questParseInt } from './parseUtils.js';
import { FATIGUE_MULTIPLIER, maxFatigue } from '../statMods.js';
import { LYCANTHROPY_TYPES } from '../infection.js';
import { firstMatch, playerOf } from './qaeCommon.js';

const STATE_FLAGS = Object.freeze(['godMode', 'noClipMode', 'noTargetMode', 'isResting', 'isLoitering', 'readyToLevelUp', 'arrested', 'inPrison', 'isInBeastForm', 'isVampire', 'isWereboar', 'isWerewolf']);
const CURRENT_STATE = Object.freeze([
  /player current-state is (?<GodMode>god mode)/,
  /player current-state is (?<NoClipMode>no clip mode)/,
  /player current-state is (?<NoTargetMode>no target mode)/,
  /player current-state is (?<IsResting>resting)/,
  /player current-state is (?<IsLoitering>loitering)/,
  /player current-state is (?<ReadyToLevelUp>ready to level up)/,
  /player current-state is (?<Arrested>arrested)/,
  /player current-state is (?<InPrison>in prison)/,
  /player current-state is (?<IsInBeastForm>in beast form)player current-state is (?<Vampire>vampire)player current-state is (?<Wereboar>wereboar)player current-state is (?<Werewolf>werewolf)/,
]);
const GROUP_OF = Object.freeze({ godMode: 'GodMode', noClipMode: 'NoClipMode', noTargetMode: 'NoTargetMode', isResting: 'IsResting', isLoitering: 'IsLoitering', readyToLevelUp: 'ReadyToLevelUp', arrested: 'Arrested', inPrison: 'InPrison', isInBeastForm: 'IsInBeastForm', isVampire: 'Vampire', isWereboar: 'Wereboar', isWerewolf: 'Werewolf' });

const racialOverride = (e, racial) => (e?.activeEffects ?? []).find((a) => a?.kind === 'racialOverride' && a.racial === racial && !a.ended) ?? null;

/** The record CheckTrigger reads: the host's, else the entity's own flags and racial markers. */
export function playerStateOf(hooks) {
  const hosted = hooks?.playerState?.();
  if (hosted) return hosted;
  const e = playerOf(hooks);
  if (!e) return null;
  const lyc = racialOverride(e, 'lycanthropy');
  return {
    godMode: !!e.godMode, noClipMode: !!e.noClipMode, noTargetMode: !!e.noTargetMode,
    isResting: !!e.isResting, isLoitering: !!e.isLoitering, readyToLevelUp: !!e.readyToLevelUp,
    arrested: !!e.arrested, inPrison: !!e.inPrison, isInBeastForm: !!e.isInBeastForm,
    isVampire: !!racialOverride(e, 'vampirism'),
    lycanthropyType: lyc?.infectionType ?? LYCANTHROPY_TYPES.None,
  };
}

export class CurrentStateIs extends ActionTemplate {
  static typeName = 'CurrentStateIs';
  get saveShape() { return STATE_FLAGS.map((f) => [f]); }
  constructor(parentQuest) {
    super(parentQuest);
    this.isTriggerCondition = true;
    this.isAlwaysOnTriggerCondition = true;
    for (const f of STATE_FLAGS) this[f] = false;
  }
  get pattern() { return CURRENT_STATE[3]; }
  test(source) { return firstMatch(CURRENT_STATE, source); }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const a = new CurrentStateIs(parentQuest);
    let any = false;
    for (const f of STATE_FLAGS) { a[f] = m.groups?.[GROUP_OF[f]] != null; any ||= a[f]; }
    return any ? a : null;
  }
  checkTrigger(_caller) {
    const s = playerStateOf(this.parentQuest?.hooks);
    if (!s) return false;
    if (this.godMode) return !!s.godMode;
    if (this.noClipMode) return !!s.noClipMode;
    if (this.noTargetMode) return !!s.noTargetMode;
    if (this.isResting) return !!s.isResting;
    if (this.isLoitering) return !!s.isLoitering;
    if (this.readyToLevelUp) return !!s.readyToLevelUp;
    if (this.arrested) return !!s.arrested;
    if (this.inPrison) return !!s.inPrison;
    if (this.isInBeastForm) return !!s.isInBeastForm;
    if (this.isVampire) return !!s.isVampire;
    if (this.isWereboar) return s.lycanthropyType === LYCANTHROPY_TYPES.Wereboar;
    if (this.isWerewolf) return s.lycanthropyType === LYCANTHROPY_TYPES.Werewolf;
    return false;
  }
}

const HEALTH_LEVEL = Object.freeze([
  /pchealth lower than (?<minPoints>\d+)/,
  /player health is less than (?<minPoints>\d+) pt/,
  /pchealthp lower than (?<minPercent>\d+)/,
  /player health is less than (?<minPercent>\d+)%/,
]);
const FATIGUE_LEVEL = Object.freeze([
  /player fatigue is less than (?<minPoints>\d+) pt/,
  /player fatigue is less than (?<minPercent>\d+)%/,
]);

class WhenVitalLevel extends ActionTemplate {
  get saveShape() { return [['minPoints'], ['minPercent']]; }
  constructor(parentQuest) {
    super(parentQuest);
    this.isTriggerCondition = true;
    this.isAlwaysOnTriggerCondition = true;
    this.minPoints = 0;
    this.minPercent = 0;
  }
  get alternatives() { return []; }
  test(source) { return firstMatch(this.alternatives, source); }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const a = new this.constructor(parentQuest);
    a.minPoints = m.groups?.minPoints != null ? questParseInt(m.groups.minPoints) : 0;
    a.minPercent = m.groups?.minPercent != null ? questParseInt(m.groups.minPercent) : 0;
    return a;
  }
}

/** WhenHealthLevel.cs: the percent arm first (CurrentHealthPercent * 100 <= N), then the points. */
export class WhenHealthLevel extends WhenVitalLevel {
  static typeName = 'WhenHealthLevel';
  get pattern() { return HEALTH_LEVEL[3]; }
  get alternatives() { return HEALTH_LEVEL; }
  checkTrigger(_caller) {
    const e = playerOf(this.parentQuest?.hooks);
    if (!e) return false;
    const health = e.health ?? 0;
    if (this.minPercent > 0) return (health / (e.maxHealth ?? health ?? 1)) * 100 <= this.minPercent;
    if (this.minPoints > 0) return health <= this.minPoints;
    return false;
  }
}

/** WhenFatigueLevel.cs: `pt` is the sheet's number, scaled by the multiplier here. */
export class WhenFatigueLevel extends WhenVitalLevel {
  static typeName = 'WhenFatigueLevel';
  get pattern() { return FATIGUE_LEVEL[1]; }
  get alternatives() { return FATIGUE_LEVEL; }
  checkTrigger(_caller) {
    const e = playerOf(this.parentQuest?.hooks);
    if (!e) return false;
    const fatigue = e.fatigue ?? 0;
    if (this.minPercent > 0) return (fatigue * 100) / maxFatigue(e) <= this.minPercent;
    if (this.minPoints > 0) return fatigue <= this.minPoints * FATIGUE_MULTIPLIER;
    return false;
  }
}

export const qaeStateTemplates = () => [new WhenHealthLevel(null), new WhenFatigueLevel(null), new CurrentStateIs(null)];
