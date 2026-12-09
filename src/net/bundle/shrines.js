// @ts-check
// BUNDLE-B2-4 (design bundle spec 03 sections 3, 5, 6; owner Q9: Redwater March Bay-side, the Scar Undercroft over
// arena/undercroft): THE DEPOSIT SITES - three shrines with alternative routes, a deposit channel the server rechecks
// on completion (site, phase, units, the carrier still there), the Liminal Relic Crates of Bloodletting on a 15 s
// uninterrupted channel; THE ANCHORS - damage D and repair A as unique structure transitions (a repair never exceeds
// the damage standing, consumes resources, is capped: no damage/repair farming); THE SCAR - the March's pack row over
// B1's slot with its sites laid in it, the Undercroft's door (sealed: the winners' Aftermath delve, rivals inside
// stay; failed: the rescue delve suspends the frontier's services). Pure over the records it is handed.
import { tune } from './bundleTunables.js';
import { mayBank, mayMint } from './campaign.js';
import { REDWATER_MARCH } from './zoneTiers.js';
import { UNDERCROFT_FACTION } from '../../world/arena/arenaUndercroft.js';

/** The three sites (5: "MVP three sites with alternative routes"), original names; `access` = who may deposit there. */
export const SITES = Object.freeze([
  Object.freeze({ id: 'red_ash_altar', access: 'all', anchor: 'anchor_1', route: 'ridge' }),
  Object.freeze({ id: 'drowned_chapel', access: 'all', anchor: 'anchor_2', route: 'shore' }),
  Object.freeze({ id: 'hill_cairn', access: 'all', anchor: 'anchor_3', route: 'pass' }),
]);
export const siteOf = (id) => SITES.find((s) => s.id === id) ?? null;
/** The deposit refusals, the order the server checks them in. */
export const DEPOSIT_WHY = Object.freeze(['no_site', 'site_inactive', 'no_access', 'phase', 'nothing_carried', 'not_at_site', 'interrupted', 'early']);

/** @typedef {{ site: string, startedAt: number, s: number, interrupted: boolean, done: boolean }} Channel */
/**
 * BEGIN a deposit: the site, its activity, the carrier's access, the phase (banking stands through the Reckoning) and
 * the units are checked before the channel opens. @returns {{ ok: true, channel: Channel }|{ ok: false, why: string }}
 */
export function beginDeposit({ siteId, active = true, side = 'none', phase, units, atSite = true, nowMs }) {
  const site = siteOf(siteId);
  if (!site) return { ok: false, why: 'no_site' };
  if (!active) return { ok: false, why: 'site_inactive' };
  if (site.access !== 'all' && site.access !== side) return { ok: false, why: 'no_access' };
  if (!mayBank(phase)) return { ok: false, why: 'phase' };
  if (!(units > 0)) return { ok: false, why: 'nothing_carried' };
  if (!atSite) return { ok: false, why: 'not_at_site' };
  return { ok: true, channel: { site: siteId, startedAt: nowMs, s: tune('contests.bundle.tithe.DEPOSIT_CHANNEL_S'), interrupted: false, done: false } };
}
/** A channel broken by a blow, a step or a disconnect. */
export function interruptChannel(ch) { if (!ch.done) ch.interrupted = true; return ch; }
/** COMMIT on completion: the server rechecks position, phase, remaining units and the channel's own clock. @returns {{ ok: true }|{ ok: false, why: string }} */
export function commitDeposit(ch, { nowMs, phase, units, atSite = true }) {
  if (ch.interrupted) return { ok: false, why: 'interrupted' };
  if (nowMs - ch.startedAt < ch.s * 1000) return { ok: false, why: 'early' };
  if (!mayBank(phase)) return { ok: false, why: 'phase' };
  if (!(units > 0)) return { ok: false, why: 'nothing_carried' };
  if (!atSite) return { ok: false, why: 'not_at_site' };
  ch.done = true;
  return { ok: true };
}

// ── the relic crates (5) ──
/** The crates due by now since Bloodletting began, one every CRATE_EVERY_MIN; none outside Bloodletting. */
export function cratesDue(bloodlettingAt, nowMs, phase) {
  if (bloodlettingAt == null || !mayMint(phase) || nowMs < bloodlettingAt) return 0;
  return Math.floor((nowMs - bloodlettingAt) / (tune('contests.bundle.tithe.CRATE_EVERY_MIN') * 60_000));
}
/** @returns {Channel} */
export const beginCrate = (crateId, nowMs) => ({ site: `crate:${crateId}`, startedAt: nowMs, s: tune('contests.bundle.tithe.CRATE_CHANNEL_S'), interrupted: false, done: false });
/** A crate opens after CRATE_CHANNEL_S uninterrupted; an interrupted channel is begun again from zero. */
export function crateOpens(ch, nowMs) {
  if (ch.interrupted || ch.done) return false;
  if (nowMs - ch.startedAt < ch.s * 1000) return false;
  ch.done = true;
  return true;
}

