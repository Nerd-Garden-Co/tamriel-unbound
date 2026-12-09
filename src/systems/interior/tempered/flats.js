// Tempered Interiors 0.81 - AdjustFlats off the IL [IL_0eec]: the goblets, the lamps, the one stool and the plants a
// building's quality keeps or trades.
import { ALIGN, dice100, hashValue } from './utility.js';
import { swapLightRecord, swapLightScale, lanternDrop, lightProps } from './lighting.js';

const TEMPLE = 14;

/** SwapGoblet [IL_1008]: the 200/0-6 goblets by quality, a coin toss between two at each tier. */
export function gobletRecord(quality, rng) {
  if (quality < 6) return 6;
  if (quality < 12) return dice100(rng, 50) ? 0 : 2;
  if (quality < 17) return dice100(rng, 50) ? 1 : 3;
  return dice100(rng, 50) ? 4 : 5;
}
/** AdjustPlant [IL_1078]: outside a temple a plant goes when quality < hash % 10. */
export const plantGoes = (quality, buildingType, hash) => buildingType !== TEMPLE && quality < hash % 10;

/**
 * One billboard [IL_0efd-IL_0fee]: `flat` = { archive, record, pos, size: {w, h}, scaleY, quest }. The answer is
 * null (left alone) or { destroy } or { replace: { archive, record, alignment, scale }, light: { record, props } } - the
 * host sets the light lightOffset(record, newSizeY) over the new flat's centre and hangs supportFor(record, ...).
 */
export function adjustFlat(flat, { quality, buildingType, nameHash, proprietorVisible }, rng, probe) {
  if (flat.quest) return null;
  const { archive, record } = flat;
  if (archive === 200 && record <= 6) return { replace: { archive: 200, record: gobletRecord(quality, rng), alignment: ALIGN.Ground, scale: 1 } };
  if (archive === 210) {
    const tavern = buildingType === 15 && quality > 10;
    const env = { buildingType, tavernVisible: tavern ? proprietorVisible(flat) : false, tavernDrop: tavern ? lanternDrop(flat.pos, flat.size.h, probe) : 0 };
    const to = swapLightRecord(record, quality, env);
    if (!to) return null;
    const scale = swapLightScale(to.record, flat.pos, probe);
    return { replace: { archive: 210, record: to.record, alignment: to.alignment, scale }, light: { record: to.record, props: lightProps(to.record) } };
  }
  if (archive === 211 && record === 40 && quality < 9) return { replace: { archive: 211, record: 10, alignment: ALIGN.Ground, scale: 1 } };
  if (archive === 213 || (archive === 254 && record >= 26 && record <= 33)) return plantGoes(quality, buildingType, hashValue(nameHash, flat.pos)) ? { destroy: true } : null;
  return null;
}
