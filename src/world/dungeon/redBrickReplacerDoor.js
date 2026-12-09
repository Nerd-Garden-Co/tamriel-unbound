// Red Brick Replacer's door - the switch off the ruleset row (redBrickReplacer.js's
// tune: an owner call, G meanwhile), the two looks off the mod-settings store (P) at the dungeon's entrance, and the
// pictures the looks need warmed through the host's uploader (MaterialReader.GetMaterial).
import { modSetting } from '../../systems/modSettings.js';
import { RED_BRICK_VENDOR, readRedBrickSettings, redBrickChoice, redBrickModels, RED_BRICK, tune } from './redBrickReplacer.js';
import { placedInstancesOfPack, dungeonKeyOf } from '../../rw/placedInstances.js';

export const redBrickOn = (read = tune) => read('red_brick.enabled') === 1;
export const redBrickSettings = (read = (k) => modSetting(RED_BRICK_VENDOR, k)) => readRedBrickSettings(read);
/** The dungeon host's one call: the rows for its placements ([] with the pack off) and the looks to warm (deduped). */
export function dungeonRedBricks(placements, read = (k) => modSetting(RED_BRICK_VENDOR, k), on = tune) {
  if (!redBrickOn(on)) return { rows: [], looks: [] };
  const rows = redBrickModels(placements, redBrickChoice(redBrickSettings(read)));
  const looks = [];
  for (const r of rows) if (!looks.some((l) => l.archive === r.look.archive && l.record === r.look.record)) looks.push(r.look);
  return { rows, looks };
}
export const RED_BRICK_BASE = RED_BRICK;
export function dungeonBrickPlacements(blocks, getModel, dfLocation = null) {
  const placed = new Map();
  for (const r of placedInstancesOfPack(RED_BRICK_VENDOR, dungeonKeyOf(dfLocation))) if (typeof r.model === 'string') placed.set(r.model, r.settings);
  const out = [];
  blocks.forEach((b, bi) => {
    for (const p of b.layout.placements) {
      const key = `${bi}:${p.position}`;
      out.push({ key, hasAction: !!p.action, actionFlag: p.action?.actionFlag ?? 0, subMeshes: getModel(p.modelIdNum)?.subMeshes, placed: placed.get(key) ?? null });
    }
  });
  return out;
}
export async function warmRedBrickLooks({ rows, looks }, { getTexture, uploadRecord }) {
  const ready = new Set();
  for (const l of looks) {
    const t = await getTexture(l.archive);
    if (!t || l.record >= t.recordCount) continue;
    uploadRecord(l.archive, l.record, { opaque: true });
    ready.add(l);
  }
  return new Map(rows.filter((r) => ready.has(r.look)).map((r) => [r.key, r.look]));
}
