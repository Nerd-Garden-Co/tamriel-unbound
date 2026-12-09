// MB-L3b: The Penwick Papers' Scour and Reanimate, the law off the IL [Scour::Start, ::TryGetCorpse, ::CanScour,
// <ScourCorpse>d__14; Reanimate::Start, ::HasRequiredItems, ::GetFilledSoulTraps, ::ShowSoulPicker, ::StartSummoning,
// ::AdjustFactionReps, ::TryGetCorpse, ::CanReanimate, ::Summon, ::AdjustUndeadMinion, ::RollChance, ::GetSoulValue]: the
// vessel in reach, the ritual's needs, the undead raised from a soul. The loot, the spell's cost, the egg and the
// enemy prefab are the host's; a corpse's name is handed in as its kind.
import { PENWICK_TUNABLES } from './penwickTunables.js';

const T = PENWICK_TUNABLES;

export const SCOUR_KEY = 'Scour';
export const REANIMATE_KEY = 'Reanimate';
/** Mysticism (25) scours, Restoration-grouped (27 the IL's MagicSkill) reanimates, as the IL sets them. */
export const SCOUR_SKILL = 25;
export const REANIMATE_SKILL = 27;
export const REANIMATE_COSTS = Object.freeze([10, 40, 300]);
export const SCOUR_VIABLE = Object.freeze([146, 19, 28, 30, 17]);
export const REANIMATE_VIABLE = Object.freeze([146, 32, 33, 19, 15, 28, 30, 17]);
export const SKELETON = 15, ZOMBIE = 17, MUMMY = 19, LICH = 32, ANCIENT_LICH = 33, STRANGE_VESSEL = 146;
export const SOUL_NONE = 65535;
export const HOLY_DAGGER = Object.freeze({ group: 10, template: 270 });
export const SOUL_TRAP = Object.freeze({ group: 27, template: 274 });
export const SOUL_JEWEL = Object.freeze({ group: 25, template: 133, enchantment: [26, 9] });
export const SCOUR_SPLASH = Object.freeze({ archive: 377, record: 1, fps: 15, sound: 87, forward: 0.2, up: 0.3 });
export const RITUAL = Object.freeze({ bloodIndex: 0, sound: 377, egg: { color: [200, 0, 0, 255], asset: 14 }, strangerBark: 456 });
export const NECRO_TEXT = Object.freeze({ NoViableVesselNearby: 'NoViableVesselNearby', MissingHolyDagger: 'MissingHolyDagger', MissingSoulTrap: 'MissingSoulTrap' });
/** The soul's strength by its kind [Reanimate::.cctor], the 43 MobileTypes. */
export const SOUL_STRENGTH = Object.freeze([0, 2, 6, 0, 0, 0, 0, 3, 11, 18, 20, 0, 5, 8, 24, 0, 12, 0, 40, 21, 0, 10, 11, 40, 7, 60, 60, 22, 63, 80, 72, 140, 72, 110, 0, 38, 38, 38, 38, 0, 124, 20, 20]);
/** The player's standing after a raising [::AdjustFactionReps], faction id -> change. */
export const FACTION_REPS = Object.freeze([[450, -1], [26, -3], [21, -9], [29, -3], [27, -1], [35, -3], [24, -4], [33, -4], [22, -3], [12, -6], [305, 4], [3, 5]]);

export const soulValue = (soulType) => (soulType >= 0 && soulType < SOUL_STRENGTH.length ? SOUL_STRENGTH[soulType] : T['penwick.necro.strangerSoul']);

/** A corpse the rite accepts [::CanScour, ::CanReanimate]: a class corpse, or a named one of the viable kinds. */
export const viableVessel = (loot, viable) => loot.isEnemyClass || (loot.kind !== null && viable.includes(loot.kind));

/** The first vessel within 3 and within 25 degrees of forward on the flat [::TryGetCorpse]; null for none. */
export function chooseVessel(loots, viable) {
  for (let i = 0; i < loots.length; i++) {
    const l = loots[i];
    if (!viableVessel(l, viable)) continue;
    if (l.flatAngle >= T['penwick.necro.vesselFacing']) continue;
    return i;
  }
  return null;
}

/** The Scour cast [Scour::Start, <ScourCorpse>d__14]: the vessel becomes a skeleton's corpse holding its loot. */
export function scour(loots) {
  const vessel = chooseVessel(loots, SCOUR_VIABLE);
  if (vessel === null) return { cast: false, messages: [NECRO_TEXT.NoViableVesselNearby], refund: true, vessel: null, corpseOf: null, splash: null, wait: null };
  return { cast: true, messages: [], refund: false, vessel, corpseOf: SKELETON, splash: SCOUR_SPLASH, wait: T['penwick.necro.scourWait'] };
}

