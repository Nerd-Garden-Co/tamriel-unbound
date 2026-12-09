// @ts-check
// ER-7 (design "Crime"): horse theft, brand alteration, pedigree forgery, doping with spells, charter sabotage,
// waylaying on the Great Race, race-fixing. Each has a detection path (blood test, Brand Reading, Detect Magic,
// witnesses) and a registry consequence beside the sandbox's own justice - this law names the path, the mark and the
// justice act; the mark's points are ER-5's welfare law, the brand and the certificate themselves ER-3's. Waylaying
// stands only while the PvP hold is open (default 3); race-fixing is held with the tote (default 8).
import { tune } from './circuitTunables.js';

export const CRIMES = Object.freeze(['horse-theft', 'brand-alteration', 'pedigree-forgery', 'doping', 'charter-sabotage', 'waylaying', 'race-fixing']);
/** @typedef {{ crime: string, detection: readonly string[], mark: string, justice: string, disqualifies: boolean, bounty: boolean }} CrimeRow */
/** The table. @type {readonly CrimeRow[]} */
export const CRIME_TABLE = Object.freeze([
  Object.freeze({ crime: 'horse-theft', detection: Object.freeze(['brand-reading', 'blood-test', 'witnesses']), mark: 'theft', justice: 'theft', disqualifies: false, bounty: false }),
  Object.freeze({ crime: 'brand-alteration', detection: Object.freeze(['brand-reading', 'blood-test']), mark: 'brand-alteration', justice: 'fraud', disqualifies: false, bounty: false }),
  Object.freeze({ crime: 'pedigree-forgery', detection: Object.freeze(['tested-foal', 'registry-read']), mark: 'forgery', justice: 'fraud', disqualifies: true, bounty: true }),
  Object.freeze({ crime: 'doping', detection: Object.freeze(['detect-magic']), mark: 'doping', justice: 'none', disqualifies: true, bounty: false }),
  Object.freeze({ crime: 'charter-sabotage', detection: Object.freeze(['witnesses']), mark: 'sabotage', justice: 'sabotage', disqualifies: false, bounty: false }),
  Object.freeze({ crime: 'waylaying', detection: Object.freeze(['witnesses']), mark: 'waylaying', justice: 'assault', disqualifies: false, bounty: false }),
  Object.freeze({ crime: 'race-fixing', detection: Object.freeze(['registry-read']), mark: 'race-fixing', justice: 'fraud', disqualifies: true, bounty: false }),
]);
export const crimeOf = (crime) => CRIME_TABLE.find((r) => r.crime === crime) ?? null;

/** @typedef {{ bloodTest?: boolean, brandRead?: boolean, testedFoal?: boolean, registryRead?: boolean, detectMagic?: boolean, spellOnHorse?: boolean, atGate?: boolean, witnesses?: number }} Evidence */
/**
 * Whether the crime is detected and by which path: a blood test or a tested foal always; Brand Reading and the
 * registry's read as the brand/certificate laws answered (`brandRead` / `registryRead` are their verdicts); Detect
 * Magic at the gate finds a spell on the horse; witnesses at the crime's minimum. Waylaying outside the hold and
 * race-fixing under the tote's hold are not crimes to detect but refusals.
 * @param {Evidence} e
 */
export function detect(crime, e, { pvpOpen = false } = {}) {
  const row = crimeOf(crime);
  if (!row) return { detected: false, how: null, why: 'crime' };
  if (crime === 'waylaying' && tune('endurance.crime.WAYLAY_PVP_ONLY') === 1 && !pvpOpen) return { detected: false, how: null, why: 'held' };
  if (crime === 'race-fixing' && tune('endurance.crime.FIXING_HELD_WITH_TOTE') === 1) return { detected: false, how: null, why: 'held' };
  for (const path of row.detection) {
    if (path === 'blood-test' && e.bloodTest) return { detected: true, how: path, why: null };
    if (path === 'tested-foal' && e.testedFoal) return { detected: true, how: path, why: null };
    if (path === 'brand-reading' && e.brandRead) return { detected: true, how: path, why: null };
    if (path === 'registry-read' && e.registryRead) return { detected: true, how: path, why: null };
    if (path === 'detect-magic' && e.spellOnHorse && (e.detectMagic || (e.atGate && tune('endurance.crime.DETECT_MAGIC_AT_GATE') === 1))) return { detected: true, how: path, why: null };
    if (path === 'witnesses' && (e.witnesses ?? 0) >= (crime === 'charter-sabotage' ? tune('endurance.crime.SABOTAGE_WITNESSES_MIN') : tune('endurance.crime.WITNESSES_MIN'))) return { detected: true, how: path, why: null };
  }
  return { detected: false, how: null, why: 'undetected' };
}
/** The consequence of a detected crime: the registry's mark (its points ER-5's), the justice act for the sandbox's courts, the disqualification, the forger's bounty (ER-3's gold). */
export function consequence(crime, detected) {
  const row = crimeOf(crime);
  if (!row || !detected) return Object.freeze({ mark: null, justice: null, disqualified: false, bounty: false });
  return Object.freeze({ mark: row.mark, justice: row.justice === 'none' ? null : row.justice, disqualified: row.disqualifies && (crime !== 'doping' || tune('endurance.crime.DOPING_DQ') === 1), bounty: row.bounty });
}
