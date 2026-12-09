// @ts-check
// ER-7 (design "Ladders and titles"): six ladders, each its own ledger - rider, breeder, crew and vet, navigator,
// captain, war - never one number (BUNDLE-B1's standings shape: key -> value with a version). Points come from the
// events the other laws report; the titles are read off a record, never bought. War's PvP results count only while the
// hold is open (ENDURANCE-PLAN default 3). Standings are the server's rows; this law says what each act is worth.
import { tune } from './circuitTunables.js';
import { TIERS } from './formats.js';

export const LADDERS = Object.freeze(['rider', 'breeder', 'crew', 'navigator', 'captain', 'war']);
/** @typedef {{ rows: Map<string, { value: number, version: number }> }} Ladders */
/** @returns {Ladders} */
export const newLadders = () => ({ rows: new Map() });
const rowKey = (ladder, who) => `${ladder}|${who}`;
export function standingOf(l, ladder, who) {
  if (!LADDERS.includes(ladder)) throw new Error(`ladder ${ladder}`);
  return l.rows.get(rowKey(ladder, who))?.value ?? 0;
}
/** A change with its version bump; a non-finite or zero delta changes nothing. */
export function adjustStanding(l, ladder, who, delta) {
  if (!LADDERS.includes(ladder)) throw new Error(`ladder ${ladder}`);
  const k = rowKey(ladder, who);
  const row = l.rows.get(k) ?? { value: 0, version: 0 };
  if (!Number.isFinite(delta) || delta === 0) return { ...row };
  const next = { value: row.value + delta, version: row.version + 1 };
  l.rows.set(k, next);
  return { ...next };
}
/** A ladder's top rows, best first, ties by name. */
export function rankings(l, ladder) {
  if (!LADDERS.includes(ladder)) throw new Error(`ladder ${ladder}`);
  const pre = `${ladder}|`;
  return [...l.rows].filter(([k]) => k.startsWith(pre)).map(([k, r]) => ({ who: k.slice(pre.length), points: r.value }))
    .sort((a, b) => b.points - a.points || (a.who < b.who ? -1 : a.who > b.who ? 1 : 0)).slice(0, Math.floor(tune('endurance.ladder.RANKINGS_TOP')));
}

// ── what an act is worth ──
/** A rider's placing: the tier's weight x the place's points (1st/2nd/3rd, a finish), plus a Best Condition ridden. */
export function riderPoints({ tier, place = null, finished = false, bestCondition = false }) {
  if (!TIERS.includes(tier)) return 0;
  const p = place === 1 || place === 2 || place === 3 ? tune(`endurance.ladder.PLACE.${place}`) : finished ? tune('endurance.ladder.PLACE.finish') : 0;
  return tune(`endurance.ladder.TIER_WEIGHT.${tier}`) * p + (bestCondition && finished ? tune('endurance.ladder.BC_RIDDEN') : 0);
}
/** A breeder's standing: the line index (ER-3's number) as given, Masters bred, first spec breedings, the registry's rank. */
export function breederPoints({ lineIndex = 0, mastersBred = 0, firstSpecs = 0, registryRank = null }) {
  const rank = registryRank != null && registryRank >= 1 ? Math.max(0, tune('endurance.ladder.REGISTRY_RANK_POINTS') - (Math.floor(registryRank) - 1)) : 0;
  return Math.max(0, lineIndex) + Math.max(0, mastersBred) * tune('endurance.ladder.MASTER_BRED') + Math.max(0, firstSpecs) * tune('endurance.ladder.FIRST_SPEC') + rank;
}
/** Crew and vets: clean holds, collapses treated, horses passed. */
export const crewPoints = ({ cleanHolds = 0, collapsesTreated = 0, horsesPassed = 0 }) => Math.max(0, cleanHolds) * tune('endurance.ladder.CLEAN_HOLD') + Math.max(0, collapsesTreated) * tune('endurance.ladder.COLLAPSE_TREATED') + Math.max(0, horsesPassed) * tune('endurance.ladder.HORSE_PASSED');
/** Navigators: routes published, shortcuts discovered, grand races finished. */
export const navigatorPoints = ({ routesPublished = 0, shortcutsDiscovered = 0, grandFinished = 0 }) => Math.max(0, routesPublished) * tune('endurance.ladder.ROUTE_PUBLISHED') + Math.max(0, shortcutsDiscovered) * tune('endurance.ladder.SHORTCUT_DISCOVERED') + Math.max(0, grandFinished) * tune('endurance.ladder.GRAND_FINISHED');
/** Captains: horses landed fit, voyages without loss; a horse lost costs. */
export const captainPoints = ({ landedFit = 0, voyagesNoLoss = 0, horsesLost = 0 }) => Math.max(0, landedFit) * tune('endurance.ladder.LANDED_FIT') + Math.max(0, voyagesNoLoss) * tune('endurance.ladder.VOYAGE_NO_LOSS') + Math.max(0, horsesLost) * tune('endurance.ladder.HORSE_LOST');
/** War: the day's points (formats.js warScore) plus cavalry PvP wins, those only with the hold open. */
export const warPoints = ({ gamePoints = 0, pvpWins = 0 }, { pvpOpen = false } = {}) => Math.max(0, gamePoints) + (pvpOpen ? Math.max(0, pvpWins) * tune('endurance.ladder.WAR_PVP_WIN') : 0);

