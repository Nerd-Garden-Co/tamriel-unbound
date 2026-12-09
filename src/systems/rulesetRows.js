// @ts-check
// The server ruleset's rows outside the mods block (modRules.js holds `mods.*`): heard per door as modRules.js hears
// its block, and read on an online page alone - the menu may read the account before an offline game starts on the
// same page, and an offline game keeps the shipped numbers.
import { isOnlinePage, readRulesetRowsWith } from './online/onlineLane.js';
import { rulesetTunablesOf, tunableOf } from '../net/rulesetTunables.js';

/** @type {Map<string, Readonly<Record<string, number>>>|null} by the door it came through */
let _server = null;
/** @type {Readonly<Record<string, number>>|null} a later door's row over an earlier one's, as modRules.js reads */
let _table = null;
/** @type {Set<() => void>} */
const _heard = new Set();
// Once an online world is seated on the server's rules, a door falling silent (an older service's read) must not drop
// the page back to the catalogue's numbers mid-session: the realm's last word stands until it says another.
let _seated = false;
/** @type {Readonly<Record<string, number>>|null} the answer hotRulesetRows hands out, and how many reads it has left */
let _hot = null;
let _hotLeft = 0;

function merge() {
  _hotLeft = 0;
  if (!_server) { _table = null; return; }
  /** @type {Record<string, number>} */
  const out = {};
  for (const rows of _server.values()) Object.assign(out, rows);
  _table = Object.freeze(out);
}

/** One door's block (`source`: 'go' | 'relay' | 'account'): `{}` is a word that nothing moved; null withdraws that
 *  door's word alone, until a world is seated. A malformed key or value is dropped alone.
 *  @param {unknown} block @param {string} [source] */
export function setServerTunables(block, source = 'server') {
  if (block == null && _seated) return;
  if (block == null) { _server?.delete(source); if (_server && _server.size === 0) _server = null; }
  else (_server ??= new Map()).set(source, rulesetTunablesOf({ RULESET_TUNABLES: block }));
  merge();
  for (const fn of _heard) fn();
}

/** Runs `fn` after every door's word, once the table is merged: a value the game keeps rather than reads at each use
 *  takes its row again here. Returns the unsubscribe. @param {() => void} fn */
export function onServerTunables(fn) {
  _heard.add(fn);
  return () => { _heard.delete(fn); };
}

export const serverTunablesKnown = () => _server != null;

// No unseat: a world leaves only by the title menu's navigation (scenes/shared.js exitToTitleMenu), which ends the page.
export function seatServerTunables() { _seated = true; }

/** The `tunables` table every law reads (net/rulesetTunables.js tunableOf), or null where the laws keep their defaults.
 *  @param {string} [search] @returns {Readonly<Record<string, number>>|null} */
export const rulesetRows = (search) => (_table && isOnlinePage(search) ? _table : null);
readRulesetRowsWith(rulesetRows);   // the rules uiPrefs answers (onlineLane.js rulesetPref) read the same rows

/** How many reads a hot law takes from one answer of the page before it asks again. */
export const HOT_REASK = 64;
/** rulesetRows' answer for a law read every frame for every body (the feel's ramps, fades and sprite clocks): the page's
 *  online flag costs a location read, so it is asked again once every HOT_REASK reads, and at once when a door's word
 *  moves the table. A boot that publishes or drops `online` is heard within HOT_REASK reads. */
export function hotRulesetRows() {
  if (--_hotLeft < 0) { _hot = rulesetRows(); _hotLeft = HOT_REASK - 1; }
  return _hot;
}

/** A hot law's rows in force: `shipped` (key -> number) with a table's rows over it, each held to `windows[key]` where it
 *  has one. The answer is made once per table and kept, so a read is one lookup that hands back a number as stored.
 *  @param {Readonly<Record<string, number>>} shipped @param {Readonly<Record<string, readonly number[]>>} [windows]
 *  @returns {(tunables: Readonly<Record<string, number>>|null) => Map<string, number>} */
export function hotRows(shipped, windows = {}) {
  const base = new Map(Object.entries(shipped));
  /** @type {Readonly<Record<string, number>>|null} */
  let madeFor = null;
  let rows = base;
  return (tunables) => {
    if (tunables === madeFor) return rows;
    madeFor = tunables;
    rows = base;
    if (tunables) {
      rows = new Map();
      for (const [key, d] of base) {
        const w = windows[key], v = tunableOf(tunables, key, d);
        rows.set(key, !w ? v : v < w[0] ? w[0] : v > w[1] ? w[1] : v);
      }
    }
    return rows;
  };
}

export function _resetServerTunables() { _hotLeft = 0; _server = null; _table = null; _seated = false; }
