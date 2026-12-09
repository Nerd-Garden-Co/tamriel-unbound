// @ts-check
// The law's `statWords` stays the Worker's English (the Worker's graph cannot import the text core), so the window says the
// same sentences through `t()`; test/ui/firmament_window_words.test.js holds each English here equal to the law's.

import { t } from '../systems/textManager.js';
import { statDef, statWords, COMBAT_SKILLS, LIFE_SKILLS } from '../net/firmament/firmamentLaw.js';

const signed = (v) => (v >= 0 ? `+${v}` : `${v}`);

/** @type {Record<string, () => string>} */
const ATTR = {
  strength: () => t('firm.attr.strength', 'Strength'), intelligence: () => t('firm.attr.intelligence', 'Intelligence'),
  willpower: () => t('firm.attr.willpower', 'Willpower'), agility: () => t('firm.attr.agility', 'Agility'),
  endurance: () => t('firm.attr.endurance', 'Endurance'), personality: () => t('firm.attr.personality', 'Personality'),
  speed: () => t('firm.attr.speed', 'Speed'), luck: () => t('firm.attr.luck', 'Luck'),
};
/** @type {Record<string, () => string>} */
const SKILL = {
  ShortBlade: () => t('firm.skill.ShortBlade', 'Short Blade'), LongBlade: () => t('firm.skill.LongBlade', 'Long Blade'),
  Axe: () => t('firm.skill.Axe', 'Axe'), BluntWeapon: () => t('firm.skill.BluntWeapon', 'Blunt Weapon'),
  HandToHand: () => t('firm.skill.HandToHand', 'Hand-to-Hand'), Archery: () => t('firm.skill.Archery', 'Archery'),
  CriticalStrike: () => t('firm.skill.CriticalStrike', 'Critical Strike'), Backstabbing: () => t('firm.skill.Backstabbing', 'Backstabbing'),
  Dodging: () => t('firm.skill.Dodging', 'Dodging'), Stealth: () => t('firm.skill.Stealth', 'Stealth'),
  Running: () => t('firm.skill.Running', 'Running'), Jumping: () => t('firm.skill.Jumping', 'Jumping'),
  Destruction: () => t('firm.skill.Destruction', 'Destruction'), Restoration: () => t('firm.skill.Restoration', 'Restoration'),
  Illusion: () => t('firm.skill.Illusion', 'Illusion'), Alteration: () => t('firm.skill.Alteration', 'Alteration'),
  Thaumaturgy: () => t('firm.skill.Thaumaturgy', 'Thaumaturgy'), Mysticism: () => t('firm.skill.Mysticism', 'Mysticism'),
  Mercantile: () => t('firm.skill.Mercantile', 'Mercantile'), Etiquette: () => t('firm.skill.Etiquette', 'Etiquette'),
  Streetwise: () => t('firm.skill.Streetwise', 'Streetwise'), Swimming: () => t('firm.skill.Swimming', 'Swimming'),
  Climbing: () => t('firm.skill.Climbing', 'Climbing'), Medical: () => t('firm.skill.Medical', 'Medical'),
  Lockpicking: () => t('firm.skill.Lockpicking', 'Lockpicking'), Pickpocket: () => t('firm.skill.Pickpocket', 'Pickpocket'),
};
/** @type {Record<string, () => string>} */
const ELEMENT = {
  fire: () => t('firm.element.fire', 'fire'), frost: () => t('firm.element.frost', 'frost'), poison: () => t('firm.element.poison', 'poison'),
  shock: () => t('firm.element.shock', 'shock'), magic: () => t('firm.element.magic', 'magic'),
};
/** @type {Record<string, () => string>} */
const PROFESSION = {
  mining: () => t('firm.prof.mining', 'Mining'), logging: () => t('firm.prof.logging', 'Logging'), herbalism: () => t('firm.prof.herbalism', 'Herbalism'),
  hunting: () => t('firm.prof.hunting', 'Hunting'), fishing: () => t('firm.prof.fishing', 'Fishing'), smithing: () => t('firm.prof.smithing', 'Smithing'),
  building: () => t('firm.prof.building', 'Building'), outfitting: () => t('firm.prof.outfitting', 'Outfitting'),
  provisioning: () => t('firm.prof.provisioning', 'Provisioning'), enchanting: () => t('firm.prof.enchanting', 'Enchanting'),
};

