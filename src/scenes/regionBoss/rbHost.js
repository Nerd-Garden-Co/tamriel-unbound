// @ts-check
// REGION BOSSES B3: THE HOST - the exterior lane of a region boss's fight on this screen (the serpent host's shape,
// scenes/serpentHost.js): the roster row whose pinned pixel the player stands near, the ring laid on the terrain
// there (world/regionBoss/rbRing.js), the `in` said to its pixel's cell room as the player comes within the ring's halo
// while the hub says the boss STANDS (the 7 h clock - net/regionBoss/rbLaw.js; owner Q11: online only - no room, no
// boss), the relay's frames folded (rbLink.js), the body and its adds stood as the pool's foes (rbBodies.js), every
// mechanic judged on my feet (rbBlows.js), the floor's telegraphs (render/regionBoss/rbTelegraph.js), the bar's model
// (ui/regionBoss/rbBar.js), the crowd cut (net/gate/gateCrowd.js), the spoils thrown from where it fell. Every seam in
// `deps`, so the whole of it runs in Node under the tests. The socket words are the design's 2c exactly:
//   out: {t:'rboss', k:'in', g, s, lv} | {k:'out'} | {k:'hit', q, d, r} | {k:'ahit', i, q, d, r} | {k:'heal', by, n}
import { rbRows, rbRosterOf } from '../../net/regionBoss/rbRoster.js';
import { RB_FAN_R_PX, RB_RING_R, rbRoomOf, rbFellLine, rbStandsTimer, rbReturnsTimer, rbReturnsIn, inBossRing } from '../../net/regionBoss/rbLaw.js';
import { createGateCrowd, GATE_CROWD_DEFAULT } from '../../net/gate/gateCrowd.js';
import { rbStandsNow, rbMapMarks, rbRegionLineAt } from '../../ui/regionBoss/rbMapMark.js';
import { rbBarModel } from '../../ui/regionBoss/rbBar.js';
import { rbSpoilsList, rbSpoilsDay } from '../../systems/regionBoss/rbSpoils.js';
import { spoilsLevel } from '../spoilsPool.js';
import { rbToRing } from '../../world/regionBoss/rbRing.js';
import { RB_ADMIT_PAD_M } from '../../net/regionBoss/rbClock.js';
import { rbBodyAt } from './rbLink.js';
import { RB_BRAIN_V } from '../../net/wire.js';

/** An `in` said again while I stand in the halo (a reconnect, a seat back), and how soon one unanswered is said again. */
export const RB_IN_RESEND_MS = 20_000;
export const RB_IN_RETRY_MS = 3000;
/** A fight whose room has said nothing this long is left - the `in` asks for it again. */
export const RB_HEARD_MS = 15_000;
/** A fall is said and sounded only this soon after it happened. */
export const RB_LATE_MS = 5000;
/** The halo the `in` is said within: the floor and the relay's own admit pad (net/regionBoss/rbClock.js - past it the
 *  cell refuses 'too far from the ring'), a step short so a pose on the wire a frame behind is still inside. */
export const RB_IN_M = RB_RING_R + RB_ADMIT_PAD_M - 1;

const chebyshev = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/**
 * @param {{ now: () => number, link: any, rows?: () => ReadonlyArray<any>, online: { ready: () => boolean, send: (word: any, cell: string) => boolean, acct: () => (string|null) },
 *   offline?: () => boolean, scene: { playerPixel: () => ({x: number, y: number}|null), feet: () => (number[]|null), level: () => number, peers?: () => ReadonlyArray<{id: string, feet: number[]}> },
 *   ring: any, bodies: any, blows: any, telegraph?: any, heightAt?: (x: number, z: number) => number, say?: (t: string) => void, mid?: (t: string) => void,
 *   spoils?: any, readReceipt?: ((r: string) => any)|null, crowdMax?: () => number }} deps
 */
