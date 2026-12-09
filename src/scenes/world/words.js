// WORLD-HOIST: pure helpers hoisted verbatim out of src/scenes/world.js's bootWorld - words (tools/world-hoist.mjs, WORLD.JS TIDY 2).
// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).
import { worldNightfallText } from '../../systems/worldTick.js';

  const _capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  const socialActText = (k, who) => (k === 'friend.request' ? `Friend request sent to ${who}`
    : k === 'party.invite' ? `Party invite sent to ${who}`
      : k === 'friend.remove' ? `${who} is no longer your friend` : 'Sent');

  /** LIVED1: a daylight refusal and, online, when the world's night falls (worldTick.js worldNightfallText) - the one
   *  wait a rest cannot shorten, because the sun is everyone's. Offline the refusal alone, as DFU says it. */
  function withNightfall(text) { const nf = worldNightfallText(); return nf ? `${text} ${nf}` : text; }

export { _capitalize, socialActText, withNightfall };
