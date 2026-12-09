// Read at the frame foot, the one place a canvas with preserveDrawingBuffer:false is readable.
// Under the fixed clock a frame is drawn only on a step, so a one-off capture owes one; the per-frame lane reads every foot.

import { clockHeld, oweFrames } from '../../systems/directorClock.js';
import { fail } from './errors.js';

/** Frames the per-frame ring keeps before the oldest is dropped (a studio reading late loses nothing in a burst). */
export const RING_KEEP = 8;

const toBase64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return globalThis.btoa(s); };

export function createCapture(ctx) {
  const h = ctx.host;
  const canvas = h.canvas;
  const readRgba = () => {
    const gl = h.renderer?.gl;
    if (!gl) fail('E_UNSUPPORTED', 'no GL context to read', { fix: 'format: "png"' });
    const w = gl.drawingBufferWidth, hh = gl.drawingBufferHeight;
    const buf = new Uint8Array(w * hh * 4);
    gl.readPixels(0, 0, w, hh, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    const row = w * 4, out = new Uint8Array(buf.length);
    for (let y = 0; y < hh; y++) out.set(buf.subarray(y * row, (y + 1) * row), (hh - 1 - y) * row);
    return { width: w, height: hh, bytes: out };
  };
  const readPng = () => new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? blob.arrayBuffer().then((ab) => resolve({ width: canvas.width, height: canvas.height, bytes: new Uint8Array(ab) })) : reject(new Error('the canvas gave no image'))), 'image/png'));
  const read = (format) => (format === 'rgba' ? Promise.resolve(readRgba()) : readPng());
  const pack = async (frame, format, p) => { const r = await p; return { frame, format, width: r.width, height: r.height, data: toBase64(r.bytes) }; };
  let lane = null;
  let captured = 0;
  const ring = [];
  const oneOff = [];
  ctx.clock.onFoot((frame) => {
    const take = oneOff.splice(0);
    for (const { format, resolve, reject } of take) pack(frame, format, read(format)).then(resolve, reject);
    if (lane) {
      captured++;
      const p = pack(frame, lane.format, read(lane.format));
      ring.push(p);
      while (ring.length > lane.keep) ring.shift();
      p.then((r) => ctx.emit('capture', { frame, width: r.width, height: r.height })).catch((e) => console.warn('[director] capture failed:', e?.message ?? e));
    }
  });
  return {
    commands: {
      'capture.frame': ({ format }) => new Promise((resolve, reject) => { oneOff.push({ format, resolve, reject }); if (clockHeld()) oweFrames(1); }),
      'capture.start': ({ fps, width, height, format, keep }) => {
        if ((width != null && width !== canvas.width) || (height != null && height !== canvas.height)) fail('E_RANGE', `the canvas is ${canvas.width}x${canvas.height}`, { fix: 'resize the window to the size wanted (the capture is the canvas size)' });
        lane = { fps, format, keep: keep ?? RING_KEEP }; captured = 0; ring.length = 0;
        return { width: canvas.width, height: canvas.height, fps, format };
      },
      'capture.last': async () => ({ frames: await Promise.all(ring.splice(0)) }),
      'capture.stop': () => { const n = captured; lane = null; return { captured: n }; },
      'capture.status': () => ({ on: !!lane, width: canvas.width, height: canvas.height, captured, pending: ring.length, format: lane?.format ?? null }),
    },
  };
}
