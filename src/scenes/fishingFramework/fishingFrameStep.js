// @ts-check
// one frame of the Fishing Framework host as a pure step over the law (systems/fishing/*), in the mod's
// order - Update [IL_0f94], the hold-and-release coroutine, LureMotor - with everything the frame owes the world
// (lines, clips, fatigue, the bait spent, the rod worn, the catch, the lure's place, the rod's picture) answered as
// one record for the host to apply and the pins to compare.
import { fishingOn, fishingKit } from '../../systems/fishing/fishingRows.js';
import { newFishingState, fishingUpdate, releaseCast, syncFromLure, drawnPicture, fishingSceneReset } from '../../systems/fishing/fishingUpdate.js';
import { lureFrame } from '../../systems/fishing/fishingMotor.js';
import { nearWater } from '../../systems/fishing/fishingWater.js';
import { newCastPlayer, beginCast, castActive, castPlayerFrame } from './fishingCastPlayer.js';

export function newFishingHost() {
  return { state: newFishingState(), cast: newCastPlayer(), reelOn: false };
}

/** The mod's one `isReelingSoundPlaying`: Update clears it while the right button is up, the motor sets it as it plays. */
function stopReel(h, out) {
  if (h.reelOn) out.reel = { on: false, volume: 0 };
  h.reelOn = false;
  if (h.state.lure) h.state.lure.reelSound = false;
}

/** OnSaveLoaded / OnPreFastTravel, and the mod switched off: the rod away, the line in, the cast's frames dropped. */
export function fishingHostReset(h) {
  const out = { reset: fishingSceneReset(h.state), reel: /** @type {{on: boolean, volume: number}|null} */ (null) };
  stopReel(h, out);
  h.cast = newCastPlayer();
  return out;
}

/**
 * @typedef {object} FrameInput
 * @property {number} dt
 * @property {boolean} hudOnTop
 * @property {boolean} activationDown   the rod key's press
 * @property {boolean} baitDown         the bait key's press
 * @property {boolean} mouse0Down       the left button's press this frame
 * @property {boolean} mouse0Held
 * @property {boolean} mouse1Held       the right button
 * @property {boolean} swimming
 * @property {boolean} indoors
 * @property {Parameters<typeof import('../../systems/fishing/fishingUpdate.js').handsFree>[0]} hands
 * @property {any[]} items              the pack, as Update reads the kit off it every frame
 * @property {number[]} pos             the feet
 * @property {number[]} forward         the body's forward (yaw alone, as PlayerObject.transform.forward)
 * @property {number} luck
 * @property {number} strength
 * @property {number} fatigue
 * @property {readonly {premium: boolean, condition: number}[]} rods
 * @property {readonly import('../../systems/fishing/fishingWater.js').Terrain[]} terrains
 * @property {((p: number[]) => number) | null} [surfaceY]
 * @property {{ puddleOn: boolean, climateIndex: number, depthFraction: number }} catchCtx
 */

/**
 * One frame.
 * @param {ReturnType<typeof newFishingHost>} h
 * @param {FrameInput} input
 * @param {() => number} rolls
 */
export function fishingFrameStep(h, input, rolls) {
  const out = {
    messages: /** @type {string[]} */ ([]), sounds: /** @type {{clip: string, volume: number}[]} */ ([]),
    reel: /** @type {{on: boolean, volume: number}|null} */ (null), fatigue: 0, catchItems: /** @type {number[]} */ ([]),
    pearl: false, removeBait: 0, wear: /** @type {any} */ (null), throwRefused: /** @type {string|null} */ (null),
    lure: /** @type {number[]|null} */ (null), picture: /** @type {string|null} */ (null), end: /** @type {string|null} */ (null),
  };
  const s = h.state;
  if (!fishingOn()) {
    if (s.showRod || s.lure || castActive(h.cast)) { fishingHostReset(h); s.showRod = false; }
    return out;
  }
  const kit = fishingKit(input.items);
  // IsPlayerNearWater walks every tile of nine terrains: asked only where Update reads it (a cast line) and at the throw
  const near = () => nearWater(input.pos, input.terrains).near;
  const ev = fishingUpdate(s, {
    hudOnTop: input.hudOnTop, activationDown: input.activationDown, baitDown: input.baitDown,
    // a second press while the coroutine plays would start a second coroutine in the mod; the host keeps one
    mouse0Down: input.mouse0Down && !castActive(h.cast), mouse1Held: input.mouse1Held,
    swimming: input.swimming, nearWater: s.rodCasted ? near() : true, hands: input.hands, kit,
  });
  out.messages.push(...ev.messages);
  if (ev.stopReel) stopReel(h, out);
  if (ev.removeBait) out.removeBait = ev.removeBait;
  if (ev.beginCast) beginCast(h.cast, s.usingPremium);
  if (castActive(h.cast)) {
    const c = castPlayerFrame(h.cast, { dt: input.dt, mouse0Held: input.mouse0Held });
    if (c.throwNow) {
      const r = releaseCast(s, /** @type {any} */ ({
        holdSeconds: h.cast.holdSeconds, kit, indoors: input.indoors, nearWater: near(), pos: input.pos, forward: input.forward,
        strength: input.strength, terrains: input.terrains, surfaceY: input.surfaceY ?? undefined,
      }));
      out.messages.push(...r.messages);
      out.sounds.push(...r.sounds);
      out.throwRefused = r.refused;
      h.cast.casted = !r.refused;
    }
    if (c.done) {
      if (s.usingPremium) s.pictures.premium = h.cast.picture; else s.pictures.rod = h.cast.picture;
    }
  }
  if (s.lure) {
    const m = lureFrame(s.lure, {
      dt: input.dt, hudOnTop: input.hudOnTop, mouse0Down: input.mouse0Down, mouse1Held: input.mouse1Held, activationDown: input.activationDown,
      showRod: s.showRod, pos: input.pos, forward: input.forward, luck: input.luck, fatigue: input.fatigue, usingBait: s.usingBait,
      premium: s.usingPremium, rods: input.rods, terrains: input.terrains, puddleOn: input.catchCtx.puddleOn,
      climateIndex: input.catchCtx.climateIndex, depthFraction: input.catchCtx.depthFraction,
    }, rolls);
    out.messages.push(...m.messages);
    out.sounds.push(...m.sounds);
    if (m.fatigue) out.fatigue = m.fatigue;
    if (m.reelLoop != null) { out.reel = { on: true, volume: m.reelLoop }; h.reelOn = true; }
    if (m.catch) { out.catchItems = [...m.catch.items]; out.pearl = !!m.catch.pearl; }
    if (m.durability) {
      out.wear = m.durability;
      if (m.durability.hud) out.messages.push(m.durability.hud);
      // a rod worn to the break: the lure with it and the rod put away, as the handler destroys both
      if (m.durability.lureLost) { s.lure.ended = s.lure.ended ?? 'lureGone'; s.rodCasted = false; }
      if (m.durability.rodDown) s.showRod = false;
    }
    if (m.end) out.end = m.end;
    syncFromLure(s);
  }
  if (!s.showRod && h.reelOn) stopReel(h, out);
  out.picture = castActive(h.cast) ? h.cast.picture : drawnPicture(s);
  out.lure = s.lure?.lure ? [...s.lure.lure] : null;
  return out;
}
