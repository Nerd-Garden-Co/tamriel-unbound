// The terrain worker's half of the world-pixel cache. Jobs are answered in the order they came, as the client's FIFO
// needs, through one promise chain; a hit lays the grid again from the record's samples and runs no kernel.
import { convertTilemap } from './terrainSurface.js';
import { packNatureFlats } from './packNature.js';
import { isMemo, memoBuffers, sameBytes } from './natureMemo.js';
import { bytesPrintAsync, fullPrint, jobPrint, print32, worldPrint } from './pixelCachePrint.js';
import { createWorldCacheStore, idbBackend, makeRecord, recordAnswers, unpackRuns, WORLD_CACHE_CHANNEL, WORLD_CACHE_TUNABLES } from './pixelCacheStore.js';
const TILES = 128 * 128;
const LATE = Symbol('late');

const spentNature = (count) => ({ packed: 1, count, record: new Uint8Array(0), x: new Float64Array(0), y: new Float64Array(0), z: new Float64Array(0), archive: null, wood: null });

// Only a pixel with nothing of a place on it is cached: no location and no World of Daggerfall site.
const cacheable = (m) => !!m.cache && typeof m.cache.mprint === 'string' && !m.hasLocation && !m.wod && !m.locationRect;

function differences(hit, live) {
  const out = [];
  for (const k of ['samples', 'tilemap', 'positions', 'normals', 'tilemapBytes', 'paths']) if (!sameBytes(hit[k], live[k])) out.push(k);
  for (const k of ['depths', 'sheetDepths', 'positions', 'normals']) if (!sameBytes(hit.bed?.[k], live.bed?.[k])) out.push(`bed.${k}`);
  if (!sameBytes(hit.bed?.halo?.bits, live.bed?.halo?.bits)) out.push('bed.halo');
  for (const k of ['avg', 'withRoads', 'wodAverages', 'beach']) if (!Object.is(hit[k], live[k])) out.push(k);
  return out;
}

