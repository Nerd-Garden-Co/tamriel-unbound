// @ts-check
// M2-6: Update [IL_0f94] as a pure step a frame over the rod's state - the hotkey that takes the rod out or draws the
// line in, the hand test [IL_08cc FetchHandState], the bait key, the throw's start, the walk-away and the lost-rod
// resets - and the two resets a save load [IL_0974] and a fast travel [IL_0f24] run. The motor (fishingMotor.js) runs
// after it each frame, as a coroutine runs after Update; the host plays the cast's schedule (fishingCast.js) between
// the button's press and the throw.
import { tune } from './fishingTunables.js';
import { FISHING_TEXT as T } from './fishingText.js';
import { rodPicture, castDistance, castPoint, castRefusal } from './fishingCast.js';
import { newLure } from './fishingMotor.js';

/** The rod fresh: no rod shown, nothing cast, the idle pictures. */
export function newFishingState() {
  return { showRod: false, rodCasted: false, usingPremium: false, usingBait: false, handsFree: false, hasNibble: false, fishHooked: false, lure: null, casting: false, pictures: { rod: 'hookRodTexture', premium: 'hookPremiumTexture' } };
}

/** FetchHandState: a sheathed weapon, no spell readied or casting, no climb, no swim, no beast. */
export function handsFree({ weaponOut = false, spellBusy = false, climbing = false, swimming = false, lycanthrope = false } = {}) {
  return !weaponOut && !spellBusy && !climbing && !swimming && !lycanthrope;
}

const idlePictures = (s) => { s.pictures.rod = rodPicture(false, 'hook'); s.pictures.premium = rodPicture(true, 'hook'); };
/** The picture OnGUI draws: the premium one when the Good Rod is in hand, nothing while the rod is away. */
export const drawnPicture = (s) => (s.showRod ? (s.usingPremium ? s.pictures.premium : s.pictures.rod) : null);

/** The lure withdrawn and the hook-side flags cleared - the mod's full reset (a save loaded, a fast travel, the rod lost). */
function reset(s, { rodDown = true } = {}) {
  s.lure = null; s.rodCasted = false; s.hasNibble = false; s.fishHooked = false; s.usingBait = false;
  if (rodDown) s.showRod = false;
  idlePictures(s);
}

/** OnSaveLoaded / OnPreFastTravel: a rod out with its line cast is put away. */
export function fishingSceneReset(s) {
  if (!(s.showRod && s.rodCasted)) return false;
  s.lure = null; s.showRod = false; s.rodCasted = false; s.usingBait = false; s.hasNibble = false; s.fishHooked = false;
  idlePictures(s);
  return true;
}

/**
 * One Update.
 * @param {ReturnType<typeof newFishingState>} s
 * @param {{hudOnTop: boolean, activationDown: boolean, baitDown: boolean, mouse0Down: boolean, mouse1Held: boolean,
 *   swimming: boolean, nearWater: boolean, hands: Parameters<typeof handsFree>[0], kit: {oldRod: boolean, premiumRod: boolean, baitCount: number}}} input
 */
