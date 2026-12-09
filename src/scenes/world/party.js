// WORLD-HOIST: pure helpers hoisted verbatim out of src/scenes/world.js's bootWorld - party (tools/world-hoist.mjs, WORLD.JS TIDY 2).
// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).
import { playerEntity } from '../../characters/playerEntity.js';
import { composePartyFx } from '../../net/partyBuffs.js';

  /** PARTY-REST1: RestWindow's own `mode` string ('loiter'|'timed'|'full', restWindow.js:"is the host's live") to the wire's small
   *  numbers (net/wire.js validPartyPose: 0/1/2) - the one place the three hosts' restState getters (worldModes.js,
   *  dungeonContext.js) and this host's own outdoor overlay converge, so the mapping is written once. */
  const partyRestModeCode = (mode) => (mode === 'timed' ? 1 : mode === 'full' ? 2 : 0);

  /** (a player: "Allow us to see buff timers or SOME sort of indicator that we have placed a buff
   *  on a party teammate [preferably on their party portrait]"): my effects as my HUD rows them, omitted with none. */
  const partyFxField = () => { const fx = composePartyFx(playerEntity); return fx.length ? { fx } : {}; };

  /** PARTY-REST1: the wire's small numbers back to RestWindow's own mode strings - `partyRestModeCode`'s inverse,
   *  read on the way IN instead of the way out. */
  const partyRestModeFromCode = (code) => (code === 1 ? 'timed' : code === 2 ? 'full' : 'loiter');

  const samePlace = (a, b) => !!(a && b && a.px === b.px && a.py === b.py && a.in === b.in && (a.in !== 2 || a.bk === b.bk));

export { partyRestModeCode, partyFxField, partyRestModeFromCode, samePlace };
