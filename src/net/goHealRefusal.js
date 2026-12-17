// @ts-check
// WHY A SERVED HEAL WAS REFUSED. The server's heal, potion and rest receipts name a reason (ActionReason 26-31, 35 and the
// gateway's own) that the client collapsed to "false": the bottle stayed and nothing was said. One table turns the
// reason into the player's line, so a drink the stored sheet does not carry, a service the standing does not earn or a
// purse that cannot pay is read as such and never as a silent nothing. The foes' host is the one sayer of these: every
// refused receipt (a heal, a potion, a rest) passes its door, so the asker's own door says nothing of a receipt it got.
import { t } from '../systems/textManager.js';
import { ActionReason } from './goGatewaySchema.js';

/** The line a refused heal says, or null for a reason that has no words of its own (the caller keeps its generic line). @param {number} reason */
export function healRefusalWord(reason) {
  switch (reason | 0) {
    case ActionReason.NO_POTION: return t('net.go.heal.noPotion', 'The realm finds no such bottle in your pack.');
    case ActionReason.NO_HEAL: return t('net.go.heal.noHeal', 'The realm does not serve that kind of heal.');
    case ActionReason.NO_ITEM: return t('net.go.heal.noItem', 'The realm finds no such item in your pack.');
    case ActionReason.NO_GOLD: return t('net.go.heal.noGold', 'The realm says your purse cannot pay for that.');
    case ActionReason.NO_STANDING: return t('net.go.heal.noStanding', 'The realm says your standing does not earn that service.');
    case ActionReason.NO_TRAVEL: return t('net.go.heal.noTravel', 'The realm paid no journey that would rest you.');
    case ActionReason.COOLDOWN: return t('net.go.heal.cooldown', 'The realm will not serve that again so soon.');
    case ActionReason.RATE_LIMITED: return t('net.go.heal.rateLimited', 'Too many asks of the realm at once.');
    case ActionReason.WITHHELD: return t('net.go.heal.withheld', 'That heal is held on this realm for now.');
    case ActionReason.NO_SHEET: return t('net.go.heal.noSheet', 'The realm does not know your character yet.');
    case ActionReason.ENEMIES_NEAR: return t('net.go.heal.enemiesNear', 'The realm will not serve that here: a foe hunts you.');
    default: return null;
  }
}
