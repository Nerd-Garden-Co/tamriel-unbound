// IMPROVED FLAT NPC INTERACTION 1.3 (Harbinger451, Nexus 1204) - the law, 1:1 off
// the DLL's IL (vendor/improved-flat-npc-interaction/il/). A town or interior flat NPC becomes activatable: in steal mode
// its pockets are picked, in grab mode it is robbed by coercion - or fed on where the player is a vampire or a werewolf -
// and a refused grab offers a seductive con instead. Each outcome moves gold or a loot pile, a crime, the region's legal
// reputation, the skills tallied and the clock. The pure law is here; the host seams (the loot container, the inventory
// window, the guards, the satiation effects) are the MB-F report's `## Shared lines`.

export const IMPROVED_FLAT_NPC_VENDOR = 'improved-flat-npc-interaction';

/** PlayerActivate.RegisterCustomActivation's radius for every flat below. */
export const ACTIVATION_RADIUS = 3.2;
/** InitMod's registrations: an archive and how many of its records take the custom activation (records 0..n-1). */
export const FLAT_ARCHIVES = Object.freeze({
  176: 7, 177: 6, 178: 7, 179: 5, 180: 4, 181: 8, 197: 6, 357: 6, 1200: 6,
  1301: 5, 1302: 4, 1303: 4, 1304: 6, 1306: 3, 1307: 7, 1351: 7, 1352: 5,
  10011: 8, 10013: 4, 10015: 5, 10016: 5, 10017: 8, 10018: 3, 10020: 7,
});
export const flatIsRegistered = (archive, record) => Number.isInteger(record) && record >= 0 && record < (FLAT_ARCHIVES[archive] ?? 0);
export const registeredFlats = () => Object.entries(FLAT_ARCHIVES).reduce((n, [, c]) => n + c, 0);

/** PlayerActivateModes. The mod answers Steal and Grab; Info and Talk keep DFU's own activation. */
export const MODE_STEAL = 0;
export const MODE_GRAB = 1;
/** DFSkills: Streetwise, Pickpocket, Stealth. */
export const SKILL_STREETWISE = 2;
export const SKILL_PICKPOCKET = 15;
export const SKILL_STEALTH = 16;
/** PlayerEntity.Crimes. */
export const CRIME_ASSAULT = 4;
export const CRIME_MURDER = 5;
export const CRIME_THEFT = 12;
/** DaggerfallMessageBox button ids (the mod's own Yes/No). */
export const BUTTON_YES = 3;
export const BUTTON_NO = 4;
/** The "you find nothing of value" pool DFU's text provider holds. */
export const NOTHING_OF_VALUE_TEXT = 8999;
/** A failed pickpocket roll is still empty-handed a third of the time. */
export const EMPTY_HANDED_PERCENT = 33;
/** Random.Range(0, PINCHED_GOLD_MAX) - the pinched purse, exclusive as Unity's int overload is. */
export const PINCHED_GOLD_MAX = 15;
/** Three pieces of clothing go into every pile before the luck roll. */
export const CLOTHING_PIECES = 3;
/** Random.Range(0, EXTRA_ITEM_KINDS) picks the one extra item a lucky roll adds. */
export const EXTRA_ITEM_KINDS = 12;

export const PROMPTS = Object.freeze({
  blood: 'Do you want to sate your need for blood on this person?',
  flesh: 'Do you want to feed on the innocent flesh of this person?',
  coercion: 'Do you want to rob this person using coercion?',
  seduce: 'Do you want to con this person using your seductive charms?',
});
export const SAYS = Object.freeze({
  noTalk: 'This person refuses to talk with you!',
  robbed: 'You intimidated this person into handing over their possessions!',
  assault: ['Your strong-arm coercion became nothing more than a violent assault!', 'You gained nothing but a bad reputation!'],
  unmoved: 'Your attempted coercion failed to intimidate this person!',
  killed: 'Your coercion was too heavy-handed and you have killed them!',
  charmedBlood: ['You charmed your victim into giving you whatever you need!', 'They even freely offered their blood!'],
  bloodLust: ['Your charm offensive failed and blood lust took over!', 'The screams of your victim alarm many!', 'You have satiated your thirst for fresh blood!'],
  quietKill: 'Your swift, silent and deadly actions did not alarm anyone!',
  howls: 'Your howls and the screams of your victim alarmed many around you!',
  seduced: ['Your protracted charm offensive overwhelmed this person!', "Whats their's is yours!"],
  unimpressed: 'Your charm offensive does not impress this person!',
});

