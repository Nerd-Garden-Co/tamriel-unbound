// @ts-check
// One hostility resolver every referee calls, so the Wild, duels and sieges share the deny precedence and its reason codes.
// Every ALLOW against a player is gated by the PvP hold, so prod and qa only ever permit PvE.
import { pvpOpen } from '../pvpHold.js';
import { PVP_HELD_WORD } from '../pvpHold.js';
import { tune } from './bundleTunables.js';
import { zonePolicyOf, ZONE_POLICY_VERSION } from './zoneTiers.js';

export const VERDICT = Object.freeze({ DENY: 'DENY', ALLOW_LAWFUL: 'ALLOW_LAWFUL', ALLOW_CRIMINAL: 'ALLOW_CRIMINAL' });
/** The reasons, the spec's deny order first (2.2): a dead session, a protected target, a match's restriction, one's own
 *  side, the zone; then the two allows and the hold's word. */
export const REASONS = Object.freeze(['invalid_session', 'protected', 'match_restriction', 'same_side', 'zone', 'lawful', 'criminal', PVP_HELD_WORD]);
export const DENY_ORDER = Object.freeze(REASONS.slice(0, 5));
export const HOSTILITY_POLICY_VERSION = ZONE_POLICY_VERSION;

/**
 * @typedef {{
 *   tier: string, targetKind?: 'player'|'foe', sessionOk?: boolean, protected?: boolean, settled?: boolean,
 *   inDuelRingAsThird?: boolean, sameSide?: boolean, assist?: boolean, targetEngagedAgainstActorSide?: boolean,
 *   war?: boolean, warrant?: boolean, duel?: boolean, optin?: boolean, enrolledActor?: boolean, enrolledTarget?: boolean,
 *   opposingSide?: boolean, objective?: boolean, retaliationLeftS?: number, warId?: string|null, campaignId?: string|null,
 * }} HostileAct
 * @typedef {{ verdict: string, reason: string, reward: boolean, policyVersion: number, warId: string|null, campaignId: string|null }} Resolved
 */

const deny = (reason) => ({ verdict: VERDICT.DENY, reason, reward: false, policyVersion: HOSTILITY_POLICY_VERSION, warId: null, campaignId: null });

/**
 * THE RESOLVER (2.2): invalid session -> protection -> match restriction -> same side -> zone / war / warrant -> lawful
 * or criminal. A foe (PvE) is never a protected target and never a crime: ALLOW_LAWFUL whatever the tier. A player
 * target's ALLOW arms stand only while PvP is open on this realm (`open`); held, the answer is DENY with the one word.
 * @param {HostileAct} a @param {{ open?: boolean }} [o] @returns {Resolved}
 */
export function resolveHostility(a, { open = pvpOpen() } = {}) {
  if (!(a.sessionOk ?? true)) return deny('invalid_session');
  if ((a.targetKind ?? 'player') === 'foe') return { ...deny('lawful'), verdict: VERDICT.ALLOW_LAWFUL };
  const policy = zonePolicyOf(a.tier);
  if (a.protected || a.settled || a.tier === 'sanctuary') return deny('protected');
  if (a.inDuelRingAsThird) return deny('match_restriction');
  if (a.sameSide || (a.assist && a.targetEngagedAgainstActorSide)) return deny('same_side');
  const r = resolveZone(a, policy);
  // THE HOLD, last: a DENY keeps its own reason; an ALLOW against a player stands only while PvP is open on this realm
  return r.verdict === VERDICT.DENY || open ? r : deny(PVP_HELD_WORD);
}

/** The zone / war / warrant arm (2.2): lawful, else the tier's word on an unprovoked blow. @param {HostileAct} a @param {import('./zoneTiers.js').ZonePolicy} policy @returns {Resolved} */
function resolveZone(a, policy) {
  const retaliation = (a.retaliationLeftS ?? 0) > 0;
  let lawful;
  switch (a.tier) {
    case 'civilized': lawful = !!a.war || !!a.warrant || !!a.duel || retaliation; break;
    case 'borderlands': lawful = !!a.war || !!a.optin || retaliation; break;
    case 'scar': lawful = !!a.enrolledActor && !!a.enrolledTarget && !!a.opposingSide; break;
    case 'lawless': case 'oblivion': lawful = true; break;
    default: lawful = false;
  }
  if (lawful) {
    return { verdict: VERDICT.ALLOW_LAWFUL, reason: 'lawful', reward: a.tier === 'scar' && !!a.objective, policyVersion: HOSTILITY_POLICY_VERSION, warId: a.warId ?? null, campaignId: a.campaignId ?? null };
  }
  if (policy.nonconsensual === 'denied') return deny('zone');
  return { verdict: VERDICT.ALLOW_CRIMINAL, reason: 'criminal', reward: false, policyVersion: HOSTILITY_POLICY_VERSION, warId: null, campaignId: null };
}

