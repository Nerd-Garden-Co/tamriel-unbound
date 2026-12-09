// @ts-check
// MB-L3b: The Penwick Papers' Enhanced Info, off the IL [EnhancedInfo] - an Info-mode click on a creature or an NPC
// answers a line: a creature's condition, its active effects, whether it is frailer or stouter than its kind, how
// it regards the player; an NPC's descriptor, name, membership and disposition. Pure law over plain records: the
// entity's state, the faction rows, the region's flags, the weather and the clock are handed in; the HUD line is the
// host's. The mod seeds an NPC's descriptor from String.GetHashCode (Mono's, not reproducible): the host hands the
// seed in, and nameSeed() below is the port's own stable stand-in (recorded in the lane report).
import { PENWICK_TUNABLES } from './penwickTunables.js';

const T = PENWICK_TUNABLES;

/** The descriptor tables [EnhancedInfo::.cctor], Text keys as the mod lists them. */
export const DESCRIPTORS = Object.freeze({
  livingStatus: Object.freeze(["Savaged", "Bloody", "Wounded", "Grazed", "Healthy"]),
  golemStatus: Object.freeze(["Mangled", "Battered", "Damaged", "Tarnished", "Pristine"]),
  blades: Object.freeze(["Cryptic", "Enigmatic", "Mysterious", "Impenetrable", "Clandestine", "Covert"]),
  male: Object.freeze(["Disheveled", "Muddled", "Eager", "Coarse", "Glum", "Weary", "Hopeful", "Brisk", "Aspiring", "Lively", "Spry", "Hurried", "Prudent", "Stern", "Skittish", "Grim", "Stubborn"]),
  female: Object.freeze(["Frumpy", "Glum", "Weary", "Hopeful", "Flirty", "Eager", "Brisk", "Aspiring", "Lively", "Spry", "Hurried", "Prudent", "Coy", "Skittish", "Moody", "Stubborn"]),
  child: Object.freeze(["Curious", "Bored", "Heady", "Giddy", "Playful", "Shy", "Stubborn"]),
  aspiring: Object.freeze(["Hopeful", "Brisk", "Aspiring", "Prudent", "Curt", "Refined", "Genteel", "Urbane", "Polished"]),
  disgusted: Object.freeze(["Disgusted", "Appalled", "Revolted", "Bored", "Annoyed", "Resigned", "Nauseated", "Repulsed", "Mortified", "Flustered", "Miffed"]),
  troubled: Object.freeze(["Troubled", "Anxious", "Concerned", "Tense", "Vexed", "Exasperated", "Fretting", "Perplexed", "Distracted"]),
  wet: Object.freeze(["Drenched", "Soaked", "Dripping", "Muddy", "Mucky", "Sopping"]),
  sweaty: Object.freeze(["Sweaty", "Clammy", "Damp", "Perspiring", "Tired", "Weary"]),
  cold: Object.freeze(["Shivering", "Numb", "Chilly", "Invigorated", "Quivering", "Trembling"]),
  prostitute: Object.freeze(["Lusty", "Questionable", "Provacative", "Comely", "Alluring", "Seductive", "Playful", "Naughty", "Vampish", "Amorous", "Teasing", "Scandalous", "Impure", "Experienced", "Sullied"]),
  gigolo: Object.freeze(["Beefcake", "Hunky", "Virile", "Strapping", "Buff", "Flexing"]),
  dancer: Object.freeze(["Lithe", "Sinuous", "Provacative", "Comely", "Alluring", "Fetching", "Seductive", "Entrancing", "Supple", "Limber", "Graceful"]),
  poor: Object.freeze(["Crestfallen", "Glum", "Cynical", "Forsaken", "Lorn", "Leery", "Bleak", "Joyless", "Stark", "Despondent"]),
  fighter: Object.freeze(["Stoic", "Stern", "Calloused", "Scarred", "Hardened", "Steadfast", "Brave", "Cocky", "Brash", "Grim", "Stubborn", "Violent"]),
  quill: Object.freeze(["Questionable", "Nimble", "Adroit", "Agile", "Cryptic", "Focused"]),
  merchant: Object.freeze(["Befuddled", "Confused", "Mirthless", "Harried", "Busy", "Organized", "Miserly", "Shrewd", "Canny", "Savvy"]),
  bard: Object.freeze(["Charming", "Rousing", "Riveting", "Poignant", "Comical", "Jovial", "Amusing", "Inspiring"]),
  scholar: Object.freeze(["Curious", "Focused", "Bookish", "Cerebral", "Refined", "Bumbling", "Klutzy", "Nervous", "Withdrawn", "Fascinating", "Studied", "Fascinated", "Perplexing"]),
  darkBrotherhood: Object.freeze(["Focused", "Brooding", "Baleful", "Morbid", "Stained", "Sullied", "Bloody", "Grim", "Violent", "Lurid"]),
  thief: Object.freeze(["Shifty", "Sly", "Adroit", "Shady", "Crafty", "Cagey", "Coy", "Dubious", "Slick", "Tricky", "Furtive", "Wary", "Cocky", "Nimble"]),
  necromancer: Object.freeze(["Obscure", "Cryptic", "Enigmatic", "Dark", "Devoted", "Paranoid", "Zealous", "Fervid", "Restless", "Tainted", "Fervent", "Impure", "Fetid", "Covert"]),
  knight: Object.freeze(["Devout", "Pious", "Faithful", "Wise", "Contemplative", "Enlightened", "Solemn", "Exemplary", "Stern", "Stoic", "Dutiful", "Fervent", "Doubtful"]),
  holy: Object.freeze(["Devout", "Zealous", "Pious", "Faithful", "Virtuous", "Wise", "Contemplative", "Enlightened", "Solemn", "Exemplary", "Reverent", "Dutiful", "Fervent", "Doubtful"]),
  witch: Object.freeze(["Guarded", "Evasive", "Leery", "Cynical", "Sceptical", "Suspicious", "Wry", "Bitter", "Chaffing", "Wary", "Solemn", "Paranoid"]),
  vampire: Object.freeze(["Hypnotic", "Beguiling", "Perplexing", "Enigmatic", "Captivating", "Enthralling", "Fascinating", "Charming"]),
});
/** Texture (archive, record) pairs the commoner tables name [.cctor]. */
export const COMMONERS = Object.freeze({
  aspiring: Object.freeze([[182, 9], [182, 10], [182, 27], [182, 40], [182, 41], [184, 0], [184, 4], [184, 5], [186, 10], [186, 11], [186, 28], [186, 41], [186, 42], [195, 11], [195, 12], [195, 19], [195, 20], [195, 21], [195, 22]]),
  sexy: Object.freeze([[182, 32], [182, 33], [182, 34], [182, 48], [184, 6], [184, 7], [184, 8], [184, 9], [184, 10], [184, 11], [184, 12], [184, 13], [184, 14], [186, 33], [186, 34], [186, 35], [186, 49], [195, 14], [182, 57], [182, 58], [186, 57], [186, 58], [357, 10], [357, 11]]),
  dancers: Object.freeze([[176, 2], [176, 3], [176, 4], [178, 5], [178, 6], [179, 3], [181, 5], [181, 6], [181, 7]]),
  poor: Object.freeze([[182, 13], [182, 14], [182, 29], [182, 30], [182, 31], [184, 27], [186, 14], [186, 15], [184, 31], [186, 30], [186, 31], [186, 32]]),
  bookish: Object.freeze([[182, 24], [184, 2], [186, 25], [334, 7]]),
  children: Object.freeze([[182, 43], [182, 52], [182, 53], [186, 43], [186, 44], [186, 53], [186, 54]]),
});
/** Building types whose merchants are described by the shop's quality [.cctor shops]. */
export const SHOPS = Object.freeze([0, 2, 3, 5, 6, 7, 8, 9, 12, 13, 15]);
export const RACE_KEYS = Object.freeze(['', 'breton', 'redguard', 'nord', 'darkElf', 'highElf', 'woodElf', 'khajiit', 'argonian', 'vampire', 'werewolf', 'wereboar']);
/** The cowled figures: (archive, record) of the three hooded NPC pictures [IsCowledFigure]. */
export const COWLED = Object.freeze([[176, 5], [177, 4], [178, 4]]);
export const BLADES_FACTION = 129;
export const RANDOM_RULER = 852;
export const RANDOM_NOBLE = 242;
export const RANDOM_KNIGHT = 853;
export const DANCER_FACTION = 515;
export const SCHOLAR_FACTIONS = Object.freeze([1000, 1008]);
export const KNIGHT_MOBILE = 145;
export const PALACE_BUILDING = 16;
export const GUILD_HALL_BUILDING = 11;
export const LIBRARY_BUILDING = 10;
/** DFU's MobileAffinity Golem and Daedra read the golem's condition; the two vampires read the living one. */
export const GOLEM_AFFINITIES = Object.freeze([3, 6]);
export const VAMPIRE_IDS = Object.freeze([28, 30]);
export const ANIMAL_AFFINITY = 4;
export const ENEMY_CLASS_TYPE = 4;
/** Faction types the static NPC's reaction climbs past [GetStaticNPCReaction]: a parent of these kinds is read instead. */
export const REACTION_STOP_TYPES = Object.freeze([2, 7, 9, 15, 14, 4]);
export const RESPECTFUL_GUILDS = Object.freeze([23, 14, 3, 9]);
export const FLOURISHING_GUILDS = Object.freeze([23, 14, 3]);
export const NOBLE_SOCIALS = Object.freeze([3, 6]);
export const UNTROUBLED_GUILDS = Object.freeze([3, 14, 23]);
export const INFO_TEXT = Object.freeze({ nothing: 'YouSeeNothing', creature: 'YouSeeACreature', abnormal: 'YouSeeAbnormalCreature', vague: 'YouSeeVagueThing', silhouette: 'YouSeeSilhouette', sense: 'YouSenseSomething', decoy: 'YouSeeYourDecoy', described: 'YouSeeDescribedNPC', member: 'YouSeeMemberNPC', undescribedMember: 'YouSeeUndescribedMemberNPC', witness: 'YouWitnessNPC', familiar: 'YouSeeFamiliarNPC', guard: 'YouSeeTheNPCGuard' });

