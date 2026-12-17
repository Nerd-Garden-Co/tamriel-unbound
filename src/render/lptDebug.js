// @ts-check
// TEMPORARY DIAGNOSTIC (black 3D trees): flips the low-poly trees' atlases to a plain white or a flat colour per atlas, and
// names the trees in front of the crosshair, so one screenshot says whether a black trunk is texture, tint or light.
// Console: __lptDebug.set('white' | 'color' | 'atlas' | 'bright' | 'off'), __lptDebug.report(8), __lptDebug.legend(), __lptDebug.probe(), __lptDebug.readAtlas(x, y, w, h) (the SCREEN's pixels);
// URL: ?lptdebug=white|color|atlas|bright. 'bright' is the normal draw with the trees' light lifted six-fold: a trunk that shows bark
// there was dark for want of light, one that stays black has a black texture or no light term at all.
// URL (above): ?lptdebug=white|color|atlas. 'atlas' draws the real atlases but forces every card opaque, untinted - and a textureless
// submesh magenta - so a clean browser screenshot plus readAtlas(x, y, w, h) reads the GPU's pixels back against the CPU's picture.
import { LPT_INSTANCE_FLOATS } from '../world/lowPolyTrees.js';
import { releaseBuild } from '../systems/online/onlineLane.js';   // the probe's door: a release build never hangs it on the window

export const LPT_DEBUG_MODES = Object.freeze(['off', 'white', 'color', 'atlas', 'bright']);
/** 'bright' lifts every tree's light by this much (BB_VS vShade) and changes nothing else. */
export const LPT_BRIGHT_GAIN = 6;

/** A flat colour for an atlas name - the same name always the same hue, 0..255 RGB. @param {string} name */
export function lptDebugColor(name) {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619) >>> 0;
  const hue = (h % 360) / 60, s = 0.85, v = 0.95;
  const f = (n) => { const k = (n + hue) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return [Math.round(f(5) * 255), Math.round(f(3) * 255), Math.round(f(1) * 255)];
}

/** The 1x1 texture a debug mode draws an atlas with (white, or the atlas's colour), kept per renderer. @param {any} renderer @param {string} mode @param {string|null} atlas */
export function lptDebugTexture(renderer, mode, atlas) {
  const gl = renderer.gl, rgb = mode === 'color' ? lptDebugColor(atlas ?? '-') : mode === 'missing' ? [255, 0, 255] : [255, 255, 255];
  const key = rgb.join(',');
  const cache = (renderer._lptDebugTex ??= new Map());
  let tex = cache.get(key);
  if (!tex) {
    tex = gl.createTexture();
    renderer._activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([rgb[0], rgb[1], rgb[2], 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);   // no mip chain: the default filter would leave a 1x1 texture incomplete, and black
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bindTexture(gl.TEXTURE_2D, null);
    renderer._tex0Bound = null;
    cache.set(key, tex);
  }
  return tex;
}

/**
 * The trees in front of the eye, nearest first: each one's prototype, atlases, how many of its submeshes have no texture
 * (and so draw nothing), its distance and how far off the view axis it stands.
 * @param {{ eye: number[], data: Float32Array|null, runs: any[] }} frame the renderer's tree frame
 * @param {number[]} forward the view's direction, unit
 * @param {number} [n] @param {number} [coneDeg]
 */
export function nearestTrees(frame, forward, n = 8, coneDeg = 20) {
  const data = frame?.data, I = LPT_INSTANCE_FLOATS, cosMin = Math.cos((coneDeg * Math.PI) / 180);
  if (!data) return [];
  const rows = [];
  for (const r of frame.runs) {
    const proto = r.run?.handle?.proto;
    const atlases = r.subs.map((s) => s.atlas ?? '-');
    const unpainted = r.subs.filter((s) => s.atlas && !s.tex).length;
    for (let i = r.drawStart; i < r.drawStart + r.drawCount; i++) {
      const o = i * I, dx = data[o] - frame.eye[0], dy = data[o + 1] - frame.eye[1], dz = data[o + 2] - frame.eye[2];
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 0.5) continue;
      const along = (dx * forward[0] + dy * forward[1] + dz * forward[2]) / dist;
      if (along < cosMin) continue;
      rows.push({
        tree: proto?.key ?? '?', atlases: atlases.join(' + '), unpainted, dist: +dist.toFixed(1),
        offAxisDeg: +((Math.acos(Math.min(1, along)) * 180) / Math.PI).toFixed(1), scale: +data[o + 4].toFixed(2),
        colours: atlases.map((a) => `rgb(${lptDebugColor(a).join(',')})`).join(' / '),
      });
    }
  }
  return rows.sort((a, b) => a.dist - b.dist).slice(0, n);
}