export function fishingUpdate(s, input) {
  const ev = { messages: [], removeBait: 0, beginCast: false, stopReel: false, returned: null };
  const { kit } = input;
  if (input.activationDown) {
    if (!input.hudOnTop) { ev.returned = 'window'; return ev; }
    s.usingPremium = !!kit.premiumRod;
    if (!kit.oldRod && !kit.premiumRod) ev.messages.push(T.noRod);
    else if (s.showRod && s.rodCasted) {
      s.lure = null;
      if (s.fishHooked) { s.fishHooked = false; ev.messages.push(T.fishGotAway); }
      s.hasNibble = false; s.usingBait = false; s.rodCasted = false; s.showRod = false;
      idlePictures(s);
      ev.messages.push(T.withdrawRod);
    } else if (!s.handsFree) ev.messages.push(T.handsFull);
    else {
      if (s.usingBait) s.usingBait = false;
      s.showRod = !s.showRod;
    }
  }
  s.handsFree = handsFree(input.hands);
  if (s.showRod && !input.mouse1Held) ev.stopReel = true;
  if (s.showRod && s.rodCasted && !s.handsFree) {
    s.lure = null; s.showRod = false; s.rodCasted = false;
    idlePictures(s);
    ev.messages.push(T.withdrawRod);
  }
  if (s.showRod && input.mouse0Down) {
    if (!input.hudOnTop) { ev.returned = 'window'; return ev; }
    if (input.swimming) ev.messages.push(T.noSwim);
    else if (!s.rodCasted) { ev.beginCast = true; s.casting = true; }
    else if (s.hasNibble || s.fishHooked) { ev.returned = 'bite'; return ev; }
    else { s.lure = null; s.rodCasted = false; idlePictures(s); ev.messages.push(T.withdrawRod); }
  }
  if (s.showRod && input.baitDown) {
    if (!input.hudOnTop) { ev.returned = 'window'; return ev; }
    if (s.rodCasted) { ev.messages.push(T.cantBaitCast); ev.returned = 'bait'; return ev; }
    if (s.usingBait) { ev.messages.push(T.alreadyBait); ev.returned = 'bait'; return ev; }
    if (kit.baitCount <= 0) { ev.messages.push(T.noBait); ev.returned = 'bait'; return ev; }
    ev.removeBait = 1; s.usingBait = true; ev.messages.push(T.useBait);
  }
  if (s.rodCasted && (!input.nearWater || input.swimming)) {
    s.lure = null; s.rodCasted = false; idlePictures(s);
    ev.messages.push(T.walkAway);
    s.hasNibble = false; s.fishHooked = false; s.usingBait = false;
  }
  if (s.rodCasted && !kit.oldRod && !kit.premiumRod) reset(s);
  return ev;
}

/**
 * The release of the held button [IL_2447 / IL_21d2 -> CastRod]: the throw, its refusals, the lure set. The hold's seconds
 * are the host's clock; the premium rod is re-read from the kit as CastRod does.
 * @param {ReturnType<typeof newFishingState>} s
 * @param {{holdSeconds: number, kit: {premiumRod: boolean}, indoors: boolean, nearWater: boolean, pos: number[], forward: number[],
 *   strength: number, terrains: readonly import('./fishingWater.js').Terrain[], surfaceY?: ((p: number[]) => number) | null}} env
 */
export function releaseCast(s, env) {
  const ev = { messages: [], sounds: [], refused: null, lure: null };
  s.casting = false;
  s.usingPremium = !!env.kit.premiumRod;
  const refusal = castRefusal({ indoors: env.indoors, nearWater: env.nearWater });
  if (refusal) { ev.refused = refusal; ev.messages.push(T[refusal]); idlePictures(s); return ev; }
  const point = castPoint(env.pos, env.forward, castDistance(env.holdSeconds, s.usingPremium), env.terrains);
  if (!point) { ev.refused = 'wrongWay'; ev.messages.push(T.wrongWay); return ev; }
  ev.messages.push(T.castingRod);
  // SetLure: the hook sits on the ground's height at its point (GetSurfaceY) - the host's terrain answers it
  const y = typeof env.surfaceY === 'function' ? env.surfaceY(point) : point[1];
  const at = [point[0], y, point[2]];
  ev.sounds.push({ clip: 'RodCast', volume: tune('fishing.sound.cast') });
  s.lure = newLure(at, env.strength);
  s.rodCasted = true;
  ev.lure = at;
  return ev;
}

/** The motor's hook-side flags mirrored onto the rod's state after each motor frame (the mod keeps them on the one object). */
export function syncFromLure(s) {
  if (!s.lure) return;
  s.hasNibble = s.lure.hasNibble;
  s.fishHooked = s.lure.fishHooked;
  if (s.lure.ended) {
    const end = s.lure.ended;
    s.lure = null;
    if (end !== 'window' && end !== 'lureGone') { s.rodCasted = false; idlePictures(s); }
    if (end === 'tooTired' || end === 'gotAway' || end === 'caught') s.usingBait = false;
  }
}
