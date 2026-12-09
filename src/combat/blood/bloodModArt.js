// @ts-check
// BLOOD-MOD-ART — THE TWO MODS' ART IN THE PORT'S OWN BLOOD.
//
// DaggerBlood (Nexus 964, Excoriated — used with the author's approval) and Bloodfall
// (Nexus 325, SquidKamer — asset use allowed) are both DFU C# mods. Their BEHAVIOUR is
// already the port's own (combat/blood/* is a port of EnemyBlood.cs plus the Blood-Arc
// enhancements), so what is taken here is only their ART, extracted from the .dfmod
// bundles into public/blood/ and uploaded through the door the blood system already uses.
//
// WHY NOT ONE uploadTexture: a splash is ANIMATED. scenes/hitEffects.js warms a flat by
// calling uploadRecordFrame(archive, record, f) for every frame, so a one-shot
// uploadTexture(380, 1, ...) is clobbered by the very next splash. The replacement has to
// sit where the frames are uploaded, which is what wrapRecordFrameUpload() is for.
//
// THE THREE BINDINGS:
//   * FRAME   Bloodfall's 380_1-0 replaces archive 380 record 1 frame 0, per frame upload
//   * MARK    DaggerBlood's splat, for the mark pool (a stain on the floor)
//   * POOL    DaggerBlood's 256x256 pool, for a body bleeding out
// Bloodfall's 46 pool flats (public/blood/bloodfall-pools/) ship but are not bound: they
// are archive 5500 and need a host that draws that archive.
//
// NOTHING RUNS AT IMPORT. Every function is a no-op without a DOM (the headless tests),
// and every failure is a console line rather than a throw — art never fails a scene.

/** The blood archive the splash is drawn from (scenes/hitEffects.js BLOOD_ARCHIVE, same value). */
export const BLOOD_ARCHIVE = 380;
/** Where the extracted art lives, relative to the served root (Vite's public/). */
export const BLOOD_ART_ROOT = '/blood';

/** The one frame this pack replaces, and the file that replaces it. */
export const BLOOD_FRAME_ART = Object.freeze({
  archive: BLOOD_ARCHIVE, record: 1, frame: 0, file: 'bloodfall-380-1-0.png',
});

/** @type {Map<string, { width: number, height: number, colors: Uint8ClampedArray }>} */
const _frames = new Map();
const frameKey = (/** @type {number} */ a, /** @type {number} */ r, /** @type {number} */ f) => `${a}:${r}:${f}`;

/** Decode one PNG into the renderer's Color32 ({ width, height, colors: RGBA8 bytes }).
 * @param {HTMLImageElement} img */
function decodeToColor32(img) {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { width: canvas.width, height: canvas.height, colors: data };
}

/** Load one image element from a URL. Answers null on any failure.
 * @param {string} url */
function loadImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/**
 * Load the pack's replacement frame into memory. Idempotent: a second call is free once
 * the frame exists, so every scene that calls it costs nothing after the first.
 * @param {{ root?: string, log?: (line: string) => void }} [opts]
 * @returns {Promise<boolean>} whether the replacement frame is ready
 */
export async function loadBloodModArt({ root = BLOOD_ART_ROOT, log = console.warn } = {}) {
  if (typeof document === 'undefined') return false;
  const key = frameKey(BLOOD_FRAME_ART.archive, BLOOD_FRAME_ART.record, BLOOD_FRAME_ART.frame);
  if (_frames.has(key)) return true;
  const img = await loadImage(`${root}/${BLOOD_FRAME_ART.file}`);
  if (!img) { try { log(`[bloodModArt] ${BLOOD_FRAME_ART.file} did not load`); } catch { /* not art's problem */ } return false; }
  const color32 = decodeToColor32(img);
  if (!color32) return false;
  _frames.set(key, color32);
  return true;
}

/** Has the replacement frame been loaded? */
export const bloodFrameArtReady = () => _frames.has(frameKey(BLOOD_FRAME_ART.archive, BLOOD_FRAME_ART.record, BLOOD_FRAME_ART.frame));

/**
 * WRAP THE FRAME UPLOADER. A host hands its own `uploadRecordFrame` in and gets one back
 * that serves the mod's frame for the single pair this pack replaces and falls through
 * untouched for everything else. A replacement goes through the renderer's
 * `uploadTexture`, the same Color32 door the ARENA2 path uses.
 * @param {(a: number, r: number, f: number) => void} uploadRecordFrame
 * @param {{ uploadTexture?: (a: any, r: any, c: any, o?: object) => any }|null} [renderer]
 * @returns {(a: number, r: number, f: number) => void}
 */
export function wrapRecordFrameUpload(uploadRecordFrame, renderer = null) {
  if (typeof uploadRecordFrame !== 'function') return uploadRecordFrame;
  /** @param {number} archive @param {number} record @param {number} frame */
  return function wrapped(archive, record, frame) {
    if (_frames.size && renderer?.uploadTexture) {
      const art = _frames.get(frameKey(archive, record, frame));
      if (art) { renderer.uploadTexture(archive, record, art); return; }
    }
    return uploadRecordFrame(archive, record, frame);
  };
}

/** DaggerBlood's splat as a Color32, for the mark pool that owns its own art. */
export async function bloodMarkArt({ root = BLOOD_ART_ROOT } = {}) {
  if (typeof document === 'undefined') return null;
  const img = await loadImage(`${root}/daggerblood-bloodsplat.png`);
  return img ? decodeToColor32(img) : null;
}

/** DaggerBlood's pool as a Color32, for a body bleeding out. */
export async function bloodPoolArt({ root = BLOOD_ART_ROOT } = {}) {
  if (typeof document === 'undefined') return null;
  const img = await loadImage(`${root}/daggerblood-pool-hd.png`);
  return img ? decodeToColor32(img) : null;
}

/** The test door: which replaceable frames are bound. */
export const _boundFrames = () => [..._frames.keys()];
