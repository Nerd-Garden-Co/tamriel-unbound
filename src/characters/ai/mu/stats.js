// Monster University 1.0.0 - Stats.cs, read off the DLL's IL (Stats::Adjust/CalculateStat/ApplyBellCurves/Gaussian).
// A class enemy's eight stats stop being the one flat table every human shares: each of the eighteen careers gets its
// own base row, scaled by the enemy's level, then rolled through a five-draw bell curve.
import { CLASS_STATS, STAT_COUNT, ENTITY } from './tables.js';
import { rangeF } from './rolls.js';

/** Clamp as UnityEngine.Mathf::Clamp does. */
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
/** Mathf::Round is banker's-free: .5 goes away from zero on Unity's float path. */
const round = (v) => Math.round(v);

/** Stats::CalculateStat - the career's base for one stat, lifted by level and held inside 10..100. [IL_1f60] */
export function calculateStat(mobileId, statIndex, level) {
  const row = CLASS_STATS.get(mobileId);
  if (!row) return null;
  let v = row[statIndex];
  const perLevel = clamp((v - 36) / 10, 0.5, 2) * level;
  return clamp(v + perLevel, 10, 100);
}

/** Stats::CalculateStats - every stat of a class enemy. A monster has no row and keeps DFU's. [IL_1f1b] */
export function calculateStats(mobileId, level) {
  const out = [];
  for (let i = 0; i < STAT_COUNT; i++) out.push(calculateStat(mobileId, i, level));
  return out;
}

/** Stats::Gaussian - five draws across +/-20 of the value, averaged and rounded; a monster may reach 200. [IL_2018] */
export function gaussianStat(next, value, entityType) {
  const lo = value - 20, hi = value + 20;
  let sum = 0;
  for (let i = 0; i < 5; i++) sum += rangeF(next, lo, hi);
  const max = entityType === ENTITY.EnemyMonster ? 200 : 100;
  return clamp(round(sum / 5), 10, max);
}

/** Stats::Adjust - class enemies only; the bell curve runs over whatever CalculateStats left. [IL_1f04] */
export function adjustStats(next, { mobileId, level, entityType, stats }) {
  if (entityType !== ENTITY.EnemyClass) return stats.slice();
  const calculated = calculateStats(mobileId, level);
  const out = stats.slice();
  for (let i = 0; i < STAT_COUNT; i++) if (calculated[i] !== null) out[i] = Math.trunc(calculated[i]);
  for (let i = 0; i < STAT_COUNT; i++) out[i] = gaussianStat(next, out[i], entityType);
  return out;
}
