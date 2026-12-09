// @ts-check
// MB-L3b: The Penwick Papers' Landmark Journal, off the IL [LandmarkJournalItem, LandmarkJournalPopupWindow,
// LandmarkJournalListPickerWindow, LandmarkLocation, SaveData] - a spot remembered in a town's exterior or a
// dungeon, and the walk back to it: what refuses, what it costs in game time and fatigue, and what the streets or
// the passages do to the traveller on the way. Pure law over plain records; the window, the teleport, the sounds
// and the spawner are the host's. Every roll is handed in (a stream of [0, 1) floats read in the IL's order).
// The mod reckons in float32; this law and its Rust twin reckon in doubles (recorded in the lane report).
import { PENWICK_TUNABLES } from './penwickTunables.js';

const T = PENWICK_TUNABLES;

/** The textdatabase keys the journal shows. */
export const JOURNAL_TEXT = Object.freeze({
  EnemiesNear: 'EnemiesNear', NotWhileSubmerged: 'NotWhileSubmerged', NotGrounded: 'NotGrounded', YouAreEncumbered: 'YouAreEncumbered',
  TooTired: 'TooTired', YouAreParalyzed: 'YouAreParalyzed', TeleportersNearby: 'TeleportersNearby', NotInDungeonOrTown: 'NotInDungeonOrTown',
  InhaledSpores: 'InhaledSpores', Thugs: 'Thugs', AmbushAverted: 'AmbushAverted', EncounteredPlagueVictim: 'EncounteredPlagueVictim',
  PasserbyAvoidsPlagueVictim: 'PasserbyAvoidsPlagueVictim', CutpurseSucceeds: 'CutpurseSucceeds', CutpurseFails: 'CutpurseFails',
  LostGoldButSnatchedItem: 'LostGoldButSnatchedItem', NabbedItem: 'NabbedItem', SimultaneousPickpocket: 'SimultaneousPickpocket',
  LostInCityDay: 'LostInCityDay', LostInCityNight: 'LostInCityNight', LostInSmallTownDay: 'LostInSmallTownDay', LostInSmallTownNight: 'LostInSmallTownNight',
  LostInDark: 'LostInDark', DisturbanceInFabricOfReality: 'DisturbanceInFabricOfReality',
});

/** DFU's Diseases the passages breathe on the traveller [CheckForDungeonIncident: the 12-byte initializer]. */
export const SPORE_DISEASES = Object.freeze([4, 8, 13]);   // Consumption, Cholera, Typhoid Fever
/** The plague itself [CheckForPlague]. */
export const PLAGUE_DISEASE = 1;
/** The two gangs [SpawnThugs: the two 12-byte initializers] - rogues on a Dice100(50), warriors otherwise. */
export const THUG_ROGUES = Object.freeze([136, 138, 135]);     // Rogue, Thief, Burglar
export const THUG_WARRIORS = Object.freeze([141, 143, 144]);   // Archer, Barbarian, Warrior
/** The foe spawner's own words: one foe each, 4..10 units out, a vanilla spawn. */
export const THUG_SPAWN = Object.freeze({ count: 1, minDistance: 4, maxDistance: 10 });
/** What a cutpurse leaves behind [SnatchItem]: Random.Range(0, 7), 0 = pocket lint (nothing). */
export const SNATCHED = Object.freeze(['ItemPocketLint', 'ItemGem', 'ItemJewellery', 'ItemDrug', 'ItemPotion', 'ItemGold', 'ItemBook']);
/** DFU skill indexes the journal reads. */
export const SKILL_STREETWISE = 2;
export const SKILL_PICKPOCKET = 15;
/** The host's sounds (DFU SoundClips): the window's clicks, the ride, the four footfalls [GetFootstepSound]. */
export const JOURNAL_SOUNDS = Object.freeze({ open: 362, click: 360, remember: 363, forget: 363, horse: 97, cart: 104, stone: 309, outside: 310, snow: 311, path: 330 });
export const FOOTSTEPS_PLAYED = 4;
export const RIDE_PLAY_MS = 1400;
export const FOOTSTEP_FIRST_MS = 200;
export const FOOTSTEP_GAP_MS = 400;
/** DFLocation types the streets lose a traveller in: cities, or the smaller towns [CheckForTownIncident's switch]. */
export const CITY_TYPES = Object.freeze([0, 1]);
export const SMALL_TOWN_TYPES = Object.freeze([2, 3, 5, 6, 8]);

/** A seeded stream read the IL's way: Random.Range(0f, 100f), Dice100.SuccessRoll, Random.Range(int, int). */
export function rollsOf(rolls) {
  let at = 0;
  const next = () => {
    if (at >= rolls.length) throw new Error('landmark journal: the rolls ran out');
    return rolls[at++];
  };
  return {
    range100: () => next() * 100,
    dice100: (chance) => Math.trunc(next() * 100) < chance,
    rangeInt: (min, max) => min + Math.trunc(next() * (max - min)),
    used: () => at,
  };
}

