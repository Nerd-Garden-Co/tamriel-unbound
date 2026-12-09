// @ts-check
// ER-7 (design "Where money goes"): feed by body condition and keeper (ER-1's bill), shoes and boots, a fitted saddle
// from the horse's measurements, electrolytes and mash, vet bills, the Trainer, NPC crew, insurance against death on
// permadeath events, stable buildings and their upkeep. Prices are the ruleset's; the purse is the server's.
import { tune } from './circuitTunables.js';
import { feedBill } from './feeding.js';

export const BUILDINGS = Object.freeze(['stalls', 'roundPen', 'pond', 'hillTrack', 'quarantine']);
/** What a building unlocks: the yard's activities (ER-1's) and the horses it houses. */
export const BUILDING_UNLOCKS = Object.freeze({ stalls: 'horses', roundPen: 'desensitising', pond: 'swimming', hillTrack: 'hillRepeats', quarantine: 'quarantine' });

export const trainerFee = ({ sessions = 0, teachings = 0 }) => Math.max(0, sessions) * tune('endurance.sink.TRAINER_SESSION_GOLD') + Math.max(0, teachings) * tune('endurance.sink.TRAINER_TEACH_GOLD');
export const vetBill = ({ visits = 0, grade3 = 0 }) => Math.max(0, visits) * tune('endurance.sink.VET_VISIT_GOLD') + Math.max(0, grade3) * tune('endurance.sink.VET_GRADE3_GOLD');
/** Shoes wear by the kilometre; a set each SHOES_LAST_KM, boots on top. */
export const farrierBill = ({ km = 0, boots = false }) => Math.ceil(Math.max(0, km) / tune('endurance.sink.SHOES_LAST_KM')) * tune('endurance.sink.FARRIER_SET_GOLD') + (boots ? tune('endurance.sink.BOOTS_GOLD') : 0);
export const crewHire = (days) => Math.max(0, Math.floor(days)) * tune('endurance.sink.CREW_NPC_DAY_GOLD');
/** A saddle fitted to the horse: the base plus its weight. */
export const saddleFit = (horseKg) => Math.floor(tune('endurance.sink.SADDLE_BASE_GOLD') + Math.max(0, horseKg) * tune('endurance.sink.SADDLE_PER_KG'));
export const holdKit = ({ electrolytes = 0, mashes = 0 }) => Math.max(0, electrolytes) * tune('endurance.sink.ELECTROLYTES_GOLD') + Math.max(0, mashes) * tune('endurance.sink.MASH_GOLD');
/** Insurance against death: a premium at the rate of the horse's value on a permadeath event, nothing on a pull-and-rest one; the payout its share. */
export function insurance(value, { permadeath = false }) {
  if (!permadeath) return Object.freeze({ premium: 0, payout: 0, offered: false });
  const v = Math.max(0, value);
  return Object.freeze({ premium: Math.floor(v * tune('endurance.sink.INSURANCE_RATE')), payout: Math.floor(v * tune('endurance.sink.INSURANCE_PAYOUT')), offered: true });
}
export const buildingPrice = (b) => (BUILDINGS.includes(b) ? tune(`endurance.sink.BUILDING_GOLD.${b}`) : null);
/** A stable's month: every building's upkeep and every horse's feed (ER-1's bill over its units and keeper). @param {readonly string[]} buildings @param {readonly { feedUnits: number, quirks?: readonly string[] }[]} horses */
export function monthlyUpkeep(buildings, horses) {
  let upkeep = 0;
  for (const b of buildings) if (BUILDINGS.includes(b)) upkeep += tune(`endurance.sink.BUILDING_UPKEEP.${b}`);
  let feed = 0;
  for (const h of horses) feed += feedBill(h.feedUnits, [...(h.quirks ?? [])]);
  return Object.freeze({ upkeep, feed, total: upkeep + feed });
}
/** Horses a yard houses: STALL_HORSES per stalls building. @param {readonly string[]} buildings */
export const horseCap = (buildings) => buildings.filter((b) => b === 'stalls').length * tune('endurance.sink.STALL_HORSES');