/** One RGBA level in numbers: the share of texels drawn (alpha > 0), the share of those that are pure black, and their mean colour. @param {Uint8Array} px */
export function summariseTexels(px) {
  let drawn = 0, black = 0, r = 0, g = 0, b = 0;
  const n = px.length / 4;
  for (let i = 0; i < px.length; i += 4) {
    if (!px[i + 3]) continue;
    drawn++; r += px[i]; g += px[i + 1]; b += px[i + 2];
    if (!px[i] && !px[i + 1] && !px[i + 2]) black++;
  }
  return { drawnPct: +((100 * drawn) / n).toFixed(1), blackPct: drawn ? +((100 * black) / drawn).toFixed(1) : 0, mean: drawn ? [Math.round(r / drawn), Math.round(g / drawn), Math.round(b / drawn)] : [0, 0, 0] };
}

/** One mip level of a texture read back through a throwaway framebuffer (the binding put back), or null when GL will not. */
export function readLevel(gl, tex, level, w, h) {
  const prev = gl.getParameter(gl.FRAMEBUFFER_BINDING), fb = gl.createFramebuffer();
  try {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, level);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return null;
    const out = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, out);
    return out;
  } finally { gl.bindFramebuffer(gl.FRAMEBUFFER, prev); gl.deleteFramebuffer(fb); }
}

/**
 * THE PROBE: for every texture the last drawn tree frame binds - is it a live GL texture, is it the one the atlas door holds
 * (a texture the door does not know is a STALE one: freed, or never an atlas), what the GPU holds in each mip level, and where
 * the painted CPU picture is still kept, how many of its drawn texels the GPU's level 0 disagrees on.
 * @param {any} renderer @returns {any[]|null}
 */
export function probeTrees(renderer) {
  const f = renderer._lpt ?? renderer._lptLast, door = renderer._lptDoor;
  if (!f?.runs?.length || !door) return null;
  const gl = renderer.gl, entries = [...door.atlases.values()], seen = new Set(), rows = [];
  for (const r of f.runs) for (const s of r.subs) {
    if (!s.tex || seen.has(s.tex)) continue;
    seen.add(s.tex);
    const e = entries.find((x) => x.tex === s.tex);
    const row = { atlas: s.atlas, door: e?.key ?? 'NONE - stale texture', isTexture: !!gl.isTexture(s.tex), levels: /** @type {string[]} */ ([]), cpuMismatch: /** @type {number|null} */ (null) };
    if (e?.size && row.isTexture) {
      const [w0, h0, n] = e.size;
      for (let l = 0; l < n; l++) {
        const w = Math.max(1, w0 >> l), h = Math.max(1, h0 >> l), px = readLevel(gl, s.tex, l, w, h);
        if (!px) { row.levels.push(`L${l}: unreadable`); continue; }
        const m = summariseTexels(px);
        row.levels.push(`L${l} ${w}x${h}: ${m.drawnPct}% drawn, ${m.blackPct}% of those black, mean ${m.mean}`);
        if (l === 0 && e.pic?.data) {   // the GPU's rows run bottom-up: pic row y sits at GPU row h - 1 - y
          let bad = 0; const d = e.pic.data;
          for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const c = (y * w + x) * 4, g = ((h - 1 - y) * w + x) * 4;
            if (d[c + 3] && (d[c] !== px[g] || d[c + 1] !== px[g + 1] || d[c + 2] !== px[g + 2])) bad++;
          }
          row.cpuMismatch = bad;
        }
      }
    }
    rows.push(row);
  }
  renderer._forgetTextureShadows?.();
  return rows;
}

