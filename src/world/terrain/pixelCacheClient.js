import { BUILD_TAG } from '../../buildTag.js';
import { boxNearGate, WOD_FLAT_GATE_CLEAR_M } from '../gate/gateClearance.js';
import { TERRAIN_SIZE } from './terrainSampler.js';
import { lptKept, memoBuffers, natureRecorder, replayNature, sameBytes } from './natureMemo.js';
import { mainPrint } from './pixelCachePrint.js';
import { WORLD_CACHE_TUNABLES } from './pixelCacheStore.js';
import { pageParam } from '../../systems/pageQuery.js';

// Off unless asked: `?worldcache=on`, or `?worldcache=verify` (every hit also built live and compared). The desktop
// app takes the same query on its dagger:// page.
export function worldCacheDoor(search) {
  const v = pageParam('worldcache', search);
  return { on: v === 'on' || v === 'verify', verify: v === 'verify' };
}

// A dev server serves whatever tag was last stamped, so a code change there would wipe nothing: a dev page keeps a tag
// of its own, and starts cold on every load.
let devTag = null;
export function worldCacheTag({ dev = !!import.meta.env?.DEV, tag = BUILD_TAG } = {}) {
  if (!dev && tag && tag !== 'unknown') return tag;
  return (devTag ??= `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);
}

const slotOf = (p) => `${p.px},${p.py}`;

// Everything on this thread a wild pixel's terrain and nature layout reads: the switches the world read at its mount
// (and the kill doors behind them), the climate that names the nature, and the roadside widths of its pictures.
export async function wildCacheAsk({ px, py, dfLocation, wodPicks, gateClear, climate, natureBorder, verges, halfWidthsOf, lowPolyTrees, forests, ecotones, landform, waterOn }) {
  if (dfLocation || wodPicks || boxNearGate(gateClear, px, py, 0, 0, TERRAIN_SIZE, TERRAIN_SIZE, WOD_FLAT_GATE_CLEAR_M)) return null;
  const archives = [...new Set([climate.natureArchive, ...(natureBorder?.nature ?? [])])].sort((a, b) => a - b);
  const halfWidths = verges ? await Promise.all(archives.map((a) => halfWidthsOf(a))) : null;
  return {
    mprint: mainPrint({
      natureArchive: climate.natureArchive, climateType: climate.climateType, archives, halfWidths,
      verges: !!verges, lowPolyTrees: !!lowPolyTrees, forests: !!forests, ecotones: !!ecotones, landform: !!landform, waterOn: !!waterOn,
    }),
  };
}

// A low-poly group a hit would take from the memo must hold exactly what the live fit laid.
function verifyMemo(fresh, stored) {
  const what = [];
  for (const k of ['n', 'count', 'vergeOff']) if (fresh[k] !== stored[k]) what.push(k);
  for (const k of ['base', 'record', 'y', 'lattice', 'tile', 'xz', 'wood']) if (!sameBytes(fresh[k], stored[k])) what.push(k);
  for (const g of fresh.lptGroups) {
    const kept = lptKept(stored, g.base, g.record, g.key, g.crown, g.len);
    if (!kept) continue;
    const scales = new Float32Array(g.len), fit = new Float32Array(g.len), wild = new Uint8Array(g.len);
    kept.into(scales, g.fit ? fit : null, wild);
    const at = (a) => a.subarray(g.at, g.at + g.len);
    if (!sameBytes(scales, at(fresh.lptScales)) || !sameBytes(wild, at(fresh.lptWild)) || (g.fit && !sameBytes(fit, at(fresh.lptFit)))) what.push(`lpt ${g.base}_${g.record}`);
  }
  return what;
}

class WorldCacheBuild {
  constructor(link, c) {
    this.link = link;
    this.slot = c.slot;
    this.verify = !!c.verify;
    this.hit = !!c.hit && !this.verify;
    this.memo = c.memo ?? null;
    this.rec = this.hit ? null : natureRecorder();
  }
  record(base, record, x, y, z, wood) { this.rec?.add(base, record, x, y, z, wood); }
  lptFor(base, record, key, crown, len) {
    const kept = this.hit ? lptKept(this.memo, base, record, key, crown, len) : null;
    if (kept) this.link.counts.lptReused++;
    return kept;
  }
  lpt(base, record, key, crown, scales, fit, wild) { this.rec?.lpt(base, record, key, crown, scales, fit, wild); }
  laid(ctx) {
    if (!this.hit) return ctx.vergeOff;
    this.link.counts.replays++;
    return replayNature(this.memo, ctx);
  }
  publish(wanted, count, vergeOff) {
    if (this.hit || !this.slot) return;
    const memo = this.rec.seal({ vergeOff, count });
    if (this.verify) {
      const what = verifyMemo(memo, this.memo);
      if (what.length) { this.link.counts.memoMismatches++; console.error(`[worldcache] verify: pixel ${this.slot} - the nature memo differs from the live layout (${what.join(', ')})`); }
      return;
    }
    if (wanted) this.link.keep(this.slot, memo); else this.link.drop(this.slot);
  }
}

export class WorldCacheLink {
  constructor(worker, { verify = false, tag = worldCacheTag(), desktop = !!globalThis.daggerShell, tunables = WORLD_CACHE_TUNABLES } = {}) {
    this._worker = worker;
    this._tunables = tunables;
    this._queue = null;
    this._asks = new Map();
    this._id = 0;
    this.verify = verify;
    this.counts = { replays: 0, lptReused: 0, memoMismatches: 0, verifyMismatches: 0, kept: 0, dropped: 0 };
    worker.postMessage({ t: 'cache-law', on: true, verify, tag, desktop });
  }

  // A teleport's grid is built nearest first, so its next records are read before their jobs come and a hit waits on
  // no disk.
  readAhead(queue) {
    this._queue = queue;
    this._worker.postMessage({ t: 'cache-ahead', reset: true, slots: queue.slice(0, this._tunables.readAheadRecords).map(slotOf) });
  }

  hint() {
    const next = this._queue?.[this._tunables.readAheadRecords - 1];
    if (next) this._worker.postMessage({ t: 'cache-ahead', slots: [slotOf(next)] });
  }

  build(c) { return new WorldCacheBuild(this, c); }

  keep(slot, memo) { this.counts.kept++; this._worker.postMessage({ t: 'cache-keep', slot, memo }, memoBuffers(memo)); }
  drop(slot) { this.counts.dropped++; this._worker.postMessage({ t: 'cache-drop', slot }); }

  _ask(t) {
    const id = ++this._id;
    return new Promise((resolve) => { this._asks.set(id, resolve); this._worker.postMessage({ t, id }); });
  }

  async stats() { return { ...(await this._ask('cache-stats')), main: { ...this.counts } }; }
  clear() { return this._ask('cache-clear'); }

  message(m) {
    if (m.t === 'cache-verify') { this.counts.verifyMismatches++; console.error(`[worldcache] verify: pixel ${m.slot} - the record differs from the live kernel (${(m.what ?? []).join(', ')})`); return; }
    const done = this._asks.get(m.id);
    if (!done) return;
    this._asks.delete(m.id);
    done(m.t === 'cache-stats' ? m.stats : true);
  }
}
