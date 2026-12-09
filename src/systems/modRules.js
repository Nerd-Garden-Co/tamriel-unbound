// @ts-check
// THE RULESET'S VALUE OF A G KEY. Online the server's block (the hello / welcome / account doors, the
// same mods.<vendor>.<key> rows tuo_tunables carries), over the shipped online ruleset's deviations (onlineLane.js
// ONLINE_ROOM_MOD_KEYS - the floor, the forced balance keys) and the mod's own default. Offline the shipped ruleset
// (the defaults) under the dev door's values, which live in memory and never on the player's shelf: a built player
// client cannot open the door, so the only way a G key moves there is a server. MODS-ONLINE-2 / REALM P0.2 /
// PARTY-LOOT asTheRoom collapse into this one rule.
import { isOnlinePage, ONLINE_ROOM_MOD_KEYS } from './online/onlineLane.js';
import { isRulesetModKey, modKeyRow, modTunableKey } from './modSettingsAuthority.js';

const VITE_ENV = /** @type {any} */ (import.meta).env;   // Vite's; undefined under node
const IN_BUILT_CLIENT = typeof window !== 'undefined' && !!VITE_ENV && !VITE_ENV.DEV;
let _builtForTest = null;
/** A test's seam: read the door as a built player client would (or not); returns the restore. Never called by the game. */
export function builtClientForTest(on) { const was = _builtForTest; _builtForTest = on; return () => { _builtForTest = was; }; }
const builtClient = () => _builtForTest ?? IN_BUILT_CLIENT;

/** @type {Map<string, Record<string, Record<string, any>>>|null} by the door it came through */
let _server = null;
/** @type {Record<string, Record<string, any>>} the dev door's values, offline */
let _dev = {};
let _devOpen = false;
let _refused = false;

const pairOf = (row) => row.kind === 'tuple-int' || row.kind === 'tuple-float';

/** A tunables block (`{ "mods.<vendor>.<key>": number }`, a tuple as `.0`/`.1`) as `{ vendor: { key: value } }`;
 *  rows for keys the table does not own are dropped. */
export function parseModRulesBlock(block) {
  /** @type {Record<string, Record<string, any>>} */
  const out = {};
  if (!block || typeof block !== 'object') return out;
  for (const [name, raw] of Object.entries(block)) {
    if (!name.startsWith('mods.') || typeof raw !== 'number' || !Number.isFinite(raw)) continue;
    const rest = name.slice(5);
    const dot = rest.indexOf('.');
    if (dot <= 0) continue;
    const vendor = rest.slice(0, dot);
    let key = rest.slice(dot + 1);
    let slot = -1;
    const m = /^(.*)\.([01])$/.exec(key);
    if (m && modKeyRow(vendor, m[1]) && pairOf(modKeyRow(vendor, m[1]))) { key = m[1]; slot = Number(m[2]); }
    const row = modKeyRow(vendor, key);
    if (!row || row.class === 'P') continue;
    const held = (out[vendor] ??= {});
    if (slot < 0) held[key] = raw;
    else { const pair = Array.isArray(held[key]) ? [...held[key]] : [...row.default]; pair[slot] = raw; held[key] = pair; }
  }
  return out;
}

/** The server's block as one door said it (`source`: 'go' | 'relay' | 'account'); null forgets that door. */
export function setServerModRules(block, source = 'server') {
  if (block == null) { _server?.delete(source); if (_server && _server.size === 0) _server = null; return; }
  (_server ??= new Map()).set(source, parseModRulesBlock(block));
}
export const serverModRulesKnown = () => _server != null;

function serverValue(vendor, key) {
  if (!_server) return undefined;
  let v;
  for (const block of _server.values()) { const got = block[vendor]?.[key]; if (got !== undefined) v = got; }
  return v;
}

/** The value in force for a G key (raw: the caller coerces by the declared kind); undefined for a P key. */
export function modRuleValue(vendor, key, search) {
  if (!isRulesetModKey(vendor, key)) return undefined;
  const row = modKeyRow(vendor, key);
  const fallback = row ? row.default : undefined;
  if (isOnlinePage(search)) {
    const fromServer = serverValue(vendor, key);
    if (fromServer !== undefined) return fromServer;
    const shipped = ONLINE_ROOM_MOD_KEYS[vendor];
    if (shipped && Object.hasOwn(shipped, key)) return shipped[key];
    return fallback;
  }
  const dev = _dev[vendor]?.[key];
  return dev === undefined ? fallback : dev;
}

/** Whether this process may move a G key offline: never a built player client; a dev build, node, or the staff
 *  panel's latch (MODSET-2) may. */
export const modRulesEditable = () => !builtClient() || _devOpen;
export function openDevModRules(on) { _devOpen = !!on; }

/** The dev door's write; answers false, once logged, where the door is shut. */
export function setModRule(vendor, key, value) {
  if (!isRulesetModKey(vendor, key)) return false;
  if (!modRulesEditable()) {
    if (!_refused) { _refused = true; console.warn(`[modRules] ${vendor}/${key} is the ruleset's; a player client cannot change it`); }
    return false;
  }
  (_dev[vendor] ??= {})[key] = value;
  return true;
}

/** Run `fn` with some G keys overridden offline (tests, the dev panel's preview). */
export function withModRules(overrides, fn) {
  const prev = _dev;
  _dev = structuredClone(prev);
  for (const [vendor, keys] of Object.entries(overrides ?? {})) Object.assign((_dev[vendor] ??= {}), keys);
  try { return fn(); } finally { _dev = prev; }
}

/** The dev door's values as a tunables block (`mods.<vendor>.<key>`): what MODSET-2's panel saves, what a server
 *  would carry. */
export function devModRulesBlock() {
  /** @type {Record<string, number>} */
  const out = {};
  for (const [vendor, keys] of Object.entries(_dev)) {
    for (const [key, v] of Object.entries(keys)) {
      const name = modTunableKey(vendor, key);
      if (Array.isArray(v)) { out[`${name}.0`] = Number(v[0]); out[`${name}.1`] = Number(v[1]); } else out[name] = Number(v);
    }
  }
  return out;
}

/** For tests: forget the dev door and every server's word. */
export function _resetModRules() { _dev = {}; _server = null; _devOpen = false; _refused = false; }
