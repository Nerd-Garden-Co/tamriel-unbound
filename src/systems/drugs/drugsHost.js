// ITEMS-4: THE DRUGS' HOST - what ThievesGuildPimpsAndPushersMain reaches into GameManager for, answered by the scene
// through drugsInstall.js's one setter: the player entity and its race, PlayerGPS's region and location type, the
// player effect manager's AssignBundle(BypassSavingThrows), the guards, CrimeCommitted, and the mod's IHasModSaveData
// slot (modSaveData.js). The law and the hooks' bodies are drugsInstall.js's; this file hands them the world and
// keeps the ScreenFx envelopes the renderer has not taken up yet.
import { setDrugsHost, drugsSaveData, restoreDrugsSaveData, resetDrugState, DRUGS_VENDOR } from './drugsInstall.js';
import { newDrugState, drugSaveData } from './drugLaw.js';
import { registerModSaveData } from '../modSaveData.js';
import { applySpell } from '../effects.js';
import { RACES } from '../races.js';
import { setCrimeCommitted } from '../court.js';

let _fx = [];

/**
 * @typedef {object} DrugsHostDeps
 * @property {() => object} entity                    the player entity
 * @property {() => number} [regionIndex]             PlayerGPS.CurrentRegionIndex
 * @property {() => number} [locationType]            PlayerGPS.CurrentLocationType (the town check runs only when given)
 * @property {(immediate: boolean) => void} [spawnCityGuards]
 * @property {(fx: readonly object[]) => void} [screenFx]   a renderer's take-up; none keeps them here (drugsScreenFx)
 * @property {object} [sinks]                         the player's effect sinks (hurt/heal/...), as the world casts with
 * @property {() => number} [rolls]                   the engine's rolls (UnityEngine.Random)
 * @property {() => number} [now]                     a wall clock in ms, for the envelopes' life
 */

/** Once, at the scene boot, after installDrugs(): the host set and the save slot registered. Answers the host. */
export function installDrugsHost(deps) {
  const me = () => deps.entity?.() ?? null;
  const now = () => deps.now?.() ?? Date.now();
  const host = {
    entity: me,
    // PlayerEntity.Race is the enum; the port's entity keeps the name
    race: () => RACES[me()?.race] ?? 0,
    regionIndex: () => deps.regionIndex?.() ?? 0,
    ...(deps.locationType ? { locationType: () => deps.locationType() } : {}),
    // AssignBundle(EffectBundleSettings, flags) builds the bundle with the manager's own entity as its caster, so the
    // port casts each as the player's own at the player's level and the HUD's buff row sorts it as mine
    cast: (bundle) => {
      const e = me();
      if (!e) return null;
      return applySpell(bundle, e.level ?? 1, e, deps.sinks ?? {}, deps.rolls ?? Math.random, { entity: e }, { bypassSavingThrows: true });
    },
    screenFx: (fx) => {
      const at = now();
      for (const f of fx ?? []) _fx.push({ kind: f.kind, intensity: f.intensity, seconds: f.seconds, at });
      deps.screenFx?.(fx);
    },
    spawnCityGuards: (immediate) => deps.spawnCityGuards?.(!!immediate),
    setCrime: (crime) => { const e = me(); if (e) setCrimeCommitted(e, crime); },
  };
  setDrugsHost(host);
  registerModSaveData(DRUGS_VENDOR, {
    newSaveData: () => drugSaveData(newDrugState()),
    getSaveData: () => drugsSaveData(),
    // RestoreSaveData sets the three saved statics alone; Used, the latch and the crime counters are statics the mod
    // never resets on a load, so neither does this - the port's new game (modSaveData.js's departure) starts them clean
    restoreSaveData: (data) => { restoreDrugsSaveData(data); },
    newGame: () => { resetDrugState(); },
  });
  return host;
}

/** The envelopes still running at `now` (each lives `seconds` from its dose), oldest first - a renderer's read. */
export function drugsScreenFx(now = Date.now()) {
  _fx = _fx.filter((f) => f.at + f.seconds * 1000 > now);
  return _fx.map((f) => ({ ...f }));
}

export function _resetDrugsHost() {
  _fx = [];
  setDrugsHost(null);
}
