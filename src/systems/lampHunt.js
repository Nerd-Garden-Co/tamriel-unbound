// @ts-check
// LH1 (the owner 2026-11-27: "take the art of the lamp that was used for the lamp shop vendor and place
// them around the map ... you need to find 500 of them, make it rng if they appear in a city you're in"): THE LAMP HUNT.
// The retired keeper's lamp (systems/lampKeeper.js LAMP_CLASSIC, the classic 197_6 under LAMP_ARCHIVE) stands on the
// towns' streets as a collectible. Whether a town shows lamps today, how many and where is one draw seeded by the town
// and the game day, so every client in a shared room places the same; a found lamp is the character's own (the
// LAMPS1 store, systems/lampPoles.js - one count, one save field, one counted claim, the title at 500).
//
// NO REPEAT WITHOUT A LOOK BACK: a town's slots are split once into two halves by the town's own seed; even days draw
// from one half, odd days from the other. Consecutive days can never share a slot, and no client needs yesterday's
// draw (a save, a party member who never came) to agree on today's.
//
// Pure but for the text core and the last-visit store; the day, the feet and the slots are handed in. Not a DFU member.

import { t } from './textManager.js';
import { seededRng } from './wind/wind.js';
import { doorFace } from './siegeField.js';
import { noteLampPole, hasLampPole, lampPolesCount, LAMP_POLES_FOR_TITLE } from './lampPoles.js';

/** The chance a town shows lamps on a given day. */
export const LAMP_CITY_CHANCE = 0.35;
/** Lamps in a town that shows them, by its size (one lamp a LAMP_SLOTS_PER_LAMP street slots, clamped). */
export const LAMP_CITY_MIN = 2;
export const LAMP_CITY_MAX = 8;
export const LAMP_SLOTS_PER_LAMP = 6;
/** How close a walk-over is, in world units on the ground. */
export const LAMP_FIND_RADIUS = 2.5;
/** A slot's place beside a building's door: along the wall past the door's half width, and out from it. */
export const LAMP_SLOT_ALONG = 0.6;
export const LAMP_SLOT_OUT = 0.9;
/** A found lamp's picture: the lit pixels scaled by this (the dim record, for the finder alone). */
export const LAMP_DIM = 0.45;
/** The hunt's own stream, salted ('HUNT'). */
export const LAMP_HUNT_SALT = 0x48554e54;
/** The lit and the found record under LAMP_ARCHIVE. */
export const LAMP_HUNT_RECORDS = Object.freeze({ lit: 0, found: 1 });

/** FNV-mix over the words, witchesDecor's seeded() shape, kept to 32 bits. */
export function lampHuntSeed(mapId, day) {
  let h = 0x811c9dc5;
  for (const n of [mapId >>> 0, (day | 0) >>> 0, LAMP_HUNT_SALT]) { h ^= n >>> 0; h = Math.imul(h, 0x01000193); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; }
  return h >>> 0;
}

/** A found lamp's key in the LAMPS1 store: the town, the day and the slot. */
export const lampHuntKey = (mapId, day, slot) => `hunt|${(mapId ?? 0) >>> 0}|${day | 0}|${slot}`;

/** How many lamps a town of `slotCount` street slots shows on a day it shows them. */
export function lampCityCount(slotCount) {
  const half = Math.floor((slotCount | 0) / 2);
  if (half <= 0) return 0;
  return Math.min(half, Math.max(LAMP_CITY_MIN, Math.min(LAMP_CITY_MAX, Math.floor(slotCount / LAMP_SLOTS_PER_LAMP))));
}

const shuffled = (ids, rng) => {
  const a = [...ids];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const x = a[i]; a[i] = a[j]; a[j] = x; }
  return a;
};

/** The town's two halves, drawn once by the town's seed (day-less): even days the first, odd days the second. */
export function lampHalves(mapId, slotIds) {
  const order = shuffled(slotIds, seededRng(lampHuntSeed(mapId, -1)));
  const cut = Math.floor(order.length / 2);
  return [order.slice(0, cut), order.slice(cut)];
}

/**
 * THE DAY'S DRAW for a town: `{ seed, appear, slots }` - whether lamps stand today (LAMP_CITY_CHANCE), and which slots
 * (lampCityCount of them from the day's half, in the day's order). `slotIds` in the build's own order (every client's
 * the same). Pure.
 * @param {number} mapId @param {number} day @param {ReadonlyArray<string|number>} slotIds
 */
export function lampsToday(mapId, day, slotIds) {
  const seed = lampHuntSeed(mapId, day);
  const rng = seededRng(seed);
  const appear = rng() < LAMP_CITY_CHANCE;
  const half = lampHalves(mapId, slotIds)[((day | 0) % 2 + 2) % 2];
  const n = Math.min(lampCityCount(slotIds.length), half.length);
  const slots = appear && n > 0 ? shuffled(half, rng).slice(0, n) : [];
  return { seed, appear: appear && n > 0, slots };
}

