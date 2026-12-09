// QUEST-3: the two foe triggers of Jagget's 2.0.0 (56a407e), restated over the port's seams.
//   enemy _foe_ health is lower than H% [and higher than L%]   EnemyHealthLowerHigher.cs  always-on; the quest foe
//       standing, injured once (Foe.InjuredTrigger), its spawned entity's health as a rounded percent in [L, H];
//       H clamped 0..99 (0 drops the line), L clamped 1..H (L >= H drops it). `hooks.resourceVitals(foe)` answers the
//       standing entity's { health, maxHealth } (world.js's foe pool), null where none stands.
//   player slain N enemies of class _foe_ [at _place_ | at any <placeType>]   KilledEnemiesOfClass.cs  a trigger
//       (not always-on) counting EnemyDeath events whose target was the player and whose mobile is the Quests-Foes
//       id, at the quest's place (Place.IsPlayerHere) or a place type (p1 0 building / 1 dungeon, p2/p3 as the
//       Places table says; any other p1 throws, as an unknown foe or place type does). The port's host keeps the
//       deaths in a numbered ring (`hooks.enemyDeathsSince(seq)` -> [{ seq, mobileId, targetIsPlayer }]); the
//       trigger reads them on its poll, so the place is the player's AT THE READ, a tick after the death - the one
//       departure from the C#'s listener, recorded. The count rides the save, the ring's position does not: a
//       restored trigger counts from the deaths after its first read (`hooks.enemyDeathSeq()`).
import { ActionTemplate } from './actions.js';
import { Symbol as QuestSymbol } from './symbol.js';
import { parseInt as questParseInt } from './parseUtils.js';
import { foesTable, placesTable } from './tables.js';
import { customParseInt, isPlayerAtBuildingType, isPlayerAtDungeonType } from './place.js';
import { firstMatch } from './qaeCommon.js';

const ENEMY_HEALTH = Object.freeze([
  /enemy (?<aFoe>[a-zA-Z0-9_.-]+) health is lower than (?<highLimit>\d+)% and higher than (?<lowLimit>\d+)%/,
  /enemy (?<aFoe>[a-zA-Z0-9_.-]+) health is lower than (?<highLimit>\d+)%/,
]);
const KILLED = Object.freeze([
  /player slain (?<amount>\d+) enemies of class (?<aFoe>\w+) at any (?<placeType>\w+)/,
  /player slain (?<amount>\d+) enemies of class (?<aFoe>\w+) at (?<aPlace>\w+)/,
  /player slain (?<amount>\d+) enemies of class (?<aFoe>\w+)/,
]);
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
/** Mathf.RoundToInt is Math.Round's banker's rounding: a half goes to the even neighbour. */
export function roundHalfEven(x) {
  const f = Math.floor(x);
  const d = x - f;
  if (d < 0.5) return f;
  if (d > 0.5) return f + 1;
  return f % 2 === 0 ? f : f + 1;
}

export class EnemyHealthLowerHigher extends ActionTemplate {
  static typeName = 'EnemyHealthLowerHigher';
  get saveShape() { return [['highLimit'], ['lowLimit'], ['aFoe', 'sym']]; }
  constructor(parentQuest) {
    super(parentQuest);
    this.isTriggerCondition = true;
    this.isAlwaysOnTriggerCondition = true;
    this.highLimit = 0; this.lowLimit = 0; this.aFoe = null;
  }
  get pattern() { return ENEMY_HEALTH[1]; }
  test(source) { return firstMatch(ENEMY_HEALTH, source); }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const highLimit = m.groups.highLimit != null ? clamp(questParseInt(m.groups.highLimit), 0, 99) : 0;
    if (highLimit === 0) return null;
    const lowLimit = m.groups.lowLimit != null ? clamp(questParseInt(m.groups.lowLimit), 1, highLimit) : 1;
    if (lowLimit >= highLimit) return null;
    const a = new EnemyHealthLowerHigher(parentQuest);
    a.highLimit = highLimit;
    a.lowLimit = lowLimit;
    a.aFoe = m.groups.aFoe != null ? new QuestSymbol(m.groups.aFoe) : null;
    return a;
  }
  checkTrigger(_caller) {
    const foe = this.parentQuest?.getFoe?.(this.aFoe) ?? null;
    if (!foe) return false;
    if (foe.isHidden || !foe.injuredTrigger) return false;
    const v = this.parentQuest?.hooks?.resourceVitals?.(foe) ?? null;
    if (!v) return false;
    const healthPercent = roundHalfEven((100 * v.health) / v.maxHealth);
    return this.lowLimit <= healthPercent && healthPercent <= this.highLimit;
  }
}