// ── the anchors (3) ──
/** @typedef {{ id: string, damage: number, repaired: number, state: string, version: number, seen: Set<string> }} Anchor */
/** @returns {Anchor[]} */
export const newAnchors = () => Array.from({ length: tune('contests.bundle.tithe.ANCHORS') }, (_, i) => ({ id: `anchor_${i + 1}`, damage: 0, repaired: 0, state: 'whole', version: 0, seen: new Set() }));
const outstanding = (a) => a.damage - a.repaired;
const restate = (a) => { a.state = outstanding(a) <= 0 ? 'whole' : outstanding(a) >= tune('contests.bundle.tithe.ANCHOR_DAMAGE_MAX') ? 'broken' : 'damaged'; a.version += 1; };
/** DAMAGE: validated, once per source, capped at ANCHOR_DAMAGE_MAX outstanding. Answers the units D grows by. */
export function damageAnchor(a, { sourceEventId, units }) {
  if (!(units > 0) || a.seen.has(sourceEventId)) return 0;
  a.seen.add(sourceEventId);
  const room = Math.max(0, tune('contests.bundle.tithe.ANCHOR_DAMAGE_MAX') - outstanding(a));
  const d = Math.min(Math.floor(units), room);
  if (d <= 0) return 0;
  a.damage += d;
  restate(a);
  return d;
}
/** REPAIR: once per source, never past the damage standing, only with resources consumed (no farming). Answers the units A grows by. */
export function repairAnchor(a, { sourceEventId, units, resourcesConsumed }) {
  if (!(units > 0) || !resourcesConsumed || a.seen.has(sourceEventId)) return 0;
  a.seen.add(sourceEventId);
  const r = Math.min(Math.floor(units), outstanding(a));
  if (r <= 0) return 0;
  a.repaired += r;
  restate(a);
  return r;
}
export const anchorState = (a) => ({ id: a.id, state: a.state, outstanding: outstanding(a), version: a.version });

// ── the Scar: Redwater March's pack row (Q9) ──
/**
 * The March laid down over B1's slot: the pack the worlddata door serves (format dfe-worlddata-pack/1), its sites
 * and anchors as local offsets (metres from the pack's origin), the Undercroft over the arena's own faction; the
 * map pixels are content the owner places (no art is made - ASSET RULE), so the row stays `placeholder` until then.
 */
export const REDWATER_MARCH_PACK_ROW = Object.freeze({
  ...REDWATER_MARCH,
  format: 'dfe-worlddata-pack/1',
  sites: Object.freeze(SITES.map((s, i) => Object.freeze({ ...s, local: Object.freeze([[-420, 0, 260], [380, 0, -300], [60, 0, 520]][i]) }))),
  anchors: Object.freeze(['anchor_1', 'anchor_2', 'anchor_3']),
  undercroft: Object.freeze({ over: 'arena/undercroft', faction: UNDERCROFT_FACTION, local: Object.freeze([0, -51.2, 0]) }),
  pixelBox: null,
});

/**
 * THE UNDERCROFT DOOR (6): containment sealed -> the winning faction (or the Wardkeeper coalition) alone enters in
 * the Aftermath while rivals already inside stay until defeated or extracted; failed (<0.40) -> the rescue delve
 * opens for everyone and the frontier's services stand suspended until it is done.
 * @param {{ tier: string, phase: string, winners: readonly string[], side: string|null, insideBefore?: boolean, rescueDone?: boolean }} o
 */
export function undercroftAccess({ tier, phase, winners, side, insideBefore = false, rescueDone = false }) {
  if (phase !== 'aftermath') return { enter: false, why: 'phase', services: true, rescue: false };
  if (tier === 'sealed') {
    const enter = insideBefore || (side != null && winners.includes(side));
    return { enter, why: enter ? null : 'not_a_winner', services: true, rescue: false };
  }
  if (tier === 'major') return { enter: true, why: null, services: rescueDone, rescue: !rescueDone };
  return { enter: false, why: 'closed', services: true, rescue: false };
}
