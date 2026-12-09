// @ts-check
// BUNDLE-P1 (the Razor's Ledger's search; bundle verifiers/razor2.py read as text): the clue atoms over a 5x5x5x5
// grid, the exhaustive search over banners x brackets x words (5!^3 = 1,728,000 rows, cut by filtering each
// permutation level on the clues it can already answer, as razor2.py's loop does), the uniqueness test and the
// drop-each-clue minimality the bundle promised and did not ship.
export const N = 5;
export const ATTRS = Object.freeze(['banner', 'bracket', 'word']);
/** @typedef {{ banner: readonly number[], bracket: readonly number[], word: readonly number[] }} Grid  value index per fighter index */
/** @typedef {{ kind: 'eq' | 'ne', fighter: number, attr: string, value: number } | { kind: 'some', attr1: string, value1: number, attr2: string, value2: number } | { kind: 'not_in', attr1: string, value1: number, attr2: string, values: number[] } | { kind: 'gender', woman: boolean, attr: string, value: number }} Clue */

/** Every permutation of 0..N-1, in lexicographic order (the search's row order both ends). */
export const PERMS = Object.freeze((() => {
  /** @type {number[][]} */ const out = [];
  const rec = (/** @type {number[]} */ head, /** @type {number[]} */ rest) => { if (!rest.length) { out.push(head); return; } rest.forEach((v, i) => rec([...head, v], [...rest.slice(0, i), ...rest.slice(i + 1)])); };
  rec([], Array.from({ length: N }, (_, i) => i));
  return out.map((p) => Object.freeze(p));
})());
/** The attributes a clue reads. @param {Clue} c @returns {string[]} */
export const attrsOf = (c) => (c.kind === 'some' || c.kind === 'not_in' ? (c.attr1 === c.attr2 ? [c.attr1] : [c.attr1, c.attr2]) : [c.attr]);
/** Whether a clue holds over an assignment (every attribute it reads assigned). @param {Clue} c @param {Partial<Grid>} g @param {readonly boolean[]} women */
export function holds(c, g, women) {
  switch (c.kind) {
    case 'eq': return g[c.attr][c.fighter] === c.value;
    case 'ne': return g[c.attr][c.fighter] !== c.value;
    case 'some': { for (let f = 0; f < N; f++) if (g[c.attr1][f] === c.value1 && g[c.attr2][f] === c.value2) return true; return false; }
    case 'not_in': { for (let f = 0; f < N; f++) if (g[c.attr1][f] === c.value1 && c.values.includes(g[c.attr2][f])) return false; return true; }
    case 'gender': { for (let f = 0; f < N; f++) if (women[f] === c.woman && g[c.attr][f] === c.value) return false; return true; }
    default: return false;
  }
}
/** Solutions of a clue set, at most `cap` of them (2 answers uniqueness). @param {readonly Clue[]} clues @param {readonly boolean[]} women @param {number} cap @returns {{ count: number, solutions: Grid[] }} */
export function countSolutions(clues, women, cap = Infinity) {
  const level = (/** @type {string[]} */ assigned) => clues.filter((c) => attrsOf(c).every((a) => assigned.includes(a)));
  const l1 = level(['banner']);
  const l2 = level(['banner', 'bracket']).filter((c) => !l1.includes(c));
  const l3 = clues.filter((c) => !l1.includes(c) && !l2.includes(c));
  /** @type {Grid[]} */ const solutions = [];
  let count = 0;
  for (const banner of PERMS) {
    const g1 = { banner };
    if (!l1.every((c) => holds(c, g1, women))) continue;
    for (const bracket of PERMS) {
      const g2 = { banner, bracket };
      if (!l2.every((c) => holds(c, g2, women))) continue;
      for (const word of PERMS) {
        const g = { banner, bracket, word };
        if (!l3.every((c) => holds(c, g, women))) continue;
        count += 1;
        if (solutions.length < 2) solutions.push({ banner: [...banner], bracket: [...bracket], word: [...word] });
        if (count >= cap) return { count, solutions };
      }
    }
  }
  return { count, solutions };
}
/** @param {readonly Clue[]} clues @param {readonly boolean[]} women */
export const isUnique = (clues, women) => countSolutions(clues, women, 2).count === 1;
/** Drop each clue in turn while the set stays unique (first to last, once through, then again until nothing drops). @param {readonly Clue[]} clues @param {readonly boolean[]} women @returns {{ clues: Clue[], dropped: Clue[] }} */
export function minimal(clues, women) {
  let kept = [...clues];
  /** @type {Clue[]} */ const dropped = [];
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < kept.length; i++) {
      const without = [...kept.slice(0, i), ...kept.slice(i + 1)];
      if (isUnique(without, women)) { dropped.push(kept[i]); kept = without; changed = true; break; }
    }
  }
  return { clues: kept, dropped };
}
/** Every true atom of a grid, in a fixed order the seed shuffles: eq, some, not_in (word -> two brackets), gender, ne. @param {Grid} g @param {readonly boolean[]} women @returns {Clue[]} */
export function candidatesOf(g, women) {
  /** @type {Clue[]} */ const out = [];
  for (let f = 0; f < N; f++) for (const attr of ATTRS) out.push({ kind: 'eq', fighter: f, attr, value: g[attr][f] });
  for (let f = 0; f < N; f++) for (let i = 0; i < ATTRS.length; i++) for (let j = i + 1; j < ATTRS.length; j++) out.push({ kind: 'some', attr1: ATTRS[i], value1: g[ATTRS[i]][f], attr2: ATTRS[j], value2: g[ATTRS[j]][f] });
  for (let f = 0; f < N; f++) {
    const others = Array.from({ length: N }, (_, v) => v).filter((v) => v !== g.bracket[f]);
    for (let i = 0; i < others.length; i++) for (let j = i + 1; j < others.length; j++) out.push({ kind: 'not_in', attr1: 'word', value1: g.word[f], attr2: 'bracket', values: [others[i], others[j]] });
  }
  for (const attr of ATTRS) for (let f = 0; f < N; f++) if (!women[f]) out.push({ kind: 'gender', woman: true, attr, value: g[attr][f] });
  for (let f = 0; f < N; f++) for (const attr of ATTRS) for (let v = 0; v < N; v++) if (v !== g[attr][f]) out.push({ kind: 'ne', fighter: f, attr, value: v });
  return out;
}
