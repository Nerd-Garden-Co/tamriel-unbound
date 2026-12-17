// @ts-check
// What the server's verdict on my swing plays. The client predicts only the swing itself (the weapon's frames and its
// whoosh); whether it landed, for how much, and whether it slew are the server's, and come back as the receipt. A hit
// plays the confirm stack on the struck foe - its hit sound, the blood, the flash, the stagger and the hitstop on its
// frame clock - and a refusal plays the word that says why, never damage. A miss plays nothing more: the whoosh was it.
import { t } from '../systems/textManager.js';
import { ActionReason } from '../net/goGatewaySchema.js';   // the generated reason numbers
import { weaponTypeForItem, WEAPON_TYPES } from '../combat/fpsWeapon.js';
import { getItemHands, ITEM_HANDS } from '../characters/equipTable.js';
import { foeTun } from './serverFoesTunables.js';

/** The receipt's reason words (the partition's refusals, 1-6 the gateway's first, 7-11 the server sheet's). */
export const RECEIPT_REASON = Object.freeze(Object.fromEntries(['OUT_OF_REACH', 'NO_LINE_OF_SIGHT', 'COOLDOWN', 'TARGET_DEAD', 'WITHHELD', 'NOT_YOURS', 'NOT_DRAWN', 'NO_SHEET', 'RATE_LIMITED', 'UNKNOWN_TARGET', 'NO_BOW'].map((k) => [k, ActionReason[k]])));

/** How heavy a weapon's blow reads: a dagger's or a fist's light, a one-handed sword's medium, an axe's, a mace's or
 *  any two-handed weapon's (a staff is one) heavy. @param {any} weapon */
export function hitClassOf(weapon) {
  const type = weaponTypeForItem(weapon);
  if (weapon && type !== WEAPON_TYPES.Bow && getItemHands(weapon) === ITEM_HANDS.Both) return 'heavy';
  switch (type) {
    case WEAPON_TYPES.LongBlade: case WEAPON_TYPES.LongBlade_Magic: return 'medium';
    case WEAPON_TYPES.Mace: case WEAPON_TYPES.Mace_Magic: case WEAPON_TYPES.Flail: case WEAPON_TYPES.Flail_Magic:
    case WEAPON_TYPES.Warhammer: case WEAPON_TYPES.Warhammer_Magic: case WEAPON_TYPES.Battleaxe: case WEAPON_TYPES.Battleaxe_Magic: return 'heavy';
    default: return 'light';
  }
}

/** The hitstop on the struck sprite's frame clock, in ms: by the blow's class, the slaying blow its own; halved under
 *  reduced motion. @param {'light'|'medium'|'heavy'} cls @param {boolean} slain */
export function stopMsOf(cls, slain, { tun = null, reduced = false } = {}) {
  const key = slain ? 'feel.hit.STOP_MS.kill' : cls === 'heavy' ? 'feel.hit.STOP_MS.heavy' : cls === 'medium' ? 'feel.hit.STOP_MS.medium' : 'feel.hit.STOP_MS.light';
  const ms = foeTun(tun, key);
  return reduced ? ms / 2 : ms;
}

/** The word a refused swing says, or null for the refusals that are a plain whiff (out of reach, something in the way)
 *  - the swing's own whoosh already said those. @param {number} reason */
export function refusalWord(reason) {
  switch (reason) {
    case RECEIPT_REASON.COOLDOWN: return t('net.go.foe.cooldown', 'Your arm is still coming round.');
    case RECEIPT_REASON.TARGET_DEAD: return t('net.go.foe.dead', 'It is already dead.');
    case RECEIPT_REASON.WITHHELD: return t('net.go.foe.withheld', 'That fight is held on this realm.');
    case RECEIPT_REASON.NOT_YOURS: return t('net.go.foe.notYours', 'That foe is not yours to strike.');
    case RECEIPT_REASON.NOT_DRAWN: return t('net.go.foe.notDrawn', 'Your weapon is not drawn.');
    case RECEIPT_REASON.NO_SHEET: return t('net.go.foe.noSheet', 'The server does not know your character yet.');
    case RECEIPT_REASON.RATE_LIMITED: return t('net.go.foe.rateLimited', 'Too many blows at once.');
    case RECEIPT_REASON.UNKNOWN_TARGET: return t('net.go.foe.gone', 'It is not there to strike.');
    case RECEIPT_REASON.NO_BOW: return t('net.go.foe.noBow', 'The realm does not know your bow yet.');
    default: return null;
  }
}

/** The line a claimant reads when the partition restarted without the pile they could have searched. */
/** The server's word on a refused judgement of a revenant: whose it is, whether it still stands. @param {number} reason */
export function revenantActWord(reason) {
  switch (reason) {
    case RECEIPT_REASON.NOT_YOURS: return t('net.go.revenant.notYours', 'That revenant is not yours to judge.');
    case RECEIPT_REASON.UNKNOWN_TARGET: case RECEIPT_REASON.TARGET_DEAD: return t('net.go.revenant.gone', 'It is already gone.');
    default: return t('net.go.revenant.notBeaten', 'It is not beaten.');
  }
}

export const pileLostWord = (foe = '') => foe
  ? t('net.go.loot.lostNamed', 'The remains of the {foe} you could have searched were lost when the world restarted.', { foe })
  : t('net.go.loot.lost', 'The remains you could have searched were lost when the world restarted.');

/** One receipt's feel. `r` is the session's settled verdict ({status, damage, slain, reason} and, where the gateway says
 *  them, `hit` and `foeHp`); without `hit` a blow with damage is a hit and one without is read as a miss - the server's
 *  floor and its miss look alike until the word arrives. @param {any} r */
export function feelOf(r, { weapon = null, tun = null, reduced = false } = {}) {
  const status = r?.status;
  const damage = Number.isFinite(r?.damage) ? r.damage : 0;
  const foeHp = Number.isFinite(r?.foeHp) && r.foeHp >= 0 ? r.foeHp : null;   // -1 is the server's "not known" (a refusal, a shaft or bolt still in flight), never a health
  const none = { kind: 'miss', damage: 0, foeHp, stopMs: 0, hitSound: false, blood: false, flash: false, hurt: false, credit: false, parry: false, word: null };
  if (status === 'APPLIED') {
    const slain = r.slain === true;
    const hit = slain || (typeof r.hit === 'boolean' ? r.hit : damage > 0);
    if (slain) return { ...none, kind: 'kill', damage, foeHp: 0, stopMs: stopMsOf(hitClassOf(weapon), true, { tun, reduced }), hitSound: true, blood: true, flash: true, credit: true };
    if (hit && damage > 0) return { ...none, kind: 'hit', damage, stopMs: stopMsOf(hitClassOf(weapon), false, { tun, reduced }), hitSound: true, blood: true, flash: true, hurt: true };
    if (hit) return { ...none, kind: 'nothing', parry: true };
    return none;
  }
  if (status === 'REJECTED') {
    const word = refusalWord(r.reason | 0);
    return word ? { ...none, kind: 'refused', word } : none;
  }
  if (status === 'NOT_ENABLED') return { ...none, kind: 'not-enabled', word: t('net.go.foe.notEnabled', 'The server is not taking blows yet.') };
  return { ...none, kind: 'unknown', word: t('net.go.foe.noAnswer', 'The server did not answer the blow.') };
}