const has = (pairs, a, r) => pairs.some((p) => p[0] === a && p[1] === r);

/** The port's stable stand-in for String.GetHashCode: FNV-1a over UTF-16 units, as a signed 32-bit int. */
export function nameSeed(name) {
  let h = 0x811c9dc5;
  for (let i = 0; i < name.length; i++) { h ^= name.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h | 0;
}

/** A creature's condition [ShowCreatureInfo]: five words by health, the golem's set for golems and daedra (not the vampires). */
export function creatureStatus(c) {
  const golem = GOLEM_AFFINITIES.includes(c.affinity) && !VAMPIRE_IDS.includes(c.id);
  const idx = Math.min(4, Math.max(0, Math.trunc(c.healthPercent * 4)));
  return { golem, status: (golem ? DESCRIPTORS.golemStatus : DESCRIPTORS.livingStatus)[idx] };
}

/**
 * The active effects' words [GetActiveEffectDescriptions], each with its ", ": `effects` = [{ kind, element }] with
 * kind in damageHealth|damageFatigue|damageSpellPoints|poison|paralyze|silence|soulTrap|fortify|drain|transfer|
 * regenerate|shield|blind and element the bundle's ElementTypes (1 fire, 2 cold, 4 poison, 8 shock, 16 magic).
 */
export function effectWords(effects, fatigue) {
  const out = [];
  let fortify = false, drain = false, poisoned = false;
  for (const e of effects) {
    switch (e.kind) {
      case 'damageHealth':
        if (e.element === 4) { poisoned = true; break; }
        out.push(e.element === 1 ? 'Burning' : e.element === 2 ? 'Freezing' : e.element === 8 ? 'Shocked' : 'Suffering');
        break;
      case 'damageFatigue': case 'damageSpellPoints': out.push('Weakening'); break;
      case 'poison': poisoned = true; break;
      case 'paralyze': out.push('Paralyzed'); break;
      case 'silence': out.push('Silenced'); break;
      case 'soulTrap': out.push('SoulTrapped'); break;
      case 'fortify': fortify = true; break;
      case 'drain': case 'transfer': drain = true; break;
      case 'regenerate': out.push('Healing'); break;
      case 'shield': out.push('Shielded'); break;
      case 'blind': out.push('blinded'); break;
      default: break;
    }
  }
  if (fortify) out.push('Fortified');
  if (drain) out.push('Drained');
  if (poisoned) out.push('Poisoned');
  if (fatigue < T['penwick.info.exhaustedUnder']) out.push('Exhausted');
  return out;
}

/** How a creature regards the player [ShowCreatureInfo]. */
export function creatureDisposition(c, golem) {
  if (c.team === 1) return golem ? 'Obedient' : 'Friendly';
  if (!c.hostile) return 'Neutral';
  if (c.targetIsPlayer || c.secondaryTargetIsPlayer) return c.affinity === ANIMAL_AFFINITY ? 'Hungry' : 'Hostile';
  return c.hasTarget ? 'Distracted' : 'Unaware';
}

/**
 * The creature's line [ShowCreatureInfo]. `c`: { invisible, concealed, id, affinity, healthPercent, team, hostile,
 * targetIsPlayer, secondaryTargetIsPlayer, hasTarget, maxHealth, kindMinHealth, kindMaxHealth, entityType, name,
 * objectName, effects, fatigue, lighting, locationLighting, gropeRange, distance }. The line's key and its args, or
 * null where nothing is said.
 */
export function creatureInfo(c) {
  if (c.invisible) return null;
  const { golem, status: base } = creatureStatus(c);
  const status = [base, ...effectWords(c.effects ?? [], c.fatigue)];
  const disposition = creatureDisposition(c, golem);
  const variable = c.kindMaxHealth > c.kindMinHealth * 2;
  const range = c.kindMaxHealth - c.kindMinHealth;
  const strong = c.maxHealth > c.kindMaxHealth - Math.trunc(range / 3);
  const weak = !(c.maxHealth > c.kindMinHealth + Math.trunc(range / 4));
  const superior = c.maxHealth > c.kindMaxHealth && c.entityType === ENEMY_CLASS_TYPE;
  let line;
  if ((c.objectName ?? '').includes('Decoy') && c.team === 1) line = { key: INFO_TEXT.decoy, args: [] };
  else if (superior) line = { key: INFO_TEXT.abnormal, args: [status, 'Superior', c.name, disposition] };
  else if (variable && strong) line = { key: INFO_TEXT.abnormal, args: [status, 'Stout', c.name, disposition] };
  else if (variable && weak) line = { key: INFO_TEXT.abnormal, args: [status, 'Frail', c.name, disposition] };
  else if (c.concealed) line = { key: INFO_TEXT.vague, args: [] };
  else line = { key: INFO_TEXT.creature, args: [status, c.name, disposition] };
  if (c.lighting < T['penwick.info.darkUnder']) {
    if (c.locationLighting > T['penwick.info.darkUnder']) return { key: INFO_TEXT.silhouette, args: [c.name] };
    if (c.distance < c.gropeRange) return { key: INFO_TEXT.sense, args: [] };
    return null;
  }
  return line;
}

export const isCowled = (archive, record) => has(COWLED, archive, record);

/** The faction row a static NPC reads [GetStaticNPCFactionData]: 0 is the people (the court in a palace), the random court figures are the court. */
export function staticNpcFaction(factionId, buildingType) {
  if (factionId < 0 || factionId >= 4096) factionId = 0;
  if (factionId === 0) return buildingType === PALACE_BUILDING ? 'court' : 'people';
  if (factionId === RANDOM_RULER || factionId === RANDOM_NOBLE || factionId === RANDOM_KNIGHT) return 'court';
  return factionId;
}

/** The player's standing with a faction [GetReactionToPlayer]. */
export function reactionToPlayer(faction, player) {
  let r = faction.rep + player.biographyReactionMod + (player.reactionModOf?.(faction.sgroup) ?? 0);
  if (faction.sgroup >= 0 && faction.sgroup < player.sgroupReputations.length) r += player.sgroupReputations[faction.sgroup];
  return r;
}

/** A static NPC's faction climbs to a parent of a stopping kind before the reaction is read [GetStaticNPCReaction]; `factions` answers an id's row. */
export function staticNpcReaction(faction, factions, player) {
  let f = faction;
  while (f.parent && !REACTION_STOP_TYPES.includes(f.type)) f = factions(f.parent);
  return reactionToPlayer(f, player);
}

export const raceText = (race) => (race > 0 && race < RACE_KEYS.length ? { localized: RACE_KEYS[race] } : { key: 'Foreigner' });
export const genderText = (gender, child) => (gender === 1 ? (child ? 'Girl' : 'Woman') : child ? 'Boy' : 'Man');

/** The disposition's word [GetDisposition]: the reaction in bands of 20, the guild and the social group colouring the warm end. */
export function disposition(n, playerGender) {
  if (n.cowled) return 'Inscrutable';
  const band = Math.min(4, Math.max(-4, Math.trunc(n.reaction / T['penwick.info.reactionBand'])));
  const respectful = RESPECTFUL_GUILDS.includes(n.guild);
  switch (band) {
    case -4: return 'Baleful';
    case -3: return 'Scowling';
    case -2: return 'Icy';
    case -1: return 'Cool';
    case 1: return 'Tepid';
    case 2: return respectful ? 'NoddingRespectfully' : 'Warm';
    case 3: return FLOURISHING_GUILDS.includes(n.guild) ? 'Flourishing' : n.guild === 9 ? 'Saluting' : 'Fond';
    case 4:
      if (respectful) return 'Bowing';
      if (playerGender !== n.gender) return 'Winking';
      if (NOBLE_SOCIALS.includes(n.social)) return 'Flourishing';
      return n.gender ? 'Curtseying' : 'Bowing';
    default: return n.guild === 23 || NOBLE_SOCIALS.includes(n.social) ? 'Aloof' : 'Indifferent';
  }
}

/** Whether the NPC's faction is named in the line [ShouldShowMember]. */
export function shouldShowMember(n, world) {
  if (n.uniqueIndividual) return false;
  if (n.guild === 9 && n.factionId !== BLADES_FACTION) return n.leaf ? world.buildingType !== GUILD_HALL_BUILDING : false;
  if (n.social === 0 && n.guild === 11) return n.leaf;
  if (n.social === 2 && n.guild === 10) return n.leaf;
  if (n.social === 4 && n.guild === 3) return n.leaf && !!world.joined?.(3);
  if (n.social === 4 && n.guild === 4) return n.leaf && !!world.joined?.(4);
  if (n.social === 7 && n.guild === 17) return n.leaf;
  return false;
}

/** The region's trouble [GetDescriptor]: a bad harvest 20, a crime wave 20, a plague 40, a famine 45, a war 30, at most 70. */
export function troubleOf(flags) {
  const f = (i) => !!flags[i];
  const t = (f(13) ? 20 : 0) + (f(11) ? 20 : 0) + (f(5) ? 40 : 0) + (f(8) ? 45 : 0) + (f(1) ? 30 : 0);
  return Math.min(T['penwick.info.troubleMax'], Math.max(0, t));
}

/** The weather's word set [GetWeatherClimateDescriptors]: wet in rain, sweaty in a summer's sun, cold in a winter's. */
export function weatherDescriptors(n, w) {
  let seed = n.archive + n.record + w.hour + (n.mobile ? n.faceRecord : 3);
  const base = n.gender ? DESCRIPTORS.female : DESCRIPTORS.male;
  const morning = !(w.hour > T['penwick.info.morningUntil']);
  if (w.weather === 4 || w.weather === 5) {
    return seed % (w.weather === 5 ? 2 : 4) === 0 ? DESCRIPTORS.wet : base;
  }
  if (w.season === 2) {
    if (w.weather !== 0 && w.weather !== 1) return base;
    let div = w.climate === 400 ? 2 : w.climate === 300 ? 3 : 5;
    div += morning ? 0 : 2;
    return seed % div === 0 ? DESCRIPTORS.sweaty : base;
  }
  if (w.season === 3 && (w.climate === 100 || w.climate === 300)) {
    return seed % (morning ? 6 : 3) === 0 ? DESCRIPTORS.cold : base;
  }
  return base;
}

/**
 * The descriptor [GetDescriptor]. `n`: { cowled, nameHash, questNpc, questGiver, mobile, race, gender, child, archive,
 * record, factionId, social, guild, faceRecord }; `w`: { regionIndex, locationIndex, regionRace, insideBuilding,
 * quality, buildingType, flags, inside, day, hour, weather, season, climate }.
 */
export function descriptor(n, w) {
  if (n.cowled) return { text: '', table: null };
  let seed = Math.abs(n.nameHash + w.regionIndex + w.locationIndex);
  if (!n.questNpc && !n.mobile && n.race !== w.regionRace && n.race !== 3) {
    return { text: null, race: raceText(n.race), gender: genderText(n.gender, n.child), table: 'foreigner' };
  }
  const quality = w.insideBuilding ? w.quality : 10;
  const buildingType = w.insideBuilding ? w.buildingType : -1;
  const trouble = troubleOf(w.flags);
  const key = [n.archive, n.record];
  let table = null;
  let list = null;
  const set = (name, l) => { table = name; list = l; };
  if (n.childTexture || has(COMMONERS.children, ...key)) set('child', DESCRIPTORS.child);
  else if (n.factionId === BLADES_FACTION) set('blades', DESCRIPTORS.blades);
  else if (has(COMMONERS.dancers, ...key) && seed % 3 === 0) set('dancer', DESCRIPTORS.dancer);
  else if (n.social === 0 && n.guild === 4) {
    if (has(COMMONERS.sexy, ...key)) n.gender === 1 ? set('prostitute', DESCRIPTORS.prostitute) : set('gigolo', DESCRIPTORS.gigolo);
    else if (n.factionId === DANCER_FACTION) set('dancer', DESCRIPTORS.dancer);
    else if (trouble > seed % 100) set('troubled', DESCRIPTORS.troubled);
    else if (has(COMMONERS.aspiring, ...key)) quality > T['penwick.info.aspiringQuality'] ? set('aspiring', DESCRIPTORS.aspiring) : set('disgusted', DESCRIPTORS.disgusted);
    else if (has(COMMONERS.poor, ...key)) set('poor', DESCRIPTORS.poor);
    else if (has(COMMONERS.bookish, ...key)) set('scholar', DESCRIPTORS.scholar);
    else if (w.inside) n.gender ? set('female', DESCRIPTORS.female) : set('male', DESCRIPTORS.male);
    else { const l = weatherDescriptors(n, w); set(l === DESCRIPTORS.wet ? 'wet' : l === DESCRIPTORS.sweaty ? 'sweaty' : l === DESCRIPTORS.cold ? 'cold' : n.gender ? 'female' : 'male', l); }
  } else if (n.social === 0 && n.guild === 7) n.gender === 1 ? set('prostitute', DESCRIPTORS.prostitute) : set('gigolo', DESCRIPTORS.gigolo);
  else if (n.social === 0 && n.guild === 11) set('fighter', DESCRIPTORS.fighter);
  else if (n.social === 1 && n.guild === 5) set('quill', DESCRIPTORS.quill);
  else if (n.social === 1 && n.guild === 11) {
    set('merchant', DESCRIPTORS.merchant);
    if (SHOPS.includes(buildingType)) {
      const step = T['penwick.info.shopQualitySpan'] / list.length;
      seed = Math.min(list.length - 1, Math.max(0, Math.trunc(quality / step)));
    } else if (buildingType === LIBRARY_BUILDING) set('scholar', DESCRIPTORS.scholar);
  } else if (n.social === 2 && n.guild === 5) set('bard', DESCRIPTORS.bard);
  else if (n.social === 2 && n.guild === 10) set('scholar', DESCRIPTORS.scholar);
  else if (n.social === 4 && n.guild === 3) set('darkBrotherhood', DESCRIPTORS.darkBrotherhood);
  else if (n.social === 4 && n.guild === 4) set('thief', DESCRIPTORS.thief);
  else if (n.social === 7 && n.guild === 14) set('necromancer', DESCRIPTORS.necromancer);
  else if (n.social === 7 && n.guild === 9) set('knight', DESCRIPTORS.knight);
  else if (n.social === 7 && n.guild === 17) set('holy', DESCRIPTORS.holy);
  else if (n.social === 7 && n.guild === 22) set('witch', DESCRIPTORS.witch);
  else if (n.social === 7 && n.guild === 23) set('vampire', DESCRIPTORS.vampire);
  else if (n.factionId >= SCHOLAR_FACTIONS[0] && n.factionId <= SCHOLAR_FACTIONS[1]) set('scholar', DESCRIPTORS.scholar);
  if (n.factionId !== BLADES_FACTION && !UNTROUBLED_GUILDS.includes(n.guild) && (n.questNpc || n.questGiver)) set('troubled', DESCRIPTORS.troubled);
  seed += w.day;
  if (!list || list.length === 0) return { text: '', table };
  return { text: list[seed % list.length], table, index: seed % list.length };
}

/** A random court figure's title [GetTitle]: the knight by his kind's name, else Lord / Lady. */
export const title = (n) => (n.randomKnight ? { enemyName: KNIGHT_MOBILE } : { localized: n.gender ? 'Lady' : 'Lord' });

/**
 * A static NPC's line [ShowStaticNPCInfo]. `n` as descriptor() takes it plus { name, randomRuler, randomNoble,
 * randomKnight, uniqueIndividual, leaf, factionName, reaction }; `w` as descriptor() plus { buildingType, joined, playerGender }.
 */
export function staticNpcInfo(n, w) {
  const d = descriptor(n, w);
  const parts = d.table === 'foreigner' ? [d.race, ' ', d.gender] : d.text ? [d.text] : [];
  if (n.randomRuler || n.randomNoble || n.randomKnight) { if (parts.length) parts.push(' '); parts.push(title(n)); }
  const disp = disposition(n, w.playerGender);
  const member = shouldShowMember(n, w);
  if (member) {
    if (!parts.length) return { key: INFO_TEXT.undescribedMember, args: [n.name, n.factionName, disp], descriptor: parts };
    return { key: INFO_TEXT.member, args: [parts, n.name, n.factionName, disp], descriptor: parts };
  }
  if (parts.length) return { key: INFO_TEXT.described, args: [parts, n.name, disp], descriptor: parts };
  if (n.social === 6) return { key: INFO_TEXT.witness, args: [n.name, disp], descriptor: parts };
  return { key: INFO_TEXT.familiar, args: [n.name, disp], descriptor: parts };
}

/** A mobile townsperson's line [ShowMobileNPCInfo]: the guard by name; else the people's faction, searched after a failed pickpocket. */
export function mobileNpcInfo(n, w) {
  if (n.guard) return { key: INFO_TEXT.guard, args: [n.name] };
  const d = descriptor({ ...n, mobile: true, child: false, archive: -1, record: -1 }, w);
  const disp = n.pickpocketAttempted ? 'SearchingForSomething' : disposition(n, w.playerGender);
  return { key: INFO_TEXT.described, args: [d.text, n.name, disp], descriptor: d.text };
}

/** The Info click [ShowEnhancedEntityInfo]: a blind player sees nothing; a creature, a static NPC, a townsperson. */
export function enhancedInfo(target, w) {
  if (w.mode !== 2) return { handled: false, line: null };
  if (w.playerBlind) return { handled: true, line: { key: INFO_TEXT.nothing, args: [] } };
  if (target.creature) return { handled: true, line: creatureInfo(target.creature) };
  if (target.staticNpc) return { handled: true, line: staticNpcInfo(target.staticNpc, w) };
  if (target.mobileNpc) return { handled: true, line: mobileNpcInfo(target.mobileNpc, w) };
  return { handled: false, line: null };
}
