// @ts-check
// BOSSES — the door that registers every world boss. bootWorld calls installCoreBosses
// once with its own closures; after that the host only ever iterates WORLD_BOSSES.

import { installSerpentBoss } from './serpentBoss.js';
import { installGateBoss } from './gateBoss.js';
import { installRaidBoss } from './raidBoss.js';

/**
 * Register the three core bosses from bootWorld's closures. Idempotent — re-registering
 * replaces each, so a load/rejoin re-wires cleanly.
 * @param {{ serpentFrame: () => void, serpentOmen?: any, serpentCompassMark?: () => any, serpentSpoilsSaved?: (w: any) => void,
 *   gateFrame: () => void, gateOmen?: any, gateCompassMark?: () => any, gateSpoilsSaved?: (w: any) => void,
 *   raidFrame: (dt: number) => void, raidCompassMark?: () => any, raidSpoilsSaved?: (w: any) => void }} scope
 */
export const installCoreBosses = (scope) => {
  installSerpentBoss(scope);
  installGateBoss(scope);
  installRaidBoss(scope);
};