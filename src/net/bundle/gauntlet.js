// @ts-check
// BUNDLE-B2-6 (design bundle Living World v2 section 2; owner Q13 2026-11-29: keep every arena format; Q10: the
// Gauntlet pays what the arena pays): THE ETERNAL GAUNTLET'S RULES - an endless cooperative PvE tournament under the
// colosseum (the Master of the Endless Bell, the arena undercroft's door), one to four players, five-wave acts, an
// elite at wave 5 and a named boss + payout checkpoint at wave 10, Cash Out or Continue after every chapter, the
// opening arcs then curated reuse past wave 50, an affliction card per act with counterplay and never a class
// disabled for good, the season's FIXED SEED (a week's) so every run of a bracket draws the same cards and pools,
// banked grants committed before the cash-out is shown and a wipe forfeiting the unbanked bonus alone, scoring by
// highest cleared wave with time the tie-break, weekly solo and group boards, declining payouts past the weekly cap,
// its own reward namespace (never Blood-Tithe). The arena STAGE is PVP-2's; this is the law alone. Pure.
import { tune } from './bundleTunables.js';
import { MOBILE_TYPES as M } from '../../characters/mobile/mobileTypes.js';

export const REWARD_NAMESPACE = 'gauntlet';
export const BRACKETS = Object.freeze(['solo', 'duo', 'trio', 'four']);
export const bracketOf = (teamSize) => BRACKETS[Math.min(tune('contests.bundle.gauntlet.PARTY_MAX'), Math.max(1, teamSize | 0)) - 1];
/** The opening arcs by wave, then the Eternal Gauntlet. */
export const ARCS = Object.freeze([
  Object.freeze({ id: 'pit', from: 1, to: 10 }), Object.freeze({ id: 'bloodied_sands', from: 11, to: 20 }), Object.freeze({ id: 'champions_trial', from: 21, to: 30 }),
  Object.freeze({ id: 'daedric_games', from: 31, to: 40 }), Object.freeze({ id: 'impossible_trial', from: 41, to: 50 }), Object.freeze({ id: 'eternal', from: 51, to: Infinity }),
]);
export const arcOf = (wave) => ARCS.find((a) => wave >= a.from && wave <= a.to)?.id ?? 'eternal';
/** The pools, existing bestiary only (ASSET RULE): the arc's foes, its elite, its named boss (an original name over an existing body). */
export const POOLS = Object.freeze({
  pit: Object.freeze({ foes: Object.freeze([M.GiantBat, M.Spriggan, M.GrizzlyBear, M.Barbarian]), elite: M.SabertoothTiger, boss: M.OrcSergeant, bossName: 'The Pit Warden' }),
  bloodied_sands: Object.freeze({ foes: Object.freeze([M.OrcSergeant, M.Werewolf, M.Harpy, M.Warrior]), elite: M.GiantScorpion, boss: M.OrcWarlord, bossName: 'Gorlak Red-Sand' }),
  champions_trial: Object.freeze({ foes: Object.freeze([M.Knight, M.Spellsword, M.Battlemage, M.Archer]), elite: M.Sorcerer, boss: M.Vampire, bossName: 'The Pale Champion' }),
  daedric_games: Object.freeze({ foes: Object.freeze([M.FrostDaedra, M.FireDaedra, M.DaedraSeducer, M.Nightblade]), elite: M.Daedroth, boss: M.DaedraLord, bossName: 'Herald of the Bell' }),
  impossible_trial: Object.freeze({ foes: Object.freeze([M.IronAtronach, M.VampireAncient, M.Lich, M.Assassin]), elite: M.FleshAtronach, boss: M.AncientLich, bossName: 'The Unbroken' }),
});
/** The affliction cards (section 2): every one with counterplay; Wizard's Silence is short and telegraphed. */
export const CARDS = Object.freeze(['shifting_sand', 'wizards_silence', 'cloak_of_darkness', 'faltering_torches', 'burning_floor', 'pitfall_pattern', 'banner_of_speed', 'unquiet_dead']);
export const cardLaw = (card) => ({ card, permanent: false, classDisabled: false, silenceS: card === 'wizards_silence' ? tune('contests.bundle.gauntlet.SILENCE_S') : 0, telegraphed: true });

