// @ts-check
// BUNDLE-B3-7 (design bundle World Boss System: encounter mechanics, contribution and rewards, memory;
// REGION-BOSSES-DESIGN.md section 15 rows 3-8, 13, 14; owner Q11: existing art, layer): WORLD BOSS v2 PART 2 over
// bossPressure.js - 2-5 breakable PARTS as sprite STATES on the built billboard (a part broken by focused damage of
// its type changes the fight and drops a named material), the seven PROFESSION MECHANICS each worth the damage it
// enabled, sub-linear health and +1 mechanic per ten, FLIGHT at the threshold along a lair route (max two, the third
// to the death; scars, a new name), the HARVEST window (a bounded container by tool and profession, ONE carried
// trophy under the custody law, the beacon only in a PvP-eligible tier while pvp is open), ONE budget per boss split
// by the contribution engine, repeat decay 100/60/30/10 in a rolling window (parts excepted), the 8%-legendary off
// under v2, MEMORY (parts lost, the top hunter, who read it, the ambush) with a private grudge and a delayed
// chronicle line. Every switch rests at 0 so B0-B4 keep their byte. Pure; the hosts are CONTESTS-2's.
import { tune } from './bundleTunables.js';
import { seededStream } from './gauntlet.js';
import { splitBudget } from './deathEvents.js';
import { CARGO_HELD_WORD, TRAVEL_DOORS } from './tribute.js';
import { zonePolicyOf } from './zoneTiers.js';
import { pvpOpen } from '../pvpHold.js';

const on = (k) => tune(`contests.rboss.${k}`) > 0;
const fnv = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h; };
const pick = (u, n) => Math.min(n - 1, Math.floor(u * n));
const H_MS = 3_600_000;

