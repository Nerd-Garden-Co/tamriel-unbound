// @ts-check
// REGION BOSSES B2: THE ROSTER READ THIN - the rows and the regions off rbRoster.json alone, for the relay and the
// account service. rbRoster.js (B0) reads the same table but re-exports the pick and the kin, whose imports walk into the
// gate scanner and the map files - the worker's bundle must never carry those. Same answers, pinned equal.
import table from './rbRoster.json' with { type: 'json' };

/** @typedef {import('./rbRoster.js').RbRow} RbRow */
/** Every row, in the file's order (region ascending, slot a before b). */
export const rbTableRows = () => /** @type {RbRow[]} */ (table.rows);
/** The regions the scan proved (two rows each), ascending. */
export const rbTableRegions = () => /** @type {number[]} */ (table.regions.map((r) => r.region));
/** A region's pair, or null where the scan proved no ground. */
export function rbTableOf(region) {
  const a = rbTableRows().find((r) => r.region === region && r.slot === 'a');
  const b = rbTableRows().find((r) => r.region === region && r.slot === 'b');
  return a && b ? { a, b } : null;
}
