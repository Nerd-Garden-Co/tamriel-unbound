// @ts-check
import { TRANSPORT_MODES } from '../../systems/transport.js';
import { loadTransportMemory, saveTransportMemory, noteLoad, tickOutside, exitRestore, rememberTransportOn } from '../../systems/rememberTransportMode.js';

const hosts = new WeakMap();

/**
 * One memory per player, shared by the door hook, the exit hooks and the load restore without any of them owning it (the world host and the save section hand different context objects, one player).
 * The mode is read where the door takes it (the dismount follows), not polled per frame, so a teleport's mode drop is
 * never seen as a change; the ship flag stays false because a ship is not a mode the port travels in.
 * @param {any} cx
 */
export function rememberTransportOf(cx) {
  let host = hosts.get(cx.player);
  if (host) return host;
  /** @type {import('../../systems/rememberTransportMode.js').TransportMemory} */
  let memory = loadTransportMemory(false);
  const outside = () => (cx.modes?.mode ?? 'exterior') === 'exterior';
  host = {
    /** Before a door's dismount: what the rider is on is what the door out gives back. */
    onDoor() {
      if (!rememberTransportOn() || !outside()) return;
      memory = tickOutside(memory, { mode: cx.player.transportMode, inside: false }).memory;
      saveTransportMemory(memory);
    },
    /** After a load has set the saved mount: nothing stored yet means the loaded mode stands in. */
    onLoad() {
      if (!rememberTransportOn()) return;
      memory = noteLoad(memory, cx.player.transportMode);
    },
    /** At the exterior and dungeon-exterior events: the stored mount comes back when the door left the rider on foot. */
    onExit() {
      if (!rememberTransportOn()) return;
      const { setMode } = exitRestore(memory);
      if (setMode && setMode !== TRANSPORT_MODES.Ship && setMode !== cx.player.transportMode && cx.player.transportMode === TRANSPORT_MODES.Foot) cx.setTransportModeHere(setMode);
    },
  };
  hosts.set(cx.player, host);
  return host;
}
