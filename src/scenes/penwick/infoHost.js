// The host for the Enhanced Info line over systems/penwick/enhancedInfo.js: the Info click resolved to a creature,
// static NPC or townsperson, its faction row climbed for the player's standing, and the line's length sets how long
// it stays. `deps` supplies mode, player, factions, world and text.
import * as I from '../../systems/penwick/enhancedInfo.js';
import { PENWICK_TUNABLES } from '../../systems/penwick/penwickTunables.js';

const T = PENWICK_TUNABLES;
// the mod's floats are single
const f = Math.fround;

/** [Utility::AddHUDText]: seconds a line of `length` UTF-16 units stays on the HUD. */
export const hudDwell = (length) => f(f(T['penwick.hud.dwellBase']) + f(length * f(T['penwick.hud.dwellPerChar'])));

export function createInfoHost(deps) {
  let acts = [];
  const emit = (a) => { acts.push(a); return a; };

  /** [::GetStaticNPCReaction]: the row the faction id names, climbed to a stopping kind, read against the player. */
  function reactionOf(factionId, buildingType) {
    const row = deps.factions(I.staticNpcFaction(factionId, buildingType));
    if (!row) return 0;
    return I.staticNpcReaction(row, deps.factions, deps.player());
  }

  return {
    drain() { const a = acts; acts = []; return a; },
    /** [::ShowEnhancedEntityInfo]: target {creature} | {staticNpc} | {mobileNpc} | {}. */
    click(target) {
      const p = deps.player();
      const w = { ...deps.world(), mode: deps.mode(), playerBlind: p.blind, playerGender: p.gender, joined: p.joined };
      let t = target;
      if (target.staticNpc) {
        const n = target.staticNpc;
        t = { staticNpc: { ...n, mobile: false, cowled: I.isCowled(n.archive, n.record), nameHash: I.nameSeed(n.name), reaction: reactionOf(n.factionId, w.buildingType) } };
      } else if (target.mobileNpc) {
        const n = target.mobileNpc;
        t = { mobileNpc: { ...n, cowled: false, nameHash: I.nameSeed(n.name), reaction: reactionOf(0, -1) } };
      }
      const r = I.enhancedInfo(t, w);
      if (r.handled && r.line) emit({ act: 'hud', key: r.line.key, args: r.line.args, seconds: hudDwell(deps.text(r.line.key, r.line.args).length) });
      return r;
    },
  };
}
