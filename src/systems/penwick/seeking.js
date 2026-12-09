// MB-L3b: The Penwick Papers' Potion of Seeking, the law off the IL [Seeking::Start, ::Resume, ::MagicRound,
// ::AddState, ::ShowDirections, ::EvaluateQuestTargetResource, ::PlayBreath]: the rounds, the round's gate, the
// directions. The quest machine's sites and resources are the host's.
import { PENWICK_TUNABLES } from './penwickTunables.js';

const T = PENWICK_TUNABLES;
const f = Math.fround;

export const SEEKING_KEY = 'Seeking';
export const SEEKING_ICON = Object.freeze([24, 187]);
export const RECIPE_TEXTURE = 43;
export const INTELLIGENCE_STAT = 1;
export const DIRECTIONS = Object.freeze(['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest']);
export const BREATH_ASSET = Object.freeze({ male: 19, female: 20 });
export const SEEKING_TEXT = Object.freeze({ AlreadyHaveItem: 'AlreadyHaveItem', ItemInWagon: 'ItemInWagon', AlreadyDealtWithFoe: 'AlreadyDealtWithFoe', Nothing: 'Nothing', thisPlace: 'thisPlace' });

/** The rounds [::Start, ::AddState]: live Intelligence / 2; only the player keeps it. */
export const seekingRounds = (intelligence) => Math.trunc(intelligence / T['penwick.seeking.roundsDivisor']);
export const seekingStart = (isPlayer, intelligence) => (isPlayer ? { keep: true, icon: SEEKING_ICON, rounds: seekingRounds(intelligence) } : { keep: false, icon: null, rounds: 0 });
export const seekingStack = (incomingRounds, intelligence) => incomingRounds + seekingRounds(intelligence);

/** The round's gate [::MagicRound]: Dice100 of Intelligence / 2 less 50 under threat, then 6.5 seconds, then not resting. */
export function seekingRound({ intelligence, threatened, roll, time, last, resting, loitering }) {
  let chance = seekingRounds(intelligence);
  if (threatened) chance -= T['penwick.seeking.threatPenalty'];
  if (1 + Math.trunc(roll * 100) > chance) return { seek: false, why: 'roll', chance, stamp: false, breath: false };
  if (time < f(last + T['penwick.seeking.cooldown'])) return { seek: false, why: 'cooldown', chance, stamp: false, breath: false };
  if (resting || loitering) return { seek: false, why: 'resting', chance, stamp: true, breath: true };
  return { seek: true, why: null, chance, stamp: true, breath: true };
}

export const breathAsset = (gender) => (gender === 0 ? BREATH_ASSET.male : BREATH_ASSET.female);

/** What a quest item's whereabouts say [::EvaluateQuestTargetResource]: in the bag, in the wagon, nowhere, or the directions. */
export function questItemWords({ name, inInventory, inWagon, anyResourceInScene }) {
  if (inInventory) return { message: { key: SEEKING_TEXT.AlreadyHaveItem, arg: name }, directions: false };
  if (inWagon) return { message: { key: SEEKING_TEXT.ItemInWagon, arg: name }, directions: false };
  if (!anyResourceInScene) return { message: SEEKING_TEXT.Nothing, directions: false };
  return { message: null, directions: true };
}

const toDeg = 180 / Math.PI;

/**
 * The directions [::ShowDirections] from the player to a target: within 3 this place (and the effect ends); else the
 * compass sector of the flat bearing and the paces (units / 5, at most 20), then higher/lower by the same paces.
 * Returns {here, text, ends}; the text as the mod joins it (word, '.', paces).
 */
export function directions(player, target) {
  const dx = target[0] - player[0], dy = target[1] - player[1], dz = target[2] - player[2];
  if (Math.sqrt(dx * dx + dy * dy + dz * dz) < T['penwick.seeking.here']) return { here: true, text: SEEKING_TEXT.thisPlace, ends: true };
  // SignedAngle(forward, flat, up): forward is +z; positive turning toward +x (Unity's left-handed up).
  let angle = Math.atan2(dx, dz) * toDeg;
  if (angle < 0) angle = f(360 + angle);
  let sector = Math.trunc(f(f(angle + T['penwick.seeking.halfSector']) / T['penwick.seeking.sector']));
  if (sector > 7) sector = 0;
  const flat = Math.sqrt(dx * dx + dz * dz);
  let text = '';
  let paces = Math.trunc(f(flat / T['penwick.seeking.pace']));
  if (paces > 0) text += `${DIRECTIONS[sector]}.${Math.min(paces, T['penwick.seeking.paces'])}`;
  paces = Math.trunc(f(Math.abs(dy) / T['penwick.seeking.pace']));
  if (paces > 0) text += `${dy > 0 ? 'higher' : 'lower'}.${Math.min(paces, T['penwick.seeking.paces'])}`;
  if (text.length === 0) return { here: false, text: SEEKING_TEXT.thisPlace, ends: false };
  return { here: false, text, ends: false };
}
