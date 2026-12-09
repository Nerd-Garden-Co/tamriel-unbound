// Climbing Overhaul 1.0.0-rc1 (demifiend000): the switch, the pane's rows as the runtime reads them (ApplySettings),
// the deps the classic climb machine mounts (scenes/shared.js climbingDeps), the FormulaHelper override behind
// Roleplay & Realism's, and the save record .
import { modSetting, modLatchedOn } from '../../systems/modSettings.js';
import { registerModSaveData } from '../../systems/modSaveData.js';
import { skillValue, SKILLS } from '../../systems/skills.js';
import { maxFatigue, clampFatigue } from '../../systems/statMods.js';
import { registerClimbingChanceOverride, currentClimbingChanceOverride } from '../climbing.js';
import { ClimbEpisode } from './climbOverhaulGrip.js';
import { climbingChanceOverride } from './climbOverhaulBalance.js';

const F = Math.fround;
export const CLIMBING_OVERHAUL_VENDOR = 'climbing-overhaul';
export const climbingOverhaulOn = () => (modLatchedOn(CLIMBING_OVERHAUL_VENDOR) ?? modSetting(CLIMBING_OVERHAUL_VENDOR, 'Enabled')) === true;

/** ApplySettings: the two sliders clamped 50..200 and read as a fraction, the six switches. */
export function overhaulSettings(read = (k) => modSetting(CLIMBING_OVERHAUL_VENDOR, k)) {
  const b = (k, d) => { const v = read(k); return v == null ? d : v === true; };
  const pct = (k) => F(F(Math.min(200, Math.max(50, Math.trunc(Number(read(k) ?? 100))))) * F(0.01));
  return Object.freeze({
    finiteGrip: b('Gameplay.FiniteGrip', true),
    gripDrainMult: pct('Gameplay.GripDrain'),
    slipChanceMult: pct('Gameplay.SlipChance'),
    fatigueAttrition: b('Gameplay.FatigueAttrition', true),
    enhancedWallJump: b('Gameplay.EnhancedWallJump', true),
    responsiveEntry: b('Gameplay.ResponsiveClimbingEntry', true),
    showGripMeter: b('Hud.ShowGripMeter', true),
    showGripPercentage: b('Hud.ShowGripPercentage', false),
  });
}

let _episode = null;
/** The deps the climb machine carries as `overhaul`: the switch, the settings, one episode over the entity's fatigue. */
export function climbOverhaulDeps(entity) {
  const episode = new ClimbEpisode({
    settings: overhaulSettings,
    liveSkill: () => skillValue(entity, SKILLS.Climbing),
    fatigue: () => (entity ? { current: entity.fatigue ?? 0, max: maxFatigue(entity) } : null),
    spendFatigue: (n) => { if (entity) entity.fatigue = clampFatigue(entity, (entity.fatigue ?? 0) - n); },
  });
  _episode = episode;
  return { on: climbingOverhaulOn, settings: overhaulSettings, episode };
}
export const currentClimbEpisode = () => _episode;

let _installed = false;
/** The FormulaHelper override and the save slot, once - after Roleplay & Realism's install, whose override it chains. */
export function installClimbingOverhaul() {
  if (_installed) return;
  _installed = true;
  const prev = currentClimbingChanceOverride();
  registerClimbingChanceOverride((base, inputs) => {
    if (!climbingOverhaulOn()) return prev?.(base, inputs) ?? null;
    const s = overhaulSettings();
    return climbingChanceOverride(base, inputs, { slipChanceMultiplier: s.slipChanceMult, enhancedWallJump: s.enhancedWallJump, wallJumpRegrabPending: !!_episode?.wallJumpRegrabPending });
  });
  registerModSaveData(CLIMBING_OVERHAUL_VENDOR, {
    newSaveData: () => ({ ActiveClimb: false, Grip: 1 }),
    getSaveData: () => _episode?.saveRecord(false) ?? { ActiveClimb: false, Grip: 1 },
    restoreSaveData: (saved) => _episode?.restore(saved),
  });
}
