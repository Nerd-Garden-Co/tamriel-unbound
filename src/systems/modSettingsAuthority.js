// @ts-check
// who may change a mod key. The table is data both trees read
// (vendor/mod-settings-authority.json, the Rust twin embeds a byte-equal copy): G = a game rule, the ruleset's
// everywhere; P = personal presentation, the player's; ? = both, treated as G and listed for the owner. A key the
// table does not know is G - when in doubt the server owns it (the same default as tuo_tunables' catalogue).
import AUTHORITY from '../../vendor/mod-settings-authority.json' with { type: 'json' };

export const MOD_AUTHORITY_FORMAT = 'tuo-mod-authority';
export const MOD_KEY_CLASSES = Object.freeze(['G', 'P', '?']);
export const MOD_AUTHORITY_COUNTS = Object.freeze({ ...AUTHORITY.counts });

/** @typedef {{ class: 'G'|'P'|'?', why: string, kind: string, default: any, min?: number, max?: number, options?: number, playerVeto?: 'off', tunable?: string, ceiling?: string, ceilingOf?: string, direction?: string }} ModKeyRow */

/** @returns {ModKeyRow|undefined} */
export function modKeyRow(vendor, key) {
  const mod = Object.hasOwn(AUTHORITY.mods, vendor) ? AUTHORITY.mods[vendor] : null;
  return mod && Object.hasOwn(mod, key) ? mod[key] : undefined;
}

/** @returns {'G'|'P'|'?'} */
export const modKeyClass = (vendor, key) => modKeyRow(vendor, key)?.class ?? 'G';

/** A G or ? key: read off the ruleset, never the player's shelf. */
export const isRulesetModKey = (vendor, key) => modKeyClass(vendor, key) !== 'P';

/** The one-way veto shape: 'off' = the player may only keep the key off. */
export const modKeyVeto = (vendor, key) => modKeyRow(vendor, key)?.playerVeto ?? null;

/** The ceiling row of a P key (the owner correction's fairness guard, `shapes.ceiling`): `{ key, row }`, or null. */
export function modKeyCeiling(vendor, key) {
  const row = modKeyRow(vendor, key);
  const name = row?.class === 'P' && typeof row.ceiling === 'string' ? row.ceiling : null;
  const c = name ? modKeyRow(vendor, name) : undefined;
  return c && c.ceilingOf === key ? { key: name, row: c } : null;
}

/** A ceiling row itself: a G row that bounds the P key `ceilingOf` names (no key of its own in the game's table). */
export const isModCeilingRow = (row) => !!row && typeof row.ceilingOf === 'string';

/** The tuo_tunables row a G key is carried as; a tuple key is two rows, `<row>.0` and `<row>.1`. */
export const modTunableKey = (vendor, key) => `mods.${vendor}.${key}`;

/** Every vendor the table classifies. */
export const modAuthorityVendors = () => Object.keys(AUTHORITY.mods);

/** Every key of one vendor with its row. */
export const modAuthorityKeys = (vendor) => Object.entries(Object.hasOwn(AUTHORITY.mods, vendor) ? AUTHORITY.mods[vendor] : {});

/** Every G and ? key: `{ vendor, key, row }`, in table order - the ruleset's block. */
export function modRulesetKeys() {
  const out = [];
  for (const [vendor, keys] of Object.entries(AUTHORITY.mods)) {
    for (const [key, row] of Object.entries(keys)) if (row.class !== 'P') out.push({ vendor, key, row });
  }
  return out;
}

/** The ? keys, for the owner. */
export const modOwnerCalls = () => modRulesetKeys().filter((r) => r.row.class === '?');
