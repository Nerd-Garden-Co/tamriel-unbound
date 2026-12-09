// A wild pixel's nature layout as its first build kept it: every flat that passed the gate, rock and roadside tests,
// in the order the build laid them, and the low-poly trees' fitted scales. A cache hit replays it instead of running
// those tests again; the season is applied at replay, never stored, so a season's rebuild replays the same memo.
import { isTreeRecord } from './terrainNature.js';
import { TERRAIN_SIZE } from './terrainSampler.js';
import { WORLD_MAP_TILE_DIM } from './terrainTiles.js';

export const MEMO_VERSION = 1;
const TILE_M = TERRAIN_SIZE / WORLD_MAP_TILE_DIM;
// base 0: the pixel's own climate. The build names its own flats' archive once, before the job, and a border flat's at
// the loop - a season that turns between the two must replay exactly as the build saw it.
const OWN = 0;

// DFU's scatter stands a flat on the tile lattice, so its x and z are a tile index times TILE_M; stored as the index
// they cost two bytes, multiplied back they are the same doubles. The woods stand off the lattice and keep their own.
const latticeIndex = (v) => {
  const i = Math.round(v / TILE_M);
  return i >= 0 && i < WORLD_MAP_TILE_DIM && i * TILE_M === v ? i : -1;
};

export function natureRecorder() {
  const base = [], record = [], x = [], y = [], z = [], wood = [], lpt = [];
  let anyWood = false;
  return {
    add(flatBase, flatRecord, fx, fy, fz, flatWood) {
      base.push(flatBase ?? OWN);
      record.push(flatRecord); x.push(fx); y.push(fy); z.push(fz);
      wood.push(flatWood);
      if (flatWood !== undefined) anyWood = true;
    },
    lpt(groupBase, groupRecord, key, crown, scales, fit, wild) {
      lpt.push({ base: groupBase, record: groupRecord, key, crown, scales: scales.slice(), fit: fit ? fit.slice() : null, wild: wild.slice() });
    },
    seal({ vergeOff, count }) {
      return packMemo({ base, record, x, y, z, wood: anyWood ? wood : null, lpt, vergeOff, count });
    },
  };
}

function packMemo({ base, record, x, y, z, wood, lpt, vergeOff, count }) {
  const n = base.length;
  const lattice = new Uint8Array((n + 7) >> 3), tile = [], off = [];
  for (let i = 0; i < n; i++) {
    const tx = latticeIndex(x[i]), tz = latticeIndex(z[i]);
    if (tx >= 0 && tz >= 0) { lattice[i >> 3] |= 1 << (i & 7); tile.push(tz * WORLD_MAP_TILE_DIM + tx); } else off.push(x[i], z[i]);
  }
  let at = 0;
  const groups = lpt.map((g) => { const d = { base: g.base, record: g.record, key: g.key, crown: g.crown, at, len: g.scales.length, fit: !!g.fit }; at += g.scales.length; return d; });
  const scales = new Float32Array(at), fit = new Float32Array(at), wild = new Uint8Array(at);
  lpt.forEach((g, k) => { const o = groups[k].at; scales.set(g.scales, o); if (g.fit) fit.set(g.fit, o); wild.set(g.wild, o); });
  return {
    v: MEMO_VERSION, n, count, vergeOff,
    base: Uint16Array.from(base), record: Uint8Array.from(record), y: Float64Array.from(y),
    lattice, tile: Uint16Array.from(tile), xz: Float64Array.from(off),
    wood: wood ? Float64Array.from(wood, (w) => (w === undefined ? NaN : w)) : null,
    lptGroups: groups, lptScales: scales, lptFit: fit, lptWild: wild,
  };
}

export function memoBuffers(m) {
  const out = [m.base, m.record, m.y, m.lattice, m.tile, m.xz, m.lptScales, m.lptFit, m.lptWild].map((a) => a.buffer);
  if (m.wood) out.push(m.wood.buffer);
  return out;
}

