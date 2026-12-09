// @ts-check
// ER-2 (design "Inbreeding and outcrossing"): the inbreeding coefficient F off six generations of pedigree, by Wright's
// path method - for every common ancestor A of the sire and the dam, every pair of paths up to A that share nobody but
// A contributes (1/2)^(n1+n2+1) x (1 + F_A). Past 0.125 Hardiness and fertility drop and a carried recessive pairs up
// more often; past 0.25 foals are often sickly and the registry flags the pedigree. The upside is real and is why
// line-breeding exists: it makes alleles homozygous, the only way a trait or a marker breeds true.
import { tune } from './geneticsTunables.js';

/** @typedef {Record<string, { sire?: string|null, dam?: string|null }>} Pedigree */

/** Every path from `id` up to each ancestor inside `maxGen` generations, each path the ids walked, `id` first. @param {Pedigree} nodes */
export function pathsUp(id, nodes, maxGen) {
  /** @type {Map<string, string[][]>} */
  const out = new Map();
  const walk = (at, path, depth) => {
    if (at == null) return;
    const here = [...path, at];
    const got = out.get(at) ?? [];
    got.push(here);
    out.set(at, got);
    if (depth >= maxGen) return;
    const n = nodes[at];
    if (!n) return;
    for (const p of [n.sire, n.dam]) if (p && !here.includes(p)) walk(p, here, depth + 1);
  };
  if (id) walk(id, [], 0);
  return out;
}

/** F of one horse, from its own parents; memoised and depth-capped so a deep book is still one walk. @param {Pedigree} nodes */
export function inbreedingOf(id, nodes, memo = new Map()) {
  if (!id || !nodes[id]) return 0;
  if (memo.has(id)) return memo.get(id);
  memo.set(id, 0);
  const n = nodes[id];
  const f = coefficient(n.sire ?? null, n.dam ?? null, nodes, memo);
  memo.set(id, f);
  return f;
}

/** Wright's F for a foal of this sire and dam. @param {Pedigree} nodes */
export function coefficient(sire, dam, nodes, memo = new Map()) {
  if (!sire || !dam) return 0;
  const gen = tune('endurance.inbreed.F_GENERATIONS');
  const a = pathsUp(sire, nodes, gen);
  const b = pathsUp(dam, nodes, gen);
  let f = 0;
  for (const [anc, left] of a) {
    const right = b.get(anc);
    if (!right) continue;
    const fa = inbreedingOf(anc, nodes, memo);
    for (const p1 of left) {
      const seen = new Set(p1);
      for (const p2 of right) {
        // Wright's rule: the two paths meet at the common ancestor and nowhere else.
        if (p2.some((x) => x !== anc && seen.has(x))) continue;
        f += Math.pow(0.5, (p1.length - 1) + (p2.length - 1) + 1) * (1 + fa);
      }
    }
  }
  return f;
}

/** What an F costs the foal: the design's two lines, every number a tunable. */
export function inbreedingEffects(F) {
  const f = Number.isFinite(F) ? Math.max(0, F) : 0;
  const warn = tune('endurance.inbreed.F_WARN');
  const flag = tune('endurance.inbreed.F_FLAG');
  const over = Math.max(0, f - warn);
  return Object.freeze({
    F: f,
    warns: f > warn,
    flagged: f > flag,
    hardinessLoss: over * tune('endurance.inbreed.HARDINESS_PER_F'),
    fertilityMult: Math.max(0, 1 - over * tune('endurance.inbreed.FERTILITY_PER_F')),
    recessivePairChance: Math.min(1, over * tune('endurance.inbreed.RECESSIVE_PAIR_PER_F')),
    sicklyChance: Math.min(1, Math.max(0, f - flag) * tune('endurance.inbreed.SICKLY_PER_F')),
  });
}

/** The outcross's gift: a wild-marker parent at F 0 gives this foal alone +HYBRID_VIGOUR Hardiness and Recovery. */
export function hybridVigour(F, damWild, sireWild) {
  const applies = (damWild === true || sireWild === true) && (Number.isFinite(F) ? F : 1) <= tune('endurance.inbreed.HYBRID_VIGOUR_F_MAX');
  const v = applies ? tune('endurance.inbreed.HYBRID_VIGOUR') : 0;
  return Object.freeze({ applies, hardiness: v, recovery: v });
}
