// @ts-check
// BUNDLE-B2-2 (design bundle spec 03 sections 3, 4, 10.1, 10.2; owner Q2/Q10): THE RITUAL LEDGERS - B (banked),
// F[patron] (favour), the S inputs (A containment, D anchor damage), W[side] (war contribution) and the quota Q, each
// written by its one mutation source and never conflated; and MINTING from an eligible death - the tier by the
// server's accomplishment snapshot (Champion > Rich > Honored > Common; a carrier of RICH_CARRIER_UNITS is Rich by
// definition, server-internal: nobody is shown what another carries), the repeat-pair book in a rolling window
// (100/40/10/0 with the 0.10 contested floor), Thin Blood for an outnumbered victim, largest-remainder allocation
// over capped weights, one mint key consumed once. Pure over the books it is handed.
import { tune } from './bundleTunables.js';
import { splitBudget } from './deathEvents.js';
import { mayMint, stability, stabilityTier } from './campaign.js';

export const TIERS = Object.freeze(['thin', 'common', 'honored', 'rich', 'champion']);
/** @param {string} tier */
export function tierUnits(tier) {
  switch (tier) {
    case 'thin': return tune('contests.bundle.tithe.TIER_THIN');
    case 'common': return tune('contests.bundle.tithe.TIER_COMMON');
    case 'honored': return tune('contests.bundle.tithe.TIER_HONORED');
    case 'rich': return tune('contests.bundle.tithe.TIER_RICH');
    case 'champion': return tune('contests.bundle.tithe.TIER_CHAMPION');
    default: throw new Error(`tier ${tier}`);
  }
}
/** The repeat factor of the n-th eligible defeat of the same pair (0-based) in the window. @param {number} index */
export function repeatFactor(index) {
  return tune(index <= 0 ? 'contests.bundle.tithe.REPEAT_1' : index === 1 ? 'contests.bundle.tithe.REPEAT_2' : index === 2 ? 'contests.bundle.tithe.REPEAT_3' : 'contests.bundle.tithe.REPEAT_4');
}
/** The contested floor stands only inside an objective volume and never above the preceding step. */
export function repeatWithFloor(index, inObjective) {
  const f = repeatFactor(index);
  if (!inObjective || index <= 0) return f;
  return Math.max(f, Math.min(tune('contests.bundle.tithe.CONTESTED_FLOOR'), repeatFactor(index - 1)));
}

/**
 * The victim's tier from the server's snapshot (4, 10.1, 10.2): outnumbered = Thin whatever else; else Champion >
 * Rich (verified high value, or a carrier of RICH_CARRIER_UNITS unbanked) > Honored (at an objective) > Common.
 * @param {{ carried?: number, objective?: boolean, highValue?: boolean, champion?: boolean, outnumbered?: boolean }} v
 */
export function tierOf({ carried = 0, objective = false, highValue = false, champion = false, outnumbered = false }) {
  if (outnumbered) return 'thin';
  if (champion) return 'champion';
  if (highValue || carried >= tune('contests.bundle.tithe.RICH_CARRIER_UNITS')) return 'rich';
  return objective ? 'honored' : 'common';
}

// ── the repeat-pair book (4): ordered contributor/victim, a rolling window, one row per eligible death ──
/** @typedef {{ rows: Map<string, number[]>, seen: Set<number> }} RepeatBook */
/** @returns {RepeatBook} */
export const newRepeatBook = () => ({ rows: new Map(), seen: new Set() });
const pairKey = (contributor, victim) => `${contributor}|${victim}`;
/** How many eligible defeats of this pair the window already holds - the index the next one mints at. */
export function repeatIndex(book, contributor, victim, nowMs) {
  const w = tune('contests.bundle.tithe.REPEAT_WINDOW_H') * 3_600_000;
  return (book.rows.get(pairKey(contributor, victim)) ?? []).filter((t) => nowMs - t < w).length;
}
/** An eligible encounter logged once per death (a Thin Blood death too - 10.2 keeps the pair state moving). */
export function logEncounter(book, contributor, victim, deathId, nowMs) {
  if (book.seen.has(deathId)) return false;
  book.seen.add(deathId);
  const k = pairKey(contributor, victim);
  book.rows.set(k, [...(book.rows.get(k) ?? []), nowMs]);
  return true;
}

/**
 * ELIGIBILITY (4): only a DeathResolved in Bloodletting, of an enrolled opposing side, not consensual, not criminal,
 * not protected, not the same account, not an NPC - anything else mints Thin Blood.
 * @param {{ phase: string, opposingSide?: boolean, consensual?: boolean, criminal?: boolean, protected?: boolean, sameAccount?: boolean, npc?: boolean }} d
 */
