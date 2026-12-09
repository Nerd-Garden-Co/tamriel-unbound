// @ts-check
// ER-8 (ENDURANCE-PLAN row ER-8): the eight endurance tables as ONE row set - the ruleset carries every endurance.*
// number once, so a key declared in two tables would be two numbers for one rule; the merge names such keys and the
// pin holds the count. The Rust twin is tuo_endurance::all_tunables(), the one line tuo-living aggregates.
import { ENDURANCE_TUNABLES } from './enduranceTunables.js';
import { HUSBANDRY_TUNABLES } from './husbandryTunables.js';
import { GENETICS_TUNABLES } from './geneticsTunables.js';
import { SPEC_TUNABLES } from './specTunables.js';
import { WILD_TUNABLES } from './wildTunables.js';
import { RACE_TUNABLES } from './raceTunables.js';
import { RIDER_TUNABLES } from './riderTunables.js';
import { CIRCUIT_TUNABLES } from './circuitTunables.js';

/** The tables in the lanes' order, each the table its laws read. */
export const ENDURANCE_TUNABLE_TABLES = Object.freeze([
  Object.freeze({ lane: 'ER-0', table: ENDURANCE_TUNABLES }),
  Object.freeze({ lane: 'ER-1', table: HUSBANDRY_TUNABLES }),
  Object.freeze({ lane: 'ER-2', table: GENETICS_TUNABLES }),
  Object.freeze({ lane: 'ER-3', table: SPEC_TUNABLES }),
  Object.freeze({ lane: 'ER-4', table: WILD_TUNABLES }),
  Object.freeze({ lane: 'ER-5', table: RACE_TUNABLES }),
  Object.freeze({ lane: 'ER-6', table: RIDER_TUNABLES }),
  Object.freeze({ lane: 'ER-7', table: CIRCUIT_TUNABLES }),
]);

/** Every key declared in more than one table, with the lanes that declare it. @returns {{ key: string, lanes: string[] }[]} */
export function duplicateKeys(tables = ENDURANCE_TUNABLE_TABLES) {
  /** @type {Map<string, string[]>} */
  const seen = new Map();
  for (const { lane, table } of tables) for (const k of Object.keys(table)) seen.set(k, [...(seen.get(k) ?? []), lane]);
  return [...seen].filter(([, lanes]) => lanes.length > 1).map(([key, lanes]) => ({ key, lanes }));
}

/** The one row set, in the tables' order. */
export const ALL_ENDURANCE_TUNABLES = Object.freeze(Object.assign({}, ...ENDURANCE_TUNABLE_TABLES.map((t) => t.table)));

/** How many rows the tables declare between them; equal to the merged count only when no key is declared twice. */
export const declaredCount = (tables = ENDURANCE_TUNABLE_TABLES) => tables.reduce((n, t) => n + Object.keys(t.table).length, 0);