export const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** The save's key for a town's list: "{RegionName}/{Name}" [GetLocationIdentifier]. */
export const locationKey = (regionName, locationName) => `${regionName}/${locationName}`;

/** A teleporter exit of this dungeon within reach of the feet [AreTeleportersNearby]. */
export const teleportersNearby = (exits, playerPos) => exits.some((p) => distance(p, playerPos) < T['penwick.landmark.teleporterReach']);

/**
 * Whether the journal opens, and on which book [UseItem]: a refusal key, or the book ('dungeon' | 'town').
 * `fatigue` is DFU's raw CurrentFatigue (64 a point, integer division as the IL does it).
 */
export function useRefusal(p) {
  if (p.enemiesNear) return { refusal: JOURNAL_TEXT.EnemiesNear, book: null };
  if (p.submerged) return { refusal: JOURNAL_TEXT.NotWhileSubmerged, book: null };
  if (!p.grounded) return { refusal: JOURNAL_TEXT.NotGrounded, book: null };
  if (p.carriedWeight > p.maxEncumbrance) return { refusal: JOURNAL_TEXT.YouAreEncumbered, book: null };
  if (Math.trunc(p.fatigue / T['penwick.landmark.fatigueUnit']) < T['penwick.landmark.tiredFloor']) return { refusal: JOURNAL_TEXT.TooTired, book: null };
  if (p.paralyzed) return { refusal: JOURNAL_TEXT.YouAreParalyzed, book: null };
  if (p.insideDungeon) {
    if (teleportersNearby(p.teleporterExits ?? [], p.playerPos)) return { refusal: JOURNAL_TEXT.TeleportersNearby, book: null };
    return { refusal: null, book: 'dungeon' };
  }
  if (p.inTown) return { refusal: null, book: 'town' };
  return { refusal: JOURNAL_TEXT.NotInDungeonOrTown, book: null };
}

/** A remembered spot within reach of the feet [IsRememberedLocationNearby]: Forget lights up, Travel does not. */
export const rememberedNearby = (locations, playerPos) => locations.some((l) => distance(l.position, playerPos) < T['penwick.landmark.nearSpot']);

/** The popup's three buttons as they light [PopupWindow::Setup]: Travel with a spot to go to, Remember away from one, Forget beside one. */
export function popupButtons(locations, playerPos) {
  const near = rememberedNearby(locations, playerPos);
  return { travel: locations.length > 0, remember: !near, forget: near };
}

/** The town's list sorted as the mod sorts it [List.Sort over LandmarkLocation.CompareTo: ordinal here]. */
export const sortedByName = (locations) => [...locations].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

/** Remember this spot [InputMessageBox_OnGotUserInput]: the trimmed name, nothing for an empty one. */
export function rememberSpot(locations, name, playerPos) {
  const trimmed = String(name ?? '').trim();
  if (trimmed.length === 0) return { locations, remembered: false };
  return { locations: [...locations, { name: trimmed, position: [...playerPos] }], remembered: true };
}

/** Forget this spot [ForgetButton_OnMouseClick]: every spot within reach of the feet goes. */
export const forgetSpots = (locations, playerPos) => locations.filter((l) => !(distance(l.position, playerPos) < T['penwick.landmark.nearSpot']));

/**
 * The journey to a picked spot [LocationPicker_OnItemPicked]: outside the target takes the feet's height before the
 * distance is read; a spot within reach is no journey at all (no fade, no cost, no incident); beyond rideDistance
 * outside, a horse or a cart carries you (its sound, no walking fatigue), else four footfalls.
 */
export function travelPlan(p) {
  const target = p.insidePlace ? [...p.target] : [p.target[0], p.playerPos[1], p.target[2]];
  const d = distance(target, p.playerPos);
  if (!(d > T['penwick.landmark.nearSpot'])) return { moved: false, target, distance: d, ride: null, sound: null };
  const far = d > T['penwick.landmark.rideDistance'] && !p.insidePlace;
  const ride = far && p.hasHorse ? 'horse' : far && p.hasCart ? 'cart' : null;
  return { moved: true, target, distance: d, ride, sound: ride === 'horse' ? JOURNAL_SOUNDS.horse : ride === 'cart' ? JOURNAL_SOUNDS.cart : footstepSound(p) };
}

/** The footfall the streets or the passages answer with [GetFootstepSound]. */
export function footstepSound(p) {
  if (p.insideDungeon) return JOURNAL_SOUNDS.stone;
  if (p.onExteriorPath) return JOURNAL_SOUNDS.path;
  if (p.winter && !p.snowFreeClimate) return JOURNAL_SOUNDS.snow;
  return JOURNAL_SOUNDS.outside;
}

