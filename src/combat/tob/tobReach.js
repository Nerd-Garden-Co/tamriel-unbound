// @ts-check
// M2-3: Tome of Battle's REACH and CLEAVE of the weapon in hand (vendor/tome-of-battle/il/Tome_of_Battle.il.txt
// GetWeaponReach rva=8a14, GetWeaponCleave rva=8c84, their off-hand twins rva=8f1c / 9170 - the same law read off the
// off-hand renderer - and CalculateSwingModifiers rva=b4d4, the FormulaHelper override that re-maps the swing's own
// to-hit and damage terms). Pure: the hosts hand in the weapon type, the state and the template.
import { T } from './tobTunables.js';
import { roundHalfEven as rnd } from '../weapon/weaponWidgetMotion.js';   // Mathf.RoundToInt rounds half to even

/** FPSWeapon.WeaponStates. */
export const WS = Object.freeze({ Idle: 0, StrikeDown: 1, StrikeDownLeft: 2, StrikeLeft: 3, StrikeRight: 4, StrikeDownRight: 5, StrikeUp: 6 });
export const WT_BOW = 14, WT_MELEE = 15, WT_WERECREATURE = 16;
/** The kicks' states: the fists reach half again as far and cleave twice (a kick is the leg). */
/** @type {readonly number[]} */
const KICK_STATES = Object.freeze([WS.StrikeLeft, WS.StrikeDown, WS.StrikeUp]);

const stat = (template, tun, which) => (Object.hasOwn(TOB_WEAPON_KEYS, template) ? T(tun, `tob.weapon.${template}.${which}`) : null);
/** The templates the Variables table names (the fists' row is `fists`). */
export const TOB_WEAPON_KEYS = Object.freeze({ 113: 1, 114: 1, 115: 1, 116: 1, 117: 1, 118: 1, 119: 1, 120: 1, 121: 1, 122: 1, 123: 1, 124: 1, 125: 1, 126: 1, 127: 1, 128: 1, 513: 1, 514: 1 });

/** registerWeaponOverride's rows (the Addendum's): template -> { reach, cleave, reloadTime, drawZoom, drawScale, drawTime, missileSpeed, missileSpread }. */
export const emptyOverrides = () => new Map();
export function registerWeaponOverride(overrides, row) {
  const [templateIndex, reach, cleave, reloadTime, drawZoom, drawScale, drawTime, missileSpeed, missileSpread] = row;
  overrides.set(templateIndex, Object.freeze({ reach, cleave, reloadTime, drawZoom, drawScale, drawTime, missileSpeed, missileSpread }));
  return overrides;
}

/**
 * GetWeaponReach: the fists' reach (x1.5 on a kick), the werecreature's claws x1.5, a registered override's (rounded to
 * a whole metre after the multiplier), else the Variables row; nothing in the table reaches 0; all x ReachMultiplier.
 * @param {{ weaponType: number, state: number, templateIndex?: number|null }} w
 */
export function weaponReach(w, overrides = null, tun = null) {
  const mult = T(tun, 'tob.hitDetection.reachMultiplier');
  if (w.weaponType === WT_MELEE) {
    let r = T(tun, 'tob.weapon.fists.reach');
    if (KICK_STATES.includes(w.state)) r *= 1.5;
    return r * mult;
  }
  if (w.weaponType === WT_WERECREATURE) return T(tun, 'tob.weapon.fists.reach') * 1.5 * mult;
  const o = overrides?.get(w.templateIndex);
  if (o) return rnd(o.reach * mult);
  return (stat(w.templateIndex, tun, 'reach') ?? 0) * mult;
}

/** GetWeaponCleave: 200 unless the table says; the fists' doubled on a kick, the claws' doubled; an override's; all
 *  x StartingCleaveMultiplier, rounded. */
export function weaponCleave(w, overrides = null, tun = null) {
  const mult = T(tun, 'tob.hitDetection.startingCleaveMultiplier');
  let c = 200;
  if (w.weaponType === WT_MELEE) {
    c = Math.trunc(T(tun, 'tob.weapon.fists.cleave'));
    if (KICK_STATES.includes(w.state)) c = rnd(c * 2);
    return rnd(c * mult);
  }
  if (w.weaponType === WT_WERECREATURE) return rnd(Math.trunc(T(tun, 'tob.weapon.fists.cleave')) * 2 * mult);
  const o = overrides?.get(w.templateIndex);
  if (o) return rnd(o.cleave * mult);
  const s = stat(w.templateIndex, tun, 'cleave');
  if (s != null) c = Math.trunc(s);
  return rnd(c * mult);
}

/** The off hand's reach and cleave: the same law read off the off-hand renderer's weapon (GetOffHandWeaponReach /
 *  Cleave are the main ones with the renderer swapped), then the DualWielding effectiveness shares (DoCleave's caller
 *  applies them on the off-hand swing: offHandReachMod / offHandCleaveMod - see tobDualWield.js). */
export const offHandWeaponReach = (w, overrides = null, tun = null) => weaponReach(w, overrides, tun);
export const offHandWeaponCleave = (w, overrides = null, tun = null) => weaponCleave(w, overrides, tun);

/** CalculateSwingModifiers (the FormulaHelper override): the mod's own terms by state - a sideways swing sure and
 *  light, a thrust heavy and wild - then the weapon's own damage nudge on every strike and on the thrust. */
const BY_STATE = Object.freeze({
  [WS.StrikeRight]: Object.freeze({ toHit: 10, damage: -2 }), [WS.StrikeLeft]: Object.freeze({ toHit: 10, damage: -2 }),
  [WS.StrikeDownRight]: Object.freeze({ toHit: 0, damage: 0 }), [WS.StrikeDownLeft]: Object.freeze({ toHit: 0, damage: 0 }),
  [WS.StrikeDown]: Object.freeze({ toHit: -5, damage: 4 }), [WS.StrikeUp]: Object.freeze({ toHit: -10, damage: 2 }),
});
/** [every strike, the thrust (StrikeUp)] damage mods by template; fists and the claws answer 0 on all. */
export const WEAPON_DAMAGE_NUDGE = Object.freeze({
  113: Object.freeze([-1, 3]), 114: Object.freeze([1, -3]), 115: Object.freeze([0, 0]), 116: Object.freeze([0, 0]), 117: Object.freeze([1, -3]),
  118: Object.freeze([1, -3]), 119: Object.freeze([1, -3]), 120: Object.freeze([0, 0]), 121: Object.freeze([1, -3]), 122: Object.freeze([0, 0]),
  123: Object.freeze([1, -3]), 124: Object.freeze([0, 0]), 125: Object.freeze([1, -3]), 126: Object.freeze([0, 0]), 127: Object.freeze([2, -6]),
  128: Object.freeze([1, -3]), 513: Object.freeze([2, -6]), 514: Object.freeze([1, -3]),
});
export function swingModifiers(w) {
  if (!w) return { toHit: 0, damage: 0 };
  const base = BY_STATE[w.state] ?? { toHit: 0, damage: 0 };
  let damage = base.damage;
  if (w.weaponType === WT_MELEE || w.weaponType === WT_WERECREATURE) { if (w.state >= 1 && w.state <= 6) damage = 0; }
  else {
    const n = WEAPON_DAMAGE_NUDGE[w.templateIndex];
    if (n && w.state >= 1 && w.state <= 6) damage = w.state === WS.StrikeUp ? n[1] : n[0];
  }
  return { toHit: base.toHit, damage };
}
