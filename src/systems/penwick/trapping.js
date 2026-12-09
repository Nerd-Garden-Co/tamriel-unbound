// MB-L3b: The Penwick Papers' Trapping, the law off the IL [Trapping, TrapTriggerDetection, LunaStick, <LayTrapCoroutine>d__11,
// <Snare>d__21]: the crouched Grab on the ground, the trap picker, the laying, the loot that is the trap, the spring, the
// bundle, the snare's pull and the Luna Stick. The picker window, the sounds, the loot object, the billboard and the
// knockback are the host's.
import { PENWICK_TUNABLES } from './penwickTunables.js';
import { LOCKPICKING_SKILL } from './dirtyTricks.js';

const T = PENWICK_TUNABLES;
// The mod's floats are single: every step rounds as C# would.
const f = Math.fround;

export const ENTITY_PLAYER = 1;
export const ALLY_TEAM = 1;
export const UNDEAD_AFFINITY = 3;
/** MobileBehaviour: the flying and the spectral walk over a trap. */
export const OVER_TRAP_BEHAVIOURS = Object.freeze([1, 3]);
export const LOOT_NAME = 'Menacing Trap';
export const LOOT_BILLBOARD = Object.freeze([216, 38]);
export const LOOT_ADD_FLAGS = Object.freeze({ position: 2, noStack: false });
export const EFFECT_KEY = Object.freeze({ damage: 'ContinuousDamage-Health', paralyze: 'Paralyze', luna: 'Luna-Stick' });
/** The element ints the IL hands the bundles; 4 is the one the mod reads as the poison bundle type. */
export const ELEMENT = Object.freeze({ luna: 0, venom: 4, bomb: 1 });
export const BUNDLE_TYPE = Object.freeze({ spell: 0, poison: 3 });
export const ASSIGN_FLAGS = Object.freeze({ base: 8, luna: 2 });
export const LUNA_ICON = Object.freeze([62, 3]);
export const LUNA_LIGHT = Object.freeze({ color: [158, 240, 180, 255], type: 2 });

export const TRAP_TEXT = Object.freeze({
  NowIsNotTheTime: 'NowIsNotTheTime', YouAreParalyzed: 'YouAreParalyzed', NotWhileSubmerged: 'NotWhileSubmerged',
  TrapsUnknown: 'TrapsUnknown', TrappingInterrupted: 'TrappingInterrupted', TrapIngredientsNotInInventory: 'TrapIngredientsNotInInventory',
});
export const TRAP_NAME = Object.freeze({ 112: 'Snaring', 113: 'Venomous', 114: 'Paralyzing', 115: 'FlamingBomb', 116: 'LunaStick' });
export const LUNA = 116;

const row = (index, name, requiredSkill, reliability, sounds, shortIngredients, ingredients) => Object.freeze({ index, name, requiredSkill, reliability, sounds: Object.freeze(sounds), shortIngredients, ingredients: Object.freeze(ingredients) });

/** The 12 traps in the mod's order [Trapping::.cctor]; the loot's stockedDate carries the index. */
export const TRAPS = Object.freeze([
  row(0, 116, 15, 100, [114, 19], '', [39, 8]),
  row(1, 112, 18, 70, [417, 417], '', [12]),
  row(2, 112, 29, 85, [381, 381], '', [49]),
  row(3, 113, 22, 70, [19, 114], ' (SnakeVenom,Bamboo)', [43, 28]),
  row(4, 113, 31, 80, [19, 114], ' (SnakeVenom,MdTooth)', [43, 57]),
  row(5, 113, 37, 90, [19, 114], ' (SnakeVenom,BgTooth)', [43, 56]),
  row(6, 114, 26, 70, [19, 114], ' (SpdrVenom,Bamboo)', [41, 28]),
  row(7, 114, 33, 80, [19, 114], ' (SpdrVenom,MdTooth)', [41, 57]),
  row(8, 114, 40, 95, [19, 114], ' (SpdrVenom,BgTooth)', [41, 56]),
  row(9, 114, 35, 80, [417, 417], '(GtScorpStngr,RtTndrls)', [47, 12]),
  row(10, 114, 43, 90, [417, 381, 417], '(GtScorpStngr,MummyWr)', [47, 49]),
  row(11, 115, 37, 90, [19, 114], ' (Oil,RtBulb,Sulph)', [252, 13, 69]),
]);

export const trapOf = (stockedDate) => TRAPS.find((t) => t.index === stockedDate) ?? null;

/** The sprung trap's billboard and sound [::ShowTriggerAnimation]. */
export function triggerSplash(trap) {
  switch (trap.name) {
    case 113: return { archive: 377, record: 1, fps: 15, sound: 87, lift: T['penwick.trap.splashLift'] };
    case 114: return { archive: 378, record: 1, fps: 15, sound: 87, lift: T['penwick.trap.splashLift'] };
    case 115: return { archive: 375, record: 1, fps: 15, sound: 89, lift: T['penwick.trap.splashLift'] };
    default: return { archive: 380, record: 2, fps: 10, sound: 417, lift: T['penwick.trap.splashLift'] };
  }
}

