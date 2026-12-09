// @ts-check
// MB-U: Context-Sensitive Interaction 0.3 (General_101's fork), from its shipped source
// (vendor/context-sensitive-interaction/ContextSensitiveInteraction.cs): the interaction mode follows what is under the
// crosshair - talk to people, steal from them crouched, grab what can be taken, read a building. The ladder is
// GetInteractionMode's, in its order; the hosts hand in what their own pick saw and what distance it stood at.

import { modSetting } from '../systems/modSettings.js';
import {
  DEFAULT_ACTIVATION_DISTANCE, DOOR_ACTIVATION_DISTANCE, TREASURE_ACTIVATION_DISTANCE,
  STATIC_NPC_ACTIVATION_DISTANCE, MOBILE_NPC_ACTIVATION_DISTANCE, CORPSE_ACTIVATION_DISTANCE,
} from './activate.js';

export const VENDOR = 'context-sensitive-interaction';
export const contextInteractionOn = () => modSetting(VENDOR, 'Enabled') === true;

/** The ray's reach: the farthest activation distance (`rayDistance = StaticNPCActivationDistance`). */
export const RAY_DISTANCE = STATIC_NPC_ACTIVATION_DISTANCE;

/** What a hit can be, in the names the port's hover and activation ladders already use. */
export const HIT_KINDS = Object.freeze([
  'mobileNpc', 'entity', 'bulletinBoard', 'staticNpc', 'npcBillboard', 'action', 'ladder', 'bookshelf', 'questItem',
  'corpse', 'loot', 'actionDoor', 'staticDoor', 'building', 'terrain', 'other',
]);

/**
 * GetInteractionMode (.cs:107-215). `kinds` is every component the hit carries, nearest ladder rung first as the
 * source tests them; `distance` the ray's; `stealth` sneaking or crouched; `doorDistance` the closest static door's
 * distance to the player where the hit resolved a door block.
 * @param {{ kinds?: readonly string[], distance?: number, stealth?: boolean, doorDistance?: number|null }} hit
 * @returns {'steal'|'grab'|'info'|'dialogue'}
 */
export function contextMode({ kinds = [], distance = Infinity, stealth = false, doorDistance = null } = {}) {
  const has = (k) => kinds.includes(k);
  const stealOr = (mode) => (stealth ? 'steal' : mode);
  if (distance <= MOBILE_NPC_ACTIVATION_DISTANCE) {
    if (has('mobileNpc') || has('entity')) return stealOr('dialogue');
    if (has('bulletinBoard')) return 'grab';
  }
  if (distance <= STATIC_NPC_ACTIVATION_DISTANCE && has('staticNpc')) return has('npcBillboard') ? 'grab' : 'dialogue';
  if (distance <= DEFAULT_ACTIVATION_DISTANCE) {
    if (has('action')) return stealOr('grab');
    if (has('ladder') || has('bookshelf')) return 'grab';
    if (has('questItem') && has('npcBillboard')) return 'grab';
  }
  if (has('corpse') && distance <= CORPSE_ACTIVATION_DISTANCE) return 'grab';
  if ((has('corpse') || has('loot')) && distance <= TREASURE_ACTIVATION_DISTANCE) return 'grab';
  if (distance <= DOOR_ACTIVATION_DISTANCE && has('actionDoor')) return stealOr('grab');
  if (has('staticDoor') && distance <= DOOR_ACTIVATION_DISTANCE && doorDistance != null && doorDistance <= DOOR_ACTIVATION_DISTANCE) return stealOr('grab');
  if (has('building')) return 'info';
  return 'grab';
}

/**
 * Update (.cs:85-106): the mode is only re-asked when the hit or the stealth state changed, and never off the
 * terrain. Answers the mode to set, or null to leave it.
 * @param {{ hitKey: unknown, stealth: boolean }} prev @param {{ hitKey: unknown, stealth: boolean, hit: boolean, terrain?: boolean }} now
 */
export function contextModeStep(prev, now, mode) {
  if (!now.hit) return { prev, setMode: null };
  const next = { hitKey: now.hitKey, stealth: !!now.stealth };
  if (prev && prev.hitKey === next.hitKey && prev.stealth === next.stealth) return { prev: next, setMode: null };
  return { prev: next, setMode: now.terrain ? null : mode };
}
