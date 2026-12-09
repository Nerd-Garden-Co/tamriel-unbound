// MB-L3b: The Penwick Papers' Herbalism, the law off the IL [Herbalism, HerbalRemedy, Envenomed, <CreateRemedy>d__13]:
// the crouched Grab with the mortar and pestle on the ground or a patient, the remedy picker, the need, the making, the
// remedy's rounds and the envenomed blades. The picker window, the sounds, the bundles and the inventory are the host's.
import { PENWICK_TUNABLES } from './penwickTunables.js';

const T = PENWICK_TUNABLES;
// The mod's floats are single: every step rounds as C# would.
const f = Math.fround;

export const MORTAR_TEMPLATE = 1772;
export const MEDICAL_SKILL = 0;
export const INTELLIGENCE_STAT = 1;
/** EntityTypes: the player; the enemy monster and the enemy class. */
export const ENTITY = Object.freeze({ Player: 1, EnemyMonster: 4, EnemyClass: 5 });
export const ANIMAL_AFFINITY = 4;
export const PATIENT_TEAM = 7;
export const ALLY_TEAM = 1;
/** The weapon skills whose blades the envenomed state coats. */
export const ENVENOMED_SKILLS = Object.freeze([1, 32]);
export const POISON_ACTIVE = 1;
export const BUNDLE_FLAGS = 10;
export const ICON = Object.freeze({ remedy: [56, 220], envenomed: [52, 100] });

export const HERB_TEXT = Object.freeze({
  NowIsNotTheTime: 'NowIsNotTheTime', YouAreParalyzed: 'YouAreParalyzed', NotWhileSubmerged: 'NotWhileSubmerged',
  HerbalismUnknown: 'HerbalismUnknown', HerbalismInterrupted: 'HerbalismInterrupted', RemedyIngredientsNotInInventory: 'RemedyIngredientsNotInInventory',
  NotNecessary: 'NotNecessary', PatientSuffersFromPoisoning: 'PatientSuffersFromPoisoning', YouSufferFromPoisoning: 'YouSufferFromPoisoning',
  RemedyApplied: 'RemedyApplied', StuffMakeThingGood: 'StuffMakeThingGood', TreatPrefix: 'TreatPrefix', Envenomed: 'Envenomed',
});

/** The mod's Text ids the remedies name themselves and their treatments by. */
export const TEXT_ID = Object.freeze({
  RecoverFatigue: 133, RegenerateHealth: 134, RecoverMagicka: 135, ExpungePoison: 136, CleansePoison: 137, RecoverStrength: 138,
  RecoverIntelligence: 139, RecoverWillpower: 140, RecoverAgility: 141, RecoverEndurance: 142, RecoverPersonality: 143, RecoverSpeed: 144,
  ResistParalysis: 145, Moonseed: 146, Magebane: 147, PyrrhicAcid: 148,
  TreatLethargyViaExhilarantTonic: 152, TreatLethargyViaErgogenicInfusion: 153, TreatSalubriousAccelerantViaBotanicalTincture: 154,
  TreatSalubriousAccelerantViaRemedialPoultice: 155, TreatFluxePaucityViaMetallurgicCordial: 156, TreatFluxePaucityViaDraconicIncense: 157,
  TreatToxaemiaViaDiaphoreticDepurative: 158, TreatToxaemiaViaRenalExpungement: 159, TreatAtrophiaViaAnapleroticTincture: 160,
  TreatAtrophiaViaAnapleroticUnction: 161, TreatPhrenitisViaAntiphlogisticTonic: 162, TreatCephalicPhlegmasiaViaAntiphlogisticInfusion: 163,
  TreatDeliriumViaBotanicalCordial: 164, TreatAmentiaViaBotanicalEnema: 165, TreatAtaxiaViaAntispasmodicEnema: 166,
  TreatAtaxiaViaAntispasmodicSalve: 167, TreatAnaemiaViaHepaticDepurative: 168, TreatHepaticPhlegmasiaViaFloralIncense: 169,
  TreatDistemperViaSoothingCordial: 170, TreatEffluviaViaRectifyingDecoction: 171, TreatKinesiaViaCalomel: 172,
  TreatCatylepsyViaAntiparalyticOintment: 173, Envenomed: 174,
});
export const TEXT_NAME = Object.freeze(Object.fromEntries(Object.entries(TEXT_ID).map(([k, v]) => [v, k])));

