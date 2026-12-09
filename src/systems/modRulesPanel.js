// @ts-check
// MODSET-2: THE DEV/OPERATOR PANEL'S MODEL - the G and ? keys by mod with the mod's own words, the value
// in force and its default, and the one law for changing a value: online a developer's hand on the server's ruleset
// (net/staffModRules.js, audited under their name), offline the dev door (systems/modRules.js) in a dev build alone. A
// player's build shows none of it: the gate below is the panel's whole reason to exist. Pure - the DOM is
// ui/enhanced/modRulesPane.js.
import { MOD_SETTINGS, modSettingIfDeclared, isModHeld, isModCore, isChoiceKey, isFloatKey } from './modSettings.js';
import { modRulesetKeys, modTunableKey } from './modSettingsAuthority.js';
import { modRuleValue, modRulesEditable, setModRule, devModRulesBlock } from './modRules.js';
import { STAFF_GLYPHS } from '../net/staffCommands.js';

/** The glyph whose hand the service takes (titles.js isDeveloper mints `dev`); a Dungeon Master (`dm`) reads. */
export const MOD_RULES_EDIT_GLYPH = 'dev';
export const MOD_RULES_FLOAT_STEP = 0.1;

/**
 * Who sees the panel and who may press it. Online: the staff (dev, dm) see it, a developer edits - the service refuses
 * anyone else (`not-developer`), so the panel never offers a press it knows is refused. Offline: where the dev door is
 * open (a dev build, node, the staff latch) - a built player client sees nothing.
 * @param {{ online: boolean, glyphs?: ReadonlyArray<string>, editable?: boolean }} at
 */
export function modRulesPanelOpen(at) {
  const { online, glyphs = [], editable = modRulesEditable() } = at;
  const staff = Array.isArray(glyphs) && glyphs.some((g) => STAFF_GLYPHS.includes(g));
  if (online) {
    const canEdit = staff && glyphs.includes(MOD_RULES_EDIT_GLYPH);
    return { shown: staff, canEdit, why: !staff ? 'not-staff' : canEdit ? null : 'reads-only' };
  }
  return { shown: !!editable, canEdit: !!editable, why: editable ? null : 'player-build' };
}

/** @typedef {{ key: string, class: 'G'|'?', kind: string, description: string, why: string, default: any, value: any, held: boolean, min: number|null, max: number|null, options: number|null, labels: string[]|null, step: number, tunable: string, veto: 'off'|null }} ModRuleRow */

/** The rows by mod, in table order within a mod, mods by title - what the panel draws. */
export function modRulesPanelModel() {
  /** @type {Map<string, { vendor: string, title: string, rows: ModRuleRow[] }>} */
  const mods = new Map();
  for (const { vendor, key, row } of modRulesetKeys()) {
    if (key === 'Enabled' && isModCore(vendor)) continue;   // part of the game: no switch to offer, while its dials stay the room's
    const def = MOD_SETTINGS[vendor]?.keys?.[key] ?? null;
    const stepper = def ?? MOD_SETTINGS[vendor]?.keys?.[row.ceilingOf] ?? null;   // MODSET-3: a ceiling row steps and names its options as the key it bounds does
    const held = mods.get(vendor) ?? { vendor, title: MOD_SETTINGS[vendor]?.title ?? vendor, rows: [] };
    held.rows.push({
      key, class: /** @type {'G'|'?'} */ (row.class), kind: row.kind, description: def?.description ?? '', why: row.why,   // a ceiling row has no words of its own in modSettings.js: the table's reason is what the panel shows
      // the value the game reads: modSetting's own G arm (a parked mod's switch held shut, PARK-1); a pack row the
      // browser mints and node never declares reads the ruleset straight
      default: row.default, value: def ? modSettingIfDeclared(vendor, key) : modRuleValue(vendor, key), held: key === 'Enabled' && isModHeld(vendor),
      min: row.min ?? null, max: row.max ?? null, options: row.options ?? null,
      labels: stepper && isChoiceKey(stepper) && row.kind === 'choice' ? stepper.options.map(String) : null,
      step: stepper && isFloatKey(stepper) ? (stepper.step ?? MOD_RULES_FLOAT_STEP) : row.kind === 'tuple-float' ? MOD_RULES_FLOAT_STEP : 1,
      tunable: modTunableKey(vendor, key), veto: row.playerVeto ?? null,
    });
    mods.set(vendor, held);
  }
  return [...mods.values()].sort((a, b) => a.title.localeCompare(b.title));
}

