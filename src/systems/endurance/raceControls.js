// @ts-check
// ER-5 (design "Controls"; ENDURANCE-PLAN default 11): the rider's inputs as a state machine over held actions - gait up
// and down, Push and Settle held, Rate the Horse toggled, Drink and Sponge at water, dismount to lead a descent or tail
// a climb, draft behind a leader, the whip. The pad binds the actions through CTRL-2's retained layer (RACE_PAD_LAYOUT
// is the proposed rows); the law never reads a pad. Push answers through ER-1's temperament (Willing at once, Lazy
// after a beat, Stubborn not under its bar, a soured horse never).
import { tune } from './raceTunables.js';
import { pushResponse } from './temperament.js';
import { drinkWillingness } from './quirks.js';

export const RACE_ACTIONS = Object.freeze(['GaitUp', 'GaitDown', 'Push', 'Settle', 'RateHorse', 'Drink', 'Sponge', 'Lead', 'Tail', 'Draft', 'Whip']);
/** The pad rows proposed for CTRL-2's layer while riding in a race (a Shared line for the keybinds table, never applied here). */
export const RACE_PAD_LAYOUT = Object.freeze([
  ['JoystickButton3', 'GaitUp'], ['JoystickButton9', 'GaitDown'], ['JoystickButton8', 'Push'], ['JoystickAxis9Button0', 'Settle'],
  ['JoystickAxis6Button1', 'RateHorse'], ['JoystickAxis7Button0', 'Drink'], ['JoystickAxis7Button1', 'Sponge'], ['JoystickAxis6Button0', 'Lead'],
  ['JoystickButton2', 'Draft'], ['JoystickButton6', 'Whip'],
]);
/** @typedef {ReturnType<typeof import('./temperament.js').temperamentProfile>} Profile */
export const GAIT_ORDER = Object.freeze(['walk', 'trot', 'amble', 'canter', 'gallop']);

/** A fresh rider: at the walk, in the saddle, nothing held. */
export function newControls() {
  return { gait: 'walk', pushS: 0, pushDelayLeft: 0, settleS: 0, rating: false, afoot: null, drafting: false, draftShakeLeft: 0, riderStamina: tune('endurance.ctrl.RIDER_STAMINA_MAX'), lagS: 0, whips: 0 };
}

/** The next gait up or down among the ones the horse has (ER-0's gaitsOf), the amble between trot and canter. @param {readonly string[]} gaits */
export function stepGait(gait, dir, gaits) {
  const order = GAIT_ORDER.filter((g) => gaits.includes(g));
  const i = order.indexOf(gait);
  if (i < 0) return order[0] ?? 'walk';
  return order[Math.min(order.length - 1, Math.max(0, i + dir))];
}

/** The rider's own stamina spent over a kilometre by how they travel, halved toward Endurance 100. */
export function riderSpendPerKm(afoot, endurance) {
  const base = afoot === 'lead' ? tune('endurance.ctrl.RIDER_STAMINA_LEAD_PER_KM') : afoot === 'tail' ? tune('endurance.ctrl.RIDER_STAMINA_TAIL_PER_KM') : tune('endurance.ctrl.RIDER_STAMINA_RIDE_PER_KM');
  return base * (1 - Math.min(100, Math.max(0, endurance ?? 0)) / 100 * tune('endurance.ctrl.RIDER_ENDURANCE_SAVES'));
}

/** Whether the rider's inputs lag: stamina under the line. */
export const inputsLag = (riderStamina) => riderStamina < tune('endurance.ctrl.RIDER_LAG_UNDER');

/**
 * One frame of held actions, `dtS` long: the gait steps on a press (`pressed`), Push counts after the temperament's
 * delay, Settle counts while held, Rate needs the skill, Drink and Sponge only at water and take their minute, Lead and
 * Tail dismount (Lead on a descent, Tail on a climb - either on the flat leads), Draft needs a leader inside DRAFT_M
 * at canter or above and breaks for DRAFT_SHAKE_S when the leader swings wide, the whip counts a press.
 * @param {ReturnType<typeof newControls>} s @param {{ held: readonly string[], pressed: readonly string[] }} input @param {number} dtS
 * @param {{ gaits: readonly string[], profile: Profile, horsemanship?: number, soured?: boolean, rateSkill?: boolean, atWater?: boolean, quirks?: readonly string[], strangerWater?: boolean, leaderGapM?: number|null, leaderSwung?: boolean, descent?: boolean, climb?: boolean }} cx
 */