/** Items.Poisons 128..139, the mod spelling them with the underscore as a space. */
export const POISON_NAMES = Object.freeze(['Nux Vomica', 'Arsenic', 'Moonseed', 'Drothweed', 'Somnalius', 'Pyrrhic Acid', 'Magebane', 'Thyrwort', 'Indulcet', 'Sursum', 'Quaesto Vil', 'Aegrotat']);
export const POISON_BASE = 128;
export const poisonName = (poison) => POISON_NAMES[poison - POISON_BASE] ?? String(poison);
export const EXPUNGABLE = Object.freeze([128, 129, 130, 133]);
/** Which poison the three poison remedies coat the blades with. */
export const ENVENOM_POISON = Object.freeze({ 146: 130, 147: 134, 148: 133 });
export const POISON_REMEDIES = Object.freeze([146, 147, 148]);

const row = (name, requiredSkill, stat, description, shortIngredients, sounds, ingredients) => Object.freeze({ name, requiredSkill, stat, description, shortIngredients, sounds: Object.freeze(sounds), ingredients: Object.freeze(ingredients) });

/** The 25 remedies in the mod's order [Herbalism::.cctor]; a remedy's place is its bundle's ChanceBase. */
export const REMEDIES = Object.freeze([
  row(133, 16, -1, 152, '', [19, 346, 365], [28, 60]),
  row(133, 30, -1, 153, ' (GinkLeaves,PurWater)', [19, 346, 365], [27, 59]),
  row(134, 17, -1, 154, '', [19, 346, 114], [13, 62]),
  row(134, 33, -1, 155, '', [19, 114, 417], [42, 30]),
  row(135, 18, -1, 156, '', [19, 114], [73, 63]),
  row(135, 35, -1, 157, ' (DrgnScale,Amber)', [19, 420], [46, 7]),
  row(136, 19, -1, 159, '', [19, 346, 365], [72, 60]),
  row(137, 29, -1, 158, '', [19, 114], [18, 62]),
  row(138, 24, 0, 160, ' (OrcBld,ElxrVit)', [114, 365], [61, 62]),
  row(138, 36, 0, 161, '(WereBrTusk,Ichor)', [19, 114, 417], [34, 64]),
  row(139, 22, 1, 162, ' (WhtRose,RainWtr)', [19, 346, 365], [22, 60]),
  row(139, 37, 1, 163, ' (LchDst,PureWtr)', [19, 346, 365], [45, 59]),
  row(140, 21, 2, 164, ' (GrnBerries,Nectar)', [19, 114], [15, 63]),
  row(140, 36, 2, 165, ' (GrnBerries,PureWtr)', [19, 346, 365], [15, 59]),
  row(141, 23, 3, 167, ' (GrnLeaves,Aloe)', [19, 114, 417], [9, 30]),
  row(141, 38, 3, 166, '(GrnLeavs,PureWtr)', [19, 346, 365], [9, 59]),
  row(142, 25, 4, 168, '', [19, 346, 365], [28, 64]),
  row(142, 39, 4, 169, ' (YlwRose,Amber)', [19, 420], [20, 7]),
  row(143, 28, 5, 170, ' (GldPoppy,Nectar)', [19, 114], [25, 63]),
  row(143, 40, 5, 171, '', [19, 346, 365], [29, 60]),
  row(144, 27, 6, 172, '(YlwBerries,Mercury)', [19, 114, 365], [17, 65]),
  row(145, 20, -1, 173, ' (BslkEye,Ichor)', [19, 114, 417], [51, 64]),
  row(146, 26, -1, 174, '', [19, 114], [16, 64]),
  row(147, 31, -1, 174, ' (BlkPoppy,WrthEss)', [19, 114], [24, 38]),
  row(148, 44, -1, 174, '', [19, 114], [21, 32]),
]);

export const remedyIndex = (remedy) => REMEDIES.lastIndexOf(remedy);

/** The treatments whose making is the harder tally, the shorter remedy: the odd ones of each pair but the ointment. */
const HARD = new Set([153, 155, 157, 161, 163, 165, 167, 169, 171]);
export const isHardTreatment = (description) => HARD.has(description);

