// @ts-check
// ER-3 (design "Naming"): registries enforce naming - a stable prefix ("Bjoulsae Ember"), no duplicate names in a
// line, legendary descendants carry the founder's mark. Names are how a pedigree reads at a glance in a market.
import { tune } from './specTunables.js';

const squash = (s) => String(s ?? '').trim().replace(/\s+/g, ' ');

/**
 * Whether a name may be registered: inside the length bounds, carrying the stable's prefix when the stable has one,
 * not already in the line (case-blind), and carrying the founder's mark when the horse descends from a legendary.
 * @param {string} name
 * @param {{ prefix?: string|null, lineNames?: readonly string[], founderMark?: string|null, legendaryDescendant?: boolean }} r
 */
export function nameOk(name, r = {}) {
  const n = squash(name);
  if (n.length < tune('endurance.name.MIN') || n.length > tune('endurance.name.MAX')) return { ok: false, why: 'length', name: n };
  const prefix = squash(r.prefix);
  if (prefix) {
    if (prefix.length > tune('endurance.name.PREFIX_MAX')) return { ok: false, why: 'prefix-length', name: n };
    if (!n.toLowerCase().startsWith(`${prefix.toLowerCase()} `)) return { ok: false, why: 'prefix', name: n };
  }
  if ((r.lineNames ?? []).some((x) => squash(x).toLowerCase() === n.toLowerCase())) return { ok: false, why: 'duplicate', name: n };
  if (r.legendaryDescendant && r.founderMark && !n.toLowerCase().includes(squash(r.founderMark).toLowerCase())) return { ok: false, why: 'founder-mark', name: n };
  return { ok: true, why: null, name: n };
}

/** The name a stable gives: the prefix, the given name, the founder's mark appended when owed. */
export function stableName(prefix, given, founderMark = null) {
  const parts = [squash(prefix), squash(given), squash(founderMark)].filter((s) => s.length);
  return parts.join(' ');
}
