// @ts-check
// ═══════════════════════════════════════════════════════════════════
// GLEVEL1 — A GUILD'S OWN LEVEL: the curve, its perks, and the
// territory that feeds it.
//
// Nerd-Garden-Co: "Build a guild leveling system that rewards bonuses for their
// players this is for a territory expansion update." Five decisions:
// 20 levels; MMO-sandbox pacing (slower, rewarding); a blend of
// economy and combat perks spread across the twenty; territory
// ENHANCES the area's work (mining, lumberjacking, making goods) and
// grants OFFENSIVE buffs in an enemy's territory during war/siege —
// never a defensive buff on your own ground; and a Control-Cost tax
// with a touch of idle-territory-falls at the high levels.
//
// PURE: no clock, no DOM, no network. Both ends import it — the
// account service derives the level alone (the RENOWN1 pattern), and
// the client reads the same curve and perks.
// ═══════════════════════════════════════════════════════════════════

/** 20 levels — the owner's middle ground between 10 and 25. */
export const GUILD_LEVEL_MAX = 20;

/** The curve's step. Total XP to stand AT level L is GUILD_XP_STEP * (L² − 1): a quadratic grind, each level a
 *  bigger step than the last — MMO-sandbox pacing (slower, rewarding), not WoW's early spike. */
export const GUILD_XP_STEP = 1000;

/** The total XP a guild must hold to stand AT `level` — level 1 is 0. */
export const guildXpFor = (level) => GUILD_XP_STEP * (level * level - 1);

/** The level a guild's total XP reads — the highest level whose threshold the XP has met, never under 1. */
export function guildLevelOf(xp) {
  const x = Math.max(0, Math.floor(Number(xp) || 0));
  let lvl = 1;
  for (let L = 2; L <= GUILD_LEVEL_MAX; L++) if (x >= guildXpFor(L)) lvl = L;
  return lvl;
}

/** The XP still needed for the next level, or 0 at the cap. */
export function guildXpToNext(xp) {
  const lvl = guildLevelOf(xp);
  if (lvl >= GUILD_LEVEL_MAX) return 0;
  return Math.max(0, guildXpFor(lvl + 1) - Math.max(0, Math.floor(Number(xp) || 0)));
}

/** The service's bounds — a report and an hour, one allowance per guild, the RENOWN1 bounds moved to the guild. */
export const GUILD_XP_REPORT_MAX = 500;
export const GUILD_XP_HOUR_MAX = 20_000;

/** the service's add - a member's report, capped at the report bound, onto the guild's total. The client
 *  reports; the service holds the bounds (the RENOWN1 pattern) and adds this. Pure so both ends read it. */
export function guildXpAdd(total, reported) {
  const t = Math.max(0, Math.floor(Number(total) || 0));
  const add = Math.min(GUILD_XP_REPORT_MAX, Math.max(0, Math.floor(Number(reported) || 0)));
  return t + add;
}

/** what the hour's allowance has left - one allowance per guild, across every member (a big guild is not 50
 *  allowances, it is one). */
export function guildXpHourRoom(spent) {
  return Math.max(0, GUILD_XP_HOUR_MAX - Math.max(0, Math.floor(Number(spent) || 0)));
}

/** The three perk kinds. */
export const GUILD_PERK_KINDS = Object.freeze(['economy', 'gather', 'war']);

/** The twenty perks, blended economy/gather/war and spread apart; level 1 holds none (a new guild earns its first).
 *  `economy` benefits every member everywhere; `gather` enhances the area's work in your own territory (mining,
 *  lumberjacking, making goods); `war` is the offensive buff in an enemy's territory during war/siege. */