/** @type {Record<string, (v: number) => string>} */
const FIXED = {
  weaponDmg: (v) => t('firm.stat.weaponDmg', '{v}% damage with all weapons', { v: signed(v) }),
  meleeDmg: (v) => t('firm.stat.meleeDmg', '{v}% melee weapon damage', { v: signed(v) }),
  bowDmg: (v) => t('firm.stat.bowDmg', '{v}% damage with bows', { v: signed(v) }),
  fistDmg: (v) => t('firm.stat.fistDmg', '{v}% hand-to-hand damage', { v: signed(v) }),
  shortDmg: (v) => t('firm.stat.shortDmg', '{v}% damage with short blades', { v: signed(v) }),
  longDmg: (v) => t('firm.stat.longDmg', '{v}% damage with long blades', { v: signed(v) }),
  axeDmg: (v) => t('firm.stat.axeDmg', '{v}% damage with axes', { v: signed(v) }),
  bluntDmg: (v) => t('firm.stat.bluntDmg', '{v}% damage with blunt weapons', { v: signed(v) }),
  undeadDmg: (v) => t('firm.stat.undeadDmg', '{v}% weapon damage against the undead', { v: signed(v) }),
  daedraDmg: (v) => t('firm.stat.daedraDmg', '{v}% weapon damage against daedra', { v: signed(v) }),
  beastDmg: (v) => t('firm.stat.beastDmg', '{v}% weapon damage against animals', { v: signed(v) }),
  unawareDmg: (v) => t('firm.stat.unawareDmg', '{v}% weapon damage against unaware foes', { v: signed(v) }),
  rageDmg: (v) => t('firm.stat.rageDmg', '{v}% weapon damage while below half Health', { v: signed(v) }),
  spellPower: (v) => t('firm.stat.spellPower', '{v}% damage from your spells', { v: signed(v) }),
  spellPierce: (v) => t('firm.stat.spellPierce', '-{v} to saving throws against your spells', { v }),
  castCost: (v) => (v >= 0 ? t('firm.stat.castCost', 'Spells cost {v}% fewer Spell Points', { v }) : t('firm.stat.castCostMore', 'Spells cost {v}% more Spell Points', { v: -v })),
  castSpeed: (v) => t('firm.stat.castSpeed', '{v}% casting speed', { v: signed(v) }),
  blowTaken: (v) => (v <= 0 ? t('firm.stat.blowTakenLess', 'Take {v}% less damage from blows', { v: -v }) : t('firm.stat.blowTakenMore', 'Take {v}% more damage from blows', { v })),
  spellTaken: (v) => (v <= 0 ? t('firm.stat.spellTakenLess', 'Take {v}% less damage from spells and other harm', { v: -v }) : t('firm.stat.spellTakenMore', 'Take {v}% more damage from spells and other harm', { v })),
  armor: (v) => t('firm.stat.armor', '{v} to Armor Rating', { v: signed(v) }),
  hp: (v) => t('firm.stat.hp', '{v} maximum Health', { v: signed(v) }),
  mp: (v) => t('firm.stat.mp', '{v} maximum Spell Points', { v: signed(v) }),
  hpPct: (v) => t('firm.stat.hpPct', '{v}% maximum Health', { v: signed(v) }),
  mpPct: (v) => t('firm.stat.mpPct', '{v}% maximum Spell Points', { v: signed(v) }),
  hpRegen: (v) => t('firm.stat.hpRegen', '{v}% of Health restored each round', { v: (v / 10).toFixed(1) }),
  mpRegen: (v) => t('firm.stat.mpRegen', '{v}% of Spell Points restored each round', { v: (v / 10).toFixed(1) }),
  killHeal: (v) => t('firm.stat.killHeal', 'Slaying a foe restores {v}% of your Health', { v }),
  killMana: (v) => t('firm.stat.killMana', 'Slaying a foe restores {v}% of your Spell Points', { v }),
  evade: (v) => t('firm.stat.evade', '{v}% chance to avoid a blow entirely', { v }),
  absorb: (v) => t('firm.stat.absorb', '{v}% chance to absorb Destruction spells', { v }),
  carry: (v) => (v < 0 ? t('firm.stat.carryLess', 'Carry {v}% less weight', { v: -v }) : t('firm.stat.carryMore', 'Carry {v}% more weight', { v })),
  warmth: (v) => t('firm.stat.warmth', '{v} warmth', { v: signed(v) }),
  coldDegrees: (v) => t('firm.stat.coldDegrees', 'You feel the cold {v} degrees less', { v }),
  heatDegrees: (v) => t('firm.stat.heatDegrees', 'You feel the heat {v} degrees less', { v }),
  dry: (v) => t('firm.stat.dry', '{v}% less soaked by rain and snow', { v }),
  fatigueLess: (v) => t('firm.stat.fatigueLess', '{v}% less Fatigue when travelling', { v }),
  fallLess: (v) => t('firm.stat.fallLess', '{v}% less damage from falling', { v }),
  standing: (v) => t('firm.stat.standing', '{v} reputation with every social group', { v: signed(v) }),
  sailSpeed: (v) => t('firm.stat.sailSpeed', '{v}% speed under sail', { v: signed(v) }),
};