// ── the fixed seed ──
const fnv = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h; };
/** The week a clock falls in (UTC, from the epoch) - the season of a challenge board. */
export const weekOf = (nowMs) => Math.floor(Math.max(0, nowMs) / (7 * 86_400_000));
/** One seed per week and bracket: every run of the bracket that week draws alike (a fixed-seed replay). */
export const seasonSeed = (week, bracket) => fnv(`gauntlet:${week}:${bracket}`);
/** mulberry32 over a 32-bit state, both ends alike. */
export function seededStream(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (u, n) => Math.min(n - 1, Math.floor(u * n));

/** A wave's shape: its act, its chapter, elite at every ACT_WAVES, boss and checkpoint at every CHAPTER_WAVES, its arc. */
export function waveOf(n) {
  const act = tune('contests.bundle.gauntlet.ACT_WAVES');
  const ch = tune('contests.bundle.gauntlet.CHAPTER_WAVES');
  return { wave: n, act: Math.ceil(n / act), chapter: Math.ceil(n / ch), elite: n % act === 0, boss: n % ch === 0, checkpoint: n % ch === 0, arc: arcOf(n) };
}
/** Past CURATED_FROM the compositions of the last opening chapter are reused, in order. */
export const curatedWave = (n) => { const c = tune('contests.bundle.gauntlet.CURATED_FROM'); const ch = tune('contests.bundle.gauntlet.CHAPTER_WAVES'); return n <= c ? n : c - ch + 1 + ((n - c - 1) % ch); };
/**
 * A WAVE'S COMPOSITION from the season seed: teamSize + act - 1 foes (FOES_MAX at most) drawn from the arc's pool,
 * the elite on top at wave 5, the named boss alone at wave 10; the same seed, wave and team draw the same foes.
 */
export function composition(seed, n, teamSize) {
  const w = waveOf(curatedWave(n));
  const pool = POOLS[w.arc] ?? POOLS.impossible_trial;
  const rng = seededStream((seed ^ fnv(`w:${curatedWave(n)}:${teamSize}`)) >>> 0);
  if (w.boss) return { wave: n, foes: [pool.boss], boss: pool.bossName, elite: false };
  const count = Math.min(tune('contests.bundle.gauntlet.FOES_MAX'), Math.max(1, teamSize | 0) + w.act - 1);
  const foes = Array.from({ length: count }, () => pool.foes[pick(rng(), pool.foes.length)]);
  if (w.elite) foes.push(pool.elite);
  return { wave: n, foes, boss: null, elite: w.elite };
}
/** The act's card from the seed. */
export const drawCard = (seed, act) => CARDS[pick(seededStream((seed ^ fnv(`card:${act}`)) >>> 0)(), CARDS.length)];

// ── the run ──
/** @typedef {{ seed: number, teamSize: number, modifier: string, wave: number, cleared: number, banked: number, unbanked: number, alive: boolean, cashedOut: boolean, cards: string[], timeS: number, checkpoints: number }} Run */
/** @returns {Run} */
export const newRun = ({ seed, teamSize, modifier = 'none' }) => ({ seed, teamSize: Math.min(tune('contests.bundle.gauntlet.PARTY_MAX'), Math.max(1, teamSize | 0)), modifier, wave: 0, cleared: 0, banked: 0, unbanked: 0, alive: true, cashedOut: false, cards: [], timeS: 0, checkpoints: 0 });
/** A CHECKPOINT's payout: BASE x chapter, declining by DECLINE for every checkpoint past the weekly cap (no printer). */
export function checkpointPayout(chapter, weeklyCheckpointsBefore) {
  const over = Math.max(0, weeklyCheckpointsBefore + 1 - tune('contests.bundle.gauntlet.WEEKLY_CAP'));
  return Math.floor(tune('contests.bundle.gauntlet.CHECKPOINT_BASE') * chapter * Math.pow(tune('contests.bundle.gauntlet.DECLINE'), over));
}
/** The next wave begins (the act's card drawn at its first wave). Answers the composition, or null for a run that is over. */
export function beginWave(run) {
  if (!run.alive || run.cashedOut) return null;
  run.wave += 1;
  const w = waveOf(run.wave);
  if ((run.wave - 1) % tune('contests.bundle.gauntlet.ACT_WAVES') === 0) run.cards.push(drawCard(run.seed, w.act));
  return composition(run.seed, run.wave, run.teamSize);
}
/**
 * A WAVE CLEARED: the highest fully cleared wave rises; a checkpoint's grant is COMMITTED (banked) before any
 * cash-out is shown, the wave's bonus stays unbanked until then. Answers whether a cash-out decision is due.
 */
export function clearWave(run, { combatS, weeklyCheckpointsBefore = 0, bonus = 0 }) {
  if (!run.alive || run.cashedOut || run.wave <= run.cleared) return false;
  run.cleared = run.wave;
  run.timeS += Math.max(0, combatS);
  run.unbanked += Math.max(0, Math.floor(bonus));
  const w = waveOf(run.wave);
  if (w.checkpoint) { run.banked += checkpointPayout(w.chapter, weeklyCheckpointsBefore); run.checkpoints += 1; return true; }
  return false;
}
/** CASH OUT at a checkpoint: the unbanked bonus banks and the run ends. */
export function cashOut(run) {
  if (!run.alive || run.cashedOut || !waveOf(run.cleared).checkpoint || run.cleared !== run.wave) return false;
  run.banked += run.unbanked;
  run.unbanked = 0;
  run.cashedOut = true;
  return true;
}
/** A WIPE: the party wipes once; only the unbanked bonus is forfeit, every acknowledged grant stays. */
export function wipe(run) {
  if (!run.alive) return false;
  run.alive = false;
  run.unbanked = 0;
  return true;
}
/** The score: the highest fully cleared wave, elapsed combat time the tie-break alone, team size and modifier recorded. */
export const scoreOf = (run) => ({ wave: run.cleared, timeS: run.timeS, teamSize: run.teamSize, modifier: run.modifier, bracket: bracketOf(run.teamSize) });
export const compareScores = (a, b) => b.wave - a.wave || a.timeS - b.timeS;

// ── the boards ──
/** @typedef {{ rows: Map<string, { entrant: string, score: ReturnType<typeof scoreOf> }> }} Boards */
/** @returns {Boards} */
export const newBoards = () => ({ rows: new Map() });
const boardKey = (week, kind) => `${week}|${kind}`;
/** A run posted to its week's board (solo or group), the entrant's best kept, a naked level-one run never beside a geared party (the bracket is in the score). */
export function postScore(boards, { week, entrant, score }) {
  const kind = score.teamSize > 1 ? 'group' : 'solo';
  const k = `${boardKey(week, kind)}|${entrant}`;
  const prev = boards.rows.get(k);
  if (prev && compareScores(prev.score, score) <= 0) return false;
  boards.rows.set(k, { entrant, score });
  return true;
}
/** The board, best first. */
export const boardOf = (boards, week, kind) => [...boards.rows.entries()].filter(([k]) => k.startsWith(`${boardKey(week, kind)}|`)).map(([, r]) => r).sort((a, b) => compareScores(a.score, b.score) || (a.entrant < b.entrant ? -1 : 1));
