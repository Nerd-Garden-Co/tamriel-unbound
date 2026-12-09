// @ts-check
// HOUSE-2 (M2-13's hosts, Families of Daggerfall + Rosy's Resources): what the interior does with the families' laws -
// the lamps swapped and hidden and the crickets looped when the lights are out (breakIn.js), the watch's stealth
// check every so many ticks with the guards at a failed one, a home's residents named off the port's name banks
// (familyNames.js) and greeting by their band (greetings.js), the facade's window glow (windowLights.js), and Rosy's
// three activations (a bed rests, the organ plays, a cell door steps to its marker). Every world read and write is a
// dep, so the test and the Rust twin (tuo-stages housing::families_host) drive it headless; world.js's lines are the
// WIRE lane's.
import { breakInPlan, lampOut, stealthCheck, caughtVerdict, passedCheck, ticksPerCheck, GUARD_DOG_FLATS, ENTER_MARKER } from '../../systems/living/families/breakIn.js';
import { residentName, buildingIdentifier } from '../../systems/living/families/familyNames.js';
import { residentTalk } from '../../systems/living/families/greetings.js';
import { windowGlow } from '../../systems/living/families/windowLights.js';
import { tune } from '../../systems/living/families/familiesTunables.js';
import { rosysActivationOf, rosysCellMarkerOf, ROSYS_ORGAN_CLIP, ROSYS_ORGAN_LINE, ROSYS_ORGAN_VOLUME, ROSYS_ORGAN_LINE_SECONDS } from '../../world/rosysResources.js';

/**
 * @param {{ lamp?: { swap: (id: any, record: number) => void, hide: (id: any) => void, restore: () => void }, audio?: { loop: (clip: number|string, volume: number) => any, stop: (h: any) => void, play: (clip: string, volume: number) => void },
 *   music?: { pause: () => void, resume: () => void }, say?: (line: string, seconds?: number) => void, crime?: (crime: number) => void, guards?: (n: number, at: string) => void,
 *   tally?: (skill: number, by: number) => void, banks?: any, tables?: any, rolls?: () => number, rest?: () => void, stepTo?: (marker: { archive: number, record: number }) => void,
 *   stats?: () => ({ stealth: number, luck: number }) }} deps
 */
export function createFamiliesHost(deps = {}) {
  /** @type {{ watch: boolean, waited: number, ranTicks: number, dog: boolean, crickets: any, caught: boolean }|null} */
  let visit = null;
  const cache = new Map();
  const api = {
    /** On entering a building: the plan applied - lamps, lights, crickets, music, the watch armed. Answers the plan. */
    enter({ buildingType, factionId = 0, displayName = '', hour, lamps = [], lights = [], flats = [] }) {
      api.leave();
      const plan = breakInPlan({ buildingType, factionId, displayName, hour });
      if (!plan.lightsOut) return plan;
      for (const l of lamps) {
        const out = lampOut(l.archive, l.record);
        if (!out) continue;
        if (out.hidden) deps.lamp?.hide(l.id); else deps.lamp?.swap(l.id, out.record);
      }
      for (const id of lights) deps.lamp?.hide(id);
      deps.music?.pause();
      const crickets = deps.audio?.loop(plan.crickets.clip, plan.crickets.volume) ?? null;
      const dog = flats.some(([a, r]) => GUARD_DOG_FLATS.some(([da, dr]) => da === a && dr === r));
      visit = { watch: plan.watch, waited: 0, ranTicks: 0, dog, crickets, caught: false };
      return { ...plan, dog };
    },
    /** A tenth-second tick of the watch: a check every `ticksPerCheck`; running sharpens it; a failed one is the catch. */
    tick({ running = false, jitter = 0, roll = 1, enterMarker = false } = {}) {
      if (!visit?.watch || visit.caught) return null;
      visit.waited += 1;
      if (running) visit.ranTicks += 1;
      if (visit.waited < ticksPerCheck()) return null;
      const stats = deps.stats?.() ?? { stealth: 0, luck: 0 };
      const check = stealthCheck({ stealth: stats.stealth, luck: stats.luck, ranTicks: visit.ranTicks, dog: visit.dog, jitter, roll });
      if (check.caught) {
        const v = caughtVerdict({ enterMarker });
        visit.caught = true;
        deps.say?.(v.line);
        deps.crime?.(v.crime);
        deps.guards?.(v.guards, v.at);
        return { ...check, ...v };
      }
      const p = passedCheck();
      deps.tally?.(p.tallySkill, p.tallyBy);
      visit.waited = p.waited; visit.ranTicks = p.ranTicks;
      return { ...check, ...p };
    },
    /** Leaving: the lamps back, the crickets off, the music on. */
    leave() {
      if (!visit) return;
      deps.lamp?.restore();
      if (visit.crickets != null) deps.audio?.stop(visit.crickets);
      deps.music?.resume();
      visit = null;
    },
    watching: () => !!visit?.watch && !visit.caught,
    /** The facade's windows at the hour. */
    glow: (buildingType, hour) => windowGlow(buildingType, hour),
    /** A person stood in a residence: their name off the banks, or null (the flat's own stays). */
    resident({ buildingType, mapId, locationIndex, buildingKey = null, regionIndex, archive, record, firstName = null }) {
      if (!deps.banks) return null;
      return residentName({ buildingType, identifier: buildingIdentifier({ mapId, locationIndex, buildingKey }), regionIndex, archive, record, firstName, banks: deps.banks, cache });
    },
    /** The talk's opening for a named resident. */
    greet(displayName) {
      const r = deps.rolls ?? (() => 0);
      return residentTalk({ displayName, tables: deps.tables ?? {}, rolls: { greeting: r(), family: r(), says: r() } });
    },
    /** Rosy's activations: what a pressed model does; null for any other. */
    activate(modelId) {
      const act = rosysActivationOf(modelId);
      if (act === 'sleep') { deps.rest?.(); return { act }; }
      if (act === 'organ') { deps.audio?.play(ROSYS_ORGAN_CLIP, ROSYS_ORGAN_VOLUME); deps.say?.(ROSYS_ORGAN_LINE, ROSYS_ORGAN_LINE_SECONDS); return { act, clip: ROSYS_ORGAN_CLIP }; }
      if (act === 'cellIn' || act === 'cellOut') { const m = rosysCellMarkerOf(modelId); deps.stepTo?.(m); return { act, marker: m }; }
      return null;
    },
    /** The enter marker the guards stand at, for the host's spawn: TEXTURE.199 record 8. */
    enterMarker: () => ({ archive: 199, record: ENTER_MARKER }),
    checkSeconds: () => tune('families.stealth.checkSeconds'),
  };
  return api;
}
