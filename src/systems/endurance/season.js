// @ts-check
// ER-7 (design "The season"): Nirn's twelve months, the calendar repeating each year so a stable always has something
// to breed toward - winter's Frost Run, war games and match races; spring's LDs, Classics and foaling; the Hundreds;
// the summer's heat rides and the Great Race; autumn's championships; the close, when rankings freeze and stud bookings
// open. Months are the port's indices (0 = Morning Star, 11 = Evening Star, 30 days each); a season is one Nirn year.
import { tune } from './circuitTunables.js';

export const MONTH_NAMES = Object.freeze(['Morning Star', "Sun's Dawn", 'First Seed', "Rain's Hand", 'Second Seed', 'Midyear', "Sun's Height", 'Last Seed', 'Hearthfire', 'Frostfall', "Sun's Dusk", 'Evening Star']);
export const PHASES = Object.freeze(['winter', 'spring', 'hundreds', 'summer', 'autumn', 'close']);
/** @typedef {{ id: string, name: string, format: string, tier: string, months: readonly number[], atlas: boolean, where: string }} CalendarEvent */
/**
 * The design's calendar as rows. `atlas` rows are courses past the Iliac Bay (ENDURANCE-PLAN default 10: data held
 * behind `nirn-isles` until the atlas lands); the Bay rows run now.
 * @type {readonly CalendarEvent[]}
 */
export const CALENDAR = Object.freeze([
  Object.freeze({ id: 'frost-run', name: 'The Frost Run', format: 'sail', tier: 'staged', months: Object.freeze([0, 1]), atlas: true, where: 'Windhelm to Solstheim' }),
  Object.freeze({ id: 'skyrim-war-games', name: 'Skyrim war games', format: 'war', tier: 'street', months: Object.freeze([0, 1]), atlas: true, where: 'Skyrim' }),
  Object.freeze({ id: 'city-match-season', name: 'Match-race season', format: 'match', tier: 'street', months: Object.freeze([0, 1]), atlas: false, where: 'the cities' }),
  Object.freeze({ id: 'ld-classic-open', name: 'LD and Classic rides', format: 'endurance', tier: 'ld', months: Object.freeze([2, 3]), atlas: false, where: 'the Bay' }),
  Object.freeze({ id: 'bay-mouth', name: 'The Bay Mouth', format: 'sail', tier: 'ld', months: Object.freeze([2, 3]), atlas: false, where: 'Daggerfall quay to Sentinel' }),
  Object.freeze({ id: 'bjoulsae-hundred', name: 'The Bjoulsae Hundred', format: 'endurance', tier: 'hundred', months: Object.freeze([4, 5]), atlas: false, where: 'the Bjoulsae basin' }),
  Object.freeze({ id: 'dragontail-hundred', name: 'The Dragontail Hundred', format: 'endurance', tier: 'hundred', months: Object.freeze([4, 5]), atlas: false, where: 'the Dragontail mountains' }),
  Object.freeze({ id: 'reach-hundred', name: 'The Reach Hundred', format: 'endurance', tier: 'hundred', months: Object.freeze([4, 5]), atlas: true, where: 'the Reach' }),
  Object.freeze({ id: 'imperial-post', name: 'The Imperial Post', format: 'staged', tier: 'grand', months: Object.freeze([4, 5]), atlas: true, where: 'the Imperial City' }),
  Object.freeze({ id: 'alikr-hundred', name: "The Alik'r Hundred", format: 'endurance', tier: 'hundred', months: Object.freeze([6, 7]), atlas: false, where: "the Alik'r, at dawn" }),
  Object.freeze({ id: 'sentinel-hegathe', name: 'Sentinel to Hegathe', format: 'staged', tier: 'staged', months: Object.freeze([6, 7]), atlas: false, where: 'the desert road' }),
  Object.freeze({ id: 'abecean-crossing', name: 'The Abecean Crossing', format: 'sail', tier: 'staged', months: Object.freeze([6, 7]), atlas: true, where: 'Skywatch to Anvil' }),
  Object.freeze({ id: 'great-race', name: 'The Great Race', format: 'great', tier: 'grand', months: Object.freeze([6, 7]), atlas: false, where: 'departs Daggerfall' }),
  Object.freeze({ id: 'grazelands-hundred', name: 'The Grazelands Hundred', format: 'endurance', tier: 'hundred', months: Object.freeze([8, 9]), atlas: true, where: 'Vvardenfell' }),
  Object.freeze({ id: 'skyrims-spine', name: "Skyrim's Spine", format: 'staged', tier: 'staged', months: Object.freeze([8, 9]), atlas: true, where: 'Solitude to Windhelm' }),
  Object.freeze({ id: 'topal-run', name: 'The Topal Run', format: 'staged', tier: 'staged', months: Object.freeze([8, 9]), atlas: true, where: 'Leyawiin to Lilmoth' }),
  Object.freeze({ id: 'bc-championships', name: 'Best Condition championships', format: 'endurance', tier: 'classic', months: Object.freeze([8, 9]), atlas: false, where: 'the Bay' }),
  Object.freeze({ id: 'the-continent', name: 'The Continent finishes', format: 'staged', tier: 'grand', months: Object.freeze([10, 11]), atlas: true, where: 'Necrom' }),
]);