export function controlFrame(s, input, dtS, cx) {
  const out = { ...s };
  const events = [];
  const lag = inputsLag(s.riderStamina);
  if (lag) { out.lagS = Math.max(0, s.lagS - dtS); if (out.lagS > 0) return { state: out, events: ['lagging'], minutes: dtS / 60 }; }
  const press = (a) => input.pressed.includes(a);
  const hold = (a) => input.held.includes(a);
  let minutes = dtS / 60;
  if (press('GaitUp') || press('GaitDown')) {
    const next = stepGait(s.gait, press('GaitUp') ? 1 : -1, cx.gaits);
    if (next !== s.gait) { out.gait = next; events.push(`gait:${next}`); if (lag) out.lagS = tune('endurance.ctrl.RIDER_LAG_S'); }
  }
  if (hold('Push') && !out.afoot) {
    const r = pushResponse(cx.profile, { horsemanship: cx.horsemanship, soured: cx.soured });
    if (!r.obeys) { if (press('Push')) events.push('push-refused'); out.pushDelayLeft = 0; }
    else if (press('Push')) out.pushDelayLeft = r.delayS;
    else if (out.pushDelayLeft > 0) out.pushDelayLeft = Math.max(0, out.pushDelayLeft - dtS);
    else out.pushS = s.pushS + dtS;
  } else out.pushDelayLeft = 0;
  out.settleS = hold('Settle') && !out.afoot ? s.settleS + dtS : 0;
  if (press('RateHorse')) { if (cx.rateSkill) { out.rating = !s.rating; events.push(out.rating ? 'rate:on' : 'rate:off'); } else events.push('rate-locked'); }
  if (press('Drink')) {
    if (!cx.atWater) events.push('no-water');
    else { const will = drinkWillingness(cx.quirks ?? [], { strangerWater: cx.strangerWater, refusesStrangerWater: cx.profile.refusesStrangerWater }); events.push(will > 0 ? `drink:${will}` : 'refuses-water'); minutes += tune('endurance.ctrl.DRINK_MIN'); }
  }
  if (press('Sponge')) { if (!cx.atWater) events.push('no-water'); else { events.push('sponge'); minutes += tune('endurance.ctrl.SPONGE_MIN'); } }
  if (press('Lead') || press('Tail')) {
    if (s.afoot) { out.afoot = null; events.push('mounted'); }
    else { out.afoot = press('Tail') && cx.climb ? 'tail' : cx.descent || !cx.climb || press('Lead') ? 'lead' : 'tail'; out.gait = 'walk'; out.pushS = 0; out.drafting = false; events.push(`afoot:${out.afoot}`); }
  }
  out.draftShakeLeft = cx.leaderSwung ? tune('endurance.ctrl.DRAFT_SHAKE_S') : Math.max(0, s.draftShakeLeft - dtS);
  if (cx.leaderSwung && s.drafting) events.push('draft-shaken');
  const canDraft = !out.afoot && (out.gait === 'canter' || out.gait === 'gallop') && cx.leaderGapM != null && cx.leaderGapM >= 0 && cx.leaderGapM <= tune('endurance.ctrl.DRAFT_M') && out.draftShakeLeft <= 0;
  if (press('Draft')) { if (canDraft) { out.drafting = !s.drafting; events.push(out.drafting ? 'draft:on' : 'draft:off'); } else events.push('no-draft'); }
  if (out.drafting && !canDraft) { out.drafting = false; events.push('draft:lost'); }
  if (press('Whip')) { out.whips = s.whips + tune('endurance.ctrl.WHIP_PER_PRESS'); events.push('whip'); }
  return { state: out, events, minutes };
}

/** What a step of the ride takes from the frame's state: the gait, the Push seconds banked (and cleared), Settle, afoot. @param {ReturnType<typeof newControls>} s */
export function rideInputsOf(s) {
  return { gait: s.afoot ? 'walk' : s.gait, pushS: s.afoot ? 0 : s.pushS, settling: s.settleS > 0, afoot: s.afoot, drafting: s.drafting };
}

/** The rider walks or runs too: their stamina after a kilometre. @param {ReturnType<typeof newControls>} s */
export const spendRider = (s, km, endurance) => ({ ...s, pushS: 0, riderStamina: Math.max(0, s.riderStamina - riderSpendPerKm(s.afoot, endurance) * Math.max(0, km)) });