/** Hang the switch on the renderer and on `window`. @param {any} renderer @param {string|null} [initial] @param {any} [env] the build's env, for a test; the page's own by default */
export function installLptDebug(renderer, initial = null, env = undefined) {
  renderer._lptDebugMode = LPT_DEBUG_MODES.includes(/** @type {string} */ (initial)) ? initial : 'off';
  if (typeof window === 'undefined') return;
  const api = {
    get mode() { return renderer._lptDebugMode; },
    set(/** @type {string} */ mode) {
      if (!LPT_DEBUG_MODES.includes(mode)) { console.warn(`[lptdebug] modes: ${LPT_DEBUG_MODES.join(', ')}`); return renderer._lptDebugMode; }
      renderer._lptDebugMode = mode;
      return mode;
    },
    report(/** @type {number} */ n = 8) {
      const v = renderer._view, f = renderer._lpt ?? renderer._lptLast;
      if (!f || !v) { console.warn('[lptdebug] no 3D tree frame has been drawn yet; run report while standing where 3D trees are near'); return []; }
      const rows = nearestTrees(f, [-v[2], -v[6], -v[10]], n);
      console.table(rows);
      return rows;
    },
    /** The GPU's own contents of every atlas the last tree frame binds, level by level, against the CPU picture. */
    probe() {
      const rows = probeTrees(renderer);
      if (!rows) { console.warn('[lptdebug] no drawn trees/atlases are available'); return null; }
      for (const r of rows) console.log(`[lptdebug] ${r.atlas} | door: ${r.door} | live texture: ${r.isTexture} | CPU/GPU level-0 mismatches: ${r.cpuMismatch}`, r.levels);
      return rows;
    },
    legend() {
      const names = new Set();
      for (const r of (renderer._lpt ?? renderer._lptLast)?.runs ?? []) for (const s of r.subs) if (s.atlas) names.add(s.atlas);
      const rows = [...names].sort().map((a) => ({ atlas: a, colour: `rgb(${lptDebugColor(a).join(',')})` }));
      console.table(rows);
      return rows;
    },
    /** Save a clean browser screenshot after setting `atlas`, then read the atlas back from the GPU without changing it. */
    readAtlas(/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) {
      const f = renderer._lpt ?? renderer._lptLast;
      if (!f?.runs?.length || !renderer._lptDoor) { console.warn('[lptdebug] no drawn trees/atlases are available'); return null; }
      const gl = renderer.gl, a = new Uint8Array(w * h * 4);
      try {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a);
        const c = new Map();
        for (let i = 0; i < a.length; i += 4) { const k = `${a[i]},${a[i + 1]},${a[i + 2]}`; c.set(k, (c.get(k) ?? 0) + 1); }
        const top = [...c].sort((p, q) => q[1] - p[1]).slice(0, 8).map(([rgb, pixels]) => ({ rgb, pixels }));
        const atlases = new Set(f.runs.flatMap((r) => r.subs.map((s) => s.atlas).filter(Boolean)));
        const infos = [...atlases].map((name) => { const e = renderer._lptDoor.atlases.get(`${name}|`); return { atlas: name, gpu: !!e?.tex, cpuMissing: e?.missing ?? null, cpuDimensions: e?.pic ? [e.pic.width, e.pic.height] : null }; });
        console.table(top); console.table(infos);
        return { top, infos };
      } finally { renderer._forgetTextureShadows?.(); }
    },
  };
  if (!releaseBuild(env)) /** @type {any} */ (window).__lptDebug = api;
}