const monthOk = (m) => Number.isInteger(m) && m >= 0 && m < 12;
/** The events of a month; atlas rows only when the atlas is in. */
export const eventsInMonth = (month, { atlas = false } = {}) => (monthOk(month) ? CALENDAR.filter((e) => e.months.includes(month) && (atlas || !e.atlas)) : []);

/** The month's phase of the season. */
export function phaseOf(month) {
  if (!monthOk(month)) return null;
  if (month >= tune('endurance.season.BOOKINGS_OPEN_MONTH')) return 'close';
  if (month <= tune('endurance.season.MATCH_SEASON_TO_MONTH')) return 'winter';
  if (month < 4) return 'spring';
  if (month < 6) return 'hundreds';
  if (month < 8) return 'summer';
  return 'autumn';
}
export const foalingSeason = (month) => monthOk(month) && month >= tune('endurance.season.FOALING_FROM_MONTH') && month <= tune('endurance.season.FOALING_TO_MONTH');
export const rankingsClosed = (month) => monthOk(month) && month >= tune('endurance.season.RANKINGS_CLOSE_MONTH');
export const studBookingsOpen = (month) => monthOk(month) && month >= tune('endurance.season.BOOKINGS_OPEN_MONTH');
export const ladderOpen = (month) => monthOk(month) && month >= tune('endurance.season.LD_OPEN_MONTH') && month < tune('endurance.season.RANKINGS_CLOSE_MONTH');
export const championshipMonth = (month) => month === tune('endurance.season.CHAMPIONSHIP_MONTH');

/** The season a date falls in: the Nirn year, its name, the phase, the month's events. */
export function seasonOf({ year, month }, { atlas = false } = {}) {
  if (!Number.isInteger(year) || !monthOk(month)) return null;
  return Object.freeze({
    season: year, name: `the ${year} season`, month, monthName: MONTH_NAMES[month], phase: phaseOf(month),
    events: Object.freeze(eventsInMonth(month, { atlas }).map((e) => e.id)),
    foaling: foalingSeason(month), ladderOpen: ladderOpen(month), rankingsClosed: rankingsClosed(month), bookingsOpen: studBookingsOpen(month), championship: championshipMonth(month),
  });
}

/** The close: a season's standings freeze into its book and the next starts with a carried share (0 by default). @param {Readonly<Record<string, number>>} points */
export function closeSeason(season, points) {
  const carry = tune('endurance.season.STANDINGS_CARRY');
  const next = Object.fromEntries(Object.entries(points).map(([k, v]) => [k, v * carry]).filter(([, v]) => v !== 0));
  return Object.freeze({ closed: Object.freeze({ season, points: Object.freeze({ ...points }) }), next: Object.freeze({ season: season + 1, points: Object.freeze(next) }) });
}
