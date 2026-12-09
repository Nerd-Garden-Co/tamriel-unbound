// @ts-check
// A HOME'S FAMILY, AND THE ELF AND BEAST FOLK'S NAMES (Families of Daggerfall, FamilyNameModifier
// [IL_3d6c..IL_3e04 GenerateFamilyLastName, IL_3998..IL_3bed SetRaceDisplayName, IL_4174..IL_428e]). Every static
// person in a residence (DFU's House1..House6) carries one surname, drawn once for the building: a Redguard surname
// in the Hammerfell regions, "son of <a first name>" in the High Rock regions, a Breton surname elsewhere. The elf
// and beast flats of Elves & Beastfolk's archives get a first name of their race's bank and the High Elves one of
// twelve Summerset places for a surname. DEVIATION, recorded: the mod seeds every draw with .NET's String.GetHashCode
// (not portable, not stable across runtimes) - the port seeds with FNV-1a 32 of the same identifier, both trees.
import { fnv1a } from '../../../formats/fnv1a.js';

const UTF8 = new TextEncoder();
const fnv1a32 = (s) => fnv1a(UTF8.encode(String(s))) >>> 0;
import { familiesNamesOn } from './familiesTunables.js';

/** The regions the mod calls Hammerfell (its 24-int table) and High Rock (its 38-int table), by region index. */
export const HAMMERFELL_REGIONS = Object.freeze([0, 1, 8, 10, 11, 20, 22, 25, 28, 29, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56]);
export const HIGH_ROCK_REGIONS = Object.freeze([2, 3, 4, 5, 6, 7, 9, 12, 13, 14, 15, 16, 17, 18, 19, 21, 23, 24, 26, 27, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 57, 58, 59, 60, 61]);
/** NameHelper's banks as the mod indexes them. */
export const BANK = Object.freeze({ Breton: 0, Redguard: 1, Nord: 2, DarkElf: 3, HighElf: 4, WoodElf: 5, Khajiit: 6 });
export const GENDER = Object.freeze({ Male: 0, Female: 1 });
/** DFU's residential building types. */
export const RESIDENTIAL_TYPES = Object.freeze([17, 18, 19, 20, 21, 22]);
/** Elves & Beastfolk's archives -> the bank and the MALE records (every other record is female; Khajiit all male);
 *  1303 and 1304 get no name [IL_399f switch]. */
export const RACE_ARCHIVES = Object.freeze({
  1300: Object.freeze({ bank: BANK.DarkElf, male: Object.freeze([3, 5, 6, 7, 8]) }),
  1301: Object.freeze({ bank: BANK.HighElf, male: Object.freeze([0, 2, 3]) }),
  1302: Object.freeze({ bank: BANK.WoodElf, male: Object.freeze([1, 2]) }),
  1305: Object.freeze({ bank: BANK.Khajiit, male: null }),
});
/** The archives the mod rescans for its custom people (CustomNPCBridge's 4-int table). */
export const CUSTOM_PEOPLE_ARCHIVES = Object.freeze([1300, 1301, 1302, 1305]);
/** A High Elf's surname: one of the twelve, by the hash of `<building>_<bank>_<record>`. */
export const HIGH_ELF_SURNAMES = Object.freeze(['of Elsinore', 'of Llarenthil', 'of Ellendil', 'of Lillandril', 'of Rellenthil', 'of Auridon', 'of Glistervale', 'of Firsthold', 'of Sunhold', 'of Skywatch', 'of Shimmerene', 'of Cloudrest']);

export const isResidential = (buildingType) => RESIDENTIAL_TYPES.includes(buildingType);
/** The building's identifier the mod seeds by: `<mapId>-<locationIndex>-<buildingKey>` inside, `<mapId>-<locationIndex>` out. */
export const buildingIdentifier = ({ mapId, locationIndex, buildingKey = null }) => (buildingKey == null ? `${mapId}-${locationIndex}` : `${mapId}-${locationIndex}-${buildingKey}`);
/** mulberry32 over a 32-bit seed: the port's draw where the mod draws UnityEngine.Random after InitState(hash). */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const familySeed = (identifier) => fnv1a32(String(identifier));

/**
 * The family's surname for a building in a region [IL_3d6c]: Hammerfell a Redguard surname, High Rock "son of " + a
 * Redguard male first name (the mod's own bank choice, pinned as the IL has it), elsewhere a Breton surname.
 * `banks` is the name helper's door: `surname(bank, rng)` and `firstName(bank, gender, rng)`, each drawing off `rng`.
 */
export function familySurname(identifier, regionIndex, banks) {
  const rng = seeded(familySeed(identifier));
  if (HAMMERFELL_REGIONS.includes(regionIndex)) return { surname: banks.surname(BANK.Redguard, rng), bank: BANK.Redguard, form: 'surname' };
  if (HIGH_ROCK_REGIONS.includes(regionIndex)) return { surname: `son of ${banks.firstName(BANK.Redguard, GENDER.Male, rng)}`, bank: BANK.Redguard, form: 'son-of' };
  return { surname: banks.surname(BANK.Breton, rng), bank: BANK.Breton, form: 'surname' };
}
/** The race, bank and gender of an elf or beast flat, or null for a record the mod leaves nameless. */
export function raceOfFlat(archive, record) {
  const row = RACE_ARCHIVES[archive];
  if (!row) return null;
  const gender = row.male === null || row.male.includes(record) ? GENDER.Male : GENDER.Female;
  return { bank: row.bank, gender };
}
/**
 * An elf or beast person's display name [IL_3a6a..IL_3bed]: a High Elf's surname one of the twelve by the hash of
 * `<building>_<bank>_<record>`; any other bank's a surname cached per `<building>_<bank>` seeded by hash + bank; the
 * first name seeded by `<building>-<archive>-<record>`. `cache` is the mod's per-building surname table.
 */
export function raceDisplayName({ identifier, archive, record, banks, cache = new Map() }) {
  const race = raceOfFlat(archive, record);
  if (!race) return null;
  let surname;
  if (race.bank === BANK.HighElf) {
    const rng = seeded(fnv1a32(`${identifier}_${race.bank}_${record}`));
    surname = HIGH_ELF_SURNAMES[Math.floor(rng() * HIGH_ELF_SURNAMES.length)];
  } else {
    const key = `${identifier}_${race.bank}`;
    if (!cache.has(key)) cache.set(key, banks.surname(race.bank, seeded((fnv1a32(identifier) + race.bank) >>> 0)));
    surname = cache.get(key);
  }
  const first = banks.firstName(race.bank, race.gender, seeded(fnv1a32(`${identifier}-${archive}-${record}`)));
  return { first, surname, display: `${first} ${surname}`, bank: race.bank, gender: race.gender };
}
/** The host's one ask for a person stood in a residence: their display name, or null (the switch off, not a home,
 *  or a flat the mod leaves as it is). A classic flat keeps its own first name (`firstName`) and takes the family's. */
export function residentName({ buildingType, identifier, regionIndex, archive, record, firstName = null, banks, cache }) {
  if (!familiesNamesOn() || !isResidential(buildingType)) return null;
  const race = raceDisplayName({ identifier, archive, record, banks, cache });
  if (race) return race.display;
  if (!firstName) return null;
  return `${firstName} ${familySurname(identifier, regionIndex, banks).surname}`;
}