export function createRbHost({ now, link, rows = rbRows, online, offline = () => false, scene, ring, bodies, blows, telegraph = null, heightAt = () => 0, say = () => {}, mid = () => {}, spoils = null, readReceipt = null, crowdMax = () => GATE_CROWD_DEFAULT }) {
  let near = null, inHalo = false, inAt = -Infinity, inKey = '', fellSaid = '', spewed = '', lastShapes = 0;
  const crowd = createGateCrowd();
  const ev = (g, s) => link.ev(g, s);
  const word = (row, w) => online.send({ t: 'rboss', g: row.region, s: row.slot, ...w }, rbRoomOf(row));
  /** The row whose ring is nearest the player among those within RB_FAN_R_PX of their pixel, or null. */
  function nearRow() {
    const p = scene.playerPixel();
    if (!p) return null;
    let best = null, bestD = Infinity;
    for (const row of rows()) {
      if (chebyshev(p, row.pixel) > RB_FAN_R_PX) continue;
      const d = Math.hypot(row.pixel.x - p.x, row.pixel.y - p.y);
      if (d < bestD) { best = row; bestD = d; }
    }
    return best;
  }
  function leaveFight(sayOut) {
    if (sayOut && near && inKey) word(near, { k: 'out' });
    inHalo = false; inAt = -Infinity; inKey = '';
    link.leave(); bodies.leave(); blows.leave(); telegraph?.leave?.();
  }
  return {
    /** A body's word to the ring's cell (rbBodies.js hit/ahit, the heal) - nothing while no ring is near. */
    send: (w) => (near ? word(near, w) : false),
    /** One frame on the street. Answers whether a fight is drawn (the bar's and the pass's reason). */
    frame() {
      const t = now();
      if (offline() || !online.ready()) { if (near) { leaveFight(false); ring.stand(null); near = null; } return false; }
      const row = nearRow();
      if (row !== near) { if (near) leaveFight(true); near = row; }
      if (!row || !rbStandsNow(ev(row.region, row.slot), t)) { ring.stand(null); if (row) { fellSaid = ''; } return false; }
      const place = ring.stand(row);
      const origin = place.origin;
      const f = scene.feet();
      const at = f ? rbToRing(origin, f[0], f[2]) : null;
      const d = at ? Math.hypot(at[0], at[1]) : Infinity;
      const key = `${row.region}:${row.slot}`;
      if (d <= RB_IN_M) {
        const s0 = link.state();
        const heard = s0.g !== null && t - s0.heardAt <= RB_HEARD_MS;
        if (!inHalo || inKey !== key || t - inAt >= (heard ? RB_IN_RESEND_MS : RB_IN_RETRY_MS)) { if (word(row, { k: 'in', lv: Math.max(1, scene.level() | 0), bv: RB_BRAIN_V })) { inAt = t; inHalo = true; inKey = key; } }
      } else if (inHalo) leaveFight(true);
      const s = link.state();
      if (s.g !== row.region || s.s !== row.slot) return false;
      bodies.frame(s, t, origin, row);
      const peers = scene.peers?.() ?? [];
      const me = online.acct();
      const bodiesInRing = [];
      if (at && me) bodiesInRing.push([me, at[0], at[1]]);
      for (const p of peers) { const q = rbToRing(origin, p.feet[0], p.feet[2]); if (inBossRing(q[0], q[1], 3)) bodiesInRing.push([p.id, q[0], q[1]]); }
      const onFloor = !!at && inBossRing(at[0], at[1]);
      blows.frame(s, t, onFloor ? at : null, bodiesInRing);
      crowd.cut(peers, { on: onFloor, me: f ?? [0, 0, 0], at: (p) => p.feet, max: crowdMax() });
      const spots = s.atk?.mk?.length ? s.atk.mk.map((sub) => bodiesInRing.find((b) => b[0] === sub)).filter(Boolean).map((b) => [b[1], b[2]]) : null;
      lastShapes = telegraph?.frame?.(s, t, { spots, groundAt: (x, z) => heightAt(x, z), centre: origin, pools: blows.pools(), at: rbBodyAt(s, t) }) ?? 0;
      if (s.fell) {
        if (fellSaid !== `${key}:${s.fell.at}`) { fellSaid = `${key}:${s.fell.at}`; if (t - s.fell.at <= RB_LATE_MS) { say(rbFellLine({ title: row.title, region: row.region, top: s.fell.top, n: s.fell.n })); mid(row.title); } }
        this.throwSpoils(row, s, origin);
      }
      return true;
    },
    /** The spoils thrown from where it fell, once a kill, when my receipt is here (the hub's echo may bring it after). */
    throwSpoils(row, s, origin) {
      if (!spoils || !readReceipt || !s.fell) return false;
      const key = `${row.region}:${row.slot}:${s.fell.at}`;
      if (spewed === key) return false;
      const r = link.receipt(row.region, row.slot);
      const c = r ? readReceipt(r) : null;
      if (!c || !Number.isFinite(c.c)) return false;
      spewed = key;
      const f = scene.feet(), fromX = origin[0] + s.x, fromZ = origin[2] + s.z;
      const bearing = f ? Math.atan2(f[0] - fromX, f[2] - fromZ) : 0;
      const lv = spoilsLevel(scene.level(), c.l), earned = c.x === 'stood' ? 'stood' : 'dealt';
      return !!spoils.spew({ day: rbSpoilsDay(row.region, row.slot, s.fell.at), seed: c.c >>> 0, level: lv, at: [fromX, origin[1], fromZ], bearing, acct: c.a ?? online.acct() ?? '', roll: (draws = null) => rbSpoilsList(c.c >>> 0, lv, row.tier, earned, draws, row.level) });
    },
    /** The bar's model (null: none drawn). */
    bar() {
      const s = link.state();
      if (!near || s.g !== near.region || s.s !== near.slot) return null;
      const f = scene.feet(), t = now();
      const at = f && ring.origin() ? rbToRing(ring.origin(), f[0], f[2]) : null;
      return rbBarModel(s, t, { aimed: blows.aimedAt(s, t, at, []) });
    },
    /** The banner's line near a ring: the boss standing, or when it returns. */
    banner() {
      if (!near) return null;
      const rec = ev(near.region, near.slot), t = now();
      return rbStandsNow(rec, t) ? rbStandsTimer({ title: near.title, region: near.region }) : `${rbReturnsTimer({ title: near.title, region: near.region })} - ${rbReturnsIn(rec.nextAt - t)}`;
    },
    /** The held map's marks and region line (ui/regionBoss/rbMapMark.js), on the map's own poll. */
    mapMarks: () => rbMapMarks(ev, now(), rows()),
    regionLine: (region) => rbRegionLineAt(region, ev, now()),
    /** Whether the crowd's last cut drew a player (every player off the floor). */
    shows: (id) => crowd.shows(id),
    /** The stone and the floor's shapes, in the host's world pass. */
    draw: (r) => ring.draw(r),
    drawPass(proj, view, eye, seconds, fog = null, o = {}) { const c = ring.origin(); return !!c && !!telegraph?.drawPass?.(proj, view, eye, seconds, fog, c, o); },
    near: () => near,
    state: () => ({ near: near ? `${near.region}:${near.slot}` : null, inHalo, inKey, shapes: lastShapes, spewed, bodies: bodies.state(), blows: blows.state() }),
    /** Out of the street (a dungeon, a load, offline): the fight forgotten, the ring taken up. */
    leave() { if (near) leaveFight(false); ring.stand(null); near = null; },
  };
}
export { RB_RING_R, rbRosterOf };
