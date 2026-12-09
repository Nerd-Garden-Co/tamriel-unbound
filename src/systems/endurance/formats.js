// @ts-check
// ER-7 (design "Race formats and events"): nine formats, each with its own rules on aids, assistance, death and what a
// win is worth. The sanctioned ladder runs under ride-vet cover; staged and grand races, war games and the Great Race
// are permanent (ENDURANCE-PLAN default 2, per event, shown on the entry card). The Great Race's PvP arms and the war
// games' melee stand only while the PvP hold is open (default 3); a sailing leg is a timed passage (default 5). The
// ladder's own tiers, gates and penalties are ER-5's law; this one says what a format IS and who won it.
import { tune } from './circuitTunables.js';
import { stream } from './seedStream.js';

export const FORMAT_IDS = Object.freeze(['endurance', 'staged', 'sail', 'relay', 'tie', 'match', 'war', 'great', 'courier']);
export const TIERS = Object.freeze(['street', 'ld', 'classic', 'hundred', 'staged', 'grand']);
export const WAR_DISCIPLINES = Object.freeze(['tent-pegging', 'quintain', 'charge-through', 'mounted-archery', 'melee']);
/** The one discipline ridden against other players. */
export const WAR_PVP_DISCIPLINES = Object.freeze(['melee']);
export const WIN_BY = Object.freeze(['line', 'total-time', 'team', 'post', 'points', 'survive', 'delivery']);

/** @typedef {{ id: string, name: string, tiers: readonly string[], whips: boolean, spurs: boolean, outsideHelp: 'crew-points'|'none'|'anything', marked: 'tier'|'none'|'marked', gates: 'vet'|'station'|'port'|'finish'|'none', penalties: 'vet'|'relay-vet'|'none', winBy: string, pvp: boolean }} Format */

/** The nine, as the design's table reads them. @type {readonly Format[]} */
export const FORMATS = Object.freeze([
  Object.freeze({ id: 'endurance', name: 'Endurance ride', tiers: Object.freeze(['ld', 'classic', 'hundred']), whips: true, spurs: false, outsideHelp: 'crew-points', marked: 'tier', gates: 'vet', penalties: 'vet', winBy: 'line', pvp: false }),
  Object.freeze({ id: 'staged', name: 'Staged and grand races', tiers: Object.freeze(['staged', 'grand']), whips: true, spurs: false, outsideHelp: 'crew-points', marked: 'none', gates: 'vet', penalties: 'vet', winBy: 'total-time', pvp: false }),
  Object.freeze({ id: 'sail', name: 'Ride-and-sail', tiers: Object.freeze(['ld', 'classic', 'hundred', 'staged', 'grand']), whips: true, spurs: false, outsideHelp: 'crew-points', marked: 'tier', gates: 'port', penalties: 'vet', winBy: 'total-time', pvp: false }),
  Object.freeze({ id: 'relay', name: 'Derby relay', tiers: Object.freeze(['staged']), whips: false, spurs: false, outsideHelp: 'none', marked: 'marked', gates: 'station', penalties: 'relay-vet', winBy: 'total-time', pvp: false }),
  Object.freeze({ id: 'tie', name: 'Ride and tie', tiers: Object.freeze(['ld', 'classic']), whips: true, spurs: false, outsideHelp: 'crew-points', marked: 'tier', gates: 'vet', penalties: 'vet', winBy: 'team', pvp: false }),
  Object.freeze({ id: 'match', name: 'Match race', tiers: Object.freeze(['street']), whips: true, spurs: true, outsideHelp: 'none', marked: 'marked', gates: 'none', penalties: 'none', winBy: 'post', pvp: false }),
  Object.freeze({ id: 'war', name: 'War games', tiers: Object.freeze(['street']), whips: true, spurs: true, outsideHelp: 'none', marked: 'marked', gates: 'none', penalties: 'none', winBy: 'points', pvp: true }),
  Object.freeze({ id: 'great', name: 'The Great Race', tiers: Object.freeze(['grand']), whips: true, spurs: true, outsideHelp: 'anything', marked: 'none', gates: 'finish', penalties: 'none', winBy: 'survive', pvp: true }),
  Object.freeze({ id: 'courier', name: 'Courier runs', tiers: Object.freeze(['ld', 'classic', 'staged']), whips: true, spurs: false, outsideHelp: 'anything', marked: 'none', gates: 'none', penalties: 'none', winBy: 'delivery', pvp: false }),
]);

export const formatOf = (id) => FORMATS.find((f) => f.id === id) ?? null;

