// @ts-check
// PAD HOOKS - the world's seam: the pure answers scenes/world.js's inputHooks give the pad. A node's list is the
// plaque's rows under a `prof:` key (scenes/gatherHost.js menuKey), and it steps only past one row (the choice arm), so a
// one-row node is no list; afloat is either swimmer flag (outdoors isPlayerSwimming, Deep Waters' swimming) or a levitator.

/**
 * @param {{ key?: unknown }|null|undefined} lit the plaque's lit action (systems/quickLoot.js plaqueActionSelection)
 * @param {(key: string) => ({ actions?: readonly unknown[] }|null|undefined)} hoverName the gather host's rows by key
 */
export const profListUp = (lit, hoverName) => typeof lit?.key === 'string' && lit.key.startsWith('prof:') && (hoverName(lit.key)?.actions?.length ?? 0) > 1;

/** @param {{ swimming?: unknown, isPlayerSwimming?: unknown, levitating?: unknown }|null|undefined} player */
export const playerFloating = (player) => !!(player?.swimming || player?.isPlayerSwimming || player?.levitating);
