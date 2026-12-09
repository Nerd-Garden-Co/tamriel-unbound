// @ts-check
// ER-5 (design "Death, injury and welfare"; ENDURANCE-PLAN default 2: per event): never without warning, never from
// one bad input - the collapse treated inside TREAT_MIN lives, the sanctioned ladder pulls rather than kills unless
// the rider rides on, grand races and the Great Race and war games are permanent; the breakdown line; the welfare
// record that travels with the horse and the points that ban a rider; rider injury and death by the sandbox's rule.
import { tune } from './raceTunables.js';
import { tune as tune1 } from './husbandryTunables.js';
import { tune as tune6 } from './riderTunables.js';
import { stream } from './seedStream.js';

export const PERMANENT_FORMATS = Object.freeze(['great-race', 'war-games']);
export const WELFARE_EVENTS = Object.freeze(['collapse', 'lamenessPull', 'whipPenalty', 'neglect', 'doping']);
/** ER-8: each race-side event is one of ER-6's offences; its points are that row's, declared once. */
export const OFFENCE_OF_EVENT = Object.freeze({ collapse: 'collapse', lamenessPull: 'lameness-pull', whipPenalty: 'whip', neglect: 'neglect', doping: 'doping' });

/** The event's rule: a pull on the sanctioned ladder, permanent on grand races, the Great Race, war games, and wherever the record says so. @param {{ tier: string, format_kind: string, permadeath: boolean }} c */
export function deathRule(c) {
  const permanent = c.permadeath || c.tier === 'grand' || PERMANENT_FORMATS.includes(c.format_kind);
  return { permanent, rule: permanent ? 'permanent' : 'pull', shownOnEntryCard: true };
}

/** The Exhausted state: treated inside the window it lives (half the time with a permanent Hardiness loss and the Soured quirk), untreated it dies; every collapse adds the rest. @param {{ treatedAfterMin: number|null, rule: string, rodeOn?: boolean }} r @param {string} seedKey */
export function collapse(r, seedKey) {
  const treated = r.treatedAfterMin != null && r.treatedAfterMin <= tune6('endurance.welfare.TREAT_WINDOW_MIN');
  const restDays = tune1('endurance.train.REST_COLLAPSE_DAYS');
  if (!treated) {
    const dies = r.rule === 'permanent' || r.rodeOn === true;
    return { alive: !dies, hardinessLoss: dies ? 0 : 0, soured: !dies, restDays: dies ? 0 : restDays, outcome: dies ? 'died' : 'pulled-untreated', welfare: 'collapse' };
  }
  const loss = stream('collapse', seedKey)() < tune6('endurance.welfare.PERMANENT_LOSS_CHANCE');
  return { alive: true, hardinessLoss: loss ? tune6('endurance.welfare.PERMANENT_HARDINESS_LOSS') : 0, soured: loss, restDays, outcome: 'treated', welfare: 'collapse' };
}

/** The breakdown: galloping on damage over the line rolls a catastrophic breakdown each kilometre; the horse survives lame, led. */
export function breakdownRoll(damage, gait, seedKey, km) {
  if (!(gait === 'gallop' && damage > tune6('endurance.welfare.BREAKDOWN_DAMAGE'))) return { broke: false, chance: 0 };
  const chance = tune('endurance.welfare.BREAKDOWN_PER_KM');
  return { broke: stream('breakdown', seedKey, String(km))() < chance, chance };
}

/** @typedef {{ kind: string, event: string, day: number }} WelfareEntry */

/** The record travels with the horse: a new entry appended. @param {readonly WelfareEntry[]} record */
export const recordWelfare = (record, kind, event, day) => (WELFARE_EVENTS.includes(kind) ? [...record, { kind, event, day }] : [...record]);

/** The rider's penalty points over their horses' records, and what they cost. @param {readonly WelfareEntry[]} record */
export function penaltyPoints(record) {
  const points = record.reduce((a, e) => a + (WELFARE_EVENTS.includes(e.kind) ? tune6(`endurance.welfare.POINTS.${OFFENCE_OF_EVENT[e.kind]}`) : 0), 0);
  return { points, rideBan: points >= tune6('endurance.welfare.BAN_AT'), sanctionLost: points >= tune6('endurance.welfare.LOSS_AT') };
}

/** Rider injury halves riding stamina for days. */
export const riderInjury = (days = tune('endurance.welfare.RIDER_INJURY_DAYS')) => ({ days: Math.max(0, days), staminaMult: tune6('endurance.injury.STAMINA_MULT') });

/** Rider death: the sandbox's rule; without permadeath the rider drops at the last gate, out of the race, the horse wanders until caught. */
export const riderDeath = (sandboxPermadeath) => (sandboxPermadeath ? { dead: true, dropsAtLastGate: false, horseWanders: true, outOfRace: true } : { dead: false, dropsAtLastGate: true, horseWanders: true, outOfRace: true });
