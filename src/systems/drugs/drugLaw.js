// THE DRUGS' USE AND THEIR TWO BUNDLES (ThievesGuildPimpsAndPushersMain, off the IL). Each drug class's
// UseItem (IL_411c and its seven twins): Taken and Used count up, the HUD line, the screen effects, the tolerance is
// (LiveEndurance + LiveWillpower) / 2, one roll of Random.Next(0, 202) / 2 - the Khajiit's over 101 for Skooma and
// 111 for Moon Sugar, the rest over 222 for Moon Sugar - and over the tolerance with Taken past tolerance / divisor
// the addiction flag; one dose off the first stack in the pack, else the wagon; an illegal drug counts itself for the
// witness. Update (IL_07ec) then casts, one frame later, "<Drug> Intoxication" - Fortify-<Stat> 60 rounds, chance 100,
// the readme's magnitude - and, on the frame after that, if the flag stands, "<Drug> Addiction" - a Disease bundle of
// Drain-<Stat> for (1 - LiveWillpower / 100) x 10000 rounds, which resets Taken.
import { DT, isIllegalDrug } from './drugRows.js';

/** EffectEntry keys are "Fortify-<Stat>" / "Drain-<Stat>": the classic families 9 and 7 over the stat's subtype. */
const STAT = Object.freeze({ Strength: 0, Intelligence: 1, Willpower: 2, Agility: 3, Endurance: 4, Personality: 5, Speed: 6, Luck: 7 });
const fx = (kind, intensity, seconds) => Object.freeze({ kind, intensity, seconds });

/** Every number the eight classes and Update's eight arms carry. `roll` is the addiction roll's range (Random.Next's
 *  exclusive max) for anyone, `khajiitRoll` the Khajiit's where the class asks the race (Skooma, Moon Sugar). */
export const DRUGS = Object.freeze({
  [DT.Indulcet]: Object.freeze({ name: 'Indulcet', stat: STAT.Agility, fortify: [10, 20], drain: [6, 12], icon: 5, divisor: 12, roll: 202, khajiitRoll: null, hud: "Whoa! You feel more agile than you've ever felt before!", fx: [fx('psycho', 0.3, 90)] }),
  [DT.Sursum]: Object.freeze({ name: 'Sursum', stat: STAT.Strength, fortify: [10, 20], drain: [6, 12], icon: 0, divisor: 12, roll: 202, khajiitRoll: null, hud: "Whoa! You feel stronger than you've ever felt before!", fx: [fx('psycho', 0.3, 90)] }),
  [DT.QuaestoVil]: Object.freeze({ name: 'Quaesto Vil', stat: STAT.Willpower, fortify: [9, 18], drain: [5, 10], icon: 3, divisor: 12, roll: 202, khajiitRoll: null, hud: "Whoa! You feel more self-possessed than you've ever felt before!", fx: [fx('heatHaze', 0.02, 90)] }),
  [DT.Aegrotat]: Object.freeze({ name: 'Aegrotat', stat: STAT.Intelligence, fortify: [9, 18], drain: [5, 10], icon: 1, divisor: 12, roll: 202, khajiitRoll: null, hud: "Whoa! You feel more intelligent than you've ever felt before!", fx: [fx('heatHaze', 0.02, 120)] }),
  [DT.Skooma]: Object.freeze({ name: 'Skooma', stat: STAT.Speed, fortify: [15, 30], drain: [10, 20], icon: 6, divisor: 17, roll: 202, khajiitRoll: 101, hud: "Whoa! You feel quicker than you've ever felt before!", fx: [fx('heatHaze', 0.01, 90), fx('psycho', 0.3, 120)] }),
  [DT.MoonSugar]: Object.freeze({ name: 'Moon Sugar', stat: STAT.Speed, fortify: [8, 16], drain: [5, 10], icon: 7, divisor: 12, roll: 222, khajiitRoll: 111, hud: "Whoa! You feel more sprightly than you've ever felt before!", fx: [fx('psycho', 0.2, 90)] }),
  [DT.Tobacco]: Object.freeze({ name: 'Tobacco', stat: STAT.Endurance, fortify: [5, 10], drain: [3, 6], icon: 2, divisor: 7, roll: 202, khajiitRoll: null, hud: "Whoa! You feel more resilient than you've ever felt before!", fx: [fx('smokey', 0.05, 5), fx('psycho', 0.1, 90)] }),
  [DT.IncenseOfMara]: Object.freeze({ name: 'Incense of Mara', stat: STAT.Personality, fortify: [5, 10], drain: [3, 6], icon: 4, divisor: 4, roll: 202, khajiitRoll: null, hud: "Whoa! You feel more desireble than you've ever felt before!", fx: [fx('smokey', 0.05, 5), fx('heatHaze', 0.01, 90)] }),
});
/** The two bundle names: the Incense's addiction is "Incense Of Mara", its intoxication "Incense of Mara" - the mod's own. */
export const ADDICTION_NAME_OF = Object.freeze({ [DT.IncenseOfMara]: 'Incense Of Mara' });
export const addictedText = (t) => { const n = ADDICTION_NAME_OF[t] ?? DRUGS[t].name; return `You have become addicted to ${n}! You NEED more ${n}!`; };