/**
 * The crouched Grab [Herbalism::AttemptRemedy]. p: {hasCollider, distance, crouching, mortarEquipped, layerDefault,
 * entity: null | {type, affinity, team, hostile}, normalAngle, creating, threatened, paralyzed, submerged}.
 * Returns {handled, why, messages, patient: null | 'player' | 'creature', showPatientInfo}.
 */
export function attemptRemedy(p) {
  const no = (why) => ({ handled: false, why, messages: [], patient: null, showPatientInfo: false });
  const stop = (why, message) => ({ handled: true, why, messages: message ? [message] : [], patient: null, showPatientInfo: false });
  if (!p.hasCollider) return no('no-collider');
  if (p.distance > T['penwick.herbalism.reach']) return no('reach');
  if (!p.crouching) return no('standing');
  if (!p.mortarEquipped) return no('no-mortar');
  const terrain = p.layerDefault;
  let patient = false;
  const e = p.entity;
  if (e && (e.type === ENTITY.EnemyClass || e.type === ENTITY.EnemyMonster)) {
    if (!(e.type === ENTITY.EnemyClass || e.affinity === ANIMAL_AFFINITY || e.team === PATIENT_TEAM)) return no('not-a-patient');
    patient = e.team === ALLY_TEAM ? true : !e.hostile;
  }
  if (!terrain && !patient) return no('nothing');
  if (terrain && p.normalAngle > T['penwick.herbalism.floorAngle']) return no('slope');
  if (p.creating) return stop('creating', null);
  if (p.threatened) return stop('threatened', HERB_TEXT.NowIsNotTheTime);
  if (p.paralyzed) return stop('paralyzed', HERB_TEXT.YouAreParalyzed);
  if (p.submerged) return stop('submerged', HERB_TEXT.NotWhileSubmerged);
  return { handled: true, why: null, messages: [], patient: patient ? 'creature' : 'player', showPatientInfo: patient };
}

/** An item of the template in the bag that is not a quest item [::HasItem]. */
export const hasItem = (inventory, template) => inventory.some((it) => !it.quest && it.template === template);
export const hasAllIngredients = (inventory, remedy) => remedy.ingredients.every((t) => hasItem(inventory, t));

/**
 * Whether the patient wants the remedy [::IsRemedyNeeded]. patient: {fatigue, maxFatigue, health, maxHealth, magicka,
 * maxMagicka, poisons: [{variant, state}], live: [8], permanent: [8]}. Returns {needed, message}.
 */
export function isRemedyNeeded(remedy, patient, patientIsPlayer) {
  const yes = (message = null) => ({ needed: true, message });
  const noNeed = { needed: false, message: null };
  switch (remedy.name) {
    case 133: return patient.fatigue < patient.maxFatigue ? yes() : noNeed;
    case 134: return patient.health < patient.maxHealth ? yes() : noNeed;
    case 135: return patient.magicka < patient.maxMagicka ? yes() : noNeed;
    case 136: case 137: {
      const cleanse = remedy.name === 137;
      for (const po of patient.poisons) {
        const poison = POISON_BASE + po.variant;
        if (cleanse === EXPUNGABLE.includes(poison)) continue;
        if (po.state !== POISON_ACTIVE) continue;
        return yes({ key: patientIsPlayer ? HERB_TEXT.YouSufferFromPoisoning : HERB_TEXT.PatientSuffersFromPoisoning, arg: poisonName(poison) });
      }
      return noNeed;
    }
    case 145: case 146: case 147: case 148: return yes();
    default:
      if (remedy.stat === -1) return noNeed;
      return patient.live[remedy.stat] < patient.permanent[remedy.stat] ? yes() : noNeed;
  }
}

export const PICKER_COLOR = Object.freeze({ unneeded: [0.4, 0.8, 0.4], missing: [0.8, 0.8, 0.8] });

/**
 * The picker's rows [::ShowRemedyPicker]: by the permanent Medical skill, the poisons kept from a creature patient,
 * the label's ingredient list spelled by the SDF font's templates or the short list. Returns {rows, message}.
 */
