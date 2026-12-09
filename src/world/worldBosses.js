// @ts-check
// WORLD BOSSES — one clean home for every shared-world boss event.
//
// The owner: "make world boss events one thing so it can be built on and more added
// in one clean area/file." A boss here is a life-cycle, not a fight: OMEN (announce on
// the shared-clock timer) → SITE (where it stands, scanned over the map files) → FIGHT
// (the screen's half, ticked each frame) → SPOILS (what it leaves, saved and collected).
// A compass mark rides the whole life. Every boss answers the same six hooks; the host
// (bootWorld) calls them on one shared clock, so a new boss is ONE entry, not new seams.
//
// The three that exist today are the Sea Serpent (SERPENT1), the Oblivion Gate (WB1)
// and the town Raid (RAID). Each lives in its own module and registers here; the host
// never names them again — it iterates WORLD_BOSSES.

/** The one shape every boss fills. `frame` is the only required hook (an idler no-ops
 *  the rest); the others answer when the boss is due and null/absent when not. */
/**
 * @typedef {{
 *   id: string,
 *   name: string,
 *   compassMark?: () => ({ x: number, y: number, label: string } | null),
 *   omen?: () => void,
 *   frame: (dt: number) => void,
 *   spoilsSaved?: (writer: any) => void,
 * }} WorldBoss
 */

/** @type {Map<string, WorldBoss>} */
const BOSSES = new Map();

/**
 * Register a boss. One call, idempotent — the same id replaces, so a hot-reloaded
 * module re-registers cleanly. Answers false if the id was already taken by another.
 * @param {WorldBoss} boss
 */
export const registerWorldBoss = (boss) => {
  if (!boss || typeof boss.id !== 'string' || typeof boss.frame !== 'function') return false;
  const had = BOSSES.has(boss.id);
  BOSSES.set(boss.id, boss);
  return !had;
};

/** Every registered boss, in registration order. */
export const worldBosses = () => [...BOSSES.values()];

/** The one boss by id, or null. */
export const worldBoss = (id) => BOSSES.get(id) ?? null;

/** Tick every boss's frame — the host's one call per frame. */
export const tickWorldBosses = (/** @type {number} */ dt) => {
  for (const b of BOSSES.values()) {
    try { b.frame(dt); } catch (e) { /* a boss's frame never takes the host's frame down */ }
  }
};

/** Fire every boss's omen (the host calls once a shared-clock minute). */
export const omenWorldBosses = () => {
  for (const b of BOSSES.values()) {
    try { b.omen?.(); } catch (e) { /* an omen's word is best-effort */ }
  }
};

/** Collect every boss's compass mark due this frame. */
export const worldBossMarks = () => {
  const out = [];
  for (const b of BOSSES.values()) {
    try { const m = b.compassMark?.(); if (m) out.push({ boss: b.id, ...m }); } catch { /* no mark */ }
  }
  return out;
};

/** Hand a save-writer to every boss that keeps spoils. */
export const worldBossSpoilsSaved = (/** @type {any} */ writer) => {
  for (const b of BOSSES.values()) {
    try { b.spoilsSaved?.(writer); } catch (e) { /* a spoils write is best-effort */ }
  }
};

/** Clear the registry (test door). */
export const _resetWorldBossesForTests = () => BOSSES.clear();