/** The twelve kinds a lucky roll draws from, in the switch's order. `gold` is Random.Range(0, LiveLuck) pieces. */
export const EXTRA_ITEMS = Object.freeze(['book', 'religious', 'soulTrap', 'gem', 'jewellery', 'drug', 'weapon', 'armor', 'magicItem', 'ingredient', 'potion', 'gold']);

/** The pile every success opens: three pieces of clothing, then one extra kind where the luck roll lands under Luck. */
export function pileContents(luck, rolls) {
  const items = Array.from({ length: CLOTHING_PIECES }, () => 'clothing');
  if (rolls.luck() >= luck) return Object.freeze({ items: Object.freeze(items), extra: null });
  const extra = EXTRA_ITEMS[rolls.kind()] ?? null;
  if (extra) items.push(extra);
  return Object.freeze({ items: Object.freeze(items), extra });
}

/**
 * TimeSkip: the encounter costs between half an hour and an hour of the day, less a tenth of Personality, and the
 * fatigue of it less a fifth of Endurance. C# integer division truncates toward zero, and the minutes are raised as
 * seconds (RaiseTime takes seconds, so 60 x the minutes).
 */
export function timeSkip(personality, endurance, minutes) {
  const skipMinutes = minutes - Math.trunc(personality / 10);
  const fatigue = minutes - Math.trunc(endurance / 5);
  return Object.freeze({ raiseSeconds: 60 * skipMinutes, fatigue, skipMinutes });
}
export const TIME_SKIP_MIN = 30;
export const TIME_SKIP_MAX = 60;

const half = (a, b) => Math.trunc((a + b) / 2);

/**
 * `null` leaves DFU's own activation alone; every other answer is an act the host runs. A flat already wronged
 * (`noTalk`) only refuses until the player leaves the block or loads a game.
 */
export function flatNpcActivate(mode, { noTalk = false } = {}) {
  if (noTalk) return Object.freeze({ act: 'refuses', say: SAYS.noTalk });
  if (mode === MODE_STEAL) return Object.freeze({ act: 'pickpocket' });
  if (mode === MODE_GRAB) return Object.freeze({ act: 'prompt' });
  return null;
}

/** Which grab the player's own condition offers. The vampire's thirst comes before the werewolf's hunger. */
export function grabKind({ vampirism = false, lycanthropy = false } = {}) {
  if (vampirism) return 'blood';
  if (lycanthropy) return 'flesh';
  return 'coercion';
}
export const grabPrompt = (kind) => Object.freeze({ message: PROMPTS[kind], buttons: Object.freeze([BUTTON_YES, BUTTON_NO]) });

/**
 * Steal mode. The pickpocket skill is tallied whether or not the hand is quick; a caught hand is Theft, costs the
 * region a point of legal reputation, and the flat will not be spoken to again.
 */
export function pickpocket({ chance, rolls }) {
  const tally = Object.freeze([Object.freeze({ skill: SKILL_PICKPOCKET, amount: 1 })]);
  if (!rolls.success(chance)) {
    return Object.freeze({ act: 'caught', text: 'youAreNotSuccessful', crime: CRIME_THEFT, legalRep: -1, noTalk: true, tally });
  }
  if (!rolls.emptyHanded(EMPTY_HANDED_PERCENT)) {
    return Object.freeze({ act: 'nothing', randomText: NOTHING_OF_VALUE_TEXT, tally });
  }
  const gold = rolls.gold();
  return Object.freeze({
    act: 'pinched', gold, tally,
    text: gold === 1 ? 'youPinchedGoldPiece' : 'youPinchedGoldPieces',
    crimeGuild: true,
  });
}

/**
 * One roll out of a hundred stands for the whole encounter: the mod draws it once and holds every check against it,
 * so a bad roll fails the first check it meets and never gets a second draw.
 */