export const deathEligible = (d) => mayMint(d.phase) && !!d.opposingSide && !d.consensual && !d.criminal && !d.protected && !d.sameAccount && !d.npc;

/** @typedef {{ mints: Map<string, number> }} MintBook */
/** @returns {MintBook} */
export const newMintBook = () => ({ mints: new Map() });
export const mintKey = (campaignId, deathId, account) => `${campaignId}:${deathId}:${account}`;

/**
 * MINT (4): the tier's budget over the contributors' capped weights by largest remainder (an account's characters
 * aggregated by the caller), then each recipient's repeat factor with the floor; discarded units are not
 * reallocated; a redelivered key answers what it minted the first time; zero contribution mints nothing.
 * @param {MintBook} book @param {{ campaignId: string, deathId: number, tier: string, inObjective?: boolean, contributors: readonly { account: string, weight: number, repeatIndex: number }[] }} m
 * @returns {{ units: number[], total: number, redelivered: boolean }}
 */
export function mintFromDeath(book, { campaignId, deathId, tier, inObjective = false, contributors }) {
  const keys = contributors.map((c) => mintKey(campaignId, deathId, c.account));
  if (keys.length && keys.every((k) => book.mints.has(k))) {
    const units = keys.map((k) => /** @type {number} */ (book.mints.get(k)));
    return { units, total: units.reduce((s, u) => s + u, 0), redelivered: true };
  }
  const base = splitBudget(tierUnits(tier), contributors.map((c) => Math.max(0, c.weight)));
  const units = base.map((b, i) => Math.floor(b * repeatWithFloor(contributors[i].repeatIndex, inObjective)));
  keys.forEach((k, i) => { if (!book.mints.has(k)) book.mints.set(k, units[i]); });
  return { units, total: units.reduce((s, u) => s + u, 0), redelivered: false };
}

// ── the ledgers (3) ──
/** @typedef {{ B: number, F: Record<string, number>, A: number, D: number, W: Record<string, number>, Q: number|null, entries: Set<string> }} RitualLedgers */
/** @param {readonly string[]} patrons @param {readonly string[]} sides @returns {RitualLedgers} */
export const newRitualLedgers = (patrons, sides) => ({ B: 0, F: Object.fromEntries(patrons.map((p) => [p, 0])), A: 0, D: 0, W: Object.fromEntries(sides.map((s) => [s, 0])), Q: null, entries: new Set() });
/** Q locked once at Omen's end; never adjusted mid-event. */
export function lockQuota(l, q) {
  if (l.Q != null || !(q > 0)) return false;
  l.Q = Math.floor(q);
  return true;
}
/** A ledger entry is unique by (source id, ledger, beneficiary) (8). */
const once = (l, source, ledger, who) => { const k = `${source}|${ledger}|${who}`; if (l.entries.has(k)) return false; l.entries.add(k); return true; };
/** BANK: a unique deposit increments B by the units and credits favour to the depositor's patron, units x 1 (6); nothing else. */
export function bank(l, { depositId, units, patron }) {
  if (!(units > 0) || !Number.isSafeInteger(units) || !once(l, depositId, 'B', '*')) return false;
  l.B += units;
  if (patron && patron in l.F) l.F[patron] += units;
  return true;
}
/** Favour from a verified patron act (6): action points, once per source event - never two patrons from one (6). */
export function creditFavour(l, { sourceEventId, patron, points }) {
  if (!(points > 0) || !(patron in l.F) || !once(l, sourceEventId, 'F', '*')) return false;
  l.F[patron] += Math.floor(points);
  return true;
}
/** Containment credit A: verified ward work, once per source; never Blood-Tithe (3). */
export function creditContainment(l, { sourceEventId, units }) {
  if (!(units > 0) || !once(l, sourceEventId, 'A', '*')) return false;
  l.A += Math.floor(units);
  return true;
}
/** Validated anchor damage D, once per source. */
export function recordDamage(l, { sourceEventId, units }) {
  if (!(units > 0) || !once(l, sourceEventId, 'D', '*')) return false;
  l.D += Math.floor(units);
  return true;
}
/** War contribution W[side], once per source. */
export function creditWar(l, { sourceEventId, side, value }) {
  if (!(value > 0) || !(side in l.W) || !once(l, sourceEventId, 'W', side)) return false;
  l.W[side] += value;
  return true;
}
/** S is never written: it is read from its inputs. */
export const stabilityOf = (l) => stability(l.B, l.A, l.D);
export const stabilityTierOf = (l) => stabilityTier(stabilityOf(l), l.Q ?? 0);
/** The public aggregate (8): S tier and Q, never the raw inputs. */
export const ledgerProjection = (l) => ({ tier: stabilityTierOf(l), Q: l.Q, B: l.B });
