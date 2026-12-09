// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - tvSea (tools/world-carve.mjs, WORLD.JS TIDY 3).
// makeTvSea(deps) takes the host names the moved text captured, by name, and gives back the definitions world.js binds where they stood.
// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).
import { playerEntity } from '../../characters/playerEntity.js';
import { BOAT_ACTIONS as CSA_BOAT_ACTIONS, hullFromMessage as csaHullFromMessage } from '../../systems/comeSailAway/comeSailAway.js';
import { headingOf as seaHeadingOf, seaHelmLook, seaHelmStep, squareOnly as seaSquareOnly } from '../../systems/seaHelm.js';
import { timeScale as worldTimeScale } from '../../systems/timeScale.js';
import { quatRotate as csaQuatRotate } from '../../world/quat.js';
import { TRAVEL_VIEW_TEXT } from '../travelView.js';
import { csaCall } from './sailing.js';

export function makeTvSea({ TV_SEA_AHEAD_M, TV_SEA_ASHORE_M, TV_SEA_BEACH_M, TV_SEA_LANE_M, TV_SEA_LAUNCH_M, TV_SEA_NO_WAY_S, csa, csaHelmPress, csaJourneyHelm, csaPassengersOn, csaPixelAt, csaRuntime, csaTerrainOf, heightAt, player, tvSay, tvSea, tvSeaMark, tvSeaParts, tvSeaRelease, tvSeaStop, tvSeaWaterAt, tvSeaY }) {
  /** Where the parts' boat would float: the first water on the way to the launch leg's mark (and fanned about it), the
   *  boat's root pushed out past it by its reach, every one of its five nodes on water - within TV_SEA_LAUNCH_M. */
  function tvSeaLaunchSpot(hull, mark) {
    const rig = csa.hullRig?.(hull);
    if (!rig?.nodes || !mark) return null;
    const feet = player.pos;
    const reach = Math.max(...rig.nodes.map((q) => Math.hypot(q[0], q[2])));
    const base = Math.atan2(mark[0] - feet[0], mark[2] - feet[2]);
    for (const off of [0, -0.5, 0.5, -1, 1]) {
      const yaw = base + off, sx = Math.sin(yaw), sz = Math.cos(yaw);
      for (let d = 2; d <= TV_SEA_LAUNCH_M; d += 2) {
        if (!tvSeaWaterAt(feet[0] + sx * d, feet[2] + sz * d)) continue;
        const cx = feet[0] + sx * (d + reach + 1), cz = feet[2] + sz * (d + reach + 1);
        const floats = rig.nodes.every((q) => tvSeaWaterAt(cx + q[0] * sz + q[2] * sx, cz - q[0] * sx + q[2] * sz));
        if (floats) return { at: [cx, tvSeaY(), cz], dir: [sx, 0, sz] };
        break;   // this way's first water floats no boat: the next way
      }
    }
    return null;
  }

  /** On a leg that puts to sea, ashore: the parts' boat put on the water where it floats, and its helm taken. */
  function tvSeaLaunch() {
    const parts = tvSeaParts();
    if (!parts) { tvSeaStop(TRAVEL_VIEW_TEXT.noBoat); return; }
    const spot = tvSeaLaunchSpot(csaHullFromMessage(parts.message ?? 0), tvSeaMark());
    if (!spot) return;   // not at the water yet: walked on
    let boat = null;
    csaCall(() => { boat = csaRuntime.LaunchFromParts(parts, () => playerEntity.items, spot.at, spot.dir, csaTerrainOf(csaPixelAt(spot.at[0], spot.at[2]))); });
    if (boat) csaCall(() => csaRuntime.StartSailing(boat));   // "You control the boat!"
  }

  /** Metres along a flat direction from `p` to the first land within `far` (TV_SEA_AHEAD_M; Infinity: none seen). */
  function tvSeaLandAlong(p, dx, dz, far = TV_SEA_AHEAD_M) {
    for (let d = 5; d <= far; d += 5) if (!tvSeaWaterAt(p[0] + dx * d, p[2] + dz * d)) return d;
    return Infinity;
  }

  /** The hand with more water: land along 45 degrees each side of the bow within `far`, the farther side's (-1 left,
   *  1 right). */
  function tvSeaFreer(p, fw, far) {
    const c = Math.SQRT1_2;
    const right = tvSeaLandAlong(p, (fw[0] + fw[2]) * c, (fw[2] - fw[0]) * c, far);
    const left = tvSeaLandAlong(p, (fw[0] - fw[2]) * c, (fw[2] + fw[0]) * c, far);
    return left > right ? -1 : 1;
  }

  /** At the landfall: the helm left by the mod's own key (the sails lowered, "You stop controlling the boat!"). */
  function tvSeaLand(boat) {
    if (tvSea.phase === 'landing') return;
    tvSeaRelease();
    tvSea.phase = 'landing'; tvSea.boat = boat;
    csaHelmPress(CSA_BOAT_ACTIONS.disembark);
  }

  /** The disembark over: the traveller set ashore - the first dry ground ahead of the bow, else about the boat, within
   *  TV_SEA_ASHORE_M - and the boat packed when it packs and none stands aboard; else left moored where it landed. */
  function tvSeaAshore() {
    const boat = tvSea.boat;
    tvSea.phase = null; tvSea.boat = null;
    if (!boat || !csaRuntime.AllBoats.includes(boat)) return;
    const p = boat.GameObject.position, fw = csaQuatRotate(boat.GameObject.rotation, [0, 0, 1]);
    const base = Math.atan2(fw[0], fw[2]);
    let placedAshore = false;
    ashore: for (let r = 2; r <= TV_SEA_ASHORE_M; r += 2) {
      for (const off of [0, 0.4, -0.4, 0.8, -0.8, 1.6, -1.6, Math.PI]) {
        const x = p[0] + Math.sin(base + off) * r, z = p[2] + Math.cos(base + off) * r;
        if (tvSeaWaterAt(x, z)) continue;
        const h = heightAt(x, z);
        if (!Number.isFinite(h) || h < tvSeaY() + 0.2) continue;   // under the sea's top: not ashore
        player.spawn(x, h + 0.05, z);
        placedAshore = true;
        break ashore;
      }
    }
    if (!placedAshore) { tvSeaStop(TRAVEL_VIEW_TEXT.noShore); return; }
    if (tvSea.means?.again && boat.packable && csaPassengersOn(boat) === 0 && !csaRuntime.deedMissing(boat) && !csaRuntime.partsTooHeavy(boat)) csaCall(() => csaRuntime.PackBoat(boat, true));   // "You store the boat in your inventory" - a ship with her deed in the pack; and parts her bearer can carry
    else {
      tvSay(TRAVEL_VIEW_TEXT.leftMoored);
      if (tvSea.means) tvSea.means = { ...tvSea.means, again: false };
    }
  }

  /** A sea leg's frame at the helm: the landfall, the run aground, the way made - and the journey's hand. */
  function tvSeaSail(boat, kind, dt) {
    const s = csaRuntime.state;
    const mark = tvSeaMark();
    if (!mark) return;
    const p = boat.GameObject.position, fw = csaQuatRotate(boat.GameObject.rotation, [0, 0, 1]);
    const v = s.velocityCurrent ?? [0, 0, 0];
    const landfall = kind === 'landfall';
    // AUDIT SHIPS A2: the water looked at as far as the hand needs to keep her off land (seaHelmLook - her way's reach),
    // along her bow, along her whole beam and along the mark's own line - at TV_SEA_AHEAD_M a galleon at SAIL-FREE's way
    // saw an islet too late to turn off it, and a centreline's look let a hull graze an islet's edge and stick there
    const far = Math.max(TV_SEA_AHEAD_M, seaHelmLook(tvSea.helm, v[2]));
    const landAhead = tvSeaLandAlong(p, fw[0], fw[2], far);
    if (landfall && (csaRuntime.IsBeached(boat) || (landAhead <= TV_SEA_BEACH_M && Math.abs(v[2]) < 0.6))) { tvSeaLand(boat); return; }
    if (!landfall && csaRuntime.IsBeached(boat)) { tvSeaStop(TRAVEL_VIEW_TEXT.aground); return; }
    const gs = dt * worldTimeScale();   // the game's seconds, as the boat's own clock runs
    const dist = Math.hypot(mark[0] - p[0], mark[2] - p[2]);
    if (dist < tvSea.best - 20) { tvSea.best = dist; tvSea.bestS = 0; } else if ((tvSea.bestS += gs) > TV_SEA_NO_WAY_S) { tvSeaStop(TRAVEL_VIEW_TEXT.noWayAtSea); return; }
    const w = s.windVectorCurrent ?? [0, 0, 0];
    // her lane: from her bow and either beam (her nodes - the points the runtime stops her on), and the lane she would
    // sail to the mark - her beam's breadth and TV_SEA_LANE_M either side of its line
    let lane = landAhead;
    for (const j of [1, 3, 4]) { const n = boat.Nodes?.[j]; if (n) lane = Math.min(lane, tvSeaLandAlong(n.position, fw[0], fw[2], far)); }
    let markAhead = Infinity;
    if (!landfall && dist >= 1) {
      const mx = (mark[0] - p[0]) / dist, mz = (mark[2] - p[2]) / dist, sb = boat.Nodes?.[3]?.position, pt = boat.Nodes?.[4]?.position;
      const half = (sb && pt ? Math.hypot(sb[0] - pt[0], sb[2] - pt[2]) / 2 : 0) + TV_SEA_LANE_M;
      for (const k of [-1, 0, 1]) markAhead = Math.min(markAhead, tvSeaLandAlong([p[0] + mz * half * k, p[1], p[2] - mx * half * k], mx, mz, Math.min(far, dist)));
    }
    const cmd = seaHelmStep(tvSea.helm, {
      heading: seaHeadingOf(fw[0], fw[2]), bearing: seaHeadingOf(mark[0] - p[0], mark[2] - p[2]), wind: [w[0], w[2]],
      hasSails: boat.Sails.length > 0, squareOnly: seaSquareOnly(boat), sailsUp: s.sailPosition > 0, canSail: csaRuntime.CanSail(boat),
      way: v[2], dt: gs, landfall, landAhead: lane, markAhead, freer: lane <= far ? tvSeaFreer(p, fw, far) : 1,
      crewed: !!boat.crewed, oarWay: csaRuntime.oarWayOf(boat),
      sailWay: csaRuntime.sailWayOf(boat), free: !!csaRuntime.helmResponsive(),   // SAIL-FREE: straight up to windward - AUDIT SHIPS A4: her sails' way, the runtime's own word
    });
    csaJourneyHelm.held.clear();
    if (cmd.turn > 0) csaJourneyHelm.held.add('MoveRight');
    else if (cmd.turn < 0) csaJourneyHelm.held.add('MoveLeft');
    csaJourneyHelm.row = cmd.row;
    if (cmd.sails) csaHelmPress(CSA_BOAT_ACTIONS.toggleSail);
  }
  return { tvSeaLaunchSpot, tvSeaLaunch, tvSeaLandAlong, tvSeaFreer, tvSeaLand, tvSeaAshore, tvSeaSail };
}
