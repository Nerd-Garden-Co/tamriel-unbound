// @ts-check
// BUNDLE-B2-5 (design bundle spec 03 section 6, 10.3; 01 section 4; owner Q8 2026-11-29: Dagon's calamity IS the
// DAGON-Q questline behind the breach hold, never a sealed door of its own; REQ-LORE-01: every row carries a lore
// label): THE PATRONS - four objective sets of verified acts with weights 5-30, a fixed published budget per
// objective, a cap per player, a cooldown per operation, no credit for a friendly loop, one patron per source event;
// THE WARDKEEPERS - containment, research and NPC defence paid in stability and war contribution, never Blood-Tithe;
// Hircine's lure - a consumed lure buys a DELAYED approximate circle, never a live position; THE OUTCOME - favour =
// banked x 1 + action points, a minimum participation, ties shared, a military winner never overriding failed
// containment; THE CALAMITIES - five bounded profiles with their relief, the highest recorded disturbance picks one
// (stable tie-break, the Sundering as the fallback), the Tear's effects falling to the Sundering's while the breach
// holds (the line waits at the Sealing). Pure over the books it is handed.
import { tune } from './bundleTunables.js';
import { stabilityTier } from './campaign.js';

/** The four claimants, then the neutral track (01 section 4); lore labels per REQ-LORE-01 (canon / inference / original). */
export const PATRONS = Object.freeze(['boethiah', 'dagon', 'malacath', 'hircine']);
export const WARDKEEPERS = 'wardkeepers';
/** @type {Readonly<Record<string, Readonly<{ cult: string, loreLabel: string, favour: string, calamity: string, acts: Readonly<Record<string, number>> }>>>} */
export const PATRON_ROWS = Object.freeze({
  boethiah: Object.freeze({ cult: 'Ash-Hand Covenant', loreLabel: 'inference', favour: 'ascendancy', calamity: 'knives', acts: Object.freeze({ commander_defeat: 30, intel_delivery: 15, sabotage: 20 }) }),
  dagon: Object.freeze({ cult: 'Scions of the Razor', loreLabel: 'inference', favour: 'age_of_embers', calamity: 'tear', acts: Object.freeze({ breach: 30, siege_engine_destroyed: 20, contested_capture: 25 }) }),
  malacath: Object.freeze({ cult: 'Iron-Sworn', loreLabel: 'inference', favour: 'oath_fulfilled', calamity: 'oathbreaker', acts: Object.freeze({ escort_success: 15, oath_completion: 20, rescue: 20, defense: 15, retaliation: 10 }) }),
  hircine: Object.freeze({ cult: 'Hounds of the Wild', loreLabel: 'inference', favour: 'huntsmans_favour', calamity: 'feral_moon', acts: Object.freeze({ quarry_defeat: 25, escape: 15, tracking: 10 }) }),
  wardkeepers: Object.freeze({ cult: 'Wardkeepers of the Liminal Seal', loreLabel: 'original', favour: 'liminal_restoration', calamity: 'sundering', acts: Object.freeze({ ward_restoration: 20, research: 10, npc_defense: 15 }) }),
});
/** Every row's weights sit in the published 5-30 band. */
export const actWeightsInBand = () => Object.values(PATRON_ROWS).every((r) => Object.values(r.acts).every((w) => w >= tune('contests.bundle.patron.ACT_MIN') && w <= tune('contests.bundle.patron.ACT_MAX')));

/** @typedef {{ seen: Set<string>, credit: Map<string, number>, objective: Map<string, number>, lastOp: Map<string, number> }} PatronBook */
/** @returns {PatronBook} */
export const newPatronBook = () => ({ seen: new Set(), credit: new Map(), objective: new Map(), lastOp: new Map() });

/**
 * CREDIT a verified act (6): the patron's own act kinds only; once per source event across every patron; a Dagon
 * loop on a friendly asset or a Boethiah act off an eligible war asset is nothing; one operation per cooldown; the
 * player's cap per objective per campaign and the objective's fixed budget both hold. Answers the points.
 * @param {PatronBook} book
 * @param {{ sourceEventId: string, patron: string, act: string, account: string, campaignId: string, objectiveId: string, nowMs: number, friendlyAsset?: boolean, eligibleAsset?: boolean, opId?: string|null }} e
 */