// ── titles ──
/** @typedef {{ hundredsRidden?: number, totalKm?: number, postFinished?: boolean, continentFinished?: boolean, linesFounded?: number, mastersBred?: number, firstSpecs?: readonly string[], cleanHolds?: number, collapsesTreated?: number, shortcutsDiscovered?: number, routesPublished?: number, routeRegion?: string|null, landedFit?: number, horsesLost?: number, seaName?: string|null, warPoints?: number }} TitleRecord */
/** The titles a record has earned, in the design's order, by ladder. @param {TitleRecord} r */
export function titlesOf(r) {
  const out = [];
  if ((r.hundredsRidden ?? 0) >= tune('endurance.ladder.TITLE.BUCKLE_HUNDREDS')) out.push('Buckle holder');
  if ((r.totalKm ?? 0) >= tune('endurance.ladder.TITLE.THOUSAND_MILE_KM')) out.push('Thousand-Mile Rider');
  if (r.postFinished) out.push('Post Rider');
  if (r.continentFinished) out.push('Continental');
  if ((r.linesFounded ?? 0) >= 1) out.push('Founder of a Line');
  if ((r.mastersBred ?? 0) >= tune('endurance.ladder.TITLE.MASTER_BREEDER_MASTERS')) out.push('Master Breeder');
  for (const s of r.firstSpecs ?? []) out.push(`First Breeder of the ${s}`);
  if ((r.cleanHolds ?? 0) >= tune('endurance.ladder.TITLE.HEAD_OF_CREW_HOLDS')) out.push('Head of Crew');
  if ((r.collapsesTreated ?? 0) >= tune('endurance.ladder.TITLE.RIDE_VET_TREATED')) out.push('Ride Vet');
  if ((r.shortcutsDiscovered ?? 0) >= tune('endurance.ladder.TITLE.PATHFINDER_SHORTCUTS')) out.push('Pathfinder');
  if ((r.routesPublished ?? 0) >= tune('endurance.ladder.TITLE.MAPMAKER_ROUTES')) out.push(`Mapmaker of the ${r.routeRegion ?? 'Bay'}`);
  if ((r.landedFit ?? 0) >= tune('endurance.ladder.TITLE.HORSEMASTER_LANDED') && (r.horsesLost ?? 0) === 0) out.push(`Horsemaster of the ${r.seaName ?? 'Iliac'}`);
  if ((r.warPoints ?? 0) >= tune('endurance.ladder.TITLE.CAPTAIN_OF_HORSE_POINTS')) out.push('Captain of Horse');
  else if ((r.warPoints ?? 0) >= tune('endurance.ladder.TITLE.LANCE_POINTS')) out.push('Lance');
  return Object.freeze(out);
}