/** The six part kinds: the damage type that breaks each, what breaking it does to the fight, the material it drops (a craft material key), the name a scarred boss carries. */
export const PART_KINDS = Object.freeze({
  horn: Object.freeze({ damageType: 'blunt', broken: 'charge_lost', material: 'boss_horn', scar: 'the Hornless' }),
  plate: Object.freeze({ damageType: 'piercing', broken: 'shield_lost', material: 'boss_plate', scar: 'the Unplated' }),
  sigil: Object.freeze({ damageType: 'magic', broken: 'ward_lost', material: 'sigil_fragment', scar: 'the Unwarded' }),
  wing: Object.freeze({ damageType: 'slashing', broken: 'flight_slowed', material: 'wing_membrane', scar: 'the Lame-Winged' }),
  tail: Object.freeze({ damageType: 'slashing', broken: 'sweep_lost', material: 'tail_hide', scar: 'the Stub-Tailed' }),
  maw: Object.freeze({ damageType: 'fire', broken: 'breath_lost', material: 'ichor', scar: 'the Scorch-Mouthed' }),
});
/** The parts an archetype may carry. */
export const ARCHETYPE_PARTS = Object.freeze({
  apex: Object.freeze(['horn', 'plate', 'maw', 'tail']), lair_tyrant: Object.freeze(['sigil', 'plate', 'maw']), incursion_lord: Object.freeze(['sigil', 'wing', 'plate', 'maw']),
  warband_chief: Object.freeze(['plate', 'horn']), calendar_beast: Object.freeze(['sigil', 'tail', 'wing']), environmental_titan: Object.freeze(['plate', 'tail', 'maw', 'horn']),
  nemesis: Object.freeze(['horn', 'plate', 'sigil', 'wing', 'tail', 'maw']), siege_horror: Object.freeze(['plate', 'horn', 'maw', 'sigil']),
});
/** The seven profession mechanics (Encounter mechanics). */
export const MECHANICS = Object.freeze({ hunter: 'lure_track', scholar: 'read', alchemist: 'antidote', mason: 'prop', priest: 'consecrate', bard: 'rally', teamster: 'haul' });
/** PARTS for a row: V2_PARTS_MIN..MAX of the archetype's kinds, seeded, hp shares seeded and summing to 1 (3 decimals, the remainder to the first). */
export function partsFor(archetype, seed) {
  const kinds = ARCHETYPE_PARTS[archetype] ?? [];
  const rng = seededStream((seed ^ fnv(`parts:${archetype}`)) >>> 0);
  const lo = tune('contests.rboss.V2_PARTS_MIN');
  const hi = Math.min(tune('contests.rboss.V2_PARTS_MAX'), kinds.length);
  const n = Math.min(kinds.length, lo + pick(rng(), Math.max(1, hi - lo + 1)));
  const order = [...kinds];
  for (let i = order.length - 1; i > 0; i--) { const j = pick(rng(), i + 1); [order[i], order[j]] = [order[j], order[i]]; }
  const chosen = order.slice(0, n);
  const w = chosen.map(() => 1 + pick(rng(), 3));
  const total = w.reduce((s, x) => s + x, 0);
  const shares = w.map((x) => Math.round((x / total) * 1000) / 1000);
  shares[0] = Math.round((shares[0] + (1 - shares.reduce((s, x) => s + x, 0))) * 1000) / 1000;
  return chosen.map((kind, i) => ({ kind, hpShare: shares[i], damageType: PART_KINDS[kind].damageType, brokenEffect: PART_KINDS[kind].broken, material: PART_KINDS[kind].material }));
}
/** HEALTH: the built seats x TTK; under V2_SCALE TTK x seats^SUBLINEAR (twenty need not bring five times four's damage). */
export const scaledHealth = (ttk, seats) => Math.round(on('V2_SCALE') ? ttk * seats ** tune('contests.rboss.V2_SUBLINEAR') : ttk * seats);
/** +1 mechanic (adds / a second part / a sweep / terrain) per V2_PER_PLAYERS participants up to the moveset's extras; 0 with the layer off. */
export const extraMechanics = (participants, extrasMax) => (on('V2_SCALE') ? Math.min(extrasMax, Math.floor(Math.max(0, participants) / tune('contests.rboss.V2_PER_PLAYERS'))) : 0);
/** "The brood has split": above V2_SPLIT_AT a second manifestation elsewhere, never an instance. */
export const broodSplit = (participants) => on('V2_SCALE') && participants > tune('contests.rboss.V2_SPLIT_AT');
/** Enrage: with V2_ENRAGE_WORLD the 10-minute timer is off and only a published world omen enrages; else the built timer. */
export const enrageCause = (omenFired) => (on('V2_ENRAGE_WORLD') ? (omenFired ? 'omen' : 'none') : 'timer');

/** @typedef {{ huntId: string, archetype: string, tier: number, maxHealth: number, parts: { kind: string, hpShare: number, hp: number, damageType: string, brokenEffect: string, material: string, broken: boolean }[], phase: number, flights: number, scars: string[], nameSuffix: string|null, dropped: string[], mechanicsSeen: Set<string>, effects: string[] }} Encounter */
/** @returns {Encounter} */
export function newEncounter({ huntId, archetype, tier, seed, ttk, seats }) {
  const maxHealth = scaledHealth(ttk, seats);
  const parts = partsFor(archetype, seed).map((p) => ({ ...p, hp: Math.round(maxHealth * p.hpShare), broken: false }));
  return { huntId, archetype, tier, maxHealth, parts, phase: 1, flights: 0, scars: [], nameSuffix: null, dropped: [], mechanicsSeen: new Set(), effects: [] };
}
/** FOCUSED DAMAGE on a part: only its damage type wears it; breaking it adds its effect to the fight (the sprite's broken state) once. Answers the damage taken by the part. */
export function damagePart(e, kind, damageType, amount) {
  const p = e.parts.find((x) => x.kind === kind);
  if (!p || p.broken || p.damageType !== damageType || !(amount > 0)) return 0;
  const d = Math.min(p.hp, Math.floor(amount));
  p.hp -= d;
  if (p.hp === 0) { p.broken = true; e.effects.push(p.brokenEffect); }
  return d;
}
export const vulnerablePart = (e) => e.parts.find((p) => !p.broken)?.kind ?? null;
/**
 * A PROFESSION MECHANIC resolved: credited once per source event as a contribution worth the damage it enabled
 * (a read reveals the vulnerable part; a consecration suppresses regeneration; a prop breaks a charge); an unknown
 * profession or a replayed event credits nothing.
 */