export function remedyRows({ skill, patientIsPlayer, inventory, patient, sdfFont, templateName }) {
  const rows = [];
  for (const remedy of REMEDIES) {
    if (remedy.requiredSkill > skill) continue;
    if (!patientIsPlayer && POISON_REMEDIES.includes(remedy.name)) continue;
    let label = TEXT_NAME[remedy.name];
    if (remedy.shortIngredients.length > 0) {
      label += sdfFont ? ` (${remedy.ingredients.map((t) => templateName(t)).join(', ')})` : remedy.shortIngredients;
    }
    const needed = isRemedyNeeded(remedy, patient, patientIsPlayer).needed;
    const hasAll = hasAllIngredients(inventory, remedy);
    rows.push({ index: remedyIndex(remedy), label, needed, hasAll, color: !hasAll ? PICKER_COLOR.missing : !needed ? PICKER_COLOR.unneeded : null });
  }
  if (rows.length === 0) return { rows, message: { key: HERB_TEXT.HerbalismUnknown, arg: MEDICAL_SKILL } };
  return { rows, message: null };
}

/** The pick [::RemedyPicker_OnItemPicked]: the bag first, then the need (its own message is shown on the way). */
export function pickRemedy(remedy, inventory, patient, patientIsPlayer) {
  if (!hasAllIngredients(inventory, remedy)) return { create: false, messages: [HERB_TEXT.RemedyIngredientsNotInInventory] };
  const need = isRemedyNeeded(remedy, patient, patientIsPlayer);
  if (need.needed) return { create: true, messages: need.message ? [need.message] : [] };
  return { create: false, messages: [HERB_TEXT.NotNecessary] };
}

/** The making [<CreateRemedy>d__13]: each sound waited min(its length, the cap) in ticks of 0.1; the camera moving or turning interrupts. */
export const creationInterrupted = (moved, turned) => moved > T['penwick.herbalism.interruptMove'] || turned > T['penwick.herbalism.interruptAngle'];
export function creationTicks(remedy, clipLength) {
  const tick = T['penwick.herbalism.tick'];
  return remedy.sounds.map((s) => {
    const length = f(Math.min(clipLength(s), T['penwick.herbalism.clipCap']));
    let n = 0;
    for (let t = 0; t < length; t = f(t + f(tick))) n++;
    return n;
  });
}

/** One of each ingredient taken, scanning the bag by a live index after each removal (the mod's own skip) [::RemoveIngredients]. */
export function removeIngredients(inventory, remedy) {
  const bag = inventory.map((it) => ({ ...it }));
  for (const t of remedy.ingredients) {
    for (let j = 0; j < bag.length; j++) {
      const it = bag[j];
      if (it.quest || it.template !== t) continue;
      if (it.count > 1) it.count -= 1;
      else bag.splice(j, 1);
    }
  }
  return bag;
}

/** The side effect [::ApplySideEffects]: the amount Random.Range(8, 28); nothing for the lethargy pair and the poisons. */
export function sideEffect(remedy, roll) {
  const amount = T['penwick.herbalism.sideEffectMin'] + Math.trunc(roll * (T['penwick.herbalism.sideEffectMax'] - T['penwick.herbalism.sideEffectMin']));
  switch (remedy.description) {
    case 152: case 153: case 174: return { kind: null, amount: 0 };
    case 159: case 172: return { kind: 'magicka', amount };
    case 164: case 165: return { kind: 'health', amount };
    default: return { kind: 'fatigue', amount };
  }
}

/** What the HUD says of the treatment by the healer's Intelligence [::ShowRemedyDescriptiveText]. */
export function descriptiveText(remedy, intelligence) {
  if (intelligence > T['penwick.herbalism.learnedIntelligence']) return { key: HERB_TEXT.TreatPrefix, treatment: TEXT_NAME[remedy.description], quoted: true };
  if (intelligence < T['penwick.herbalism.dimIntelligence']) return { key: HERB_TEXT.StuffMakeThingGood, treatment: null, quoted: true };
  return { key: HERB_TEXT.RemedyApplied, treatment: null, quoted: false };
}

export const tally = (remedy) => (isHardTreatment(remedy.description) ? T['penwick.herbalism.tallyHard'] : T['penwick.herbalism.tallyEasy']);

/**
 * The remedy applied [::ApplyRemedy]: the player's envenomed state ended first; a poison envenoms the player, else the
 * patient takes the bundle; the side effect, the bag and the tally either way.
 */
