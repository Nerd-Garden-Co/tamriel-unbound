// Tempered Interiors 0.81 - TemperedInteriorsMod.cs's AdjustModels arm off the IL [IL_06dc-IL_08c3]: the furniture
// textures by quality (beds, chairs, tables, benches, wardrobes, doors), the carpets, tapestries and paintings that
// cheapen, tilt or go, and the stains a poor bed or carpet sheds.
import { add, extractMainTextureValue, findGround, hashValue, randF, randI, scale, sub, UP } from './utility.js';
import { TEX, classicTexture, modTexture } from './textures.js';
import { addStain } from './filth.js';

export const BED_MODELS = Object.freeze([41000, 41001, 41002]);
export const CHAIR_MODELS = Object.freeze([41100, 41101, 41103, 41119, 41102, 41122, 41123]);
export const CUSHIONED_CHAIRS = Object.freeze([41102, 41122, 41123]);
export const TABLE_MODELS = Object.freeze([41130, 41121, 41112, 51103, 41108, 51104, 41109, 41110]);
export const BENCH_MODELS = Object.freeze([41126, 41105, 41106]);
export const WARDROBE_MODELS = Object.freeze([41800, 41801, 41003, 41004]);
export const DESK_MODEL = 41120;
export const isCarpetModel = (id) => (id >= 74800 && id <= 74808) || (id >= 75800 && id <= 75808);
export const isTapestryModel = (id) => id >= 42500 && id <= 42571;
export const isPaintingModel = (id) => id >= 51115 && id <= 51120;

const swap = (from, to) => ({ from, to });

/** ChangeBedTextures [IL_0934]: a poor bed (q < 6) wears the Low cloth, a fine one (q > 15) the Hi; both shed stains. */
export function bedSwaps(quality) {
  if (quality < 6) return [swap([90, 5], modTexture(TEX.BedTopLow)), swap([90, 6], modTexture(TEX.BedSideLow)), swap([90, 7], modTexture(TEX.BedEndLow))];
  if (quality > 15) return [swap([90, 5], modTexture(TEX.BedTopHi)), swap([90, 6], modTexture(TEX.BedSideHi)), swap([90, 7], modTexture(TEX.BedEndHi))];
  return [];
}
/** ChangeBedTextures' tail [IL_09a9-IL_0a40]: stains round the bed's foot while quality < Random(-4, 11). */
export function bedStains(quality, model, rng, probe) {
  const ground = findGround(add(model.pos, scale(UP, 0.3)), probe);
  const out = [];
  do {
    const at = add(add(ground, scale(model.right, randF(rng, -0.4, 0.4))), scale(model.forward, randF(rng, -0.4, 0.4)));
    out.push(addStain(at, UP, rng, probe));
  } while (quality < randI(rng, -4, 11));
  return out;
}

/** ChangeChairTextures [IL_0a50]: the seat's cloth by quality, a cushioned chair at 19+ the finest. */
export function chairSwaps(quality, cushioned, lowRes) {
  let tex;
  if (quality > 18 && cushioned) tex = classicTexture(450, 6, lowRes);
  else if (quality > 16) tex = classicTexture(87, 8, lowRes);
  else if (quality > 13) tex = classicTexture(446, 1, lowRes);
  else if (quality > 9) tex = classicTexture(50, 0, lowRes);
  else if (quality < 5) tex = classicTexture(321, 2, lowRes);
  else return [];
  return [swap([67, 0], tex)];
}
/** ChangeTableTextures [IL_0af4]: fine (q > 16) polished wood never halved; 12-16 a cloth, but not on 41121; poor plank. */
export function tableSwaps(quality, modelId, lowRes) {
  let tex;
  if (quality > 16) tex = classicTexture(67, 2, false);
  else if (quality > 11 && modelId !== 41121) tex = classicTexture(366, 4, lowRes);
  else if (quality < 5) tex = classicTexture(321, 2, lowRes);
  else return [];
  return [swap([67, 0], tex), swap([67, 1], tex)];
}
/** ChangeBenchTextures [IL_0b80]. */
export function benchSwaps(quality, lowRes) {
  let tex;
  if (quality > 16) tex = classicTexture(67, 2, false);
  else if (quality < 5) tex = classicTexture(321, 2, lowRes);
  else return [];
  return [swap([67, 0], tex)];
}
/** ChangeWardrobeTextures [IL_0bd8]: a wardrobe in a quality-11+ building wears the Hi set. */
export function wardrobeSwaps(quality) {
  if (quality <= 10) return [];
  return [swap([90, 8], modTexture(TEX.WardrobeFrontHi)), swap([90, 9], modTexture(TEX.WardrobeFrontEdgeHi)), swap([90, 10], modTexture(TEX.WardrobeSideEdgeHi)), swap([90, 11], modTexture(TEX.WardrobeSideHi))];
}

