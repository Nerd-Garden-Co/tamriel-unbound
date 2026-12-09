// @ts-check
// ER-3 (design "Line prestige"): a line's index is the weighted sum of its descendants' placings over three
// generations - Hundreds count most, Best Condition doubles, war-game wins count on the war ladder, not the index.
// Public, so the registry rankings are a leaderboard breeders climb.
import { tune } from './specTunables.js';

export const RACE_KINDS = Object.freeze(['street', 'ld', 'classic', 'hundred', 'war']);

/** @typedef {{ gen: number, kind: string, place?: number|null, finished?: boolean, bestCondition?: boolean, won?: boolean }} Placing */

/** One placing's points: the kind's weight x the place's points (1st/2nd/3rd, else a finish), doubled for Best Condition, scaled by the generation. @param {Placing} p */
export function placingPoints(p) {
  if (!RACE_KINDS.includes(p.kind) || p.kind === 'war') return 0;
  if (!(p.gen >= 1 && p.gen <= tune('endurance.line.GENERATIONS'))) return 0;
  const place = p.place === 1 || p.place === 2 || p.place === 3 ? tune(`endurance.line.PLACE_POINTS.${p.place}`) : p.finished || (p.place ?? 0) > 3 ? tune('endurance.line.PLACE_POINTS.finish') : 0;
  if (place === 0) return 0;
  return tune(`endurance.line.KIND_WEIGHT.${p.kind}`) * place * (p.bestCondition ? tune('endurance.line.BEST_CONDITION_MULT') : 1) * tune(`endurance.line.GEN_WEIGHT.${p.gen}`);
}

/** The line index. @param {readonly Placing[]} placings */
export const lineIndex = (placings) => placings.reduce((s, p) => s + placingPoints(p), 0);

/** The war ladder: sanctioned war-game wins, weighted by generation. @param {readonly Placing[]} placings */
export const warIndex = (placings) => placings.reduce((s, p) => (p.kind === 'war' && p.won && p.gen >= 1 && p.gen <= tune('endurance.line.GENERATIONS') ? s + tune('endurance.line.KIND_WEIGHT.war') * tune(`endurance.line.GEN_WEIGHT.${p.gen}`) : s), 0);

/** The rankings: lines by index, ties by name, the top RANKINGS_TOP. @param {readonly { line: string, placings: readonly Placing[] }[]} lines */
export function rankings(lines) {
  return lines.map((l) => ({ line: l.line, index: lineIndex(l.placings), war: warIndex(l.placings) }))
    .sort((a, b) => b.index - a.index || (a.line < b.line ? -1 : a.line > b.line ? 1 : 0))
    .slice(0, Math.floor(tune('endurance.registry.RANKINGS_TOP')));
}
