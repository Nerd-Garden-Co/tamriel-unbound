// M2-1 (f): a pack's bank set with a second MEMBER (vendor/rosys-namegen: Rosy's Jel file and its
// Tamrielic file) draws every name of the banks the members differ in from one member or the other - DFU has no
// such roll, so it is spent only on those banks, and the rest keep DFU's exact DFRandom stream.
import { rand } from '../formats/dfRandom.js';

// The Rust twin declares the same name in tuo_tunables (people/name_pool.rs).
export const NAME_POOL_TUNABLES = Object.freeze({
  'characters.names.pool.baseWeight': 50,   // of a hundred, the share of pooled names drawn from the base file (Jel); the rest from the variant (Tamrielic)
});

const sameSets = (a, b) => a.sets.length === b.sets.length
  && a.sets.every((s, i) => s.parts.length === b.sets[i].parts.length && s.parts.every((p, j) => p === b.sets[i].parts[j]));

/** The bank names whose sets differ between the base banks and the variant's - the pooled banks; [] for no variant. */
export function pooledBanks(base, variant) {
  if (!base || !variant) return [];
  return Object.keys(base).filter((name) => variant[name] && !sameSets(base[name], variant[name]));
}

/** One roll on DFRandom's stream: 0 the base member, 1 the variant. */
export function rollMember(baseWeight = NAME_POOL_TUNABLES['characters.names.pool.baseWeight']) {
  return rand() % 100 < baseWeight ? 0 : 1;
}
