// Dungeon Traps 1.2.1 (GoatBoy-11) - Projectiles.cs's ShotTracker: arrows, target spells and thrown Physical Items
// crossing a trip wire or striking a room trap's lever set it off. Each frame the path every missile moved along
// is tested against the traps' shot targets (their bounds grown by the missile's radius); plates are no targets.
import { boundsContains, boundsExpand, boundsIntersectRay, norm, sub } from './vec.js';
import { KIND } from './rules.js';
import { shotTarget as boulderTarget } from './boulder.js';
import { shotTarget as ceilingTarget } from './ceilings.js';
import { netShotTarget } from './drops.js';

export const ARROW_SHOT_RADIUS = 0.05, SPELL_SHOT_RADIUS = 0.2, ITEM_SHOT_RADIUS = 0.1;

/** Trap.ShotTarget: the wire (boulder, net) or the lever (ceiling, walls) in world bounds; null for the rest. */
export function shotTarget(trap) {
  switch (trap.kind) {
    case KIND.Boulder: return boulderTarget(trap);
    case KIND.Net: return netShotTarget(trap);
    case KIND.SquareCeiling: case KIND.RectCeiling: case KIND.ClosingWalls: return ceilingTarget(trap);
    default: return null;
  }
}

/** A tracker: the last position of every missile by id. */
export const newShotTracker = () => ({ last: new Map(), hits: 0 });

/**
 * ShotTracker.Update over `missiles` = [{ id, pos, byPlayer, radius }]: a missile that moved since last frame is a
 * ray from there; a target that holds its new point or that the ray meets within the step is struck. Missiles
 * not seen this frame are forgotten. Returns [{ trap, byPlayer }].
 */
export function trackShots(tracker, traps, missiles) {
  const targets = [];
  for (const t of traps) { const b = shotTarget(t); if (b) targets.push({ trap: t, bounds: b }); }
  if (targets.length === 0) { tracker.last.clear(); return []; }
  const seen = new Set(), struck = [];
  for (const m of missiles) {
    seen.add(m.id);
    const was = tracker.last.get(m.id);
    if (was && (was[0] !== m.pos[0] || was[1] !== m.pos[1] || was[2] !== m.pos[2])) {
      const step = sub(m.pos, was);
      const length = Math.hypot(step[0], step[1], step[2]);
      const dir = norm(step);
      for (const t of targets) {
        const b = boundsExpand(t.bounds, m.radius * 2);
        const hit = boundsIntersectRay(b, was, dir);
        if (boundsContains(b, m.pos) || (hit != null && hit <= length)) { tracker.hits++; struck.push({ trap: t.trap, byPlayer: !!m.byPlayer }); }
      }
    }
    tracker.last.set(m.id, [...m.pos]);
  }
  for (const id of [...tracker.last.keys()]) if (!seen.has(id)) tracker.last.delete(id);
  return struck;
}