export function resolveMechanic(e, { sourceEventId, profession, enabledDamage }) {
  if (!(profession in MECHANICS) || e.mechanicsSeen.has(sourceEventId) || !(enabledDamage > 0)) return null;
  e.mechanicsSeen.add(sourceEventId);
  return { kind: 'labour', mechanic: MECHANICS[profession], value: Math.floor(enabledDamage), revealed: profession === 'scholar' ? vulnerablePart(e) : null };
}
/** FLIGHT (row 3): under V2_FLIGHT, at V2_FLEE_AT of max health (or the phase's time limit) while flights remain; the third engagement is to the death. */
export const shouldFlee = (e, { health, phaseTimeUp = false }) => on('V2_FLIGHT') && e.flights < tune('contests.rboss.V2_FLIGHTS_MAX') && (health <= e.maxHealth * tune('contests.rboss.V2_FLEE_AT') || phaseTimeUp);
/** FLEE along the lair route at LAIR_SPEED_X (followable, never matchable): a broken part drops where it stood, the scar and the name stay, the phase set changes; it manifests again closer to the lair. */
export function flee(e, { from, lair }) {
  if (!shouldFlee(e, { health: 0 })) return null;
  e.flights += 1;
  e.phase += 1;
  const broken = e.parts.find((p) => p.broken && !e.dropped.includes(p.kind));
  if (broken) { e.dropped.push(broken.kind); e.scars.push(broken.kind); e.nameSuffix = PART_KINDS[broken.kind].scar; }
  const mid = [Math.round((from[0] + lair[0]) / 2), Math.round((from[1] + lair[1]) / 2)];
  return { route: { from, to: lair, speedX: tune('contests.rboss.V2_LAIR_SPEED_X') }, remanifestAt: mid, dropped: broken?.material ?? null, phase: e.phase, toTheDeathNext: e.flights >= tune('contests.rboss.V2_FLIGHTS_MAX') };
}

// ── the harvest window (row 8) ──
/** The tool/profession a part needs when unbroken; a broken part lies loose. */
export const HARVEST_TOOLS = Object.freeze({ horn: 'hunt_knife', plate: 'mason', sigil: 'enchanter', wing: 'hunt_knife', tail: 'hunt_knife', maw: 'alchemist' });
/** @typedef {{ huntId: string, expiresAt: number, beaconAt: number|null, container: { kind: string, material: string, loose: boolean, needs: string|null, taken: boolean }[], trophy: { owner: string|null, carried: boolean }, exposed: boolean }} Harvest */
/** OPEN at the kill: V2_HARVEST on; a beacon only in a tier whose cargo is at risk and only while pvp is open (prod: never). @returns {Harvest|null} */
export function openHarvest(e, { nowMs, tier, open = pvpOpen() }) {
  if (!on('V2_HARVEST')) return null;
  const exposed = zonePolicyOf(tier).cargoAtRisk;
  return { huntId: e.huntId, expiresAt: nowMs + tune('contests.rboss.V2_HARVEST_MS'), beaconAt: exposed && open ? nowMs + tune('contests.rboss.V2_BEACON_MS') : null, container: e.parts.map((p) => ({ kind: p.kind, material: p.material, loose: p.broken, needs: p.broken ? null : HARVEST_TOOLS[p.kind], taken: false })), trophy: { owner: null, carried: false }, exposed };
}
/** HARVEST a part once inside the window: loose parts by anyone, the rest with the right tool; the item carries the hunt's provenance. */
export function harvestPart(h, kind, { tool, nowMs, by }) {
  if (nowMs >= h.expiresAt) return null;
  const p = h.container.find((x) => x.kind === kind);
  if (!p || p.taken || (!p.loose && p.needs !== tool)) return null;
  p.taken = true;
  return { material: p.material, provenance: { huntId: h.huntId, by } };
}
/** The ONE trophy, carried under the custody law (no fast travel, Recall or mail while carried). */
export function takeTrophy(h, by, nowMs) {
  if (nowMs >= h.expiresAt || h.trophy.owner != null) return false;
  h.trophy = { owner: by, carried: true };
  return true;
}
export const trophyRefusal = (h, account, door) => (h.trophy.carried && h.trophy.owner === account && TRAVEL_DOORS.includes(door) ? CARGO_HELD_WORD : null);
export const bankTrophy = (h, by) => { if (!h.trophy.carried || h.trophy.owner !== by) return false; h.trophy.carried = false; return true; };
/** The beacon: the kill site and the carrier's approximate circle, published only after the delay, only where one was lit. */
export const beaconPublished = (h, nowMs) => h.beaconAt != null && nowMs >= h.beaconAt;