export function creditAct(book, { sourceEventId, patron, act, account, campaignId, objectiveId, nowMs, friendlyAsset = false, eligibleAsset = true, opId = null }) {
  const row = PATRON_ROWS[patron];
  if (!row || !(act in row.acts) || !sourceEventId || book.seen.has(sourceEventId)) return 0;
  if (friendlyAsset || !eligibleAsset) return 0;
  if (opId) {
    const k = `${campaignId}|${account}|${opId}`;
    const last = book.lastOp.get(k);
    if (last != null && nowMs - last < tune('contests.bundle.patron.OBJECTIVE_COOLDOWN_MIN') * 60_000) return 0;
    book.lastOp.set(k, nowMs);
  }
  book.seen.add(sourceEventId);
  const pk = `${campaignId}|${objectiveId}|${account}`;
  const ok = `${campaignId}|${objectiveId}`;
  const room = Math.min(tune('contests.bundle.patron.MAX_CREDIT') - (book.credit.get(pk) ?? 0), tune('contests.bundle.patron.OBJECTIVE_BUDGET') - (book.objective.get(ok) ?? 0));
  const pts = Math.max(0, Math.min(row.acts[act], room));
  if (pts <= 0) return 0;
  book.credit.set(pk, (book.credit.get(pk) ?? 0) + pts);
  book.objective.set(ok, (book.objective.get(ok) ?? 0) + pts);
  return pts;
}
/** The Wardkeeper track pays containment (A) and war contribution, never tithe: what an act is worth as A. */
export const wardkeeperContainment = (act) => (act in PATRON_ROWS.wardkeepers.acts ? PATRON_ROWS.wardkeepers.acts[act] : 0);

/** A Malacath oath is an objective only with a beneficiary, a deadline and a measurable success; its failure is a breach only when deliberate. */
export const oathValid = (o) => !!o && typeof o.beneficiary === 'string' && !!o.beneficiary && Number.isFinite(o.deadlineMs) && typeof o.success === 'string' && !!o.success;
export const oathBreach = (o, { met, deliberate }) => oathValid(o) && !met && !!deliberate;

/** HIRCINE'S LURE (6): a consumed crafted lure buys a circle of LURE_R_M round where the quarry stood LURE_DELAY_S ago - never a live position, never through walls. */
export function lureCircle({ consumed, quarryOptIn, quarryAtThen, nowMs, consumedAt }) {
  if (!consumed || !quarryOptIn || !quarryAtThen) return null;
  if (nowMs - consumedAt < tune('contests.bundle.patron.LURE_DELAY_S') * 1000) return { ready: false, at: consumedAt + tune('contests.bundle.patron.LURE_DELAY_S') * 1000 };
  return { ready: true, cx: quarryAtThen[0], cz: quarryAtThen[1], r: tune('contests.bundle.patron.LURE_R_M'), live: false };
}

/** FAVOUR (6): banked units x 1 + validated action points. */
export const favourOf = (bankedUnits, actionPoints) => Math.max(0, Math.floor(bankedUnits)) + Math.max(0, Math.floor(actionPoints));

/**
 * THE OUTCOME (6): per patron the favour and the validated participants; below the minimum participation a patron is
 * not eligible; the highest favour wins, ties shared; no eligible side - no winner; the S tier stands apart and a
 * military winner never overrides failed containment; the calamity from the recorded disturbances.
 * @param {{ favour: Record<string, number>, participants: Record<string, number>, s: number, q: number, disturbance: Record<string, number>, configHash: string }} o
 */
export function outcome({ favour, participants, s, q, disturbance, configHash }) {
  const min = tune('contests.bundle.patron.MIN_PARTICIPATION');
  const eligible = PATRONS.filter((p) => (participants[p] ?? 0) >= min && (favour[p] ?? 0) > 0);
  const best = eligible.reduce((m, p) => Math.max(m, favour[p]), 0);
  const winners = eligible.filter((p) => favour[p] === best);
  const tier = stabilityTier(s, q);
  const contained = tier === 'sealed';
  return { winners, shared: winners.length > 1, tier, contained, calamity: contained ? null : selectCalamity(disturbance), configHash };
}

