// @ts-check
// ER-3 (design "Registries"): player-founded (the Imperial Stud Book the NPC default), each with its own rules of
// entry; registration is a brand plus a paid blood test that issues the pedigree certificate; a race run under a
// registry's rules counts toward its rankings; escrow holds stud fees with a live-foal guarantee; the welfare record
// sits on the horse's public page. Founding is a guild's act; barring rival lines is limited (ENDURANCE-PLAN default 9).
// The registry's rows are the server's; this law judges what the server judges.
import { tune } from './specTunables.js';
import { declaredArchetype } from './archetypes.js';
import { profileHolds, specById } from './secretSpecs.js';

export const IMPERIAL_STUD_BOOK = 'imperial-stud-book';
export const RULE_KEYS = Object.freeze(['testedOnly', 'noHybrids', 'bornIn', 'barredLines']);

/**
 * A new registry: a guild founds it with MEMBERS_TO_FOUND members present; the rules it sets are the four the design
 * names. The Imperial Stud Book is the one registry with no founder.
 * @param {{ id: string, name: string, guild?: string|null, membersPresent?: number, rules?: { testedOnly?: boolean, noHybrids?: boolean, bornIn?: readonly string[], barredLines?: readonly string[] } }} r
 */
export function foundRegistry(r) {
  if (r.id !== IMPERIAL_STUD_BOOK) {
    if (!r.guild) return { ok: false, why: 'guild-founded', registry: null };
    if ((r.membersPresent ?? 0) < tune('endurance.registry.MEMBERS_TO_FOUND')) return { ok: false, why: 'members', registry: null };
  }
  const barred = [...new Set(r.rules?.barredLines ?? [])];
  if (barred.length > tune('endurance.registry.BAR_MAX')) return { ok: false, why: 'bar-max', registry: null };
  const registry = Object.freeze({
    id: r.id, name: r.name, guild: r.id === IMPERIAL_STUD_BOOK ? null : r.guild,
    rules: Object.freeze({ testedOnly: r.rules?.testedOnly === true, noHybrids: r.rules?.noHybrids === true, bornIn: Object.freeze([...(r.rules?.bornIn ?? [])]), barredLines: Object.freeze(barred) }),
  });
  return { ok: true, why: null, registry };
}

/**
 * Registration: the brand on, the blood test paid (a registry asking tested pedigrees only refuses an untested one),
 * no hybrid where the rules say so, born where the rules say, no barred line on either side. The fee is the
 * registration's plus the blood test's. The certificate names the archetype and, on the server's word, the spec.
 * @param {ReturnType<typeof foundRegistry>['registry']} reg
 * @param {{ id: string, name: string, branded?: boolean, bloodTested?: boolean, hybrid?: boolean, bornBiome?: string|null, lines?: { sire?: string|null, dam?: string|null },
 *   potential?: Record<string, number>, frame?: string, amble?: string, core?: string|null, spec?: string|null, F?: number }} h
 */
export function registerOk(reg, h) {
  if (!reg) return { ok: false, why: 'registry', fee: 0 };
  const fee = tune('endurance.registry.REGISTRATION_GOLD') + tune('endurance.registry.BLOOD_TEST_GOLD');
  if (!h.branded) return { ok: false, why: 'brand', fee };
  if (reg.rules.testedOnly && !h.bloodTested) return { ok: false, why: 'tested-only', fee };
  if (reg.rules.noHybrids && h.hybrid) return { ok: false, why: 'no-hybrids', fee };
  if (reg.rules.bornIn.length && !reg.rules.bornIn.includes(h.bornBiome ?? '')) return { ok: false, why: 'born-in', fee };
  for (const side of ['sire', 'dam']) { const l = h.lines?.[side]; if (l && reg.rules.barredLines.includes(l)) return { ok: false, why: 'barred-line', fee }; }
  if (h.spec) { const spec = specById(h.spec); if (!spec || !profileHolds(spec, h)) return { ok: false, why: 'spec-profile', fee }; }
  return { ok: true, why: null, fee };
}

/** The pedigree certificate: the one proof a pedigree is real. Flagged when F is past the registry's line. @param {ReturnType<typeof foundRegistry>['registry']} reg @param {Parameters<typeof registerOk>[1]} h */
export function certificate(reg, h, at) {
  return Object.freeze({
    registry: reg?.id ?? null, horse: h.id, name: h.name, at,
    lines: Object.freeze({ sire: h.lines?.sire ?? null, dam: h.lines?.dam ?? null }),
    archetype: declaredArchetype(h), spec: h.spec ?? null,
    flagged: Number.isFinite(h.F) && /** @type {number} */ (h.F) > tune('endurance.registry.INBREED_FLAG'),
    forged: false,
  });
}

/** A race counts toward a registry when the organiser names that registry and the entrant stands on it. */
export const sanctioned = (race, registryId, entrantRegistries) => race.registry === registryId && (entrantRegistries ?? []).includes(registryId);

/** The escrow a covering opens: the fee held whole until the foal is registered, the live-foal guarantee on it. */
export function escrowOpen(fee) {
  const held = Math.round(fee * tune('endurance.stud.ESCROW_SHARE'));
  return Object.freeze({ fee, held, paid: fee - held, state: 'held', guarantee: tune('endurance.stud.LIVE_FOAL_REFUND') });
}
/**
 * The escrow settles when the foal is registered (the stallion's owner is paid) or dies (the guarantee's share goes
 * back to the mare's owner, the rest to the stallion's). Settled twice is settled once.
 * @param {ReturnType<typeof escrowOpen>} e @param {{ foalRegistered?: boolean, foalDied?: boolean }} o
 */
export function escrowSettle(e, o) {
  if (e.state !== 'held') return e;
  if (o.foalRegistered) return Object.freeze({ ...e, state: 'paid', toStallion: e.held, toMare: 0 });
  if (o.foalDied) { const back = Math.round(e.held * e.guarantee); return Object.freeze({ ...e, state: 'refunded', toStallion: e.held - back, toMare: back }); }
  return e;
}

/** @typedef {{ kind: 'collapse'|'pull'|'penalty', season: number }} WelfareEvent */
/** The welfare record on the public page: the events, their points less the decay per season since each, the flag. @param {readonly WelfareEvent[]} events */
export function welfareRecord(events, nowSeason) {
  let points = 0;
  const counts = { collapse: 0, pull: 0, penalty: 0 };
  for (const e of events) {
    if (!(e.kind in counts)) continue;
    counts[e.kind]++;
    const age = Math.max(0, (nowSeason ?? 0) - e.season);
    points += Math.max(0, tune(`endurance.registry.WELFARE_POINTS.${e.kind}`) - age * tune('endurance.registry.WELFARE_DECAY_PER_SEASON'));
  }
  return Object.freeze({ ...counts, points, flagged: points >= tune('endurance.registry.WELFARE_FLAG') });
}
