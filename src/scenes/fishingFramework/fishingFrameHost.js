// @ts-check
// the Fishing Framework's frame in the streaming world - the step (fishingFrameStep.js) fed from the world's
// doors each frame and its answers applied: the lines on the HUD, the clips, the fatigue of the fight, the bait
// spent, the rod worn or lost, the catch into the pack, the lure's sprite, the rod's picture for the widget.
import { isFishingRod, isPremiumRod, ROD, FISHING_GROUP, fishingOn } from '../../systems/fishing/fishingRows.js';
import { CATCH_FISH_TEMPLATE, PEARL } from '../../systems/fishing/fishingCatch.js';
import { addItem, removeOne } from '../../systems/inventory.js';
import { setItemFields, mintCondition } from '../../systems/item/itemTemplates.js';
import { createSurvivalItem } from '../../systems/survival/items.js';
import { createFishItem } from '../../systems/deepWater/deepWatersFishItems.js';
import { PASSIVE_FISH_SPECIES } from '../../world/passiveFish.js';
import { liveStat, clampFatigue } from '../../systems/statMods.js';
import { newFishingHost, fishingFrameStep, fishingHostReset } from './fishingFrameStep.js';
import { createCatchSeam, HELD_LINES } from './fishingCatchSeam.js';

/** What comes up on the hook, minted: the Raw Fish, a puddle species, the pearl. */
export function mintCatch(templateIndex) {
  if (templateIndex === CATCH_FISH_TEMPLATE) return createSurvivalItem(CATCH_FISH_TEMPLATE);
  if (templateIndex === PEARL.templateIndex) return mintCondition(setItemFields({ group: PEARL.group, templateIndex: PEARL.templateIndex, material: 0, flags: 0, variant: 0, message: 0, stackCount: 1 }));
  const species = PASSIVE_FISH_SPECIES.find((s) => s.templateIndex === templateIndex);
  return species ? createFishItem(species) : null;
}

/**
 * @param {{
 *   entity: () => any,
 *   terrains: () => readonly import('../../systems/fishing/fishingWater.js').Terrain[],
 *   pos: () => number[], forward: () => number[],
 *   hudOnTop: () => boolean, keys: { rod: () => boolean, bait: () => boolean },
 *   mouse: { leftDown: () => boolean, leftHeld: () => boolean, rightHeld: () => boolean },
 *   hands: () => { weaponOut: boolean, spellBusy: boolean, climbing: boolean, swimming: boolean, lycanthrope: boolean },
 *   swimming: () => boolean, indoors: () => boolean,
 *   surfaceY?: ((p: number[]) => number) | null,
 *   puddle: () => { puddleOn: boolean, climateIndex: number, depthFraction: number },
 *   say: (line: string) => void,
 *   clips: { play: (name: string, volume: number) => any, reel: (on: boolean, volume: number) => any },
 *   lure: { show: (p: number[] | null) => void, hide: () => void },
 *   changed?: () => void, rolls?: () => number, mint?: (templateIndex: number) => any,
 *   online?: (() => boolean) | null,
 *   catchDoor?: { propose: (proposal: any) => Promise<{ status?: string, items?: number[] }> } | null,
 * }} deps
 */
export function createFishingFrameHost(deps) {
  const h = newFishingHost();
  const rolls = deps.rolls ?? Math.random;
  const mint = deps.mint ?? mintCatch;
  let picture = /** @type {string|null} */ (null);
  // the catch online is the server's (M2-6's row) - the roll goes out as a proposal, the answer's items come in
  const seam = createCatchSeam({
    online: deps.online ?? null, door: deps.catchDoor ?? null, say: (l) => deps.say(l),
    grant: (templates) => {
      const pack = deps.entity()?.items;
      if (!pack) return;
      let n = 0;
      for (const t of templates) { const item = mint(t); if (item) { addItem(pack, item); n++; } }
      if (n) deps.changed?.();
    },
  });
  function frame(dt) {
    const entity = deps.entity();
    if (!entity) return null;
    const items = entity.items ??= [];
    const rodItems = items.filter(isFishingRod);
    const rods = rodItems.map((it) => ({ premium: isPremiumRod(it), condition: it.currentCondition ?? 0 }));
    const out = fishingFrameStep(h, {
      dt, hudOnTop: deps.hudOnTop(), activationDown: deps.keys.rod(), baitDown: deps.keys.bait(),
      mouse0Down: deps.mouse.leftDown(), mouse0Held: deps.mouse.leftHeld(), mouse1Held: deps.mouse.rightHeld(),
      swimming: !!deps.swimming(), indoors: !!deps.indoors(), hands: deps.hands(), items,
      pos: deps.pos(), forward: deps.forward(), luck: liveStat(entity, 'luck'), strength: liveStat(entity, 'strength'),
      fatigue: entity.fatigue ?? 0, rods,
      terrains: deps.terrains(), surfaceY: deps.surfaceY ?? null, catchCtx: deps.puddle(),
    }, rolls);
    const held = out.catchItems.length > 0 && seam.holds();
    for (const line of out.messages) if (!held || !HELD_LINES.includes(line)) deps.say(line);
    for (const snd of out.sounds) deps.clips.play(snd.clip, snd.volume);
    if (out.reel) deps.clips.reel(out.reel.on, out.reel.volume);
    let changed = false;
    if (out.fatigue > 0) { entity.fatigue = clampFatigue(entity, (entity.fatigue ?? 0) - out.fatigue); changed = true; }
    if (out.removeBait > 0) { removeOne(items, ROD.Bait, { group: FISHING_GROUP }); changed = true; }
    if (out.wear) {
      const w = out.wear;
      // the law's rods ride the pack's order: its pick is the item at that index
      const broke = w.broke ? rodItems[rods.indexOf(w.broke)] : null;
      const worn = w.worn ? rodItems[rods.indexOf(w.worn)] : null;
      if (broke) { const i = items.indexOf(broke); if (i >= 0) items.splice(i, 1); changed = true; }
      else if (worn && w.points > 0) { worn.currentCondition = Math.max(0, (worn.currentCondition ?? 0) - w.points); changed = true; }
    }
    if (changed) deps.changed?.();
    if (out.catchItems.length) seam.offer(out.catchItems, { luck: liveStat(entity, 'luck'), ...deps.puddle() }, h.state.usingPremium);
    deps.lure.show(out.lure);
    picture = out.picture;
    return out;
  }
  return {
    frame,
    /** OnSaveLoaded / OnPreFastTravel: the rod away with its cast; the sprite and the reel with it. */
    sceneReset() {
      const r = fishingHostReset(h);
      if (r.reel) deps.clips.reel(false, 0);
      deps.lure.hide();
      picture = null;
      return r.reset;
    },
    /** The picture the widget draws this frame, none while the rod is away or the mod off. */
    picture: () => (fishingOn() ? picture : null),
    rodOut: () => h.state.showRod,
    state: () => h,
    /** Proposals out and unanswered (online). */
    catchesPending: () => seam.pending(),
  };
}