export const GUILD_PERKS = Object.freeze([
  null,                                                                 // 0 (unused)
  null,                                                                 // 1 - a new guild earns its first
  { name: 'The First Step',    kind: 'economy', effect: { xp: 0.02 } }, // 2
  { name: 'A Deeper Purse',    kind: 'economy', effect: { gold: 0.02 } }, // 3
  { name: 'Rich Veins',        kind: 'gather',  effect: { yield: 0.02 } }, // 4
  { name: 'The War Banner',    kind: 'war',     effect: { damage: 0.02 } }, // 5
  { name: 'The First Step II', kind: 'economy', effect: { xp: 0.04 } }, // 6
  { name: 'Steady Hands',      kind: 'economy', effect: { craft: 0.02 } }, // 7
  { name: 'Rich Veins II',     kind: 'gather',  effect: { yield: 0.04 } }, // 8
  { name: 'The War Banner II', kind: 'war',     effect: { damage: 0.04 } }, // 9
  { name: 'A Deeper Purse II', kind: 'economy', effect: { gold: 0.04 } }, // 10
  { name: "The Forge's Fire",  kind: 'gather',  effect: { goods: 0.04 } }, // 11
  { name: 'The War Banner III', kind: 'war',    effect: { damage: 0.06 } }, // 12
  { name: 'The Long Road',     kind: 'economy', effect: { mount: 0.05 } }, // 13
  { name: 'Steady Hands II',   kind: 'economy', effect: { craft: 0.04 } }, // 14
  { name: 'Rich Veins III',    kind: 'gather',  effect: { yield: 0.08 } }, // 15
  { name: 'The War Banner IV', kind: 'war',     effect: { damage: 0.08 } }, // 16
  { name: 'A Deeper Purse III', kind: 'economy', effect: { gold: 0.08 } }, // 17
  { name: 'The First Step III', kind: 'economy', effect: { xp: 0.08 } }, // 18
  { name: 'The Seat of Plenty', kind: 'gather',  effect: { yield: 0.08, goods: 0.08 } }, // 19
  { name: 'The Rising Banner', kind: 'war',     effect: { damage: 0.12 } }, // 20
]);

/** A level's own perk, or null at level 1 and past the cap. */
export function guildPerk(level) {
  return Number.isInteger(level) && level >= 1 && level <= GUILD_LEVEL_MAX ? GUILD_PERKS[level] : null;
}

/** Every perk a guild of `level` holds (each level up to it) — a member's bonus is the sum of these. */
export function guildPerksHeld(level) {
  const out = [];
  for (let L = 2; L <= Math.min(GUILD_LEVEL_MAX, Math.max(0, level)); L++) if (GUILD_PERKS[L]) out.push(GUILD_PERKS[L]);
  return out;
}

/** the summed bonus a guild of `level` hands every member, grouped by kind. `economy` applies everywhere;
 *  `gather` in the guild's own territory (mining, lumberjacking, making goods); `war` in an enemy's territory during
 *  war/siege. The host reads the group its scene is in - never a defensive buff on your own ground (the owner's rule). */
export function guildPerkBonus(level) {
  const bonus = { economy: {}, gather: {}, war: {} };
  const r = (v) => Math.round(v * 1000) / 1000;   // a clean hundredth - the host reads a fraction, not float noise
  for (const p of guildPerksHeld(level)) {
    const e = bonus[p.kind];
    for (const [k, v] of Object.entries(p.effect)) {
      if (typeof v === 'number') e[k] = r((e[k] ?? 0) + v);
      else if (v === true) e[k] = true;
    }
  }
  return bonus;
}

// CONTROL COST (Albion) + idle fall (Eve ADM, high levels) — the owner's decision 5.
/** The most seats a guild may hold before its territory income turns against it. */
export const GUILD_CLAIM_COST = 15;
/** The tax a seat's XP pays as the count climbs — 0 at and under the bound; each seat past it drains one unit
 *  instead of paying (no guild eats the whole Bay by sitting still). */
export function guildControlTax(seats) {
  const n = Math.max(0, Math.floor(Number(seats) || 0));
  return n <= GUILD_CLAIM_COST ? 0 : n - GUILD_CLAIM_COST;
}

/** the guild XP a seat's worth pays at the Turning, under the Control Cost — each seat up to the bound pays
 *  its worth, each past it drains one, and the net never falls under 0 (a sprawl costs its members nothing, but pays
 *  them nothing either). */
export function guildSeatXp(seats, worthPerSeat) {
  const n = Math.max(0, Math.floor(Number(seats) || 0));
  const w = Math.max(0, Number(worthPerSeat) || 0);
  const paying = Math.min(n, GUILD_CLAIM_COST);
  return Math.max(0, (paying - guildControlTax(n)) * w);
}
/** The idle fall — a high-level guild that sits still loses its hold faster. Only levels 15+ idle their territory
 *  down, and the higher the level the faster it falls (Eve's ADM, "a touch at the high levels"). */
export const GUILD_IDLE_FALL_FROM = 15;
export function guildIdleFall(level, idleDays) {
  const lvl = Math.max(0, Math.floor(Number(level) || 0));
  const days = Math.max(0, Math.floor(Number(idleDays) || 0));
  if (lvl < GUILD_IDLE_FALL_FROM || days === 0) return 0;
  return (lvl - GUILD_IDLE_FALL_FROM + 1) * days;
}
