// @ts-check
// TEMPORARY DIAGNOSTIC (black rocks and other items that draw wrong): __whatIsThis() names the flats in front of the crosshair
// and what their texture holds on the GPU; __whatIsThis('scan') checks every texture the frame's flats draw, and
// __whatIsThis('textures') checks every texture the renderer holds - models and rocks with colliders too - no aiming needed.
import { billboardKey } from './billboardKey.js';
import { summariseTexels, readLevel } from './lptDebug.js';
import { batchLift } from './bounds.js';
import { releaseBuild } from '../systems/online/onlineLane.js';   // the probe's door: a release build never hangs it on the window

/**
 * The flats nearest the look ray, nearest first: every placement of every batch whose quad the ray passes within.
 * @param {any[]} batches the frame's billboard batches
 * @param {number[]} eye @param {number[]} fwd the view's direction, unit
 * @param {number} [n] rows kept @param {number} [maxDist] metres past which a flat is ignored (world units are 1 m here)
 * @returns {{ batch: any, at: number[], dist: number, off: number }[]}
 */
export function aimedFlats(batches, eye, fwd, n = 5, maxDist = 120) {
  const rows = [];
  for (const b of batches) {
    const size = b?.size;
    if (!size || b.castOnly) continue;
    const o = b.origin ?? [0, 0, 0];
    const reach = Math.max(size.w ?? 0, size.h ?? 0) / 2;
    const pts = b._place?.pts;
    const count = pts ? pts.length / 3 : 1;
    for (let i = 0; i < count; i++) {
      const px = pts ? pts[i * 3] : b.bounds?.[0], py = pts ? pts[i * 3 + 1] : (b.bounds?.[1] ?? 0) - batchLift(b), pz = pts ? pts[i * 3 + 2] : b.bounds?.[2];
      if (px === undefined) continue;
      const dx = px + o[0] - eye[0], dy = py + o[1] + batchLift(b) - eye[1], dz = pz + o[2] - eye[2];
      const along = dx * fwd[0] + dy * fwd[1] + dz * fwd[2];
      if (along < 0.2 || along > maxDist) continue;
      const off = Math.hypot(dx - fwd[0] * along, dy - fwd[1] * along, dz - fwd[2] * along);
      if (off > reach) continue;
      rows.push({ batch: b, at: [px + o[0], py + o[1], pz + o[2]], dist: along, off });
    }
  }
  return rows.sort((a, b) => a.dist - b.dist).slice(0, n);
}

/**
 * What the renderer holds for one texture key: whether it exists, is a stand-in, is a live GL texture, and (when its size was
 * recorded at upload) what the GPU's pixels are - the share drawn, the share of those pure black, the mean colour.
 * @param {any} renderer @param {string} key
 */
export function textureState(renderer, key) {
  const tex = renderer.textures?.get(key) ?? null;
  const dims = renderer._texDims?.get(key) ?? null;
  const out = { key, held: !!tex, placeholder: !!renderer._placeholders?.has(key), isTexture: tex ? !!renderer.gl.isTexture(tex) : false, size: dims, pixels: /** @type {any} */ (null) };
  if (tex && dims && out.isTexture) {
    try { const px = readLevel(renderer.gl, tex, 0, dims[0], dims[1]); out.pixels = px ? summariseTexels(px) : 'unreadable'; } catch (e) { out.pixels = `read failed: ${/** @type {any} */ (e)?.message ?? e}`; }
    renderer._forgetTextureShadows?.();
  }
  return out;
}

/** Whether a texture state looks wrong to draw: absent, a stand-in, freed, or all black. @param {ReturnType<typeof textureState>} s */
export function textureLooksWrong(s) {
  if (!s.held) return 'no texture held';
  if (s.placeholder) return 'a placeholder stands for it';
  if (!s.isTexture) return 'the GL texture was freed';
  const p = s.pixels;
  if (p && typeof p === 'object' && p.drawnPct > 0 && p.blackPct >= 95) return `${p.blackPct}% of its drawn texels are pure black`;
  if (p && typeof p === 'object' && p.drawnPct === 0) return 'every texel is clear (nothing to draw)';
  return null;
}