/** The filled soul traps in the bag [::GetFilledSoulTraps]: plain traps, then the soul jewels with the enchantment. items: [{group, template, quest, soul, enchantments}]. */
export function filledSoulTraps(items) {
  const found = [];
  items.forEach((it, i) => { if (!it.quest && it.group === SOUL_TRAP.group && it.template === SOUL_TRAP.template && it.soul !== SOUL_NONE) found.push(i); });
  items.forEach((it, i) => {
    if (it.group !== SOUL_JEWEL.group || it.template !== SOUL_JEWEL.template) return;
    if (!(it.enchantments ?? []).some(([t, p]) => t === SOUL_JEWEL.enchantment[0] && p === SOUL_JEWEL.enchantment[1])) return;
    if (it.soul !== SOUL_NONE) found.push(i);
  });
  return found;
}

/** The ritual's needs [::HasRequiredItems]: a holy dagger, then a filled trap. */
export function ritualNeeds(items) {
  if (!items.some((it) => it.group === HOLY_DAGGER.group && it.template === HOLY_DAGGER.template)) return { ready: false, message: { key: NECRO_TEXT.MissingHolyDagger, arg: 'holyDagger' }, traps: [] };
  const traps = filledSoulTraps(items);
  if (traps.length === 0) return { ready: false, message: { key: NECRO_TEXT.MissingSoulTrap, arg: 'soulTrap' }, traps };
  return { ready: true, message: null, traps };
}

/** The Reanimate cast [Reanimate::Start, ::ShowSoulPicker]: refused while one is cast; the needs, the vessel, one trap summons, more pick. */
export function reanimateCast({ alreadyCasting, items, loots }) {
  if (alreadyCasting) return { cast: false, why: 'casting', refund: true, messages: [], vessel: null, traps: [], picker: false };
  const needs = ritualNeeds(items);
  if (!needs.ready) return { cast: false, why: 'needs', refund: true, messages: [needs.message], vessel: null, traps: [], picker: false };
  const vessel = chooseVessel(loots, REANIMATE_VIABLE);
  if (vessel === null) return { cast: false, why: 'vessel', refund: true, messages: [NECRO_TEXT.NoViableVesselNearby], vessel: null, traps: needs.traps, picker: false };
  return { cast: true, why: null, refund: false, messages: [], vessel, traps: needs.traps, picker: needs.traps.length !== 1 };
}

/** Which undead a vessel and a soul make [::Summon]. */
export function raisedKind(vesselKind, soulType) {
  if (vesselKind === SKELETON || vesselKind === LICH || vesselKind === ANCIENT_LICH) {
    if (soulType === LICH) return LICH;
    if (soulType === ANCIENT_LICH) return ANCIENT_LICH;
    return SKELETON;
  }
  if (vesselKind === MUMMY) return MUMMY;
  return ZOMBIE;
}

/** The minion's health and allegiance [::AdjustUndeadMinion, ::RollChance]; rolls [0,1) read in the IL's order. */
export function raiseMinion({ vesselKind, soulType, baseMinHealth, luck, intelligence, chanceValue, casterIsPlayer, casterTeam, rolls }) {
  let used = 0;
  const next = () => rolls[used++];
  const soul = soulValue(soulType);
  const kind = raisedKind(vesselKind, soulType);
  let minHealth;
  if (kind === ZOMBIE) minHealth = T['penwick.necro.zombieHealth'] + Math.trunc(soul / T['penwick.necro.zombieSoulDivisor']);
  else if (kind === SKELETON || kind === MUMMY) minHealth = T['penwick.necro.boneHealth'] + soul;
  else if (kind === LICH) minHealth = T['penwick.necro.lichHealthMin'] + Math.trunc(next() * (T['penwick.necro.lichHealthMax'] - T['penwick.necro.lichHealthMin']));
  else if (kind === ANCIENT_LICH) minHealth = T['penwick.necro.ancientLichHealthMin'] + Math.trunc(next() * (T['penwick.necro.lichHealthMax'] - T['penwick.necro.ancientLichHealthMin']));
  else minHealth = baseMinHealth + soul;
  const maxHealth = minHealth + Math.trunc(luck / T['penwick.necro.luckHealthDivisor']);
  const chance = Math.min(Math.max(chanceValue + (intelligence - T['penwick.necro.chanceIntelligenceShift']) - soul, T['penwick.necro.chanceMin']), T['penwick.necro.chanceMax']);
  const obeys = Math.trunc(next() * 100) < chance;
  return { kind, minHealth, maxHealth, bark: vesselKind === STRANGE_VESSEL ? RITUAL.strangerBark : null, chance, obeys, team: obeys ? (casterIsPlayer ? 1 : casterTeam) : null, rollsUsed: used, name: `Penwick Summoned[${vesselKind}]` };
}

/** The ritual's toll [::StartSummoning]: the caster's blood and breath, the trap spent (a plain one worth 5000), the player's standing. */
export function ritualToll({ trap, casterIsPlayer }) {
  return {
    health: T['penwick.necro.ritualHealth'], fatigue: T['penwick.necro.ritualFatigue'], sound: RITUAL.sound, blood: RITUAL.bloodIndex,
    trap: { soul: SOUL_NONE, value: trap.artifact || trap.enchanted ? null : T['penwick.necro.spentTrapValue'] },
    factions: casterIsPlayer ? FACTION_REPS : [],
  };
}
