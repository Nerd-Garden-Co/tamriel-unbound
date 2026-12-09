// @ts-check
// M2-8b: the riding sounds (IL_301e-IL_36df, PlayRidingAudio, PlayRidingAudioOneShot): the hoof pattern by throttle
// and gait, the custom loop's beats a tick at a time, the classic loop's clip and pitch, and the random neigh.

import { CLASSIC, GAITS, WALK_STEPS, SPRINT_STEPS, STEP_INTERVAL } from './clips.js';
import { TRANSPORT } from './state.js';

/** The gait the throttle picks (IL_32ad-IL_340d) and whether it sprints; the cart never sprints. Pinned as the IL
 *  ladders it: astride, a full throttle without the run key walks gait2, and only running climbs gait3..5. */
export function gaitFor(st, mode, running) {
  const t = st.currentThrottle;
  if (mode === TRANSPORT.Cart) {
    if (t >= 1) return { gait: 'gait3', sprint: false };
    if (t >= 0.5) return { gait: 'gait2', sprint: false };
    return { gait: 'gait1', sprint: false };
  }
  if (t >= 1 && running) return { gait: 'gait5', sprint: true };
  if (!(t >= 1)) { if (t >= 0.5 && running) return { gait: 'gait4', sprint: true }; }
  if (!(t >= 0.5)) { if (t >= 0.25 && running) return { gait: 'gait3', sprint: false }; }
  if (t >= 0.25) return { gait: 'gait2', sprint: false };
  return { gait: 'gait1', sprint: false };
}

/** StartRidingAudio: the loop restarted on a new gait - the slot and the beat start over. */
export function startRidingAudio(st, gait) {
  st.currentGait = gait;
  st.audioRiding = true;
  st.stepSlot = 0;
  st.stepIndex = 0;
}
export function stopRidingAudio(st) { st.audioRiding = false; }

/**
 * PlayRidingAudio's one tick (every STEP_INTERVAL while the loop runs): the slot's beat, if any, is the next step
 * clip of the walk or sprint table; travelling with Travel Options plays nothing and waits. Answers the clip name
 * to play (at 0.5 x volume x custom) or null.
 */
export function ridingAudioTick(st, travelling) {
  if (!st.audioRiding || !st.currentGait) return null;
  if (travelling) return null;
  const pattern = GAITS[st.currentGait];
  const beat = pattern[st.stepSlot];
  st.stepSlot = (st.stepSlot + 1) % pattern.length;
  if (!beat) return null;
  const table = st.sprint ? SPRINT_STEPS : WALK_STEPS;
  const clip = table[st.stepIndex];
  st.stepIndex = st.stepIndex < table.length - 1 ? st.stepIndex + 1 : 0;
  return clip;
}

/** PlayRidingAudioOneShot (the landing): every beat of the pattern from a random step, a slot STEP_INTERVAL apart,
 *  at 0.25 x volume x custom; `roll` is Random.Range(0, 12)'s unit roll. Answers `[{ at, clip }]`. */
export function landingSteps(sprint, roll, pattern = GAITS.gaitLand) {
  const table = sprint ? SPRINT_STEPS : WALK_STEPS;
  let i = Math.min(table.length - 1, Math.floor(roll * table.length));
  const out = [];
  pattern.forEach((beat, slot) => {
    if (!beat) return;
    out.push({ at: slot * STEP_INTERVAL, clip: table[i] });
    i = i < table.length - 1 ? i + 1 : 0;
  });
  return out;
}

/** The custom loop's volume (IL_3230): half the gait's pace factor, times the sound setting and the mod's volume. */
export const customLoopVolume = (pace, soundVolume, customVolume) => 0.5 * pace * soundVolume * customVolume;

/**
 * The classic loop (IL_3434-IL_3554): the clip by throttle and the pitch by throttle, sneak and run; a cart rides
 * HorseAndCart between 0.8 and 1; standing or sidestepping holds the pitch at 0.5. Writes st.sprint, answers
 * `{ clip, pitch, volume }` with the clip null when unchanged.
 */
export function classicLoop(st, mode, pace, runPace, standingStill, soundVolume) {
  let clip = null;
  let pitch;
  const drive = st.currentThrottle * runPace * pace;
  if (mode === TRANSPORT.Horse) {
    if (drive < 0.6 && st.sprint) { clip = CLASSIC.clop; st.sprint = false; }
    else if (drive >= 0.6 && !st.sprint) { clip = CLASSIC.clop2; st.sprint = true; }
    pitch = st.sprint ? Math.abs(st.currentThrottle) * pace * runPace / 1.0 : Math.abs(st.currentThrottle) * pace * runPace / 0.5;
  } else {
    st.sprint = true;
    pitch = Math.max(0.8, Math.min(1.0, Math.abs(st.currentThrottle) * pace * runPace / 1.0));
  }
  const strafing = st.strafeVector[0] * st.strafeVector[0] + st.strafeVector[2] * st.strafeVector[2] > 0;
  if (standingStill || strafing) pitch = 0.5;
  return { clip, pitch, volume: 0.5 * pace * soundVolume };
}

/** The neigh (IL_35bd): past its time, not travelling, a snort of the custom table (a quarter volume) or AnimalHorse
 *  (half); the next in 2..39 seconds. `rolls` are two unit rolls (the clip, the wait). Answers the clip or null. */
export function neighFrame(st, s, inp, pickNoise) {
  if (!(st.neighTime < inp.time) || !inp.dfAudioEnabled || st.isTravelling) return null;
  const wait = 2 + Math.floor(inp.rollWait * 38);
  st.neighTime = inp.time + wait;
  if (s.customAudio) return { clip: pickNoise(inp.rollClip), volume: 0.25 * inp.soundVolume * s.customAudioVolume };
  return { clip: CLASSIC.neigh, volume: 0.5 * inp.soundVolume };
}
