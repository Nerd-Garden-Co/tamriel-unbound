// A record answers a job only when everything that shapes the pixel is what it was: the worker's world (W), the job as
// it crosses (J) and the main thread's nature inputs (M). Two 32-bit FNV-1a lanes per print keep an unlucky collision,
// which would stand stale ground, out of reach.

const SEED_A = 0x811c9dc5, SEED_B = 0x050c5d1f, PRIME = 0x01000193;

class Fnv {
  constructor() { this.a = SEED_A; this.b = SEED_B; }
  byte(v) { this.a = Math.imul(this.a ^ (v & 0xff), PRIME) >>> 0; this.b = Math.imul(this.b ^ (v & 0xff), PRIME) >>> 0; }
  bytes(u8) { let a = this.a, b = this.b; for (let i = 0; i < u8.length; i++) { a = Math.imul(a ^ u8[i], PRIME) >>> 0; b = Math.imul(b ^ u8[i], PRIME) >>> 0; } this.a = a; this.b = b; }
  text(s) { for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); this.byte(c); this.byte(c >> 8); } this.byte(0xff); }
  hex() { return this.a.toString(16).padStart(8, '0') + this.b.toString(16).padStart(8, '0'); }
}

function walk(h, v, skip) {
  if (v === null) { h.text('Z'); return; }
  if (v === undefined) { h.text('U'); return; }
  if (ArrayBuffer.isView(v)) { h.text(`T${v.constructor.name}:${v.length}`); h.bytes(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)); return; }
  if (v instanceof ArrayBuffer) { h.text(`R${v.byteLength}`); h.bytes(new Uint8Array(v)); return; }
  if (Array.isArray(v)) { h.text(`A${v.length}`); for (const x of v) walk(h, x, null); return; }
  // Object.keys of these is empty, so without an arm a key input carried as one would never move the print.
  if (v instanceof Map) { h.text(`M${v.size}`); for (const [k, x] of v) { walk(h, k, null); walk(h, x, null); } return; }
  if (v instanceof Set) { h.text(`S${v.size}`); for (const x of v) walk(h, x, null); return; }
  if (v instanceof Date) { h.text(`D${v.getTime()}`); return; }
  switch (typeof v) {
    case 'object': {
      const keys = Object.keys(v).filter((k) => !skip?.has(k)).sort();
      h.text(`O${keys.length}`);
      for (const k of keys) { h.text(k); walk(h, v[k], null); }
      return;
    }
    case 'number': h.text(`N${Object.is(v, -0) ? '-0' : String(v)}`); return;
    case 'boolean': h.text(v ? 'B1' : 'B0'); return;
    case 'string': h.text(`S${v}`); return;
    default: h.text(`?${typeof v}`);
  }
}

export function printOf(value, skip = null) {
  const h = new Fnv();
  walk(h, value, skip);
  return h.hex();
}

// The stride is not in J: a record keeps the pixel's samples, and a hit lays the grid at the job's own stride, so one
// record answers the pixel in every ring.
const NOT_IN_JOB = new Set(['t', 'cache', 'stride']);
export const jobPrint = (job) => printOf(job, NOT_IN_JOB);

// WOODS.WLD is 26 MB: hashed whole it would hold the worker's jobs for a tenth of a second, so it is hashed a slice at
// a time with the jobs answered between.
export async function bytesPrintAsync(u8, { chunk = 1 << 20, pause = () => new Promise((r) => setTimeout(r, 0)) } = {}) {
  const h = new Fnv();
  h.text(`T${u8.constructor.name}:${u8.length}`);
  for (let i = 0; i < u8.length; i += chunk) {
    h.bytes(u8.subarray(i, Math.min(u8.length, i + chunk)));
    if (i + chunk < u8.length) await pause();
  }
  return h.hex();
}

export const worldPrint = ({ woods, tamriel, ether, roads, sites, climates, trace, fit }) =>
  printOf({ woods, tamriel: !!tamriel, ether: !!ether, roads: roads ?? null, sites: sites ?? null, climates: climates ?? null, trace: trace ?? null, fit: fit ?? null });

export const mainPrint = (inputs) => printOf(inputs);

export const fullPrint = (w, j, m) => `w${w}.j${j}.m${m}`;

export function print32(print) {
  const h = new Fnv();
  h.text(print);
  return h.a;
}
