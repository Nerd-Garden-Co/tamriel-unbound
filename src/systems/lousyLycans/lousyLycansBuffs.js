// M2-9: LOUSY LYCANS - WereBuffs_OnNewMagicRound (IL_053c) and PacifyWere (IL_09a8), pure.
//   The mod merges DIRECT stat and skill mods every magic round over DFU's own +40 / +30 (ApplyLycanthropeAdvantages):
//   a werewolf (type 1) in beast form str -20 end -20, in human form str -40 agi -30 end -40 spd -30; a wereboar
//   (type 2) in beast form agi -20 spd -20, in human form str -30 agi -40 end -30 spd -40. In beast form Dodging +30
//   and the ten tongues, Lockpicking, Pickpocket and Streetwise set to minus their live value (zeroed); in human form
//   the seven beast skills -25. The port's BAL6 gives the human shape nothing, so the law answers the NET value the
//   mod intends (the mod's delta over DFU's base) and the port applies it whole.
//   The beast's round: magicka 0, fatigue full, TransportMode = Foot, the night-vision light. PacifyWere: every
//   werecreature (Team 9) that has met the player and is hostile stands down while the player is a beast, with
//   "Pacified <name> using your lycanthropy." - asked only with enemies near.
import { LYCANTHROPY_TYPES } from '../infection.js';
import { SKILLS } from '../skills.js';
import { LYCANTHROPE_STAT_MOD, LYCANTHROPE_SKILL_MOD, LYCANTHROPE_SKILLS } from '../lycanthropy.js';

/** DFU's four advantaged stats and the mod's deltas [str, agi, end, spd] by strain and form. */
export const WERE_STAT_DELTAS = Object.freeze({
  [LYCANTHROPY_TYPES.Werewolf]: Object.freeze({ beast: Object.freeze([-20, 0, -20, 0]), human: Object.freeze([-40, -30, -40, -30]) }),
  [LYCANTHROPY_TYPES.Wereboar]: Object.freeze({ beast: Object.freeze([0, -20, 0, -20]), human: Object.freeze([-30, -40, -30, -40]) }),
});
export const WERE_STATS = Object.freeze(['strength', 'agility', 'endurance', 'speed']);
export const BEAST_DODGING = 30;
export const HUMAN_SKILL_DELTA = -25;
/** The skills a beast forgets: the ten tongues, Lockpicking, Pickpocket, Streetwise (the IL's thirteen reads). */
export const FORGOTTEN_SKILLS = Object.freeze([SKILLS.Centaurian, SKILLS.Daedric, SKILLS.Dragonish, SKILLS.Etiquette, SKILLS.Giantish, SKILLS.Harpy, SKILLS.Impish, SKILLS.Lockpicking, SKILLS.Nymph, SKILLS.Orcish, SKILLS.Pickpocket, SKILLS.Spriggan, SKILLS.Streetwise]);
export const NIGHT_VISION_RANGE = 20;
export const PACIFIED_TEXT = (name) => `Pacified ${name} using your lycanthropy.`;
export const WERECREATURES_TEAM = 'Werecreatures';

/** The mod's own deltas: `{ strength, agility, endurance, speed }`; a strain the mod does not name (None) is the
 *  wereboar arm, as the IL's `!= 1` branch has it. */
export function wereStatDeltas(infectionType, beast) {
  const row = WERE_STAT_DELTAS[infectionType] ?? WERE_STAT_DELTAS[LYCANTHROPY_TYPES.Wereboar];
  const d = beast ? row.beast : row.human;
  return Object.fromEntries(WERE_STATS.map((s, i) => [s, d[i]]));
}
/** The NET stat mods the mod intends: DFU's +40 and the delta (a werewolf beast str +20 agi +40 end +20 spd +40, its
 *  human shape agi +10 spd +10). */
export function wereNetStatMods(infectionType, beast) {
  const d = wereStatDeltas(infectionType, beast);
  return Object.fromEntries(WERE_STATS.map((s) => [s, LYCANTHROPE_STAT_MOD + d[s]]));
}
/** The NET skill mods by form over the live skills: beast - the seven at +30, Dodging +30, the forgotten skills at
 *  minus their live value; human - the seven at +5. `liveSkill(id)` is the host's read. */
export function wereNetSkillMods(beast, liveSkill = () => 0) {
  const out = {};
  for (const id of LYCANTHROPE_SKILLS) out[id] = LYCANTHROPE_SKILL_MOD + (beast ? 0 : HUMAN_SKILL_DELTA);
  if (beast) {
    out[SKILLS.Dodging] = BEAST_DODGING;
    for (const id of FORGOTTEN_SKILLS) out[id] = -(Number(liveSkill(id)) || 0);
  }
  return out;
}

/** The beast's round beyond the mods: what the host sets. */
export function beastRound(beast) {
  return beast ? { magicka: 0, fatigueFull: true, dismount: true, nightVision: NIGHT_VISION_RANGE } : { nightVision: 0 };
}

/** PacifyWere over the foes near: `{ team, hostile, encountered, name }` each; the ones stood down, with the line. */
export function pacifyWere(foes, beast) {
  const out = [];
  for (const f of foes ?? []) {
    if (f?.team !== WERECREATURES_TEAM || !f.hostile || !f.encountered || !beast) continue;
    out.push({ foe: f, text: PACIFIED_TEXT(f.name ?? '') });
  }
  return out;
}
