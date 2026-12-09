// @ts-check
// ═══════════════════════════════════════════════════════════════════
// TH1 — ONE SKILL, TWO ROLLS, THE FLAG, AND THE FENCE.
//
// Nerd-Garden-Co: "research a thieving system that is the best of Eve Online,
// Mortal Online, Runescape and Ultima Online/Outlands." Five decisions:
// ONE skill ("Thieving"), one RNG, two rolls — a snoop to open the bag
// and a steal to take the piece (UO/Outlands' two steps, done in one
// action, Skyrim-smooth); player theft is open; fenced value gates the
// rank; a caught thief loses the lifted goods; the fence tracker is
// per-character.
//
// PURE: no clock, no DOM, no network. Both ends import it — the service
// holds the bounds and derives the rank alone (the RENOWN1 pattern),
// the client reads the same rolls and ladder.
// ═══════════════════════════════════════════════════════════════════

/** The one skill tops at 100 (UO's scale). */
export const THIEF_SKILL_MAX = 100;

/** The weight a thief can lift is their Thieving over ten (UO's cap: skill/10 stones). */
export function thiefWeightCap(thieving) {
  return Math.floor(Math.max(0, Math.min(THIEF_SKILL_MAX, Math.floor(Number(thieving) || 0))) / 10);
}

/** Whether a piece may be lifted at all — never a blessed, insured, bound, or worn piece (UO's law). */
export function thiefStealable(piece) {
  return !!piece && !piece.blessed && !piece.insured && !piece.bound && !piece.worn;
}

/** mark a lifted piece stolen — the fence's only stock-in-trade. Answers the piece. */
export function markStolen(piece) {
  if (piece) piece.stolen = true;
  return piece;
}

/** whether a fence will buy a piece — it must be marked stolen, and never blessed, insured, bound or worn. */
export function fenceBuyOk(piece) {
  return thiefStealable(piece) && piece.stolen === true;
}

/** THE SNOOP ROLL: whether the peek lands, and whether the mark notices. Skill raises the peek and lowers the notice
 *  (Outlands: peek = skill/100, noticed = 1 − 0.75·skill/100). */
export function thiefSnoop(thieving, rand = Math.random) {
  const s = Math.max(0, Math.min(THIEF_SKILL_MAX, Math.floor(Number(thieving) || 0)));
  const ok = rand() < (s / THIEF_SKILL_MAX);
  const seen = rand() < (1 - 0.75 * (s / THIEF_SKILL_MAX));
  return { ok, seen };
}

/** THE STEAL ROLL: the weight must fit the cap, then the roll is skill up, the mark's awareness down, distance down —
 *  clamped so a master never fails a blind mark and a new hand never lifts a warded one (Mortal's "get close"). */
export function thiefSteal({ thieving, weight = 0, distance = 1, awareness = 0, rand = Math.random }) {
  const s = Math.max(0, Math.min(THIEF_SKILL_MAX, Math.floor(Number(thieving) || 0)));
  const w = Number(weight);
  if (!Number.isFinite(w) || w > thiefWeightCap(s)) return { ok: false, why: 'weight' };
  const chance = Math.max(0.05, Math.min(0.95, 0.5 + (s - Math.max(0, Number(awareness) || 0)) / 100 - Math.max(0, Number(distance) || 0) / 8));
  return { ok: rand() < chance, why: null };
}

/** THE LIFT: one action, two rolls on the one RNG — snoop the bag open, then steal the piece. Answers
 *  `{ snooped, stole, why }` — 'snoop' (the bag stayed shut), 'weight' (too heavy), or null (the piece is yours).
 *  The host drives this in one press (Skyrim's flow); the two rolls are the UO/Outlands steps inside it. */
export function thiefLift({ thieving, weight = 0, distance = 1, awareness = 0, rand = Math.random }) {
  const snoop = thiefSnoop(thieving, rand);
  if (!snoop.ok) return { snooped: false, stole: false, why: 'snoop' };
  const steal = thiefSteal({ thieving, weight, distance, awareness, rand });
  if (!steal.ok) return { snooped: true, stole: false, why: steal.why };
  return { snooped: true, stole: true, why: null };
}

/** The flag a theft leaves: a failed lift flags you criminal (grey — the guard-whack leash); a successful one flags
 *  nothing (the mark only knows if they were watching). */
export const THIEF_FLAG_NONE = 0;
export const THIEF_FLAG_CRIMINAL = 1;
export const THIEF_FLAG_SUSPECT = 2;
export const thiefFlagOf = (ok) => (ok ? THIEF_FLAG_NONE : THIEF_FLAG_CRIMINAL);

/** Eve's open theft: a stolen container flags a suspect — a valid target for this long, no guard. */
export const THIEF_SUSPECT_S = 15 * 60;
/** Outlands' leash: no snoop or steal for this long after death. */
export const THIEF_DEATH_LOCK_S = 120;

/** The fence pays a cut — the only buyer of stolen goods, and the cut is the guild's and the fence's share. */
export const THIEF_FENCE_CUT = 0.5;
export function thiefFenceValue(worth) {
  return Math.max(0, Math.floor((Number(worth) || 0) * THIEF_FENCE_CUT));
}

/** The rank ladder by fenced value (Oblivion's Independent Thievery). */
export const THIEF_RANKS = Object.freeze([
  { name: 'Footpad', fenced: 0 },
  { name: 'Bandit', fenced: 50 },
  { name: 'Prowler', fenced: 200 },
  { name: 'Cat Burglar', fenced: 300 },
  { name: 'Shadowfoot', fenced: 500 },
  { name: 'Master Thief', fenced: 700 },
  { name: 'Guildmaster', fenced: 1000 },
]);
export function thiefRankOf(fenced) {
  const f = Math.max(0, Math.floor(Number(fenced) || 0));
  let rank = THIEF_RANKS[0];
  for (const r of THIEF_RANKS) if (f >= r.fenced) rank = r;
  return rank;
}
/** What still to fence for the next rank, or null at the top. */
export function thiefFenceToNext(fenced) {
  const rank = thiefRankOf(fenced);
  const next = THIEF_RANKS[THIEF_RANKS.indexOf(rank) + 1];
  return next ? next.fenced - Math.max(0, Math.floor(Number(fenced) || 0)) : null;
}
