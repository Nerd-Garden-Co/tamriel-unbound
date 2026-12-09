// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - fog (tools/world-carve.mjs, WORLD.JS TIDY 3).
// makeFog(deps) takes the host names the moved text captured, by name, and gives back the definitions world.js binds where they stood.
// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).
import { playerEntity, staffPowers } from '../../characters/playerEntity.js';
import { REGION_NAMES } from '../../formats/mapsFile.js';
import { accountExplored } from '../../net/accountClient.js';
import { createExploredBook } from '../../net/exploredBook.js';
import { appStorage } from '../../systems/appStorage.js';
import { CARTOGRAPHY_TEXT, recordPixels, recordedCount, recordingOn, recordsNow } from '../../systems/cartography.js';
import { characterIdOf } from '../../systems/characterId.js';
import { EXPLORED_TEXT, EXPLORED_TUNABLES, exploredJourney, regionProgressOf, setExploredHere, visitPixel } from '../../systems/explored.js';

export function makeFog({ TEST_GODMODE, maps, params, playerTravelPixel, profBook, regionPixelsOf, townTalk }) {
  // ── FOG OF WAR (the owner, 2026-11-23: "you can't fast travel somewhere you haven't been that includes large cities
  // that you can see on the map") - systems/explored.js. DECLARATIONS, as the gates above are: the use handlers, the map's
  // deps and the frame read them by name.
  /** MAY THIS JOURNEY LAND AT `to`: where this character has walked or read of; said with one word when not. */
  function exploredTravelGate(to) {
    if (TEST_GODMODE && staffPowers().god) return { ok: true };   // TESTBUILD
    const j = exploredJourney(to);
    if (!j.ok) townTalk.say(j.text);
    return j;
  }

  /** How much of a region this character has seen: `{ seen, total, ratio, full }`. */
  function regionProgress(region) { return region >= 0 && region < maps.regionCount ? regionProgressOf(regionPixelsOf(region)) : regionProgressOf([]); }

  /** The walker reached map pixel `p`: the fog lifts round them, a Cartographer's kit records it, the region's bonus is
   *  read where they stand, a region just completed is claimed, and the account's union moves. */
  function fogStep(p) {
    const lifted = visitPixel(p.x, p.y, EXPLORED_TUNABLES['explored.lift.radius']);
    if (lifted.length && recordsNow(playerEntity, profBook)) recordPixels(lifted);
    const region = maps.getRegionIndexAt(p.x, p.y);
    const prog = regionProgress(region);
    setExploredHere(prog.full);
    if (prog.full && lifted.length) void exploredBook?.complete(region);
    void exploredBook?.open();
    void exploredBook?.frame();
  }

  /** The Status readout's line: the region stood in and its explored share. */
  function exploredStatusLine() {
    const p = playerTravelPixel();
    const region = maps.getRegionIndexAt(p.x, p.y);
    const prog = regionProgress(region);
    const name = REGION_NAMES[region] ?? '';
    if (!name || !(prog.total > 0)) return null;
    return [EXPLORED_TEXT.status(name, prog.seen, prog.total), ...(prog.full ? [EXPLORED_TEXT.bonus(EXPLORED_TUNABLES['explored.bonus.pct'])] : []), CARTOGRAPHY_TEXT.recording(recordedCount(), recordingOn(playerEntity))];
  }

  /** FOG OF WAR: the seen pixels unioned with the account (net/exploredBook.js) - online only; offline the save alone holds them. */
  const exploredBook = params.has('online') ? createExploredBook({ door: accountExplored({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() }), character: () => characterIdOf(playerEntity) }) : null;
  return { exploredTravelGate, regionProgress, fogStep, exploredStatusLine, exploredBook };
}
