// Tempered Interiors 0.81 - the "Action Doors" arm of TemperedInteriorsMod.cs off the IL: which swing doors the mod
// dresses, the hinge that is on the wrong side, and the fine door's picture.
import { add, scale, DOWN } from './utility.js';
import { TEX, classicTexture, modTexture } from './textures.js';

/** GetDoors [IL_0570]: only model 9000 among the action doors. */
export const DOOR_MODEL = 9000;
export const isTemperedDoor = (modelId) => modelId === DOOR_MODEL;

/**
 * CheckReverseDoorHinges [IL_05f4]: from a point 0.2 under the door's bounds centre, a wall within 1.2 ahead and none
 * within 1.2 behind means the door opens into the wall - it is turned 180 about its centre. `door` = { center,
 * extentsY, forward }.
 */
export function reverseHinge(door, probe) {
  const from = add(door.center, scale(DOWN, door.extentsY - 0.2));
  const ahead = probe.ray(from, door.forward, 1.2) != null;
  const behind = probe.ray(from, scale(door.forward, -1), 1.2) != null;
  return ahead && !behind;
}

/** ChangeDoorTexture [IL_0c34]: a quality-14+ building's door - the Hi picture over the four climates' door records, a
 *  brass frame (0/74 -> 0/45) and a richer jamb (67/12 -> 67/10). */
export function doorSwaps(quality, lowRes) {
  if (quality <= 13) return [];
  const hi = modTexture(TEX.DoorHi, lowRes);
  return [
    { from: [74, 0], to: hi }, { from: [174, 0], to: hi }, { from: [374, 0], to: hi }, { from: [474, 0], to: hi },
    { from: [0, 74], to: classicTexture(0, 45) }, { from: [67, 12], to: classicTexture(67, 10) },
  ];
}
