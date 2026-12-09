// M2-9: LOUSY LYCANS - THE MOONS, pure, off the IL (vendor/lousy-lycans/il/).
//   WaxingMoon_OnNewMagicRound (IL_0a58): at noon (minute 720) the warning flag clears; at noon or 18:00, a
//   lycanthrope not paused and not fading hears "Masser is waxing..." / "The coming night will have a full moon."
//   when FullTonight(masser) and "Secunda is waxing..." when FullTonight(secunda), once; neither clears the flag.
//   FullTonight (IL_1430): (DayOfYear + Year*360 + offset) % 32 == 31, offset -1 for Masser and 3 for Secunda -
//   DFU's own offsets the other way round (Masser 3, Secunda -1), so each line names the moon that is NOT full
//   tomorrow. Pinned as the mod has it.
//   FullMoon_OnNewMagicRound (IL_0bd8): a lycanthrope not resting; with the Hircine Ring on and no beast-with-ring
//   mark, a full moon warns "The moon calls to you, but the Hircine Ring protects you. As long as you stay in your
//   human shape." once and a beast shape marks beastWithRing; otherwise a full moon warns "The moon calls to you.
//   You are unable to resist its pull." once, the next round takes the night (on foot, the HUD smashed black,
//   fullMoon set), and the round after runs the night: travel paused, black, a Luck roll against spawns, the clock
//   raised 109,000 + Range(1000, 4000) seconds (less 20,000 by day), the dungeon's start (DungeonMoon: change back,
//   the tavern clock back 250, KillAll on a Luck/4 roll each) or outside at a random non-ocean pixel a step away
//   (RandomLocation: change back, the tavern clock back 250, killAll armed), a second Luck roll against spawns;
//   with no full moon the flags clear and an armed killAll fades the HUD in and kills everyone (KillAll(true)).
//   KillAll (IL_12bc): every foe and civilian loaded dies outright when `all`, else on Dice100(Luck / 4); then
//   horrorWakeup, the bars refilled, the fade in. WakeUp (IL_04c0): the five lines; the urge sated
//   (ResetNeedToKillInnocent), a corpse with its clothes (DeadPersonLoot, lousyLycansDrop.js).
//   Init: no rest when a lycanthrope and either moon is Full ("You awake with a snarl!").
import { dayOfYear, LUNAR_PHASES, MONTHS_PER_YEAR, DAYS_PER_MONTH } from '../gameDate.js';
import { dice100 } from '../../combat/formulas.js';
import { tune } from './lousyLycansTunables.js';

export const NOON = 720;
export const DUSK = 1080;
export const MASSER_WAXING = 'Masser is waxing...';
export const SECUNDA_WAXING = 'Secunda is waxing...';
export const FULL_TOMORROW_TRAVEL = 'The coming night will have a full moon...';
export const FULL_TOMORROW = 'The coming night will have a full moon.';
export const MOON_CALLS = 'The moon calls to you. You are unable to resist its pull.';
export const RING_PROTECTS = 'The moon calls to you, but the Hircine Ring protects you. As long as you stay in your human shape.';
export const NO_REST = 'You awake with a snarl!';
export const WAKE_LINES = Object.freeze(['You awake, disoriented and naked.', ' ', 'You have lost a day.', '', 'What horrors did you commit during the full moon...?']);
export const WAKE_FADE_SECONDS = 0.5;
/** The ruleset's lousyLycans.raise.* and tavernClockBack rows. */
export const raiseBaseSeconds = () => tune('lousyLycans.raise.baseSeconds');
export const raiseExtraMin = () => tune('lousyLycans.raise.extraMin');
export const raiseExtraMax = () => tune('lousyLycans.raise.extraMax');
export const raiseDayLess = () => tune('lousyLycans.raise.dayLess');
export const tavernClockBack = () => tune('lousyLycans.tavernClockBack');
export const OCEAN_CLIMATE = 223;
export const WALK_RANGE = 2;
export const MOON_OFFSETS = Object.freeze({ masser: -1, secunda: 3 });

/** FullTonight: the mod's own test (offsets swapped against DFU's). */
export function fullTonight(date, { masser = true } = {}) {
  const offset = masser ? MOON_OFFSETS.masser : MOON_OFFSETS.secunda;
  return ((dayOfYear(date) + date.year * MONTHS_PER_YEAR * DAYS_PER_MONTH + offset) % 32) === 31;
}
export const eitherMoonFull = (phases) => phases?.masser === LUNAR_PHASES.Full || phases?.secunda === LUNAR_PHASES.Full;

/** The state the two rounds keep. */
export const newMoonState = () => ({ waxWarning: false, fullWarning: false, fullMoon: false, beastWithRing: false, killAll: false, horrorWakeup: false, nightVision: false, resetBars: false });