export const KHAJIIT_RACE = 7;
export const DRUG_SPELL_ICONS = 'DrugSpellIcons';
export const INTOXICATION_ROUNDS = 60;

/** The mod's static fields, as a save record (DrugData: Taken and Tolerance per drug, TotalIllegalTaken) plus the
 *  frame state that never saves (Used, the addiction flag, the SCheck latch, the crime counters). */
export function newDrugState() {
  const per = () => Object.fromEntries(Object.keys(DRUGS).map((t) => [t, 0]));
  return { taken: per(), tolerance: per(), used: per(), addicted: per(), scheck: per(), totalIllegalTaken: 0, drugCrime: 0, hasDrugs: 0, hasDrugsWagon: 0, npcCheck: 0, inTown: 0, courtEnded: 0 };
}
/** GetSaveData / RestoreSaveData: the sixteen counters and the illegal total. */
export const drugSaveData = (s) => ({ taken: { ...s.taken }, tolerance: { ...s.tolerance }, totalIllegalTaken: s.totalIllegalTaken });
export function restoreDrugSaveData(s, data) {
  if (!data) return s;
  for (const t of Object.keys(DRUGS)) { s.taken[t] = Number(data.taken?.[t]) || 0; s.tolerance[t] = Number(data.tolerance?.[t]) || 0; }
  s.totalIllegalTaken = Number(data.totalIllegalTaken) || 0;
  return s;
}

/** `Random.Next(0, max) / 2` as a float: an int below `max`, halved. */
const halfRoll = (max, rng) => Math.fround(Math.floor(rng() * max) / 2);

/** One dose off the first stack of the drug in the pack, else the wagon (SearchItems(group, template)[0]). Answers
 *  where it came from, or null when neither held one (the mod then counts a dose it never took). */
export function takeDose(templateIndex, pack, wagon) {
  for (const [where, list] of [['pack', pack], ['wagon', wagon]]) {
    const i = (list ?? []).findIndex((it) => it?.templateIndex === templateIndex);
    if (i < 0) continue;
    const it = list[i];
    if ((it.stackCount ?? 1) === 1) list.splice(i, 1);
    else it.stackCount -= 1;
    return where;
  }
  return null;
}

/**
 * <Drug>Item.UseItem. `liveEndurance`/`liveWillpower` are the player's live stats, `race` DFU's race id (7 Khajiit),
 * `rng` the draws. Answers the HUD lines, the screen effects and whether the dose addicted; mutates `state` and the
 * lists. Always handled (the C# returns true).
 */
