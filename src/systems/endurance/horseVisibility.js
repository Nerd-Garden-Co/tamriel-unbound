// @ts-check
// ER-0 (design "What the player sees"): nobody sees the true numbers. A stranger reads bands; the owner after a week
// reads each stat as a range that narrows with the kilometres ridden; Veterinary 50 reads a tight range plus the gauges;
// a registry blood test reads exact Potential and the lineage markers, the only proof of a pedigree. A range's centre is
// seeded off the horse and the stat, so the middle of the range is never the truth.
import { tune } from './enduranceTunables.js';
import { STATS } from './horseStats.js';
import { effectiveStats } from './horseAge.js';
import { stream } from './seedStream.js';

export const VIEWERS = Object.freeze(['stranger', 'owner', 'vet', 'blood']);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** The band a value falls in: 0 under BAND_LOW, 1 under BAND_HIGH, else 2. */
export const bandOf = (v) => (v < tune('endurance.seen.BAND_LOW') ? 0 : v < tune('endurance.seen.BAND_HIGH') ? 1 : 2);

/** The owner's half-width after `km` ridden: OWNER_RANGE narrowing to OWNER_RANGE_FLOOR over OWNER_NARROW_KM. */
export function ownerRange(km) {
  const w = tune('endurance.seen.OWNER_RANGE'), f = tune('endurance.seen.OWNER_RANGE_FLOOR');
  return Math.max(f, w - (w - f) * clamp((Number.isFinite(km) ? km : 0) / tune('endurance.seen.OWNER_NARROW_KM'), 0, 1));
}

/** A range of half-width `w` holding `value`, its centre seeded within w/2 of the truth, whole numbers, inside 0..100. @param {string} id @param {string} stat */
export function seenRange(id, stat, value, w) {
  const c = value + (stream(id, stat, 'seen')() - 0.5) * w;
  const max = tune('endurance.stats.POTENTIAL_MAX');
  return [Math.round(clamp(c - w, 0, max)), Math.round(clamp(c + w, 0, max))];
}

/** The viewer's reading. `viewer`: { kind, daysOwned?, kmRidden?, veterinary? }; `gauges` passed through to a vet's reading.
 * @param {{ id: string, potential: Record<string, number>, condition: Record<string, number>, ageYears: number, bloomer?: string|null, mileage?: { hardKm: number, slowKm: number }, markers?: readonly string[] }} h
 * @param {{ kind: string, daysOwned?: number, kmRidden?: number, veterinary?: number }} viewer @param {object|null} [gauges] */
export function seen(h, viewer, gauges = null) {
  const eff = effectiveStats(h);
  const bands = () => { const b = {}; for (const k of STATS) b[k] = bandOf(eff[k]); return { kind: 'bands', bands: b }; };
  const ranges = (w, extra) => { const r = {}; for (const k of STATS) r[k] = seenRange(h.id, k, eff[k], w); return { kind: 'ranges', ranges: r, ...extra }; };
  switch (viewer.kind) {
    case 'blood': return { kind: 'exact', potential: { ...h.potential }, markers: [...(h.markers ?? [])] };
    case 'vet':
      if ((viewer.veterinary ?? 0) >= tune('endurance.seen.VET_SKILL')) return ranges(tune('endurance.seen.VET_RANGE'), { gauges: gauges ? { ...gauges } : null });
      return seen(h, { ...viewer, kind: 'owner' }, gauges);
    case 'owner':
      if ((viewer.daysOwned ?? 0) >= tune('endurance.seen.OWNER_DAYS')) return ranges(ownerRange(viewer.kmRidden ?? 0), {});
      return bands();
    default: return bands();
  }
}
