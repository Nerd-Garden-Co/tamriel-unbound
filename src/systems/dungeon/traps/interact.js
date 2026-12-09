// Dungeon Traps 1.2.1 (GoatBoy-11) - Trap.cs's Setup tail and Interact (:97-170): the state a laid trap starts in
// (hidden or shown per the Hidden traps setting, and never hidden for the kinds nobody can miss), the trigger's
// name and look as they read right now, and what the player's activate mode does to a noticed trigger. The poll
// and reveal are plates.js's, who sets one off and whom it hurts are hurt.js's; this file adds neither.
import { DISARM, disarm } from './rules.js';
import { chestHideable, chestWords, kitOf } from './kits.js';
import { disarmTrap } from './plates.js';

export const MODE = Object.freeze({ Grab: 'grab', Steal: 'steal', Info: 'info', Talk: 'talk' });

/**
 * FinishSetup: the trap row the hosts poll, out of a laid trap (place.js) and the live settings. `placedBy` is
 * 'seed' or 'rw' - the law is the same either way. `outcome` is a chest's, else null.
 */
export function newTrap(laid, settings, { placedBy = 'seed', outcome = null } = {}) {
  const kit = kitOf(laid.kind);
  const hideable = outcome == null ? kit.hideable : chestHideable(outcome);
  const trap = {
    ...laid,
    placedBy,
    outcome,
    kit,
    size: kit.size,
    hideable,
    detected: !hideable || !settings.hiddenTraps,
    disarmed: false,
    busy: false,
    rolledNear: false,
    fired: 0,
    hits: 0,
    nextPoll: 0,
    occupied: false,
    polled: false,
    lastHit: '',
    lastInteraction: '',
  };
  Object.assign(trap, words(trap));
  return trap;
}

/** The trigger's name and look right now: a chest's turn on its outcome, a bear trap's and a net's on their state. */
export function words(trap) {
  const kit = trap.kit ?? kitOf(trap.kind);
  if (trap.outcome != null) {
    const w = chestWords(trap.outcome, trap.detected);
    return { triggerName: w.trigger, description: w.description };
  }
  let description = kit.description;
  if (trap.disarmed && kit.disarmedDescription) description = kit.disarmedDescription;
  else if (trap.dropped && kit.droppedDescription) description = kit.droppedDescription;
  return { triggerName: kit.trigger, description };
}

/**
 * The player activating a noticed trigger: grab sets it off, steal rolls d100 against the kind's disarm skill
 * (96-100 fumbles it off), info and talk describe it. Returns { text, fire, disarmed, tally } - no text when
 * there is nothing to activate.
 */
export function interact(trap, mode, { roll = 0, skill = 0 } = {}) {
  if (!trap.detected || trap.disarmed || trap.busy) return { text: null, fire: false, disarmed: false, tally: null };
  const { triggerName } = words(trap);
  const r = { text: null, fire: false, disarmed: false, tally: null };
  if (mode === MODE.Grab) {
    r.text = `You press the ${triggerName}.`;
    r.fire = true;
  } else if (mode === MODE.Steal) {
    r.tally = (trap.kit ?? kitOf(trap.kind)).disarmSkill;
    const result = disarm(skill, roll);
    if (result === DISARM.Disarmed) { r.text = `You disarm the ${triggerName}.`; r.disarmed = true; disarmTrap(trap); }
    else if (result === DISARM.Triggered) { r.text = `You fumble and set off the ${triggerName}!`; r.fire = true; }
    else r.text = `You cannot disarm the ${triggerName}.`;
  } else {
    r.text = words(trap).description;
  }
  Object.assign(trap, words(trap));
  trap.lastInteraction = r.text;
  return r;
}