/** ER-6's horseDeath.js names the formats by its own ten words (staged and grand apart); the bridge from these nine. */
export const DEATH_RULE_WORD = Object.freeze({ endurance: 'endurance-ride', relay: 'derby-relay', tie: 'ride-and-tie', sail: 'ride-and-sail', match: 'match-race', war: 'war-games', great: 'great-race', courier: 'courier' });
/** The word ER-6's `eventDeathRule(format)` takes for this format at this tier. */
export const deathRuleWord = (id, tier) => (id === 'staged' ? (tier === 'grand' ? 'grand' : 'staged') : DEATH_RULE_WORD[id] ?? null);

/** Whether a format runs at a tier. */
export const runsAt = (id, tier) => formatOf(id)?.tiers.includes(tier) ?? false;

/** The event's death rule: the format's override where it has one, else the tier's (default 2: per event). */
export function permadeath(id, tier) {
  if (!formatOf(id) || !TIERS.includes(tier)) return null;
  const f = tune(`endurance.format.PERMADEATH_FORMAT.${id}`);
  if (f === 0 || f === 1) return f === 1;
  return tune(`endurance.format.PERMADEATH_TIER.${tier}`) === 1;
}

/** The horses an entrant may bring: a string on the grand formats, one everywhere else; the relay brings none (station horses). */
export const stringOf = (id) => (id === 'relay' ? 0 : formatOf(id) ? tune(`endurance.format.STRING.${id}`) : 0);
/** Riders per entry: two for ride and tie, one otherwise. */
export const teamRiders = (id) => (id === 'tie' ? tune('endurance.format.TEAM_RIDERS.tie') : formatOf(id) ? 1 : 0);

/**
 * The rules a format plays by on the day: its own row, the death rule for the tier, and the PvP arms open only while
 * the hold is (the war melee, the Great Race's waylaying and denied water); with the hold shut the Great Race runs as a
 * sanctioned-finish grand race and the war games ride four disciplines.
 */
export function formatRules(id, tier, { pvpOpen = false } = {}) {
  const f = formatOf(id);
  if (!f) return null;
  const pvp = f.pvp && pvpOpen;
  return Object.freeze({
    ...f, tier, permadeath: permadeath(id, tier), string: stringOf(id), riders: teamRiders(id), pvpOpen: pvp,
    disciplines: id === 'war' ? Object.freeze(WAR_DISCIPLINES.filter((d) => pvp || !WAR_PVP_DISCIPLINES.includes(d))) : Object.freeze([]),
    waylayOpen: id === 'great' && pvp, waterDenied: id === 'great' && pvp,
    sanctionedGates: id === 'great' ? 'finish' : f.gates,
  });
}

// ── the derby relay ──
/** The legs of a relay: one station every RELAY_STATION_KM, the last leg the remainder. */
export function relayLegs(km) {
  const step = tune('endurance.format.RELAY_STATION_KM');
  if (!(km > 0) || !(step > 0)) return Object.freeze([]);
  const n = Math.ceil(km / step);
  return Object.freeze(Array.from({ length: n }, (_, i) => Object.freeze({ leg: i, fromKm: i * step, toKm: Math.min(km, (i + 1) * step), km: Math.min(km, (i + 1) * step) - i * step })));
}
/** A station's horses go in a hat; each entrant draws one, seeded off the event, the station and the entrant, and a drawn horse runs one leg only. @param {readonly string[]} stock @param {readonly string[]} entrants */
export function drawStationHorses(eventKey, station, stock, entrants) {
  const hat = [...stock];
  const draws = [];
  for (const e of entrants) {
    if (!hat.length) { draws.push(Object.freeze({ entrant: e, horse: null })); continue; }
    const i = Math.floor(stream(eventKey, `station-${station}`, e)() * hat.length);
    draws.push(Object.freeze({ entrant: e, horse: hat.splice(i, 1)[0] }));
  }
  return Object.freeze({ draws: Object.freeze(draws), left: Object.freeze(hat) });
}
/** Station horses a relay needs: entrants per station, a station per leg. */
export const stationHorsesNeeded = (km, entrants) => relayLegs(km).length * Math.max(0, Math.floor(entrants));

// ── the match race ──
/** A match race stands over 1-3 km, two horses, agreed stakes at least the floor, a bell start and no gates. */
export function matchRaceOk({ km, horses, stakes }) {
  if (!(km >= tune('endurance.format.MATCH_KM_MIN') && km <= tune('endurance.format.MATCH_KM_MAX'))) return { ok: false, why: 'distance' };
  if (horses !== 2) return { ok: false, why: 'two-horses' };
  if (!(Number.isInteger(stakes) && stakes >= tune('endurance.format.MATCH_STAKES_MIN_GOLD'))) return { ok: false, why: 'stakes' };
  return { ok: true, why: null };
}