/**
 * The crouched Grab on the ground [Trapping::AttemptLayTrap]. p: {hasCollider, distance, crouching, layerDefault,
 * normalAngle, laying, threatened, paralyzed, submerged, point}. Returns {handled, why, messages, location}.
 */
export function attemptLayTrap(p) {
  const no = (why) => ({ handled: false, why, messages: [], location: null });
  const stop = (why, message) => ({ handled: true, why, messages: message ? [message] : [], location: null });
  if (!p.hasCollider) return no('no-collider');
  if (p.distance > T['penwick.trap.reach']) return no('reach');
  if (!p.crouching) return no('standing');
  if (!p.layerDefault) return no('not-ground');
  if (p.normalAngle > T['penwick.trap.floorAngle']) return no('slope');
  if (p.laying) return stop('laying', null);
  if (p.threatened) return stop('threatened', TRAP_TEXT.NowIsNotTheTime);
  if (p.paralyzed) return stop('paralyzed', TRAP_TEXT.YouAreParalyzed);
  if (p.submerged) return stop('submerged', TRAP_TEXT.NotWhileSubmerged);
  return { handled: true, why: null, messages: [], location: [...p.point] };
}

/** Every ingredient has a non-quest item of its template in the bag [::HasIngredients]. */
export const hasIngredients = (trap, items) => trap.ingredients.every((t) => items.some((it) => !it.quest && it.template === t));

export const PICKER_MISSING = Object.freeze([0.8, 0.8, 0.8]);

/** The picker's rows [::ShowTrapPicker] by the permanent Lockpicking skill; missing ingredients grey. */
export function trapRows({ skill, inventory, sdfFont, templateName }) {
  const rows = [];
  for (const trap of TRAPS) {
    if (trap.requiredSkill > skill) continue;
    let label = TRAP_NAME[trap.name];
    if (trap.shortIngredients.length > 0) {
      label += sdfFont ? ` (${trap.ingredients.map((t) => templateName(t)).join(', ')})` : trap.shortIngredients;
    }
    const hasAll = hasIngredients(trap, inventory);
    rows.push({ index: trap.index, label, hasAll, color: hasAll ? null : PICKER_MISSING });
  }
  if (rows.length === 0) return { rows, message: { key: TRAP_TEXT.TrapsUnknown, arg: LOCKPICKING_SKILL } };
  return { rows, message: null };
}

/** The pick [::TrapPicker_OnItemPicked]: the bag or the laying. */
export function pickTrap(trap, inventory) {
  if (!hasIngredients(trap, inventory)) return { lay: false, messages: [TRAP_TEXT.TrapIngredientsNotInInventory] };
  return { lay: true, messages: [] };
}

/** The laying [<LayTrapCoroutine>d__11]: each sound waited min(its length, the cap) in single-float ticks; the camera interrupts. */
export const layInterrupted = (moved, turned) => moved > T['penwick.trap.interruptMove'] || turned > T['penwick.trap.interruptAngle'];
export function layTicks(trap, clipLength) {
  const tick = T['penwick.trap.tick'];
  return trap.sounds.map((s) => {
    const raw = clipLength(s);
    const length = f(raw > T['penwick.trap.clipCap'] ? T['penwick.trap.clipCap'] : raw);
    let n = 0;
    for (let t = 0; t < length; t = f(t + f(tick))) n++;
    return n;
  });
}

/** One item of the template taken from the first non-quest match [::RetrieveIngredient]; null when none. */
export function retrieveIngredient(inventory, template) {
  const bag = inventory.map((it) => ({ ...it }));
  for (let j = 0; j < bag.length; j++) {
    const it = bag[j];
    if (it.quest || it.template !== template) continue;
    if (it.count > 1) it.count -= 1;
    else bag.splice(j, 1);
    return { inventory: bag, item: { template, count: 1, quest: false } };
  }
  return { inventory: bag, item: null };
}

export const lunaPotency = (lockpicking) => f(lockpicking / T['penwick.trap.lunaPotencyDivisor']);

/**
 * The laying done [<LayTrapCoroutine>d__11, ::CreateTrapObject, ::TransferIngredients]: the Luna Stick is a bundle on
 * the player and keeps its ingredients (the mod never takes them); any other trap becomes the loot holding one of each.
 */
export function finishLaying(trap, { inventory, lockpicking, level }) {
  const tally = { skill: LOCKPICKING_SKILL, amount: T['penwick.trap.tally'] };
  if (trap.name === LUNA) {
    return { luna: effectBundle(trap.name, EFFECT_KEY.luna, ELEMENT.luna, lunaPotency(lockpicking), level), loot: null, inventory: inventory.map((it) => ({ ...it })), tally };
  }
  let bag = inventory;
  const items = [];
  for (const t of trap.ingredients) {
    const r = retrieveIngredient(bag, t);
    bag = r.inventory;
    items.push(r.item);
  }
  return { luna: null, loot: { name: LOOT_NAME, billboard: LOOT_BILLBOARD, stockedDate: trap.index, playerOwned: true, customDrop: true, items, addFlags: LOOT_ADD_FLAGS }, inventory: bag, tally };
}

