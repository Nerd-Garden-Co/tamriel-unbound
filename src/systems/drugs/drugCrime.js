// THE DRUGS' CRIMES (ThievesGuildPimpsAndPushersMain, off the IL). The witness (DrugsUseWitnessed, IL_37f8,
// on PopulationManager.OnMobileNPCCreate): a townsperson spawning after an illegal dose rolls once against
// (Luck + Streetwise + Stealth) / 3 - legal rep -2, DrugCrime 4. The counter (DrugsOnTradeCheck, IL_2b18, on a trade
// window's OnTrade): illegal drugs in the pack roll against the sum / 2, in the wagon against the sum / 2 + 20 -
// Smuggling, the guards, DrugCrime 2. The court (DrugsCourtBegin, IL_27c8): a witnessed use with drugs carried is
// Smuggling, without is Criminal Conspiracy; a counter's snitch is Smuggling. The sentence served (DrugsCourtEnd,
// IL_2858) confiscates by worldTextureArchive 560-565 - which no drug carries since 1.7 moved the pictures above
// 1024 (1560-1567), so nothing is ever taken (pinned as the mod ships). The scans (teleport, transition, IL_38ec)
// re-read the pack and the wagon for the six illegal templates, pack first and stopping at the first found.
import { ILLEGAL_DRUGS } from './drugRows.js';

export const CRIME_SMUGGLING = 9;
export const CRIME_CRIMINAL_CONSPIRACY = 7;
export const SKILL_STREETWISE = 2;
export const SKILL_STEALTH = 16;
export const WITNESS_LEGAL_REP = -2;
export const WITNESS_TEXT = 'Some busy-body snoop has reported your drug taking to the authorities!';
export const COUNTER_PACK_TEXT = "Some rat-fink spied the illegal drugs you're carrying and squealed to the guards!";
export const COUNTER_WAGON_TEXT = 'Some snitch spied the illegal drugs in your wagon and ratted you out to the guards!';
/** PlayerInTown's location types: TownCity, TownHamlet, TownVillage, ReligionTemple, Tavern, HomeWealthy. */
export const TOWN_LOCATION_TYPES = Object.freeze(new Set([0, 1, 2, 5, 6, 8]));

/** `new System.Random().Next(0, 101)` */
const roll101 = (rng) => Math.floor(rng() * 101);

/** DrugsUseWitnessed: NPCCheck 0 arms on an illegal dose, 1 rolls once, 2 is spent until a scan resets it. */
export function drugWitness(state, { luck, streetwise, stealth, rng = Math.random }) {
  if (!state.npcCheck) {
    if (state.totalIllegalTaken > 0) state.npcCheck = 1;
    return null;
  }
  if (state.npcCheck !== 1) return null;
  const r = roll101(rng);
  if (r <= Math.trunc((luck + streetwise + stealth) / 3)) return null;
  state.drugCrime += 4;
  state.npcCheck = 2;
  return { legalRep: WITNESS_LEGAL_REP, text: WITNESS_TEXT, roll: r };
}

/** DrugsOnTradeCheck: the pack's flag first (and only), else the wagon's; a hit sets the crime, calls the guards,
 *  says so, and clears the flag it fired on. */
export function drugTradeCheck(state, { luck, streetwise, stealth, rng = Math.random }) {
  if (state.hasDrugs === 1) {
    const r = roll101(rng);
    if (r <= Math.trunc((luck + streetwise + stealth) / 2)) return null;
    state.drugCrime += 2;
    state.hasDrugs = 0;
    return { crime: CRIME_SMUGGLING, spawnGuards: true, text: COUNTER_PACK_TEXT, roll: r };
  }
  if (state.hasDrugsWagon === 1) {
    const r = roll101(rng);
    if (r <= Math.trunc((luck + streetwise + stealth) / 2) + 20) return null;
    state.drugCrime += 2;
    state.hasDrugsWagon = 0;
    return { crime: CRIME_SMUGGLING, spawnGuards: true, text: COUNTER_WAGON_TEXT, roll: r };
  }
  return null;
}

/** DrugsCourtBegin (OnCourtScreen): the charge the drugs add, or null when the court is another crime's. */
export function drugCourtBegin(state) {
  state.courtEnded = 0;
  if (state.drugCrime === 4) {
    if (state.hasDrugs === 1 || state.hasDrugsWagon === 1) return CRIME_SMUGGLING;
    return CRIME_CRIMINAL_CONSPIRACY;
  }
  if (state.drugCrime === 2) return CRIME_SMUGGLING;
  return null;
}

/** DrugsCourtEnd (OnEndPrisonTime), once per court: the confiscation walk over the pack then the wagon, matching
 *  ItemData_v1.worldTextureArchive against 560-565 - the item's archive is its template's (1560-1567), so the walk
 *  finds nothing; then every counter clears. Answers the items taken. */
export function drugCourtEnd(state, pack = [], wagon = []) {
  if (state.courtEnded) return [];
  const taken = [];
  for (const list of [pack, wagon]) {
    for (let i = 0; i < list.length; i++) {
      const archive = list[i]?.worldTexArchive ?? list[i]?.worldTextureArchive ?? -1;
      if (archive >= 560 && archive <= 565) { taken.push(list[i]); list.splice(i, 1); i--; }
    }
  }
  state.drugCrime = 0;
  state.hasDrugs = 0;
  state.hasDrugsWagon = 0;
  state.courtEnded = 1;
  return taken;
}

/** The scans: a teleport and an interior transition clear the illegal count too; an exterior transition keeps it.
 *  Pack first, and the first illegal drug found ends the scan (the wagon unread). */
export function drugCarryScan(state, { pack = [], wagon = [], clearsIllegal = true } = {}) {
  state.hasDrugs = 0;
  state.hasDrugsWagon = 0;
  state.npcCheck = 0;
  if (clearsIllegal) state.totalIllegalTaken = 0;
  const has = (list, t) => (list ?? []).some((it) => it?.templateIndex === t);
  for (const t of ILLEGAL_DRUGS) if (has(pack, t)) { state.hasDrugs = 1; return state; }
  for (const t of ILLEGAL_DRUGS) if (has(wagon, t)) { state.hasDrugsWagon = 1; return state; }
  return state;
}

/** PlayerInTown, each frame: outside a town the illegal count clears (no witness on the road). */
export function drugTownReset(state, locationType) {
  state.inTown = TOWN_LOCATION_TYPES.has(locationType) ? 1 : 0;
  if (!state.inTown) state.totalIllegalTaken = 0;
  return state.inTown;
}
