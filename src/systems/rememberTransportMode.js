// @ts-check
// MB-U: Remember Transport Mode 1.1.1 (Arshvir Goraya), from its IL (vendor/remember-transport-mode/il):
// the horse or cart you entered a building or dungeon with is yours again at the door out, where DFU's HandleTransition
// leaves you on foot. The memory is one mode, kept through the port's own storage seam as the mod keeps it in its save data.

import { TRANSPORT_MODES } from './transport.js';
import { modSetting } from './modSettings.js';
import { appStorage } from './appStorage.js';

export const VENDOR = 'remember-transport-mode';
export const STORE_KEY = 'dfjs-remember-transport';
export const rememberTransportOn = () => modSetting(VENDOR, 'Enabled') === true;

/** @typedef {{ stored: string|null, onShip: boolean, onShipChanged: boolean, teleporting: boolean }} TransportMemory */

/** Start (IL_02cc): the ship flag is read once, nothing is stored until the first look. */
export const transportMemory = (onShip = false, stored = null) =>
  Object.freeze({ stored: isMode(stored) ? stored : null, onShip: !!onShip, onShipChanged: false, teleporting: false });

const isMode = (m) => typeof m === 'string' && Object.hasOwn(TRANSPORT_MODES, m);

/** EnsureStoredTransportModeIsNotNull (IL_0413): the current mode stands in while nothing has been stored. */
export const noteLoad = (m, mode) => (m.stored === null && isMode(mode) ? Object.freeze({ ...m, stored: mode }) : m);

/** OnTeleportToCoordinates (IL_0352): the next mode change is the teleport's, not the rider's. */
export const noteTeleport = (m) => Object.freeze({ ...m, teleporting: true });

/**
 * Update (IL_0368): outside only, unpaused only. A ship flag that just flipped puts the stored mode back rather than
 * recording the flip (IL_0450); a teleport's change is dropped once (IL_047a); any other change is what is remembered.
 * @param {TransportMemory} m @param {{ mode: string, onShip?: boolean, inside?: boolean, paused?: boolean }} f
 * @returns {{ memory: TransportMemory, setMode: string|null }}
 */
export function tickOutside(m, { mode, onShip = false, inside = false, paused = false }) {
  if (paused || inside || !isMode(mode)) return { memory: m, setMode: null };
  let next = { ...m };
  if (next.onShipChanged) next.onShipChanged = false;
  else if (next.onShip !== !!onShip) { next.onShip = !!onShip; next.onShipChanged = true; }
  if (next.stored === null) next.stored = mode;
  let setMode = null;
  if (mode !== next.stored) {
    if (next.onShipChanged) setMode = next.stored;
    else if (!next.teleporting) next.stored = mode;
  }
  if (next.teleporting) next.teleporting = false;
  return { memory: Object.freeze(next), setMode };
}

/**
 * SetToStoredTransportMode (IL_04ac), on OnTransitionExterior and OnTransitionDungeonExterior: the stored mode comes
 * back; a rider who was on a ship is lifted one unit first so the mount does not land in the deck.
 * @param {TransportMemory} m @returns {{ setMode: string|null, nudgeUp: number }}
 */
export const exitRestore = (m) => ({ setMode: m.stored, nudgeUp: m.onShip ? 1 : 0 });

export function loadTransportMemory(onShip = false) {
  let stored = null;
  try { stored = appStorage()?.getItem(STORE_KEY) ?? null; } catch { stored = null; }
  return transportMemory(onShip, stored);
}

export function saveTransportMemory(m) {
  try {
    const s = appStorage();
    if (!s) return false;
    if (m.stored === null) s.removeItem(STORE_KEY); else s.setItem(STORE_KEY, m.stored);
    return true;
  } catch { return false; }
}
