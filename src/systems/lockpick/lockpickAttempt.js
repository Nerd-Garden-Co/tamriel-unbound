// @ts-check
// LOCKPICK (held: thieving-lockpick): THE PICK'S ATTEMPT, one home for the three doors that pick - a building's front
// door (scenes/worldModes.js activateStaticDoor), a dungeon's action door (world/actionSystem.js onLockpickAttempt,
// scenes/dungeonContext.js) and a locked searchable (dungeonContext.js's chest). The lock's window is not in this
// tree, so the attempt is the Auto one (lockpickAct.js auto: DFU's own roll at each site): a pick in the pack or the
// lock says so and nothing is rolled, tallied or spent; a snap spends one. Held, every door's own DFU roll stands.
import { isFeatureHeld } from '../heldFeatures.js';
import { createLockpickAct } from './lockpickAct.js';
import { lockSeed, lockBand } from './lockpickLaw.js';
import { lockpickCount, spendLockpick } from './lockpickItem.js';
import { skillValue, SKILLS } from '../skills.js';
import { liveStat } from '../statMods.js';
import { t } from '../textManager.js';

export const LOCKPICK_FEATURE = 'thieving-lockpick';
/** Whether the pick is in the game. */
let _heldForTests = /** @type {boolean | null} */ (null);
/** A test's own seam: held or lifted whatever HELD_FEATURES says; null reads the list again. */
export function _setLockpickHeldForTests(held) { _heldForTests = held; }
export const lockpickOn = () => !(_heldForTests ?? isFeatureHeld(LOCKPICK_FEATURE));
/** The lock's words outside a window. */
export const LOCKPICK_WORDS = Object.freeze({
  need: () => t('lockpick.need', 'You need a lockpick to pick this lock.'),
});

/**
 * A lock met in Steal mode. `lock` its value; `chance` DFU's for it here; `key` the lock's name, the same every visit;
 * `exterior` a building's front door (the Auto attempt's roll is its own). Answers `{ ok: false, error: 'withheld' }`
 * held (the door's roll stands), `{ ok: false, error: 'need' }` with no pick (said), else `{ ok, opened, snapped }`.
 * @param {{ player: any, lock: number, chance: number, key: string, exterior?: boolean, rolls?: () => number,
 *   say?: (line: string) => void }} o
 */
export function lockpickAttempt({ player, lock, chance, key, exterior = false, rolls = Math.random, say = () => {} }) {
  if (!lockpickOn()) return { ok: false, error: 'withheld' };
  if (lockpickCount(player?.items) < 1) { say(LOCKPICK_WORDS.need()); return { ok: false, error: 'need' }; }
  const act = createLockpickAct({
    lock, chance, seed: lockSeed(key), band: lockBand(liveStat(player, 'agility')),
    skill: skillValue(player, SKILLS.Lockpicking), exterior, rng: rolls,
  });
  const answer = act.auto();
  if (answer === 'break') spendLockpick(player);
  return { ok: true, opened: answer === 'open', snapped: answer === 'break' };
}
