// @ts-check
// NAVAL-V2 7.2 - PORT REFITS: Pirates!' list under lore names, each sold in ONE port by its seed (the Bay is worth
// sailing round), beside the Fleet's four lines (fleet.js UPGRADE_LINES, untouched). A refit is a flag on her record
// (`portRefits`: id -> tier); `portRefitsOf` folds them into the multipliers the sea and the helm read. Off: identity.
import { TIER_GOLD, TIER_MATS, HULL_UPGRADE_SCALE } from '../../fleet.js';
import { hash32 } from '../../../world/spawnedDungeons.js';
import { t } from '../../textManager.js';

export const PORT_REFIT_SALT = 0x9e71f;
export const PORT_REFITS = Object.freeze([
  row('reinforced', 'hull', 0.1, 3, ['timber', 'iron'], () => t('naval.v2.refit.reinforced', 'Reinforced hull')),
  row('plating', 'above', 0.15, 1, ['iron', 'iron'], () => t('naval.v2.refit.plating', 'Iron plating')),
  row('backstays', 'sailHp', 0.15, 1, ['timber', 'pitch'], () => t('naval.v2.refit.backstays', 'Extra backstays')),
  row('canvas', 'way', 0.04, 1, ['pitch', 'timber'], () => t('naval.v2.refit.canvas', 'Satakalaam canvas')),
  row('hammocks', 'crew', 0.25, 1, ['timber'], () => t('naval.v2.refit.hammocks', 'Hammocks')),
  row('truebolt', 'scatter', 0.2, 1, ['iron'], () => t('naval.v2.refit.truebolt', 'True-bolt ballistae')),
  row('grapples', 'grapple', 0.25, 1, ['iron', 'tooth'], () => t('naval.v2.refit.grapples', 'Slaughterfish grapples')),
  row('keel', 'turn', 0.08, 1, ['timber'], () => t('naval.v2.refit.keel', 'Narrow keel')),
]);
function row(id, effect, per, tiers, mats, label) {
  return Object.freeze({ id, effect, per, tiers, mats: Object.freeze(mats), get label() { return label(); } });
}
export const portRefitById = (id) => PORT_REFITS.find((r) => r.id === id) ?? null;
/** The slaughterfish tooth the grapples take (DFU ingredient Small Tooth / Big Tooth templates). */
export const TOOTH_TEMPLATES = Object.freeze([34, 35]);
/** Which refits a port sells: one by its seed; a capital the next as well. */
export function refitsSoldAt(mapId, { capital = false } = {}) {
  const i = hash32(mapId >>> 0, PORT_REFIT_SALT) % PORT_REFITS.length;
  const out = [PORT_REFITS[i].id];
  if (capital) out.push(PORT_REFITS[(i + 1) % PORT_REFITS.length].id);
  return out;
}
/** A refit's next tier's cost for a hull - the Fleet's first tier's gold and materials, the hull's scale. */
export function portRefitCost(hull, id, tier = 0) {
  const r = portRefitById(id);
  if (!r || !(tier >= 0 && tier < r.tiers)) return null;
  const k = HULL_UPGRADE_SCALE[hull] ?? 1;
  return { gold: Math.round((TIER_GOLD[tier] * k) / 10) * 10, mats: r.mats.map((kind) => ({ kind, n: kind === 'tooth' ? 1 : Math.max(1, Math.round(TIER_MATS[tier] * k)) })) };
}
export const NO_PORT_REFITS = Object.freeze({ hull: 1, above: 1, heelAdd: 0, sailHp: 1, trim: 1, way: 1, crew: 1, scatter: 1, grappleGap: 1, grappleQuick: 0, turn: 1, hold: 1 });
/** Her port refits folded: `rec.portRefits` { id: tier }. Off or none: identity. */
export function portRefitsOf(rec, on = true) {
  /** @type {{ hull: number, above: number, heelAdd: number, sailHp: number, trim: number, way: number, crew: number, scatter: number, grappleGap: number, grappleQuick: number, turn: number, hold: number }} */
  const out = { ...NO_PORT_REFITS };
  if (!on || !rec?.portRefits) return out;
  const r4 = (x) => Math.round(x * 10000) / 10000;
  const tierOf = (r) => Math.max(0, Math.min(r.tiers, rec.portRefits[r.id] | 0));
  for (const r of PORT_REFITS) {
    const tier = tierOf(r);
    if (!tier) continue;
    switch (r.effect) {
      case 'hull': out.hull = r4(out.hull * (1 + r.per * tier)); break;
      case 'above': out.above = r4(1 - r.per); out.heelAdd += 1; break;
      case 'sailHp': out.sailHp = r4(1 + r.per); out.trim = r4(out.trim * 0.8); break;
      case 'way': out.way = r4(1 + r.per); break;
      case 'crew': out.crew = r4(1 + r.per); break;
      case 'scatter': out.scatter = r4(1 - r.per); break;
      case 'grapple': out.grappleGap = r4(1 + r.per); out.grappleQuick = 0.4; break;
      case 'turn': out.turn = r4(1 + r.per); out.hold = r4(out.hold * 0.9); break;
      default: break;
    }
  }
  return out;
}
/** A refit bought: her record's new tier, or null past the last. */
export function addPortRefit(rec, id) {
  const r = portRefitById(id);
  if (!r) return null;
  const had = rec.portRefits?.[id] | 0;
  if (had >= r.tiers) return null;
  rec.portRefits = { ...(rec.portRefits ?? {}), [id]: had + 1 };
  return had + 1;
}
