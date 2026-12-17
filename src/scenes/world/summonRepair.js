// @ts-check
// SUMMON-REPAIR (lane PARK-1, 2026-11-28; U08, S33b) - A STAFF REPAIR OF ONE REALM CHARACTER'S ONE DOOR (net/repairLaw.js:
// the repair as asked, checked; the repair on a save; a flag as an operator types it) - the one law the account service's
// review act and the operator's tool (tools/realmReview.mjs `repair`) read. One switch: HELD_FEATURES `summon-repair` -
// held, no repair is checked, applied or sent: the tool knows no `repair` act, a save is never mended. Shipped 2026-12-13:
// the realmReview.mjs arm reads the door and the account service's /v1/mod/realm-repair route serves it behind its own gate.
import { isFeatureHeld } from '../../systems/heldFeatures.js';
import { REPAIR_FLAGS, REPAIR_GOLD_MAX, REPAIR_FACTION_MAX, REPAIR_TICKET_RE, repairOf, applyRepair, repairFlagOf } from '../../net/repairLaw.js';

export const SUMMON_REPAIR_ID = 'summon-repair';
export const SUMMON_REPAIR_WITHHELD = Object.freeze({ ok: false, error: 'withheld' });
export const REPAIR_PATH = '/v1/mod/realm-repair';
const REALM_ID_RE = /^r[0-9a-f]{20}$/;

/** @type {boolean | null} */ let _heldForTests = null;
export function _setSummonRepairHeldForTests(/** @type {boolean | null} */ v) { _heldForTests = v; }
export const summonRepairOn = () => !(_heldForTests ?? isFeatureHeld(SUMMON_REPAIR_ID));

/** Every door shut: no repair checked, applied or sent. */
export function heldSummonRepair() {
  return Object.freeze({ on: false, bounds: () => null, repairOf: () => null, flagOf: () => null, apply: () => SUMMON_REPAIR_WITHHELD, request: () => null });
}

/** The doors: the law's bounds, a repair checked, a flag read, the repair on a save, and the operator's command
 *  (`rest` after `repair`: id, ticket, faction, flag, gold, note...) as the route and body - or null for a command the law refuses. */
export function createSummonRepair() {
  if (!summonRepairOn()) return heldSummonRepair();
  return Object.freeze({
    on: true,
    bounds: () => Object.freeze({ flags: REPAIR_FLAGS, goldMax: REPAIR_GOLD_MAX, factionMax: REPAIR_FACTION_MAX, ticket: REPAIR_TICKET_RE }),
    repairOf,
    flagOf: repairFlagOf,
    apply: applyRepair,
    request: (/** @type {string[]} */ rest) => {
      if (!Array.isArray(rest) || rest.length < 5 || !REALM_ID_RE.test(rest[0])) return null;
      const [id, ticket, faction, flag, gold] = rest;
      const repair = repairOf({ ticket, faction: /^[0-9]+$/.test(faction) ? Number(faction) : NaN, flag: repairFlagOf(flag), gold: /^[0-9]+$/.test(gold) ? Number(gold) : NaN });
      const note = rest.slice(5).join(' ');
      return repair ? { path: REPAIR_PATH, body: { id, ...repair, ...(note ? { note } : {}) } } : null;
    },
  });
}
