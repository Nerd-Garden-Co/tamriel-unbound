// Dungeon Traps - the player's hands on the laid traps. The reach is the Rust stage's trap_in_front over the same
// ruleset rows, so both trees agree on what a press touches.
import { tunableOf } from '../../net/rulesetTunables.js';
import { rulesetRows } from '../../systems/rulesetRows.js';
import { KIND } from '../../systems/dungeon/traps/rules.js';
import { boundsCenter } from '../../systems/dungeon/traps/vec.js';
import { ARROW_SHOT_RADIUS, SPELL_SHOT_RADIUS } from '../../systems/dungeon/traps/shots.js';
import { skillValue, tallySkill, SKILLS } from '../../systems/skills.js';
import { applyTrapFrame } from './apply.js';

export const PRESS_TUNABLES = Object.freeze({ 'dungeon.host.PRESS_REACH': 2.5, 'dungeon.host.PRESS_FACING': 0.2 });
const CEILING_KINDS = Object.freeze([KIND.SquareCeiling, KIND.RectCeiling, KIND.ClosingWalls]);

// The mod gives no handle to a blade or to a room trap without its lever, and the chest is the treasure pile the loot
// ladder already opens.
const UNPRESSED = Object.freeze([KIND.Blade, KIND.Chest]);
const pressable = (t) => {
  if (!t.detected || t.disarmed || t.busy || UNPRESSED.includes(t.kind)) return false;
  return !CEILING_KINDS.includes(t.kind) || !!t.hasSwitch;
};

// A room trap is pressed at its lever on the wall, never at the room's middle.
export const handSpot = (t) => (t.hasSwitch && t.switchBounds ? boundsCenter(t.switchBounds) : t.at);

export function trapInFront(traps, feet, look, rows = rulesetRows()) {
  const reach = tunableOf(rows, 'dungeon.host.PRESS_REACH', PRESS_TUNABLES['dungeon.host.PRESS_REACH']);
  const facing = tunableOf(rows, 'dungeon.host.PRESS_FACING', PRESS_TUNABLES['dungeon.host.PRESS_FACING']);
  const flat = Math.hypot(look[0], look[2]);
  if (!(flat > 0) || !feet) return null;
  const fx = look[0] / flat, fz = look[2] / flat;
  let best = null;
  for (const t of traps) {
    if (!pressable(t)) continue;
    const at = handSpot(t);
    const tx = at[0] - feet[0], tz = at[2] - feet[2];
    const d = Math.hypot(tx, tz);
    if (d > reach || (d > 0.05 && (tx * fx + tz * fz) / d < facing)) continue;
    if (!best || d < best.distance) best = { trap: t, distance: d };
  }
  return best;
}

export const disarmSkillOf = (player, trap) => skillValue(player, SKILLS[trap.kit?.disarmSkill] ?? SKILLS.Lockpicking);

// Trap.Interact tallies the disarm skill before it rolls, so every steal attempt counts a use, a fumble included.
export function landPress(ev, player, hooks = {}, feet = null) {
  if (ev.tally != null && SKILLS[ev.tally] != null) tallySkill(player, SKILLS[ev.tally], 1);
  applyTrapFrame({ texts: ev.text ? [ev.text] : [], sounds: ev.sound ? [{ name: ev.sound, volume: 1 }] : [], hits: ev.burns ?? [], doors: ev.doors ?? [] }, hooks, feet);
}

// A peer's shaft drawn for show is the peer's own to land, so it strikes nothing here.
export function trapMissiles(missiles) {
  const out = [];
  for (const m of missiles ?? []) {
    if (!m || m.dead || m.visual || !m.pos) continue;
    out.push({ id: m, pos: m.pos, byPlayer: m.fromPlayer === true, radius: m.arrow ? ARROW_SHOT_RADIUS : SPELL_SHOT_RADIUS });
  }
  return out;
}

export function landShots(shots, hooks = {}, feet = null) {
  if (!shots.length) return;
  applyTrapFrame({
    texts: shots.map((s) => s.text).filter(Boolean),
    sounds: shots.filter((s) => s.sound).map((s) => ({ name: s.sound, volume: 1 })),
    doors: shots.flatMap((s) => s.doors ?? []),
  }, hooks, feet);
}