export function createWorkerCache({
  law, world, kernel, restride, post, replyTransfer,
  makeBackend = () => idbBackend(), tunables = WORLD_CACHE_TUNABLES, now = () => globalThis.performance?.now?.() ?? Date.now(),
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)), channel = globalThis.BroadcastChannel ? new globalThis.BroadcastChannel(WORLD_CACHE_CHANNEL) : null,
}) {
  const newStore = () => createWorldCacheStore({ backend: makeBackend(), tag: law.tag, desktop: !!law.desktop, tunables });
  let store = newStore();
  void store.open();
  let chain = Promise.resolve();
  const ahead = new Map(), pending = new Map(), writing = new Map(), readMs = [];
  const st = { asked: 0, hits: 0, misses: 0, late: 0, refused: 0, kept: 0, keepLost: 0, roadless: 0, verifyMismatches: 0, worldUnready: 0 };

  const woods = { bytes: null, hex: null };
  let wKey = null, wHex = null;
  function hashWoods(bytes) {
    if (!bytes || woods.bytes === bytes) return;
    woods.bytes = bytes; woods.hex = null;
    void bytesPrintAsync(bytes, { pause: () => sleep(0) }).then((hex) => { if (woods.bytes === bytes) woods.hex = hex; });
  }
  // W: what the worker's own kernel stands on. The woods are hashed in slices off the jobs' way; until they are, no job
  // is looked up or kept, and the world builds exactly as it would with the cache off.
  function worldHex() {
    const w = world();
    hashWoods(w.woodsBytes);
    if (!woods.hex) return null;
    const key = [woods.hex, w.tamriel, w.ether, w.roads, w.sites, w.climates, w.trace, w.fit];
    if (wKey && key.every((v, i) => v === wKey[i])) return wHex;
    wKey = key;
    wHex = worldPrint({ ...w, woods: woods.hex });
    return wHex;
  }
  hashWoods(world().woodsBytes);

  function askOf(m) {
    const w = worldHex();
    if (!w) { st.worldUnready++; return null; }
    const print = fullPrint(w, jobPrint(m), m.cache.mprint);
    return { slot: `${m.px},${m.py}`, print, p32: print32(print) };
  }

  // A pixel built again before its record reached the disk (a re-skin, the roads' sweep, a turn back) takes the record
  // being written: a copy, since a hit's arrays leave by transfer.
  async function lookup(ask) {
    const early = ahead.get(ask.slot);
    ahead.delete(ask.slot);
    const fresh = writing.get(ask.slot);
    if (fresh && recordAnswers(fresh, ask.print)) return structuredClone(fresh);
    if (!store.known(ask.slot, ask.p32)) return null;
    const t0 = now();
    const rec = await Promise.race([early ?? store.raw(ask.slot), sleep(tunables.readRaceMs).then(() => LATE)]);
    if (rec === LATE) { st.late++; return null; }
    readMs.push(now() - t0);
    if (readMs.length > 512) readMs.splice(0, 256);
    if (!recordAnswers(rec, ask.print)) { st.refused++; store.refuse(ask.slot); return null; }
    return rec;
  }

  function remember(ask, out) {
    pending.delete(ask.slot);
    pending.set(ask.slot, { print: ask.print, p32: ask.p32, samples: out.samples.slice(), tilemap: out.tilemap.slice(), paths: out.paths ? out.paths.slice() : null, avg: out.avg, withRoads: out.withRoads });
    while (pending.size > tunables.pendingRecords) pending.delete(pending.keys().next().value);
  }

  function hit(m, ask, rec) {
    const tilemapBytes = convertTilemap(rec.tilemap);
    const grid = restride(m, rec.samples, tilemapBytes);
    let out = {
      samples: rec.samples, tilemap: rec.tilemap, positions: grid.positions, normals: grid.normals, bed: grid.bed, tilemapBytes,
      avg: rec.avg, nature: spentNature(rec.memo.count), paths: unpackRuns(rec.paths, TILES), withRoads: rec.withRoads, wodAverages: null, beach: null,
    };
    if (law.verify) {
      const live = kernel(m);
      const what = differences(out, live);
      if (what.length) { st.verifyMismatches++; post({ t: 'cache-verify', slot: ask.slot, what }); }
      live.nature = packNatureFlats(live.nature);
      out = live;
    }
    st.hits++;
    store.touch(ask.slot);
    post({ t: 'done', ...out, cache: { hit: true, verify: !!law.verify, slot: ask.slot, memo: rec.memo } }, [...replyTransfer(out), ...memoBuffers(rec.memo)]);
  }

  function miss(m, ask) {
    const out = kernel(m);
    if (ask) remember(ask, out);
    out.nature = packNatureFlats(out.nature);
    post(ask ? { t: 'done', ...out, cache: { hit: false, slot: ask.slot } } : { t: 'done', ...out }, replyTransfer(out));
  }

  async function answer(m) {
    try {
      const ask = cacheable(m) ? askOf(m) : null;
      if (ask) {
        st.asked++;
        const rec = await lookup(ask);
        if (rec) { hit(m, ask, rec); return; }
        st.misses++;
      }
      miss(m, ask);
    } catch (e) {
      post({ t: 'error', message: e?.message ?? String(e) });
    }
  }

  function keep(slot, memo) {
    const p = pending.get(slot);
    pending.delete(slot);
    if (!p || !isMemo(memo)) { st.keepLost++; return; }
    if (!p.withRoads && world().roads) { st.roadless++; return; }
    st.kept++;
    const record = makeRecord({ ...p, memo });
    writing.set(slot, record);
    void store.write(slot, record, p.p32).finally(() => { if (writing.get(slot) === record) writing.delete(slot); });
  }

  function readAhead(slots, reset) {
    if (reset) { ahead.clear(); pending.clear(); }
    for (const slot of slots ?? []) {
      if (ahead.size >= tunables.readAheadRecords) break;
      if (ahead.has(slot) || !store.has(slot)) continue;
      ahead.set(slot, store.raw(slot).catch(() => null));
    }
  }

  async function clear() {
    ahead.clear(); pending.clear(); writing.clear();
    await store.clear();
  }

  // Another page (or this one's settings) is deleting the store: let go of it, and open it afresh once it is gone.
  if (channel) {
    channel.unref?.();
    channel.onmessage = (ev) => {
      if (ev.data === 'clear') { ahead.clear(); pending.clear(); writing.clear(); store.close(); }
      if (ev.data === 'cleared') { store = newStore(); void store.open(); }
    };
  }

  const pct = (q) => { if (!readMs.length) return null; const s = [...readMs].sort((a, b) => a - b); return +s[Math.min(s.length - 1, Math.floor(q * s.length))].toFixed(2); };
  return {
    job(m) { chain = chain.then(() => answer(m)); return chain; },
    message(m) {
      if (m.t === 'cache-keep') keep(m.slot, m.memo);
      else if (m.t === 'cache-drop') pending.delete(m.slot);
      else if (m.t === 'cache-ahead') readAhead(m.slots, !!m.reset);
      else if (m.t === 'cache-clear') void clear().then(() => post({ t: 'cache-cleared', id: m.id }));
      else if (m.t === 'cache-stats') post({ t: 'cache-stats', id: m.id, stats: this.stats() });
    },
    stats() { return { ...st, store: store.stats(), readMsP50: pct(0.5), readMsP90: pct(0.9), pending: pending.size, ahead: ahead.size, verify: !!law.verify }; },
    get store() { return store; },
    settled() { return chain; },
    close() { channel?.close(); ahead.clear(); pending.clear(); store.close(); },
  };
}
