// @ts-check
// RAID BOSS — the town Raid world event (RAID), as a WorldBoss. Its fight lives in
// bootWorld (raidingPartiesFrame); this wraps it into the registry's shape.

import { registerWorldBoss } from '../worldBosses.js';

/**
 * @param {{ raidFrame: (dt: number) => void, raidCompassMark?: () => any, raidSpoilsSaved?: (w: any) => void }} scope
 */
export const createRaidBoss = (scope) => ({
  id: 'raid',
  name: 'The Town Raid',
  frame: (/** @type {number} */ dt) => { try { scope.raidFrame(dt); } catch { /* the raid's frame is its own */ } },
  compassMark: () => { try { return scope.raidCompassMark?.() ?? null; } catch { return null; } },
  spoilsSaved: (/** @type {any} */ w) => { try { scope.raidSpoilsSaved?.(w); } catch { /* no spoils to keep */ } },
});

export const installRaidBoss = (scope) => registerWorldBoss(createRaidBoss(scope));