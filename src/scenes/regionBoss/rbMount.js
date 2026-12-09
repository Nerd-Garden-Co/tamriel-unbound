// @ts-check
// REGION BOSSES B3: THE MOUNT - one call from the world host (scenes/world.js) stands the whole lane: the link and B2's
// record clock on the online session's `rboss` door, the ring, the bodies on the exterior foe pool, the blows on the
// player's own doors, the telegraph passes, the spoils pool under keys of its own, B2's claims carrier on every receipt,
// the host over them all. Every seam the host reaches is a closure the world hands in, so world.js carries one import
// and one call (and the hooks a host needs: its frame on the street, its stone in the world pass, its floor in the
// telegraph pass, its rows for the Timers, its marks for the map).
import { createRbLink } from './rbLink.js';
import { createRbBodies } from './rbBodies.js';
import { createRbBlows } from './rbBlows.js';
import { createRbHost } from './rbHost.js';
import { createRbRing } from '../../world/regionBoss/rbRing.js';
import { createRbTelegraph } from '../../render/regionBoss/rbTelegraph.js';
import { rbBarModel } from '../../ui/regionBoss/rbBar.js';
import { drawGateBossBar } from '../../ui/gate/gateBossBar.js';
import { createSpoilsPool, spoilsLevel } from '../spoilsPool.js';
import { RB_SPOILS_KEYS, RB_SPOILS_RECORDS_MAX, rbSpoilsList, rbSpoilsDay } from '../../systems/regionBoss/rbSpoils.js';
import { readRbReceipt } from '../../net/regionBoss/rbReceipt.js';
import { createRbClock } from '../../net/regionBoss/rbClock.js';
import { createRbClaims } from '../../net/regionBoss/rbClaims.js';
import { rbRoomOf } from '../../net/regionBoss/rbLaw.js';
import { rbRosterOf } from '../../net/regionBoss/rbRoster.js';
import { readSpoilsDraws } from '../../net/spoilsDraws.js';

/** A kill's pool day read back: `rboss:<g>:<s>:<fellAt>` -> `{g, s, f}`, or null. */
export function rbSpentOf(day) {
  const m = /^rboss:(\d{1,2}):([ab]):(\d+)$/.exec(String(day ?? ''));
  return m ? { g: Number(m[1]), s: m[2], f: Number(m[3]) } : null;
}

/**
 * @param {{ renderer: any, online: any, now: () => number, offline: () => boolean, foes: { spawn: (type: number, feet: number[], o: any) => any, kill: (f: any) => void },
 *   pixelTranslation: (px: number, py: number) => ArrayLike<number>, heightAt: (x: number, z: number) => number, collider: () => any,
 *   playerPixel: () => ({x: number, y: number}|null), feet: () => (number[]|null), player: () => any, level: () => number, motor?: any,
 *   strike: (dmg: number, how: any) => void, save?: (e: any, el: string) => number, say?: (t: string) => void, mid?: (t: string) => void,
 *   hudHidden?: () => boolean, spoils?: { ray?: any, take: (p: any) => void, store?: any, who: () => any }|null, peers?: () => ReadonlyArray<{id: string, feet: number[]}>,
 *   crowdMax?: () => number, acct?: () => (string|null), onFell?: (g: number, s: string, f: any) => void,
 *   claims?: { account: { claim: (r: string, character: string, name?: string|null) => Promise<any>, me: () => any }, nowS?: () => (number|null), store?: any, character: () => (string|null), name?: () => (string|null) }|null,
 *   spent?: (g: number, s: string, f: number) => boolean }} d
 */
