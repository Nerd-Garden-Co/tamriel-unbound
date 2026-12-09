#!/usr/bin/env node
// TRAILER-B (door D9): an existing IMG picture out of ARENA2 as a PNG for the studio's finish pass (a `plate` text
// clip overlays it with a push) - a transcode of the same pixels through the game's own ImgFile/DFPalette readers,
// nothing drawn. The chart inserts: TAMRIEL2.IMG (the Tamriel map picture), TMAP00I0.IMG (the travel map, MAP.PAL),
// COMPASS.IMG (ART_PAL.COL).
//   ARENA2_PATH=... node tools/trailer/imgToPng.mjs <outDir> [NAME.IMG ...]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
import { ImgFile } from '../../src/formats/imgFile.js';
import { DFPalette } from '../../src/formats/dfPalette.js';

const arena2 = process.env.ARENA2_PATH;
if (!arena2) { console.error('set ARENA2_PATH'); process.exit(2); }
const [outDir, ...names] = process.argv.slice(2);
if (!outDir) { console.error('usage: imgToPng.mjs <outDir> [NAME.IMG ...]'); process.exit(2); }
const list = names.length ? names : ['TAMRIEL2.IMG', 'TMAP00I0.IMG', 'COMPASS.IMG'];
mkdirSync(outDir, { recursive: true });

const crc = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return (b) => { let c = 0xffffffff; for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }; })();
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type, 'ascii'), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
function encodePng(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy ? Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1) : raw.set(rgba.subarray(y * w * 4, (y + 1) * w * 4), y * (w * 4 + 1) + 1); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const written = [];
for (const name of list) {
  const img = new ImgFile();
  const bytes = new Uint8Array(readFileSync(join(arena2, name)));
  const palette = new DFPalette();
  const palName = (() => { const p = new ImgFile(); p._setBytes?.(bytes, name); return p.paletteName || 'ART_PAL.COL'; })();
  if (!palette.load(new Uint8Array(readFileSync(join(arena2, palName))), palName)) throw new Error(`${palName} did not load`);
  if (!img.load(bytes, name, palette)) throw new Error(`${name} did not load`);
  const bm = img.getDFBitmap(0, 0);
  if (!bm || !bm.data || !bm.width) throw new Error(`${name}: no bitmap`);
  const pal = bm.palette ?? palette;
  const rgba = new Uint8Array(bm.width * bm.height * 4);
  for (let i = 0; i < bm.width * bm.height; i++) { const k = bm.data[i]; rgba[i * 4] = pal.getRed(k); rgba[i * 4 + 1] = pal.getGreen(k); rgba[i * 4 + 2] = pal.getBlue(k); rgba[i * 4 + 3] = 255; }
  const out = join(outDir, name.replace(/\.IMG$/i, '.png'));
  writeFileSync(out, encodePng(bm.width, bm.height, rgba));
  written.push({ name, palette: palName, width: bm.width, height: bm.height, out });
}
console.log(JSON.stringify(written));
