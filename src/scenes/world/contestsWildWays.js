// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the Wild Zone's ways in and out - the unstuck walk, the strangers, the masks and remains on the map, the Veil's and the teleport's refusals, the travel gate's toll (the world.js split, WORLD-SPLIT section 3).
// makeContestsWildWays(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { getPixelFromPixelID } from '../../formats/mapsFile.js';
import { hudFade } from '../../ui/fadeLayer.js';
import { inEther } from '../../world/ethericSea.js';
import { nearestSafeLocationAnywhere } from '../../systems/deathRespawn.js';
import { deductGoldPieces } from '../../systems/court.js';
import { setMidScreenText } from '../../ui/midScreenText.js';
import { REPOSITION } from '../../systems/ship.js';
import { goldPiecesOf as legacyGold } from '../../systems/inventory.js';
import { playerEntity, staffPowers, surfacePlayer } from '../../characters/playerEntity.js';
import { isCellRoom } from '../../net/wire.js';
import { WILD_TEXT, wildHere, wildInside, wildMaskOf, wildNear, WILD_STRANGER_M, WILD_STRANGER_RGBA, WILD_STRANGER_SEE_M, wildJourney } from '../../systems/wild/wildZone.js';
import { sameGuild } from '../../net/wild/wildRef.js';
import { journeyLostText, landBackOrClear, unstuckBusyText } from '../../systems/travel/arrivalSafety.js';
import { hintTravel } from '../../net/travelHint.js';