/** Whether a verdict lets the blow land. @param {Resolved} r */
export const hostileAllowed = (r) => r.verdict !== VERDICT.DENY;

// ── the combat flags (2.3, 9.5) ──
export const FLAGS = Object.freeze(['peace', 'engaged', 'recovery', 'protected']);
/** @typedef {{ flag: string, lastHostileAt: number, goneAt: number|null, carrying: boolean }} CombatFlags */

/** A body at peace. @returns {CombatFlags} */
export const newCombatFlags = () => ({ flag: 'peace', lastHostileAt: -Infinity, goneAt: null, carrying: false });
/** A hostile act (struck or striking) engages, and ends a protected respawn (9.5: "a voluntary hostile act ends protection"). */
export function flagHostile(f, now) { f.flag = 'engaged'; f.lastHostileAt = now; return f; }
/** The clock alone moves engaged to recovery, COMBAT_PERSIST_S after the last hostile act. */
export function flagTick(f, now) {
  if (f.flag === 'engaged' && now - f.lastHostileAt >= tune('contests.bundle.hostility.COMBAT_PERSIST_S')) f.flag = 'recovery';
  return f;
}
/** A sanctuary's boundary never purges `engaged`: nothing happens here but the record of the crossing (2.3). */
export function flagEnterSanctuary(f) { return f; }
/** A respawn stands protected until the body acts. */
export function flagRespawn(f) { f.flag = 'protected'; f.goneAt = null; return f; }
/** A disconnect leaves a vulnerable proxy standing this long; a carrier's exposure lengthens it (9.5). */
export function flagGone(f, now) { f.goneAt = now; return f; }
export const proxyKeepS = (carrying) => tune(carrying ? 'contests.bundle.hostility.CARRIER_DISCONNECT_S' : 'contests.bundle.hostility.DISCONNECT_PROXY_S');
/** @param {CombatFlags} f @param {number} now */
export const proxyStands = (f, now) => f.goneAt == null || now - f.goneAt < proxyKeepS(f.carrying);
/** The flag word the entity carries on the wire. */
export const flagWord = (f) => f.flag;

// ── the admission caps and the outnumbered test (9.1, 9.2; D15 as tunables, Q2) ──
/** The cap every side meets: max(floor(CAP_RATIO x smallest), the floor) - the floor is CAP_FLOOR_SMALL while the smallest
 *  side is SMALL_SIDE_MAX bodies or fewer (a 4-body side meets 6, not 10) and CAP_FLOOR above
 *  it (3 defenders still cannot shrink a 30-body attack to 4). */
export function admissionCaps(sides) {
  const smallest = Math.min(...sides);
  const floor = tune(smallest <= tune('contests.bundle.hostility.SMALL_SIDE_MAX') ? 'contests.bundle.hostility.CAP_FLOOR_SMALL' : 'contests.bundle.hostility.CAP_FLOOR');
  const cap = Math.max(Math.floor(tune('contests.bundle.hostility.CAP_RATIO') * smallest), floor);
  return sides.map(() => cap);
}
/** Continuous: a side is outnumbered when the largest other side exceeds its presence by the cap ratio. */
export function outnumbered(present) {
  return present.map((p, i) => {
    const largestOther = Math.max(0, ...present.filter((_, j) => j !== i));
    return p > 0 && p * tune('contests.bundle.hostility.CAP_RATIO') < largestOther;
  });
}

/**
 * REQ-RULE-04 (BUNDLE-Q1-REPOINT.md): the custom Daggerfall builds stay in PvP - every mechanic is allowed, with a
 * per-mechanic cap on how long it holds a PLAYER (seconds; 0 = uncapped). The caps are the client's PvP table only; a
 * foe keeps DFU's own durations.
 */
export const PVP_MECHANICS = Object.freeze({
  spell_recipes: Object.freeze({ allowed: true, capS: 0 }),
  crowd_control: Object.freeze({ allowed: true, capS: 8 }),
  reflect: Object.freeze({ allowed: true, capS: 0 }),
  invisibility: Object.freeze({ allowed: true, capS: 30 }),
  levitation: Object.freeze({ allowed: true, capS: 0 }),
  paralysis: Object.freeze({ allowed: true, capS: 5 }),
});
/** The PvP cap a mechanic's duration is held to against a player; a mechanic the table does not name is uncapped. */
export function pvpSpellBudget(mechanic, durationS) {
  const row = PVP_MECHANICS[mechanic];
  if (!row) return { allowed: true, durationS };
  if (!row.allowed) return { allowed: false, durationS: 0 };
  return { allowed: true, durationS: row.capS > 0 ? Math.min(durationS, row.capS) : durationS };
}