/** The expected lamps a visit yields for a town of `slotCount` slots: chance x count. */
export const lampHuntYield = (slotCount) => LAMP_CITY_CHANCE * lampCityCount(slotCount);

/**
 * A TOWN'S STREET SLOTS at the build (scenes/pixelBuild.js hands its home frames): one beside every door the frames
 * carry, pixel-local `{ id, x, y, z }` on the side the door's wall runs, a pace out onto the street. The frames' own
 * order (the layout's), so every client lists the same. Pure.
 * @param {number} mapId @param {Map<any, any>|null|undefined} homeFrames
 */
export function lampHuntSlotsOf(mapId, homeFrames) {
  const slots = [];
  if (!homeFrames) return { mapId: (mapId ?? 0) >>> 0, slots };
  for (const [key, frame] of homeFrames) {
    const f = doorFace(frame);   // witchesDecor's doorFront, inlined: that module reaches onlineHomes, a cycle the save's import graph cannot bear
    if (!f) continue;
    const d = frame.door, half = Math.hypot(d.b[0] - d.a[0], d.b[2] - d.a[2]) / 2;
    const along = [-f.out[1] + 0, f.out[0] + 0], s = ((lampHuntSeed(mapId, Number(key) | 0) & 1) ? 1 : -1) * (half + LAMP_SLOT_ALONG);
    slots.push({ id: String(key), x: f.at[0] + along[0] * s + f.out[0] * LAMP_SLOT_OUT, y: Math.min(d.a[1], d.b[1]), z: f.at[1] + along[1] * s + f.out[1] * LAMP_SLOT_OUT });
  }
  return { mapId: (mapId ?? 0) >>> 0, slots };
}

/** The last visit's draw a town showed this character, by town: `{ day, slots }` - the save's record of yesterday. */
let _lastVisit = /** @type {Record<string, { day: number, slots: string[] }>} */ ({});
export const lastLampVisit = (mapId) => _lastVisit[String((mapId ?? 0) >>> 0)] ?? null;
export function noteLampVisit(mapId, day, slots) { _lastVisit[String((mapId ?? 0) >>> 0)] = { day: day | 0, slots: slots.map(String) }; }
export function snapshotLampHunt() { return { visits: { ..._lastVisit } }; }
export function restoreLampHunt(snap) {
  _lastVisit = {};
  const v = snap?.visits;
  if (v && typeof v === 'object') for (const [k, r] of Object.entries(v)) if (r && Number.isFinite(r.day) && Array.isArray(r.slots)) _lastVisit[k] = { day: r.day | 0, slots: r.slots.map(String) };
}
export function _resetLampHuntForTests() { _lastVisit = {}; }

export const LAMP_HUNT_TEXT = Object.freeze({
  found: (n, at = LAMP_POLES_FOR_TITLE) => t('lamps.found', 'A lamp found - {n} of {at}.', { n, at }),
});

/**
 * THE HUNT: `placements(mapId, day, slots)` the day's lamps for a town as `{ key, slot, x, y, z, found }` (pixel-local,
 * the slots' frame); `tick(feet, lamps)` each frame with the feet (world frame) and the lamps in reach as
 * `{ key, x, z }` (world frame) - the nearest unfound within `radius` is found: noted in the store, the count reported
 * through the LAMPS1 carrier, the line said; answers `{ key, count }` that tick, else null. The store and the carrier
 * are handed in so two clients can hunt in one process (the online pin); the game hands none and the LAMPS1 store's.
 * @param {{ note?: (key: string) => boolean, has?: (key: string) => boolean, count?: () => number, report?: (count: number) => any, say?: (text: string) => void, radius?: number }} deps
 */
export function createLampHunt({ note = noteLampPole, has = hasLampPole, count = lampPolesCount, report = () => {}, say = () => {}, radius = LAMP_FIND_RADIUS } = {}) {
  const r2 = radius * radius;
  return {
    placements(mapId, day, slots) {
      const draw = lampsToday(mapId, day, slots.map((s) => s.id));
      const byId = new Map(slots.map((s) => [String(s.id), s]));
      return draw.slots.map((id) => { const s = byId.get(String(id)); const key = lampHuntKey(mapId, day, id); return { key, slot: String(id), x: s.x, y: s.y, z: s.z, found: has(key) }; });
    },
    tick(feet, lamps) {
      let bestKey = null, bestD = r2;
      for (const l of lamps) {
        if (has(l.key)) continue;
        const dx = l.x - feet[0], dz = l.z - feet[2];
        const d = dx * dx + dz * dz;
        if (d <= bestD) { bestD = d; bestKey = l.key; }
      }
      if (bestKey === null || !note(bestKey)) return null;
      const n = count();
      say(LAMP_HUNT_TEXT.found(n));
      void report(n);
      return { key: bestKey, count: n };
    },
  };
}
