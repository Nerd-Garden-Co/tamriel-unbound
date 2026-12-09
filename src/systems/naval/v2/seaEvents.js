// @ts-check
// NAVAL-V2 9 - THE EVENT BUS handed to OCEAN: events, never pictures. The host emits; OCEAN-B's
// `waterStamp(kind, ...)` dep draws. Each kind maps to the 3i rows (splash/hit/blast/founder); the serpent's wake
// passes only when sea-serpent lifts. Null sink = no throw; off = nothing emitted.
export const SEA_EVENT_KINDS = Object.freeze(['splash', 'wakeUnderWay', 'rakeSpray', 'leakFoam', 'founder', 'burn', 'grapple', 'serpentWake']);
/** Each kind as OCEAN-B's live seam takes it - `waterStamp(kind, x, z, a, b, c, d)` (world/water/waterTrail.js
 *  waterStamps.stamp: splash / hit / blast / founder / sunk / lane / ring / blob / wake / bow). */
export const TO_WATER_STAMP = Object.freeze({
  splash: (e) => ['splash', e.pos[0], e.pos[2], e.size >= 1 ? 1 : 0],
  wakeUnderWay: (e) => ['wake', e.pos[0], e.pos[2], e.yaw, e.way],
  rakeSpray: (e) => ['splash', e.pos[0], e.pos[2], 0],
  leakFoam: (e) => ['blob', e.pos[0], e.pos[2], Math.min(6, e.leaks) * 0.5, 0.6],
  founder: (e) => ['founder', e.pos[0], e.pos[2], e.beam, e.k],
  burn: (e) => ['ring', e.pos[0], e.pos[2], 1.5, 0.5],
  grapple: (e) => ['hit', (e.from[0] + e.to[0]) / 2, (e.from[2] + e.to[2]) / 2],
  serpentWake: (e) => (e.prev ? ['lane', e.prev[0], e.prev[2], e.pos[0], e.pos[2], 6, 1] : ['ring', e.pos[0], e.pos[2], 4, 0.8]),
});
export function createSeaEvents({ waterStamp = null, serpent = false } = {}) {
  /** @type {any[]} */
  let list = [];
  const counts = Object.fromEntries(SEA_EVENT_KINDS.map((k) => [k, 0]));
  let on = true;
  const emit = (ev) => {
    if (!on) return false;
    if (ev.kind === 'serpentWake' && !serpent) return false;
    counts[ev.kind] += 1;
    list.push(ev);
    if (waterStamp) { try { waterStamp(...TO_WATER_STAMP[ev.kind](ev)); } catch { /* the water's own fault never stops the fight */ } }
    return true;
  };
  return {
    set on(v) { on = !!v; }, get on() { return on; },
    splash: (pos, size = 0) => emit({ kind: 'splash', pos: [...pos], size }),
    wakeUnderWay: (boat, way, turnRate, heel) => emit({ kind: 'wakeUnderWay', boat, pos: [...(boat?.pos ?? [0, 0, 0])], yaw: boat?.yaw ?? 0, way, turnRate, heel }),
    rakeSpray: (pos) => emit({ kind: 'rakeSpray', pos: [...pos] }),
    leakFoam: (pos, leaks) => emit({ kind: 'leakFoam', pos: [...pos], leaks }),
    founder: (pos, k, beam = 6) => emit({ kind: 'founder', pos: [...pos], k, beam }),
    burn: (pos) => emit({ kind: 'burn', pos: [...pos] }),
    grapple: (from, to) => emit({ kind: 'grapple', from: [...from], to: [...to] }),
    serpentWake: (pos, prev = null) => emit({ kind: 'serpentWake', pos: [...pos], prev }),
    counts: () => ({ ...counts }),
    drain() { const out = list; list = []; return out; },
    get pending() { return list.length; },
  };
}