export class KilledEnemiesOfClass extends ActionTemplate {
  static typeName = 'KilledEnemiesOfClass';
  get saveShape() { return [['foeTypeID'], ['placeSymbol', 'sym'], ['targetAmount'], ['killedAmount'], ['p1'], ['p2'], ['p3']]; }
  constructor(parentQuest) {
    super(parentQuest);
    this.isTriggerCondition = true;
    this.foeTypeID = -1; this.placeSymbol = null; this.targetAmount = 0; this.killedAmount = 0; this.p1 = -1; this.p2 = -100; this.p3 = -100;
    this.seen = null;   // the ring's position, this session's: read from the host at the first poll
  }
  get pattern() { return KILLED[2]; }
  test(source) { return firstMatch(KILLED, source); }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const amount = questParseInt(m.groups.amount);
    let foeTypeID = -1;
    if (m.groups.aFoe != null) {
      const foes = foesTable();
      if (foes.hasValue(m.groups.aFoe)) foeTypeID = questParseInt(foes.getValue('id', m.groups.aFoe));
      else throw new Error(`KilledEnemiesOfClass: Foes data table does not contain an entry for ${m.groups.aFoe}`);
    }
    const placeSymbol = m.groups.aPlace != null ? new QuestSymbol(m.groups.aPlace) : null;
    let p1 = -1, p2 = -100, p3 = -100;
    if (m.groups.placeType != null) {
      const name = m.groups.placeType;
      const places = placesTable();
      if (places.hasValue(name)) {
        p1 = customParseInt(places.getValue('p1', name));
        if (p1 !== 0 && p1 !== 1) throw new Error('KilledEnemiesOfClass: This trigger condition can only be used with building types (p1=0) and dungeon types (p1=1) in Quests-Places table.');
        p2 = customParseInt(places.getValue('p2', name));
        p3 = customParseInt(places.getValue('p3', name));
      } else {
        throw new Error(`KilledEnemiesOfClass: Could not find place type name in data table: '${name}'`);
      }
    }
    if (foeTypeID < 0) return null;
    if (amount <= 0) return null;
    const a = new KilledEnemiesOfClass(parentQuest);
    a.foeTypeID = foeTypeID; a.placeSymbol = placeSymbol; a.targetAmount = amount; a.killedAmount = 0; a.p1 = p1; a.p2 = p2; a.p3 = p3;
    return a;
  }
  /** EnemyDeath_OnEnemyDeath over the deaths since the last read. */
  count() {
    const hooks = this.parentQuest?.hooks;
    if (this.seen == null) this.seen = hooks?.enemyDeathSeq?.() ?? 0;
    const deaths = hooks?.enemyDeathsSince?.(this.seen) ?? [];
    for (const d of deaths) {
      this.seen = Math.max(this.seen, d.seq ?? this.seen);
      if (!d.targetIsPlayer) continue;
      if (d.mobileId !== this.foeTypeID) continue;
      const shouldCheckPlaceType = this.p2 + this.p3 > -200;
      let isCorrectPlace = true;
      if (this.placeSymbol) {
        const place = this.parentQuest?.getPlace?.(this.placeSymbol) ?? null;
        if (!place) continue;
        isCorrectPlace = !!place.isPlayerHere?.();
      }
      let isCorrectPlaceType = true;
      if (shouldCheckPlaceType) {
        const world = hooks?.world ?? null;
        isCorrectPlaceType = this.p1 === 1 ? isPlayerAtDungeonType(world, this.p2) : isPlayerAtBuildingType(world, this.p2, this.p3);
      }
      if (isCorrectPlace && isCorrectPlaceType) this.killedAmount += 1;
    }
  }
  checkTrigger(_caller) {
    this.count();
    return this.killedAmount >= this.targetAmount;
  }
}

export const qaeFoesTemplates = () => [new EnemyHealthLowerHigher(null), new KilledEnemiesOfClass(null)];