/** WaxingMoon: the lines this round, in order (empty most rounds). */
export function waxingRound(state, { date, minuteOfDay, isLycan, paused = false, fading = false }) {
  const say = [];
  if (minuteOfDay !== NOON && minuteOfDay !== DUSK) return say;
  if (minuteOfDay === NOON) state.waxWarning = false;
  if (!isLycan || paused || fading) return say;
  if (fullTonight(date, { masser: true })) {
    if (!state.waxWarning) { state.waxWarning = true; say.push(MASSER_WAXING, FULL_TOMORROW_TRAVEL, FULL_TOMORROW); }
  } else if (fullTonight(date, { masser: false })) {
    if (!state.waxWarning) { state.waxWarning = true; say.push(SECUNDA_WAXING, FULL_TOMORROW_TRAVEL, FULL_TOMORROW); }
  } else state.waxWarning = false;
  return say;
}

/** The clock's lost day: 109,000 + Range(1000, 4000) seconds, 20,000 less by day. */
export const raiseSeconds = (roll01, isDay) => raiseBaseSeconds() + raiseExtraMin() + Math.floor(Number(roll01) * (raiseExtraMax() - raiseExtraMin())) - (isDay ? raiseDayLess() : 0);

/** RandomLocation: a pixel Range(-1, 2) either way, rolled again while it is ocean (the mod loops forever there; the
 *  port gives up after `tries` and stays). An ocean start stays where it is. */
export function randomLocation(x, y, climateAt, rolls = Math.random, tries = 64) {
  if (climateAt(x, y) === OCEAN_CLIMATE) return { x, y, moved: false };
  for (let i = 0; i < tries; i++) {
    const nx = x + (Math.floor(rolls() * 3) - 1), ny = y + (Math.floor(rolls() * 3) - 1);
    if (climateAt(nx, ny) !== OCEAN_CLIMATE) return { x: nx, y: ny, moved: true };
  }
  return { x, y, moved: false };
}

/** KillAll over the loaded entities `{ kind: 'foe' | 'civilian' | other }`: the indices killed. */
export function killAll(entities, luck, all, rolls = Math.random) {
  const killed = [];
  const chance = Math.trunc((Number(luck) || 0) / 4);
  (entities ?? []).forEach((e, i) => {
    if (e?.kind !== 'foe' && e?.kind !== 'civilian') return;
    if (all || dice100(chance, rolls())) killed.push(i);
  });
  return killed;
}

/**
 * FullMoon_OnNewMagicRound as a plan: `{ say: [], box: null | text, pauseTravel, blackout, dismount, preventSpawns,
 * raise: seconds | 0, go: 'dungeon' | 'exterior' | null, morphBack, tavernBack, kill: 'luck' | 'all' | null,
 * fadeIn }` - the host runs it; the state moves as the mod's statics do.
 */
export function fullMoonRound(state, { isLycan, resting = false, ringWorn = false, beast = false, phases, luck = 50, isDay = false, inDungeon = false, inside = false, paused = false, fading = false, rolls = Math.random }) {
  const plan = { say: [], box: null, pauseTravel: false, blackout: false, dismount: false, preventSpawns: false, raise: 0, go: null, morphBack: false, tavernBack: 0, kill: null, fadeIn: false };
  if (paused || fading) return plan;
  if (!isLycan || resting) return plan;
  const full = eitherMoonFull(phases);
  if (ringWorn && !state.beastWithRing) {
    if (full) {
      if (!state.fullWarning) { plan.box = RING_PROTECTS; plan.pauseTravel = true; state.fullWarning = true; } else if (beast) state.beastWithRing = true;
    } else { state.fullMoon = false; state.fullWarning = false; state.beastWithRing = false; }
    return plan;
  }
  if (state.fullMoon) {
    plan.pauseTravel = true; plan.blackout = true;
    if (dice100(luck, rolls())) plan.preventSpawns = true;
    plan.raise = raiseSeconds(rolls(), isDay);
    plan.go = inDungeon ? 'dungeon' : 'exterior';
    plan.leaveInterior = !inDungeon && inside;
    plan.morphBack = true; plan.tavernBack = tavernClockBack();
    if (inDungeon) plan.kill = 'luck'; else state.killAll = true;
    if (dice100(luck, rolls())) plan.preventSpawns = true;
  }
  if (full) {
    if (!state.fullWarning) { plan.box = MOON_CALLS; plan.pauseTravel = true; state.fullWarning = true; } else if (!state.fullMoon) { plan.dismount = true; plan.blackout = true; state.fullMoon = true; } else state.fullMoon = false;
  } else {
    state.fullMoon = false; state.fullWarning = false; state.beastWithRing = false;
    if (state.killAll) { plan.fadeIn = true; state.killAll = false; plan.kill = 'all'; }
  }
  return plan;
}

/** RegisterPreventRestCondition(FullMoonWake): no rest for a lycanthrope under either full moon. */
export const restRefused = (isLycan, phases) => (isLycan && eitherMoonFull(phases) ? NO_REST : null);

/** After KillAll: the wake-up the next HUD frame runs - the fade, the five lines, the urge sated, the bars full. */
export function wakeUp(state) {
  if (!state.horrorWakeup) return null;
  state.horrorWakeup = false; state.resetBars = true;
  return { fade: WAKE_FADE_SECONDS, lines: [...WAKE_LINES], satiate: true, fillBars: true, corpse: true };
}
