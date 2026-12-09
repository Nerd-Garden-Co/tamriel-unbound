// @ts-check
// SetLure's sprite [IL_1950] - a DaggerfallWorkshop.Billboard of size (1, 1) on archive 56791 record 0 (the
// mod's own picture on the texture door, fishingInstall.js), stood at the hook's point and moved with it - as a
// dynamic one-flat batch (scenes/gatherHost.js's shed chunks: created on the texture's answer, moved each frame,
// freed when the line comes in).
import { LURE_ARCHIVE } from '../../systems/fishing/fishingInstall.js';

export const LURE_RECORD = 0;
export const LURE_SIZE = Object.freeze({ w: 1, h: 1 });

/**
 * @param {{ renderer: { createBillboardBatch: (a: number, r: number, size: any, centers: number[][], opts: any) => any,
 *   moveBillboardBatch?: (batch: any, centers: number[][]) => boolean, destroyBatch: (batch: any) => void } | null,
 *   getTexture: (archive: number) => Promise<any>, uploadRecord: (archive: number, record: number) => void }} deps
 */
export function createLureBillboard({ renderer, getTexture, uploadRecord }) {
  let batch = /** @type {any} */ (null);
  let coming = false;
  let gen = 0;
  const at = [[0, 0, 0]];
  function stand(point) {
    const g = ++gen;
    coming = true;
    at[0][0] = point[0]; at[0][1] = point[1]; at[0][2] = point[2];
    (async () => {
      const t = await getTexture(LURE_ARCHIVE);
      if (g !== gen || !renderer) return;
      coming = false;
      if (!t || LURE_RECORD >= t.recordCount) return;
      uploadRecord(LURE_ARCHIVE, LURE_RECORD);
      // the hook may have moved while the texture came: the batch stands where it is now
      batch = renderer.createBillboardBatch(LURE_ARCHIVE, LURE_RECORD, { ...LURE_SIZE }, [[...at[0]]], { dynamic: true });
      if (batch) batch.noShadow = true;
    })().catch((e) => { if (g === gen) coming = false; console.warn('[fishing] lure sprite would not stand', e?.message ?? e); });
  }
  return {
    /** The hook at `point`, or nowhere (null): stood, moved, or taken down. */
    show(point) {
      if (!point) { this.hide(); return; }
      if (batch) {
        if (point[0] !== at[0][0] || point[1] !== at[0][1] || point[2] !== at[0][2]) {
          at[0][0] = point[0]; at[0][1] = point[1]; at[0][2] = point[2];
          renderer?.moveBillboardBatch?.(batch, at);
        }
        return;
      }
      if (!coming) stand(point);
      else { at[0][0] = point[0]; at[0][1] = point[1]; at[0][2] = point[2]; }
    },
    hide() {
      gen++;
      coming = false;
      if (batch) { renderer?.destroyBatch(batch); batch = null; }
    },
    standing: () => !!batch,
    at: () => (batch ? [...at[0]] : null),
  };
}
