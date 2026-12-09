// MB-0.5: four more of Jagget's Quest Actions Extension actions (2.0.0, github.com/Jagget/
// QuestActionsExtension at 56a407e, Actions/*.cs), the ones Harbinger451's packs say beyond FORAGE1's four - Adoring
// Fans (`increase player health by N%`, `increase player fatigue by N%`, `player legal-repute is lower than -N`) and
// Prostitutes And Lovers (`reduce player health by N`). Each restates one file's behaviour; nothing of the mod is
// carried. Jagget is credited beside the packs that need him.
//
//   reduce player health by N [every S seconds [T times] [can kill]]   ReducePlayerHealth.cs   N percent of the max a
//                                                                       tick, floor 1 (0 with `can kill`); `on N` raw
//   increase player health by N | on N                                  IncreasePlayerHealth.cs  capped at the max
//   increase player fatigue by N | on N                                 IncreasePlayerFatigue.cs  capped at the max
//   player legal-repute is lower|higher than N                          PlayerLegalReputeIs.cs   an always-on trigger
//                                                                       over the current region's legal rep
//
// The hyphen is QAE's: Adoring Fans writes `player legal repute is lower than -40` (no hyphen), which matches no
// alternative, so DFU drops the line and the pack's follower never leaves over legal rep - pinned as-is (MB-Q2 decides
// whether to patch the pack's text). ReducePlayerHealth ticks on the WALL clock (Time.realtimeSinceStartup), not the
// game's: `hooks.realSeconds` (performance.now/1000 when the host has none).

import { ActionTemplate } from './actions.js';
import { maxFatigue } from '../statMods.js';
import { playerOf } from './qaeCommon.js';

const num = (g, k) => (g?.[k] != null ? Number(g[k]) : 0);
function firstMatch(alternatives, source) {
  let best = null;
  alternatives.forEach((re, i) => {
    const m = re.exec(source);
    if (m && (!best || m.index < best.m.index)) best = { m, i };
  });
  return best?.m ?? null;
}
const realSeconds = (hooks) => hooks?.realSeconds?.() ?? (typeof performance !== 'undefined' ? performance.now() / 1000 : Date.now() / 1000);
const maxHealthOf = (e) => e.maxHealth ?? e.health ?? 0;
/** court.js legalRepOf, restated so the quest law pulls no court/talk module in: the region's legal rep, 0 where none. */
const legalRepOf = (player, regionIndex) => player.legalRep?.[regionIndex] ?? 0;

const REDUCE_HEALTH = Object.freeze([
  /reduce player health by (?<percent>\d+) every (?<interval>\d+) seconds (?<numberOfTimes>\d+) times(?<cankill> can kill)/,
  /reduce player health by (?<percent>\d+) every (?<interval>\d+) seconds (?<numberOfTimes>\d+) times/,
  /reduce player health by (?<percent>\d+) every (?<interval>\d+) seconds(?<cankill> can kill)/,
  /reduce player health by (?<percent>\d+) every (?<interval>\d+) seconds/,
  /reduce player health by (?<percent>\d+)/,
  /reduce player health on (?<amount>\d+)/,
]);
/** An interval with no count runs "forever" - the file's own 1000000. */
export const REDUCE_HEALTH_FOREVER = 1000000;

/** ReducePlayerHealth.cs: a percent of the maximum (or `on N` raw) every `interval` wall seconds, `numberOfTimes` ticks; never below 1 unless `can kill`. */
export class ReducePlayerHealth extends ActionTemplate {
  static typeName = 'ReducePlayerHealth';
  get saveShape() { return [['cankill'], ['amount'], ['interval'], ['numberOfTimes'], ['percent']]; }
  constructor(parentQuest) {
    super(parentQuest);
    this.cankill = false; this.amount = 0; this.interval = 0; this.numberOfTimes = 0; this.percent = 0;
    this.nextTick = 0;   // _nextTick: not saved, a restored action ticks at once
  }
  get pattern() { return REDUCE_HEALTH[4]; }
  test(source) { return firstMatch(REDUCE_HEALTH, source); }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const g = m.groups ?? {};
    const a = new ReducePlayerHealth(parentQuest);
    a.amount = num(g, 'amount');
    a.cankill = g.cankill != null;
    a.interval = num(g, 'interval');
    a.numberOfTimes = g.numberOfTimes != null ? Number(g.numberOfTimes) : g.interval != null ? REDUCE_HEALTH_FOREVER : 1;
    a.percent = num(g, 'percent');
    return a;
  }
  update(_caller) {
    const hooks = this.parentQuest?.hooks;
    const now = realSeconds(hooks);
    if (now < this.nextTick) return;
    if (this.numberOfTimes > 0) {
      this.numberOfTimes -= 1;
      const e = playerOf(hooks);
      if (e) {
        let health = 0;
        if (this.percent > 0) health = Math.trunc((e.health ?? 0) - maxHealthOf(e) * this.percent / 100);
        if (this.amount > 0) health = (e.health ?? 0) - this.amount;
        if (health < 1) health = this.cankill ? 0 : 1;
        e.health = health;
      }
    } else {
      this.setComplete();
    }
    this.nextTick = now + this.interval;
  }
}

