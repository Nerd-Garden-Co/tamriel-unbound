// The world-pixel cache's store, kept by the terrain worker. Every failure (no IndexedDB, a refused open, a failed
// read or write, a full disk) is a miss or a skipped write, never an error: the world builds as it always did.
import { isMemo, memoBytes } from './natureMemo.js';
import { printOf } from './pixelCachePrint.js';

export const CACHE_FORMAT_VERSION = 1;
export const WORLD_CACHE_BUCKET = 'tuo-world-cache';
export const WORLD_CACHE_DB = 'tuo-world-cache';
export const WORLD_CACHE_CHANNEL = 'tuo-world-cache';
const RECORDS = 'records', META = 'meta', META_KEY = 'meta';
const MIB = 1024 * 1024;

export const WORLD_CACHE_TUNABLES = Object.freeze({
  desktopCapBytes: 512 * MIB,
  browserCapBytes: 256 * MIB,
  // the browser can evict a whole origin under disk pressure, so the cache stays a small share of it
  browserQuotaShare: 0.1,
  evictToShare: 0.9,
  quotaPanicToShare: 0.5,
  headroomFactor: 2,
  recordMaxBytes: MIB,
  readRaceMs: 30,
  readAheadRecords: 8,
  pendingRecords: 16,
  metaFlushMs: 2000,
});

const SAMPLES = 129 * 129, TILES = 128 * 128;

export function packRuns(u8) {
  if (!u8) return null;
  const out = [];
  for (let i = 0; i < u8.length;) {
    let j = i + 1;
    while (j < u8.length && u8[j] === u8[i] && j - i < 0xffff) j++;
    out.push(u8[i], j - i);
    i = j;
  }
  return Uint16Array.from(out);
}

export function unpackRuns(runs, length) {
  if (!runs) return null;
  const out = new Uint8Array(length);
  let at = 0;
  for (let k = 0; k + 1 < runs.length; k += 2) { out.fill(runs[k], at, at + runs[k + 1]); at += runs[k + 1]; }
  return at === length ? out : null;
}

const sumOf = (r) => printOf({ v: r.v, print: r.print, samples: r.samples, tilemap: r.tilemap, paths: r.paths, avg: r.avg, withRoads: r.withRoads, memo: r.memo });

export function makeRecord({ print, samples, tilemap, paths, avg, withRoads, memo }) {
  const r = { v: CACHE_FORMAT_VERSION, print, samples, tilemap, paths: packRuns(paths), avg, withRoads: !!withRoads, memo };
  r.bytes = samples.byteLength + tilemap.byteLength + (r.paths?.byteLength ?? 0) + memoBytes(memo) + 256;
  r.sum = sumOf(r);
  return r;
}

export function recordAnswers(r, print) {
  if (!r || r.v !== CACHE_FORMAT_VERSION || r.print !== print) return false;
  if (!(r.samples instanceof Float32Array) || r.samples.length !== SAMPLES || !(r.tilemap instanceof Uint8Array) || r.tilemap.length !== TILES) return false;
  if (r.paths !== null && !(r.paths instanceof Uint16Array && unpackRuns(r.paths, TILES))) return false;
  if (typeof r.avg !== 'number' || typeof r.withRoads !== 'boolean' || !isMemo(r.memo)) return false;
  return r.sum === sumOf(r);
}