/**
 * The spring [TrapTriggerDetection::OnTriggerEnter, Trapping::TriggerTrap]. victim: {isEnemy, weight, levitating,
 * behaviour, entityType, team, luck, affinity}; the roll a [0,1) for Dice100. Returns {fired, why, chance, splash, effect}.
 */
export function triggerTrap({ stockedDate, lootItems, victim, roll, lockpicking, level }) {
  const trap = trapOf(stockedDate);
  const no = (why) => ({ fired: false, why, chance: null, splash: null, effect: null });
  if (!trap) return no('no-trap');
  if (!hasIngredients(trap, lootItems)) return no('emptied');
  if (victim.isEnemy) {
    if (victim.weight < T['penwick.trap.minWeight']) return no('light');
    if (victim.levitating) return no('levitating');
    if (OVER_TRAP_BEHAVIOURS.includes(victim.behaviour)) return no('over');
  }
  let chance = trap.reliability;
  if (victim.entityType === ENTITY_PLAYER || victim.team === ALLY_TEAM) chance -= victim.luck;
  if (!(Math.trunc(roll * 100) < chance)) return { fired: false, why: 'missed', chance, splash: null, effect: null };
  return { fired: true, why: null, chance, splash: triggerSplash(trap), effect: trapEffects(trap, victim, lockpicking, level) };
}

export const trapPotency = (lockpicking) => f(f(T['penwick.trap.potencyBase']) + f(lockpicking / T['penwick.trap.potencyPerSkill']));

/** What a sprung trap does [::ApplyTrapEffects]: the snare, the venoms spared on the undead, the bomb; the stick nothing. */
export function trapEffects(trap, victim, lockpicking, level) {
  const potency = trapPotency(lockpicking);
  const undead = victim.isEnemy && victim.affinity === UNDEAD_AFFINITY;
  switch (trap.name) {
    case 112: return { kind: 'snare', potency };
    case 113: return undead ? null : { kind: 'bundle', bundle: effectBundle(trap.name, EFFECT_KEY.damage, ELEMENT.venom, potency, level) };
    case 114: return undead ? null : { kind: 'bundle', bundle: effectBundle(trap.name, EFFECT_KEY.paralyze, ELEMENT.venom, f(potency / T['penwick.trap.paralyzeDivisor']), level) };
    case 115: return { kind: 'bundle', bundle: effectBundle(trap.name, EFFECT_KEY.damage, ELEMENT.bomb, f(potency + f(T['penwick.trap.bombBonus'])), level) };
    default: return null;
  }
}

/** The bundle's settings [::ApplyEffectBundle, ::CreateBundle] in single floats. */
export function effectBundle(name, key, element, potency, level) {
  const factor = f(f(T['penwick.trap.levelFactorBase'] + level) / T['penwick.trap.levelFactorDivisor']);
  return {
    name: TRAP_NAME[name], key, element,
    bundleType: element === ELEMENT.venom ? BUNDLE_TYPE.poison : BUNDLE_TYPE.spell,
    durationBase: 1 + Math.trunc(f(T['penwick.trap.durationPerPotency'] * potency)), durationPlus: 0, durationPerLevel: 1,
    chanceBase: T['penwick.trap.chanceBase'],
    magnitudeMin: Math.trunc(f(f(T['penwick.trap.magnitudeMin'] * potency) * factor)),
    magnitudeMax: Math.trunc(f(f(T['penwick.trap.magnitudeMax'] * potency) * factor)),
    caster: 'player',
    flags: ASSIGN_FLAGS.base | (key === EFFECT_KEY.luna ? ASSIGN_FLAGS.luna : 0),
  };
}

/** The snare [<Snare>d__21]: the player is never snared; a foe sheds Strength x 0.0001 (clamped) of the potency a step. */
export const snareReducer = (strength) => Math.min(Math.max(f(strength * f(T['penwick.trap.snareReducerScale'])), f(T['penwick.trap.snareReducerMin'])), f(T['penwick.trap.snareReducerMax']));
export function snareStep(potency, reducer, distance) {
  const left = f(potency - reducer);
  if (distance > T['penwick.trap.snareFree']) return { potency: 0, knockback: null, holds: false };
  if (distance > T['penwick.trap.snareHold']) return { potency: left, knockback: { speed: f(distance * T['penwick.trap.snareSpeed']) }, holds: left > 0 };
  return { potency: left, knockback: null, holds: left > 0 };
}

/** The Luna Stick [LunaStick]: Lockpicking rounds; its light shrinks under eight rounds left. */
export const lunaDuration = (casterSkill) => casterSkill ?? T['penwick.trap.lunaCasterlessSkill'];
export const lunaRange = (roundsRemaining) => (roundsRemaining < T['penwick.trap.lunaDimUnder'] ? roundsRemaining + 1 : T['penwick.trap.lunaRange']);
