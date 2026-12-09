// @ts-check
// M2-8: the packs' rules on the layer, each behind its own switch.
//
// NEWEST REGISTRATION FIRST. A pack switched on later paints over an earlier one's rule for the same flat, which
// is the rule world/billboardXml.js already keeps for the xml scale ("a later registration for the same record
// wins, as a later-loaded mod's file does in DFU") - one order for both halves of a billboard rather than two.
// Inside a pack the file's own order stands, so a modder reading their table top to bottom reads it as it runs.
//
// THE SWITCH IS LIVE, asked at match time: a player turning a pack off in the settings menu sees the next scene
// built without it, the same way the texture door's `gate` works (systems/packTextures.js).
import { firstFlatRule } from './match.js';

const _packs = [];   // [{ pack, rules, isOn }] - oldest first; the search walks it backwards

/** Register (or replace) a pack's rules. */
export function registerFlatRules(pack, rules, isOn = () => true) {
  const i = _packs.findIndex((p) => p.pack === pack);
  const entry = { pack, rules: Object.freeze([...rules]), isOn };
  if (i >= 0) _packs[i] = entry; else _packs.push(entry);
  return entry.rules.length;
}
export function unregisterFlatRules(pack) {
  const i = _packs.findIndex((p) => p.pack === pack);
  if (i >= 0) _packs.splice(i, 1);
}
export const _resetFlatRules = () => { _packs.length = 0; };
export const registeredFlatPacks = () => _packs.map((p) => ({ pack: p.pack, rules: p.rules.length, on: p.isOn() }));

/** Every live rule, newest pack first - the order `firstFlatRule` walks. */
export function liveFlatRules() {
  const out = [];
  for (let i = _packs.length - 1; i >= 0; i--) if (_packs[i].isOn()) out.push(..._packs[i].rules);
  return out;
}

/**
 * THE ONE DOOR THE HOSTS ASK. The rule that holds for this flat in this place, or null.
 * @param {{archive:number, record:number}} flat
 * @param {{region?:number, climate?:number, building?:number, faction?:number, quality?:number, season?:number, hour?:number, weather?:number}} ctx
 */
export const flatRuleFor = (flat, ctx = {}) => firstFlatRule(liveFlatRules(), flat, ctx);
/** Whether any live rule names this flat at all - the cheap test a host runs before it builds a context. */
export function flatHasRule(archive, record) {
  for (let i = _packs.length - 1; i >= 0; i--) {
    if (!_packs[i].isOn()) continue;
    for (const r of _packs[i].rules) if (r.flat[0] === archive && r.flat[1] === record) return true;
  }
  return false;
}