// ── the calamities (01 section 4; 03 section 6) ──
/** Five bounded profiles: finite severity, local, a visible restoration; the Tear rides the DAGON-Q line (Q8). */
export const CALAMITIES = Object.freeze({
  knives: Object.freeze({ patron: 'boethiah', name: 'Night of Knives', effects: Object.freeze({ ambushRoads: true, priceShock: 0.1, guardsHalved: true }), relief: Object.freeze(['escort', 'watch']) }),
  tear: Object.freeze({ patron: 'dagon', name: 'Oblivion Tear', questline: 'oblivionTear', needs: Object.freeze(['breach']), fallback: 'sundering', effects: Object.freeze({ lesserDaedra: true, structureDamage: 0.2 }), relief: Object.freeze(['rebuild', 'medic']) }),
  oathbreaker: Object.freeze({ patron: 'malacath', name: 'Curse of the Oathbreaker', effects: Object.freeze({ contractsVoid: true, upkeepUp: 0.15 }), relief: Object.freeze(['oath', 'rebuild']) }),
  feral_moon: Object.freeze({ patron: 'hircine', name: 'Feral Moon', effects: Object.freeze({ beastsRoam: true, roadsUnsafe: true }), relief: Object.freeze(['cull', 'escort']) }),
  sundering: Object.freeze({ patron: null, name: 'Sundering', effects: Object.freeze({ wardsDim: true, fog: true }), relief: Object.freeze(['ward', 'rebuild']) }),
});
/** The highest recorded local disturbance, ties to the first name in order; nothing recorded -> the neutral Sundering. @param {Record<string, number>} disturbance */
export function selectCalamity(disturbance) {
  const names = Object.keys(CALAMITIES).filter((n) => n !== 'sundering').sort();
  let best = null;
  for (const n of names) { const v = disturbance[n] ?? 0; if (v > 0 && (best == null || v > disturbance[best])) best = n; }
  return best ?? 'sundering';
}
/** The aftermath's hours: within [AFTERMATH_MIN_H, AFTERMATH_MAX_H], scaled by the S shortfall (a worse failure lasts longer). */
export function calamityHours(s, q) {
  const lo = tune('contests.bundle.campaign.AFTERMATH_MIN_H');
  const hi = tune('contests.bundle.campaign.AFTERMATH_MAX_H');
  const r = q > 0 ? Math.min(1, Math.max(0, s / q)) : 0;
  return lo + (hi - lo) * (1 - r);
}
/**
 * IN FORCE (Q8): the Tear's effects stand only while its questline's need holds - with the breach held the line
 * waits at the Sealing and the region gets the Sundering's bounded effects under the Tear's name.
 * @param {string} name @param {{ breachHeld: boolean }} o
 */
export function calamityInForce(name, { breachHeld }) {
  const c = CALAMITIES[name];
  if (!c) return null;
  if (c.needs && breachHeld) return { name, effects: CALAMITIES[c.fallback].effects, relief: CALAMITIES[c.fallback].relief, questline: c.questline, waiting: true };
  return { name, effects: c.effects, relief: c.relief, questline: c.questline ?? null, waiting: false };
}
/** RELIEF (6): the profile's jobs as contract rows kind `relief`, funded by RELIEF_SHARE of the regional faucet, split evenly, the remainder to the first. */
export function reliefContracts(name, regionFaucet, expiresAt) {
  const c = CALAMITIES[name];
  if (!c || !(regionFaucet > 0)) return [];
  const pot = Math.floor(regionFaucet * tune('contests.bundle.patron.RELIEF_SHARE'));
  const each = Math.floor(pot / c.relief.length);
  return c.relief.map((job, i) => ({ kind: 'relief', job, calamity: name, reward: each + (i === 0 ? pot - each * c.relief.length : 0), expiresAt }));
}
