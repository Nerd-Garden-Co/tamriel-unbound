// TUO SPELLPACK — THE LAW: our own weather, fire, earth and water spells.
//
// The Weathermancy pack (Nexus 1359) proved the shape - weather-locked casts with
// passive buffs and two destructive finishers - and its permission reserves every
// asset, so NOTHING of its art, text or numbers is here. These are TUO's own
// records: the elements are DFU's classical five (1 fire, 2 cold, 3 poison, 4 shock,
// 5 magic) and every one is built on effects the port already dispatches
// (systems/effects.js): DamageHealth (4,0), ContinuousDamageHealth (1,0),
// Paralyze (0,255) and the buff keys.
//
// THE FINISHERS ARE DELIBERATELY RUINOUS: each costs 90% of the caster's maximum
// magicka (spellpackCost.js) and paralyzes them for three whole seconds
// (spellpackStun.js) - a spell you cannot chain, that leaves you standing in the
// open. That is the balance: raw power paid for in the one resource a mage cannot
// buy back mid-fight.

/** DFU ElementTypes: 1 fire, 2 cold, 3 poison, 4 shock, 5 magic. */
export const EL = Object.freeze({ FIRE: 1, COLD: 2, POISON: 3, SHOCK: 4, MAGIC: 5 });
/** DFU TargetTypes: 0 caster-only, 1 touch, 2 at range, 3 area around caster, 4 area around target. */
export const RANGE = Object.freeze({ SELF: 0, TOUCH: 1, RANGE: 2, AROUND_SELF: 3, AROUND_TARGET: 4 });

/** One effect row in the SPELLS.STD shape the port already reads (formats/spellsStd.js). */
const effect = (type, subType, magLow, magHigh, perLevel, { durBase = 0, durMod = 0, durPer = 0, chance = 100 } = {}) => Object.freeze({
  type, subType,
  durationBase: durBase, durationMod: durMod, durationPerLevel: durPer,
  chanceBase: chance, chanceMod: 0, chancePerLevel: 0,
  magnitudeBaseLow: magLow, magnitudeBaseHigh: magHigh,
  magnitudeLevelBase: 0, magnitudeLevelHigh: 0, magnitudePerLevel: perLevel,
});

/**
 * THE CATALOGUE. `tier` is the pack's own word: `buff` is a passive the mages guild
 * sells cheaply, `finisher` is the 90%-mana, three-second stun spell.
 * `weatherOnly` marks a cast that wants open sky (the host refuses it indoors).
 */
export const SPELLPACK_SPELLS = Object.freeze([
  // ── WEATHER: the four buffs ────────────────────────────────────────────────
  Object.freeze({
    name: 'Summon Storm', element: EL.SHOCK, rangeType: RANGE.SELF, icon: 4, tier: 'buff',
    weatherOnly: true, custom: false,
    effects: Object.freeze([effect(4, 6, 8, 12, 2, { durBase: 6, durMod: 4, durPer: 8 })]),   // Destruction skill buff
  }),
  Object.freeze({
    name: 'Summon Blizzard', element: EL.COLD, rangeType: RANGE.SELF, icon: 7, tier: 'buff',
    weatherOnly: true, custom: false,
    effects: Object.freeze([
      effect(4, 6, 6, 10, 2, { durBase: 6, durMod: 4, durPer: 8 }),
      effect(4, 10, 4, 8, 1, { durBase: 6, durMod: 2, durPer: 6 }),                          // Stealth
    ]),
  }),
  Object.freeze({
    name: 'Clear Skies', element: EL.MAGIC, rangeType: RANGE.SELF, icon: 11, tier: 'buff',
    weatherOnly: true, custom: false,
    effects: Object.freeze([effect(4, 2, 6, 10, 2, { durBase: 4, durMod: 4, durPer: 8 })]),   // Speed
  }),
  Object.freeze({
    name: 'Summon Fog', element: EL.POISON, rangeType: RANGE.SELF, icon: 9, tier: 'buff',
    weatherOnly: true, custom: false,
    effects: Object.freeze([effect(4, 10, 8, 14, 2, { durBase: 6, durMod: 4, durPer: 8 })]),  // Stealth
  }),

  // ── WEATHER: the two finishers ────────────────────────────────────────────
  Object.freeze({
    name: 'Lightning Strike', element: EL.SHOCK, rangeType: RANGE.AROUND_TARGET, icon: 4, tier: 'finisher',
    weatherOnly: true, custom: false,
    effects: Object.freeze([effect(4, 0, 55, 90, 9, { chance: 90 })]),                        // AOE shock damage
  }),
  Object.freeze({
    name: 'Tornado', element: EL.MAGIC, rangeType: RANGE.AROUND_TARGET, icon: 12, tier: 'finisher',
    weatherOnly: true, custom: false,
    effects: Object.freeze([
      effect(1, 0, 30, 48, 5, { durBase: 3, durMod: 2, durPer: 6, chance: 85 }),              // continuous physical
      effect(0, 255, 0, 0, 0, { durBase: 1, durMod: 1, durPer: 3, chance: 60 }),              // paralyze (the knockback's teeth)
    ]),
  }),

  // ── FIRE, EARTH, WATER, AIR: TUO's own four ───────────────────────────────
  Object.freeze({
    name: 'Pyroclasm', element: EL.FIRE, rangeType: RANGE.AROUND_TARGET, icon: 3, tier: 'finisher',
    weatherOnly: false, custom: false,
    effects: Object.freeze([
      effect(4, 0, 70, 115, 11, { chance: 92 }),                                              // the burn, whole
      effect(1, 0, 14, 24, 3, { durBase: 2, durMod: 2, durPer: 4, chance: 75 }),              // and the fire that stays
    ]),
  }),
  Object.freeze({
    name: 'Earthshatter', element: EL.POISON, rangeType: RANGE.AROUND_SELF, icon: 10, tier: 'finisher',
    weatherOnly: false, custom: false,
    effects: Object.freeze([
      effect(4, 1, 45, 70, 7, { chance: 90 }),                                                // fatigue: the legs go
      effect(0, 255, 0, 0, 0, { durBase: 1, durMod: 1, durPer: 2, chance: 55 }),              // pinned under it
    ]),
  }),
  Object.freeze({
    name: 'Maelstrom', element: EL.COLD, rangeType: RANGE.AROUND_TARGET, icon: 7, tier: 'finisher',
    weatherOnly: false, custom: false,
    effects: Object.freeze([
      effect(4, 0, 48, 78, 8, { chance: 88 }),                                                // the drown
      effect(4, 2, 20, 35, 4, { chance: 70 }),                                                // and the magic it tears out
    ]),
  }),
  Object.freeze({
    name: 'Gale Lance', element: EL.SHOCK, rangeType: RANGE.RANGE, icon: 4, tier: 'finisher',
    weatherOnly: false, custom: false,
    effects: Object.freeze([effect(4, 0, 60, 100, 10, { chance: 90 })]),                      // the line of air
  }),
]);

/** The finishers alone, for the cost rule and the stun. */
export const FINISHERS = Object.freeze(SPELLPACK_SPELLS.filter((s) => s.tier === 'finisher').map((s) => s.name));
/** Fast name test the three seams share. */
export const isFinisher = (spell) => !!spell && FINISHERS.includes(spell.name);
/** Every pack spell by name - the vendor's list and the inscribe door. */
export const SPELLPACK_BY_NAME = Object.freeze(new Map(SPELLPACK_SPELLS.map((s) => [s.name, s])));
