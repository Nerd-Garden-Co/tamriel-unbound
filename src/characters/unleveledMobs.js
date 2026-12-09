// MB-F: UNLEVELED MOBS 1.01 (JayH, Nexus 51, MIT) - the law off the shipped source
// (vendor/unleveled-mobs/src/UnleveledMobsMod.cs InitMod): the mod rewrites 38 of DFU's 45 random-encounter tables in
// place at Awake - the nineteen dungeon types, the underwater table and the first eighteen wilderness tables - so an
// enemy of each place is the same at every level, the twenty slots a level picks among filled by the place rather than
// by a ladder of difficulty; tables 38-44 keep DFU's own. The tables are carried as data (vendor/unleveled-mobs/
// tables.json, generated from the source and checked against it by the test); the port's encounter-table door reads
// them as a selector, so every reader rolls from the mod's table while its switch is on (default OFF: a rebalance).
import TABLES from '../../vendor/unleveled-mobs/tables.json' with { type: 'json' };
import { modSetting } from '../systems/modSettings.js';
import { registerEncounterTableSelector, hasEncounterTableSelector } from './encounterTableDoor.js';

export const UNLEVELED_MOBS_VENDOR = 'unleveled-mobs';
/** A table is twenty slots, as RandomEncounterTable.Enemies has them. */
export const TABLE_SLOTS = 20;

/** The mod's tables by index, each twenty mobile ids, frozen; a malformed row (not twenty ids) is left out, said once. */
export function readUnleveledTables(json = TABLES) {
  const out = new Map();
  for (const [k, ids] of Object.entries(json?.tables ?? {})) {
    const index = Number(k);
    if (!Number.isInteger(index) || index < 0 || !Array.isArray(ids) || ids.length !== TABLE_SLOTS || !ids.every((id) => Number.isInteger(id) && id >= 0)) { console.warn(`[unleveledMobs] table ${k} is not twenty mobile ids - left as DFU has it`); continue; }
    out.set(index, Object.freeze([...ids]));
  }
  return out;
}
const _tables = readUnleveledTables();
/** The indices the mod rewrites, ascending. */
export const unleveledIndices = (tables = _tables) => [...tables.keys()].sort((a, b) => a - b);
/** The mod's switch, read live (DFU: the mod loaded). */
export const unleveledMobsOn = (read = (k) => modSetting(UNLEVELED_MOBS_VENDOR, k)) => read('Enabled') === true;

/**
 * InitMod's write, as a selector on the encounter-table door: the mod's table for an index while the switch is on,
 * else null (DFU's own stands). A roll every machine must agree on sees the one table too (`choices`).
 */
export function createUnleveledSelector({ on = unleveledMobsOn, tables = _tables } = {}) {
  const table = (index) => (on() ? tables.get(index) ?? null : null);
  return Object.freeze({ table: (index) => table(index), choices: (index) => { const t = table(index); return t ? [t] : null; } });
}
let _selector = null;
/** One call per boot: the selector stands on the door (systems/worldTick.js installs the mods once). */
export function installUnleveledMobs(opts = {}) {
  if (_selector && hasEncounterTableSelector(_selector)) return _selector;
  _selector = createUnleveledSelector(opts);
  registerEncounterTableSelector(_selector);
  return _selector;
}
export function _resetUnleveledMobsForTests() { _selector = null; }