/**
 * What the journey costs [HandleTravelCost]: the distance reckoned (x4 in a dungeon; in town shaved by Streetwise and
 * stretched by night), the game seconds raised, the raw fatigue taken (truncated), and the distance the incidents read.
 */
export function travelCost(p) {
  let d = p.distance;
  if (p.insidePlace) {
    d *= T['penwick.landmark.dungeonDistanceScale'];
  } else {
    const shave = 1 - 1 / Math.sqrt(p.streetwise / T['penwick.landmark.streetwiseDivisor']);
    d -= d * shave;
    d *= p.night ? T['penwick.landmark.nightScale'] : 1;
  }
  const load = 1 + (p.mounted ? 0 : p.carriedWeight / p.maxEncumbrance);
  const pace = p.mounted ? 1 : T['penwick.landmark.walkSpeedBase'] + T['penwick.landmark.walkSpeedNumerator'] / p.speed;
  const seconds = d * pace * load;
  let fatigue = seconds / T['penwick.landmark.secondsPerFatigue'];
  if (!p.mounted) {
    fatigue *= load * T['penwick.landmark.walkFatigueScale'];
    if (p.athleticism) fatigue *= p.improvedAthleticism ? T['penwick.landmark.improvedAthleticismScale'] : T['penwick.landmark.athleticismScale'];
  }
  return { distance: d, seconds, fatigue: Math.trunc(fatigue) };
}

/** The passages' spores [CheckForDungeonIncident]: one float roll; a disease the host picks from SPORE_DISEASES. */
export function dungeonIncident(p, rolls) {
  const luck = Math.min(100, Math.max(0, p.luck));
  let chance = Math.trunc((T['penwick.landmark.sporesLuckBase'] - luck) / T['penwick.landmark.sporesLuckDivisor']);
  chance *= p.distance / 100;
  chance = Math.min(T['penwick.landmark.sporesMax'], Math.max(T['penwick.landmark.sporesMin'], chance));
  if (p.level >= T['penwick.landmark.sporesLevel'] && rolls.range100() < chance) {
    return { chance, incident: true, diseases: SPORE_DISEASES, messages: [JOURNAL_TEXT.InhaledSpores] };
  }
  return { chance, incident: false, diseases: null, messages: [] };
}

/** The night's thugs [CheckForThugs + SpawnThugs]. */
export function thugs(p, rolls) {
  let chance = (p.distance / 100) * (p.crimeWave ? T['penwick.landmark.thugsCrimeWave'] : T['penwick.landmark.thugsBase']);
  chance = Math.min(T['penwick.landmark.thugsMax'], Math.max(T['penwick.landmark.thugsMin'], chance));
  if (!(rolls.range100() < chance)) return { chance, incident: false, averted: false, spawn: [], messages: [] };
  if (p.acuteHearing && rolls.dice100(p.improvedAcuteHearing ? T['penwick.landmark.improvedHearingAvert'] : T['penwick.landmark.hearingAvert'])) {
    return { chance, incident: true, averted: true, spawn: [], messages: [JOURNAL_TEXT.AmbushAverted] };
  }
  let count = Math.trunc(p.level / T['penwick.landmark.thugsPerLevels']) + 1;
  const gang = rolls.dice100(T['penwick.landmark.thugsGangCoin']) ? THUG_ROGUES : THUG_WARRIORS;
  const spawn = [];
  do { spawn.push(gang[rolls.rangeInt(0, gang.length)]); } while (--count > 0);
  return { chance, incident: true, averted: false, spawn, messages: [JOURNAL_TEXT.Thugs] };
}

/** The day's plague [CheckForPlague]: only under a regional plague. */
export function plague(p, rolls) {
  if (!p.plagueOngoing) return { chance: 0, incident: false, disease: null, messages: [] };
  const luck = Math.min(100, Math.max(0, p.luck));
  let chance = (T['penwick.landmark.plagueLuckBase'] - luck) / T['penwick.landmark.plagueLuckDivisor'];
  chance *= p.distance / 100;
  chance = Math.min(T['penwick.landmark.plagueMax'], Math.max(T['penwick.landmark.plagueMin'], chance));
  if (rolls.range100() < chance) return { chance, incident: true, disease: PLAGUE_DISEASE, messages: [JOURNAL_TEXT.EncounteredPlagueVictim, JOURNAL_TEXT.PasserbyAvoidsPlagueVictim] };
  return { chance, incident: false, disease: null, messages: [] };
}

/** The purse lightened [HandleLostGold]: Random.Range(60, 150), never more than is carried. */
export function lostGold(gold, rolls) {
  let amount = rolls.rangeInt(T['penwick.landmark.lostGoldMin'], T['penwick.landmark.lostGoldMax']);
  if (amount > gold) amount = gold;
  return amount;
}

