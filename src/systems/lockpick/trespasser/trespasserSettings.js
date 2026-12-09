// @ts-check
// M2-9 (MODS2-PLAN row M2-9): TRESPASSER 1.2.1 (RedRoryOTheGlen, vendor/trespasser; the law off the
// DLL's IL, il/) - THE SETTINGS, read as LoadSettings reads them (IL_0424): the shipped modsettings.json's defaults,
// Detection.Range as (Range + 1) x 8 metres. A host sets the player's values (setTrespasserSettings); the keys are the
// mod's own, in its sections.
import MODSETTINGS from '../../../../vendor/trespasser/modsettings.json' with { type: 'json' };
import { TRESPASSER_TUNABLES, tune } from './trespasserTunables.js';

const DEFAULTS = {};
for (const s of MODSETTINGS.Sections ?? []) for (const k of s.Keys ?? []) DEFAULTS[`${s.Name}.${k.Name}`] = k.Value;
export const TRESPASSER_DEFAULTS = Object.freeze({ ...DEFAULTS });
export const DETECT_RANGE_STEP = 8;

let _over = {};
/** A dev/host overlay (a test's, a staff build's) - never a player's: the G keys are the ruleset's. */
export function setTrespasserSettings(values = {}) { _over = { ...(values ?? {}) }; }
/** A key by the mod's own name: the overlay, else the ruleset's `trespasser.<key>` row (the G keys), else the shipped
 *  default (the P keys: messages, highlight toggle/duration/input/colour). */
export const trespasserSetting = (key) => (Object.hasOwn(_over, key) ? _over[key] : Object.hasOwn(TRESPASSER_TUNABLES, `trespasser.${key}`) ? tune(`trespasser.${key}`) : TRESPASSER_DEFAULTS[key]);
/** The fields LoadSettings fills, by the IL's names. */
export function trespasserSettings() {
  const s = trespasserSetting;
  return {
    resetTime: Number(s('Reset.Interval')), resetRequireTools: !!s('Reset.RequireTools'), resetAlert: !!s('Reset.Alert'), resetAlertChanceMod: Number(s('Reset.BaseAlertChance')), resetAlertVanillaFormula: !!s('Reset.VanillaAlertFormula'), resetAlertMessage: !!s('Reset.ShowAlertMessage'),
    dispel: !!s('Dispel.Enable'), dispelLevel: Number(s('Dispel.SkillRequirement')), dispelChance: Number(s('Dispel.BaseChance')), dispelRequireTools: !!s('Dispel.RequireTools'),
    disarm: !!s('Disarm.Enable'), disarmChance: Number(s('Disarm.BaseChance')), disarmRequireTools: !!s('Disarm.RequireTools'), disarmAlwaysTrigger: !!s('Disarm.AlwaysTriggerOnFail'),
    detect: !!s('Detection.Enable'), detectSpeed: !!s('Detection.SpeedLimit'), detectRange: (Number(s('Detection.Range')) + 1) * DETECT_RANGE_STEP, detectChance: Number(s('Detection.BaseChance')), detectHighlightToggle: !!s('Detection.ToggleHighlight'), detectHighlightMessage: !!s('Detection.ShowHighlightMessage'), detectHighlightDuration: Number(s('Detection.HighlightDuration')),
    bashOpen: !!s('Bash.Open'), bashChanceMod: Number(s('Bash.BaseOpenChance')), bashAlert: !!s('Bash.Alert'), bashAlertChanceMod: Number(s('Bash.BaseAlertChance')), bashDamage: !!s('Bash.Damage'), bashDamageMod: Number(s('Bash.DamageMultiplier')), bashLockedOnly: !!s('Bash.LockedOnly'), bashReset: !!s('Bash.ResetPickAttempt'), bashAlertMessage: !!s('Bash.ShowAlertMessage'),
    locked: !!s('RandomLockedDoors.Enabled'), lockChance: Number(s('RandomLockedDoors.LockChance')), lockNPCsHide: !!s('RandomLockedDoors.HidePeopleFlats'),
    toolDamageMod: Number(s("Thieves'Tools.ConditionDamage")), lockpickIsTool: !!s('Compatibility.SkulduggeryLockpick'),
  };
}
/** Mathf.RoundToInt: Math.Round's half-to-even. */
export function roundToInt(x) {
  const f = Math.floor(x), d = x - f;
  if (d < 0.5) return f;
  if (d > 0.5) return f + 1;
  return f % 2 === 0 ? f : f + 1;
}