/** @type {Record<string, (arg: string, v: number) => string>} */
const FAMILY = {
  skill: (n, v) => t('firm.stat.skill', '{v} {skill}', { v: signed(v), skill: SKILL[n]() }),
  resist: (e, v) => t('firm.stat.resist', '{v}% chance to resist {element}', { v: signed(v), element: ELEMENT[e]() }),
  castCost: (s, v) => t('firm.stat.schoolCost', '{school} spells cost {v}% less', { v, school: SKILL[s]() }),
  yield: (p, v) => t('firm.stat.yield', '{v}% {profession} yield', { v: signed(v), profession: PROFESSION[p]() }),
  xp: (p, v) => t('firm.stat.xp', '{v}% {profession} experience', { v: signed(v), profession: PROFESSION[p]() }),
  act: (p, v) => (p === 'herbalism'
    ? (v >= 0 ? t('firm.stat.actHerbSteady', 'A steadier hand when picking herbs (+{v}%)', { v }) : t('firm.stat.actHerbClumsy', 'A clumsier hand when picking herbs ({v}%)', { v }))
    : t('firm.stat.actHook', '{v}% more time to set the hook', { v: signed(v) })),
  pct: (a, v) => t('firm.stat.attrPct', '{v}% {attr}', { v: signed(v), attr: ATTR[a]() }),
  skillPct: (n, v) => t('firm.stat.skillPct', '{v}% {skill}', { v: signed(v), skill: SKILL[n]() }),
};

export function statText(key, v) {
  if (!statDef(key)) return statWords(key, v);
  if (Object.hasOwn(ATTR, key)) return t('firm.stat.attr', '{v} {attr}', { v: signed(v), attr: ATTR[key]() });
  if (Object.hasOwn(FIXED, key)) return FIXED[key](v);
  const dot = key.indexOf('.');
  const fam = dot < 0 ? null : FAMILY[key.slice(0, dot)];
  return fam ? fam(key.slice(dot + 1), v) : statWords(key, v);
}

/** @type {Record<string, () => string>} */
export const WEAPON = {
  ShortBlade: () => t('firm.weapon.ShortBlade', 'short blade'), LongBlade: () => t('firm.weapon.LongBlade', 'long blade'),
  Axe: () => t('firm.weapon.Axe', 'axe'), BluntWeapon: () => t('firm.weapon.BluntWeapon', 'blunt weapon'),
  HandToHand: () => t('firm.weapon.HandToHand', 'hand-to-hand'), Archery: () => t('firm.weapon.Archery', 'bow'),
};
/** @type {Record<string, () => string>} */
export const AT = {
  undead: () => t('firm.at.undead', 'at the undead'), daedra: () => t('firm.at.daedra', 'at daedra'), animal: () => t('firm.at.animal', 'at a beast'),
  unaware: () => t('firm.at.unaware', 'at an unaware foe'), wounded: () => t('firm.at.wounded', 'below half Health'),
};
export const schoolName = (s) => (COMBAT_SKILLS.includes(s) || LIFE_SKILLS.includes(s) ? SKILL[s]() : s);