/** What your own fingers find [SnatchItem]: the kind, and the gold's amount when it is gold. */
export function snatchItem(rolls) {
  const pick = rolls.rangeInt(0, SNATCHED.length);
  const kind = SNATCHED[pick];
  const gold = kind === 'ItemGold' ? rolls.rangeInt(T['penwick.landmark.snatchedGoldMin'], T['penwick.landmark.snatchedGoldMax']) : 0;
  return { kind, item: pick === 0 ? null : kind, gold };
}

/**
 * The day's cutpurse [CheckForCutpurse]: the Streetwise tally always; Streetwise then Pickpocket Dice100s decide whether
 * you noticed, and whether you picked back (a Pickpocket tally of 2, an item of your own, the gold still lost).
 */
export function cutpurse(p, rolls) {
  let chance = (p.distance / 100) * (p.crimeWave ? T['penwick.landmark.cutpurseCrimeWave'] : T['penwick.landmark.cutpurseBase']);
  chance = Math.min(T['penwick.landmark.cutpurseMax'], Math.max(T['penwick.landmark.cutpurseMin'], chance));
  const none = { chance, incident: false, tallies: [], goldLost: 0, snatched: null, messages: [] };
  if (!(rolls.range100() < chance)) return none;
  const tallies = [[SKILL_STREETWISE, 1]];
  if (!rolls.dice100(p.streetwise)) {
    const goldLost = lostGold(p.gold, rolls);
    return { chance, incident: true, tallies, goldLost, snatched: null, messages: [goldLost > 0 ? JOURNAL_TEXT.CutpurseSucceeds : JOURNAL_TEXT.CutpurseFails] };
  }
  if (!rolls.dice100(p.pickpocket)) return { chance, incident: true, tallies, goldLost: 0, snatched: null, messages: [JOURNAL_TEXT.CutpurseFails] };
  tallies.push([SKILL_PICKPOCKET, 2]);
  const snatched = snatchItem(rolls);
  const goldLost = lostGold(p.gold, rolls);
  const word = goldLost > 0 ? JOURNAL_TEXT.LostGoldButSnatchedItem : JOURNAL_TEXT.NabbedItem;
  return { chance, incident: true, tallies, goldLost, snatched, messages: [JOURNAL_TEXT.SimultaneousPickpocket, { key: word, arg: snatched.kind }] };
}

/** Lost in the streets [CheckForTownIncident's tail]: only when nothing else happened, by the town's size, then the dark. */
export function lostInTown(p, incident, rolls) {
  let found = incident;
  const messages = [];
  if (!found && rolls.dice100(T['penwick.landmark.lostBase'] - p.streetwise * T['penwick.landmark.lostStreetwiseScale'])) {
    if (CITY_TYPES.includes(p.locationType)) { messages.push(p.night ? JOURNAL_TEXT.LostInCityNight : JOURNAL_TEXT.LostInCityDay); found = true; }
    else if (SMALL_TOWN_TYPES.includes(p.locationType)) { messages.push(p.night ? JOURNAL_TEXT.LostInSmallTownNight : JOURNAL_TEXT.LostInSmallTownDay); found = true; }
  }
  if (!found && p.night && rolls.dice100(T['penwick.landmark.lostInDarkBase'] - p.streetwise)) { messages.push(JOURNAL_TEXT.LostInDark); found = true; }
  return { incident: found, messages };
}

/** The streets on the way [CheckForTownIncident]: thugs by night; plague, else a cutpurse, by day; then the lost. */
export function townIncident(p, rolls) {
  const night = p.night;
  let first;
  if (night) first = { kind: 'thugs', ...thugs(p, rolls) };
  else {
    const pl = plague(p, rolls);
    first = pl.incident ? { kind: 'plague', ...pl } : { kind: 'cutpurse', ...cutpurse(p, rolls) };
  }
  const lost = lostInTown(p, first.incident, rolls);
  return { incident: lost.incident, first, lost, messages: [...first.messages, ...lost.messages] };
}

/** A whole journey after the pick: the cost, then the dungeon's or the town's incident. */
export function journey(p, rolls) {
  const plan = travelPlan(p);
  if (!plan.moved) return { plan, cost: null, incident: null, rollsUsed: rolls.used() };
  const cost = travelCost({ ...p, distance: plan.distance, mounted: plan.ride !== null });
  const incident = p.insidePlace
    ? { kind: 'dungeon', ...dungeonIncident({ ...p, distance: cost.distance }, rolls) }
    : { kind: 'town', ...townIncident({ ...p, distance: cost.distance }, rolls) };
  return { plan, cost, incident, rollsUsed: rolls.used() };
}
