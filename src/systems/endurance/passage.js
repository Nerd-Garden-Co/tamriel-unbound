// @ts-check
// ER-7 (design "Passage", "Fast ships are cruel ships", "Tides and charters"): player captains sell passage, a
// horse-barge is a business, a rival can charter the only hull in port. The price per horse and rider per day of the
// passage by the hull's kind; the whole hull chartered at a multiple. The horse's state at sea is ER-5's law; the
// voyage's cost and the captain's record are here. Charters are the server's rows over the sea lanes' seams.
import { tune } from './circuitTunables.js';

export const HULL_KINDS = Object.freeze(['cutter', 'barge', 'ferry']);
const MIN_PER_DAY = 1440;
const kindMult = (kind) => (kind === 'barge' ? tune('endurance.passage.BARGE_MULT') : kind === 'ferry' ? tune('endurance.passage.FERRY_MULT') : tune('endurance.passage.CUTTER_MULT'));
/** Only a barge lets a horse walk the deck. */
export const deckWalk = (kind) => kind === 'barge';

/** The passage's price: days at the hull's pace, per horse and per rider, by the hull's kind. */
export function passagePrice({ km, kmPerDay, kind = 'cutter', horses = 1, riders = 1 }) {
  if (!(km > 0) || !(kmPerDay > 0) || !HULL_KINDS.includes(kind)) return null;
  const days = km / kmPerDay;
  const gold = days * (Math.max(0, horses) * tune('endurance.passage.PER_HORSE_DAY_GOLD') * kindMult(kind) + Math.max(0, riders) * tune('endurance.passage.RIDER_DAY_GOLD'));
  return Object.freeze({ days, minutes: days * MIN_PER_DAY, gold: Math.ceil(gold), kind, deckWalk: deckWalk(kind) });
}
/** A charter of the whole hull: her berths' passage at the charter multiple; the port's only hull chartered leaves the rest waiting. */
export function charter({ km, kmPerDay, kind = 'cutter', berths = 1, onlyHull = false }) {
  const p = passagePrice({ km, kmPerDay, kind, horses: Math.max(1, berths), riders: Math.max(1, berths) });
  if (!p) return null;
  return Object.freeze({ gold: Math.ceil(p.gold * tune('endurance.passage.CHARTER_MULT')), days: p.days, berths: Math.max(1, berths), othersWait: onlyHull });
}
/** The captain's record of a voyage: horses landed fit, lost at sea (a wreck), and whether the voyage was clean. @param {readonly { fit: boolean, lost?: boolean }[]} horses */
export function voyageRecord(horses) {
  const landedFit = horses.filter((h) => !h.lost && h.fit).length;
  const lost = horses.filter((h) => h.lost).length;
  return Object.freeze({ landedFit, lost, landed: horses.length - lost, noLoss: lost === 0 });
}