export function makeContestsWildWays(cx) {
  const { TEST_GODMODE, _hiddenPeers, _onlineWorldSession, _peerMapPoses, _teleportToPixel, _veils, cam, campToWire, etherSea, mapDict, maps, myGuildTag, player, playerTravelPixel, state, townTalk, walkMode, wildAtWire, wildMapMask, wildOutdoors, worldMoveBusy } = cx;

  const wildStrangerWithin = (m) => {
    if (!wildHere()) return false;
    for (const d of cx.online?.drawable?.() ?? []) {
      if (!d?.shown || !wildIsStranger(d.id, d.gt)) continue;
      const f = cx.onlineToScene(_peerMapPoses.get(d.id) ?? d.shown);
      if (Math.hypot(f[0] - player.pos[0], f[2] - player.pos[2]) <= m) return true;
    }
    return false;
  };

  /** The deed: a dungeon's or a building's door out, or outdoors the nearest town - null when a journey still landing
   *  holds the world. `done(ok, lost)` answers once the move has run (a door's exit is taken a frame later, the road to
   *  town after its build): the success line and the cooldown wait for it, and a failure brings the lost line. */
  const unstuckNow = (done = null) => {
    let moved = cx.modes?.unstuck?.(done && ((ok) => done(ok, journeyLostText(false))));   // wave37: guarded on the OBJECT - `modes` is a `var` assigned further down, so a line typed before the mode machine exists reads `undefined`, never throws
    if (!moved && (cx.modes?.mode ?? 'exterior') === 'exterior') moved = unstuckOutdoors(done);
    return moved;
  };
  const unstuckCancel = (why) => {
    const w = cx._unstuckWait;
    if (!w) return;
    clearInterval(w.timer); w.el?.remove?.(); cx._unstuckWait = null;
    if (why) townTalk.say(why);
  };
  /** The zone's wait: a bar with the minutes left and a Cancel; the deed at the end unless a stranger is within 600 m then. */
  const unstuckBegin = (say) => {
    const until = Date.now() + cx.UNSTUCK_WAIT_MS;
    let el = null;
    if (typeof document !== 'undefined') {
      el = document.createElement('div');   // z 30: the HUD's own tier (the gate banner's, the pace box's) - under every window, and under the asset picker (test/scenes/mwattach.test.js), never 9999
      el.style.cssText = 'position:fixed;left:50%;top:84px;transform:translateX(-50%);z-index:30;min-width:260px;padding:8px 12px;background:rgba(10,13,17,0.92);border:1px solid #8f2216;color:#e9e4d9;font:600 13px Georgia,serif;text-align:center;pointer-events:auto';
      const label = document.createElement('div'); label.className = 'unstuck-label';
      const track = document.createElement('div'); track.style.cssText = 'height:6px;margin:6px 0;background:#2a1c12';
      const fill = document.createElement('div'); fill.style.cssText = 'height:100%;width:0;background:#b3261a'; track.append(fill);
      const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = 'Cancel'; btn.style.cssText = 'padding:3px 14px;cursor:pointer';
      btn.onclick = () => unstuckCancel('You stay where you are.');
      el.append(label, track, btn); el._label = label; el._fill = fill;
      document.body.append(el);
    }
    const tickBar = () => {
      const left = until - Date.now();
      if (playerEntity.health <= 0) { unstuckCancel(null); return; }
      if (left <= 0) {
        unstuckCancel(null);
        if (wildStrangerWithin(cx.UNSTUCK_ENEMY_M)) { townTalk.say(`/unstuck fails - another player is within ${cx.UNSTUCK_ENEMY_M} m.`); return; }
        const moved = unstuckNow((ok, lost) => { if (ok) cx._unstuckAt = Date.now(); townTalk.say(ok ? 'You find your way free.' : lost); });
        if (!moved) townTalk.say(moved === null ? unstuckBusyText() : 'There is nowhere to send you from out here.');
        return;
      }
      if (el) { const m = Math.floor(left / 60000), sec = Math.floor((left % 60000) / 1000); el._label.textContent = `Unstucking in ${m}:${String(sec).padStart(2, '0')}`; el._fill.style.width = `${Math.round(100 * (1 - left / cx.UNSTUCK_WAIT_MS))}%`; }
    };
    cx._unstuckWait = { until, el, timer: setInterval(tickBar, 250) };
    tickBar();
    say('You begin to unstuck - five minutes. Cancel with the bar or /unstuck cancel.');
  };
  /**
   * Outdoors, /unstuck is the walk to the nearest town (the zone's own towns too), arrived at like the guild's
   * teleport but never asked of the zone's travel law; three metres forward would not help.
   */
  const unstuckOutdoors = (done = null) => {
    if (playerEntity.health <= 0) return false;
    if (cx._teleporting || worldMoveBusy()) return null;   // a journey still landing: not "nowhere to send you", which is what it said
    const px = playerTravelPixel();
    const _zm = wildMaskOf(maps);
    const town = nearestSafeLocationAnywhere(maps, px, (hit) => hit.kind === 'city' && !(_zm && wildNear(_zm, hit.mapPixel.x, hit.mapPixel.y)));   // PVPDUNGEONS: never into the zone
    if (!town) return false;
    cx._teleporting = true;
    // a road to town whose arrival failed left the body unplaced in the new pixel's frame: back where it set out
    const setOut = walkMode ? { pixel: { ...px }, native: state.worldCoords(player.pos), y: player.pos[1] - state.compensation[1], yaw: cam.yaw } : null;
    (async () => {
      try {
        cx.modes?.forceExitToExterior();
        hintTravel('SYSTEM', town.mapPixel);   // a town I may never have walked: the realm's ladder judges it (its hop), where a NEAR would be refused past 600 m
        await _teleportToPixel(town.mapPixel.x, town.mapPixel.y, null, { reposition: REPOSITION.RandomStartMarker });
        surfacePlayer();
        hudFade.fadeHUDFromBlack();
        townTalk.say('You find your way to the nearest town.');
        done?.(true);
      } catch (e) {
        console.error('[unstuck] the road to town failed:', e?.message ?? e);
        const back = await landBackOrClear(_teleportToPixel, state, setOut);
        hudFade.clearFade();
        done?.(false, journeyLostText(back));
      } finally { cx._teleporting = false; }
    })();
    return true;
  };

  let _wildStrangersAt = 0;
  const _wildStrangerSaid = new Map();   // id -> when last said
  const wildIsStranger = (id, gt) => !!id && wildHere() && !cx.social?.isPartyPeer(id) && !sameGuild(gt, myGuildTag());
  const wildStrangersFrame = () => {
    const now = performance.now();
    if (now - _wildStrangersAt < 250) return;
    _wildStrangersAt = now;
    cx._wildStrangers = [];
    cx._wildStrangerIds.clear();
    if (!wildHere() || playerEntity.health <= 0) return;
    for (const d of cx.online?.drawable?.() ?? []) {
      if (!d?.shown || _hiddenPeers.has(d.id) || _veils.has(d.id) || !wildIsStranger(d.id, d.gt)) continue;
      const f = cx.onlineToScene(_peerMapPoses.get(d.id) ?? d.shown);
      const dist = Math.hypot(f[0] - player.pos[0], f[2] - player.pos[2]);
      if (dist > WILD_STRANGER_SEE_M) continue;   // (the owner: "make strangers visible at 1,5km"): marked this far
      cx._wildStrangers.push({ id: d.id, feet: f, dist });
      // PVPNEAR (the owner: \"when 70m near the stranger it also auto puts both in 3d mode\"): each client drops its own view
      if (dist <= 100 && (cx.travelView?.state === 'up' || cx.travelView?.state === 'rising')) { cx.travelView.exit('key'); cx._tvAttack = null; }
      cx._wildStrangerIds.add(d.id);
      const said = _wildStrangerSaid.get(d.id) ?? -Infinity;
      if (dist <= WILD_STRANGER_M) {   // the warning keeps its 600 m - the mark is seen from farther
        if (Date.now() - said > 60_000) { setMidScreenText(WILD_TEXT.strangerNear(dist)); townTalk.say(WILD_TEXT.strangerNear(dist)); }
        _wildStrangerSaid.set(d.id, Date.now());
      }
    }
  };
  /** WILD3: a player's name over their head in the zone - my party's and my guild's as ever, anyone else's never: a
   *  "Stranger" in its place (the colour is colorOf's, the enemy's red), with none of their badges. */
  const wildNameMask = (p) => {
    if (!p?.id || !cx.online?.peers?.has?.(p.id) || !wildIsStranger(p.id, p.gt)) return p;
    cx._wildStrangerIds.add(p.id);   // within the names' reach is within the strangers' - red at once, before the next read
    if (!(cx.travelView?.active)) return null;   // PVPNEAR (the owner: \"the red stranger name should not appear when in 3d mode\"): the Overworld's marks name them; the 3D scene shows no name at all
    return { ...p, name: WILD_TEXT.stranger, title: null, glyphs: [], lv: null, gt: null, rb: null, house: null, tint: WILD_STRANGER_RGBA };   // in the enemy's red (nameFrame's tint)
  };
  /** My remains for the world map: where they lie (map pixels) and the minutes they have left. */
  const wildRemainsMarks = () => {
    if (!cx._wildMine) return [];
    const m = cx._wildMine;
    if (!isCellRoom(m.room)) return [];   // a building's or a dungeon's remains lie at its door on the map - the place's own mark
    return [{ x: m.p[0] / 32768, y: 500 - m.p[2] / 32768, minutes: Math.max(1, Math.ceil((m.until - Date.now()) / 60_000)) }];
  };
  /**
   * The maps' law for players: in or near the zone only my party and my guild are seen (players cannot see each other
   * near and in the zone; only parties and guilds can). `kin` is the mark's own (travellerKin), `wire` the player's
   * world-frame point, `party` whether they are of my party.
   */
  const wildHidesPlayer = ({ kin = null, wire = null, pixel = null, party = false } = {}) => {
    if (party || kin === 'guild' || !_onlineWorldSession()) return false;
    const mine = wildHere() || (wildOutdoors() && wildAtWire(campToWire(player.feetAt()), true));
    if (mine) return true;
    if (pixel) { const m = wildMaskOf(maps); return !!m && wildNear(m, pixel.x, pixel.y); }   // a map's row: its map pixel
    return wildAtWire(wire, true);
  };
  /**
   * May this fast journey go (systems/wild/wildZone.js wildJourney): from where I stand to map pixel `to`, the coin a
   * fare already asked (`spoken`) set aside; said when it may not. Offline, or at a relay that does not raise the
   * zone, every journey goes.
   */
  /**
   * A teleport (the guild's, Recall, the party's journey to its leader) neither leaves from nor lands in the open
   * zone. Said, and true when refused. The zone's own roads between its tiers (the travel map's journey,
   * wildTravelGate) are the one way about it, and the carriage inside tiers.
   */
  /**
   * No teleport across the veil: Recall, a guild's teleport, a portal stone, a party's journey to its leader. The
   * crossing is the one way over (the sea "is reached only by THE CROSSING"), and a ship left on the far side came
   * round to the caster by the Fleet's Summon. `to` is the pixel it would land at; null: the door itself, asked where
   * the player stands (a teleport map past the Veil holds the Bay's places alone). Said when refused.
   */
  const veilRefused = (to = null) => {
    if (!etherSea) return false;
    const from = playerTravelPixel();
    const here = inEther(from.x, from.y);
    if (to ? here === inEther(to.x, to.y) : !here) return false;
    townTalk.say('Nothing of the Bay\'s magic reaches across the Veil - only the crossing does.');
    return true;
  };
  const wildTeleportRefused = (to = null) => {
    if (TEST_GODMODE && staffPowers().god) return false;   // TESTBUILD
    const m = cx.online?.wildOk ? wildMapMask() : null;
    if (!m) return false;
    const from = playerTravelPixel();
    if (!(from && wildInside(m, from.x, from.y)) && !(to && wildInside(m, to.x, to.y))) return false;
    townTalk.say('No teleport reaches into or out of the Wrothgarian Mountains - only the mountain roads between its tiers.');
    return true;
  };
  const wildTravelGate = (to, spoken = 0) => {
    if (TEST_GODMODE && staffPowers().god) return { ok: true, fee: 0 };   // TESTBUILD: god mode travels anywhere, free
    const j = wildJourney({ from: playerTravelPixel(), to, mask: cx.online?.wildOk ? wildMapMask() : null, lastAt: playerEntity.wildTravelAt ?? null, gold: legacyGold(playerEntity) - spoken });
    if (!j.ok) townTalk.say(j.text);
    return j;
  };
  /** WILD3: a journey inside the zone paid - its fee out of the purse's coin, and its ten minutes begun. */
  const wildTravelPaid = (j) => {
    if (!(j?.fee > 0)) return;
    deductGoldPieces(playerEntity, j.fee);
    playerEntity.wildTravelAt = Date.now();
    townTalk.say(WILD_TEXT.travelPaid(j.fee));
  };
  /** A region's locations' pixels, read once off the map directory. */
  const _regionPixels = new Map();
  function regionPixelsOf(region) {
    let list = _regionPixels.get(region);
    if (list) return list;
    list = [];
    for (const summary of mapDict.values()) if (summary.regionIndex === region) list.push(getPixelFromPixelID(summary.id));
    _regionPixels.set(region, list);
    return list;
  }

  return { wildStrangerWithin, unstuckNow, unstuckCancel, unstuckBegin, wildStrangersFrame, wildNameMask, wildRemainsMarks, wildHidesPlayer, veilRefused, wildTeleportRefused, wildTravelGate, wildTravelPaid, regionPixelsOf };
}
