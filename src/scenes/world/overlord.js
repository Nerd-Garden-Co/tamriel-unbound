// @ts-check
// OVERLORD (lane PARK-1, 2026-11-28; U08, S33b) - THE 19TH CLASS RECORD'S ONE DOOR (data/overlordClass.js: one line of
// classic 74-byte CLASS*.CFG data and its biography). One switch: HELD_FEATURES `overlord` - held, the eighteen careers
// stand alone: no record, no career parsed, no biography. The chargen career-list one-liner (the record beside the
// eighteen CLASS*.CFG) is systems/chargenSession.js's (loadCareers, classBytes) over systems/chargen.js playerCareers.
import { isFeatureHeld } from '../../systems/heldFeatures.js';
import { OVERLORD_CFG_HEX, overlordBio } from '../../data/overlordClass.js';
import { ClassFile } from '../../formats/classFile.js';

export const OVERLORD_ID = 'overlord';

/** @type {boolean | null} */ let _heldForTests = null;
export function _setOverlordHeldForTests(/** @type {boolean | null} */ v) { _heldForTests = v; }
export const overlordOn = () => !(_heldForTests ?? isFeatureHeld(OVERLORD_ID));

/** Every door shut: no nineteenth career. */
export function heldOverlord() {
  return Object.freeze({ on: false, bytes: () => null, career: () => null, bio: () => null, careers: (/** @type {readonly string[]} */ names) => [...names] });
}

const hexBytes = (/** @type {string} */ hex) => Uint8Array.from(hex.match(/../g) ?? [], (b) => parseInt(b, 16));

/** The doors: the record's bytes, the career parsed off them, the biography, and the careers' list with the Overlord last. */
export function createOverlord() {
  if (!overlordOn()) return heldOverlord();
  const bytes = () => hexBytes(OVERLORD_CFG_HEX);
  return Object.freeze({
    on: true,
    bytes,
    career: () => { const f = new ClassFile(); f.load(bytes()); return f.career; },
    bio: () => overlordBio(),
    careers: (/** @type {readonly string[]} */ names) => (names.includes('Overlord') ? [...names] : [...names, 'Overlord']),
  });
}