export function useDrug(templateIndex, state, { liveEndurance, liveWillpower, race = 0, pack = [], wagon = [], rng = Math.random }) {
  const d = DRUGS[templateIndex];
  if (!d) return null;
  const t = templateIndex;
  state.taken[t] += 1;
  state.used[t] += 1;
  const lines = [d.hud];
  state.tolerance[t] = Math.fround((liveEndurance + liveWillpower) / 2);
  let roll;
  if (d.khajiitRoll != null && race === KHAJIIT_RACE) roll = halfRoll(d.khajiitRoll, rng);
  else roll = halfRoll(d.roll, rng);
  let addicted = false;
  // ble.un on floats: the branch is taken when roll > tolerance AND taken > tolerance / divisor
  if (roll > state.tolerance[t] && Math.fround(state.taken[t]) > Math.fround(state.tolerance[t] / d.divisor)) {
    state.addicted[t] = 1;
    addicted = true;
    lines.push(addictedText(t));
  }
  const from = takeDose(t, pack, wagon);
  if (isIllegalDrug(t)) state.totalIllegalTaken += 1;
  return { handled: true, lines, fx: d.fx, roll, tolerance: state.tolerance[t], addicted, from };
}

const entry = (type, subType, { durationBase, magnitude }) => ({
  type, subType, durationBase, durationMod: 0, durationPerLevel: 1, chanceBase: 100, chanceMod: 0, chancePerLevel: 1,
  magnitudeBaseLow: magnitude[0], magnitudeBaseHigh: magnitude[1], magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: 1,
});
/** The intoxication bundle: Fortify-<Stat>, 60 rounds, BundleType Spell, the drug's icon on DrugSpellIcons, Tag "<Drug>Effect". */
export const intoxicationBundle = (templateIndex) => {
  const d = DRUGS[templateIndex];
  return { name: `${d.name} Intoxication`, rangeType: 0, element: 0, bundleType: 'Spell', icon: { key: DRUG_SPELL_ICONS, index: d.icon }, iconIndex: d.icon, noCastingAnims: true, tag: `${d.name.replace(/ /g, '')}Effect`, effects: [entry(9, d.stat, { durationBase: INTOXICATION_ROUNDS, magnitude: d.fortify })] };
};
/** The addiction's rounds: `(float)(1 - LiveWillpower / 100f) * 10000f`, truncated. */
export const addictionRounds = (liveWillpower) => Math.trunc(Math.fround(Math.fround(1 - Math.fround(liveWillpower / 100)) * 10000));
/** The addiction bundle: Drain-<Stat> for the willpower's rounds, BundleType Disease (curable as one), Tag "<Drug>Addiction". */
export const addictionBundle = (templateIndex, liveWillpower) => {
  const d = DRUGS[templateIndex];
  const n = ADDICTION_NAME_OF[templateIndex] ?? d.name;
  return { name: `${n} Addiction`, rangeType: 0, element: 0, bundleType: 'Disease', icon: { key: DRUG_SPELL_ICONS, index: d.icon }, iconIndex: d.icon, noCastingAnims: true, tag: `${d.name.replace(/ /g, '')}Addiction`, effects: [entry(7, d.stat, { durationBase: addictionRounds(liveWillpower), magnitude: d.drain })] };
};

/**
 * Update, one frame, in GameState.Game: for each drug in template order, a Used count with the latch down casts the
 * intoxication and raises the latch; a raised latch drops, and an addiction flag casts the addiction and resets Taken.
 * Answers the bundles to AssignBundle(BypassSavingThrows), in order.
 */
export function drugUpdate(state, { liveWillpower }) {
  const casts = [];
  for (const key of Object.keys(DRUGS)) {
    const t = Number(key);
    if (state.used[t] > 0 && !state.scheck[t]) {
      casts.push(intoxicationBundle(t));
      state.scheck[t] = 1;
      state.used[t] = 0;
    } else if (state.scheck[t] === 1) {
      state.scheck[t] = 0;
      if (state.addicted[t] === 1) {
        casts.push(addictionBundle(t, liveWillpower));
        state.addicted[t] = 0;
        state.taken[t] = 0;
      }
    }
  }
  return casts;
}