const INCREASE_HEALTH = Object.freeze([/increase player health by (?<percent>\d+)/, /increase player health on (?<amount>\d+)/]);
const INCREASE_FATIGUE = Object.freeze([/increase player fatigue by (?<percent>\d+)/, /increase player fatigue on (?<amount>\d+)/]);

/** Increase*.cs: `by N` adds N percent of the maximum, `on N` adds N raw (the raw amount wins when both read), capped at the maximum. */
function increased(current, max, percent, amount) {
  let v = 0;
  if (percent > 0) v = Math.trunc(current + max * percent / 100);
  if (amount > 0) v = current + amount;
  return Math.min(max, v);
}

class IncreaseVital extends ActionTemplate {
  get saveShape() { return [['amount'], ['percent']]; }
  constructor(parentQuest) { super(parentQuest); this.amount = 0; this.percent = 0; }
  test(source) { return firstMatch(this.alternatives, source); }
  get alternatives() { return []; }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const a = new this.constructor(parentQuest);
    a.amount = num(m.groups, 'amount');
    a.percent = num(m.groups, 'percent');
    return a;
  }
}

/** IncreasePlayerHealth.cs. */
export class IncreasePlayerHealth extends IncreaseVital {
  static typeName = 'IncreasePlayerHealth';
  get pattern() { return INCREASE_HEALTH[0]; }
  get alternatives() { return INCREASE_HEALTH; }
  update(_caller) {
    const e = playerOf(this.parentQuest?.hooks);
    if (e) e.health = increased(e.health ?? 0, maxHealthOf(e), this.percent, this.amount);
    this.setComplete();
  }
}

/** IncreasePlayerFatigue.cs - over the raw x64 fatigue, as ReducePlayerFatigue reads it. */
export class IncreasePlayerFatigue extends IncreaseVital {
  static typeName = 'IncreasePlayerFatigue';
  get pattern() { return INCREASE_FATIGUE[0]; }
  get alternatives() { return INCREASE_FATIGUE; }
  update(_caller) {
    const e = playerOf(this.parentQuest?.hooks);
    if (e) e.fatigue = increased(e.fatigue ?? 0, maxFatigue(e), this.percent, this.amount);
    this.setComplete();
  }
}

const LEGAL_REPUTE = Object.freeze([
  /player legal-repute is (?<lower>lower) than (?<amount>[+-]?\d+)/,
  /player legal-repute is (?<higher>higher) than (?<amount>[+-]?\d+)/,
]);

/** PlayerLegalReputeIs.cs: always-on; `lower` holds at rep <= N, `higher` at rep >= N, over the region the player stands in. */
export class PlayerLegalReputeIs extends ActionTemplate {
  static typeName = 'PlayerLegalReputeIs';
  get saveShape() { return [['amount'], ['lower']]; }
  constructor(parentQuest) {
    super(parentQuest);
    this.isTriggerCondition = true;
    this.isAlwaysOnTriggerCondition = true;
    this.amount = 0; this.lower = false;
  }
  get pattern() { return LEGAL_REPUTE[0]; }
  test(source) { return firstMatch(LEGAL_REPUTE, source); }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const lower = m.groups?.lower != null;
    const higher = m.groups?.higher != null;
    if (lower === higher) return null;   // the file's two syntax refusals: neither, or both
    const a = new PlayerLegalReputeIs(parentQuest);
    a.amount = Number(m.groups.amount);
    a.lower = lower;
    return a;
  }
  checkTrigger(_caller) {
    const hooks = this.parentQuest?.hooks;
    const e = playerOf(hooks);
    if (!e) return false;
    const rep = hooks.legalRep?.() ?? legalRepOf(e, hooks.world?.currentRegionIndex?.() ?? 0);
    return this.lower ? rep <= this.amount : rep >= this.amount;
  }
}

/** The four, for questActionsExtensionTemplates to carry. */
export const qaeVitalTemplates = () => [new ReducePlayerHealth(null), new IncreasePlayerHealth(null), new IncreasePlayerFatigue(null), new PlayerLegalReputeIs(null)];
