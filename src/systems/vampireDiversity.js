// MB-F: VAMPIRE DIVERSITY REVAMPED 1.3 (Harbinger451, Nexus 1032) - the law off the
// DLL's IL (vendor/vampire-diversity/il/Vampire_Diversity.il.txt; the bundle ships no source). A vampire face for every
// player head (the mod's 160 pictures, Vampiric Options' naming), the vampire's advantages every magic round, sun damage
// of two a round negated by a raised hood, no daylight travel ban, and a blood thirst that sates for N days with the
// penalties the setting names. The numbers are here; the hosts (systems/vampirism.js, characters/headPortraits.js and
// the HUD's head) read them - the MB-F report names the lines.

export const VAMPIRE_DIVERSITY_VENDOR = 'vampire-diversity';
/** VampireDiversityFaces.GetCustomFilename: `VampiricFaces-<race id>-<gender>-<face index>` (Genders: 0 male, 1 female). */
export const FACE_PREFIX = 'VampiricFaces';
export const vampireFaceName = (raceId, female, faceIndex) => `${FACE_PREFIX}-${Number(raceId)}-${female ? 1 : 0}-${Number(faceIndex)}`;
/** The mod's 160 faces: races 1-8, both sexes, heads 0-9 (faceCount 10). */
export const FACE_RACES = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8]);
export const FACE_COUNT = 10;
export const HEAD_STYLES = Object.freeze(['Vanilla', 'Diverse', 'None']);
export const BLOOD_THIRST_PENALTIES = Object.freeze(['Vanilla', 'Modified', 'None']);
/** ApplyVampireAdvantages (every magic round): +20 to all eight stats, +30 to eight skills (DFU skill ids). */
export const VAMPIRE_STAT_MOD = 20;
export const VAMPIRE_SKILL_MOD = 30;
export const VAMPIRE_STAT_IDS = Object.freeze([0, 1, 2, 3, 4, 5, 6, 7]);
export const VAMPIRE_SKILL_IDS = Object.freeze([3, 21, 16, 34, 18, 30, 26, 24]);   // Jumping, Running, Stealth, Critical Strike, Climbing, Hand-to-Hand, Thaumaturgy, Illusion
/** ConstantEffect: immune to disease and paralysis, no weapon under Silver bites (MinMetalToHit 2). */
export const VAMPIRE_MIN_METAL_TO_HIT = 2;
/** ModifiedSunDamage_OnNewMagicRound: two health a round in sunlight with the hood down. */
export const SUN_DAMAGE_PER_ROUND = 2;
/** HoodUp: a cloak (slots 14, 16) in variant 1, 2 or 5 is up; a plain (163) or priest (200) robe in variant 1 is up. */
export const CLOAK_SLOTS = Object.freeze([14, 16]);
export const CLOAK_HOOD_UP_VARIANTS = Object.freeze([1, 2, 5]);
export const CHEST_SLOT = 17;
export const ROBE_TEMPLATES = Object.freeze([163, 200]);
export const ROBE_HOOD_UP_VARIANT = 1;
/** Classic minutes a day: the delay setting counts days of DaggerfallDateTime's classic time. */
export const MINUTES_A_DAY = 1440;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const int = (v, d) => (Number.isFinite(v) ? Math.trunc(v) : d);
/** The three settings as the mod reads them (modsettings.json: style 1 Diverse, penalties 0 Vanilla, delay 1 day; the slider 1-7). */
export function readVampireDiversitySettings(read) {
  return Object.freeze({
    headStyle: clamp(int(read('Vampire Head Settings.Vampire Head Style'), 1), 0, 2),
    penalties: clamp(int(read('Blood Thirst Settings.Blood Thirst Penalties'), 0), 0, 2),
    delayDays: clamp(int(read('Blood Thirst Settings.Blood Thirst Delay'), 1), 1, 7),
  });
}

/**
 * HoodUp over the equip table's three slots: `item(slot)` answers `{ templateIndex, variant }` or null. The cloaks are
 * asked first (the first cloak decides where it is worn; the second only where the first is not), then the robe.
 */
export function hoodUp(item) {
  for (const slot of CLOAK_SLOTS) {
    const c = item(slot);
    if (!c) continue;
    if (CLOAK_HOOD_UP_VARIANTS.includes(c.variant)) return true;
    if ([0, 3, 4].includes(c.variant)) return false;
  }
  const r = item(CHEST_SLOT);
  if (!r || !ROBE_TEMPLATES.includes(r.templateIndex)) return false;
  return r.variant === ROBE_HOOD_UP_VARIANT;
}
/** The round's sun damage: two to a vampire in sunlight with the hood down, else nothing. */
export const sunDamage = (isVampire, inSunlight, hood) => (isVampire && inSunlight && !hood ? SUN_DAMAGE_PER_ROUND : 0);
/** isBloodThirsty: never under penalties None; else more than delayDays of classic time since the last feed. */
export const bloodThirsty = (s, nowMinutes, lastTimeFed) => (s.penalties === 2 ? false : nowMinutes - lastTimeFed > MINUTES_A_DAY * s.delayDays);
/** CheckStartRest: a thirsty vampire may not rest under Vanilla penalties alone (the not-sated popup); Modified and None allow it. */
export const restAllowed = (s, thirsty) => !(s.penalties === 0 && thirsty);
/** Loitering: banned only under Vanilla penalties while thirsty (the readme's table; Modified lets you loiter). */
export const loiterAllowed = (s, thirsty) => !(s.penalties === 0 && thirsty);
/** CheckFastTravel: always allowed - the daylight ban is gone (the arrival at night stays DFU's). */
export const fastTravelAllowed = () => true;
/**
 * GetCustomHeadImageData: Vanilla - the game's own vampire head; Diverse - the mod's face for this head (null where
 * it has none - the head draws as DFU's would); None - no vampire head at all (the mortal face).
 */
export function vampireHead(s, raceId, female, faceIndex, hasFace = () => true) {
  if (s.headStyle === 0) return { style: 'Vanilla', face: null };
  if (s.headStyle === 2) return { style: 'None', face: null };
  const name = vampireFaceName(raceId, female, faceIndex);
  return { style: 'Diverse', face: hasFace(name) ? name : null };
}