export function applyRemedy(remedy, { inventory, intelligence, roll }) {
  const envenomed = POISON_REMEDIES.includes(remedy.name);
  const index = remedyIndex(remedy);
  return {
    exitEnvenomed: true,
    bundle: envenomed ? { key: 'Envenomed', chanceBase: index, on: 'player', flags: BUNDLE_FLAGS } : { key: 'Herbal-Remedy', chanceBase: index, on: 'patient', flags: BUNDLE_FLAGS },
    messages: envenomed ? [HERB_TEXT.Envenomed] : [descriptiveText(remedy, intelligence)],
    sideEffect: sideEffect(remedy, roll),
    inventory: removeIngredients(inventory, remedy),
    tally: { skill: MEDICAL_SKILL, amount: tally(remedy) },
  };
}

/** Rounds of the remedy [HerbalRemedy::CalculateDuration]: half the skill for the hard ones, a third for the ointment, else double. */
export function remedyDuration(remedy, casterSkill) {
  const skill = casterSkill ?? T['penwick.herbalism.casterlessDurationSkill'];
  if (remedy.description === 173) return Math.trunc(skill / 3);
  return isHardTreatment(remedy.description) ? Math.trunc(skill / 2) : skill * 2;
}

export const potency = (casterSkill) => f(f(T['penwick.herbalism.potencyBase']) + f((casterSkill ?? T['penwick.herbalism.casterlessRoundSkill']) / T['penwick.herbalism.potencyPerSkill']));

/** A magic round [HerbalRemedy::MagicRound]: the stat it restores and by how much, or the poison it treats. */
export function remedyRound(remedy, casterSkill) {
  const po = potency(casterSkill);
  switch (remedy.description) {
    case 152: case 153: return { kind: 'fatigue', amount: Math.trunc(f(po * T['penwick.herbalism.fatiguePerRound'])) };
    case 154: case 155: return { kind: 'health', amount: Math.trunc(f(po * T['penwick.herbalism.healthPerRound'])) };
    case 156: case 157: return { kind: 'magicka', amount: Math.trunc(f(po * T['penwick.herbalism.magickaPerRound'])) };
    case 158: return { kind: 'poison', potency: po, expungable: false };
    case 159: return { kind: 'poison', potency: po, expungable: true };
    default: return { kind: 'attribute', stat: remedy.stat, amount: 1 + Math.trunc(f(po * T['penwick.herbalism.attributePerRound'])) };
  }
}

/**
 * The poisons treated [HerbalRemedy::TreatPoison]: the expungable ones or the others; a running poison loses minutes,
 * a spent one loses its stat mods. poisons: [{variant, minutesRemaining, statMods: [...]}] -> the same shapes after.
 */
export function treatPoison(poisons, po, expungable) {
  return poisons.map((p) => {
    if (expungable !== EXPUNGABLE.includes(POISON_BASE + p.variant)) return { ...p };
    if (p.minutesRemaining > 1) {
      let cut = f(T['penwick.herbalism.poisonCutBase'] + f(p.minutesRemaining * po));
      if (cut > p.minutesRemaining) cut = p.minutesRemaining;
      let minutes = p.minutesRemaining - Math.trunc(cut);
      if (minutes < T['penwick.herbalism.poisonMinutesFloor']) minutes = 1;
      return { ...p, minutesRemaining: minutes };
    }
    const statMods = p.statMods.map((m) => {
      let v = m - Math.trunc(f(f(m * po) / T['penwick.herbalism.poisonStatDivisor']));
      if (v > -2 && v < 2) v = 0;
      return v;
    });
    return { ...p, statMods };
  });
}

export const resistsParalysis = (remedy) => remedy.name === 145;

/** The envenomed state [Envenomed::Start, ::EnvenomWeapons]: Medical rounds, the blades and bows coated. */
export const envenomRounds = (casterSkill) => casterSkill ?? T['penwick.herbalism.casterlessRoundSkill'];
export const envenomPoison = (remedy) => ENVENOM_POISON[remedy.name] ?? 130;
export const envenomWeapons = (items, remedy) => items.map((it) => (ENVENOMED_SKILLS.includes(it.weaponSkill) ? { ...it, poisonType: envenomPoison(remedy) } : { ...it }));
