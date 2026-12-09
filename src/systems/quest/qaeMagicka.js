// QAE-2: ReducePlayerMagicka.cs - `reduce player magicka by N` (N percent of the maximum) or `on N` (raw), never
// below 1; the raw wins when both read, as the vitals files do (quest-pack-1 JHMG128, random-little-quests RLQtest*).
import { ActionTemplate } from './actions.js';
import { firstMatch, num, playerOf } from './qaeCommon.js';

const REDUCE_MAGICKA = Object.freeze([/reduce player magicka by (?<percent>\d+)/, /reduce player magicka on (?<amount>\d+)/]);

export function reducedMagicka(current, max, percent, amount) {
  let magicka = 0;
  if (percent > 0) magicka = Math.trunc(current - max * percent / 100);
  if (amount > 0) magicka = current - amount;
  return magicka < 1 ? 1 : magicka;
}

export class ReducePlayerMagicka extends ActionTemplate {
  static typeName = 'ReducePlayerMagicka';
  get saveShape() { return [['percent'], ['amount']]; }
  constructor(parentQuest) { super(parentQuest); this.percent = 0; this.amount = 0; }
  get pattern() { return REDUCE_MAGICKA[0]; }
  test(source) { return firstMatch(REDUCE_MAGICKA, source); }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const a = new ReducePlayerMagicka(parentQuest);
    a.percent = num(m.groups, 'percent');
    a.amount = num(m.groups, 'amount');
    return a;
  }
  update(_caller) {
    const e = playerOf(this.parentQuest?.hooks);
    if (e) e.magicka = reducedMagicka(e.magicka ?? 0, e.maxMagicka ?? e.magicka ?? 0, this.percent, this.amount);
    this.setComplete();
  }
}

export const qaeMagickaTemplates = () => [new ReducePlayerMagicka(null)];

// QUEST-3: IncreasePlayerMagicka.cs - `by N` percent of the maximum, `on N` raw (the raw wins when both read), capped
// at the maximum; WhenMagickaLevel.cs - an always-on trigger, the percent arm first (CurrentMagicka * 100 / Max <= N),
// then the points. Jagget's 2.0.0 verbs no vendored pack says yet (the next pack that does finds them registered).
const INCREASE_MAGICKA = Object.freeze([/increase player magicka by (?<percent>\d+)/, /increase player magicka on (?<amount>\d+)/]);
const MAGICKA_LEVEL = Object.freeze([/player magicka is less than (?<minPoints>\d+) pt/, /player magicka is less than (?<minPercent>\d+)%/]);

export function increasedMagicka(current, max, percent, amount) {
  let magicka = 0;
  if (percent > 0) magicka = Math.trunc(current + max * percent / 100);
  if (amount > 0) magicka = current + amount;
  return magicka > max ? max : magicka;
}

export class IncreasePlayerMagicka extends ActionTemplate {
  static typeName = 'IncreasePlayerMagicka';
  get saveShape() { return [['amount'], ['percent']]; }
  constructor(parentQuest) { super(parentQuest); this.amount = 0; this.percent = 0; }
  get pattern() { return INCREASE_MAGICKA[0]; }
  test(source) { return firstMatch(INCREASE_MAGICKA, source); }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const a = new IncreasePlayerMagicka(parentQuest);
    a.amount = num(m.groups, 'amount');
    a.percent = num(m.groups, 'percent');
    return a;
  }
  update(_caller) {
    const e = playerOf(this.parentQuest?.hooks);
    if (e) e.magicka = increasedMagicka(e.magicka ?? 0, e.maxMagicka ?? e.magicka ?? 0, this.percent, this.amount);
    this.setComplete();
  }
}

export class WhenMagickaLevel extends ActionTemplate {
  static typeName = 'WhenMagickaLevel';
  get saveShape() { return [['minPoints'], ['minPercent']]; }
  constructor(parentQuest) {
    super(parentQuest);
    this.isTriggerCondition = true;
    this.isAlwaysOnTriggerCondition = true;
    this.minPoints = 0; this.minPercent = 0;
  }
  get pattern() { return MAGICKA_LEVEL[1]; }
  test(source) { return firstMatch(MAGICKA_LEVEL, source); }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const a = new WhenMagickaLevel(parentQuest);
    a.minPoints = num(m.groups, 'minPoints');
    a.minPercent = num(m.groups, 'minPercent');
    return a;
  }
  checkTrigger(_caller) {
    const e = playerOf(this.parentQuest?.hooks);
    if (!e) return false;
    const magicka = e.magicka ?? 0;
    if (this.minPercent > 0) return (magicka * 100) / (e.maxMagicka ?? magicka) <= this.minPercent;
    if (this.minPoints > 0) return magicka <= this.minPoints;
    return false;
  }
}

export const qaeMagicka2Templates = () => [new IncreasePlayerMagicka(null), new WhenMagickaLevel(null)];
