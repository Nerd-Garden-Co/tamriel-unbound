// MB-F: TextureReplacement.SetBillboardImportedTextures' frame count - a flat whose record 0 frame a
// replacement answers animates with as many frames as the replacement carries, counted from 0 until one is missing,
// whatever the classic record held (Reanimated Animals draws TEXTURE.201's four-frame animals in eight). A record no
// replacement answers keeps the classic count (null here).
import { hasTextureReplacement } from './textureReplacement.js';

/** More frames than this is a mistake, not a picture - DFU's loop has no end; DREAM's longest flats are under it. */
export const IMPORTED_FRAMES_MAX = 256;

/**
 * @param {number} archive @param {number} record
 * @param {(archive: number, record: number, frame: number) => boolean} [has]
 * @returns {number|null} the imported frame count, or null where frame 0 has no replacement
 */
export function importedFrameCount(archive, record, has = hasTextureReplacement) {
  if (!has(archive, record, 0)) return null;
  let n = 1;
  while (n < IMPORTED_FRAMES_MAX && has(archive, record, n)) n++;
  return n;
}