// ── one budget per boss (row 13), repeat decay (row 7), spoils ──
export const budgetFor = (tier) => (on('V2_BUDGET') ? tune(tier >= 2 ? 'contests.rboss.V2_BUDGET_T2' : 'contests.rboss.V2_BUDGET_T1') : null);
/** The budget split by the contribution engine over the roster's credited value (damage, heal, mitigation, cc, labour alike); null with the layer off (the built shares stand). @param {readonly (readonly [string, number])[]} credited */
export function bossShares(tier, credited) {
  const b = budgetFor(tier);
  if (b == null) return null;
  const units = splitBudget(b, credited.map(([, v]) => v));
  return credited.map(([a], i) => [a, units[i]]);
}
/** @typedef {{ kills: { account: string, template: string, atMs: number }[] }} KillBook */
/** @returns {KillBook} */
export const newKillBook = () => ({ kills: [] });
export const killsInWindow = (book, account, template, nowMs) => book.kills.filter((k) => k.account === account && k.template === template && nowMs - k.atMs < tune('contests.rboss.V2_DECAY_WINDOW_H') * H_MS).length;
/** 100/60/30/10 by the account's prior kills of the template in the rolling window; parts are never decayed. */
export function repeatFactor(priorKills) {
  const f = [tune('contests.rboss.V2_DECAY_1'), tune('contests.rboss.V2_DECAY_2'), tune('contests.rboss.V2_DECAY_3'), tune('contests.rboss.V2_DECAY_4')];
  return f[Math.min(f.length - 1, Math.max(0, Math.floor(priorKills)))];
}
export const decayedShare = (share, priorKills) => Math.floor(share * repeatFactor(priorKills));
/** The spoils under v2: the 8%-legendary piece rows drop out (V2_SPOILS), the gem stays, the trophy and the parts are the prize, gold from the capped faucet never per kill. */
export const spoilsPolicy = () => ({ legendaryPieces: on('V2_SPOILS') ? 0 : 2, gem: true, trophy: on('V2_HARVEST'), parts: on('V2_HARVEST'), goldFrom: on('V2_SPOILS') ? 'region_faucet' : 'per_kill' });

// ── memory (row 14) ──
/** The record a fled or slain boss keeps; the grudge is the top hunter's alone. */
export const memoryRecord = (e, { top, readers, ambushPx }) => ({ partsLost: [...e.dropped], top: top ?? null, readers: [...new Set(readers ?? [])], ambushPx: ambushPx ?? null, scars: [...e.scars], nameSuffix: e.nameSuffix });
/** The private Ledger line, to the top hunter only; never a public location. */
export const grudgeLine = (memory, account) => (memory.top && memory.top === account ? 'it has your scent' : null);
/** The chronicle line, delayed V2_CHRONICLE_DELAY_H and redacted (no account, no pixel). */
export const chronicleLine = (kind, e, nowMs) => ({ kind, huntId: e.huntId, name: e.nameSuffix, publishAt: nowMs + tune('contests.rboss.V2_CHRONICLE_DELAY_H') * H_MS });