// ── the war games ──
/** Points per discipline capped at the discipline's max; the melee counts only with the hold open; the day places once enough disciplines are ridden. @param {Readonly<Record<string, number>>} scores */
export function warScore(scores, { pvpOpen = false } = {}) {
  const cap = tune('endurance.format.WAR_POINTS_PER_DISCIPLINE');
  let points = 0, ridden = 0;
  const counted = {};
  for (const d of WAR_DISCIPLINES) {
    if (!(d in scores)) continue;
    if (WAR_PVP_DISCIPLINES.includes(d) && !pvpOpen) { counted[d] = 'held'; continue; }
    const s = Math.min(cap, Math.max(0, Number.isFinite(scores[d]) ? scores[d] : 0));
    counted[d] = s; points += s; ridden++;
  }
  return Object.freeze({ points, ridden, places: ridden >= tune('endurance.format.WAR_DISCIPLINES_TO_PLACE'), counted: Object.freeze(counted) });
}

// ── the Great Race ──
/** The Great Race departs once a year in its month; its sandbox arms need the hold open. */
export const greatRaceWindow = (month) => month === tune('endurance.format.GREAT_RACE_MONTH');

// ── ride-and-sail ──
const MIN_PER_DAY = 1440;
/** A sailing leg on the race clock: the passage at the hull's pace, the tide missed, the landing's walk-out - all ride time (default 5: timed, the horse's state ER-5's). */
export function sailLegMinutes({ km, kmPerDay, tideWaitMin = 0, walkOutMin = 0 }) {
  if (!(km > 0) || !(kmPerDay > 0)) return null;
  return km / kmPerDay * MIN_PER_DAY + Math.max(0, tideWaitMin) + Math.max(0, walkOutMin);
}
/** A sea-leg race's clock: every ride leg's minutes plus every sailing leg's; the port gates counted. @param {readonly ({ ride: number }|{ km: number, kmPerDay: number, tideWaitMin?: number, walkOutMin?: number })[]} legs */
export function rideAndSailClock(legs) {
  let minutes = 0, sailLegs = 0;
  for (const l of legs) {
    if ('ride' in l) { minutes += Math.max(0, l.ride); continue; }
    const m = sailLegMinutes(l);
    if (m == null) return null;
    minutes += m; sailLegs++;
  }
  return Object.freeze({ minutes, sailLegs, portGates: sailLegs * tune('endurance.format.SAIL_PORT_GATES') });
}
/** Best Condition's weight on a sea-leg course that judges it at the quay. */
export const bcWeightAtQuay = (atQuay) => (atQuay ? tune('endurance.format.SAIL_BC_QUAY_MULT') : 1);

// ── who won ──
/** @typedef {{ entrant: string, finished?: boolean, finishMin?: number|null, rideMin?: number|null, penaltyMin?: number, passedFinalGate?: boolean, ridersIn?: number, scores?: Readonly<Record<string, number>>, alive?: boolean, delivered?: number }} Result */
const byTime = (a, b) => (a.t - b.t) || (a.entrant < b.entrant ? -1 : a.entrant > b.entrant ? 1 : 0);
/**
 * The winner by the format's word: the line (first across whose horse passes the final gate), total ride time after
 * penalties, the team (both riders and the horse in), the post, points, survival (alive and finished first), or
 * none - a courier run pays per delivery and crowns nobody. Ties fall to the entrant's name.
 * @param {readonly Result[]} results
 */
export function winnerOf(id, results, { pvpOpen = false } = {}) {
  const f = formatOf(id);
  if (!f) return null;
  const rows = [];
  for (const r of results) {
    switch (f.winBy) {
      case 'line': if (r.finished && r.passedFinalGate !== false && Number.isFinite(r.finishMin)) rows.push({ entrant: r.entrant, t: /** @type {number} */ (r.finishMin) }); break;
      case 'total-time': if (r.finished && Number.isFinite(r.rideMin)) rows.push({ entrant: r.entrant, t: /** @type {number} */ (r.rideMin) + Math.max(0, r.penaltyMin ?? 0) }); break;
      case 'team': if (r.finished && r.passedFinalGate !== false && (r.ridersIn ?? 0) >= teamRiders(id) && Number.isFinite(r.finishMin)) rows.push({ entrant: r.entrant, t: /** @type {number} */ (r.finishMin) }); break;
      case 'post': if (r.finished && Number.isFinite(r.finishMin)) rows.push({ entrant: r.entrant, t: /** @type {number} */ (r.finishMin) }); break;
      case 'points': rows.push({ entrant: r.entrant, t: -warScore(r.scores ?? {}, { pvpOpen }).points }); break;
      case 'survive': if (r.finished && r.alive !== false && Number.isFinite(r.finishMin)) rows.push({ entrant: r.entrant, t: /** @type {number} */ (r.finishMin) }); break;
      default: break;
    }
  }
  if (f.winBy === 'delivery') return Object.freeze({ winner: null, order: Object.freeze([]), by: f.winBy });
  rows.sort(byTime);
  return Object.freeze({ winner: rows[0]?.entrant ?? null, order: Object.freeze(rows.map((r) => r.entrant)), by: f.winBy });
}
