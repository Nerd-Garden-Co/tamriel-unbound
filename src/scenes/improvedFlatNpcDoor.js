// Improved Flat NPC Interaction's door - the switch, the activation registrations the host walks,
// and the noTalk flag the mod keeps per block (cleared when the player crosses a threshold or loads a game).
import { modSetting } from '../systems/modSettings.js';
import { IMPROVED_FLAT_NPC_VENDOR, FLAT_ARCHIVES, ACTIVATION_RADIUS, flatIsRegistered } from './improvedFlatNpc.js';

export const improvedFlatNpcOn = (read = (k) => modSetting(IMPROVED_FLAT_NPC_VENDOR, k)) => read('Enabled') === true;

/** Every (archive, record) the mod registers, in InitMod's order, each with the radius it registers at. */
export function activationRows() {
  const out = [];
  for (const [archive, count] of Object.entries(FLAT_ARCHIVES)) {
    for (let record = 0; record < count; record += 1) out.push(Object.freeze({ archive: Number(archive), record, radius: ACTIVATION_RADIUS }));
  }
  return Object.freeze(out);
}

let _noTalk = false;
export const flatNpcNoTalk = () => _noTalk;
export const setFlatNpcNoTalk = (v) => { _noTalk = v === true; };
/** ExteriorReset / InteriorReset / FlatNPCOnLoad all do the one thing. */
export const resetFlatNpcNoTalk = () => { _noTalk = false; };
export const flatNpcActivates = (archive, record, on = improvedFlatNpcOn) => on() && flatIsRegistered(archive, record);
