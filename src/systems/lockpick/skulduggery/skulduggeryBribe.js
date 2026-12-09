// @ts-check
// M2-9: SKULDUGGERY - THE HALT AND THE BRIBE, pure, off the IL (vendor/skulduggery/il/).
//   Update (IL_06dc): with a crime on record, the surrender dialogue not yet shown and a city-watch knight (146)
//   loaded, Halt (IL_0838): the first EnemyClass of Team 21 (CityWatch), hostile, within 4 m, whose senses target the
//   player in sight, shows the dialogue once - BribePrompt: "Halt! You are under arrest for <crime>." / "Do you attempt
//   to bribe the guard?" Yes (3) -> BribePopup, No -> ArrestPrompt (LowerRepForCrime, RSC 15, Yes -> surrender).
//   BribePopup (IL_09b4): severity 2 for crime index 4..7 or 9 (Murder, Tax Evasion, Criminal Conspiracy, Vagrancy,
//   Piracy), 3 for 10, 11, 14 (High Treason, Pickpocketing, Loan Default), else 1; the cost 300 x severity /
//   max(1, Mercantile / 10); over your gold the "not carrying enough" box shows and the talk goes on; the talk is
//   Range(10, 100) x severity under Streetwise + Luck/10 - 5 + the region's legal rep; a failed talk arrests you ("not
//   interested"); a cost of 0 clears the crime and says you talked yourself out (and then also "agreement" - the IL
//   falls through); a cost you can pay clears the crime and says the gold changed hands (it never leaves your purse -
//   pinned); one you cannot arrests you ("almost").
import { CRIMES } from '../../crimes.js';
import { tune } from './skulduggeryTunables.js';

export const CITY_WATCH_TEAM = 'CityWatch';
export const KNIGHT_CITY_WATCH = 146;
export const HALT_RANGE = 4.0;
/** The ruleset's skulduggery.bribe.base row. */
export const bribeBase = () => tune('skulduggery.bribe.base');
export const SEVERITY_TWO = Object.freeze([CRIMES.Murder, CRIMES.Tax_Evasion, CRIMES.Criminal_Conspiracy, CRIMES.Vagrancy, CRIMES.Piracy]);
export const SEVERITY_THREE = Object.freeze([CRIMES.High_Treason, CRIMES.Pickpocketing, CRIMES.LoanDefault]);
export const CRIME_WORDS = Object.freeze(['attempted breaking entering', 'trespassing', 'breaking and entering', 'assault', 'murder', 'tax evasion', 'criminal conspiracy', 'vagrancy', 'smuggling', 'piracy', 'high treason', 'pickpocketing', 'theft', 'treason', 'loan default']);
export const HALT_TEXT = (crime) => `Halt! You are under arrest for ${crime}.`;
export const BRIBE_ASK = 'Do you attempt to bribe the guard?';
export const NOT_ENOUGH_GOLD = 'You are not carrying enough gold to pay the guard.';
export const TALKED_OUT = Object.freeze(['You manage to talk yourself out of the situation.', ' ', 'The guard leaves you alone without even taking a bribe.']);
export const AGREEMENT = (cost) => Object.freeze(['You come to an agreement with the guard.', ' ', `${cost} gold changes hands and you part ways.`]);
export const ALMOST = (cost) => Object.freeze(['You almost come to an agreement with the guard.', ' ', `But you do not have the ${cost} gold he demands.`]);
export const NOT_INTERESTED = 'The guard is not interested in your attempts at a conversation.';
export const SURRENDER_RSC = 15;

/** CrimeComitted: the crime's word, or "being a <race>" for one off the list. */
export const crimeWord = (crime, raceName = '') => CRIME_WORDS[crime - 1] ?? `being a ${raceName}`;

/** Halt: the guard that stops you (the first that qualifies), or null. `guards` = `{ team, hostile, distance,
 *  targetsPlayer, inSight }` each. */
export function haltingGuard(guards, { crime = 0, haveShown = false, cityWatchLoaded = 0 } = {}) {
  if (haveShown || !crime || cityWatchLoaded <= 0) return null;
  for (const g of guards ?? []) {
    if (g?.team !== CITY_WATCH_TEAM || !g.hostile || !(g.distance < HALT_RANGE)) continue;
    if (g.targetsPlayer && g.inSight) return g;
  }
  return null;
}

export function bribeSeverity(crime) {
  if (SEVERITY_TWO.includes(crime)) return 2;
  if (SEVERITY_THREE.includes(crime)) return 3;
  return 1;
}
/** CalculateBribeCost: 300 x severity / max(1, Mercantile / 10), never under 0. */
export const bribeCost = (severity, mercantile) => Math.max(0, Math.trunc((bribeBase() * severity) / Math.max(1, Math.trunc((Number(mercantile) || 0) / 10))));

/**
 * BribePopup: `{ cost, boxes: [lines[]], cleared, arrest }`. `roll01` is the one Range(10, 100) draw.
 */
export function bribeOutcome({ crime = 0, legalRep = 0, streetwise = 0, luck = 50, mercantile = 0, gold = 0, roll01 = 0.5 } = {}) {
  const severity = bribeSeverity(crime);
  const cost = bribeCost(severity, mercantile);
  const boxes = [];
  const canPay = cost <= gold;
  if (!canPay) boxes.push([NOT_ENOUGH_GOLD]);
  const talk = streetwise + Math.trunc(luck / 10) - 5;
  const talked = (10 + Math.floor(Number(roll01) * 90)) * severity < talk + legalRep;
  if (!talked) { boxes.push([NOT_INTERESTED]); return { cost, severity, boxes, cleared: false, arrest: true }; }
  let cleared = false;
  if (cost === 0) { cleared = true; boxes.push([...TALKED_OUT]); }
  if (canPay) { cleared = true; boxes.push([...AGREEMENT(cost)]); return { cost, severity, boxes, cleared, arrest: false }; }
  boxes.push([...ALMOST(cost)]);
  return { cost, severity, boxes, cleared, arrest: true };
}
