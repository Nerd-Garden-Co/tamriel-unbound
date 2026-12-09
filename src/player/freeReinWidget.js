import { widgetDraw, speedFrame, headingFrame, sprintFrame, sprintRecord, WIDGET_ARCHIVE } from '../systems/freeRein/index.js';
import { SPEED_RECORD, HEADING_RECORD } from '../systems/freeRein/widget.js';
import { textureReplacementBytes, decodePng } from '../systems/textureReplacement.js';

export async function loadWidgetFrame(record, frame) {
  const bytes = await textureReplacementBytes(WIDGET_ARCHIVE, record, frame);
  if (!bytes) return null;
  const img = await decodePng(bytes);
  return { width: img.width, height: img.height, colors: new Uint32Array(img.data.buffer, img.data.byteOffset, img.data.byteLength >> 2) };
}

export const widgetTint = (hex) => {
  const m = /^#?([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(String(hex ?? '').trim());
  if (!m) return [1, 1, 1, 1];
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, m[2] ? parseInt(m[2], 16) / 255 : 1];
};

export function createFreeReinWidget({ renderer, load = loadWidgetFrame }) {
  const pics = new Map();
  const shown = { speed: 0, heading: 0, sprint: 0 };
  function picture(record, frame) {
    const key = `${record}-${frame}`;
    if (pics.has(key)) return pics.get(key);
    pics.set(key, null);
    load(record, frame)
      .then((img) => { if (img && renderer?.uploadTexture) pics.set(key, { tex: renderer.uploadTexture('img', `freeRein:widget:${key}`, img), width: img.width, height: img.height }); })
      .catch((e) => console.warn('[freeRein] widget picture unavailable:', key, e?.message ?? e));
    return null;
  }
  return {
    draw(st, s, { ui, hudOffset, mode, paused, riding, sneaking, running }) {
      const next = { speed: speedFrame(st, s, { mode, sneaking, running }), heading: headingFrame(st, s), sprint: sprintFrame(st, s) };
      for (const k of Object.keys(next)) if (next[k] != null) shown[k] = next[k];
      const got = { speed: picture(SPEED_RECORD, shown.speed), heading: picture(HEADING_RECORD, shown.heading), sprint: picture(sprintRecord(s), shown.sprint) };
      const size = (p) => (p ? { width: p.width, height: p.height } : { width: 0, height: 0 });
      const rects = widgetDraw(st, s, { screen: { x: 0, y: 0, width: ui.width, height: ui.height }, hudOffset, mode, paused, loading: false, riding, texes: { speed: size(got.speed), heading: size(got.heading), sprint: size(got.sprint) } });
      const drawn = [];
      for (const r of rects) {
        const p = got[r.kind];
        if (!p) continue;
        renderer.drawScreenQuad(p.tex, { x: r.rect.x, y: r.rect.y, w: r.rect.width, h: r.rect.height }, undefined, widgetTint(r.color));
        drawn.push({ kind: r.kind, frame: shown[r.kind] });
      }
      return drawn;
    },
    frames: () => ({ ...shown }),
  };
}