/** One flat's answer: what it is, where, and how its texture stands. @param {any} renderer @param {any} hit */
export function describeFlat(renderer, hit) {
  const b = hit.batch, key = billboardKey(b);
  return {
    archive: b.archive, record: b.record, frame: b.frame ?? null, key, dist: +hit.dist.toFixed(1), offAxisM: +hit.off.toFixed(2),
    at: hit.at.map((v) => +v.toFixed(1)), size: b.size ? [+b.size.w.toFixed(1), +b.size.h.toFixed(1)] : null, quads: b._quads ?? null,
    threeDTree: !!b.lptProto, tex: textureState(renderer, key), wrong: textureLooksWrong(textureState(renderer, key)),
  };
}

/** Every distinct texture the frame's flats draw, the ones that look wrong first. @param {any} renderer @param {any[]} batches @param {number} [cap] */
export function scanFrame(renderer, batches, cap = 80) {
  const seen = new Map();
  for (const b of batches) { const k = billboardKey(b); if (!seen.has(k)) seen.set(k, b); }
  const rows = [];
  for (const [key, b] of [...seen].slice(0, cap)) {
    const tex = textureState(renderer, key), wrong = textureLooksWrong(tex);
    rows.push({ key, archive: b.archive, record: b.record, quads: b._quads ?? null, threeDTree: !!b.lptProto, tex, wrong });
  }
  return { distinct: seen.size, checked: rows.length, wrong: rows.filter((r) => r.wrong), all: rows.map((r) => r.key) };
}

/**
 * EVERY texture the renderer holds, whoever draws it (a flat, a model, a rock with a collider): each read back from the GPU
 * and judged, the wrong ones first with the archive and record that name them. One read-back each, so on request only.
 * @param {any} renderer @param {number} [cap] textures read
 */
export function scanTextures(renderer, cap = 600) {
  const rows = [];
  let n = 0;
  for (const key of renderer.textures?.keys?.() ?? []) {
    if (n++ >= cap) break;
    const tex = textureState(renderer, key), wrong = textureLooksWrong(tex);
    const m = /^(\d+)_(\d+)/.exec(String(key));
    rows.push({ key, archive: m ? +m[1] : null, record: m ? +m[2] : null, size: tex.size, pixels: tex.pixels, wrong });
  }
  const wrong = rows.filter((r) => r.wrong);
  return { held: renderer.textures?.size ?? 0, read: rows.length, wrongCount: wrong.length, wrong: wrong.slice(0, 40), unread: rows.filter((r) => !r.size).length };
}

/** The eye and look of the frame, from the renderer's view matrix (column-major, rigid). @param {any} renderer */
export function viewOf(renderer) {
  const v = renderer?._view;
  if (!v || v.length < 16) return null;
  return { eye: [-(v[0] * v[12] + v[1] * v[13] + v[2] * v[14]), -(v[4] * v[12] + v[5] * v[13] + v[6] * v[14]), -(v[8] * v[12] + v[9] * v[13] + v[10] * v[14])], fwd: [-v[2], -v[6], -v[10]] };
}

/** Hang the probe on `window`: `frame()` hands back the last frame's flat list. @param {any} renderer @param {() => any[]|null} frame @param {any} [env] the build's env, for a test; the page's own by default */
export function installWhatIsThis(renderer, frame, env = undefined) {
  if (typeof window === 'undefined') return;
  if (!releaseBuild(env)) /** @type {any} */ (window).__whatIsThis = (mode = 'aim') => {
    if (mode === 'textures') return JSON.stringify(scanTextures(renderer));
    const batches = frame();
    const view = viewOf(renderer);
    if (!batches?.length || !view) return JSON.stringify({ error: 'no frame has been drawn yet' });
    if (mode === 'scan') return JSON.stringify(scanFrame(renderer, batches));
    const hits = aimedFlats(batches, view.eye, view.fwd).map((h) => describeFlat(renderer, h));
    const lpt = renderer._lpt ?? renderer._lptLast;
    return JSON.stringify({ eye: view.eye.map((v) => +v.toFixed(1)), look: view.fwd.map((v) => +v.toFixed(2)), flats: hits, note: hits.length ? null : 'no flat on the look ray: a model (building, rock mesh) or a 3D tree - try __lptDebug.report(3) for trees', treeFrame: !!lpt?.runs?.length });
  };
}
