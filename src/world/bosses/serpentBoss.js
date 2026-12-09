// @ts-check
// SERPENT BOSS — the Sea Serpent world event, as a WorldBoss. Its fight, omen, compass
// and spoils live in bootWorld (world.js SERPENT1); this factory wraps them into the
// registry's shape so the host ticks it by iterating WORLD_BOSSES, never by name.

import { registerWorldBoss } from '../worldBosses.js';

/**
 * @param {{ serpentFrame: () => void, serpentOmen?: any, serpentCompassMark?: () => any, serpentSpoilsSaved?: (w: any) => void }} scope
 */
export const createSerpentBoss = (scope) => ({
  id: 'serpent',
  name: 'The Sea Serpent',
  frame: (/** @type {number} */ dt) => { try { scope.serpentFrame(); } catch { /* the serpent's frame is its own */ } },
  omen: () => { try { scope.serpentOmen?.frame?.(); } catch { /* no omen this tick */ } },
  compassMark: () => { try { return scope.serpentCompassMark?.() ?? null; } catch { return null; } },
  spoilsSaved: (/** @type {any} */ w) => { try { scope.serpentSpoilsSaved?.(w); } catch { /* no spoils to keep */ } },
});

/** Register it with the world's one registry. */
export const installSerpentBoss = (scope) => registerWorldBoss(createSerpentBoss(scope));