/**
 * ChangeCarpetTextures [IL_0cd4]: a carpet cheapens when q < 6 or q < hash % 13 (its main picture and the 49/9, 49/10
 * edges to the Low set) and, lying flat (forward == up), sheds stains while q < Random(-3, 9); after that, whatever
 * happened, it goes when q < hash % 8.
 */
export function carpetAdjust(quality, model, hash, lowRes, rng, probe) {
  const out = { swaps: [], stains: [], destroy: false };
  if (quality < 6 || quality < hash % 13) {
    const main = extractMainTextureValue(model.materials[0] ?? '');
    out.swaps.push(swap(main, modTexture(TEX.CarpetLow, lowRes)), swap([49, 9], modTexture(TEX.CarpetEdgeLow1, lowRes)), swap([49, 10], modTexture(TEX.CarpetEdgeLow2, lowRes)));
    const flat = Math.hypot(...sub(model.forward, UP)) <= 0.01;
    if (!flat) return out;
    const base = add(model.pos, scale(UP, 0.11));
    do {
      const at = add(add(base, scale(model.right, randF(rng, -1.5, 1.5))), scale(model.up, randF(rng, -1.5, 1.5)));
      out.stains.push(addStain(at, UP, rng, probe));
    } while (quality < randI(rng, -3, 9));
  }
  if (quality < hash % 8) out.destroy = true;
  return out;
}
/** ChangeTapestryTextures [IL_0e20]: gone under quality 5, the Low weave under 10. */
export function tapestryAdjust(quality, model, lowRes) {
  if (quality < 5) return { swaps: [], destroy: true };
  if (quality < 10) return { swaps: [swap(extractMainTextureValue(model.materials[0] ?? ''), modTexture(TEX.TapestryLow, lowRes))], destroy: false };
  return { swaps: [], destroy: false };
}
/**
 * ModifyPainting [IL_0e68]: gone when q < hash % 9; else, every (q+2)th by hash and hung level, tilted (hash % 16) - 8
 * degrees - in UINT arithmetic (`rem.un; sub; conv.r.un`): a hash under 8 wraps to ~4.29e9, which float32 rounds to
 * 2^32 (256 degrees once wound) - the mod's own slip, pinned as the IL computes it.
 */
export const paintingTilt = (hash) => Math.fround(((hash % 16) - 8) >>> 0);
export function paintingAdjust(quality, model, hash) {
  if (quality < hash % 9) return { destroy: true, tilt: 0 };
  if (hash % (quality + 2) === 0 && model.forward[1] === 0) return { destroy: false, tilt: paintingTilt(hash) };
  return { destroy: false, tilt: 0 };
}

/**
 * AdjustModels' one model [IL_06fa-IL_08b6]: `model` = { modelId, pos, right, forward, up, materials, quest }, the
 * building's quality and name hash, the stream. A quest-placed model (QuestResourceBehaviour) is left alone.
 */
export function adjustModel(model, { quality, lowRes, nameHash }, rng, probe) {
  const out = { swaps: [], stains: [], destroy: false, tilt: 0 };
  if (model.quest) return out;
  const id = model.modelId;
  if (BED_MODELS.includes(id)) { out.swaps = bedSwaps(quality); out.stains = bedStains(quality, model, rng, probe); return out; }
  if (CHAIR_MODELS.includes(id)) { out.swaps = chairSwaps(quality, CUSHIONED_CHAIRS.includes(id), lowRes); return out; }
  if (TABLE_MODELS.includes(id)) { out.swaps = tableSwaps(quality, id, lowRes); return out; }
  if (BENCH_MODELS.includes(id)) { out.swaps = benchSwaps(quality, lowRes); return out; }
  if (WARDROBE_MODELS.includes(id)) { out.swaps = wardrobeSwaps(quality); return out; }
  if (isCarpetModel(id)) return { ...out, ...carpetAdjust(quality, model, hashValue(nameHash, model.pos), lowRes, rng, probe) };
  if (isTapestryModel(id)) return { ...out, ...tapestryAdjust(quality, model, lowRes) };
  if (isPaintingModel(id)) return { ...out, ...paintingAdjust(quality, model, hashValue(nameHash, model.pos)) };
  if (id === DESK_MODEL && quality < 7) out.destroy = true;
  return out;
}
