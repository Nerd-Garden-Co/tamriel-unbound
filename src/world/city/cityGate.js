// Ported from DFU's DaggerfallCityGate, whose Update() is the whole behaviour. Quirks kept on purpose: isOpen is born
// true, so the first frame of a day does nothing (a block that laid the closed model keeps it until the first night
// cycle opens it), and the toggle is checked on the first frame too, or a location built at 20:00 never closes.
// Online the shared world never lets the gate shut: a closed gate swaps in a collider, so a shut gate would wall a
// city for two real hours. The rule lives here, not in the two hosts that tick it, so neither can forget it.
import { sharedClockOn } from '../../systems/worldTick.js';   // the one predicate every clock-derived online law reads
import { CITY_GATE_OPEN_MODEL_ID, CITY_GATE_CLOSED_MODEL_ID } from '../rmbLayout.js';

/**
 * A freshly stood gate: `isOpen` true (DaggerfallCityGate.cs:19) and the
 * model the block placed.
 * @param {number} placedModelId - 446 or 447, as the block laid it.
 */
export function makeCityGate(placedModelId) {
  return { isOpen: true, modelId: placedModelId };
}

/**
 * One Update() tick (DaggerfallCityGate.cs:44-51). Returns true when the
 * gate toggled, having already moved `isOpen`/`modelId`; the caller does
 * the mesh + collider swap that SetOpen delegates to
 * ChangeDaggerfallMeshGameObject.
 * @param {{isOpen:boolean,modelId:number}} gate
 * @param {boolean} night - WorldTime.Now.IsNight
 *   (DaggerfallDateTime.cs:171-174: Hour < DawnHour || Hour >= DuskHour).
 */
export function updateCityGate(gate, night, { online = sharedClockOn() } = {}) {
  // The shared world's arm is not the classic machine with night forced false: isOpen is born true whatever the block
  // laid, so a gate laid closed would stand as a wall all session. Online the law is stated on the model, which is
  // what blocks: the gate is open, now.
  if (online) {
    if (gate.isOpen && gate.modelId === CITY_GATE_OPEN_MODEL_ID) return false;
    gate.isOpen = true;
    gate.modelId = CITY_GATE_OPEN_MODEL_ID;
    return true;
  }
  if (!((night && gate.isOpen) || (!night && !gate.isOpen))) return false;
  gate.isOpen = !gate.isOpen;
  gate.modelId = gate.isOpen ? CITY_GATE_OPEN_MODEL_ID : CITY_GATE_CLOSED_MODEL_ID;
  return true;
}
