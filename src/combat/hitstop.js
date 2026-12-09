// @ts-check
// THE PLAYER'S ONE STOP AND ITS HIT CONFIRMATION: a landed blow of the player's holds the picture -
// the weapon in the hand, the struck sprite's frames, the camera's springs and the shake - for its class's stop, and
// nods the view with the blade's travel. Every presentation layer asks `hitstopShown` for the share of its frame to
// step; the machine, the net and the sound never ask. Real seconds, so a host's frame order does not matter.
import { createHitstop, hitClass, stopMs, kickSide, kickStrength, strikeLeanOf } from '../player/feelMelee.js';
import { motionGate } from '../systems/motionPrefs.js';
import { cameraKick, setTechniqueFxPresent, kickFx, viewKick } from './technique/techniqueFx.js';
import { phased } from '../characters/weaponStates.js';

const clock = () => (globalThis.performance?.now?.() ?? Date.now()) / 1000;

export const playerHitstop = createHitstop();
/** @param {number} ms @param {number} [now] */
export function startHitstop(ms, now = clock()) { playerHitstop.start(ms, now); }
/** The share of a frame `dt` long, ending now, that the picture steps. @param {number} dt @param {number} [now] */
export const hitstopShown = (dt, now = clock()) => playerHitstop.shown(dt, now);
/** @param {number} [now] */
export const hitstopActive = (now = clock()) => playerHitstop.active(now);
// the camera's springs hold through the stop (every host's view folds them)
setTechniqueFxPresent((dt) => hitstopShown(dt));

/**
 * The player's blow `damage` landed on `foe` (a pool's record: its `entity`, its `mobile`): the stop by the weapon's
 * class (`weaponType`, `twoHanded`) and whether it killed, the struck sprite's clock held as long, and the camera's
 * kick by the strike `state` - a heavy one or a kill also shakes through the host's one shaker (`shake`). A miss or a
 * parry (no damage) confirms nothing. Answers what it did, or null.
 * @param {{ foe?: any, damage: number, weaponType: number, twoHanded?: boolean, state: string, shake?: ((k: number) => void)|null,
 *   gate?: { hitstopScale: number }, now?: number, kick?: typeof cameraKick }} o
 */
export function confirmPlayerHit({ foe = null, damage, weaponType, twoHanded = false, state, shake = null, gate = motionGate(), now = clock(), kick = cameraKick }) {
  if (!(damage > 0)) return null;
  const cls = hitClass(weaponType, twoHanded);
  const health = Number(foe?.entity?.health);
  const kill = Number.isFinite(health) && damage >= health;
  const ms = stopMs(cls, kill, gate.hitstopScale);
  startHitstop(ms, now);
  foe?.mobile?.hitstop?.(ms / 1000);
  const side = kickSide(state), strength = kickStrength(cls, kill);
  kick(side, strength, shake ? { shake } : null);
  return { cls, kill, ms, side, strength };
}

/** a phased melee strike begun (`m` its machine, `state` its strike) leans the view against the blade's
 *  travel on the camera's springs, at View/Kick and the motion gate - none under reduced motion, none for a bow or a
 *  flurry. Answers whether the view moved. */
export function strikeLean(state, m, { kick = kickFx, gate = motionGate(), view = viewKick() } = {}) {
  if (!m || !phased(m)) return false;
  const k = view * gate.kick;
  if (!(k > 0)) return false;
  kick(strikeLeanOf(state), null, k);
  return true;
}
