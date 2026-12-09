// @ts-check
// MB-L3b: every number of The Penwick Papers 1.0.0's law, as the IL writes them
// (vendor/penwick-papers/il/The-Penwick-Papers.il.txt). The Rust twin declares the same names in tuo_tunables
// (netlaw.penwick.*).
export const PENWICK_TUNABLES = Object.freeze({
  // ── the landmark journal [LandmarkJournalItem::UseItem, ::AreTeleportersNearby, LandmarkJournalPopupWindow] ──
  'penwick.landmark.nearSpot': 5,                  // a remembered spot within this of the feet: forgotten by Forget, no travel to it
  'penwick.landmark.teleporterReach': 40,          // a dungeon teleporter exit within this of the feet: the journal loses its bearings
  'penwick.landmark.fatigueUnit': 64,              // raw fatigue per point (DFU's)
  'penwick.landmark.tiredFloor': 10,               // fatigue points under which the journal refuses
  // ── the journey [LandmarkJournalListPickerWindow::LocationPicker_OnItemPicked, ::HandleTravelCost] ──
  'penwick.landmark.rideDistance': 60,             // beyond this outdoors a horse or cart carries you (no walking fatigue)
  'penwick.landmark.dungeonDistanceScale': 4,      // a dungeon's winding passages
  'penwick.landmark.streetwiseDivisor': 40,        // town: the distance shaved by 1 - 1/sqrt(Streetwise / this)
  'penwick.landmark.nightScale': 1.3,              // town at night
  'penwick.landmark.walkSpeedBase': 0.6,           // walking: seconds a unit = this + numerator / Speed
  'penwick.landmark.walkSpeedNumerator': 60,
  'penwick.landmark.secondsPerFatigue': 6,         // raw fatigue = seconds / this
  'penwick.landmark.walkFatigueScale': 2,          // walking: x encumbrance factor x this
  'penwick.landmark.athleticismScale': 0.8,
  'penwick.landmark.improvedAthleticismScale': 0.6,
  // ── the dungeon's spores [::CheckForDungeonIncident] ──
  'penwick.landmark.sporesLevel': 5,               // only from this level
  'penwick.landmark.sporesLuckBase': 130,          // trunc((base - luck) / divisor) x distance / 100
  'penwick.landmark.sporesLuckDivisor': 50,
  'penwick.landmark.sporesMin': 0.3,
  'penwick.landmark.sporesMax': 10,
  // ── the town's night: thugs [::CheckForThugs, ::SpawnThugs] ──
  'penwick.landmark.thugsBase': 3,                 // distance / 100 x this (x crimeWave instead under a crime wave), clamped
  'penwick.landmark.thugsCrimeWave': 6,
  'penwick.landmark.thugsMin': 3,
  'penwick.landmark.thugsMax': 15,
  'penwick.landmark.hearingAvert': 40,             // Acute Hearing's Dice100 to circumvent the ambush
  'penwick.landmark.improvedHearingAvert': 70,
  'penwick.landmark.thugsPerLevels': 8,            // trunc(level / this) + 1 thugs
  'penwick.landmark.thugsGangCoin': 50,            // Dice100 for the rogues' gang over the warriors'
  // ── the town's day: plague [::CheckForPlague] ──
  'penwick.landmark.plagueLuckBase': 130,          // (base - luck) / divisor x distance / 100, clamped
  'penwick.landmark.plagueLuckDivisor': 25,
  'penwick.landmark.plagueMin': 1,
  'penwick.landmark.plagueMax': 15,
  // ── the town's day: cutpurses [::CheckForCutpurse, ::HandleLostGold, ::SnatchItem] ──
  'penwick.landmark.cutpurseBase': 3.5,
  'penwick.landmark.cutpurseCrimeWave': 7,
  'penwick.landmark.cutpurseMin': 3,
  'penwick.landmark.cutpurseMax': 20,
  'penwick.landmark.lostGoldMin': 60,              // Random.Range(min, max): max exclusive
  'penwick.landmark.lostGoldMax': 150,
  'penwick.landmark.snatchedGoldMin': 10,
  'penwick.landmark.snatchedGoldMax': 200,
  // ── the grappling hook [GrapplingHook::AttemptHook, ::FindUpperLedgeAnchor, ::FindLowerLedgeAnchor, ::SetHook, <ThrowHook>d__11, FPSGrapplingHook, RopeClimbing] ──
  'penwick.hook.maxRopeLength': 14,              // the drop probed under the anchor, and the rope when nothing is under it
  'penwick.hook.floorGap': 0.4,                  // the rope stops this short of the floor it finds
  'penwick.hook.minRopeLength': 3,               // a shorter drop is no place for a rope
  'penwick.hook.wearChance': 70,                 // Dice100: a throw frays the rope by wearAmount
  'penwick.hook.wearAmount': 1,
  'penwick.hook.upperStandoff': 0.05,            // the upper ledge: off the face by this, headroom probed up by headroom
  'penwick.hook.upperHeadroom': 0.5,
  'penwick.hook.upperInset': 0.1,                // ... stepped in over the edge by this, the top probed down by headroom
  'penwick.hook.upperEdgeStandoff': 0.05,        // the anchor sits this far in from the edge
  'penwick.hook.lowerPull': 0.02,                // the lower ledge: pulled back toward the player by this, lifted by lift
  'penwick.hook.lowerLift': 0.05,
  'penwick.hook.lowerReach': 0.6,                // ... the far edge probed this far on, the anchor sunk by sink past it
  'penwick.hook.lowerSink': 0.1,
  'penwick.hook.lowerClear': 0.1,                // ... a sphere of this must be clear there
  'penwick.hook.lowerEdgeStandoff': 0.05,
  'penwick.hook.throwUpRise': 1.3,               // an anchor this far above the feet is thrown up to (the flying hook)
  'penwick.hook.nearThrow': 4,                   // an anchor this close is set in the hand, no throw
  'penwick.hook.sheathWait': 0.1,                // seconds after the weapon is sheathed
  'penwick.hook.flightSpeed': 7,                 // units a second the flying hook travels; a throw down waits distance / this
  'penwick.hook.throwVolumeDivisor': 40,         // the throw's volume = distance / this
  'penwick.hook.windUpStart': 0.01,
  'penwick.hook.windUpRate': 20,                 // the wind-up's step = the frame's seconds x this, fixed at the throw
  'penwick.hook.windUpBase': 0.3,                // the wind-up's top = base + clamp(distance / perUnit, 0, cap), 1 past fullAt
  'penwick.hook.windUpPerUnit': 14,
  'penwick.hook.windUpCap': 0.7,
  'penwick.hook.windUpFullAt': 12,
  'penwick.hook.windUpLeastStep': 0.005,         // the eased step never smaller than this
  'penwick.hook.hookSink': 0.06,                 // the set hook hangs this far under the anchor
  'penwick.hook.hookPixelsPerUnit': 70,          // the hook picture's size (140 hi-res)
  'penwick.hook.hookPixelsPerUnitHi': 140,
  'penwick.hook.flyingPixelsPerUnit': 40,
  'penwick.hook.ropeWidth': 0.05,
  'penwick.hook.ropeTextureRepeat': 10,          // the rope texture repeats length x this
  'penwick.hook.ropeColliderWiden': 2,           // the rope's box collider, widened across
  'penwick.hook.creakEvery': 2,                  // seconds between creak rolls while the rope is climbed
  'penwick.hook.creakChance': 2,                 // Dice100 a creak sounds ...
  'penwick.hook.creakCoin': 50,                  // ... Creak1 on this Dice100, else Creak2
  'penwick.hook.creakVolume': 0.5,
  'penwick.hook.climbReach': 0.06,               // on the rope: within the controller's radius + this of it ...
  'penwick.hook.climbHeightPad': 1,              // ... and within (rope height + this) / 2 of its middle
  // ── the lockpick mini-game [LockpickWindow::CheckLockpickGame, ::AttemptQuickPick, ::.ctor, ::Update, ::AdjustTumbler, ::ShiftTumbler, ::UnlockDoor] ──
  'penwick.lockpick.reach': 3.2,                 // the door within this of the eye, and the game cancelled past it
  'penwick.lockpick.magicLockAt': 20,            // a lock of this and more is magic: no pick, no game
  'penwick.lockpick.buildingLockCap': 19,        // a building's quality capped here as its lock
  'penwick.lockpick.gameSkill': 10,              // the game opens only with this much Lockpicking
  'penwick.lockpick.picksBase': 2,               // picks to open = base + lock / perLock
  'penwick.lockpick.picksPerLock': 4,
  'penwick.lockpick.spawnBase': 2.6,             // a lane's spawn delay = base - log10(logBase + lock) ...
  'penwick.lockpick.spawnLogBase': 10,
  'penwick.lockpick.tumblerHeightBase': 34,      // a tumbler is (base - lock) / divisor tall
  'penwick.lockpick.tumblerHeightDivisor': 2,
  'penwick.lockpick.tumblerWidth': 5,
  'penwick.lockpick.fallBase': 750,              // a tumbler falls (base - reflexes x perReflex) x the frame / sqrt(Lockpicking) a frame
  'penwick.lockpick.fallPerReflex': 100,
  'penwick.lockpick.tinkerWindow': 0.3,          // a tinker clip when Random.Range(0, this) < the frame
  'penwick.lockpick.lightDark': 0.9,             // the plate's shade = clamp(dark - the player's light, min, 1)
  'penwick.lockpick.lightMin': 0.1,
  'penwick.lockpick.rewardBase': 1,              // the tally on opening = base + lock / perLock
  'penwick.lockpick.rewardPerLock': 3,
  // ── the dirty tricks: peep and chock [DirtyTricks::CheckAttemptTrick, ::ChockDoor, ::UnchockDoor, <PeepDoor>d__28] ──
  'penwick.tricks.blindRange': 4.5,
  'penwick.tricks.chockRange': 3.2,
  'penwick.tricks.diversionBeyond': 5,           // a diversion wants a floor or wall farther than this
  'penwick.tricks.bootRange': 6,
  'penwick.tricks.peepReach': 0.6,               // the door's hit point this close across the floor
  'penwick.tricks.chockFacing': 90,              // the door is chocked only facing against its swing: the angle past this
  'penwick.tricks.chockSkill': 20,               // Lockpicking under this cannot chock
  'penwick.tricks.chockPerSkill': 5,             // the jam's lock = Lockpicking / this - 1, capped
  'penwick.tricks.chockLockCap': 19,
  'penwick.tricks.peepUnderReach': 5,            // crouched: the floor under the door within this
  'penwick.tricks.peepUnderLift': 0.1,
  'penwick.tricks.peepXDivisor': 15,             // the hole's place along the door from its world x: (|x mod 10| - 5) / this
  'penwick.tricks.peepXShift': 5,
  'penwick.tricks.peepYDivisor': 12,             // ... and its height from its world z: |z mod 10| / this - lift
  'penwick.tricks.peepYLift': 0.15,
  'penwick.tricks.peepSettle': 0.3,              // seconds before the keys are read
  // ── enhanced info [EnhancedInfo::ShowCreatureInfo, ::GetActiveEffectDescriptions, ::GetDisposition, ::GetDescriptor, ::GetWeatherClimateDescriptors] ──
  'penwick.info.exhaustedUnder': 2,              // raw fatigue under this reads Exhausted
  'penwick.info.darkUnder': 0.03,                // a lit creature under this grayscale is a silhouette or a sense
  'penwick.info.reactionBand': 20,               // the disposition's bands: reaction / this in -4..4
  'penwick.info.troubleMax': 70,                 // the region's trouble capped here against a 0..99 roll
  'penwick.info.aspiringQuality': 8,             // a shop better than this makes its aspiring commoners aspiring, not disgusted
  'penwick.info.shopQualitySpan': 20,            // a shop's quality 0..20 picks its merchant's word
  'penwick.info.morningUntil': 10,               // the hour up to which the heat and the cold bite less often
  // ── herbalism [Herbalism::AttemptRemedy, ::ApplySideEffects, ::ApplyRemedy, ::ShowRemedyDescriptiveText, HerbalRemedy::MagicRound, ::TreatPoison, ::CalculateDuration, Envenomed::Start, <CreateRemedy>d__13::MoveNext] ──
  'penwick.herbalism.reach': 2.5,                // the Grab on the ground or the patient within this
  'penwick.herbalism.floorAngle': 25,            // the ground's normal within this of up
  'penwick.herbalism.sideEffectMin': 8,          // Random.Range(min, max) of fatigue, health or magicka lost to the remedy
  'penwick.herbalism.sideEffectMax': 28,
  'penwick.herbalism.tallyHard': 60,             // Medical tallied by the treatment: the odd ones hard, the rest easy
  'penwick.herbalism.tallyEasy': 40,
  'penwick.herbalism.learnedIntelligence': 50,   // Intelligence over this reads the treatment's name
  'penwick.herbalism.dimIntelligence': 35,       // ... under this, grunts
  'penwick.herbalism.potencyBase': 0.1,          // a round's potency = base + Medical / perSkill
  'penwick.herbalism.potencyPerSkill': 100,
  'penwick.herbalism.fatiguePerRound': 16,       // potency x these, truncated
  'penwick.herbalism.healthPerRound': 14,
  'penwick.herbalism.magickaPerRound': 18,
  'penwick.herbalism.attributePerRound': 3,      // attribute healed 1 + trunc(potency x this)
  'penwick.herbalism.poisonCutBase': 1,          // minutes cut = base + minutes x potency, capped at the minutes
  'penwick.herbalism.poisonMinutesFloor': 3,     // under this the poison is left a minute
  'penwick.herbalism.poisonStatDivisor': 1.5,    // a poison's stat mods shrink by mod x potency / this; -2..2 clears
  'penwick.herbalism.casterlessRoundSkill': 30,  // Medical assumed for a round without a caster
  'penwick.herbalism.casterlessDurationSkill': 25,
  'penwick.herbalism.clipCap': 2,                // seconds of each sound waited, at most
  'penwick.herbalism.tick': 0.1,                 // seconds per wait
  'penwick.herbalism.interruptMove': 0.4,        // the camera moved this far or ...
  'penwick.herbalism.interruptAngle': 20,        // ... turned this far interrupts
  // ── trapping [Trapping::AttemptLayTrap, ::TriggerTrap, ::ApplyTrapEffects, ::ApplyEffectBundle, <LayTrapCoroutine>d__11, <Snare>d__21, LunaStick] ──
  'penwick.trap.reach': 2.5,                     // the crouched Grab on the Default-layer ground within this
  'penwick.trap.floorAngle': 30,                 // the ground's normal within this of up
  'penwick.trap.interruptMove': 0.3,             // the camera moved this far or ...
  'penwick.trap.interruptAngle': 20,             // ... turned this far interrupts the laying
  'penwick.trap.clipCap': 2,                     // seconds of each sound waited, at most
  'penwick.trap.tick': 0.1,
  'penwick.trap.tally': 3,                       // Lockpicking tallied per trap laid
  'penwick.trap.lunaPotencyDivisor': 10,         // the Luna Stick's potency = live Lockpicking / this
  'penwick.trap.minWeight': 10,                  // a foe lighter than this in classic units walks over the trap
  'penwick.trap.potencyBase': 0.1,               // a sprung trap's potency = base + live Lockpicking / perSkill
  'penwick.trap.potencyPerSkill': 100,
  'penwick.trap.paralyzeDivisor': 2.5,           // the paralyzing trap's potency, divided
  'penwick.trap.bombBonus': 0.2,                 // the flaming bomb's potency, added
  'penwick.trap.durationPerPotency': 8,          // rounds 1 + trunc(this x potency)
  'penwick.trap.levelFactorBase': 5,             // the magnitude's level factor (base + level) / divisor
  'penwick.trap.levelFactorDivisor': 2,
  'penwick.trap.magnitudeMin': 2,                // magnitude trunc(min x potency x factor) .. trunc(max x potency x factor)
  'penwick.trap.magnitudeMax': 10,
  'penwick.trap.chanceBase': 100,
  'penwick.trap.snareReducerScale': 0.0001,      // the snared foe's Strength x this, clamped, shed from the potency each step
  'penwick.trap.snareReducerMin': 0.001,
  'penwick.trap.snareReducerMax': 0.02,
  'penwick.trap.snareFree': 3,                   // past this from the snare the foe is free
  'penwick.trap.snareHold': 1,                   // past this it is pulled back at distance x speed
  'penwick.trap.snareSpeed': 5,
  'penwick.trap.snareTick': 0.2,
  'penwick.trap.lunaDimUnder': 8,                // the Luna Stick's light shrinks to rounds + 1 under this many rounds
  'penwick.trap.lunaRange': 8,
  'penwick.trap.lunaCasterlessSkill': 25,        // Lockpicking assumed for a stick without a caster
  'penwick.trap.splashLift': 0.1,                // the sprung trap's billboard above the loot
  // ── the laid trap's trigger [Trapping::SetTrigger, TrapTriggerDetection::OnTriggerEnter] (MB-L3f): no volume of its own, the pile's loot box as droppedLoot.js sizes it for the activate ray ──
  'penwick.trap.pileHalfWidth': 0.5,
  'penwick.trap.pileHeight': 0.6,
  // ── blinding [DirtyTricks::CheckEnemyBlindAttempt, ::AttemptBlindByPlayer, ::AttemptBlind, ::BlindVictim, Blind] ──
  'penwick.blind.enemyFrameChance': 1,           // a sneaky foe's per-frame Dice100 to try at all
  'penwick.blind.enemyCooldown': 300,            // seconds between the foes' tries
  'penwick.blind.enemyReach': 4.5,               // the foe's target within this, sighted, with sight at least this
  'penwick.blind.nearby': 14,                    // the entities looked over
  'penwick.blind.facing': 45,                    // forwards within this of opposite are facing
  'penwick.blind.playerCooldownBase': 140,       // the player's seconds between tries = (base - Luck) / divisor
  'penwick.blind.playerCooldownDivisor': 6,
  'penwick.blind.resistantSave': 50,             // a resistant kind's Dice100 to shrug it off
  'penwick.blind.sneakyLevelScale': 3,           // the victim's Streetwise less level x this (sneaky) ...
  'penwick.blind.levelScale': 2,                 // ... or this; a foe trickster's Pickpocket less level x this
  'penwick.blind.chanceBase': 40,                // Dice100 of base + trickster's - victim's, clamped
  'penwick.blind.chanceMin': 5,
  'penwick.blind.chanceMax': 95,
  'penwick.blind.knockUnder': 5,                 // a victim slower than this is pushed back at the knock speed
  'penwick.blind.knockSpeed': 3.797468423843384,
  'penwick.blind.splashDrop': 0.3,               // the blood at half the victim's height less this, 0.2 forward
  'penwick.blind.splashForward': 0.2,
  'penwick.blind.rounds': 2,                     // the Blind bundle: DurationBase, +1 per level
  'penwick.blind.sightRadius': 1.7,              // a blinded foe's sight
  'penwick.blind.loudnessDivisor': 4,            // hearing = speed x loudness / this, clamped to 1.3..its own
  'penwick.blind.hearingFloor': 1.3,
  'penwick.blind.acuteHearing': 1.5,             // Acute Hearing's hearing x this ...
  'penwick.blind.improvedAcuteHearing': 1.3,     // ... or this when improved (the mod's own order)
  'penwick.blind.loseTargetSpan': 2.5,           // out of hearing, Random.Range(0, this) < the frame loses the target
  'penwick.blind.armorMetal': 0.9,               // an armor piece's loudness by material ...
  'penwick.blind.armorSoft': 0.3,
  'penwick.blind.feetGrounded': 4,               // ... the feet's x this on the ground, the legs' x this, the chest's x this
  'penwick.blind.legsGrounded': 2,
  'penwick.blind.chestScale': 0.5,
  'penwick.blind.luckPivot': 50,                 // loudness less (Luck - pivot) / 100, then x (100 - Stealth) / 100
  'penwick.blind.fadeIn': 3,                     // the player's sight back over this many seconds
  // ── diversion and the boot [DirtyTricks::RefillPebblesOfSkulduggery, ::AttemptDiversion, <DoDiversion>d__23, ::CheckKnockAttempt] ──
  'penwick.diversion.refillCooldown': 20,        // seconds between the pebbles' refills, Dice100(Luck) for +9 up to full
  'penwick.diversion.refill': 9,
  'penwick.diversion.cooldownBase': 20,          // without the pebbles, seconds between throws = base - Luck / divisor
  'penwick.diversion.cooldownLuckDivisor': 8,
  'penwick.diversion.castRadius': 0.25,          // the sphere cast ahead for a sighted foe
  'penwick.diversion.castReach': 4.5,
  'penwick.diversion.pebbleCost': 9,             // the pebbles' condition per throw, kept over 0
  'penwick.diversion.lift': 0.1,                 // the target above the hit along its normal
  'penwick.diversion.delayPerDistance': 0.1,     // seconds before the clatter per unit thrown
  'penwick.diversion.nearby': 14,                // the foes looked over for the lure
  'penwick.diversion.linger': 4,                 // seconds the target stays
  'penwick.boot.fatigue': 22,                    // fatigue x the athletic factor (1, 0.8, 0.6 improved)
  'penwick.boot.athleticism': 0.8,
  'penwick.boot.improvedAthleticism': 0.6,
  'penwick.boot.reach': 2.3,                     // the kick's ray ahead
  'penwick.boot.universityLevelScale': 2.5,      // Monster University: a monster's Dodging less trunc(level x this)
  'penwick.boot.attackingPenalty': 20,           // the victim's Dodging less these
  'penwick.boot.unfacingPenalty': 30,
  'penwick.boot.blindPenalty': 20,
  'penwick.boot.paralyzedPenalty': 40,
  'penwick.boot.chanceBase': 50,                 // Dice100 of base + kicker's - victim's, clamped
  'penwick.boot.chanceMin': 10,
  'penwick.boot.chanceMax': 90,
  'penwick.boot.strengthDivisor': 10,            // speed = the run toward + Strength / this
  'penwick.boot.sureBonus': 1.3,                 // x this past a chance of 100
  'penwick.boot.massReference': 700,             // x reference / classic weight, clamped
  'penwick.boot.speedMax': 30,
  'penwick.boot.swimmingDivisor': 3,
  'penwick.boot.tally': 3,                       // Critical Strike tallied per landed kick
  // ── advancement and the pack [SkillAdvancement::CalculateSkillUsesForAdvancement, ::CalculatePlayerLevel, EncumbranceDetails::CollectEncumbranceData] ──
  'penwick.advance.statMin': 10,                 // the governing attribute clamped here before the factor
  'penwick.advance.statMax': 100,
  'penwick.advance.statShift': 9,                // the factor 1 / sqrt((stat - shift) / span)
  'penwick.advance.statSpan': 50,
  'penwick.advance.overStatPenalty': 2,          // a skill at or over its attribute needs this many times the uses
  'penwick.advance.levelBase': 1.04,             // the vanilla base ^ level ...
  'penwick.advance.usesScale': 2,                // ... x this / divisor + 1, the vanilla shape
  'penwick.advance.usesDivisor': 5,
  'penwick.advance.levelOffset': 28,             // level = floor((skill sum gained + this) / skills per level)
  'penwick.advance.skillPerLevel': 15,           // the vanilla 15; the player's Advancement.SkillPerLevel overrides
  'penwick.pack.goldKg': 0.0025,                 // a gold piece in kilograms
  // ── loot [Loot::AddItems, ::AddItem, ::AddSoulTrap, ::AddPotionOfSeekingItems, ::AddLightingItems, ::AddArrows, ::AddGrapplingHook] ──
  'penwick.loot.lampChance': 40,                 // in a dungeon, Dice100 for the lamp with fuel Random.Range(0, 90), else the candles
  'penwick.loot.lampFuelMax': 90,
  'penwick.loot.oilChance': 60,                  // each further oil flask while Dice100 holds
  'penwick.loot.candleChance': 50,               // each further candle while Dice100 holds
  'penwick.loot.arrowChance': 60,                // Dice100 for arrows Random.Range(2, 20)
  'penwick.loot.arrowMin': 2,
  'penwick.loot.arrowMax': 20,
  'penwick.loot.recipeDivisor': 4,               // the recipe at chance / this, the potion at chance / potionDivisor
  'penwick.loot.potionDivisor': 2,
  'penwick.loot.soulEmptyChance': 70,            // Dice100 to empty the found soul trap; a soul over this value or over level x perLevel is emptied too
  'penwick.loot.soulValueMax': 100,
  'penwick.loot.soulPerLevel': 5,
  // ── seeking [Seeking::Start, ::MagicRound, ::AddState, ::ShowDirections] ──
  'penwick.seeking.roundsDivisor': 2,            // rounds = live Intelligence / this, the same stacked
  'penwick.seeking.threatPenalty': 50,           // the round's Dice100 of Intelligence / divisor, less this under threat
  'penwick.seeking.cooldown': 6.5,               // seconds between directions
  'penwick.seeking.here': 3,                     // within this the target is this place
  'penwick.seeking.pace': 5,                     // units per pace in the directions, at most paces
  'penwick.seeking.paces': 20,
  'penwick.seeking.sector': 45,                  // the compass sector, the half-sector the rounding
  'penwick.seeking.halfSector': 22.5,
  // ── necromancy [Scour::TryGetCorpse, <ScourCorpse>d__14, Reanimate::RollChance, ::StartSummoning, ::AdjustUndeadMinion] ──
  'penwick.necro.vesselReach': 3,                // a corpse within this of the caster ...
  'penwick.necro.vesselFacing': 25,              // ... within this of forward on the flat
  'penwick.necro.scourWait': 0.15,               // seconds before the old corpse goes
  'penwick.necro.ritualHealth': 1,               // the caster's blood for the ritual
  'penwick.necro.ritualFatigue': 20,
  'penwick.necro.spentTrapValue': 5000,          // a spent plain soul trap's worth
  'penwick.necro.chanceIntelligenceShift': 10,   // the rite's Dice100 of the spell's chance + Intelligence - this - the soul's strength, clamped
  'penwick.necro.chanceMin': 3,
  'penwick.necro.chanceMax': 97,
  'penwick.necro.zombieHealth': 52,              // a zombie's least health + soul / divisor
  'penwick.necro.zombieSoulDivisor': 4,
  'penwick.necro.boneHealth': 17,                // a skeleton's or mummy's least health + the soul
  'penwick.necro.lichHealthMin': 50,             // a lich's least health Random.Range(min, max) ...
  'penwick.necro.ancientLichHealthMin': 75,      // ... and an ancient lich's
  'penwick.necro.lichHealthMax': 165,
  'penwick.necro.luckHealthDivisor': 12,         // the most health = the least + Luck / this
  'penwick.necro.strangerSoul': 50,              // a soul past the table's 43 kinds
  // ── wind walk [WindWalk::StartFlying, ::ConstantEffect, ::CheckCollision, ::AddState, ::Reset] ──
  'penwick.wind.liftOff': 0.02,                  // the first velocity, straight up
  'penwick.wind.teleportJump': 2,                // a frame's move past this is a teleport, not velocity
  'penwick.wind.exitFrames': 3,                  // frames held still after coming outside
  'penwick.wind.diagonal': 0.7071,               // the vanilla diagonal limit
  'penwick.wind.ceilingSpan': 200,               // a climb over 1 eases by (1 - floor distance / this)
  'penwick.wind.thrustDivisor': 5,               // the steer x the frame / this ...
  'penwick.wind.dragMagnitudeScale': 3,          // ... less the velocity / (magnitude x this)
  'penwick.wind.bounceOff': 0.05,                // pushed off a wall along its normal by this
  'penwick.wind.softImpact': 4,                  // the impact speed less this hurts by its square
  'penwick.wind.flashOver': 2,                   // ... and flashes over this
  'penwick.wind.feetSlack': 0.1,                 // a hit within the radius + this of the feet is a landing
  'penwick.wind.hardOver': 7,                    // a landing or crash over this plays the hard sound
  'penwick.wind.resetLevitateSpeed': 4,          // the levitate speed put back on a reset
  // ── summoning [CreateAtronach::TryGetSpawnLocation, ::RollChance, ::AdjustAtronach, SummonImp::TryGetSpawnLocation] ──
  'penwick.summon.capsuleHalf': 0.4,             // the spot's clearance capsule: half height and radius
  'penwick.summon.capsuleRadius': 0.4,
  'penwick.summon.impLift': 1,                   // the imp's spot raised this much
  'penwick.summon.chanceIntelligenceDivisor': 4, // the atronach's Dice100 of the spell's chance + Intelligence / this, clamped
  'penwick.summon.chanceMin': 3,
  'penwick.summon.chanceMax': 97,
  'penwick.summon.magnitudeMin': 1,              // the magnitude clamped before the health
  'penwick.summon.magnitudeMax': 100,
  'penwick.summon.atronachHealth': 23,           // the least health = this + magnitude; the most + Luck / divisor
  'penwick.summon.luckHealthDivisor': 12,
  // ── the minions [PenwickMinion] ──
  'penwick.minion.pushActivateDistance': 2.5,      // a Grab within this pushes a minion
  'penwick.minion.followDistance': 2.5,            // the follow distance this + Random.Range(jitterMin, jitterMax)
  'penwick.minion.followJitterMin': -0.3,
  'penwick.minion.followJitterMax': 0.7,
  'penwick.minion.maxFollowersWillpowerDivisor': 30, // followers at most Willpower / this
  'penwick.minion.renegadeChance': 50,             // over the cap, each follower turns on Dice100(this)
  'penwick.minion.controlHealthDivisor': 5,        // a stray minion is reclaimed on Dice100(Willpower - MaxHealth / this)
  'penwick.minion.renegadeSight': 50,              // a renegade's senses
  'penwick.minion.renegadeHearing': 25,
  'penwick.minion.sight': 12,                      // a minion's senses
  'penwick.minion.hearing': 4,
  'penwick.minion.firstEquipDelay': 4,             // seconds before the first equipment check
  'penwick.minion.equipInterval': 2,               // seconds between equipment checks
  'penwick.minion.regenerateInterval': 10,         // seconds between regenerations
  'penwick.minion.regenerateHealth': 1,
  'penwick.minion.regenerateFatigue': 1,
  'penwick.minion.regenerateMagicka': 1,
  'penwick.minion.eyeHeight': 0.7,                 // the sight ray leaves the feet lifted this
  'penwick.minion.scanFrames': 20,                 // a blind minion scans for foes every this many frames
  'penwick.minion.enemyScanRadius': 10,
  'penwick.minion.enemyScanBest': 100,             // the nearest foe starts past this
  'penwick.minion.lostTargetDistance': 4,          // an unseen target past this is dropped
  'penwick.minion.leashDistance': 12,              // a fighting follower past this returns
  'penwick.minion.teleportDistance': 15,           // past this, behind the player, the minion teleports
  'penwick.minion.teleportBehindAngle': 60,
  'penwick.minion.teleportBackProbe': 3,           // the ray behind the player
  'penwick.minion.teleportBehindOffset': 2,        // the spot two back and one up
  'penwick.minion.teleportClearRadius': 0.65,
  'penwick.minion.teleportGroundProbe': 3,         // the minion's own ground, down this
  'penwick.minion.teleportAlign': 4,
  'penwick.minion.proxyHearing': 20,               // hearing while chasing the proxy
  'penwick.minion.giveUpTimer': 200,
  'penwick.minion.pushProbe': 4,                   // the push ray's reach
  'penwick.minion.pushWallBack': 0.1,              // the proxy this short of a wall
  'penwick.minion.pushReach': 5,                   // the proxy this far with no wall
  'penwick.minion.pushSeconds': 1.5,
  'penwick.minion.repositionDistance': 6,          // a follower this far on a load is moved
  'penwick.minion.repositionTries': 20,
  'penwick.minion.repositionSpread': 3,            // Random.Range(-this, this) on x and z
  'penwick.minion.repositionLift': 0.3,
  'penwick.minion.repositionGroundProbe': 4,
  'penwick.minion.repositionCapsuleHalf': 0.4,
  'penwick.minion.repositionCapsuleRadius': 0.4,
  'penwick.minion.questCheckInterval': 1,          // seconds between quest-target checks
  'penwick.minion.questReach': 5,
  'penwick.minion.lootReach': 2,                   // player-owned loot within this is picked over
  'penwick.minion.volumeLow': 0.2,                 // MinionSoundVolume 1 / 2 / else
  'penwick.minion.volumeMid': 0.4,
  'penwick.minion.volumeFull': 1,
  // ── the illusory decoy [IllusoryDecoy, <RunDecoy>d__41] ──
  'penwick.decoy.magnitudeMin': 1,
  'penwick.decoy.magnitudeMax': 100,
  'penwick.decoy.maintainStatDivisor': 3,          // each round Dice100(the decoy's language skill + Willpower / this + Personality / this)
  'penwick.decoy.agitateInterval': 1.5,
  'penwick.decoy.agitateJitter': 0.4,              // the first agitation Random.Range(-this, this) early or late
  'penwick.decoy.agitatePersonalityDivisor': 2,    // the agitation skipped on Dice100.FailedRoll(Personality / this)
  'penwick.decoy.agitateRadiusDivisor': 7,         // the radius Personality / this + base
  'penwick.decoy.agitateRadiusBase': 2,
  'penwick.decoy.proximityMagnitudeDivisor': 250,  // an unconcealed caster within 1 - magnitude / this ends the decoy
  'penwick.decoy.missileScan': 5,
  'penwick.decoy.missileHit': 0.4,
  'penwick.decoy.dodgeCasterReach': 5,             // a missile's caster past this is not dodged
  'penwick.decoy.dodgeMagnitudeScale': 0.008,      // the sidestep magnitude x this
  'penwick.decoy.dodgeSideChance': 50,
  'penwick.decoy.lookingDownPitchMin': 45,         // the camera pitched past this (to the max) scans the far reaches
  'penwick.decoy.lookingDownPitchMax': 90,
  'penwick.decoy.capsuleHalf': 0.3,
  'penwick.decoy.capsuleRadius': 0.4,
  'penwick.decoy.destinationReach': 50,
  'penwick.decoy.destinationBack': 0.02,
  'penwick.decoy.genderChance': 50,                // the decoy female on Dice100(this) ...
  'penwick.decoy.genderFaction': 29,               // ... unless the player stands over the reputation with this faction
  'penwick.decoy.genderReputation': 30,
  'penwick.decoy.chanceToHitModifier': -200,
  'penwick.decoy.dodgingScale': 4,                 // Dodging = clamp(magnitude x this, 1, max) + the monster bonus
  'penwick.decoy.dodgingMax': 1000,
  'penwick.decoy.monsterDodging': 160,
  'penwick.decoy.streetwise': 500,
  'penwick.decoy.handToHand': 1,
  'penwick.decoy.stealth': 0,
  'penwick.decoy.willpower': 10,
  'penwick.decoy.strength': 20,
  'penwick.decoy.agility': 100,
  'penwick.decoy.armor': 60,
  'penwick.decoy.lightY': 1.3,                     // the dark's yellow light at (0, y, z)
  'penwick.decoy.lightZ': 0.8,
  'penwick.decoy.groundAltitude': 2.4,             // under this the decoy is set on the ground ...
  'penwick.decoy.groundAlign': 3,
  'penwick.decoy.flyingLift': 1.5,                 // ... and a flyer lifted this
  'penwick.decoy.blinkDelay': 0.1,                 // the arrival blink from this ...
  'penwick.decoy.blinkStep': 0.01,                 // ... down by this a step
  'penwick.decoy.arriveDistance': 1.5,             // at the target within this, or stalled under arriveStill a poll
  'penwick.decoy.arriveStill': 0.05,
  'penwick.decoy.arrivePoll': 0.1,
  'penwick.decoy.restSight': 2,                    // the arrived decoy's senses
  'penwick.decoy.restHearing': 2,
  'penwick.decoy.altitudeProbe': 20,               // the altitude ray; past it the altitude reads the probe
  'penwick.decoy.flyingAltitudeFrom': 2.3,         // a flyer when the spot is over this ...
  'penwick.decoy.flyingAltitudeTo': 3.3,           // ... or the destination over this ...
  'penwick.decoy.flyingAltitudePath': 4,           // ... or the path over this at any step
  'penwick.decoy.flyingPathStep': 2.5,
  'penwick.decoy.bestSkillBand': 6,                // the skills within this of the best share the pick
  // ── the summoning egg [SummoningEgg, <Hatch>d__9] ──
  'penwick.egg.placeholderWait': 0.05,
  'penwick.egg.innerScale': 0.95,
  'penwick.egg.lightRange': 5,
  'penwick.egg.lightIntensity': 1,
  'penwick.egg.yScaleStart': 0.01,
  'penwick.egg.xzShrink': 0.1,                     // the shell's width the creature's less this
  'penwick.egg.midHeightScale': 0.5,
  'penwick.egg.growFraction': 0.01,                // a step grows the shell this of the mid height
  'penwick.egg.glowRate': 8,                       // the glow |cos(time x this)|
  'penwick.egg.spin': 16,                          // degrees a step
  'penwick.egg.stepWait': 0.02,
  // ── lost in the streets [::CheckForTownIncident] ──
  'penwick.landmark.lostBase': 70,                 // Dice100(base - Streetwise x scale)
  'penwick.landmark.lostStreetwiseScale': 7,
  'penwick.landmark.lostInDarkBase': 30,           // at night, Dice100(base - Streetwise)
  // ── the mod's own frame [ThePenwickPapersMod::CheckForActivationAction, ::StartOneShotMouseAction] (MB-L3d) ──
  'penwick.activate.rayReach': 16,                 // the activation ray from the camera
  'penwick.activate.clickDelay': 0.1,              // the vanilla click held off after a swallowed activation
  'penwick.activate.modeSwitchCountdown': 3,       // frames before a one-shot mouse mode falls back to the stored one
  // ── the list pickers [ListPickerWindow::ParentPanel_OnMouseClick] ──
  'penwick.picker.minTimePresented': 0.0833,       // a click beside the list cancels only after this long
  // ── the hand wave [FPSHandWave::OnGUI] ──
  'penwick.handWave.speed': 5,                     // the hand crosses the screen in 1/this seconds
  // ── the threat [Utility::IsPlayerThreatened, ::CanSeePlayer] ──
  'penwick.threat.nearby': 14,                     // a hostile foe within this, on the player, with a clear cast
  'penwick.threat.castRadius': 0.2,
  // ── the HUD line [Utility::AddHUDText] (MB-L3f) ──
  'penwick.hud.dwellBase': 0.8,                    // seconds a line stays: base + its length x perChar
  'penwick.hud.dwellPerChar': 0.03,
});

/** The value of a Penwick number (the ruleset may carry another). */
export const penwickTunable = (key) => {
  const v = PENWICK_TUNABLES[key];
  if (v === undefined) throw new Error(`penwickTunable: ${key} is not declared`);
  return v;
};