export function memoBytes(m) {
  return memoBuffers(m).reduce((s, b) => s + b.byteLength, 0) + 64 * (m.lptGroups.length + 1);
}

export function isMemo(m) {
  return !!m && m.v === MEMO_VERSION && m.base instanceof Uint16Array && m.record instanceof Uint8Array && m.y instanceof Float64Array
    && m.base.length === m.n && m.record.length === m.n && m.y.length === m.n && m.lattice instanceof Uint8Array && m.lattice.length === (m.n + 7) >> 3
    && m.tile instanceof Uint16Array && m.xz instanceof Float64Array && m.tile.length * 2 + m.xz.length === 2 * m.n
    && (m.wood === null || (m.wood instanceof Float64Array && m.wood.length === m.n)) && Array.isArray(m.lptGroups)
    && m.lptScales instanceof Float32Array && m.lptFit instanceof Float32Array && m.lptWild instanceof Uint8Array;
}

export function sameMemo(a, b) {
  if (!isMemo(a) || !isMemo(b) || a.n !== b.n || a.count !== b.count || a.vergeOff !== b.vergeOff) return false;
  for (const k of ['base', 'record', 'y', 'lattice', 'tile', 'xz', 'wood', 'lptScales', 'lptFit', 'lptWild']) if (!sameBytes(a[k], b[k])) return false;
  return JSON.stringify(a.lptGroups) === JSON.stringify(b.lptGroups);
}

export function sameBytes(p, q) {
  if (p === q) return true;
  if (!p || !q || p.byteLength !== q.byteLength) return false;
  const u = new Uint8Array(p.buffer, p.byteOffset, p.byteLength), w = new Uint8Array(q.buffer, q.byteOffset, q.byteLength);
  for (let i = 0; i < u.length; i++) if (u[i] !== w[i]) return false;
  return true;
}

// Every one of these flats already passed the gate, rock and roadside tests: a hit lays them without asking again.
export function replayNature(m, { ownBase, natureArchive, season, getNatureArchive, addFlat, lowPolyTrees, wildFlats, pixelTrees, borderNature }) {
  let t = 0, o = 0;
  for (let i = 0; i < m.n; i++) {
    let x, z;
    if (m.lattice[i >> 3] & (1 << (i & 7))) { const k = m.tile[t++]; x = (k % WORLD_MAP_TILE_DIM) * TILE_M; z = Math.floor(k / WORLD_MAP_TILE_DIM) * TILE_M; } else { x = m.xz[o++]; z = m.xz[o++]; }
    const y = m.y[i], record = m.record[i], own = m.base[i] === OWN;
    const base = own ? ownBase : m.base[i], archive = own ? natureArchive : getNatureArchive(base, season);
    if (archive !== natureArchive) borderNature.set(archive, base);
    const at = addFlat(archive, record, x, y, z);
    if (lowPolyTrees) wildFlats.add(`${archive}_${record}#${at}`);
    if (isTreeRecord(base, record)) {
      const w = m.wood ? m.wood[i] : NaN;
      pixelTrees.push({ id: pixelTrees.length, group: `${archive}_${record}`, i: at, x, y, z, wood: Number.isNaN(w) ? 0 : w, base, archive });
    }
  }
  return m.vergeOff;
}

// A group's fitted scales are the record's only for the very tree they were fitted for: its prototype, its crown and
// its count. Anything else, and the build fits it as on a miss.
export function lptKept(m, base, record, key, crown, len) {
  const g = m.lptGroups.find((d) => d.base === base && d.record === record);
  if (!g || g.key !== key || g.crown !== crown || g.len !== len) return null;
  return {
    into(scales, fit, wild) {
      scales.set(m.lptScales.subarray(g.at, g.at + len));
      wild.set(m.lptWild.subarray(g.at, g.at + len));
      if (fit) fit.set(m.lptFit.subarray(g.at, g.at + len));
    },
    fitted: g.fit,
  };
}