export function grab(kind, stats, rolls) {
  const r = rolls.encounter();
  const { strength = 0, streetwise = 0, personality = 0, stealth = 0, agility = 0, luck = 0 } = stats;
  if (kind === 'coercion') {
    if (r < half(strength, streetwise)) {
      if (r < half(personality, stealth)) {
        return Object.freeze({ act: 'robbed', pile: pileContents(luck, rolls), source: 'inventory', say: SAYS.robbed, crimeGuild: true, timeSkip: true });
      }
      return Object.freeze({ act: 'assault', say: SAYS.assault, crime: CRIME_ASSAULT, legalRep: -2, noTalk: true, timeSkip: true });
    }
    if (r < luck) return Object.freeze({ act: 'unmoved', say: SAYS.unmoved, legalRep: -1, timeSkip: true });
    return Object.freeze({
      act: 'killed', hideFlat: true, pile: pileContents(luck, rolls), source: 'corpse', say: SAYS.killed,
      crime: CRIME_MURDER, guards: true, darkBrotherhood: 1, noTalk: true, timeSkip: true,
    });
  }
  if (kind === 'blood') {
    if (r < half(stealth, personality)) {
      return Object.freeze({
        act: 'charmed', pile: pileContents(luck, rolls), source: 'inventory', say: SAYS.charmedBlood,
        crimeGuild: true, tally: Object.freeze([Object.freeze({ skill: SKILL_STEALTH, amount: 1 })]), satiate: 'vampirism', timeSkip: true,
      });
    }
    return Object.freeze({
      act: 'drained', hideFlat: true, pile: pileContents(luck, rolls), source: 'corpse', say: SAYS.bloodLust,
      crime: CRIME_MURDER, guards: true, darkBrotherhood: 1, noTalk: true, satiate: 'vampirism', timeSkip: true,
    });
  }
  const quiet = r < half(agility, stealth);
  return Object.freeze({
    act: quiet ? 'devouredQuietly' : 'devoured', hideFlat: true, pile: pileContents(luck, rolls), source: 'corpse',
    say: quiet ? SAYS.quietKill : SAYS.howls, satiate: 'lycanthropy', timeSkip: true,
    ...(quiet
      ? { tally: Object.freeze([Object.freeze({ skill: SKILL_STEALTH, amount: 1 })]) }
      : { crime: CRIME_MURDER, guards: true, darkBrotherhood: 1, noTalk: true }),
  });
}

/** A grab declined with No offers the con instead; any other button only closes the box. */
export const grabDeclined = (button) => (button === BUTTON_NO ? Object.freeze({ act: 'prompt', kind: 'seduce', ...grabPrompt('seduce') }) : Object.freeze({ act: 'close' }));

/** The con. Personality and Agility carry it; a failure costs the region a point and nothing else. */
export function seduce(stats, rolls) {
  const r = rolls.encounter();
  const { personality = 0, agility = 0, luck = 0 } = stats;
  if (r < half(personality, agility)) {
    return Object.freeze({ act: 'seduced', pile: pileContents(luck, rolls), source: 'inventory', say: SAYS.seduced, crimeGuild: true, timeSkip: true });
  }
  return Object.freeze({ act: 'unimpressed', say: SAYS.unimpressed, legalRep: -1, timeSkip: true });
}
/** Seduce declined: No lets the box close itself, anything else closes it outright. */
export const seduceDeclined = (button) => (button === BUTTON_NO ? Object.freeze({ act: 'none' }) : Object.freeze({ act: 'close' }));

/**
 * The corpse pile's roll decides nothing: both arms of FlatNPCCorpseLoot build the same container (archive 96 record
 * 4, the body sound, dropped to the floor and tracked loose outside), so the roll is pinned as the mod wrote it and
 * the answer is one shape.
 */
export const CORPSE_ARCHIVE = 96;
export const CORPSE_RECORD = 4;
export const CORPSE_SOUND = 15;
/** The container is dropped on whatever lies up to two metres under the flat's feet (the mod raycasts down from +0.2). */
export const CORPSE_DROP_RISE = 0.2;
export const CORPSE_DROP_REACH = 2;
export const corpseLoot = (roll) => Object.freeze({ archive: CORPSE_ARCHIVE, record: CORPSE_RECORD, sound: CORPSE_SOUND, playerOwned: false, rolled: roll });

/** The pickpocketed pile is the player's own: nothing to track, nothing to alarm. */
export const inventoryLoot = () => Object.freeze({ archive: 3, record: 9, playerOwned: true });

/** A pile nobody took anything from is taken away again. */
export const pileLingers = (count) => count > 0;