const OPEN = (idb) => new Promise((resolve) => {
  try {
    const req = idb.open(WORLD_CACHE_DB, 1);
    req.onupgradeneeded = () => {
      for (const s of [RECORDS, META]) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
    req.onblocked = () => resolve(null);
  } catch { resolve(null); }
});

const asked = (req) => new Promise((resolve, reject) => { req.onsuccess = () => resolve(req.result ?? null); req.onerror = () => reject(req.error); });

// A bucket of its own where the browser has them: the browser may evict it alone, and uninstalling removes its folder
// alone, never the origin's shared IndexedDB folder (the player's screenshots live there). Elsewhere, a database.
export function idbBackend({ storageBuckets = globalThis.navigator?.storageBuckets, indexedDB = globalThis.indexedDB, storage = globalThis.navigator?.storage, quota = null } = {}) {
  let db = null, bucket = null;
  return {
    kind: null,
    async open() {
      let idb = null;
      if (storageBuckets?.open) {
        try {
          bucket = await storageBuckets.open(WORLD_CACHE_BUCKET, { persisted: false, durability: 'relaxed', ...(quota ? { quota } : {}) });
          idb = bucket.indexedDB ?? null;
          if (idb) this.kind = 'bucket';
        } catch { bucket = null; }
      }
      if (!idb && indexedDB) { idb = indexedDB; this.kind = 'database'; }
      db = idb ? await OPEN(idb) : null;
      if (!db) { this.kind = null; return false; }
      db.onversionchange = () => { db?.close(); db = null; };
      return true;
    },
    async read(store, key) {
      if (!db) return null;
      try { return await asked(db.transaction(store, 'readonly').objectStore(store).get(key)); } catch { return null; }
    },
    update(fn) {
      if (!db) return Promise.resolve('fail');
      return new Promise((resolve) => {
        let t;
        try { t = db.transaction([RECORDS, META], 'readwrite', { durability: 'relaxed' }); } catch { resolve('fail'); return; }
        t.oncomplete = () => resolve('ok');
        t.onabort = () => resolve(t.error?.name === 'QuotaExceededError' ? 'quota' : 'fail');
        const ops = {
          get: (store, key) => asked(t.objectStore(store).get(key)),
          put: (store, key, value) => { t.objectStore(store).put(value, key); },
          delete: (store, key) => { t.objectStore(store).delete(key); },
          clear: (store) => { t.objectStore(store).clear(); },
        };
        Promise.resolve().then(() => fn(ops)).catch(() => { try { t.abort(); } catch { resolve('fail'); } });
      });
    },
    async estimate() {
      try { return (await storage?.estimate?.()) ?? null; } catch { return null; }
    },
    close() { db?.close(); db = null; },
  };
}

export function memoryBackend({ estimate = null } = {}) {
  const stores = { [RECORDS]: new Map(), [META]: new Map() };
  const faults = [];
  let queue = Promise.resolve();
  return {
    kind: 'memory', stores, faults, opened: 0,
    async open() { this.opened++; return true; },
    async read(store, key) { return structuredClone(stores[store].get(key) ?? null); },
    update(fn) {
      const run = queue.then(() => this.apply(fn));
      queue = run.catch(() => 'fail');
      return run;
    },
    async apply(fn) {
      const fault = faults.shift();
      if (fault === 'fail' || fault === 'quota') return fault;
      const staged = { [RECORDS]: new Map(stores[RECORDS]), [META]: new Map(stores[META]) };
      try {
        await fn({
          get: async (store, key) => structuredClone(staged[store].get(key) ?? null),
          put: (store, key, value) => { staged[store].set(key, structuredClone(value)); },
          delete: (store, key) => { staged[store].delete(key); },
          clear: (store) => { staged[store].clear(); },
        });
      } catch { return 'fail'; }
      stores[RECORDS] = staged[RECORDS]; stores[META] = staged[META];
      return 'ok';
    },
    async estimate() { return estimate; },
    close() { /* nothing held */ },
  };
}

const metaOf = (v, tag) => (v && v.v === CACHE_FORMAT_VERSION && v.tag === tag && Array.isArray(v.slots)
  && v.bytes instanceof Uint32Array && v.used instanceof Float64Array && v.p32 instanceof Uint32Array
  && v.slots.length === v.bytes.length && v.bytes.length === v.used.length && v.used.length === v.p32.length ? v : null);

function tableOf(meta) {
  const t = new Map();
  if (meta) meta.slots.forEach((s, i) => t.set(s, { bytes: meta.bytes[i], used: meta.used[i], p32: meta.p32[i] }));
  return t;
}

function packMeta(tag, counter, table) {
  const slots = [...table.keys()], e = [...table.values()];
  return { v: CACHE_FORMAT_VERSION, tag, counter, slots, bytes: Uint32Array.from(e, (x) => x.bytes), used: Float64Array.from(e, (x) => x.used), p32: Uint32Array.from(e, (x) => x.p32) };
}

const totalOf = (table) => { let n = 0; for (const e of table.values()) n += e.bytes; return n; };

export function capFor({ desktop, estimate, tunables = WORLD_CACHE_TUNABLES }) {
  if (desktop) return tunables.desktopCapBytes;
  let cap = tunables.browserCapBytes;
  if (estimate?.quota > 0) cap = Math.min(cap, tunables.browserQuotaShare * estimate.quota, tunables.browserQuotaShare * Math.max(0, estimate.quota - (estimate.usage ?? 0)));
  return Math.floor(cap);
}

// A flush that never comes keeps no process alive for it: the table is flushed again with the next write.
const quietTimer = (fn, ms) => { const t = setTimeout(fn, ms); t?.unref?.(); return t; };

export function createWorldCacheStore({ backend, tag, desktop = false, tunables = WORLD_CACHE_TUNABLES, setTimer = quietTimer }) {
  let table = new Map(), counter = 0, ready = false, writes = true, cap = desktop ? tunables.desktopCapBytes : tunables.browserCapBytes;
  let touched = new Map(), flushing = null, flushDue = false, readyP = null;
  const st = { open: false, kind: null, wiped: 0, reads: 0, readFails: 0, writes: 0, written: 0, skipped: { big: 0, off: 0, fail: 0, quota: 0 }, evicted: 0 };

  // Every write re-reads the table inside its own transaction, so a second tab's records are counted and evicted by
  // the same law rather than overwritten out of the table.
  async function commit(ops, sent, change) {
    const stored = metaOf(await ops.get(META, META_KEY), tag);
    const merged = tableOf(stored);
    counter = Math.max(counter, stored?.counter ?? 0);
    for (const [s, e] of sent) if (merged.has(s)) merged.get(s).used = Math.max(merged.get(s).used, e.used);
    change?.(merged);
    ops.put(META, META_KEY, packMeta(tag, counter, merged));
    return merged;
  }

  function evict(ops, merged, keep, limit) {
    let sum = totalOf(merged);
    if (sum <= limit) return;
    const order = [...merged.entries()].filter(([s]) => s !== keep).sort((a, b) => a[1].used - b[1].used);
    for (const [s, e] of order) {
      if (sum <= limit) break;
      merged.delete(s); ops.delete(RECORDS, s); sum -= e.bytes; st.evicted++;
    }
  }

  async function update(change) {
    const sent = touched;
    touched = new Map();
    let merged = null;
    const r = await backend.update(async (ops) => { merged = await commit(ops, sent, change ? (m) => change(ops, m) : null); });
    if (r === 'ok' && merged) {
      for (const [s, e] of touched) if (merged.has(s)) merged.get(s).used = Math.max(merged.get(s).used, e.used);
      table = merged;
    } else for (const [s, e] of sent) if (!touched.has(s)) touched.set(s, e);
    return r;
  }

  const store = {
    get ready() { return ready; },
    get cap() { return cap; },
    open() {
      readyP ??= (async () => {
        if (!(await backend.open())) return false;
        st.kind = backend.kind;
        const stored = await backend.read(META, META_KEY);
        if (!metaOf(stored, tag)) {
          const r = await backend.update((ops) => { ops.clear(RECORDS); ops.clear(META); ops.put(META, META_KEY, packMeta(tag, 0, new Map())); });
          if (r !== 'ok') return false;
          if (stored) st.wiped++;
        } else { table = tableOf(stored); counter = stored.counter; }
        const est = await backend.estimate();
        cap = desktop ? tunables.desktopCapBytes : capFor({ desktop, estimate: est, tunables });
        if (est?.quota > 0 && est.quota - (est.usage ?? 0) < tunables.headroomFactor * cap) writes = false;
        ready = st.open = true;
        return true;
      })();
      return readyP;
    },
    // Answered from memory alone: a slot the table does not name, or names for another print, costs no disk read.
    known(slot, p32) { return ready && table.get(slot)?.p32 === p32; },
    has(slot) { return ready && table.has(slot); },
    async raw(slot) {
      if (!ready) return null;
      st.reads++;
      return backend.read(RECORDS, slot);
    },
    refuse(slot) {
      st.readFails++;
      if (!table.has(slot)) return;
      table.delete(slot);
      void update((ops, m) => { m.delete(slot); ops.delete(RECORDS, slot); });
    },
    touch(slot) {
      const e = table.get(slot);
      if (!e) return;
      e.used = ++counter;
      touched.set(slot, { used: e.used });
      if (!flushDue) { flushDue = true; setTimer(() => { flushDue = false; void store.flush(); }, tunables.metaFlushMs); }
    },
    async flush() {
      if (!ready || !touched.size) return;
      await (flushing ??= update(null).finally(() => { flushing = null; }));
    },
    async write(slot, record, p32) {
      if (!ready && readyP) await readyP;
      if (!ready || !writes) { st.skipped.off++; return false; }
      if (record.bytes > tunables.recordMaxBytes) { st.skipped.big++; return false; }
      const r = await update((ops, m) => {
        ops.put(RECORDS, slot, record);
        m.set(slot, { bytes: record.bytes, used: ++counter, p32 });
        if (totalOf(m) > cap) evict(ops, m, slot, cap * tunables.evictToShare);
      });
      if (r === 'ok') { st.writes++; st.written += record.bytes; return true; }
      if (r === 'quota') {
        st.skipped.quota++;
        writes = false;
        await update((ops, m) => evict(ops, m, null, cap * tunables.quotaPanicToShare));
        return false;
      }
      st.skipped.fail++;
      return false;
    },
    async clear() {
      table = new Map(); touched = new Map(); counter = 0;
      if (!ready) return false;
      return (await backend.update((ops) => { ops.clear(RECORDS); ops.clear(META); ops.put(META, META_KEY, packMeta(tag, 0, new Map())); })) === 'ok';
    },
    close() { ready = false; backend.close(); },
    stats() { return { ...st, skipped: { ...st.skipped }, slots: table.size, bytes: totalOf(table), cap, writesOn: writes }; },
  };
  return store;
}

const settle = (p, ms) => {
  let timer = null;
  return Promise.race([p, new Promise((r) => { timer = setTimeout(() => r(false), ms); })]).finally(() => clearTimeout(timer));
};

// The settings button, File > Clear World Cache and an ARENA2 re-pick: every worker holding the store lets go of it
// first (a database a worker holds open cannot be deleted), then the bucket and the database go.
export async function clearWorldCache({ storageBuckets = globalThis.navigator?.storageBuckets, indexedDB = globalThis.indexedDB, channel = globalThis.BroadcastChannel ? new globalThis.BroadcastChannel(WORLD_CACHE_CHANNEL) : null, waitMs = 5000 } = {}) {
  channel?.postMessage('clear');
  let ok = true;
  if (storageBuckets?.delete) {
    try { await settle(storageBuckets.delete(WORLD_CACHE_BUCKET), waitMs); } catch { ok = false; }
  }
  if (indexedDB?.deleteDatabase) {
    ok = (await settle(new Promise((resolve) => {
      try {
        const req = indexedDB.deleteDatabase(WORLD_CACHE_DB);
        req.onsuccess = () => resolve(true);
        req.onerror = () => resolve(false);
      } catch { resolve(false); }
    }), waitMs)) && ok;
  }
  channel?.postMessage('cleared');
  channel?.close();
  return ok;
}

export async function worldCacheSize({ storageBuckets = globalThis.navigator?.storageBuckets } = {}) {
  try {
    if (!storageBuckets?.keys) return null;
    if (!(await storageBuckets.keys()).includes(WORLD_CACHE_BUCKET)) return 0;
    return (await (await storageBuckets.open(WORLD_CACHE_BUCKET)).estimate())?.usage ?? null;
  } catch { return null; }
}
