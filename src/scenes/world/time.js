// WORLD-HOIST: pure helpers hoisted verbatim out of src/scenes/world.js's bootWorld - time (tools/world-hoist.mjs, WORLD.JS TIDY 2).
// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).
import { sharedWallMs, skyMinutes } from '../../systems/worldTick.js';

  const minuteNow = () => skyMinutes() % 1440;   // TIME1: THE SKY's hour - every isNight, hour and sky read below takes it

  const _gateTwo = (n) => String(n).padStart(2, '0');

  /** TIME1: an EVENT clock minute as this machine's local "HH:MM" (the gates' and the raids' words), or null offline. */
  function eventLocalTime(minute) { const ms = sharedWallMs(minute); if (ms == null) return null; const d = new Date(ms); return `${_gateTwo(d.getHours())}:${_gateTwo(d.getMinutes())}`; }

export { minuteNow, _gateTwo, eventLocalTime };