export function mountRegionBosses(d) {
  const say = d.say ?? (() => {}), mid = d.mid ?? (() => {});
  const acct = d.acct ?? (() => d.online?.name ?? null);
  const clock = createRbClock();
  /** @type {any} */
  let claims = null;
  const link = createRbLink({
    now: d.now, say: mid, onFell: d.onFell ?? (() => {}),
    onReceipt: (r) => { const ch = d.claims?.character?.(); if (claims && ch) claims.add(r, ch, d.claims?.name?.() ?? null, d.level()); },
    onEv: () => {},
  });
  const ring = createRbRing({ renderer: d.renderer, collider: d.collider, pixelTranslation: d.pixelTranslation, heightAt: d.heightAt });
  const telegraph = createRbTelegraph({ gl: d.renderer?.gl ?? null });
  const blows = createRbBlows({ player: d.player, strike: d.strike, save: d.save, motor: d.motor ?? null, say, me: acct });
  /** @type {any} */
  let host = null;
  const bodies = createRbBodies({ foes: d.foes, send: (w) => !!host?.send(w), level: d.level });
  const spoils = d.spoils ? createSpoilsPool({
    ray: d.spoils.ray ?? (() => null), now: d.now, take: d.spoils.take, say: mid, store: d.spoils.store ?? null, who: d.spoils.who, keys: RB_SPOILS_KEYS, recordsMax: RB_SPOILS_RECORDS_MAX,
    onSpent: (day) => { const k = rbSpentOf(day); return k ? !!d.spent?.(k.g, k.s, k.f) : true; },
  }) : null;
  host = createRbHost({
    now: d.now, link, online: { ready: () => !!d.online?.rbOk, send: (w, cell) => !!d.online?.sendRboss?.(w, cell), acct },
    offline: d.offline, scene: { playerPixel: d.playerPixel, feet: d.feet, level: d.level, peers: d.peers ?? (() => []) },
    ring, bodies, blows, telegraph, heightAt: d.heightAt, say, mid, spoils, readReceipt: readRbReceipt, crowdMax: d.crowdMax,
  });
  /** A receipt outside the ring (the gate's AUDIT WB A2 law): the same spoils straight into the pack, once, when the
   *  service's answer names the draws - and never while the ring's floor still has them to throw. */
  const grantOutside = (entry, data) => {
    const c = readRbReceipt(entry?.r), draws = readSpoilsDraws(data);
    if (!c || !spoils) return false;
    const day = rbSpoilsDay(c.g, c.s, c.k), row = rbRosterOf(c.g)?.[c.s] ?? null;
    if (draws) spoils.hearDraws(day, c.a ?? acct() ?? '', draws);
    const s = link.state();
    if (s.g === c.g && s.s === c.s && s.fell && s.fell.at === c.k && host.near()) return host.throwSpoils(host.near(), s, ring.origin() ?? [0, 0, 0]);
    const lv = spoilsLevel(d.level(), c.l), earned = c.x === 'stood' ? 'stood' : 'dealt';
    return spoils.grant({ day, seed: c.c >>> 0, level: lv, acct: c.a ?? acct() ?? '', roll: (dr = null) => rbSpoilsList(c.c >>> 0, lv, row?.tier ?? 'T1', earned, dr, row?.level ?? null) });
  };
  if (d.claims) claims = createRbClaims({ claim: d.claims.account.claim, me: d.claims.account.me, nowS: d.claims.nowS, store: d.claims.store ?? null, say, onSpoils: grantOutside });
  if (d.online) d.online.onRboss = (w) => { if (w?.k === 'ev' || w?.k === 'evs') clock.hear(w); link.word(w); };
  let barUp = false;
  return {
    host, link, clock, claims, ring, bodies, blows, telegraph, spoils,
    /** The street's frame: the fight and its bar (hidden with the HUD); off the street the bar put away; the claims owed. */
    frame(street = true) {
      let fight = false;
      try { fight = street && host.frame(); } catch (e) { console.warn('[rboss] frame', e?.message ?? e); }
      if (!street && host.near()) host.leave();
      const bar = fight ? host.bar() : null;
      if (bar || barUp) { drawGateBossBar(bar, { hidden: !!d.hudHidden?.() }); barUp = !!bar; }
      try { spoils?.frame?.(); } catch (e) { console.warn('[rboss] spoils', e?.message ?? e); }
      try { claims?.tick?.(); } catch (e) { console.warn('[rboss] claims', e?.message ?? e); }
      return fight;
    },
    draw: (r) => host.draw(r),
    drawPass: (proj, view, eye, seconds, fog) => host.drawPass(proj, view, eye, seconds, fog),
    mapMarks: () => host.mapMarks(),
    regionLine: (g) => host.regionLine(g),
    /** The Timers window's source for a region (systems/eventTimers.js `rboss`): B2's clock, the hub's records. */
    timers: (g) => clock.region(g),
    banner: () => host.banner(),
    cellOf: rbRoomOf,
    bar: () => rbBarModel(link.state(), d.now()),
    leave() { host.leave(); if (barUp) { drawGateBossBar(null); barUp = false; } },
  };
}
