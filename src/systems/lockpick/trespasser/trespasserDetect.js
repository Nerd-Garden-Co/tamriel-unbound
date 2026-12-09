// @ts-check
// M2-9: TRESPASSER - DETECTION, pure, off the IL (vendor/trespasser/il/).
//   IsTrap (IL_2a14): an action of flag 21..28, or flag 9 (Drop) with Index 4 on a model described "TRP".
//   IsHiddenSwitch (IL_2a9c): a Direct (2) trigger with no mesh, or whose mesh name holds none of 61027, 61028, 61032
//   (the lever models). IsHiddenDoor (IL_2af8): an action door whose mesh name holds none of 55000-55005.
//   CheckForHiddenThings (IL_2b7c), each magic round inside (and, with SpeedLimit, moving under half speed): every
//   hidden door still closed, hidden switch and trap not yet flagged (nor disarmed) within Detection.Range and in
//   sight (a ray to its centre hits it) on Dice100(GetDetectChance) says "You notice something peculiar..." and is
//   flagged. GetDetectChance (IL_2e7c): base + round(Int / 2) + 20 with a light + 20 with Acute Hearing + 20 as a
//   lycanthrope + round((Luck - 50) / 5), 5..95.
import { roundToInt } from './trespasserSettings.js';
import { dice100 } from '../../../combat/formulas.js';
import { tune } from './trespasserTunables.js';

export const TRAP_FLAGS = Object.freeze([21, 22, 23, 24, 25, 26, 27, 28]);
export const DROP_FLAG = 9;
export const TRAP_DROP_INDEX = 4;
export const TRAP_MODEL = 'TRP';
export const DIRECT_TRIGGER = 2;
export const LEVER_MODELS = Object.freeze(['61027', '61028', '61032']);
export const HIDDEN_DOOR_MODELS = Object.freeze(['55000', '55001', '55002', '55003', '55004', '55005']);
export const NOTICE_TEXT = 'You notice something peculiar...';
export const HIGHLIGHTING_TEXT = 'Highlighting detected objects';
/** The ruleset's trespasser.detect.senseBonus row. */
export const senseBonus = () => tune('trespasser.detect.senseBonus');
export const SIGHT_REACH = 320;

export const isTrap = (action) => TRAP_FLAGS.includes(action?.flag) || (action?.flag === DROP_FLAG && action?.index === TRAP_DROP_INDEX && action?.modelDescription === TRAP_MODEL);
export const isHiddenSwitch = (action) => action?.triggerFlag === DIRECT_TRIGGER && (!action.hasMesh || !LEVER_MODELS.some((m) => String(action.meshName ?? '').includes(m)));
export const isHiddenDoor = (door) => !HIDDEN_DOOR_MODELS.some((m) => String(door?.meshName ?? '').includes(m));

/** GetDetectChance. */
export function detectChance(base, { intelligence = 50, luck = 50, lightSource = false, acuteHearing = false, lycanthrope = false } = {}) {
  let c = (Number(base) || 0) + roundToInt(intelligence / 2);
  const bonus = senseBonus();
  if (lightSource) c += bonus;
  if (acuteHearing) c += bonus;
  if (lycanthrope) c += bonus;
  c += roundToInt((luck - 50) / 5);
  return Math.max(5, Math.min(95, c));
}

/**
 * CheckForHiddenThings over the three master lists: `things` = `{ kind: 'door' | 'switch' | 'trap', id, distance,
 * inSight, closed, flagged, disarmed }`; answers the ids noticed this round (each with the line).
 * @param {*} things
 * @param {Record<string, any>} [o]
 */
export function noticeHiddenThings(things, { settings, inside = true, movingLessThanHalf = true, senses = {}, rolls = Math.random } = {}) {
  const out = [];
  if (!inside || (settings.detectSpeed && !movingLessThanHalf)) return out;
  const chance = detectChance(settings.detectChance, senses);
  for (const th of things ?? []) {
    if (th.flagged || (th.kind === 'door' && !th.closed) || (th.kind === 'trap' && th.disarmed)) continue;
    if (!(th.distance <= settings.detectRange) || !th.inSight) continue;
    if (dice100(chance, rolls())) out.push({ id: th.id, kind: th.kind, say: NOTICE_TEXT });
  }
  return out;
}