const clamp = (v, lo, hi) => Math.min(hi ?? Infinity, Math.max(lo ?? -Infinity, v));
const round6 = (v) => Math.round(v * 1e6) / 1e6;

/** The next value a stepper press asks for: a bool flips, an int/float steps inside its range, a choice cycles, a
 *  tuple steps one slot. @param {ModRuleRow} row @param {1|-1} dir */
export function modRuleStep(row, dir, slot = 0) {
  switch (row.kind) {
    case 'bool': return !row.value;
    case 'int': return clamp(Number(row.value) + dir, row.min, row.max);
    case 'float': return round6(clamp(Number(row.value) + dir * row.step, row.min, row.max));
    case 'choice': { const n = row.options ?? 1; return (((Number(row.value) + dir) % n) + n) % n; }
    case 'tuple-int': case 'tuple-float': {
      const pair = Array.isArray(row.value) ? [...row.value] : [...row.default];
      pair[slot] = row.kind === 'tuple-int' ? Number(pair[slot]) + dir : round6(Number(pair[slot]) + dir * row.step);
      return pair;
    }
    default: return row.value;
  }
}

/** A value as the ruleset carries it (`{ "mods.<vendor>.<key>": number }`; a tuple two rows). */
export function modRulePatch(vendor, key, value) {
  const name = modTunableKey(vendor, key);
  const n = (v) => (typeof v === 'boolean' ? (v ? 1 : 0) : Number(v));
  return Array.isArray(value) ? { [`${name}.0`]: n(value[0]), [`${name}.1`]: n(value[1]) } : { [name]: n(value) };
}

/**
 * The one way a value moves: online every row of the patch goes to the service under the developer's name (`send`
 * answers the service's word, `{ ok }` or `{ error }`); offline the dev door takes it. Answers `{ ok, error? }`.
 * @param {{ online: boolean, send?: (key: string, value: number, note?: string) => Promise<any> }} at
 */
export async function modRuleApply(vendor, key, value, at) {
  const { online, send } = at;
  if (online) {
    if (typeof send !== 'function') return { ok: false, error: 'no-door' };
    for (const [k, v] of Object.entries(modRulePatch(vendor, key, value))) {
      const r = await send(k, v);
      if (!r?.ok) return { ok: false, error: r?.error ?? 'server' };
    }
    return { ok: true };
  }
  return setModRule(vendor, key, value) ? { ok: true } : { ok: false, error: 'player-build' };
}

/** The dev door's block as text for the dev tunables file (the Rust client writes Tables/tuo/tunables.json itself; the
 *  browser has no file, so the panel offers the text). */
export const modRulesDevBlockText = () => JSON.stringify(devModRulesBlock(), null, 2);

/** One audit row as words. @param {{ at: number, handle?: string, actor?: string, key: string, old: number|null, new: number|null, note?: string }} r */
export function modRulesAuditLine(r, { now = Date.now() / 1000 } = {}) {
  const who = r.handle || r.actor || '?';
  const ago = Math.max(0, Math.round((now - Number(r.at)) / 60));
  const when = ago < 60 ? `${ago} min ago` : ago < 1440 ? `${Math.round(ago / 60)} h ago` : `${Math.round(ago / 1440)} d ago`;
  const change = r.new === null ? `${r.key}: ${r.old ?? 'env'} -> back to the env file` : `${r.key}: ${r.old ?? 'env'} -> ${r.new}`;
  return `${when} · ${who} · ${change}${r.note ? ` · ${r.note}` : ''}`;
}
