// Lands the host's frame events at the Rust stage's scope, plus the scene's own doors the stage leaves to hosts: the
// camera shake and a ceiling room's door locks. Puffs, rocks and the glyph's blindness have no door in the dungeon
// hosts yet and pass through untouched.
import { shakeStrength, SHAKE_MAX_DEGREES } from '../../systems/dungeon/traps/notice.js';

const hitAmount = (h) => {
  const a = h.amount ?? h.hit?.amount;
  return Number.isFinite(a) && a > 0 ? Math.trunc(a) : 0;
};

/**
 * hooks:
 *   playClip(clip, volume)      - SoundClips index already resolved by the caller, or a name->index map in `sounds`
 *   sounds                      - { [name]: clipIndex } so this module need not import SoundClips
 *   pushSystem(text)            - the HUD line
 *   damagePlayer(amount)        - the player's hurt
 *   damageFoe(id, amount)       - the foe's hurt (id is the living row's id, e.g. 'foe:7')
 *   makeEnemiesHostile()        - the area turns
 *   tallyStealth()              - a hidden-trap detection taught Stealth
 *   shakeCamera(degrees)        - the host's camera shake, as DungeonTrapsMod.Shake's strength at the player
 *   setDoor({ id, shut, lock }) - a door of the room a ceiling sprung on or let go
 * playerPos: the player's feet, which the shake's strength is measured from.
 */
export function applyTrapFrame(ev, hooks = {}, playerPos = null) {
  const { playClip = null, sounds = {}, pushSystem = null, damagePlayer = null, damageFoe = null, makeEnemiesHostile = null, tallyStealth = null, shakeCamera = null, setDoor = null } = hooks;
  for (const s of ev.sounds ?? []) {
    const clip = sounds[s.name];
    if (clip != null && playClip) playClip(clip, s.volume ?? 1);
  }
  for (const t of ev.texts ?? []) pushSystem?.(t);
  for (const h of ev.hits ?? []) {
    const amount = hitAmount(h);
    if (amount <= 0) continue;
    const id = h.id ?? h.hit?.id;
    if (id === 'player') damagePlayer?.(amount);
    else if (typeof id === 'string' && id.startsWith('foe:')) damageFoe?.(id, amount);
  }
  for (const n of ev.noticed ?? []) if (n.tally != null) tallyStealth?.();
  if ((ev.alerts ?? []).length) makeEnemiesHostile?.();
  for (const at of ev.shakes ?? []) {
    const strength = playerPos && at ? shakeStrength(playerPos, at) : 0;
    if (strength > 0) shakeCamera?.(strength * SHAKE_MAX_DEGREES);
  }
  for (const d of ev.doors ?? []) setDoor?.(d);
}
