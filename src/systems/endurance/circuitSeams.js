// @ts-check
// ER-8 (ENDURANCE-PLAN row ER-8): ER-3's lineage and registry outputs into ER-7's circuit inputs, composed once - a race
// result into a line placing, a line's placings into breeder points, a stud fee through the escrow into the registry's
// cut, the registry's championship fund into a purse. Each is the two laws joined in the order the reports named.
import { lineIndex } from './prestige.js';
import { escrowOpen, escrowSettle } from './registries.js';
import { breederPoints } from './ladders.js';
import { studSettlement } from './market.js';
import { purseOf } from './purses.js';

/** The race kind ER-3's line index weighs, by course tier: staged and grand rides count as Hundreds (ER-3 weighs four kinds and war - Open questions). */
export const LINE_KIND_OF_TIER = Object.freeze({ street: 'street', ld: 'ld', classic: 'classic', hundred: 'hundred', staged: 'hundred', grand: 'hundred' });

/**
 * A finished race as a placing on the horse's line. Null for a tier the index has no kind for.
 * @param {{ tier: string, place?: number|null, finished?: boolean, bestCondition?: boolean, gen?: number }} r
 */
export function placingOf(r) {
  const kind = LINE_KIND_OF_TIER[r.tier];
  if (!kind) return null;
  return Object.freeze({ gen: Number.isFinite(r.gen) ? /** @type {number} */ (r.gen) : 1, kind, place: r.place ?? null, finished: !!r.finished, bestCondition: !!r.bestCondition, won: r.place === 1 });
}

/** The breeder ladder's points off the line's own placings. @param {{ placings?: readonly any[], mastersBred?: number, firstSpecs?: number, registryRank?: number|null }} b */
export const breederPointsOf = (b) => breederPoints({ lineIndex: lineIndex(b.placings ?? []), mastersBred: b.mastersBred, firstSpecs: b.firstSpecs, registryRank: b.registryRank });

/** A stud fee from the covering to the settlement: ER-3's escrow opened and settled, ER-7's registry cut off the stallion's share. @param {{ foalRegistered?: boolean, foalDied?: boolean }} o */
export function studFeeSettled(fee, o) {
  const e = /** @type {{ state: string, held: number, toStallion?: number, toMare?: number }} */ (escrowSettle(escrowOpen(fee), o));
  const s = studSettlement({ toStallion: e.toStallion ?? 0, toMare: e.toMare ?? 0 });
  return Object.freeze({ state: e.state, held: e.held, toStallion: s.toStallion, toMare: s.toMare, registryCut: s.registryCut });
}

/** An event's purse with the registry's championship fund (ER-3's registry row) as ER-7 caps it. @param {{ tier: string, fees?: number, city?: boolean, guildGold?: number, registry?: { fund?: number }|null }} e */
export const eventPurse = (e) => purseOf({ tier: e.tier, fees: e.fees, city: e.city, guildGold: e.guildGold, registryFund: e.registry?.fund ?? 0 });
