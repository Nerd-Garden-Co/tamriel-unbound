// ROADS 24: A VENDORED MOD'S OWN SWITCHES. DFU's settings model is its
// 171 keys and nothing else (settings.test.js pins the count), and a
// mod's switches are not DFU's - in DFU they live in the mod's own
// modsettings, under the Mods menu. So they live here: one small store,
// keyed by the vendor folder, with the mod's own names, defaults and
// descriptions exactly as its modsettings ships them. localStorage-
// backed through the port's ONE storage seam where there is storage,
// in-memory where there is not, so the worker and node both read
// defaults without a DOM.

import { vendorPackDefs, packModRows } from './vendorPacks.js';   // the packs' switches, declared by pack.json
import { appStorage } from './appStorage.js';   // the one storage seam - localStorage lives there alone
import { isRulesetModKey } from './modSettingsAuthority.js';   // G keys are the ruleset's, P keys the player's
import { modRuleValue, setModRule, _resetModRules } from './modRules.js';   // the ruleset's value of a G key, online and off
import { isOnlinePage } from './online/onlineLane.js';
import { ceilingClamp } from './modKeyCeiling.js';   // OWNER CORRECTION (line): a view / fog key is the player's, under the server's ceiling
import { FOOT_SKIN_COUNT, CLASS_SKINS, classSkinLabel } from '../player/classSkins.js';   // the class skins past the mod's sixteen
import { t, localizedText } from './textManager.js';   // L10N4: every setting's description and option names in the player's language, read when they are read; DFU's own key where it has the same word

const STORE_KEY = 'dfjs-mod-settings';

/** L10N4: A LIST OF WORDS, READ IN THE PLAYER'S LANGUAGE. A MultipleChoiceKey's option names (and a slider's labels)
 *  are indexed by the value a setting stores, so the list stays one frozen array whose length and order are the
 *  mod's; each entry is a getter over its own text-core call - read when the pane reads it, never at module load - and
 *  a plain string (a key's own name) stands as it is. */
const lazyWords = (...words) => Object.freeze(Object.defineProperties([], Object.fromEntries(
  words.map((w, i) => [i, typeof w === 'function' ? { get: w, enumerable: true } : { value: w, enumerable: true }]))));
/** The two lists several keys share: Shield Widget's three stances, Eye Of The Beholder's nine automatic views. */
const SHIELD_STANCES = lazyWords(() => t('mods.shieldWidget.option.hide', 'Hide'), () => t('mods.shieldWidget.option.offScreen', 'Off-screen'), () => t('mods.shieldWidget.option.corner', 'Corner'), () => t('mods.shieldWidget.option.ready', 'Ready'));
const EOTB_VIEWS = lazyWords(() => t('mods.eyeOfTheBeholder.option.dontChange', 'Don\'tChange'), () => t('mods.eyeOfTheBeholder.option.firstPerson', 'FirstPerson'), () => t('mods.eyeOfTheBeholder.option.thirdPerson', 'ThirdPerson'));

/** Every vendored mod that has switches, by vendor key. Names, defaults
 *  and descriptions are the mod's own (Basic Roads 1.3.1 modsettings).
 *  `author` is the manifest's ModAuthor (Basic Roads: its README's),
 *  and the Mods pane puts it IN THE TITLE (Nerd-Garden-Co: "place each
 *  creator's name in the mod title").
 *  L10N4: every key's `description` is a getter over `t('mods.<vendor>.<Key>.description', ...)` and every list of
 *  option names (or labels) a `lazyWords`, so each reads in the player's language at the moment it is read - the
 *  English is the mod's own, byte for byte. Titles and authors are names, and stay as they are. */
const MOD_SETTINGS_SHIPPED = Object.freeze({
  // DYNAMIC SKIES 2.3.4 (BadLuckBurt and carademono). Its own two
  // sections, names and descriptions as modsettings.json ships them
  // (FogDensity/densitySetting; SnowSizeAndNumberOfParticles/*), plus
  // `Enabled`, which is the port's: DFU enables a mod by listing it, and
  // the port has no mod list, so the whole sky is one switch here. A
  // key with `min`/`max` is a SliderIntKey and reads as an integer.
  // OFF by
  // default. The mod's look - 512-pixel cloud sheets drawn nearest and
  // its own colour posterise - is the pixelation Nerd-Garden-Co named, and it is
  // the mod's to keep; the port's own dome is the enhanced lane's sky
  // and the mod is a choice in the Mods pane (Ledger row DS1).
  // every mod's `Enabled` defaults TRUE - this one, Meaner Monsters,
  // the Physical Combat And Armor Overhaul and Unleveled Loot alike -
  // and the Mods pane is where a player turns one off. While this one
  // is on the mod's skybox is the enhanced lane's sky, as DS1 shipped
  // it - with the volumetric clouds over it and the Pixelated sky
  // switch on it; the port's own dome draws while it is off.
  'dynamic-skies': Object.freeze({
    title: 'Dynamic Skies',
    author: 'BadLuckBurt and carademono',
    keys: Object.freeze({
      Enabled: Object.freeze({ default: true, get description() { return t('mods.dynamicSkies.Enabled.description', 'Dynamic Skies\u2019 procedural skybox in place of the port\u2019s own dome, under the enhanced environments: its sun and scattering, textured cloud layers per weather, twinkling stars, both moons on their orbits, its fog colors and distances, its longer sunrise and sunset, and a lightning flash under thunder. Off returns the port\u2019s own procedural sky.'); } }),
      densitySetting: Object.freeze({ default: 1, min: 1, max: 10, get description() { return t('mods.dynamicSkies.densitySetting.description', 'Makes fog thicker'); } }),
      ActivatePixelSnow: Object.freeze({ default: false, get description() { return t('mods.dynamicSkies.ActivatePixelSnow.description', 'Turn the pixel snow replacement on or off'); } }),
      MinParticleSize: Object.freeze({ default: 100, min: 100, max: 800, get description() { return t('mods.dynamicSkies.MinParticleSize.description', 'Minimum snow particle size'); } }),
      MaxParticleSize: Object.freeze({ default: 300, min: 100, max: 800, get description() { return t('mods.dynamicSkies.MaxParticleSize.description', 'Maximum snow particle size'); } }),
      // the description is the mod's, verbatim - the pane shows it as the author wrote it. (The value is read and logged by the mod and never applied; carried as it ships.)
      MaxParticles: Object.freeze({ default: 20, min: 15, max: 20, get description() { return t('mods.dynamicSkies.MaxParticles.description', 'Maximum number of snow flake particles (multiplied by 1000)'); } }),
    }),
  }),
  // WORLD TOOLTIPS 1.1 (jefetienne). The mod ships exactly
  // ONE key, and its description is the author's own word for word -
  // it exists so the main quest's puzzles are not given away by a
  // label on the thing you are meant to find for yourself.
  // `Enabled` is the port's, as it is for every vendored mod.
  'world-tooltips': Object.freeze({
    title: 'World Tooltips',
    author: 'jefetienne',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.worldTooltips.Enabled.description', 'A name under the crosshair for what you’re looking at: a person, a shop and its opening hours, a '
            + 'door and its lock, where an exit leads, a lever, a wheel, a ladder, a bookshelf, a Daedra waiting to '
            + 'be summoned. With it off, you still see what a chest or body holds.');
        },
      }),
      HideDefaultInteractTooltip: Object.freeze({
        default: false,
        get description() { return t('mods.worldTooltips.HideDefaultInteractTooltip.description', 'Enable to not give a default indication on interactable objects that may have been intended to be secret, particularly regarding puzzles in the main quest.'); },
      }),
    }),
  }),
  // READIED SPELLCASTING HANDS 1.3 (jefetienne, the World Tooltips author). The mod ships no modsettings - it is
  // on when it is listed - so `Enabled` is the port's alone (MO1: on by default), and its description is written here.
  'readied-spellcasting-hands': Object.freeze({
    title: 'Readied Spellcasting Hands',
    author: 'jefetienne',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        description: 'Your casting hands come up and hold while a readied spell waits for your click, where the screen '
          + 'stood empty until the cast. Spells on yourself go at once and raise nothing.',
      }),
    }),
  }),
  'seasons-iliac-bay': Object.freeze({
    title: 'Seasons of the Iliac Bay',
    author: 'RosyTheRascal',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.seasonsIliacBay.Enabled.description', 'Seasonal looks for the trees, rocks and plants: autumn, spring and winter, in the wilds and in '
            + 'town. The textures ship with the port; your own copy of the mod, added through Your own textures, is read first.');
        },
      }),
    }),
  }),
  // LOW POLY TREES 5 (SquidKamer). No modsettings of its own - 253 prefabs - so one switch: the
  // port's Enabled, read once when the world loads (a flip reaches it as it next loads). The player's own online: it
  // changes how the trees are drawn, never where they stand.
  'low-poly-trees': Object.freeze({
    title: 'Low Poly Trees',
    author: 'SquidKamer',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        description: 'The wilderness’s trees, bushes and stumps in 3D, made from the original game’s own tree pictures, '
          + 'out to the whole view distance. They change with Seasons of the Iliac Bay and with winter.',
      }),
    }),
  }),
  // AUDIT BASIC ROADS (BR3, Nerd-Garden-Co: "can you do an audit on
  // basic roads, I dont think its working"). THIS MOD HAD NO `Enabled`
  // AND NO GATE - the only one of the six. MO1 gave every mod the
  // switch and defaulted it TRUE; this one was missed, so Basic Roads
  // was not enabled-by-default, it was UNCONDITIONAL: world.js called
  // loadModRoads() with nothing to ask, and a player could neither see
  // that it was on nor turn it off. OFF does not mean a roadless map -
  // the port has had its OWN network since ROADS 3 and it is the
  // fallback for a map his arrays cannot load. So the switch reads the
  // way Dynamic Skies' does: on, the mod's network 1:1; off, the
  // port's own, generated from the player's map.
  'roads-hazelnut': Object.freeze({
    title: 'Basic Roads',
    author: 'Hazelnut',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.roadsHazelnut.Enabled.description', 'Hazelnut’s roads, tracks, rivers and streams across the whole Iliac Bay, painted onto the land. Off '
            + 'uses the port’s own roads, built from the towns on your map, so there are roads either way.');
        },
      }),
      SmoothRoads: Object.freeze({ default: true, get description() { return t('mods.roadsHazelnut.SmoothRoads.description', 'Enables light smoothing of road surfaces, disable for minor extra performance.'); } }),
      RiversAndStreams: Object.freeze({ default: false, get description() { return t('mods.roadsHazelnut.RiversAndStreams.description', 'Enables rendering of rivers and streams on terrain'); } }),
    }),
  }),
  // WORLD OF DAGGERFALL 2.0 (Kamer). No modsettings of its own -
  // `Enabled` alone (DFU enables a mod by listing it), the Meaner
  // Monsters precedent. Read once, at the world's mount: the loader's
  // instance list is built for the life of the world (LocationLoader.cs
  // hangs it off the Start state), so a flip reaches the next world.
  'world-of-daggerfall': Object.freeze({
    title: 'World of Daggerfall',
    author: 'Kamer',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.worldOfDaggerfall.Enabled.description', 'More to find in the wilderness: bandit camps and forts, ruins, shrines, mountains and rock fields '
            + 'across the Iliac Bay, with bandits, bears and treasure, and a camp outside Privateer’s Hold.');
        },
      }),
      // WOD-PEAKS (the owner of the pyramid massifs in the Wrothgarian Mountains: "i actually would prefer
      // [them removed everywhere] BUT can you place more rounded not SUPER HUGE mountains?"): the port's own switch, off -
      // the mod's Mountains layouts are ARCH3D pebbles stretched by hundreds and thousands into faceted spires up to 1.4 km
      // tall (world/worldOfDaggerfall/wodRockUv.js). The rounded mountains the land stands instead are the landforms' (world/landforms.js
      // LANDFORM8). Online the room's (onlineLane.js): the layouts level the ground and stand collidable rock.
      Mountains: Object.freeze({
        default: false,
        description: 'Stand the mod\'s mountain layouts - giant angular rock spires (the landforms raise rounded mountains instead).',
      }),
    }),
  }),
  // AQUATIC SPRITES 1.0 (Cliffworms). No modsettings of
  // its own - three world-data blocks, so one switch: the port's Enabled,
  // the gate DFU's mod list is (a mod that is off is a mod DFU never
  // loaded; scenes/modWorldData.js reads it at the door).
  'aquatic-sprites': Object.freeze({
    title: 'Aquatic Sprites',
    author: 'Cliffworms',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.aquaticSprites.Enabled.description', 'Seaweed, coral and shells placed in three flooded dungeon blocks. The original game ships these sprites but '
            + 'never uses them; they come from your own game files.');
        },
      }),
    }),
  }),
  // DETAILED SHIPS 1.0.0 (Cliffworms). No modsettings of
  // its own - two building records and thirteen pictures - so one switch.
  'detailed-ships': Object.freeze({
    title: 'Detailed Ships',
    author: 'Cliffworms',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.detailedShips.Enabled.description', 'Your ship, rebuilt inside and out. Outside: rigging, crates and barrels, a small boat, a rudder and '
            + 'railings. Below deck: quarters for you and the crew, a kitchen, a cargo hold, an armory, a shrine to '
            + 'Kynareth, and sailors to talk to.');
        },
      }),
    }),
  }),
  // BEAUTIFUL VILLAGES OF DAGGERFALL 1.4.2 and BEAUTIFUL
  // CITIES OF DAGGERFALL 0.5.0 (carademono). No modsettings of their own -
  // 7,317 and 410 places laid out again, their blocks with them - so one
  // switch each: the port's Enabled, read once when the game loads
  // (scenes/modWorldData.js latches it - a town never moves under the
  // player), online the room's (systems/online/onlineLane.js).
  'beautiful-villages': Object.freeze({
    title: 'Beautiful Villages of Daggerfall',
    author: 'carademono',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        description: 'Villages, hamlets, farms, manors and temples laid out again, and roadside taverns rebuilt. A '
          + 'house, room or quest building you hold keeps its town as you found it.',
      }),
    }),
  }),
  'beautiful-cities': Object.freeze({
    title: 'Beautiful Cities of Daggerfall',
    author: 'carademono',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        description: 'The cities laid out again - districts, walls, gates, markets and docks. A house, room or quest '
          + 'building you hold keeps its city as you found it.',
      }),
    }),
  }),
  // NEXUS (2026-11-26): the Cities Overhauled Team's and dotWayton's nine location overhauls - world data only,
  // one switch each, read once as the game loads (scenes/modWorldData.js latches it), online the room's.
  'locations-overhauled-shedungent': Object.freeze({
    title: 'Locations Overhauled - Shedungent',
    author: 'Cities Overhauled Team',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() { return t('mods.locationsOverhauledShedungent.Enabled.description', 'Shedungent, the Wrothgarian castle of the main quest, with its grounds and halls laid out again by the Cities Overhauled Team. Off returns the classic’s own.'); },
      }),
    }),
  }),
  'guilds-overhauled-dark-brotherhood': Object.freeze({
    title: 'Guilds Overhauled - Dark Brotherhood',
    author: 'Cities Overhauled Team',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() { return t('mods.guildsOverhauledDarkBrotherhood.Enabled.description', 'The Dark Brotherhood’s sanctuaries rebuilt inside and out, in every town that lays one (663 of them), and three variants for the town mods to lay. Off returns the classic’s own.'); },
      }),
    }),
  }),
  'guilds-overhauled-knights-of-the-horn': Object.freeze({
    title: 'Guilds Overhauled - Knights of the Horn',
    author: 'Cities Overhauled Team',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() { return t('mods.guildsOverhauledKnightsOfTheHorn.Enabled.description', 'The Knights of the Horn’s halls at Lainlyn and six other towns rebuilt inside and out. Off returns the classic’s own.'); },
      }),
    }),
  }),
  'guilds-overhauled-thieves': Object.freeze({
    title: 'Guilds Overhauled - Thieves',
    author: 'Cities Overhauled Team',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() { return t('mods.guildsOverhauledThieves.Enabled.description', 'The Thieves Guild’s halls rebuilt inside and out, in the 674 towns of the Iliac Bay that lay them. Off returns the classic’s own.'); },
      }),
    }),
  }),
  'cities-overhauled-armourers': Object.freeze({
    title: 'Cities Overhauled - Armourers',
    author: 'Cities Overhauled - Team',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() { return t('mods.citiesOverhauledArmourers.Enabled.description', 'The armorers’ shops rebuilt across High Rock and Hammerfell - twelve blocks in some 700 towns, and one shop’s interior redone. Off returns the classic’s own.'); },
      }),
    }),
  }),
  'forts-overhauled-woodborne-hall': Object.freeze({
    title: 'Forts Overhauled - Woodborne Hall',
    author: 'dotWayton',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() { return t('mods.fortsOverhauledWoodborneHall.Enabled.description', 'Woodborne Hall, near Wayrest, rebuilt into a fully fledged estate. Off returns the classic’s own.'); },
      }),
    }),
  }),
  'locations-overhauled-privateers-hold': Object.freeze({
    title: 'Locations Overhauled - Privateer’s Hold',
    author: 'dotWayton',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() { return t('mods.locationsOverhauledPrivateersHold.Enabled.description', 'Privateer’s Hold’s exterior laid out again - the entry fixed and the boat taken away, as the author says. Off returns the classic’s own.'); },
      }),
    }),
  }),
  'cities-overhauled-orsinium': Object.freeze({
    title: 'Cities Overhauled - Orsinium',
    author: 'Cities Overhauled Team',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() { return t('mods.citiesOverhauledOrsinium.Enabled.description', 'Orsinium grown from one block into a walled city of thirty - its walls, market, guilds and homes laid out by the Cities Overhauled Team. Off returns the classic’s own.'); },
      }),
    }),
  }),
  'forts-overhauled-llugwych': Object.freeze({
    title: 'Forts Overhauled - Llugwych',
    author: 'Cities Overhauled Team',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() { return t('mods.fortsOverhauledLlugwych.Enabled.description', 'Castle Llugwych rebuilt as a small rural fort, where the classic’s own map mistakenly stands Direnni Tower’s exterior. Off returns the classic’s own.'); },
      }),
    }),
  }),
  // NEXUS: dotWayton's new village - one switch, read once as the game loads, online the room's.
  'village-of-fishguard': Object.freeze({
    title: 'Village of Fishguard (Vanilla+)',
    author: 'dotWayton',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() { return t('mods.villageOfFishguard.Enabled.description', 'Fishguard, a hand-made fishing village on Betony’s north coast with a cave beneath it - two new blocks and a dungeon, added to the map by dotWayton. Off leaves Betony as the classic drew it.'); },
      }),
    }),
  }),
  // NEXUS: four orc-hovel interiors keyed to a block (RESIOS00.RMB) no mod here ships - HELD by the owner
  // (vendor/orcish-hovel/README.md), so the switch ships OFF; on, the records wait for a block that never asks.
  'orcish-hovel': Object.freeze({
    title: 'Orcish Hovel',
    author: 'Unnamed (Nexus mod 1266)',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: false,
        get description() { return t('mods.orcishHovel.Enabled.description', 'Four orc-hovel interiors keyed to a block (RESIOS00) no mod here ships - held off until the mod that ships it arrives. On, they wait for it; nothing changes.'); },
      }),
    }),
  }),
  // NEXUS: Daggerfall Expanded Textures - the flats and the three models the location overhauls lay,
  // the referenced subset on the web (vendor/det/README.md), the whole bundle in the Rust build. One switch, the
  // texture door's and the model door's alike; the player's own.
  'det': Object.freeze({
    title: 'Daggerfall Expanded Textures',
    author: 'Ninelan-Ruinar',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() { return t('mods.det.Enabled.description', 'Ninelan-Ruinar’s billboards - the animals, people, goods and clutter the overhauled towns and forts place - and the banners of Orsinium and Ykalon, drawn as the author made them. Off, the port’s own stand-ins draw where it has them.'); },
      }),
    }),
  }),
  // WARM ASHES - SHIPS 1.1 (Kamer). No modsettings of its
  // own - a travel hook, a quest action and six world-data variants - so
  // one switch.
  'warm-ashes-ships': Object.freeze({
    title: 'Warm Ashes - Ships',
    author: 'Kamer',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.warmAshesShips.Enabled.description', 'Sailing somewhere by ship, one trip in four is attacked by pirates. You fight on your own deck with '
            + 'your crew (a ship is lent to you if you don’t own one), and once the boarders are beaten you land '
            + 'where you were going.');
        },
      }),
    }),
  }),
  // WORLD EVENTS - RAIDING PARTIES 1.1 (Kamer, made for
  // this port). No modsettings of its own - one script - so one switch.
  'world-events-raiding-parties': Object.freeze({
    title: 'World Events - Raiding Parties',
    author: 'Kamer',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.worldEventsRaidingParties.Enabled.description', 'Knights, bandits or orcs raid towns across the Bay for two hours at a time. Be there and they come '
            + 'for you, with the town guard fighting beside you. Beat 15 to 25 of them to free the town and raise '
            + 'your standing in the region. Made for this port. Online, everyone in the town fights the same raid.');
        },
      }),
    }),
  }),
  // DAGGERFALL ENEMY EXPANSION 1.3.4 - Kamer and Kab's bestiary, ported in slices.
  'daggerfall-enemy-expansion': Object.freeze({
    get title() { return t('mods.daggerfallEnemyExpansion.title', 'Daggerfall Enemy Expansion'); },
    author: 'Kamer & Kab',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.daggerfallEnemyExpansion.Enabled.description', 'Fifty new enemies and the law that places them: thirty-five monsters, fifteen classes and the careers they are built from, drawn in your own copy of the original game.');
        },
      }),
    }),
  }),
  // FORAGING 1.7 (Harbinger451). No modsettings of
  // its own - six tools, five foods, a quest pack - so one switch.
  'foraging': Object.freeze({
    title: 'Foraging',
    author: 'Harbinger451',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.foraging.Enabled.description', 'Gather in the wilderness: chop wood with a Wood-Axe, mine gems and metals with a Pick-Axe, cut '
            + 'plants with a Sickle, rob graves with a Spade, fish with a Fishing-Net and forage for food with a '
            + 'Basket. Only by day, away from towns and enemies, and your attributes, the climate and the season '
            + 'decide what you find.');
        },
      }),
    }),
  }),
  // DW-A : ILIAC PUDDLE NO MORE 1.2.2 (jet082). Its one section,
  // General, restated flat with the section in front of each name (the
  // Immersive Footsteps convention), in the shipped order with the shipped
  // defaults, ranges and descriptions - the typo in "Spawn underwate
  // enemies" is the mod's own. Plus the port's `Enabled` (MO1: on). The
  // steppers are the Mods pane's: a metre for the depth, a twentieth on
  // the 0..1 sliders, a quarter on the swim multiplier (its floor).
  'iliac-puddle-no-more': Object.freeze({
    title: 'Iliac Puddle No More',
    author: 'jet082',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.iliacPuddleNoMore.Enabled.description', 'A real sea under the water: the seafloor drops away from every coast, up to 250 meters deep, with '
            + 'swimming in open water, a breath meter, fish, weed and coral, shipwrecks and sunken loot, and '
            + 'whatever lives in the deep.');
        },
      }),
      'General.WaterDepth': Object.freeze({ default: 250.0, min: 5.0, max: 250.0, float: true, step: 1, get description() { return t('mods.iliacPuddleNoMore.General.WaterDepth.description', 'Maximum water depth'); } }),
      'General.SpawnWaterSurfaces': Object.freeze({ default: true, get description() { return t('mods.iliacPuddleNoMore.General.SpawnWaterSurfaces.description', 'Render visible water surfaces'); } }),
      'General.SpawnUnderwaterEnemies': Object.freeze({ default: true, get description() { return t('mods.iliacPuddleNoMore.General.SpawnUnderwaterEnemies.description', 'Spawn underwater enemies'); } }),
      'General.EnemyFrequency': Object.freeze({ default: 0.3, min: 0.0, max: 1.0, float: true, step: 0.05, get description() { return t('mods.iliacPuddleNoMore.General.EnemyFrequency.description', 'Enemy frequency rate'); } }),
      // SEA-CAP (a player: "puddle no more is too aggressive ... it summoned an army of everything"; Nerd-Garden-Co:
      // "Yes, cap at 32"): THE PORT'S DEFAULT IS 32, not the 128 the mod ships (vendor modsettings.json). The pulse
      // fills every sea pixel within 200 m of an outdoor player from nothing to the cap in about two seconds, each foe
      // hostile and told where the player is, and in a browser a hundred and twenty-eight of them is a crowd the AI
      // cannot carry. The range is the mod's own - a player offline may still raise it to 256. Ledger A.
      'General.MaxLiveEnemies': Object.freeze({ default: 32, min: 0, max: 256, get description() { return t('mods.iliacPuddleNoMore.General.MaxLiveEnemies.description', 'Maximum live underwater enemies'); } }),
      'General.PassiveFishFrequency': Object.freeze({ default: 0.8, min: 0.0, max: 1.0, float: true, step: 0.05, get description() { return t('mods.iliacPuddleNoMore.General.PassiveFishFrequency.description', 'Fish frequency rate'); } }),
      'General.MaxLiveFish': Object.freeze({ default: 720, min: 0, max: 1080, get description() { return t('mods.iliacPuddleNoMore.General.MaxLiveFish.description', 'Maximum live passive fish'); } }),
      'General.SpawnUnderwaterDecorations': Object.freeze({ default: true, get description() { return t('mods.iliacPuddleNoMore.General.SpawnUnderwaterDecorations.description', 'Decorate the seafloor'); } }),
      'General.DecorationPopulateRadius': Object.freeze({ default: 2, min: 1, max: 3, get description() { return t('mods.iliacPuddleNoMore.General.DecorationPopulateRadius.description', 'Decoration spawning radius in map pixels (3 = full loaded ring, no pop-in)'); } }),
      'General.DecorationFrequency': Object.freeze({ default: 0.3, min: 0.0, max: 1.0, float: true, step: 0.05, get description() { return t('mods.iliacPuddleNoMore.General.DecorationFrequency.description', 'Decoration rate'); } }),
      'General.MaxDecorationsPerTile': Object.freeze({ default: 1080, min: 64, max: 2160, get description() { return t('mods.iliacPuddleNoMore.General.MaxDecorationsPerTile.description', 'Max decorations per map pixel (lower = better performance)'); } }),
      'General.SeafloorLootRate': Object.freeze({ default: 0.5, min: 0.0, max: 1.0, float: true, step: 0.05, get description() { return t('mods.iliacPuddleNoMore.General.SeafloorLootRate.description', 'Random loot rate'); } }),
      'General.MaxLiveLootObjects': Object.freeze({ default: 192, min: 0, max: 256, get description() { return t('mods.iliacPuddleNoMore.General.MaxLiveLootObjects.description', 'Maximum isolated loot objects'); } }),
      'General.TreasureClusterRate': Object.freeze({ default: 0.3, min: 0.0, max: 1.0, float: true, step: 0.05, get description() { return t('mods.iliacPuddleNoMore.General.TreasureClusterRate.description', 'Wreckage treasure rate'); } }),
      'General.MaxLiveTreasureClusters': Object.freeze({ default: 12, min: 0, max: 32, get description() { return t('mods.iliacPuddleNoMore.General.MaxLiveTreasureClusters.description', 'Maximum wrecks'); } }),
      'General.TreasureCove': Object.freeze({ default: false, get description() { return t('mods.iliacPuddleNoMore.General.TreasureCove.description', 'Increased loot multipliers + loot quality'); } }),
      'General.WaterSurfaceTopTransparency': Object.freeze({ default: 0.7, min: 0.0, max: 1.0, float: true, step: 0.05, get description() { return t('mods.iliacPuddleNoMore.General.WaterSurfaceTopTransparency.description', 'Water surface transparency from above'); } }),
      'General.WaterSurfaceBottomTransparency': Object.freeze({ default: 0.2, min: 0.0, max: 1.0, float: true, step: 0.05, get description() { return t('mods.iliacPuddleNoMore.General.WaterSurfaceBottomTransparency.description', 'Water surface transparency from below'); } }),
      'General.DarkerSurfaceWater': Object.freeze({ default: 0.0, min: 0.0, max: 1.0, float: true, step: 0.05, get description() { return t('mods.iliacPuddleNoMore.General.DarkerSurfaceWater.description', 'Darker surface water tint'); } }),
      'General.UnderwaterFogStrength': Object.freeze({ default: 0.5, min: 0.0, max: 1.0, float: true, step: 0.05, get description() { return t('mods.iliacPuddleNoMore.General.UnderwaterFogStrength.description', 'Underwater fog strength'); } }),
      'General.UnderwaterFogDistance': Object.freeze({ default: 0.3, min: 0.0, max: 1.0, float: true, step: 0.05, get description() { return t('mods.iliacPuddleNoMore.General.UnderwaterFogDistance.description', 'Underwater fog view distance'); } }),
      'General.SwimSpeedMultiplier': Object.freeze({ default: 1.0, min: 0.25, max: 30.0, float: true, step: 0.25, get description() { return t('mods.iliacPuddleNoMore.General.SwimSpeedMultiplier.description', 'Multiplier for outdoor swimming movement speed'); } }),
      'General.EnableSwimStroke': Object.freeze({ default: true, get description() { return t('mods.iliacPuddleNoMore.General.EnableSwimStroke.description', 'Press Run while swimming for a burst of speed'); } }),
      'General.ArgonianInfiniteBreath': Object.freeze({ default: true, get description() { return t('mods.iliacPuddleNoMore.General.ArgonianInfiniteBreath.description', 'Argonians never drown'); } }),
    }),
  }),
  // OH-A : THERE'S A HOLE IN THE BOTTOM OF THE OCEAN 1.1.0
  // (jet082). Listed AFTER Iliac Puddle No More, its one non-optional
  // dependency (DFU Awakes a dependency first). Its one section, General,
  // restated flat in the shipped order with the shipped defaults, ranges
  // and descriptions - seven 0..1 sliders, a twentieth a step - plus the
  // port's `Enabled` (MO1: on). With the sea's own switch off it has no
  // sea to open (oceanHoles.js reads that switch, as DFU asks ModManager).
  'ocean-holes': Object.freeze({
    title: 'There’s a Hole in the Bottom of the Ocean',
    author: 'jet082',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.oceanHoles.Enabled.description', 'Blue holes in the deep sea lead down to flooded dungeons with better loot. About one open-sea square '
            + 'in forty-eight has one: a black hole in the seafloor under a cloud of dark mist. Needs Iliac Puddle '
            + 'No More.');
        },
      }),
      'General.PitSpawnRate': Object.freeze({ default: 0.5, min: 0.0, max: 1.0, float: true, step: 0.05, get description() { return t('mods.oceanHoles.General.PitSpawnRate.description', 'Pit spawn rate (off at 0, one in 48 at middle, one in 24 at maximum)'); } }),
      'General.SurfaceHoleSize': Object.freeze({ default: 0.5, min: 0.0, max: 1.0, float: true, step: 0.05, get description() { return t('mods.oceanHoles.General.SurfaceHoleSize.description', 'Surface hole size'); } }),
      'General.SeafloorHoleSize': Object.freeze({ default: 0.5, min: 0.0, max: 1.0, float: true, step: 0.05, get description() { return t('mods.oceanHoles.General.SeafloorHoleSize.description', 'Sea floor hole size'); } }),
      'General.MiasmaParticleCount': Object.freeze({ default: 0.5, min: 0.0, max: 1.0, float: true, step: 0.05, get description() { return t('mods.oceanHoles.General.MiasmaParticleCount.description', 'Miasma particle amount'); } }),
      'General.MiasmaHeight': Object.freeze({ default: 0.5, min: 0.0, max: 1.0, float: true, step: 0.05, get description() { return t('mods.oceanHoles.General.MiasmaHeight.description', 'Miasma plume height'); } }),
      'General.DungeonVisualIntensity': Object.freeze({ default: 0.5, min: 0.0, max: 1.0, float: true, step: 0.05, get description() { return t('mods.oceanHoles.General.DungeonVisualIntensity.description', 'Underwater dungeon fog intensity'); } }),
      'General.DungeonVisualDarkness': Object.freeze({ default: 0.5, min: 0.0, max: 1.0, float: true, step: 0.05, get description() { return t('mods.oceanHoles.General.DungeonVisualDarkness.description', 'Underwater dungeon fog and ambient darkness'); } }),
    }),
  }),
  // CSA-A : COME SAIL AWAY 2.1 (RedRoryOTheGlen). Its ten
  // sections as the shipped modsettings.json carries them, section and
  // name joined with a dot, the shipped defaults and ranges; the four
  // unnamed spacer sections ("---", "----", "-", "--") carry no keys and
  // fall between Controls and WindDirectionWidget, Waves and Cargo, Cargo
  // and Audio, Audio and Handling. The mod wrote six descriptions
  // (PortLocationSearchRange and five of Map's) and they are the pane's;
  // the rest are the port's, each saying what ComeSailAway.LoadSettings
  // does with the key. THREE KEYS THE ASSEMBLY NEVER READS - LoadSettings
  // takes no Handling.BadTack, no Handling.BadTackMultiplier and no
  // SailingAssist.AutoStowGaffSails, and nothing else in it does - are
  // declared as shipped, so a player's file keeps them, and do nothing,
  // as in DFU. The nine Controls keys are Unity KeyCode names (`text`);
  // each becomes a registry action (systems/inputActions.js MOD_ACTIONS)
  // with the slice that reads it. Plus the port's `Enabled` (MO1: on).
  'come-sail-away': Object.freeze({
    title: 'Come Sail Away',
    author: 'RedRoryOTheGlen',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.comeSailAway.Enabled.description', 'Own and sail your own boat. Buy parts or a deed at a shipyard, put it in the water (the deed near a port) '
            + 'and take the helm: row with the oars or raise the sails and trim them to the wind, then pack it up '
            + 'to take with you. It carries what you and your cart carry, and it shows on the travel map.');
        },
      }),
      'Controls.Disembark': Object.freeze({ default: 'C', text: true, get description() { return t('mods.comeSailAway.Controls.Disembark.description', 'Leave the helm (the Transport key does too).'); } }),   // CSA-D / KB1: not read by the mod any more - the key is the registry's action (inputActions.js MOD_ACTIONS); a player's saved value is carried there once (migrateKeyBinds)
      'Controls.ToggleSail': Object.freeze({ default: 'Space', text: true, get description() { return t('mods.comeSailAway.Controls.ToggleSail.description', 'Raise or stow the sails at the helm.'); } }),   // CSA-E / KB1: not read by the mod any more - the key is the registry's action (inputActions.js MOD_ACTIONS); a player's saved value is carried there once (migrateKeyBinds)
      'Controls.ToggleLight': Object.freeze({ default: 'Period', text: true, get description() { return t('mods.comeSailAway.Controls.ToggleLight.description', 'Light or douse the boat’s lanterns at the helm.'); } }),   // CSA-D / KB1: not read by the mod any more - the key is the registry's action (inputActions.js MOD_ACTIONS); a player's saved value is carried there once (migrateKeyBinds)
      'Controls.IncreaseTimeScale': Object.freeze({ default: 'KeypadPlus', text: true, get description() { return t('mods.comeSailAway.Controls.IncreaseTimeScale.description', 'Speed time up at the helm.'); } }),
      'Controls.DecreaseTimeScale': Object.freeze({ default: 'KeypadMinus', text: true, get description() { return t('mods.comeSailAway.Controls.DecreaseTimeScale.description', 'Slow time back down at the helm.'); } }),
      'Controls.ResetTimeScale': Object.freeze({ default: 'KeypadEnter', text: true, get description() { return t('mods.comeSailAway.Controls.ResetTimeScale.description', 'Return time to its own speed at the helm.'); } }),
      'Controls.TrimRight': Object.freeze({ default: 'RightBracket', text: true, get description() { return t('mods.comeSailAway.Controls.TrimRight.description', 'Hold to trim the sails to the right (with Sailing Assist’s auto trimming off).'); } }),   // CSA-E / KB1: not read by the mod any more - the key is the registry's action (inputActions.js MOD_ACTIONS); a player's saved value is carried there once (migrateKeyBinds)
      'Controls.TrimLeft': Object.freeze({ default: 'LeftBracket', text: true, get description() { return t('mods.comeSailAway.Controls.TrimLeft.description', 'Hold to trim the sails to the left (with Sailing Assist’s auto trimming off).'); } }),   // CSA-E / KB1: not read by the mod any more - the key is the registry's action (inputActions.js MOD_ACTIONS); a player's saved value is carried there once (migrateKeyBinds)
      'Controls.TrimModifier': Object.freeze({ default: 'Backslash', text: true, get description() { return t('mods.comeSailAway.Controls.TrimModifier.description', 'Hold with a trim key to trim the square sails instead; hold with Toggle Sail to raise or stow the square sails alone.'); } }),   // CSA-E / KB1: not read by the mod any more - the key is the registry's action (inputActions.js MOD_ACTIONS); a player's saved value is carried there once (migrateKeyBinds)
      'Controls.PortLocationSearchRange': Object.freeze({ default: 3, min: 1, max: 10, get description() { return t('mods.comeSailAway.Controls.PortLocationSearchRange.description', 'How far from the player\'s current location a port can be detected'); } }),
      'WindDirectionWidget.Enable': Object.freeze({ default: true, get description() { return t('mods.comeSailAway.WindDirectionWidget.Enable.description', 'Show the wind’s direction on screen at the helm.'); } }),
      'WindDirectionWidget.Position': Object.freeze({ default: Object.freeze([0.5, 0.5]), tuple: 'float', get description() { return t('mods.comeSailAway.WindDirectionWidget.Position.description', 'Where the widget sits on the screen, across and down.'); } }),
      'WindDirectionWidget.Scale': Object.freeze({ default: 1, min: 0, max: 2, float: true, get description() { return t('mods.comeSailAway.WindDirectionWidget.Scale.description', 'The widget’s size.'); } }),
      'WindDirectionWidget.ScalingMode': Object.freeze({ default: 0, options: lazyWords(() => t('mods.comeSailAway.option.doNotScale', 'DoNotScale'), () => t('mods.comeSailAway.option.screenHeight', 'ScreenHeight'), () => t('mods.comeSailAway.option.screenDimensions', 'ScreenDimensions')), get description() { return t('mods.comeSailAway.WindDirectionWidget.ScalingMode.description', 'Whether the widget grows with the screen.'); } }),
      'WindDirectionWidget.Color': Object.freeze({ default: '#ffffffff', color: true, get description() { return t('mods.comeSailAway.WindDirectionWidget.Color.description', 'The widget’s color.'); } }),
      'Waves.Enable': Object.freeze({ default: true, get description() { return t('mods.comeSailAway.Waves.Enable.description', 'Draw the waves breaking along the coasts around you, and let the sea carry a boat on its current.'); } }),
      'Waves.Distance': Object.freeze({ default: 2, min: 1, max: 4, get description() { return t('mods.comeSailAway.Waves.Distance.description', 'How many map pixels round yours the waves are laid in, each way.'); } }),
      'Waves.Length': Object.freeze({ default: 1.5, min: 0, max: 2, float: true, get description() { return t('mods.comeSailAway.Waves.Length.description', 'How far out the waves reach before they end.'); } }),
      'Waves.Fade': Object.freeze({ default: 0.8, min: 0, max: 1, float: true, get description() { return t('mods.comeSailAway.Waves.Fade.description', 'Where along their reach the waves start to fade.'); } }),
      'Waves.Speed': Object.freeze({ default: 100, min: 0, max: 200, get description() { return t('mods.comeSailAway.Waves.Speed.description', 'How fast the waves animate - read in whole hundreds, as the mod reads it (an integer division): under 100 at half speed, 100 to 199 at its own, 200 a new frame every frame.'); } }),
      'Cargo.CargoThreshold': Object.freeze({ default: 500, min: 0, max: 2000, get description() { return t('mods.comeSailAway.Cargo.CargoThreshold.description', 'The weight a boat carries before it slows.'); } }),
      'Cargo.PlayerCarriedWeight': Object.freeze({ default: true, get description() { return t('mods.comeSailAway.Cargo.PlayerCarriedWeight.description', 'Count what you carry as cargo.'); } }),
      'Cargo.CartCarriedWeight': Object.freeze({ default: true, get description() { return t('mods.comeSailAway.Cargo.CartCarriedWeight.description', 'Count what your cart carries as cargo.'); } }),
      'Cargo.PlayerWeight': Object.freeze({ default: true, get description() { return t('mods.comeSailAway.Cargo.PlayerWeight.description', 'Count your own weight as cargo.'); } }),
      'Cargo.CartItem': Object.freeze({ default: false, get description() { return t('mods.comeSailAway.Cargo.CartItem.description', 'Count the cart itself as cargo.'); } }),
      'Cargo.HorseItem': Object.freeze({ default: false, get description() { return t('mods.comeSailAway.Cargo.HorseItem.description', 'Count the horse itself as cargo.'); } }),
      'Audio.SoundVolume': Object.freeze({ default: 0.5, min: 0, max: 1, float: true, get description() { return t('mods.comeSailAway.Audio.SoundVolume.description', 'The boat’s sounds: the hull, the oars, the sea.'); } }),
      'Handling.OarMoveSpeed': Object.freeze({ default: 1, min: 0, max: 10, float: true, get description() { return t('mods.comeSailAway.Handling.OarMoveSpeed.description', 'Top speed under oars.'); } }),
      'Handling.OarMoveAcceleration': Object.freeze({ default: 1, min: 0, max: 10, float: true, get description() { return t('mods.comeSailAway.Handling.OarMoveAcceleration.description', 'How quickly the oars reach it.'); } }),
      'Handling.OarTurnSpeed': Object.freeze({ default: 1, min: 0, max: 10, float: true, get description() { return t('mods.comeSailAway.Handling.OarTurnSpeed.description', 'Top turning speed under oars.'); } }),
      'Handling.OarTurnAcceleration': Object.freeze({ default: 1, min: 0, max: 10, float: true, get description() { return t('mods.comeSailAway.Handling.OarTurnAcceleration.description', 'How quickly the oars turn the boat.'); } }),
      'Handling.SailMoveSpeed': Object.freeze({ default: 1, min: 0, max: 10, float: true, get description() { return t('mods.comeSailAway.Handling.SailMoveSpeed.description', 'Top speed under sail.'); } }),
      'Handling.SailMoveAcceleration': Object.freeze({ default: 1, min: 0, max: 10, float: true, get description() { return t('mods.comeSailAway.Handling.SailMoveAcceleration.description', 'How quickly the sails reach it.'); } }),
      'Handling.SailTurnSpeed': Object.freeze({ default: 1, min: 0, max: 10, float: true, get description() { return t('mods.comeSailAway.Handling.SailTurnSpeed.description', 'Top turning speed under sail.'); } }),
      'Handling.SailTurnAcceleration': Object.freeze({ default: 1, min: 0, max: 10, float: true, get description() { return t('mods.comeSailAway.Handling.SailTurnAcceleration.description', 'How quickly the sails turn the boat.'); } }),
      'Handling.BadTack': Object.freeze({ default: false, get description() { return t('mods.comeSailAway.unread.description', 'Shipped with the mod; its assembly never reads it.'); } }),
      'Handling.BadTackMultiplier': Object.freeze({ default: 0.8, min: 0, max: 1, float: true, get description() { return t('mods.comeSailAway.unread.description', 'Shipped with the mod; its assembly never reads it.'); } }),
      'SailingAssist.AutoTrimming': Object.freeze({ default: true, get description() { return t('mods.comeSailAway.SailingAssist.AutoTrimming.description', 'Trim the sails to the wind for you.'); } }),
      'SailingAssist.AutoStowSquareSails': Object.freeze({ default: true, get description() { return t('mods.comeSailAway.SailingAssist.AutoStowSquareSails.description', 'Stow the square sails for you when you head into the wind.'); } }),
      'SailingAssist.AutoStowGaffSails': Object.freeze({ default: true, get description() { return t('mods.comeSailAway.unread.description', 'Shipped with the mod; its assembly never reads it.'); } }),
      'Compatibility.AnimatedWaterVertexWaves': Object.freeze({ default: false, get description() { return t('mods.comeSailAway.Compatibility.AnimatedWaterVertexWaves.description', 'With Animated Water loaded, ride its vertex waves instead of drawing the mod’s own waves. INERT here: Animated Water is not in the port, so the mod’s own waves always draw (CSA-J).'); } }),
      // A DEPARTURE FROM THE
      // MOD'S SHIPPED DEFAULT. The mod ships it off, and off a boat placed in a dungeon was destroyed once the player
      // was back outside - a packable one and its hold for good, a crewed one's hold with it (UpdateBoatVisibility).
      // The port ships it ON; the switch stays the player's. Pinned: test/systems/csa_registration.test.js DEPARTED.
      'Compatibility.PersistentDungeonBoats': Object.freeze({ default: true, get description() { return t('mods.comeSailAway.Compatibility.PersistentDungeonBoats.description', 'Keep a boat placed indoors or underground when you leave it (off, it is gone once you are back outside).'); } }),
      'Map.RestrictPositionReadingTime': Object.freeze({ default: true, get description() { return t('mods.comeSailAway.Map.RestrictPositionReadingTime.description', 'Position can only be viewed around midday and midnight'); } }),
      'Map.RestrictPositionReadingWeather': Object.freeze({ default: true, get description() { return t('mods.comeSailAway.Map.RestrictPositionReadingWeather.description', 'Position can only be viewed in Sunny or Cloudy weather'); } }),
      'Map.ClickRangeThreshold': Object.freeze({ default: 5, min: 1, max: 10, get description() { return t('mods.comeSailAway.Map.ClickRangeThreshold.description', 'How near the pointer must come to a marker on the position reading, in map pixels, to name it or pick it.'); } }),
      'Map.PositionLineThickness': Object.freeze({ default: 2, min: 0, max: 5, get description() { return t('mods.comeSailAway.Map.PositionLineThickness.description', 'Additional pixels on each side of the position line'); } }),
      'Map.MarkerThickness': Object.freeze({ default: 2, min: 1, max: 5, get description() { return t('mods.comeSailAway.Map.MarkerThickness.description', 'Additional pixels around the map marker'); } }),
      'Map.MarkerOutlineThickness': Object.freeze({ default: 2, min: 0, max: 5, get description() { return t('mods.comeSailAway.Map.MarkerOutlineThickness.description', 'Thickness of the marker outline in pixels'); } }),
      'Map.BackdropOpacity': Object.freeze({ default: 50, min: 0, max: 100, get description() { return t('mods.comeSailAway.Map.BackdropOpacity.description', 'How dark the screen behind the position reading is, in percent.'); } }),
      'Debug.ShowValues': Object.freeze({ default: false, get description() { return t('mods.comeSailAway.Debug.ShowValues.description', 'Show the boat’s speed, the speed it is making for and the wind’s strength on screen.'); } }),
    }),
  }),
  // MEANER MONSTERS 1.5.2 (Ralzar). No modsettings of its own -
  // `Enabled` alone (DFU enables a mod by listing it). Listed BEFORE
  // the overhaul because the overhaul names it as a dependency and so
  // Awakes after it in DFU.
  'meanerMonsters': Object.freeze({
    title: 'Meaner Monsters',
    author: 'Ralzar',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.meanerMonsters.Enabled.description', 'Many monsters hit harder and take more to kill; rats, bats and zombies are weaker. Twenty monsters '
            + 'are changed, and werebeasts and the dragonling are bigger. With Physical Combat And Armor Overhaul '
            + 'also on, that mod’s version of these changes is used.');
        },
      }),
    }),
  }),
  // PHYSICAL COMBAT AND ARMOR OVERHAUL 1.44 (Kirk.O). Its seven
  // Modules keys, names and descriptions as modsettings.json ships them
  // (all seven on, as shipped), plus the port's `Enabled` (DFU enables
  // a mod by listing it). MM1 (Nerd-Garden-Co: "there shouldn't be compatibility
  // switches between mods"): the two arms DFU derives from OTHER mods
  // being loaded - Roleplay Realism's advancedArchery and the presence
  // of Meaner Monsters - are no longer switches here; combat/pcaao.js
  // reads the other mod's own switch, as DFU asks ModManager.
  'pcaao': Object.freeze({
    title: 'Physical Combat And Armor Overhaul',
    author: 'Kirk.O',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.pcaao.Enabled.description', 'Armor reduces the damage you take instead of your chance to be hit, your skills decide whether you '
            + 'hit, shields block according to their material, and critical hits multiply '
            + 'damage. Off uses Daggerfall Unity’s combat.');
        },
      }),
      // WEAR-VANILLA (the repair triage: "Disable the modded feature that increases durability loss.
      // Vanilla values work fine"): the mod ships its two wear modules ON, the port ships them OFF - a blow wears gear
      // at Daggerfall Unity's own rate (combat/formulas.js damageEquipment) and a broken enchanted piece stays,
      // repairable. Online the room reads these defaults (onlineLane.js ONLINE_WHOLE_MODS); offline they stay the
      // player's. A value saved under the old default is let go once (SWITCH_RESETS)., WEAR-VANILLA.
      equipmentDamageEnhanced: Object.freeze({ default: false, get description() { return t('mods.pcaao.equipmentDamageEnhanced.description', 'Equipment condition damage is increased significantly, the amount of wear your equipment takes is based on many different factors; Material, Damage Source, Etc'); } }),
      fadingEnchantedItems: Object.freeze({ default: false, get description() { return t('mods.pcaao.fadingEnchantedItems.description', 'Enchanted Weapons and Armor will be destroyed upon breaking from physical combat. !!!! This Module Is Dependent On Equipment Damage Enhanced'); } }),
      fixedStrengthDamageModifier: Object.freeze({ default: true, get description() { return t('mods.pcaao.fixedStrengthDamageModifier.description', 'Fixes a bug in DFU 0.10.21, the strength modifier for damage is double what classic had. This module fixes that, so 10 points = +1, instead of 10 points = +2'); } }),
      armorHitFormulaRedone: Object.freeze({ default: true, get description() { return t('mods.pcaao.armorHitFormulaRedone.description', 'Armor no longer increases your chance to avoid damage, but instead reduces the damage that you do take in physical combat. The readme and mod-page provided goes into great detail if desired'); } }),
      criticalStrikesIncreaseDamage: Object.freeze({ default: true, get description() { return t('mods.pcaao.criticalStrikesIncreaseDamage.description', 'Critical Strikes Increase Damage, not just hit-chance. !!!! This Module Is Dependent On Armor Hit Formula Redone'); } }),
      conditionBasedEffectiveness: Object.freeze({ default: true, get description() { return t('mods.pcaao.conditionBasedEffectiveness.description', 'Weapons and Armor Effectiveness is influenced by current Condition Value. !!!! This Module Is Dependent On Armor Hit Formula Redone'); } }),
      softMaterialRequirements: Object.freeze({ default: true, get description() { return t('mods.pcaao.softMaterialRequirements.description', 'Weapon Material Requirements are relaxed, large damage penalty for being below required material. !!!! This Module Is Dependent On Armor Hit Formula Redone'); } }),
    }),
  }),
  // UNLEVELED LOOT 1.1.2 (Ralzar). Its one section, MaterialSwitching,
  // ten MultipleChoiceKeys named for the ten materials, each defaulting
  // to itself, as modsettings.json ships them, plus the port's `Enabled`.
  // Listed AFTER the overhaul: its manifest orders it after Roleplay
  // Realism, and its two overrides register last.
  'unleveledLoot': Object.freeze({
    title: 'Unleveled Loot',
    author: 'Ralzar',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.unleveledLoot.Enabled.description', 'Loot and shop stock no longer scale with your level. What materials drop depends on your luck, the '
            + 'shop’s quality and the type of dungeon, and the gold you find follows your luck. Off uses Daggerfall '
            + 'Unity’s rolls.');
        },
      }),
      ...Object.fromEntries(['Iron', 'Steel', 'Silver', 'Elven', 'Dwarven', 'Mithril', 'Adamantium', 'Ebony', 'Orcish', 'Daedric'].map((name, i) => [name, Object.freeze({
        default: i,
        // L10N4: the names are Daggerfall's own materials, DFU's keys; the key names in front stay the mod's
        options: lazyWords(() => localizedText('iron', 'Iron'), () => localizedText('steel', 'Steel'), () => localizedText('silver', 'Silver'),
          () => localizedText('elven', 'Elven'), () => localizedText('dwarven', 'Dwarven'), () => localizedText('mithril', 'Mithril'),
          () => localizedText('adamantium', 'Adamantium'), () => localizedText('ebony', 'Ebony'), () => localizedText('orcish', 'Orcish'),
          () => localizedText('daedric', 'Daedric')),
        get description() { return t('mods.unleveledLoot.MaterialSwitching.description', 'Whenever this material would drop, change it to the selected material.'); },
      })])),
    }),
  }),
  // WW1 (Nerd-Garden-Co: "This is our next mod I want to add 1:1 while
  // also having it work with morrowind's first person view"): WEAPON
  // WIDGET 1.6 (RedRoryOTheGlen). Its nine sections as modsettings.json
  // ships them - Modules' nine toggles, then each module's own knobs -
  // the key named section-dot-name because four names repeat across
  // sections (Speed, Length, Offset, Condition). A key with `float`
  // is a SliderFloatKey and reads as a number on its range; `step` is
  // the Mods pane's stepper for it. Descriptions are the mod's own where
  // it wrote one. Plus the port's `Enabled` (MO1: on).
  // SW1  - SHIELD WIDGET 1.6, RedRoryOTheGlen. The mod's own
  // eight sections restated flat, section and name joined with a dot, in
  // the bundle's own order with the bundle's own defaults, ranges and
  // descriptions. The six keys the mod ships with no description carry
  // the port's words instead. Plus the port's `Enabled` (MO1: on).
  // Diverse Weapons 1.7.3 (RealAKP) ships no settings of its own -
  // its one script sets FPSWeapon.moddedWeaponHUDAnimsEnabled and stops
  // (vendor/diverse-weapons/DiverseWeaponsMain.cs:37). `Enabled` IS that
  // flag. The second key is the port's rendering of the mod's readme -
  // "For Weapon Widget users, select Diverse Weapons settings preset in
  // Weapon Widget mod options": the preset the bundle carries
  // (vendor/diverse-weapons/weapon-widget-preset.json) is laid over the
  // player's Weapon Widget settings while this is on, and their own
  // values are untouched underneath, where DFU's preset picker would
  // have overwritten them. Off by default, as a preset nobody has
  // selected is; the readme says select it, so the switch says so too.
  'diverse-weapons': Object.freeze({
    title: 'Diverse Weapons',
    author: 'RealAKP',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.diverseWeapons.Enabled.description', 'A different first-person look for every weapon in every metal, plain and enchanted, instead of one '
            + 'per weapon type. A longsword no longer looks like a broadsword. Comes with the port; a newer version '
            + 'added through Your own textures replaces it.');
        },
      }),
      WeaponWidgetPreset: Object.freeze({
        default: false,   // DISC16-B (Nerd-Garden-Co: "I just want it how it was before diverse weapons"): OFF, as at DW1 - the mod's sprites move with Weapon Widget's own defaults, as every weapon did before the mod; the preset (its step, inertia, true size and 142 bob) is the player's to choose. DW-CLIP ("mod should be defaulted on") had it on, DISC14-B off with two departures of its own
        get description() {
          return t('mods.diverseWeapons.WeaponWidgetPreset.description', 'Use the mod\u2019s own Weapon Widget preset while this is on - double-scale idles, true texture size, inertia, '
            + 'recoil and its bob - the settings its readme asks Weapon Widget users to select. Your own Weapon Widget '
            + 'settings are kept underneath and come back when this is off.');
        },
      }),
    }),
  }),
  // Roleplay & Realism: Items 1.3 (Hazelnut & Ralzar) - eleven
  // modules, each a bool in the mod's [Modules] section, the mod's own
  // words. `Enabled` is the mod being loaded at all: the fourteen custom
  // items and the twenty template patches ride it.
  'roleplay-realism-items': Object.freeze({
    title: 'Roleplay & Realism: Items',
    author: 'Hazelnut & Ralzar',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.roleplayRealismItems.Enabled.description', 'Two new weapons, a light and a medium armor set in every metal, and changes to what items weigh and '
            + 'cost. Its options below are the mod’s own.');
        },
      }),
      lootRebalance: Object.freeze({ default: true, get description() { return t('mods.roleplayRealismItems.lootRebalance.description', 'Rebalances loot on mobs and in piles'); } }),
      bandaging: Object.freeze({ default: true, get description() { return t('mods.roleplayRealismItems.bandaging.description', 'Allows bandages to stack, and to be used for healing based on medical skill'); } }),
      conditionBasedPrices: Object.freeze({ default: true, get description() { return t('mods.roleplayRealismItems.conditionBasedPrices.description', 'Item prices are based on condition and loot you find can be quite worn out'); } }),
      storeQualityItemCondition: Object.freeze({ default: true, get description() { return t('mods.roleplayRealismItems.storeQualityItemCondition.description', 'Items in shops can be in a used condition dependent on the quality of the store'); } }),
      realisticEnemyEquipment: Object.freeze({ default: true, get description() { return t('mods.roleplayRealismItems.realisticEnemyEquipment.description', 'Enemy equipment is realistic for their class and can be variable condition'); } }),
      skillBasedStartingEquipment: Object.freeze({ default: true, get description() { return t('mods.roleplayRealismItems.skillBasedStartingEquipment.description', 'Player starting equipment is based on skills'); } }),
      skillBasedStartingSpells: Object.freeze({ default: true, get description() { return t('mods.roleplayRealismItems.skillBasedStartingSpells.description', 'Player starting spells are based on skills'); } }),
      weaponBalance: Object.freeze({ default: true, get description() { return t('mods.roleplayRealismItems.weaponBalance.description', 'Balances weapon attack speed and damage ranges against weight to give more valid choices'); } }),
      newWeapons: Object.freeze({ default: true, get description() { return t('mods.roleplayRealismItems.newWeapons.description', 'Adds two new weapons to the game, Archers Axe and Light Flail'); } }),
      newArmor: Object.freeze({ default: true, get description() { return t('mods.roleplayRealismItems.newArmor.description', 'Adds new chest, arm, leg and foot armor pieces to the game'); } }),
      alchemistPotions: Object.freeze({ default: true, get description() { return t('mods.roleplayRealismItems.alchemistPotions.description', 'Adds random potions for sale at alchemist stores, for a premium price'); } }),
    }),
  }),
  'roleplay-realism': Object.freeze({
    title: 'Roleplay & Realism',
    author: 'Hazelnut',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.roleplayRealism.Enabled.description', 'Realism changes: bows by draw weight, no climbing with a weapon out, fairer swing speed and hit '
            + 'chance, bank loans by level, ships only from ports, a heavy-load '
            + 'penalty, lights out when you leave a dungeon, purification that cures poison, reworked class '
            + 'enemies, harsher guild expulsions, and beds you can click to sleep in. Its options below are the '
            + 'mod’s own.');
        },
      }),
      // the mod's own descriptions (modsettings.json, Modules)
      bedSleeping: Object.freeze({ default: true, get description() { return t('mods.roleplayRealism.bedSleeping.description', 'Allows sleep to be initiated by clicking on a bed.'); } }),
      advancedArchery: Object.freeze({ default: true, get description() { return t('mods.roleplayRealism.advancedArchery.description', 'Alters to-hit and damage done by arrows depending on the length of draw.'); } }),
      encumbranceEffects: Object.freeze({ default: true, get description() { return t('mods.roleplayRealism.encumbranceEffects.description', 'Provides speed and fatigue penalties when carrying too much weight.'); } }),
      bandaging: Object.freeze({ default: true, get description() { return t('mods.roleplayRealism.bandaging.description', 'Allows bandages to be used for healing based on medical skill.'); } }),
      shipPorts: Object.freeze({ default: false, get description() { return t('mods.roleplayRealism.shipPorts.description', 'Player can only board their ship when in a port town.'); } }),   // the mod ships this ON, the port ships it OFF - a restriction nobody chose took the boat away from every owner the day the mod landed, and the switch was nowhere a player could reach; recorded on the RR page
      underworldExpulsion: Object.freeze({ default: true, get description() { return t('mods.roleplayRealism.underworldExpulsion.description', 'Enables underworld guilds to expel members for poor performance.. with prejudice.'); } }),
      climbingRestriction: Object.freeze({ default: true, get description() { return t('mods.roleplayRealism.climbingRestriction.description', 'Prevents climbing with a weapon drawn.'); } }),
      weaponSpeed: Object.freeze({ default: true, get description() { return t('mods.roleplayRealism.weaponSpeed.description', 'Moderates DPS of weapons for characters with high speed attributes.'); } }),
      weaponMaterials: Object.freeze({ default: true, get description() { return t('mods.roleplayRealism.weaponMaterials.description', 'Moderates the to-hit bonuses of weapon materials so skill remains key factor'); } }),
      equipDamage: Object.freeze({ default: false, get description() { return t('mods.roleplayRealism.equipDamage.description', 'Increases equipment damage proportional to max condition.'); } }),   // the mod ships it ON (armour x5), the port OFF - see the overhaul's wear modules above; the room's too (onlineLane.js)
      enemyAppearance: Object.freeze({ default: true, get description() { return t('mods.roleplayRealism.enemyAppearance.description', 'Remixes human enemy appearance based on class'); } }),
      purificationPotion: Object.freeze({ default: true, get description() { return t('mods.roleplayRealism.purificationPotion.description', 'Changes purification potion to cure poison rather than grant invisibility'); } }),
      autoExtinguishLight: Object.freeze({ default: true, get description() { return t('mods.roleplayRealism.autoExtinguishLight.description', 'Automatically extinguish any light sources when you exit a dungeon'); } }),
      classicStrengthDamageBonus: Object.freeze({ default: false, get description() { return t('mods.roleplayRealism.classicStrengthDamageBonus.description', 'Display the strength damage bonus like classic Daggerfall (half) rather than the value used internally that DFU displays'); } }),
      variantNpcs: Object.freeze({ default: true, get description() { return t('mods.roleplayRealism.variantNpcs.description', 'Enable variant NPC sprites in shops & taverns'); } }),
      variantResidents: Object.freeze({ default: true, get description() { return t('mods.roleplayRealism.variantResidents.description', 'This populates 80% of houses with the townsfolk you see walking around insteam of random adventurer flats'); } }),
      // fightersTeachHandToHand RETIRED (FGH2H-R, Nerd-Garden-Co: "retire it") - see RETIRED_KEYS below
      loanAmountPerLevel: Object.freeze({ default: 4, options: Object.freeze(['2000', '4000', '6000', '8000', '10000', '20000', '30000', '40000', '50000']), get description() { return t('mods.roleplayRealism.loanAmountPerLevel.description', 'Sets the maximum amount per level that can be borrowed from banks'); } }),
      // EnhancedRiding
      'EnhancedRiding.enhancedRiding': Object.freeze({ default: true, get description() { return t('mods.roleplayRealism.EnhancedRiding.enhancedRiding.description', 'Enable enhanced horse riding module, improving presentation and allowing galloping.'); } }),
      'EnhancedRiding.RealisticMovement': Object.freeze({ default: true, get description() { return t('mods.roleplayRealism.EnhancedRiding.RealisticMovement.description', 'Makes the horse and cart movement backwards and sideways more realistic and limited.'); } }),
      'EnhancedRiding.followTerrainEnabled': Object.freeze({ default: true, get description() { return t('mods.roleplayRealism.EnhancedRiding.followTerrainEnabled.description', 'Enables terrain following when riding.'); } }),
      'EnhancedRiding.followTerrainSoftenFactor': Object.freeze({ default: 8, min: 0, max: 32, get description() { return t('mods.roleplayRealism.EnhancedRiding.followTerrainSoftenFactor.description', 'Scale factor to soften terrain gradient following. (0=none, 32=max soften)'); } }),
      'EnhancedRiding.GallopingInTowns': Object.freeze({ default: true, get description() { return t('mods.roleplayRealism.EnhancedRiding.GallopingInTowns.description', 'Enables galloping (sprinting) while riding horses in towns.'); } }),   // the mod ships this OFF, the port ships it ON - off, the mod's CanRun refused the run in every town, and horse care's horse walked there with Run held; the room's too (onlineLane.js ONLINE_WHOLE_MODS reads this default); no tile ever reached the switch, so no saved off stands to reset; TrampleCivilians, the mod's own, rides with it; recorded on the RR page
      'EnhancedRiding.TrampleCivilians': Object.freeze({ default: true, get description() { return t('mods.roleplayRealism.EnhancedRiding.TrampleCivilians.description', 'Enables the crime of trampling innocent townsfolk when galloping in a town. Be careful!'); } }),
      // RefinedTraining
      'RefinedTraining.refinedTraining': Object.freeze({ default: true, get description() { return t('mods.roleplayRealism.RefinedTraining.refinedTraining.description', 'Enable refined skill training service.'); } }),
      'RefinedTraining.variableTrainingPrice': Object.freeze({ default: true, get description() { return t('mods.roleplayRealism.RefinedTraining.variableTrainingPrice.description', 'Makes price of training based on skill level as well as player level.'); } }),
      'RefinedTraining.intensiveTraining': Object.freeze({ default: false, get description() { return t('mods.roleplayRealism.RefinedTraining.intensiveTraining.description', 'Enables intensive training option for a session per day for five days, for extra cost.'); } }),
    }),
  }),
  'shield-widget': Object.freeze({
    title: 'Shield Widget',
    author: 'RedRoryOTheGlen',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.shieldWidget.Enabled.description', 'See your shield in first person, which the original game never shows. It is drawn in its own metal, '
            + 'gets battered as it wears, and moves out of the way when you sheathe, swing or cast.');
        },
      }),
      'Shield.Scale': Object.freeze({ default: 1.0, min: 0.8, max: 1.2, float: true, step: 0.1, get description() { return t('mods.shieldWidget.Shield.Scale.description', 'Size of the sprite'); } }),
      'Shield.OffsetHorizontal': Object.freeze({ default: 0.5, min: -1.0, max: 1.0, float: true, step: 0.1, get description() { return t('mods.shieldWidget.Shield.OffsetHorizontal.description', 'Offsets the sprite relative to the left edge of the screen'); } }),
      'Shield.OffsetVertical': Object.freeze({ default: 0.5, min: -1.0, max: 1.0, float: true, step: 0.1, get description() { return t('mods.shieldWidget.Shield.OffsetVertical.description', 'Offsets the sprite relative to the bottom edge of the screen'); } }),
      'Shield.Speed': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.shieldWidget.Shield.Speed.description', 'Speed of stance transition when attacking'); } }),
      'Shield.WhenSheathed': Object.freeze({ default: 1, options: SHIELD_STANCES, get description() { return t('mods.shieldWidget.Shield.WhenSheathed.description', 'The shield\'s behavior when sheathing your weapon'); } }),
      'Shield.WhenAttacking': Object.freeze({ default: 1, options: SHIELD_STANCES, get description() { return t('mods.shieldWidget.Shield.WhenAttacking.description', 'The shield\'s behavior when attacking with a weapon'); } }),
      'Shield.WhenCasting': Object.freeze({ default: 1, options: SHIELD_STANCES, get description() { return t('mods.shieldWidget.Shield.WhenCasting.description', 'The shield\'s behavior when readying or while casting a spell'); } }),
      'Shield.LockAspectRatio': Object.freeze({ default: true, get description() { return t('mods.shieldWidget.Shield.LockAspectRatio.description', 'Enable to prevent the sprite from stretching or squishing depending on the screen\'s aspect ratio'); } }),
      'Shield.ConditionThresholdUpper': Object.freeze({ default: 75, min: 55, max: 95, get description() { return t('mods.shieldWidget.Shield.ConditionThresholdUpper.description', 'The first condition threshold for the changing of the sprite.'); } }),
      'Shield.ConditionThresholdLower': Object.freeze({ default: 25, min: 5, max: 45, get description() { return t('mods.shieldWidget.Shield.ConditionThresholdLower.description', 'The second condition threshold for the changing of the sprite'); } }),
      'Modules.Bob': Object.freeze({ default: true, get description() { return t('mods.shieldWidget.Modules.Bob.description', 'Bob: the shield sways as you walk.'); } }),
      'Modules.Inertia': Object.freeze({ default: false, get description() { return t('mods.shieldWidget.Modules.Inertia.description', 'Inertia: the shield lags the look and your movement.'); } }),
      'Modules.Animation': Object.freeze({ default: false, get description() { return t('mods.shieldWidget.Modules.Animation.description', 'Animation: the shield is raised and lowered frame by frame instead of sliding (art by WilhelmBlack).'); } }),
      'Modules.Step': Object.freeze({ default: false, get description() { return t('mods.shieldWidget.Modules.Step.description', 'Step: the shield\u2019s position is rounded so it moves in steps.'); } }),
      'Modules.Recoil': Object.freeze({ default: false, get description() { return t('mods.shieldWidget.Modules.Recoil.description', 'Recoil: a blow that lands on the shield rocks it and rings it. Needs Physical Combat and Armor Overhaul, which is what raises the event.'); } }),
      'Bob.Length': Object.freeze({ default: 100, min: 0, max: 200, get description() { return t('mods.shieldWidget.Bob.Length.description', 'Amount of bobs in a single stride'); } }),
      'Bob.Offset': Object.freeze({ default: 0.0, min: 0.0, max: 3.0, float: true, step: 0.1, get description() { return t('mods.shieldWidget.Bob.Offset.description', 'Advances the bob timing. For use with weapon bob.'); } }),
      'Bob.SizeX': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.shieldWidget.Bob.SizeX.description', 'Extent of horizontal movement when bobbing'); } }),
      'Bob.SizeY': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.shieldWidget.Bob.SizeY.description', 'Extent of vertical movement when bobbing'); } }),
      'Bob.SpeedMove': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.shieldWidget.Bob.SpeedMove.description', 'Speed of transition between stationary and moving'); } }),
      'Bob.SpeedState': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.shieldWidget.Bob.SpeedState.description', 'Speed of transition between movement states'); } }),
      'Bob.Shape': Object.freeze({ default: 0, options: lazyWords(() => t('mods.shieldWidget.option.u', 'U'), () => t('mods.shieldWidget.option.sideways8', 'Sideways 8'), () => t('mods.shieldWidget.option.invertedU', 'Inverted U')), get description() { return t('mods.shieldWidget.Bob.Shape.description', 'Shape of bob'); } }),
      'Bob.BobWhileIdle': Object.freeze({ default: true, get description() { return t('mods.shieldWidget.Bob.BobWhileIdle.description', 'Whether the shield will slightly bob while stationary'); } }),
      'Inertia.Scale': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.shieldWidget.Inertia.Scale.description', 'The maximum distance that the sprite will be offset'); } }),
      'Inertia.Speed': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.shieldWidget.Inertia.Speed.description', 'The speed that the sprite will move at towards the target offset'); } }),
      'Inertia.ForwardDepth': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.shieldWidget.Inertia.ForwardDepth.description', 'Multiplier for the change in scale when moving forward or backward'); } }),
      'Inertia.ForwardSpeed': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.shieldWidget.Inertia.ForwardSpeed.description', 'The speed that the sprite will scale towards the target depth'); } }),
      'Animation.Speed': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.shieldWidget.Animation.Speed.description', 'Determines how fast the animation plays'); } }),
      'Animation.Direction': Object.freeze({ default: 0, options: lazyWords(() => t('mods.shieldWidget.option.both', 'Both'), () => t('mods.shieldWidget.option.forwardOnly', 'Forward Only'), () => t('mods.shieldWidget.option.reverseOnly', 'Reverse Only')), get description() { return t('mods.shieldWidget.Animation.Direction.description', 'Set which animations will play during actions'); } }),
      'Step.Length': Object.freeze({ default: 1, min: 1, max: 10, get description() { return t('mods.shieldWidget.Step.Length.description', 'The number (x8) whose multiples will be used for snapping'); } }),
      'Step.Condition': Object.freeze({ default: 0, options: lazyWords(() => t('mods.shieldWidget.option.sheatheAttackOnly', 'Sheathe/Attack Only'), () => t('mods.shieldWidget.option.allTransforms', 'All Transforms')), get description() { return t('mods.shieldWidget.Step.Condition.description', 'Whether the snapping only affects Sheathing or also other options like Bob, Inertia and Recoil'); } }),
      'Recoil.Scale': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.shieldWidget.Recoil.Scale.description', 'The amount the shield will recoil'); } }),
      'Recoil.Offset': Object.freeze({ default: false, get description() { return t('mods.shieldWidget.Recoil.Offset.description', 'Whether the shield should be moved to the center when recoiling'); } }),
      'Recoil.Speed': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.shieldWidget.Recoil.Speed.description', 'The speed that the shield recovers from recoil'); } }),
      'Recoil.Condition': Object.freeze({ default: 2, options: lazyWords(() => t('mods.shieldWidget.option.hitOnShield', 'Hit On Shield'), () => t('mods.shieldWidget.option.missOnShield', 'Miss On Shield'), () => t('mods.shieldWidget.option.attackOnShield', 'Attack On Shield'), () => t('mods.shieldWidget.option.anyHit', 'Any Hit'), () => t('mods.shieldWidget.option.anyMiss', 'Any Miss'), () => t('mods.shieldWidget.option.anyAttack', 'Any Attack')), get description() { return t('mods.shieldWidget.Recoil.Condition.description', 'Event required for the shield to recoil'); } }),
      'Compatibility.TextureScaleFactor': Object.freeze({ default: 1, min: 0, max: 8, get description() { return t('mods.shieldWidget.Compatibility.TextureScaleFactor.description', 'Divides the sprite\u2019s pixel size. Raise it if a replacement texture pack draws the shield too large.'); } }),
    }),
  }),
  'weapon-widget': Object.freeze({
    title: 'Weapon Widget',
    author: 'RedRoryOTheGlen',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.weaponWidget.Enabled.description', 'Livelier first-person weapons: swings that wind up and recover, the weapon in the hand you swing '
            + 'with, a sheathe animation, a bob as you walk, sway as you look and a kick when you hit or parry. The '
            + 'Morrowind arms move the same way.');
        },
      }),
      'Modules.Swings': Object.freeze({ default: true, get description() { return t('mods.weaponWidget.Modules.Swings.description', 'Swings: the strike winds up from the idle pose, plays at its own speed, and recovers - in reverse after a hit.'); } }),
      'Modules.Ambidexterity': Object.freeze({ default: true, get description() { return t('mods.weaponWidget.Modules.Ambidexterity.description', 'Ambidexterity: the sprite is drawn in the hand you are swinging with (H), mirrored for the left.'); } }),
      'Modules.Offset': Object.freeze({ default: true, get description() { return t('mods.weaponWidget.Modules.Offset.description', 'Offset: sheathing slides the sprite off the screen and drawing slides it back; a swing returns from below.'); } }),
      'Modules.Bob': Object.freeze({ default: true, get description() { return t('mods.weaponWidget.Modules.Bob.description', 'Bob: the sprite sways as you walk.'); } }),
      // Inertia and Recoil ship on, though the mod ships both off: the owner's feel ruling (a sprite that lags the look, a swing that answers the blow).
      'Modules.Inertia': Object.freeze({ default: true, get description() { return t('mods.weaponWidget.Modules.Inertia.description', 'Inertia: the sprite lags the look and your movement.'); } }),
      'Modules.Step': Object.freeze({ default: false, get description() { return t('mods.weaponWidget.Modules.Step.description', 'Step: the sprite\u2019s position is rounded so it moves in steps.'); } }),
      'Modules.DoubleScaleTextures': Object.freeze({ default: false, get description() { return t('mods.weaponWidget.Modules.DoubleScaleTextures.description', 'DoubleScaleTextures: the idle pose is drawn at double size from the mod\u2019s own textures (attach the mod\u2019s .dfmod through the textures pick).'); } }),   // DISC16-B: the mod's own again (DISC14-B had it on)
      'Modules.TrueTextureSize': Object.freeze({ default: false, get description() { return t('mods.weaponWidget.Modules.TrueTextureSize.description', 'TrueTextureSize: a custom texture is drawn at its own pixel size, divided by the scale factor below.'); } }),
      'Modules.Recoil': Object.freeze({ default: true, get description() { return t('mods.weaponWidget.Modules.Recoil.description', 'Recoil: the swing recoils on a hit, a parry or a miss, by the condition below.'); } }),
      'Swings.Speed': Object.freeze({ default: 1.0, min: 0.0, max: 5.0, float: true, step: 0.25, get description() { return t('mods.weaponWidget.Swings.Speed.description', 'Speed of the swing\u2019s frames.'); } }),
      'Swings.Windup': Object.freeze({ default: 1, options: lazyWords(() => t('mods.weaponWidget.option.hide', 'Hide'), () => t('mods.weaponWidget.option.idle', 'Idle'), () => t('mods.weaponWidget.option.firstFrame', 'First Frame')), get description() { return t('mods.weaponWidget.Swings.Windup.description', 'What shows while the swing winds up.'); } }),
      'Swings.Recovery': Object.freeze({ default: 0, options: lazyWords(() => t('mods.weaponWidget.option.hide', 'Hide'), () => t('mods.weaponWidget.option.lastFrame', 'Last Frame')), get description() { return t('mods.weaponWidget.Swings.Recovery.description', 'What shows while the swing recovers.'); } }),
      'Swings.VanillaAlignmentOverride': Object.freeze({ default: true, get description() { return t('mods.weaponWidget.Swings.VanillaAlignmentOverride.description', 'Centers the down and up strikes of the vanilla weapons at the screen\u2019s middle edge.'); } }),
      'Swings.VanillaRecoveryOverride': Object.freeze({ default: true, get description() { return t('mods.weaponWidget.Swings.VanillaRecoveryOverride.description', 'Plays the StrikeUp animation in reverse during recovery for some vanilla weapons'); } }),
      'Swings.NoDaggerMirroredStrikes': Object.freeze({ default: true, get description() { return t('mods.weaponWidget.Swings.NoDaggerMirroredStrikes.description', 'Prevents Daggers from using the opposite hand animations'); } }),
      'Offset.Speed': Object.freeze({ default: 1.0, min: 0.0, max: 5.0, float: true, step: 0.25, get description() { return t('mods.weaponWidget.Offset.Speed.description', 'Speed of the slide on and off the screen.'); } }),
      'Bob.Length': Object.freeze({ default: 100, min: 0, max: 200, get description() { return t('mods.weaponWidget.Bob.Length.description', 'Amount of bobs in a single stride'); } }),
      'Bob.Offset': Object.freeze({ default: 0.0, min: 0.0, max: 1.0, float: true, step: 0.1, get description() { return t('mods.weaponWidget.Bob.Offset.description', 'Advances the bob timing. For use with weapon bob.'); } }),
      'Bob.SizeX': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.weaponWidget.Bob.SizeX.description', 'Extent of horizontal movement when bobbing'); } }),
      'Bob.SizeY': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.weaponWidget.Bob.SizeY.description', 'Extent of vertical movement when bobbing'); } }),
      'Bob.SpeedMove': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.weaponWidget.Bob.SpeedMove.description', 'Speed of transition between stationary and moving'); } }),
      'Bob.SpeedState': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.weaponWidget.Bob.SpeedState.description', 'Speed of transition between movement states'); } }),
      'Bob.Shape': Object.freeze({ default: 0, options: lazyWords(() => t('mods.weaponWidget.option.u', 'U'), () => t('mods.weaponWidget.option.sideways8', 'Sideways 8'), () => t('mods.weaponWidget.option.invertedU', 'Inverted U')), get description() { return t('mods.weaponWidget.Bob.Shape.description', 'Shape of bob'); } }),
      'Bob.BobWhileIdle': Object.freeze({ default: true, get description() { return t('mods.weaponWidget.Bob.BobWhileIdle.description', 'Whether the shield will slightly bob while stationary'); } }),
      'Step.Length': Object.freeze({ default: 1, min: 1, max: 10, get description() { return t('mods.weaponWidget.Step.Length.description', 'The number (x8) whose multiples will be used for snapping'); } }),
      'Step.Condition': Object.freeze({ default: 0, options: lazyWords(() => t('mods.weaponWidget.option.sheatheAttackOnly', 'Sheathe/Attack Only'), () => t('mods.weaponWidget.option.allTransforms', 'All Transforms')), get description() { return t('mods.weaponWidget.Step.Condition.description', 'Whether the snapping only affects Sheathing or also other options like Bob, Inertia and Recoil'); } }),
      'Inertia.Scale': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.weaponWidget.Inertia.Scale.description', 'The maximum distance that the sprite will be offset'); } }),   // DISC16-B: the mod's own again (DISC14-B had it at 0)
      'Inertia.Speed': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.weaponWidget.Inertia.Speed.description', 'The speed that the sprite will move at towards the target offset'); } }),
      'Inertia.ForwardDepth': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.weaponWidget.Inertia.ForwardDepth.description', 'Multiplier for the change in scale when moving forward or backward'); } }),
      'Inertia.ForwardSpeed': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.weaponWidget.Inertia.ForwardSpeed.description', 'The speed that the sprite will scale towards the target depth'); } }),
      'TrueTextureSize.TextureScaleFactor': Object.freeze({ default: 1, min: 1, max: 8, get description() { return t('mods.weaponWidget.TrueTextureSize.TextureScaleFactor.description', 'A custom texture\u2019s pixels per screen pixel of the 320x200 surface.'); } }),
      'Recoil.Condition': Object.freeze({ default: 0, options: lazyWords(() => t('mods.weaponWidget.option.hitsOnly', 'Hits Only'), () => t('mods.weaponWidget.option.hitsAndParries', 'Hits and Parries'), () => t('mods.weaponWidget.option.parriesOnly', 'Parries Only'), () => t('mods.weaponWidget.option.parriesAndMisses', 'Parries and Misses'), () => t('mods.weaponWidget.option.missesOnly', 'Misses Only'), () => t('mods.weaponWidget.option.allAttacks', 'All Attacks')), get description() { return t('mods.weaponWidget.Recoil.Condition.description', 'When the swing recoils.'); } }),
      'Recoil.Chance': Object.freeze({ default: 100, min: 0, max: 100, get description() { return t('mods.weaponWidget.Recoil.Chance.description', '% chance of recoil happening when condition is met'); } }),
      'Recoil.PlayEntityMissEffects': Object.freeze({ default: true, get description() { return t('mods.weaponWidget.Recoil.PlayEntityMissEffects.description', 'A clang or a thud at a foe that parried or was missed.'); } }),
      'Recoil.DetectEnvironment': Object.freeze({ default: true, get description() { return t('mods.weaponWidget.Recoil.DetectEnvironment.description', 'A swing into a wall or a door within reach recoils too.'); } }),
      'Recoil.PlayEnvironmentMissEffects': Object.freeze({ default: true, get description() { return t('mods.weaponWidget.Recoil.PlayEnvironmentMissEffects.description', 'A thud where the swing met the wall.'); } }),
      'Recoil.MissEffectPlacement': Object.freeze({ default: 0, options: lazyWords(() => t('mods.weaponWidget.option.target', 'Target'), () => t('mods.weaponWidget.option.crosshair', 'Crosshair')), get description() { return t('mods.weaponWidget.Recoil.MissEffectPlacement.description', 'Where the clang or thud is drawn.'); } }),
      'Miscellaneous.MirrorBows': Object.freeze({ default: false, get description() { return t('mods.weaponWidget.Miscellaneous.MirrorBows.description', 'Draws the bow mirrored.'); } }),
      'Miscellaneous.MirrorTwoHandedSwords': Object.freeze({ default: false, get description() { return t('mods.weaponWidget.Miscellaneous.MirrorTwoHandedSwords.description', 'Draws a two-handed sword mirrored in the right hand.'); } }),
      'Miscellaneous.MirrorTwoHandedAxes': Object.freeze({ default: false, get description() { return t('mods.weaponWidget.Miscellaneous.MirrorTwoHandedAxes.description', 'Draws a two-handed axe mirrored in the right hand.'); } }),
      'Miscellaneous.MirrorTwoHandedBlunts': Object.freeze({ default: false, get description() { return t('mods.weaponWidget.Miscellaneous.MirrorTwoHandedBlunts.description', 'Draws a two-handed staff, hammer or flail mirrored in the right hand.'); } }),
    }),
  }),
  // HANDHELD TORCHES 1.4.1 (RedRoryOTheGlen), ported
  // 1:1 - the shipped modsettings.json (vendor/handheld-torches/) key
  // for key, section and name joined with a dot. Two kinds are new
  // here: a TextKey (a Unity KeyCode name - `text`), and the two Tuple
  // keys (`tuple: 'int' | 'float'`, the value a pair). Where the mod
  // wrote a description it is the pane's; where it wrote none the port
  // did.
  'handheld-torches': Object.freeze({
    title: 'Handheld Torches',
    author: 'RedRoryOTheGlen',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.handheldTorches.Enabled.description', 'A lit torch, candle or lantern needs a free hand. You get keys to light, drop or throw one (a thrown '
            + 'torch can set an enemy on fire). You see the light in your hand in first person, and a dropped torch '
            + 'keeps burning, lights the room and can be picked up again.');
        },
      }),
      // SOC5 (Nerd-Garden-Co: "Players should be able to interact with others
      // in the world upon encountering them by pressing F on their body"): THE
      // SECOND DEPARTURE FROM THE MOD'S SHIPPED KEYS, and the same shape as
      // HT4's below. Handheld Torches ships F, and in Daggerfall Unity that is
      // free. It is not free here any more: SOC5 spends F on the port's own
      // SocialInteract action (systems/inputActions.js DEFAULT_BINDINGS), the
      // key Nerd-Garden-Co named, and online forces every vendored mod ON
      // (systems/online/onlineLane.js) - so one press would both open the F-menu on a
      // player and light a torch, for every player online, by default. O is
      // unbound in DFU's own defaults and unused by this mod's other two keys
      // and by every other vendored mod, and it says what it does: on and off.
      // The player may still bind it wherever they like; this is about what
      // SHIPS. test/systems/ht1_handheldtorches.test.js HT4 is the gate that caught it.
      'Handling.ToggleLightInput': Object.freeze({ default: "O", text: true, get description() { return t('mods.handheldTorches.Handling.ToggleLightInput.description', 'Button used to quickly ignite or douse your light source'); } }),   // not read by the mod any more - the key is the registry's action (inputActions.js MOD_ACTIONS); a player's saved value is carried there once (migrateKeyBinds)
      'Handling.RememberLastLightSource': Object.freeze({ default: true, get description() { return t('mods.handheldTorches.Handling.RememberLastLightSource.description', 'Igniting with the key re-lights the light you last doused, if you still carry one.'); } }),
      // HT4 (Nerd-Garden-Co: "Pressing tab drops torches, tab is reserved
      // for the menu"): THE ONE DEPARTURE FROM THE MOD'S SHIPPED KEYS.
      // Handheld Torches ships Tab, and in Daggerfall Unity that is free.
      // It is not free here: PX15 gave Tab to the port's own pixel dial
      // (ui/input.js, the radial menu DFU has not got), so the mod's
      // default landed on a key the port had already spent and one press
      // both opened the dial and dropped the light. The mod could not
      // have known; the port has to answer for it. G is unbound in DFU's
      // own defaults (inputActions.js DEFAULT_BINDINGS) and unused by the
      // mod's other two keys, and it stays the player's to rebind.
      'Handling.ManualDropInput': Object.freeze({ default: "G", text: true, get description() { return t('mods.handheldTorches.Handling.ManualDropInput.description', 'Button used to manually drop a light source'); } }),   // not read by the mod any more - the key is the registry's action (inputActions.js MOD_ACTIONS); a player's saved value is carried there once (migrateKeyBinds)
      // HT7 (Nerd-Garden-Co: "Take care of both") - THE ONE DEFAULT THIS
      // PORT MOVES, and it is an owner decision rather than a misread.
      //
      // Handheld Torches ships `OnStow = Drop` (1), and the port kept it
      // with every other shipped default. HT6 recorded the consequence:
      // with the weapon DRAWN, equipping a shield puts your lit torch on
      // the floor - and since HT6 made the law run at the equip moment,
      // it happens while the inventory is still open, in front of you.
      // A player who equips a shield mid-fight has not asked to drop
      // anything, and a torch on a dungeon floor is an item lost to
      // whoever does not think to look down.
      //
      // So the port DEFAULTS to Unequip (0) - the light goes back to the
      // pack and `RememberLastLightSource` lights it again when a hand
      // comes free, which is the behaviour the rest of this mod is built
      // around. The mod's own default is ONE CLICK away on the Mods
      // pane's dial; nothing about the Drop path is removed, and the
      // throw (Throwing.ThrowTorchInput) is still how you put a torch on
      // the floor on purpose.
      'Handling.OnStow': Object.freeze({ default: 0, options: lazyWords(() => t('mods.handheldTorches.option.unequip', 'Unequip'), () => t('mods.handheldTorches.option.drop', 'Drop')), get description() { return t('mods.handheldTorches.Handling.OnStow.description', 'Behavior when forced to stow a light source'); } }),
      'Handling.OnPick': Object.freeze({ default: 1, options: lazyWords(() => t('mods.handheldTorches.option.store', 'Store'), () => t('mods.handheldTorches.option.equip', 'Equip'), () => t('mods.handheldTorches.option.forceEquip', 'Force Equip')), get description() { return t('mods.handheldTorches.Handling.OnPick.description', 'Behavior when picking up a light source'); } }),
      'Handling.StowWhenSpellcasting': Object.freeze({ default: true, get description() { return t('mods.handheldTorches.Handling.StowWhenSpellcasting.description', 'Casting, or holding a readied spell, stows the light: no free hand.'); } }),
      'Handling.StowWhenClimbing': Object.freeze({ default: true, get description() { return t('mods.handheldTorches.Handling.StowWhenClimbing.description', 'Climbing stows the light: no free hand.'); } }),
      'Handling.StowWhenSwimming': Object.freeze({ default: true, get description() { return t('mods.handheldTorches.Handling.StowWhenSwimming.description', 'Swimming stows the light: no free hand.'); } }),
      'Handling.RelaxedTwoHandedWeapons': Object.freeze({ default: false, get description() { return t('mods.handheldTorches.Handling.RelaxedTwoHandedWeapons.description', 'Two-handed weapons will only occupy your off-hand when attacking'); } }),   // 3ARMS: the mod ships true; the port ships false - see the departure in Handheld-Torches.md
      'Handling.RelaxedLanterns': Object.freeze({ default: false, get description() { return t('mods.handheldTorches.Handling.RelaxedLanterns.description', 'If enabled, will not stow lanterns when both hands are occupied'); } }),
      // HT-WAIST (Nerd-Garden-Co: "Let the lantern item be able to be hung
      // at the waist instead of having to be held" - and, asked how, a
      // switch on THIS pane, off by default; HT-WAIST-ON, the same day: "Have
      // the lantern change on by default" - it ships ON): A DEPARTURE ON THIS PANE, AND
      // THE FIRST KEY THE MOD DOES NOT SHIP AT ALL. Every earlier one
      // (MODS-ON Sprite, HT4 Tab, SOC5 F, HT5 Bob, HT7 OnStow, 3ARMS) moves
      // a shipped default; this one is the port's own switch, sitting beside the
      // mod's RelaxedLanterns because it is that switch taken the rest of
      // the way. Relaxed keeps a lantern lit when both hands are busy; ON,
      // this hangs it at the waist - it never needs a free hand, is never
      // stowed for a two-hander, a bow, a spell, a climb or a swim, the
      // first-person hand never holds it, and the light shines from the hip
      // (systems/playerTorch.js lanternAtWaist). Torches and candles are
      // still held. The vendored modsettings.json is untouched; the pane's
      // pin names this key as the port's (test/systems/ht1_handheldtorches.test.js).
      'Handling.LanternsAtWaist': Object.freeze({ default: true, get description() { return t('mods.handheldTorches.Handling.LanternsAtWaist.description', 'If enabled, lanterns hang at your waist instead of being held: they never need a free hand, are never stowed, and light you from the hip. Torches and candles are still held. (This port’s own switch - the mod has none.)'); } }),
      'Throwing.ThrowTorchInput': Object.freeze({ default: "X", text: true, get description() { return t('mods.handheldTorches.Throwing.ThrowTorchInput.description', 'Hold to wind up a throw, release to throw a torch.'); } }),   // not read by the mod any more - the key is the registry's action (inputActions.js MOD_ACTIONS); a player's saved value is carried there once (migrateKeyBinds)
      'Throwing.ThrowStrength': Object.freeze({ default: 1.0, min: 0.0, max: 10.0, float: true, step: 0.25, get description() { return t('mods.handheldTorches.Throwing.ThrowStrength.description', 'Multiplier on the throw\u2019s speed (25 at full Strength).'); } }),
      'Throwing.GravityStrength': Object.freeze({ default: 1.0, min: 0.0, max: 10.0, float: true, step: 0.25, get description() { return t('mods.handheldTorches.Throwing.GravityStrength.description', 'Multiplier on the thrown torch\u2019s fall.'); } }),
      'Throwing.ThrowAngleOffset': Object.freeze({ default: 15.0, min: 0.0, max: 45.0, float: true, step: 0.25, get description() { return t('mods.handheldTorches.Throwing.ThrowAngleOffset.description', 'Degrees above the look the torch leaves at.'); } }),
      'Throwing.ThrowDispersion': Object.freeze({ default: 1.0, min: 0.0, max: 3.0, float: true, step: 0.1, get description() { return t('mods.handheldTorches.Throwing.ThrowDispersion.description', 'Degrees of random spread on the throw.'); } }),
      'Throwing.ThrowScaleSpeed': Object.freeze({ default: 1.0, min: 0.0, max: 10.0, float: true, step: 0.25, get description() { return t('mods.handheldTorches.Throwing.ThrowScaleSpeed.description', 'How fast the wind-up charges while the key is held.'); } }),
      'Throwing.ShowTrajectory': Object.freeze({ default: true, get description() { return t('mods.handheldTorches.Throwing.ShowTrajectory.description', 'Draws the throw\u2019s arc while the key is held (DFU only; the port has no world-space line to draw it with \u2014 AUDIT 66 F9).'); } }),
      'Throwing.Bounciness': Object.freeze({ default: 0.5, min: 0.0, max: 1.0, float: true, step: 0.05, get description() { return t('mods.handheldTorches.Throwing.Bounciness.description', 'How much speed a thrown torch keeps when it bounces.'); } }),
      'Throwing.Combustion': Object.freeze({ default: true, get description() { return t('mods.handheldTorches.Throwing.Combustion.description', 'A thrown torch that strikes a foe can set it alight.'); } }),
      'Throwing.Accuracy': Object.freeze({ default: 50, min: 0, max: 100, get description() { return t('mods.handheldTorches.Throwing.Accuracy.description', 'The to-hit modifier of the thrown torch.'); } }),
      'Throwing.Duration': Object.freeze({ default: 3, min: 0, max: 60, get description() { return t('mods.handheldTorches.Throwing.Duration.description', 'Rounds the fire burns on a struck foe.'); } }),
      'Throwing.Chance': Object.freeze({ default: 50, min: 0, max: 100, get description() { return t('mods.handheldTorches.Throwing.Chance.description', '% chance the fire takes on a struck foe.'); } }),
      'Throwing.Magnitude': Object.freeze({ default: Object.freeze([1, 2]), tuple: 'int', get description() { return t('mods.handheldTorches.Throwing.Magnitude.description', 'Fire damage a round, least and most.'); } }),
      'Throwing.Emission': Object.freeze({ default: true, get description() { return t('mods.handheldTorches.Throwing.Emission.description', 'A burning foe carries a light.'); } }),
      'Throwing.EmissionShadows': Object.freeze({ default: false, get description() { return t('mods.handheldTorches.Throwing.EmissionShadows.description', 'A burning foe\u2019s light casts shadows (DFU only; no twin here).'); } }),
      // the
      // shipped modsettings.json carries `Sprite = False`, so the mod itself
      // ships its first-person hand switched off - and the hand is the mod's
      // whole subject. The HT2 audit measured what that costs: everything
      // works (all eight sprites decode and upload, the hand is free, the
      // torch is lit) and `draw()` still answers false, so a player lights a
      // torch and sees nothing. This ONE default departs; Ledger A row MODS-ON.
      'Modules.Sprite': Object.freeze({ default: true, get description() { return t('mods.handheldTorches.Modules.Sprite.description', 'Sprite: a first-person hand holding the lit torch or lantern.'); } }),
      // HT5 (Nerd-Garden-Co: "the torch when being held isn't affected by
      // the weapon bob like everything else"): THE THIRD DEPARTURE FROM THE
      // MOD'S SHIPPED KEYS. The mod ships its three motion modules OFF -
      // they restate Weapon Widget's Bob, Inertia and Step laws so the hand
      // can move WITH the weapon, and the mod leaves it to the player to
      // switch on whichever the widget has on (its Bob.Offset says so: "For
      // use with weapon bob"). This port ships Weapon Widget with Bob ON
      // (its own shipped default), so a torch hand that shipped still beside
      // a weapon that sways is the two mods disagreeing about one walk. Bob
      // and Inertia follow the widget's shipped defaults (Inertia is on there
      // by the owner's feel ruling); Step stays off, as the widget ships it.
      // The player may still turn any of the three
      // either way; this is about what SHIPS.
      'Modules.Bob': Object.freeze({ default: true, get description() { return t('mods.handheldTorches.Modules.Bob.description', 'Bob: the sprite sways as you walk, in step with Weapon Widget\u2019s bob.'); } }),
      'Modules.Inertia': Object.freeze({ default: true, get description() { return t('mods.handheldTorches.Modules.Inertia.description', 'Inertia: the sprite lags the look and your movement.'); } }),
      'Modules.Step': Object.freeze({ default: false, get description() { return t('mods.handheldTorches.Modules.Step.description', 'Step: the sprite\u2019s position is rounded so it moves in steps.'); } }),
      'Presentation.Tint': Object.freeze({ default: true, get description() { return isModHeld('first-person-lighting') ? t('mods.handheldTorches.Presentation.Tint.descriptionHeld', 'Matches the weapon sprite\'s tint.') : t('mods.handheldTorches.Presentation.Tint.description', 'Matches the weapon sprite\'s tint when using First-Person-Lighting.'); } }),
      'Presentation.Ambidexterity': Object.freeze({ default: false, get description() { return t('mods.handheldTorches.Presentation.Ambidexterity.description', 'Mirror the first-person graphic depending on the free hand. Recommended when using Shield Widget.'); } }),
      'Presentation.Scale': Object.freeze({ default: 0.8, min: 0.8, max: 1.2, float: true, step: 0.05, get description() { return t('mods.handheldTorches.Presentation.Scale.description', 'Size of the first-person sprite.'); } }),
      'Presentation.Offset': Object.freeze({ default: Object.freeze([0.5, 0.5]), tuple: 'float', get description() { return t('mods.handheldTorches.Presentation.Offset.description', 'Where the sprite rests: in from the side (of half the screen) and up from the bottom (of a quarter).'); } }),
      'Presentation.Speed': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.handheldTorches.Presentation.Speed.description', 'How fast the sprite slides on and off the screen.'); } }),
      'Presentation.LockAspectRatio': Object.freeze({ default: true, get description() { return t('mods.handheldTorches.Presentation.LockAspectRatio.description', 'The sprite scales by the screen\u2019s width alone, keeping its proportions.'); } }),
      'Presentation.PlayerTorchAudio': Object.freeze({ default: true, get description() { return t('mods.handheldTorches.Presentation.PlayerTorchAudio.description', 'Plays a looping burning SFX when you have a torch equipped'); } }),
      'Presentation.AudioVolume': Object.freeze({ default: 0.5, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.handheldTorches.Presentation.AudioVolume.description', 'Volume of the burning loop and the torch sounds.'); } }),
      'Bob.Length': Object.freeze({ default: 100, min: 0, max: 200, get description() { return t('mods.handheldTorches.Bob.Length.description', 'Amount of bobs in a single stride'); } }),
      'Bob.Offset': Object.freeze({ default: 0.0, min: 0.0, max: 1.0, float: true, step: 0.05, get description() { return t('mods.handheldTorches.Bob.Offset.description', 'Advances the bob timing. For use with weapon bob.'); } }),
      'Bob.SizeX': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.handheldTorches.Bob.SizeX.description', 'Extent of horizontal movement when bobbing'); } }),
      'Bob.SizeY': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.handheldTorches.Bob.SizeY.description', 'Extent of vertical movement when bobbing'); } }),
      'Bob.SpeedMove': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.handheldTorches.Bob.SpeedMove.description', 'Speed of transition between stationary and moving'); } }),
      'Bob.SpeedState': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.handheldTorches.Bob.SpeedState.description', 'Speed of transition between movement states'); } }),
      'Bob.Shape': Object.freeze({ default: 0, options: lazyWords(() => t('mods.handheldTorches.option.u', 'U'), () => t('mods.handheldTorches.option.sideways8', 'Sideways 8'), () => t('mods.handheldTorches.option.invertedU', 'Inverted U')), get description() { return t('mods.handheldTorches.Bob.Shape.description', 'Shape of bob'); } }),
      'Bob.BobWhileIdle': Object.freeze({ default: true, get description() { return t('mods.handheldTorches.Bob.BobWhileIdle.description', 'Whether the shield will slightly bob while stationary'); } }),
      'Inertia.Scale': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.handheldTorches.Inertia.Scale.description', 'The maximum distance that the sprite will be offset'); } }),
      'Inertia.Speed': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.handheldTorches.Inertia.Speed.description', 'The speed that the sprite will move at towards the target offset'); } }),
      'Inertia.ForwardDepth': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.handheldTorches.Inertia.ForwardDepth.description', 'Multiplier for the change in scale when moving forward or backward'); } }),
      'Inertia.ForwardSpeed': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.handheldTorches.Inertia.ForwardSpeed.description', 'The speed that the sprite will scale towards the target depth'); } }),
      'Step.Length': Object.freeze({ default: 1, min: 1, max: 10, get description() { return t('mods.handheldTorches.Step.Length.description', 'The number (x8) whose multiples will be used for snapping'); } }),
      'Step.Condition': Object.freeze({ default: 0, options: lazyWords(() => t('mods.handheldTorches.option.sheatheAttackOnly', 'Sheathe/Attack Only'), () => t('mods.handheldTorches.option.allTransforms', 'All Transforms')), get description() { return t('mods.handheldTorches.Step.Condition.description', 'Whether the snapping only affects Sheathing or also other options like Bob, Inertia and Recoil'); } }),
      'Compatibility.TextureScaleFactor': Object.freeze({ default: 1, min: 0, max: 8, get description() { return t('mods.handheldTorches.Compatibility.TextureScaleFactor.description', 'A custom texture\u2019s pixels per screen pixel of the 320x200 surface.'); } }),
    }),
  }),
  // AMBIENT TEXT 1.8 (Regnier). Its one section, `AmbientText`,
  // and its four SliderIntKeys, names, bounds and defaults exactly as
  // modsettings.json ships them, plus the port's own `Enabled`.
  // `interval` keeps the mod's own name and not the field's
  // (`stdInterval`) - the pane shows the player what the author called
  // it. All four are REAL-TIME SECONDS, not game time: the mod ticks on
  // Unity's `Time.unscaledTime`, so its pace is the same whether you
  // are standing still or riding a horse at 14x.
  'ambient-text': Object.freeze({
    title: 'Ambient Text',
    author: 'Regnier',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.ambientText.Enabled.description', 'Now and then, a short line in the corner about where you are: what a crypt smells like, what a '
            + 'village sounds like at night, how the desert light looks. It depends on the place, the time and the '
            + 'weather, and stays quiet indoors.');
        },
      }),
      textChance: Object.freeze({ default: 33, min: 0, max: 100, get description() { return t('mods.ambientText.textChance.description', 'Chance % of selecting any ambient text each interval'); } }),
      interval: Object.freeze({ default: 200, min: 60, max: 600, get description() { return t('mods.ambientText.interval.description', 'Interval length between checking ambient text in real time seconds'); } }),
      postTextInterval: Object.freeze({ default: 500, min: 60, max: 600, get description() { return t('mods.ambientText.postTextInterval.description', 'Interval length after displaying a message in real time seconds'); } }),
      textDisplayTime: Object.freeze({ default: 3, min: 1, max: 10, get description() { return t('mods.ambientText.textDisplayTime.description', 'Length of time text messages are displayed in seconds'); } }),
    }),
  }),
  // ── EYE OF THE BEHOLDER 2.1 (EOTB) ──────────────────────────────
  // RedRoryOTheGlen's third-person camera and player sprite, every key
  // the bundle's modsettings.json ships, under its own section name, as
  // it ships them - plus the port's own `Enabled`. Nerd-Garden-Co's ruling on why
  // a port that already has third person carries a second one
  // : "This is moreso for those who opt out of using
  // morrowind." The Morrowind body needs Morrowind data; this one does
  // not, and `player/mwView.js` says in its own head that a player
  // without it "has no third person at all". Three defaults depart from
  // the bundle, each marked at its key.
  'eye-of-the-beholder': Object.freeze({
    title: 'Eye Of The Beholder',
    author: 'RedRoryOTheGlen',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.eyeOfTheBeholder.Enabled.description', 'Third person without Morrowind data. Scroll out and the camera moves behind your shoulder and keeps '
            + 'clear of walls. You are drawn as the mod’s character sprite, from all sides, standing, walking, '
            + 'attacking and casting, on foot and on horseback. Its attack and death animations aren’t included. '
            + 'Off keeps you in first person unless you use the Morrowind body.');
        },
      }),
      'Camera.StartInThirdPerson': Object.freeze({ default: false, get description() { return t('mods.eyeOfTheBeholder.Camera.StartInThirdPerson.description', 'Determines the POV when starting or loading a game'); } }),
      'Camera.FrontalPlaneOffset': Object.freeze({ default: Object.freeze([0.0, 0.5]), tuple: 'float', get description() { return t('mods.eyeOfTheBeholder.FrontalPlaneOffset.description', 'Moves the camera position on the X and Y axes'); } }),
      'Camera.LongitudinalDistance': Object.freeze({ default: 2.0, min: 1, max: 10, float: true, get description() { return t('mods.eyeOfTheBeholder.LongitudinalDistance.description', 'Moves the camera position nearer or further to the player'); } }),
      'Camera.MinimumDistance': Object.freeze({ default: 0.8, min: 0, max: 1, float: true, get description() { return t('mods.eyeOfTheBeholder.Camera.MinimumDistance.description', 'Prevents the camera from moving too close to the player. Value is a fraction of the Z offset.'); } }),
      'Camera.RidingOffset': Object.freeze({ default: 1.0, min: 0, max: 2, float: true, get description() { return t('mods.eyeOfTheBeholder.Camera.RidingOffset.description', 'Additional scaling offset to Y and Z axes when riding.'); } }),
      'Camera.Speed': Object.freeze({ default: 10.0, min: 1, max: 20, float: true, get description() { return t('mods.eyeOfTheBeholder.Camera.Speed.description', 'How fast the camera catches up to where it should be.'); } }),
      'Camera.Dampen': Object.freeze({ default: 1.0, min: 0, max: 5, float: true, get description() { return t('mods.eyeOfTheBeholder.Camera.Dampen.description', 'How much the camera lags behind a sudden move.'); } }),
      'Camera.Auto-Switch': Object.freeze({ default: true, get description() { return t('mods.eyeOfTheBeholder.Camera.AutoSwitch.description', 'X offset will be automatically mirrored if there is not enough space for the camera'); } }),
      'Camera.SwitchResetTime': Object.freeze({ default: 3.0, min: 0, max: 6, float: true, get description() { return t('mods.eyeOfTheBeholder.Camera.SwitchResetTime.description', 'Time before the auto-switch is reverted. Set to 0 to disable'); } }),
      // EOTB4 (Nerd-Garden-Co: "instead of numpad being used to change
      // views, I want it scrollable like how we handle morrowind").
      // THE MOD'S OWN KEY, KEPT AND SUPERSEDED. The wheel is the only
      // way in and out now, so this binding does nothing - listed all
      // the same, because the pane is a record of what the mod ships
      // and a key quietly deleted is a key nobody can ask about (the
      // shape HT's `Throwing.ShowTrajectory` is kept in).
      'Camera.TogglePerspective': Object.freeze({ default: 'KeypadEnter', text: true, get description() { return t('mods.eyeOfTheBeholder.Camera.TogglePerspective.description', 'The mod\u2019s own view key. The port takes the WHEEL instead \u2014 scroll out of first person and on out, as the Morrowind camera already does \u2014 so this binding is inert here.'); } }),
      // HT4's finding again, same author, same key: the mod ships Tab,
      // which is free in Daggerfall Unity and SPENT here - PX15 gave it
      // to the port's own pixel dial (ui/input.js). B is unbound in
      // DFU's defaults and unused by the port and by this mod's other
      // keys, and it stays the player's to rebind.
      'Camera.SwitchShoulder': Object.freeze({ default: 'B', text: true, get description() { return t('mods.eyeOfTheBeholder.Camera.SwitchShoulder.description', 'Mirrors the camera\u2019s X offset if it is non-zero (the mod ships Tab; the port had already spent it on the pixel dial).'); } }),   // not read by the mod any more - the key is the registry's action (inputActions.js MOD_ACTIONS); a player's saved value is carried there once (migrateKeyBinds)
      'CameraOverrideWeapon.Enable': Object.freeze({ default: false, get description() { return t('mods.eyeOfTheBeholder.CameraOverrideWeapon.Enable.description', 'Use this section\u2019s offsets while a weapon or spell is readied.'); } }),
      'CameraOverrideWeapon.FrontalPlaneOffset': Object.freeze({ default: Object.freeze([0.0, 0.5]), tuple: 'float', get description() { return t('mods.eyeOfTheBeholder.FrontalPlaneOffset.description', 'Moves the camera position on the X and Y axes'); } }),
      'CameraOverrideWeapon.LongitudinalDistance': Object.freeze({ default: 2.0, min: 1, max: 10, float: true, get description() { return t('mods.eyeOfTheBeholder.LongitudinalDistance.description', 'Moves the camera position nearer or further to the player'); } }),
      'CameraOverrideMount.Enable': Object.freeze({ default: false, get description() { return t('mods.eyeOfTheBeholder.CameraOverrideMount.Enable.description', 'Use this section\u2019s offsets while riding.'); } }),
      'CameraOverrideMount.FrontalPlaneOffset': Object.freeze({ default: Object.freeze([0.0, 0.5]), tuple: 'float', get description() { return t('mods.eyeOfTheBeholder.FrontalPlaneOffset.description', 'Moves the camera position on the X and Y axes'); } }),
      'CameraOverrideMount.LongitudinalDistance': Object.freeze({ default: 2.0, min: 1, max: 10, float: true, get description() { return t('mods.eyeOfTheBeholder.LongitudinalDistance.description', 'Moves the camera position nearer or further to the player'); } }),
      'CameraOverrideBoat.Enable': Object.freeze({ default: false, get description() { return t('mods.eyeOfTheBeholder.CameraOverrideBoat.Enable.description', 'Use this section\u2019s offsets while sailing.'); } }),
      'CameraOverrideBoat.FrontalPlaneOffset': Object.freeze({ default: Object.freeze([0.0, 0.0]), tuple: 'float', get description() { return t('mods.eyeOfTheBeholder.FrontalPlaneOffset.description', 'Moves the camera position on the X and Y axes'); } }),
      'CameraOverrideBoat.LongitudinalDistance': Object.freeze({ default: 2.0, min: 0, max: 10, float: true, get description() { return t('mods.eyeOfTheBeholder.LongitudinalDistance.description', 'Moves the camera position nearer or further to the player'); } }),
      'CameraOverrideBoat.Target': Object.freeze({ default: 1, options: lazyWords(() => t('mods.eyeOfTheBeholder.option.hull', 'Hull'), () => t('mods.eyeOfTheBeholder.option.masthead', 'Masthead')), get description() { return t('mods.eyeOfTheBeholder.CameraOverrideBoat.Target.description', 'What the camera looks at while sailing.'); } }),
      // MODS-ON, and Nerd-Garden-Co's own ask. The mod ships this OFF, and it is
      // the arm the port's whole view seam is built on - with it off
      // there is no way into third person at all, because the key
      // above is inert here. Ledger A row MODS-ON, as HT's
      // `Modules.Sprite` is.
      'CameraScrolling.ScrollableZOffset': Object.freeze({ default: true, get description() { return t('mods.eyeOfTheBeholder.CameraScrolling.ScrollableZOffset.description', 'Move the camera closer to or further from the player with an axis'); } }),
      'CameraScrolling.ScrollIncrement': Object.freeze({ default: 0.2, min: 0.1, max: 1, float: true, get description() { return t('mods.eyeOfTheBeholder.CameraScrolling.ScrollIncrement.description', 'Amount of distance traveled with every scroll'); } }),
      // `axis`, not `text`: this names a Unity input AXIS, not a
      // KeyCode, and the two are different kinds wearing the same
      // JSON type (TextKey). Declaring it as a key told HT4's
      // spent-key gate to resolve "Mouse ScrollWheel" as a binding,
      // which it is not and never could be. The port's wheel is the
      // DOM's, so this is informational here.
      'CameraScrolling.ScrollableZOffsetAxis': Object.freeze({ default: 'Mouse ScrollWheel', text: true, axis: true, get description() { return t('mods.eyeOfTheBeholder.CameraScrolling.ScrollableZOffsetAxis.description', 'The axis the mod reads to move the camera offset. The port takes the browser\u2019s own wheel, so this names the input rather than choosing it.'); } }),
      'AutoTogglePerspective.ToggleInput': Object.freeze({ default: 'KeypadPlus', text: true, get description() { return t('mods.eyeOfTheBeholder.AutoTogglePerspective.ToggleInput.description', 'Button that arms or disarms the automatic view changes below.'); } }),   // not read by the mod any more - the key is the registry's action (inputActions.js MOD_ACTIONS); a player's saved value is carried there once (migrateKeyBinds)
      'AutoTogglePerspective.OnFoot': Object.freeze({ default: 0, options: EOTB_VIEWS, get description() { return t('mods.eyeOfTheBeholder.AutoTogglePerspective.OnFoot.description', 'Which view to take on foot, with nothing readied.'); } }),
      'AutoTogglePerspective.OnFootMelee': Object.freeze({ default: 0, options: EOTB_VIEWS, get description() { return t('mods.eyeOfTheBeholder.AutoTogglePerspective.OnFootMelee.description', 'Which view to take on foot with a weapon readied.'); } }),
      'AutoTogglePerspective.OnFootRanged': Object.freeze({ default: 0, options: EOTB_VIEWS, get description() { return t('mods.eyeOfTheBeholder.AutoTogglePerspective.OnFootRanged.description', 'Which view to take on foot with a bow readied.'); } }),
      'AutoTogglePerspective.OnFootSpell': Object.freeze({ default: 0, options: EOTB_VIEWS, get description() { return t('mods.eyeOfTheBeholder.AutoTogglePerspective.OnFootSpell.description', 'Which view to take on foot with a spell readied.'); } }),
      'AutoTogglePerspective.OnHorse': Object.freeze({ default: 0, options: EOTB_VIEWS, get description() { return t('mods.eyeOfTheBeholder.AutoTogglePerspective.OnHorse.description', 'Which view to take in the saddle.'); } }),
      'AutoTogglePerspective.OnHorseReady': Object.freeze({ default: 0, options: EOTB_VIEWS, get description() { return t('mods.eyeOfTheBeholder.AutoTogglePerspective.OnHorseReady.description', 'Which view to take in the saddle with something readied.'); } }),
      'AutoTogglePerspective.OnLycan': Object.freeze({ default: 0, options: EOTB_VIEWS, get description() { return t('mods.eyeOfTheBeholder.AutoTogglePerspective.OnLycan.description', 'Which view to take transformed.'); } }),
      'AutoTogglePerspective.OnTransitionInterior': Object.freeze({ default: 0, options: EOTB_VIEWS, get description() { return t('mods.eyeOfTheBeholder.AutoTogglePerspective.OnTransitionInterior.description', 'Which view to take on stepping indoors.'); } }),
      'AutoTogglePerspective.OnTransitionExterior': Object.freeze({ default: 0, options: EOTB_VIEWS, get description() { return t('mods.eyeOfTheBeholder.AutoTogglePerspective.OnTransitionExterior.description', 'Which view to take on stepping back outside.'); } }),
      'Graphics.Enable': Object.freeze({ default: true, get description() { return t('mods.eyeOfTheBeholder.Graphics.Enable.description', 'Toggle the player graphic'); } }),
      // DISC23-B (Discord: "EOTB comes with 16 ground models and different
      // mounted models, it would be nice to be able to change our models like in the original mod" / "the game is not
      // allowing us to choose between the different index slots"): the mod's two SLIDERS, kept sliders (0-15, 0-4, as
      // modsettings.json declares them), each index NAMED - the pane drew a bare number, and "7" is not a sprite anyone
      // can choose by. The names are the mod's own preset titles (modpresets.json: Light Fighters 0, Medium Fighters 2,
      // Heavy Fighter F 4 and M 5, Mage F 6 and M 7, Thief Mage 8/9, Fighter Mage 10/11, Thief 12/13, Fighter Thief
      // 14/15), and the art says the rest: every even set is a woman and every odd set a man, and the five riders are
      // the fighters by their helms and boots (green-booted women, cyan-booted men - the on-foot sets' own colours).
      // Daggerfall's own classes follow the mod's
      // sixteen as 16 onwards (player/classSkins.js) - the mod's range kept as its own, the port's past it.
      'Graphics.OnFoot': Object.freeze({ default: 0, min: 0, max: FOOT_SKIN_COUNT - 1, get description() { return t('mods.eyeOfTheBeholder.Graphics.OnFoot.description', 'Sprite when on foot'); },
        labels: lazyWords(() => t('mods.eyeOfTheBeholder.skin.lightFighterFemale', 'Light Fighter (female)'), () => t('mods.eyeOfTheBeholder.skin.lightFighterMale', 'Light Fighter (male)'),
          () => t('mods.eyeOfTheBeholder.skin.mediumFighterFemale', 'Medium Fighter (female)'), () => t('mods.eyeOfTheBeholder.skin.mediumFighterMale', 'Medium Fighter (male)'),
          () => t('mods.eyeOfTheBeholder.skin.heavyFighterFemale', 'Heavy Fighter (female)'), () => t('mods.eyeOfTheBeholder.skin.heavyFighterMale', 'Heavy Fighter (male)'),
          () => t('mods.eyeOfTheBeholder.skin.mageFemale', 'Mage (female)'), () => t('mods.eyeOfTheBeholder.skin.mageMale', 'Mage (male)'),
          () => t('mods.eyeOfTheBeholder.skin.thiefMageFemale', 'Thief Mage (female)'), () => t('mods.eyeOfTheBeholder.skin.thiefMageMale', 'Thief Mage (male)'),
          () => t('mods.eyeOfTheBeholder.skin.fighterMageFemale', 'Fighter Mage (female)'), () => t('mods.eyeOfTheBeholder.skin.fighterMageMale', 'Fighter Mage (male)'),
          () => t('mods.eyeOfTheBeholder.skin.thiefFemale', 'Thief (female)'), () => t('mods.eyeOfTheBeholder.skin.thiefMale', 'Thief (male)'),
          () => t('mods.eyeOfTheBeholder.skin.fighterThiefFemale', 'Fighter Thief (female)'), () => t('mods.eyeOfTheBeholder.skin.fighterThiefMale', 'Fighter Thief (male)'),
          ...CLASS_SKINS.map((skin) => () => classSkinLabel(skin))) }),   // L10N4: the class skins' names read when they are read, as the mod's are
      'Graphics.OnHorse': Object.freeze({ default: 0, min: 0, max: 4, get description() { return t('mods.eyeOfTheBeholder.Graphics.OnHorse.description', 'Sprite when riding a horse'); },
        labels: lazyWords(() => t('mods.eyeOfTheBeholder.skin.lightFighterFemale', 'Light Fighter (female)'), () => t('mods.eyeOfTheBeholder.skin.mediumFighterMale', 'Medium Fighter (male)'),
          () => t('mods.eyeOfTheBeholder.skin.mediumFighterFemale', 'Medium Fighter (female)'), () => t('mods.eyeOfTheBeholder.skin.heavyFighterMale', 'Heavy Fighter (male)'),
          () => t('mods.eyeOfTheBeholder.skin.heavyFighterFemale', 'Heavy Fighter (female)')) }),
      'Graphics.ReadyStance': Object.freeze({ default: 2, options: lazyWords(() => t('mods.eyeOfTheBeholder.option.never', 'Never'), () => t('mods.eyeOfTheBeholder.option.whenIdle', 'When Idle'), () => t('mods.eyeOfTheBeholder.option.whenIdleOrMoving', 'When Idle or Moving')), get description() { return t('mods.eyeOfTheBeholder.Graphics.ReadyStance.description', 'Whether the sprite will change states when readying a weapon or spell'); } }),
      'Graphics.TurnToView': Object.freeze({ default: 2, options: lazyWords(() => t('mods.eyeOfTheBeholder.option.never', 'Never'), () => t('mods.eyeOfTheBeholder.option.onlyWhenAnimating', 'Only When Animating'), () => t('mods.eyeOfTheBeholder.option.whenWeaponReadied', 'When Weapon Readied'), () => t('mods.eyeOfTheBeholder.option.always', 'Always')), get description() { return t('mods.eyeOfTheBeholder.Graphics.TurnToView.description', 'Configure when the sprite turns to face the view'); } }),
      'Graphics.AttackStrings': Object.freeze({ default: 3, options: lazyWords(() => localizedText('none', 'None'), () => t('mods.eyeOfTheBeholder.option.mirror', 'Mirror'), () => t('mods.eyeOfTheBeholder.option.pingPong', 'PingPong'), () => t('mods.eyeOfTheBeholder.option.mixed', 'Mixed')), get description() { return t('mods.eyeOfTheBeholder.Graphics.AttackStrings.description', 'Optional attack animations. Every attack plays one stroke of the swing here, the two strokes alternating blow by blow, so PingPong plays as None and Mixed as Mirror.'); } }),
      'Graphics.MirrorTime': Object.freeze({ default: 3.0, min: 1, max: 5, float: true, get description() { return t('mods.eyeOfTheBeholder.Graphics.MirrorTime.description', 'Time before reverting the mirrored state. Set to 0 to disable.'); } }),
      'Graphics.PingPongOffset': Object.freeze({ default: 1, min: -3, max: 3, get description() { return t('mods.eyeOfTheBeholder.Graphics.PingPongOffset.description', 'Adjusts the point in the animation where it starts playing backwards - inert here, as an attack plays one stroke and never plays backwards.'); } }),
      'Graphics.FirstPersonBillboard': Object.freeze({ default: 1, options: lazyWords(() => localizedText('none', 'None'), () => t('mods.eyeOfTheBeholder.option.shadowsOnly', 'Shadows Only'), () => t('mods.eyeOfTheBeholder.option.visible', 'Visible')), get description() { return t('mods.eyeOfTheBeholder.Graphics.FirstPersonBillboard.description', 'Visibility of the player billboard in first-person'); } }),
      'Graphics.ShowCart': Object.freeze({ default: true, get description() { return t('mods.eyeOfTheBeholder.Graphics.ShowCart.description', 'A 3D cart will follow your billboard when using the Cart Transport Mode'); } }),
      'Graphics.TorchOffset': Object.freeze({ default: 1, options: lazyWords(() => t('mods.eyeOfTheBeholder.option.vanilla', 'Vanilla'), () => t('mods.eyeOfTheBeholder.option.billboard', 'Billboard'), () => t('mods.eyeOfTheBeholder.option.selfie', 'Selfie')), get description() { return t('mods.eyeOfTheBeholder.Graphics.TorchOffset.description', 'Whether the torch follows the orientation of the sprite'); } }),
      'Animation.WalkCycleSpeed': Object.freeze({ default: 1.0, min: 0.5, max: 1.5, float: true, get description() { return t('mods.eyeOfTheBeholder.Animation.WalkCycleSpeed.description', 'Multiplier on how fast the walk cycle plays.'); } }),
      'Animation.SyncFootsteps': Object.freeze({ default: true, get description() { return t('mods.eyeOfTheBeholder.Animation.SyncFootsteps.description', 'Footstep sounds fire on the sprite\u2019s own footfalls.'); } }),
      'Animation.BillboardScale': Object.freeze({ default: 1.0, min: 0, max: 10, float: true, get description() { return t('mods.eyeOfTheBeholder.Animation.BillboardScale.description', 'Size of the player sprite.'); } }),
      'Animation.FineBillboardScale': Object.freeze({ default: 0.0, min: 0, max: 1, float: true, get description() { return t('mods.eyeOfTheBeholder.Animation.FineBillboardScale.description', 'Added to BillboardScale, for a finer adjustment.'); } }),
      'Animation.GlobalOffsetScale': Object.freeze({ default: 1.0, min: 0, max: 10, float: true, get description() { return t('mods.eyeOfTheBeholder.Animation.GlobalOffsetScale.description', 'Multiplier on every sprite offset. INERT in the mod itself: its assembly reads the dial into a field nothing consumes (get_scaleOffset has no caller), and the port keeps that.'); } }),
      'Animation.FineGlobalOffsetScale': Object.freeze({ default: 0.0, min: 0, max: 1, float: true, get description() { return t('mods.eyeOfTheBeholder.Animation.FineGlobalOffsetScale.description', 'Added to GlobalOffsetScale, for a finer adjustment - inert, as that is.'); } }),
      'Compatibility.Don\'tHideWeapon': Object.freeze({ default: false, get description() { return t('mods.eyeOfTheBeholder.Compatibility.DontHideWeapon.description', 'Stops the FPV Weapon graphic from being hidden or shown'); } }),
      'Compatibility.Don\'tHideHorse': Object.freeze({ default: false, get description() { return t('mods.eyeOfTheBeholder.Compatibility.DontHideHorse.description', 'Stops the FPV Horse graphic from being hidden or shown'); } }),
      'Compatibility.Don\'tOffsetAttacks': Object.freeze({ default: false, get description() { return t('mods.eyeOfTheBeholder.Compatibility.DontOffsetAttacks.description', 'Stops the attack-from-body code from running for melee and ranged'); } }),
      'Debug.ShowMessages': Object.freeze({ default: true, get description() { return t('mods.eyeOfTheBeholder.Debug.ShowMessages.description', 'Print the mod\u2019s own status lines when the view or the shoulder changes.'); } }),
    }),
  }),
  // IMMERSIVE
  // FOOTSTEPS 1.01 (Kirk.O). The shipped modsettings.json's four sections
  // and ten keys, section and name joined with a dot, the port's own
  // `Enabled` in front (MO1: on by default). The mod ships its clips in
  // two qualities and LoadAudio picks by SoundClipQuality; the two
  // ErrorLogging keys and the compat-warning key are declared so the pane
  // matches the mod's, though the port has no log file to spam and no
  // Better Ambience / Tempered Interiors / Travel Options to warn about.
  'immersive-footsteps': Object.freeze({
    title: 'Immersive Footsteps',
    author: 'Kirk.O',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() { return t('mods.immersiveFootsteps.Enabled.description', 'Footsteps that match the ground you walk on, and armor that rattles as you move.'); },
      }),
      'AudioQualitySettings.SoundClipQuality': Object.freeze({ default: 0, options: lazyWords(() => t('mods.immersiveFootsteps.option.lowQualityRetro', 'Low-Quality (Retro)'), () => t('mods.immersiveFootsteps.option.highQuality', 'High-Quality')), get description() { return t('mods.immersiveFootsteps.AudioQualitySettings.SoundClipQuality.description', 'What Quality Sound-Clips Get Used'); } }),
      'FootstepSettings.AllowFootstepSounds': Object.freeze({ default: true, get description() { return t('mods.immersiveFootsteps.FootstepSettings.AllowFootstepSounds.description', 'If Player Footsteps Should Make A Sound || Default = True'); } }),
      'FootstepSettings.FootstepVolumeMulti': Object.freeze({ default: 1.0, min: 0.0, max: 10.0, float: true, step: 0.1, get description() { return t('mods.immersiveFootsteps.FootstepSettings.FootstepVolumeMulti.description', 'The Volume Level Multiplier For Footstep Sounds'); } }),
      'FootstepSettings.FootstepFrequency': Object.freeze({ default: 0.6, min: 0.3, max: 3.0, float: true, step: 0.1, get description() { return t('mods.immersiveFootsteps.FootstepSettings.FootstepFrequency.description', 'How Frequent Footstep Sounds Should Be, Lower = More Often, Higher = Less Often'); } }),
      'ArmorSwaySettings.AllowArmorSwaySounds': Object.freeze({ default: true, get description() { return t('mods.immersiveFootsteps.ArmorSwaySettings.AllowArmorSwaySounds.description', 'If Armor Specific Sounds Play When The Player Moves About || Default = True'); } }),
      'ArmorSwaySettings.ArmorSwayVolumeMulti': Object.freeze({ default: 1.0, min: 0.0, max: 10.0, float: true, step: 0.1, get description() { return t('mods.immersiveFootsteps.ArmorSwaySettings.ArmorSwayVolumeMulti.description', 'The Volume Level Multiplier For Armor Sway Sounds'); } }),
      'ArmorSwaySettings.ArmorSwayFrequency': Object.freeze({ default: 0.6, min: 0.3, max: 3.0, float: true, step: 0.1, get description() { return t('mods.immersiveFootsteps.ArmorSwaySettings.ArmorSwayFrequency.description', 'How Frequent Armor Sway Sounds Should Be, Lower = More Often, Higher = Less Often'); } }),
      'ErrorLoggingAndCompatibilitySettings.AllowModCompatWarnings': Object.freeze({ default: true, get description() { return t('mods.immersiveFootsteps.ErrorLoggingAndCompatibilitySettings.AllowModCompatWarnings.description', 'If Mod Should Give Warning Messages About Detected Incompatibility Issues || Default = True'); } }),
      'ErrorLoggingAndCompatibilitySettings.AllowVerboseErrorLogging': Object.freeze({ default: false, get description() { return t('mods.immersiveFootsteps.ErrorLoggingAndCompatibilitySettings.AllowVerboseErrorLogging.description', 'If Mod Should Print Full & Verbose Error Logs For Debugging || Default = False'); } }),
      'ErrorLoggingAndCompatibilitySettings.DoNotSpamExceptionsLogs': Object.freeze({ default: true, get description() { return t('mods.immersiveFootsteps.ErrorLoggingAndCompatibilitySettings.DoNotSpamExceptionsLogs.description', 'Only Log Mod Exceptions Once Per Session, To Not Fill Log File || Default = True'); } }),
    }),
  }),
  // BETTER AMBIENCE 0.1.4 (Joshua Steinhauer). The shipped modsettings.json's
  // six sections and twenty keys, section and name joined with a dot (the
  // section names carry spaces, as the mod wrote them: 'Better Footsteps.enable'),
  // the port's own `Enabled` in front. ONE DEPARTURE FROM THE SHIPPED
  // KEYS: `Better Footsteps.enable` ships OFF. The mod ships it on, and so
  // does Immersive Footsteps ship its own stride on - and Immersive Footsteps'
  // author wrote the ruling (ImmersiveFootstepsMain.cs:424-449): with both
  // on "you will be constantly hearing overlapping footstep sounds", so
  // "you should always have Better Ambience's 'Better Footsteps' setting
  // disabled", and it posts a warning box at every game start until you do.
  // This port ships the pair the way that author says a player should run
  // them, and ports his warning for the player who turns both on anyway.
  // BA2 (Nerd-Garden-Co: "before any lighting work/the ambient mod that was
  // introduced I really liked how the dungeons were properly dark ... is
  // there any way to reintroduce that properly?"): THE SECOND DEPARTURE.
  // `Dungeon Lighting.enableFogAmbientEffect` ships OFF. The mod ships it
  // on, and on it replaces DFU's flat 0.12 dungeon ambient with a Trilight
  // grey of ~0.40 tinted toward the dungeon's fog colour - three times the
  // classic dark, and past the Dungeon Brightness setting, which only
  // scales the flat ambient. Off, a dungeon is as dark as DFU's (and, under
  // the enhanced lane, EL4's dark on top); the fog and the reverb stay as
  // shipped, and a player who sets the toggle keeps it. The other departure
  // is the footsteps' above.
  // Every other module ships as the mod ships it. The keys the mod wrote no
  // description for carry the port's words (the pin requires one).
  'better-ambience': Object.freeze({
    title: 'Better Ambience',
    author: 'Joshua Steinhauer',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.betterAmbience.Enabled.description', 'The camera shakes when you’re hurt, each dungeon gets its own fog, light and echo, and you can hear '
            + 'rain indoors.');
        },
      }),
      'Better Footsteps.enable': Object.freeze({ default: false, get description() { return t('mods.betterAmbience.BetterFootsteps.enable.description', 'Enables better footsteps module'); } }),
      'Better Footsteps.armorVolume': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.betterAmbience.BetterFootsteps.armorVolume.description', 'Volume for armor clanking'); } }),
      'Better Footsteps.footstepVolume': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.1, get description() { return t('mods.betterAmbience.BetterFootsteps.footstepVolume.description', 'Volume for footsteps'); } }),
      'Dungeon Reverb.level': Object.freeze({ default: 1, options: lazyWords(() => localizedText('low', 'Low'), () => localizedText('medium', 'Medium'), () => localizedText('high', 'High')), get description() { return t('mods.betterAmbience.DungeonReverb.level.description', 'How much a dungeon echoes: Low is a cave, Medium a stone room, High a quarry.'); } }),
      'Camera Shake.shakeAmountAdd': Object.freeze({ default: 0.0, min: 0.0, max: 20.0, float: true, step: 0.5, get description() { return t('mods.betterAmbience.CameraShake.shakeAmountAdd.description', 'Shake added to every hit, before the hit\u2019s own share.'); } }),
      'Camera Shake.shakeAmountMultiplier': Object.freeze({ default: 10.0, min: 0.0, max: 20.0, float: true, step: 0.5, get description() { return t('mods.betterAmbience.CameraShake.shakeAmountMultiplier.description', 'Shake per hit, scaled by the damage as a share of your full health.'); } }),
      'Camera Shake.maxShake': Object.freeze({ default: 10.0, min: 0.1, max: 30.0, float: true, step: 0.5, get description() { return t('mods.betterAmbience.CameraShake.maxShake.description', 'The most one hit can shake the camera.'); } }),
      'Camera Shake.roughness': Object.freeze({ default: 10.0, min: 0.1, max: 30.0, float: true, step: 0.5, get description() { return t('mods.betterAmbience.CameraShake.roughness.description', 'How jarring the shake is: lower is smoother.'); } }),
      'Camera Shake.fadeInTime': Object.freeze({ default: 0.3, min: 0.05, max: 3.0, float: true, step: 0.05, get description() { return t('mods.betterAmbience.CameraShake.fadeInTime.description', 'Seconds the shake takes to build.'); } }),
      'Camera Shake.fadeOutTime': Object.freeze({ default: 0.5, min: 0.05, max: 3.0, float: true, step: 0.05, get description() { return t('mods.betterAmbience.CameraShake.fadeOutTime.description', 'Seconds the shake takes to settle.'); } }),
      'Dungeon Fog.enableFog': Object.freeze({ default: true, get description() { return t('mods.betterAmbience.DungeonFog.enableFog.description', 'Enables random dungeon Fog Effect'); } }),
      'Dungeon Fog.maxFogDistance': Object.freeze({ default: 100.0, min: 20.0, max: 200.0, float: true, step: 1, get description() { return t('mods.betterAmbience.DungeonFog.maxFogDistance.description', 'Max fog distance from fog start'); } }),
      'Dungeon Fog.minFogDistance': Object.freeze({ default: 80.0, min: 20.0, max: 200.0, float: true, step: 1, get description() { return t('mods.betterAmbience.DungeonFog.minFogDistance.description', 'Min fog distance from fog start'); } }),
      'Dungeon Fog.maxFogStart': Object.freeze({ default: 10.0, min: 0.0, max: 100.0, float: true, step: 1, get description() { return t('mods.betterAmbience.DungeonFog.maxFogStart.description', 'Max fog start from camera'); } }),
      'Dungeon Fog.minFogStart': Object.freeze({ default: 0.0, min: 0.0, max: 100.0, float: true, step: 1, get description() { return t('mods.betterAmbience.DungeonFog.minFogStart.description', 'Min fog start from camera'); } }),
      'Dungeon Lighting.enableFogAmbientEffect': Object.freeze({ default: false, get description() { return t('mods.betterAmbience.DungeonLighting.enableFogAmbientEffect.description', 'Enables custom dungeon ambient lighting'); } }),   // ships off (see above)
      'Dungeon Lighting.dungeonDarkness': Object.freeze({ default: 1.0, min: 0.0, max: 3.0, float: true, step: 0.1, get description() { return t('mods.betterAmbience.DungeonLighting.dungeonDarkness.description', 'The darkness of dungeons'); } }),
      'Dungeon Lighting.fogAmbientEffect': Object.freeze({ default: 0.2, min: 0.0, max: 1.0, float: true, step: 0.05, get description() { return t('mods.betterAmbience.DungeonLighting.fogAmbientEffect.description', 'How much the random dungeon color affects dungeon lighting'); } }),
      'Better Rain.enableBetterRain': Object.freeze({ default: true, get description() { return t('mods.betterAmbience.BetterRain.enableBetterRain.description', 'Makes rain particles look a bit better'); } }),
      'Better Rain.enableBetterSnow': Object.freeze({ default: true, get description() { return t('mods.betterAmbience.BetterRain.enableBetterSnow.description', 'Makes snow particles look a bit better'); } }),
    }),
  }),
  // TO1 (Nerd-Garden-Co: "This is the next daggerfall mod we are to
  // implement 1:1"): TRAVEL OPTIONS 1.11 (Hazelnut). Its twelve sections
  // as modsettings.json ships them, the key named section-dot-name;
  // descriptions are the mod's own, verbatim. The shipped file's five
  // unnamed spacer sections ("__", "-", "_", "--", ".") carry no keys
  // and are noted where they fall. Plus the port's `Enabled` (MO1: on).
  //
  // A key with `color` is a ColorKey - DFU has the kind natively
  // (ModSettings.ColorKey) and the port did not until this mod, which
  // has seventeen of them: the fourteen travel-map location colours,
  // the middle-click mark, and the junction map's player and background.
  // The value is an `#rrggbbaa` string; the mod's own presets write the
  // same eight hex digits without the hash ("D77727FF"), and
  // `colorKeyRgba` below reads either.
  'travel-options': Object.freeze({
    title: 'Travel Options',
    author: 'Hazelnut',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.travelOptions.Enabled.description', 'Choose between the original game’s fast travel and a journey you actually travel, sped up to sixty times, '
            + 'with a panel to steer it. Encounters and places along the way stop you, and you can follow the '
            + 'roads. Off brings back the classic travel map and fast travel only.');
        },
      }),
      'CautiousTravel.PlayerControlledCautiousTravel': Object.freeze({ default: true, get description() { return t('mods.travelOptions.CautiousTravel.PlayerControlledCautiousTravel.description', "Enables the travel option \"Cautiously\" to initiate time accelerated travel, instead of vanilla fast travel"); } }),
      'CautiousTravel.SpeedPenalty': Object.freeze({ default: 20, min: 5, max: 40, get description() { return t('mods.travelOptions.CautiousTravel.SpeedPenalty.description', "Speed penalty for traveling cautiously, as a percentage"); } }),
      'CautiousTravel.MaxChanceToAvoidEncounter': Object.freeze({ default: 95, min: 60, max: 100, get description() { return t('mods.travelOptions.CautiousTravel.MaxChanceToAvoidEncounter.description', "Maximum chance to avoid an encounter when traveling cautiously, as a percentage"); } }),
      'CautiousTravel.HealthMinimumPercentage': Object.freeze({ default: 5, min: 0, max: 25, get description() { return t('mods.travelOptions.CautiousTravel.HealthMinimumPercentage.description', "Level of health that will automatically pause the journey when traveling cautiously, as a percentage"); } }),
      'CautiousTravel.FatigueMinimumValue': Object.freeze({ default: 5, min: 0, max: 50, get description() { return t('mods.travelOptions.CautiousTravel.FatigueMinimumValue.description', "Level of fatigue that will automatically pause the journey when traveling cautiously, absolute value"); } }),
      // "travel options instantly transports
      // you to a destination and theres no travel". DEPARTURE FROM THE
      // MOD'S SHIPPED DEFAULT, on Nerd-Garden-Co's word, and it is the whole of that
      // report. IsPlayerControlledTravel is an AND over three toggles
      // (travelPopUp.js:"export function isPlayerControlledTravel"): `(cautiousTravel || !speedCautious) &&
      // (stopAtInnsTravel || !sleepModeInn) && !travelShip`. The popup
      // opens with `sleepModeInn = true` - classic Daggerfall's own
      // default, stopping at inns - so with this key false the second
      // clause is false and EVERY default trip fell to DFU's fast
      // travel. A player had to find the Camp Out toggle before the mod
      // they turned on ever ran. Hazelnut ships it false because his
      // mod is opt-in over vanilla; here the walked journey IS the
      // feature, so it is on - and held on since the owner's travel law
      // (LAND_TRIP_WALKED_KEYS, beside the core mods): no land trip jumps.
      'StopAtInnsTravel.PlayerControlledInnsTravel': Object.freeze({ default: true, get description() { return t('mods.travelOptions.StopAtInnsTravel.PlayerControlledInnsTravel.description', "Enables the stop for night travel option \"Inns\" to initiate time accelerated travel, instead of fast travel"); } }),
      'ShipTravel.OnlyFromPorts': Object.freeze({ default: true, get description() { return t('mods.travelOptions.ShipTravel.OnlyFromPorts.description', "Restricts ship travel to be possible only from places with ports"); } }),
      'ShipTravel.OnlyToPorts': Object.freeze({ default: false, get description() { return t('mods.travelOptions.ShipTravel.OnlyToPorts.description', "Restricts ship travel to be possible only if destination has a port, if from ports setting is enabled"); } }),
      'GeneralOptions.AllowTargetingMapCoordinates': Object.freeze({ default: true, get description() { return t('mods.travelOptions.GeneralOptions.AllowTargetingMapCoordinates.description', "Allows travel map to target any coordinates using time accelerated travel"); } }),
      'GeneralOptions.LocationPause': Object.freeze({ default: 0, options: lazyWords(() => t('mods.travelOptions.option.off', 'off'), () => t('mods.travelOptions.option.nearby', 'nearby'), () => t('mods.travelOptions.option.entered', 'entered')), get description() { return t('mods.travelOptions.GeneralOptions.LocationPause.description', "Auto pause when encountering a game location during real time accelerated travel"); } }),
      'GeneralOptions.AllowWeather': Object.freeze({ default: false, get description() { return t('mods.travelOptions.GeneralOptions.AllowWeather.description', "Allows weather effects during time accelerated travel"); } }),
      'GeneralOptions.AllowAnnoyingSounds': Object.freeze({ default: false, get description() { return t('mods.travelOptions.GeneralOptions.AllowAnnoyingSounds.description', "Allows footstep and hoof sounds during time accelerated travel"); } }),
      'GeneralOptions.AllowRealGrass': Object.freeze({ default: false, get description() { return t('mods.travelOptions.GeneralOptions.AllowRealGrass.description', "Allows the Real Grass mod to run during time accelerated travel"); } }),
      // TRAVEL-NAV1 (Nerd-Garden-Co: "Improving travel options navigation
      // to properly route around objects and stopping before running into
      // buildings"): THE PORT'S OWN KEY on the mod's pane, as HT-WAIST's is
      // on Handheld Torches' - the vendored modsettings.json does not carry
      // it and its words say so. ON: a journey steers round buildings,
      // walls and rocks and pauses short of what it cannot pass
      // (systems/travel/travelSteer.js). OFF: the mod's own beeline, exactly.
      'GeneralOptions.AvoidObstacles': Object.freeze({ default: true, get description() { return t('mods.travelOptions.GeneralOptions.AvoidObstacles.description', 'Steers time accelerated travel around buildings, walls and rocks, and pauses the journey before walking into one it cannot get round. (This port’s own switch - the mod has none.)'); } }),
      // OW-TOGGLE (Nerd-Garden-Co: "bring back the original travel option as a toggle. Off by default." - "The normal
      // first person travel accelerated was removed in favor of the overworld travel"): THE PORT'S OWN KEY on the mod's
      // pane, as AvoidObstacles is. ON: a journey is the mod's own, walked in first person as before OW-ONLY - a map
      // pick begins it on the ground, the view does not rise with it and coming down does not stop it
      // (scenes/world.js tvOwnsJourneys, which reads it live - AUDIT OW5 T1). OFF, the default: OW-ONLY.
      'GeneralOptions.FirstPersonTravel': Object.freeze({ default: false, get description() { return t('mods.travelOptions.GeneralOptions.FirstPersonTravel.description', 'Walks time accelerated journeys in first person, as before the view from above: a journey picked on the travel map runs on the ground, and the view from above neither rises with it nor stops it when brought down. Off, a journey on the enhanced interface is taken from the view from above. Takes effect at once. (This port’s own switch - the mod has none.)'); } }),
      // TO-ROADS (FIELD BUGS the Discord: "Travel Options First Person doesn't follow roads like
      // Overworld Travel Options does" - "A way to toggle this behavior to match or not would be nice"): THE PORT'S OWN
      // KEY beside First-Person Travel, the same shape - not in the vendored modsettings.json, on the tile, read live. ON,
      // with First-Person Travel on: a journey picked on the travel map is the Overworld's route - its planner, its legs,
      // its refusals (scenes/world.js tvRoutesJourneys) - walked in first person, the view not raised. OFF, the default:
      // First-Person Travel is the mod's own straight journey, the original travel option Nerd-Garden-Co asked back.
      'GeneralOptions.FirstPersonTravelFollowsRoads': Object.freeze({ default: false, get description() { return t('mods.travelOptions.GeneralOptions.FirstPersonTravelFollowsRoads.description', 'With First Person Travel on, a journey picked on the travel map follows the roads and tracks as the view from above’s journeys do - planned by land, and refused where no way by land reaches - and is walked in first person, the view from above not raised. Off, it walks straight to its destination, as Travel Options does. Takes effect at once. (This port’s own switch - the mod has none.)'); } }),
      // the
      // mod's TimeAcceleration section (DefaultStartingAcceleration, AlwaysUseStartingAcceleration, AccelerationLimit)
      // is not declared - the spinner it started and bounded is gone, and a journey runs at its ground's rate
      // (systems/timeScale.js travelRateOf). The vendored modsettings.json keeps the three; test/systems/travel/to1_travelOptions.test.js
      // names them as the one section the port leaves out.
      'Teleportation.EnablePaidTeleportation': Object.freeze({ default: false, get description() { return t('mods.travelOptions.Teleportation.EnablePaidTeleportation.description', "Enable paid Mages teleportation service for all guild members, before rank 8"); } }),
      // the shipped file's spacer section "__" carries no keys
      'RoadsIntegration.Enable': Object.freeze({ default: true, get description() { return t('mods.travelOptions.RoadsIntegration.Enable.description', "Enhances the travel map with larger location dots for cities & towns, and shows roads & tracks with toggle buttons"); } }),
      'RoadsIntegration.VariableSizeDots': Object.freeze({ default: true, get description() { return t('mods.travelOptions.RoadsIntegration.VariableSizeDots.description', "All locations, except for cities & towns, are rendered as smaller dots"); } }),
      // AUDIT-TO1 I1: the mod ships index 1, "F" - and F is the key SOC5
      // spent on SocialInteract (inputActions.js DEFAULT_BINDINGS), the
      // same collision HT4 moved Handheld Torches' light toggle off.
      // One press did both: the friends card opened AND a road leg
      // began. Of the mod's own six: F is SOC5's, G is Handheld
      // Torches' light toggle, O its ignite and X its throw
      // (Throwing.ThrowTorchInput above) - so K, index 3, is the one
      // letter nothing in the port or a vendored mod answers. The
      // player may still pick F from the list; this is about what
      // SHIPS. `keyChoice` DECLARES the kind, the way `axis` does, so
      // the HT4 pin walks this choice list as it walks a TextKey and
      // never has to guess whether "U" is a key or a bob shape.
      'RoadsIntegration.FollowPathsKey': Object.freeze({ default: 3, keyChoice: true, options: lazyWords(() => localizedText('none', 'None'), 'F', 'G', 'K', 'O', 'X', () => t('mods.travelOptions.option.customKeyBind', 'Custom Key Bind')), get description() { return t('mods.travelOptions.RoadsIntegration.FollowPathsKey.description', "Sets the key to initiate time accelerated traveling following paths if roads integration enabled"); } }),   // not read by the mod any more - the key is the registry's action (inputActions.js MOD_ACTIONS); a player's saved value is carried there once (migrateKeyBinds)
      'RoadsIntegration.FollowPathsCustomKeyBind': Object.freeze({ default: "", text: true, get description() { return t('mods.travelOptions.RoadsIntegration.FollowPathsCustomKeyBind.description', "Custom key bind for following paths used if CustomBind set above"); } }),   // not read by the mod any more - the key is the registry's action (inputActions.js MOD_ACTIONS); a player's saved value is carried there once (migrateKeyBinds)
      'RoadsIntegration.EnableWaterways': Object.freeze({ default: false, get description() { return t('mods.travelOptions.RoadsIntegration.EnableWaterways.description', "Enhances the travel map with rivers and streams with a toggle button"); } }),
      'RoadsIntegration.EnableStreamsToggle': Object.freeze({ default: false, get description() { return t('mods.travelOptions.RoadsIntegration.EnableStreamsToggle.description', "Adds a streams toggle button separate from rivers button"); } }),
      'RoadsIntegration.MarkLocationColor': Object.freeze({ default: '#ffeb05ff', color: true, get description() { return t('mods.travelOptions.RoadsIntegration.MarkLocationColor.description', "The color used to highlight locations using middle mouse button on travel map"); } }),
      // the shipped file's spacer section "-" carries no keys
      'FastTravelCostScaling.FastTravelCostScaleFactor': Object.freeze({ default: 1, min: 1, max: 10, get description() { return t('mods.travelOptions.FastTravelCostScaling.FastTravelCostScaleFactor.description', "Scales the cost of inns when using standard fast travel, suggest x4-x6 for Climate & Calories."); } }),
      'FastTravelCostScaling.ShipTravelCostScaleFactor': Object.freeze({ default: 1, min: 1, max: 10, get description() { return t('mods.travelOptions.FastTravelCostScaling.ShipTravelCostScaleFactor.description', "Scales the cost of ships when using standard fast travel, suggest x2-x3 for Climate & Calories."); } }),
      // the shipped file's spacer section "_" carries no keys
      'RoadsJunctionMap.Enable': Object.freeze({ default: true, get description() { return t('mods.travelOptions.RoadsJunctionMap.Enable.description', "Enables the junction mini-map"); } }),
      'RoadsJunctionMap.PersistentMap': Object.freeze({ default: false, get description() { return t('mods.travelOptions.RoadsJunctionMap.PersistentMap.description', "Set this to have the junction mini-map always displayed when following paths"); } }),
      'RoadsJunctionMap.ToggleMapOffPaths': Object.freeze({ default: true, get description() { return t('mods.travelOptions.RoadsJunctionMap.ToggleMapOffPaths.description', "Set this to have the junction mini-map toggled when follow key pressed and not on a path"); } }),
      'RoadsJunctionMap.ScreenSize': Object.freeze({ default: 75, min: 40, max: 200, get description() { return t('mods.travelOptions.RoadsJunctionMap.ScreenSize.description', "The width and height the mini-map is rendered on the screen"); } }),
      'RoadsJunctionMap.ScreenPositionX': Object.freeze({ default: 235, min: 0, max: 280, get description() { return t('mods.travelOptions.RoadsJunctionMap.ScreenPositionX.description', "The X coordinate the mini-map is rendered on the screen"); } }),
      'RoadsJunctionMap.ScreenPositionY': Object.freeze({ default: 10, min: 0, max: 160, get description() { return t('mods.travelOptions.RoadsJunctionMap.ScreenPositionY.description', "The Y coordinate the mini-map is rendered on the screen"); } }),
      'RoadsJunctionMap.FilterMode': Object.freeze({ default: 0, options: lazyWords(() => t('mods.travelOptions.option.point', 'Point'), () => t('mods.travelOptions.option.bilinear', 'Bilinear'), () => t('mods.travelOptions.option.trilinear', 'Trilinear')), get description() { return t('mods.travelOptions.RoadsJunctionMap.FilterMode.description', "Pixel filtering to use when rendering the mini-map"); } }),
      'RoadsJunctionMap.Circular': Object.freeze({ default: true, get description() { return t('mods.travelOptions.RoadsJunctionMap.Circular.description', "Draw the mini-map in a circle around the player"); } }),
      'RoadsJunctionMap.PlayerColor': Object.freeze({ default: '#ff0000ff', color: true, get description() { return t('mods.travelOptions.RoadsJunctionMap.PlayerColor.description', "The color of the player position and direction indicator"); } }),
      'RoadsJunctionMap.Opaque': Object.freeze({ default: false, get description() { return t('mods.travelOptions.RoadsJunctionMap.Opaque.description', "Render the mini-map with an opaque background color"); } }),
      'RoadsJunctionMap.BackgroundColor': Object.freeze({ default: '#327f19ff', color: true, get description() { return t('mods.travelOptions.RoadsJunctionMap.BackgroundColor.description', "The opaque background color to use for the mini-map"); } }),
      // the shipped file's spacer section "--" carries no keys
      // the shipped file's spacer section "." carries no keys
      'LocationColours.DungeonLabyrinth': Object.freeze({ default: '#d77727ff', color: true, get description() { return t('mods.travelOptions.LocationColours.description', "The color shown on the travel map"); } }),
      'LocationColours.DungeonKeep': Object.freeze({ default: '#bf571bff', color: true, get description() { return t('mods.travelOptions.LocationColours.description', "The color shown on the travel map"); } }),
      'LocationColours.DungeonRuin': Object.freeze({ default: '#ab330fff', color: true, get description() { return t('mods.travelOptions.LocationColours.description', "The color shown on the travel map"); } }),
      'LocationColours.Graveyard': Object.freeze({ default: '#930f07ff', color: true, get description() { return t('mods.travelOptions.LocationColours.description', "The color shown on the travel map"); } }),
      'LocationColours.Coven': Object.freeze({ default: '#0f0f0fff', color: true, get description() { return t('mods.travelOptions.LocationColours.description', "The color shown on the travel map"); } }),
      'LocationColours.Farm': Object.freeze({ default: '#9b696aff', color: true, get description() { return t('mods.travelOptions.LocationColours.description', "The color shown on the travel map"); } }),
      'LocationColours.WealthyHome': Object.freeze({ default: '#bc8a8aff', color: true, get description() { return t('mods.travelOptions.LocationColours.description', "The color shown on the travel map"); } }),
      'LocationColours.PoorHome': Object.freeze({ default: '#7e5159ff', color: true, get description() { return t('mods.travelOptions.LocationColours.description', "The color shown on the travel map"); } }),
      'LocationColours.Temple': Object.freeze({ default: '#b0cdffff', color: true, get description() { return t('mods.travelOptions.LocationColours.description', "The color shown on the travel map"); } }),
      'LocationColours.Cult': Object.freeze({ default: '#447cc0ff', color: true, get description() { return t('mods.travelOptions.LocationColours.description', "The color shown on the travel map"); } }),
      'LocationColours.Tavern': Object.freeze({ default: '#8c5637ff', color: true, get description() { return t('mods.travelOptions.LocationColours.description', "The color shown on the travel map"); } }),
      'LocationColours.City': Object.freeze({ default: '#e3b490ff', color: true, get description() { return t('mods.travelOptions.LocationColours.description', "The color shown on the travel map"); } }),
      'LocationColours.Hamlet': Object.freeze({ default: '#c18564ff', color: true, get description() { return t('mods.travelOptions.LocationColours.description', "The color shown on the travel map"); } }),
      'LocationColours.Village': Object.freeze({ default: '#a56446ff', color: true, get description() { return t('mods.travelOptions.LocationColours.description', "The color shown on the travel map"); } }),
    }),
  }),
  // IMMERSIVE TRAVEL - kkgobkk's
  // carriages outside the city gates, 1.5, its three sections restated verbatim (vendor/immersive-travel/modsettings.json),
  // the author's own words and spellings, a null or empty description carried as empty. Read live: the map reads them
  // as it opens (systems/immersiveTravel.js readImmersiveTravelSettings), the calculator as it bills - where the mod's
  // static constructors read four of them once a session (the design notes' page records it).
  'immersive-travel': Object.freeze({
    title: 'Immersive Travel',
    author: 'kkgobkk',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        description: 'Carriage drivers wait outside the gates of the walled cities. Talk to one and pay the fare to fast '
          + 'travel to a town or village; with Disable Normal Travel on, a carriage is the only fast travel there is.',
      }),
      // DEPARTURE FROM THE MOD'S SHIPPED DEFAULT (it ships true), on the owner's word that the carriage is instant
      // travel "as an option" - TO-FIELD2's shape. On, the travel map refuses every trip to a place (the mod's
      // ImmersiveTravelPopUp in DFU's) and Travel Options' walked journeys from the map go with it; online the room
      // holds it off (systems/online/onlineLane.js). The key is still a key: turning it on restores the mod's own default.
      'General.DisableNormalTravel': Object.freeze({ default: false, description: 'If this option is eabled, you will no longer be able to travel from the map and you will have to use ONLY carriages and ships.' }),
      'General.DailyCarriageFee': Object.freeze({ default: 1, min: 0, max: 99, description: 'The fee you must pay to travel with a carriage for every day of travel' }),
      'General.ClearerMapDots': Object.freeze({ default: true, description: 'Draws larger dots depending on town size in the travel map.' }),
      'General.DrawRoads': Object.freeze({ default: true, description: 'Draw roads on the map (if the BasicRoads mod is installed and enabled).' }),
      'General.DrawTracks': Object.freeze({ default: true, description: 'Draw dirt tracks on the map (if the BasicRoads mod is installed and enabled).' }),
      'General.RegionLockedCarriages': Object.freeze({ default: false, description: 'Prevent carriages from travelling to a different region. You must travel from the capital city to leave the region.' }),
      'ShipTravel.DisableShipTravelOutsideDocks': Object.freeze({ default: true, description: 'Prevents you from choosing ship transport mode during land travel' }),
      'ShipTravel.DailyShipCost': Object.freeze({ default: 15, min: 0, max: 99, description: 'Daily cost of renting a ship. Only applies if the player doesn\'t own their own ship' }),
      'ShipTravel.DailyCaptainFee': Object.freeze({ default: 10, min: 0, max: 99, description: 'Daily cost of hiring a ship captain and his crew to man a ship. You will have to pay a captain even if you own the ship.' }),
      'ShipTravel.LimitedRangeInSmallDocks': Object.freeze({ default: true, description: 'Ships in smaller locations will only take you to ports in the same region. To travel to a different region you\'ll need to sail from a city' }),
      'ShipTravel.ShowLargerDocks': Object.freeze({ default: true, description: 'Uses larger dots on the map for loactions with a dock' }),
      'ShipTravel.ShowOnlyDocks': Object.freeze({ default: false, description: 'Hides every location on the map except those that have a dock' }),
      'AllowedDestinations.Cities': Object.freeze({ default: true, description: '' }),
      'AllowedDestinations.Covens': Object.freeze({ default: false, description: '' }),
      'AllowedDestinations.Dungeons': Object.freeze({ default: false, description: '' }),
      'AllowedDestinations.Graveyards': Object.freeze({ default: false, description: '' }),
      'AllowedDestinations.Farms': Object.freeze({ default: false, description: '' }),
      'AllowedDestinations.Hamlets': Object.freeze({ default: true, description: '' }),
      'AllowedDestinations.Homes': Object.freeze({ default: false, description: '' }),
      'AllowedDestinations.Temples': Object.freeze({ default: false, description: '' }),
      'AllowedDestinations.Taverns': Object.freeze({ default: false, description: '' }),
      'AllowedDestinations.Villages': Object.freeze({ default: true, description: '' }),
    }),
  }),
  // PI1 (Nerd-Garden-Co: "This is the next mod I would like to integrate (permission has been granted)"): PHYSICAL ITEMS
  // - demifiend000's items in the world as themselves, 0.1.34 (MB-R refreshed it from 0.1.29), its seven sections the
  // port reads restated verbatim (vendor/physical-items/modsettings.json), the author's own words. Read live by the
  // layer (systems/physicalItems.js readPhysicalItemsSettings, again whenever this store changes) - the mod reads them
  // at its load and on a settings change (ApplySettings). NOT DECLARED: the Interaction section's three placement keys
  // (P, O and LeftControl) and General's Character Item Collision - their placement is not ported
  // , and a key the port never reads is a switch that does nothing. 0.1.34 moved
  // Enemy Loot into General and renamed Enemy Categories to Enemy drops (its SettingsLayoutMigration); a player's
  // saved values follow once (KEY_RENAMES below).
  'physical-items': Object.freeze({
    title: 'Physical Items',
    author: 'demifiend000',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        description: 'A fallen foe\'s gear lands round its body and is picked up a piece at a time; Shift-clicking a pack '
          + 'item with no wagon or chest open drops it before you. Each shows its own picture, Magic or better outlined.',
      }),
      'General.Physical Enemy Drops': Object.freeze({ default: true, description: 'Show enabled enemy categories in the world. Corpse contents remain unchanged.' }),
      'General.Pickup Animation': Object.freeze({ default: false, description: 'After successful direct pickup, briefly pull a visual copy toward the bottom of the screen. Inventory transfer is immediate. Off by default.' }),
      'General.Impulse Strength': Object.freeze({ default: 200, min: 0, max: 400, description: 'Enemy launch strength in percent. 200 is the default and slider midpoint (the previous maximum); 400 doubles that launch velocity. 0 adds no launch velocity (items still fall). Does not affect player throws.' }),
      'General.Drop At Zero Health': Object.freeze({ default: false, description: 'Start enemy drop visuals as health reaches zero. Items become pickable after the native corpse handoff; quest or mod-added loot arrives at that handoff. Requires Physical Enemy Drops. Off by default.' }),
      'Enemy drops.Weapons': Object.freeze({ default: true, description: 'Show weapons as physical enemy drops. Other Items covers remaining and unknown groups.' }),
      'Enemy drops.Arrows': Object.freeze({ default: true, description: 'Show arrows as physical enemy drops. Other Items covers remaining and unknown groups.' }),
      'Enemy drops.Armor': Object.freeze({ default: true, description: 'Master armor switch. Individual parts can be enabled or disabled under Enemy Armor Parts. Disabled armor stays lootable in the corpse.' }),
      'Enemy drops.Clothing': Object.freeze({ default: true, description: 'Show clothing as physical enemy drops. Other Items covers remaining and unknown groups.' }),
      'Enemy drops.Ingredients': Object.freeze({ default: true, description: 'Show ingredients as physical enemy drops. Other Items covers remaining and unknown groups.' }),
      'Enemy drops.Gold': Object.freeze({ default: true, description: 'Show gold as physical enemy drops. Other Items covers remaining and unknown groups.' }),
      'Enemy drops.Potions': Object.freeze({ default: true, description: 'Show potions as physical enemy drops. Other Items covers remaining and unknown groups.' }),
      'Enemy drops.Books': Object.freeze({ default: true, description: 'Show books as physical enemy drops. Other Items covers remaining and unknown groups.' }),
      'Enemy drops.Gems': Object.freeze({ default: true, description: 'Show gems as physical enemy drops. Other Items covers remaining and unknown groups.' }),
      'Enemy drops.Jewellery': Object.freeze({ default: true, description: 'Show jewellery as physical enemy drops. Other Items covers remaining and unknown groups.' }),
      'Enemy drops.Maps': Object.freeze({ default: true, description: 'Show maps as physical enemy drops. Other Items covers remaining and unknown groups.' }),
      'Enemy drops.Magic Items': Object.freeze({ default: true, description: 'Show magic items as physical enemy drops. Other Items covers remaining and unknown groups.' }),
      'Enemy drops.Religious Items': Object.freeze({ default: true, description: 'Show religious items as physical enemy drops. Other Items covers remaining and unknown groups.' }),
      'Enemy drops.Quest Items': Object.freeze({ default: true, description: 'Show quest items as physical enemy drops. Other Items covers remaining and unknown groups.' }),
      'Enemy drops.Transportation': Object.freeze({ default: true, description: 'Show transportation as physical enemy drops. Other Items covers remaining and unknown groups.' }),
      'Enemy drops.Other Items': Object.freeze({ default: true, description: 'Show other items as physical enemy drops. Other Items covers remaining and unknown groups.' }),
      'Enemy Armor Parts.Helmets': Object.freeze({ default: true, description: 'Show helmets as physical enemy drops; does not affect player-dropped items.' }),
      'Enemy Armor Parts.Cuirasses': Object.freeze({ default: true, description: 'Show cuirasses as physical enemy drops; does not affect player-dropped items.' }),
      'Enemy Armor Parts.Gauntlets': Object.freeze({ default: true, description: 'Show gauntlets as physical enemy drops; does not affect player-dropped items.' }),
      'Enemy Armor Parts.Greaves': Object.freeze({ default: true, description: 'Show greaves as physical enemy drops; does not affect player-dropped items.' }),
      'Enemy Armor Parts.Pauldrons': Object.freeze({ default: true, description: 'Show pauldrons as physical enemy drops; does not affect player-dropped items.' }),
      'Enemy Armor Parts.Boots': Object.freeze({ default: true, description: 'Show boots as physical enemy drops; does not affect player-dropped items.' }),
      'Enemy Armor Parts.Shields': Object.freeze({ default: true, description: 'Show shields as physical enemy drops; does not affect player-dropped items.' }),
      'Enemy Armor Parts.Other Armor': Object.freeze({ default: true, description: 'Show other armor as physical enemy drops; does not affect player-dropped items.' }),
      'Item Sizes.Weapons': Object.freeze({ default: 0.8, min: 0.1, max: 1.5, float: true, step: 0.01, description: 'world size in meters' }),
      'Item Sizes.Arrows': Object.freeze({ default: 0.32, min: 0.1, max: 1.5, float: true, step: 0.01, description: 'world size in meters' }),
      'Item Sizes.Armor': Object.freeze({ default: 0.65, min: 0.1, max: 1.5, float: true, step: 0.01, description: 'world size in meters' }),
      'Item Sizes.Clothing': Object.freeze({ default: 0.52, min: 0.1, max: 1.5, float: true, step: 0.01, description: 'world size in meters' }),
      'Item Sizes.Ingredients': Object.freeze({ default: 0.4, min: 0.1, max: 1.5, float: true, step: 0.01, description: 'world size in meters' }),
      'Item Sizes.Gold': Object.freeze({ default: 0.4, min: 0.1, max: 1.5, float: true, step: 0.01, description: 'world size in meters' }),
      'Item Sizes.Potions': Object.freeze({ default: 0.4, min: 0.1, max: 1.5, float: true, step: 0.01, description: 'world size in meters' }),
      'Item Sizes.Books': Object.freeze({ default: 0.4, min: 0.1, max: 1.5, float: true, step: 0.01, description: 'world size in meters' }),
      'Item Sizes.Gems': Object.freeze({ default: 0.4, min: 0.1, max: 1.5, float: true, step: 0.01, description: 'world size in meters' }),
      'Item Sizes.Jewellery': Object.freeze({ default: 0.4, min: 0.1, max: 1.5, float: true, step: 0.01, description: 'world size in meters' }),
      'Item Sizes.Maps': Object.freeze({ default: 0.4, min: 0.1, max: 1.5, float: true, step: 0.01, description: 'world size in meters' }),
      'Item Sizes.Magic Items': Object.freeze({ default: 0.4, min: 0.1, max: 1.5, float: true, step: 0.01, description: 'world size in meters' }),
      'Item Sizes.Religious Items': Object.freeze({ default: 0.4, min: 0.1, max: 1.5, float: true, step: 0.01, description: 'world size in meters' }),
      'Item Sizes.Quest Items': Object.freeze({ default: 0.4, min: 0.1, max: 1.5, float: true, step: 0.01, description: 'world size in meters' }),
      'Item Sizes.Transportation': Object.freeze({ default: 0.4, min: 0.1, max: 1.5, float: true, step: 0.01, description: 'world size in meters' }),
      'Item Sizes.Other Items': Object.freeze({ default: 0.4, min: 0.1, max: 1.5, float: true, step: 0.01, description: 'world size in meters' }),
      'Weapon Sizes.Dagger': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for dagger. 0 uses the category size; scroll scaling still applies.' }),
      'Weapon Sizes.Tanto': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for tanto. 0 uses the category size; scroll scaling still applies.' }),
      'Weapon Sizes.Staff': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for staff. 0 uses the category size; scroll scaling still applies.' }),
      'Weapon Sizes.Shortsword': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for shortsword. 0 uses the category size; scroll scaling still applies.' }),
      'Weapon Sizes.Wakazashi': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for wakazashi. 0 uses the category size; scroll scaling still applies.' }),
      'Weapon Sizes.Broadsword': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for broadsword. 0 uses the category size; scroll scaling still applies.' }),
      'Weapon Sizes.Saber': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for saber. 0 uses the category size; scroll scaling still applies.' }),
      'Weapon Sizes.Longsword': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for longsword. 0 uses the category size; scroll scaling still applies.' }),
      'Weapon Sizes.Katana': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for katana. 0 uses the category size; scroll scaling still applies.' }),
      'Weapon Sizes.Claymore': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for claymore. 0 uses the category size; scroll scaling still applies.' }),
      'Weapon Sizes.Dai Katana': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for dai katana. 0 uses the category size; scroll scaling still applies.' }),
      'Weapon Sizes.Mace': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for mace. 0 uses the category size; scroll scaling still applies.' }),
      'Weapon Sizes.Flail': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for flail. 0 uses the category size; scroll scaling still applies.' }),
      'Weapon Sizes.Warhammer': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for warhammer. 0 uses the category size; scroll scaling still applies.' }),
      'Weapon Sizes.Battle Axe': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for battle axe. 0 uses the category size; scroll scaling still applies.' }),
      'Weapon Sizes.War Axe': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for war axe. 0 uses the category size; scroll scaling still applies.' }),
      'Weapon Sizes.Short Bow': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for short bow. 0 uses the category size; scroll scaling still applies.' }),
      'Weapon Sizes.Long Bow': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for long bow. 0 uses the category size; scroll scaling still applies.' }),
      'Weapon Sizes.Arrow': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for arrow. 0 uses the category size; scroll scaling still applies.' }),
      'Armor Sizes.Cuirass': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for cuirass. 0 uses the category size; scroll scaling still applies.' }),
      'Armor Sizes.Gauntlets': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for gauntlets. 0 uses the category size; scroll scaling still applies.' }),
      'Armor Sizes.Greaves': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for greaves. 0 uses the category size; scroll scaling still applies.' }),
      'Armor Sizes.Pauldrons': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for both left and right pauldrons. 0 uses the Armor category size.' }),
      'Armor Sizes.Helm': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for helm. 0 uses the category size; scroll scaling still applies.' }),
      'Armor Sizes.Boots': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for boots. 0 uses the category size; scroll scaling still applies.' }),
      'Armor Sizes.Buckler': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for buckler. 0 uses the category size; scroll scaling still applies.' }),
      'Armor Sizes.Round Shield': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for round shield. 0 uses the category size; scroll scaling still applies.' }),
      'Armor Sizes.Kite Shield': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for kite shield. 0 uses the category size; scroll scaling still applies.' }),
      'Armor Sizes.Tower Shield': Object.freeze({ default: 0.0, min: 0, max: 1.5, float: true, step: 0.01, description: 'Override longest visible artwork dimension for tower shield. 0 uses the category size; scroll scaling still applies.' }),
      'Tooltip Colors.Color Coding': Object.freeze({ default: false, description: 'Enable the category colors below. Off preserves the existing text color.' }),
      'Tooltip Colors.Weapons': Object.freeze({ default: '#f5bea0ff', color: true, description: 'Text color for weapons.' }),
      'Tooltip Colors.Arrows': Object.freeze({ default: '#dcc8aaff', color: true, description: 'Text color for arrows.' }),
      'Tooltip Colors.Armor': Object.freeze({ default: '#aac8f5ff', color: true, description: 'Text color for armor.' }),
      'Tooltip Colors.Clothing': Object.freeze({ default: '#dcafebff', color: true, description: 'Text color for clothing.' }),
      'Tooltip Colors.Ingredients': Object.freeze({ default: '#96dc96ff', color: true, description: 'Text color for ingredients.' }),
      'Tooltip Colors.Gold': Object.freeze({ default: '#ffdc5aff', color: true, description: 'Text color for gold.' }),
      'Tooltip Colors.Potions': Object.freeze({ default: '#eb91aaff', color: true, description: 'Text color for potions.' }),
      'Tooltip Colors.Books': Object.freeze({ default: '#ebd7b4ff', color: true, description: 'Text color for books.' }),
      'Tooltip Colors.Gems': Object.freeze({ default: '#87e6ebff', color: true, description: 'Text color for gems.' }),
      'Tooltip Colors.Jewellery': Object.freeze({ default: '#f5c369ff', color: true, description: 'Text color for jewellery.' }),
      'Tooltip Colors.Maps': Object.freeze({ default: '#d2d7a0ff', color: true, description: 'Text color for maps.' }),
      'Tooltip Colors.Magic Items': Object.freeze({ default: '#b99bffff', color: true, description: 'Text color for magic items.' }),
      'Tooltip Colors.Religious Items': Object.freeze({ default: '#f5ebaaff', color: true, description: 'Text color for religious items.' }),
      'Tooltip Colors.Quest Items': Object.freeze({ default: '#ffa564ff', color: true, description: 'Text color for quest items.' }),
      'Tooltip Colors.Transportation': Object.freeze({ default: '#afcdb9ff', color: true, description: 'Text color for transportation.' }),
      'Tooltip Colors.Other Items': Object.freeze({ default: '#e6e6e6ff', color: true, description: 'Text color for other items.' }),
    }),
  }),
  // HAZE1 / WINDFALL1 / SNOWFALL1 (Nerd-Garden-Co: "We have permission to use and implement everything into the
  // codebase. These should be on by default and integrate into our enhanced environments seamlessly"): demifiend000's
  // three environment mods, their modsettings restated verbatim (vendor/heat-haze/, vendor/windfall/ and
  // vendor/snowfall/ modsettings.json) - every name, default, range and description the mod's, section and name joined
  // with a dot. Each mod's own Enabled (Heat Haze's in its one section, Windfall's and Snowfall's in General) IS the
  // port's `Enabled`, the mod's switch, on by default, with the port's words for the Features row; a slider's
  // `step` is the port's (the pane's grain), chosen so the mod's default sits on it. The three ride the enhanced
  // outdoors (systems/heatHaze.js, systems/windfall.js, systems/snowfall.js say how).
  'heat-haze': Object.freeze({
    title: 'Heat Haze',
    author: 'demifiend000',
    keys: Object.freeze({
      Enabled: Object.freeze({ default: true, description: 'Heat shimmer over the far desert by day in the enhanced outdoors: the distant land and the sky waver under a sunny sky, half as much under a cloudy one, fading in after sunrise and out before sunset.' }),
      'Heat Haze.AllowSubtropical': Object.freeze({ default: false, description: 'Also allow heat haze in subtropical climates during sunny or cloudy daytime weather.' }),
      'Heat Haze.Intensity': Object.freeze({ default: 1.5, min: 0.0, max: 3.0, float: true, step: 0.05, description: 'Maximum refraction displacement in screen pixels.' }),
      'Heat Haze.FullStrengthDistance': Object.freeze({ default: 400.4, min: 50.0, max: 3000.0, float: true, step: 0.1, description: 'Radius in metres of the world-space haze ring around the player.' }),
      'Heat Haze.RingHeight': Object.freeze({ default: 1006.0, min: 50.0, max: 1500.0, float: true, step: 2, description: 'Total vertical height in metres of the haze ring, including its soft top and bottom fades.' }),
      'Heat Haze.NoiseScale': Object.freeze({ default: 4.5, min: 0.25, max: 6.0, float: true, step: 0.05, description: 'World-space density of the distortion field.' }),
      'Heat Haze.AnimationSpeed': Object.freeze({ default: 4.0, min: 0.0, max: 4.0, float: true, step: 0.1, description: 'Speed of the rising-air motion.' }),
    }),
  }),
  'windfall': Object.freeze({
    title: 'Windfall',
    author: 'demifiend000',
    keys: Object.freeze({
      Enabled: Object.freeze({ default: true, description: 'Wind in the enhanced outdoors that changes by the day: trees and plants sway and shiver by their kind, some days turn windy or stormy, gusts come and go with their own sound, leaves blow off the trees and snow off winter boughs.' }),
      'General.WindDirectionDegrees': Object.freeze({ default: 35.0, min: 0.0, max: 360.0, float: true, step: 5, description: 'Optional heading offset added to the deterministic daily wind direction. INERT here: the enhanced outdoors\u2019 own wind gives the heading, so the trees, the leaves, the wisps and the rain all blow one way (WINDFALL1).' }),
      'General.OverallWindyPeriodFrequency': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Overall natural windy-period probability. 100% uses the authored seasonal and regional distribution.' }),
      'General.NaturalWindstormFrequency': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Chance that a qualifying natural windy period escalates to a 1-3 hour windstorm. 100% uses the authored 8% escalation chance.' }),
      'General.GustFrequency': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Frequency of automatically scheduled breezes and gusts. 0% disables automatic events; 200% halves their delays.' }),
      'General.GustStrength': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Strength of gust motion, gust particles, and strength-scaled gust audio. Baseline wind remains at 0%.' }),
      'Normal.Strength': Object.freeze({ default: 0.2, min: 0.0, max: 1.5, float: true, step: 0.01, description: 'Overall normal-day vegetation response.' }),
      'Normal.SwayAmountPercent': Object.freeze({ default: 1.4, min: 0.0, max: 8.0, float: true, step: 0.1, description: 'Slow crown displacement as a percentage of billboard height.' }),
      'Normal.SwaySpeed': Object.freeze({ default: 0.2, min: 0.05, max: 1.5, float: true, step: 0.01, description: 'Slow sway cycles per second.' }),
      'Normal.ShiverAmountPercent': Object.freeze({ default: 0.6, min: 0.0, max: 3.0, float: true, step: 0.05, description: 'Small high-frequency crown displacement as a percentage of billboard height.' }),
      'Normal.ShiverSpeed': Object.freeze({ default: 0.6, min: 0.5, max: 8.0, float: true, step: 0.1, description: 'High-frequency shiver cycles per second.' }),
      'Season Frequency.SpringFrequency': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Spring natural windy-period frequency.' }),
      'Season Frequency.SummerFrequency': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Summer natural windy-period frequency.' }),
      'Season Frequency.FallFrequency': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Fall natural windy-period frequency.' }),
      'Season Frequency.WinterFrequency': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Winter natural windy-period frequency.' }),
      'Regional Frequency.OceanFrequency': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Ocean-region natural windy-period frequency.' }),
      'Regional Frequency.DesertFrequency': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Desert and Desert2 natural windy-period frequency.' }),
      'Regional Frequency.MountainFrequency': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Mountain natural windy-period frequency.' }),
      'Regional Frequency.RainforestFrequency': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Rainforest natural windy-period frequency.' }),
      'Regional Frequency.SwampFrequency': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Swamp natural windy-period frequency.' }),
      'Regional Frequency.SubtropicalFrequency': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Subtropical natural windy-period frequency.' }),
      'Regional Frequency.MountainWoodsFrequency': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Mountain Woods natural windy-period frequency.' }),
      'Regional Frequency.WoodlandsFrequency': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Woodlands natural windy-period frequency.' }),
      'Regional Frequency.HauntedWoodlandsFrequency': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Haunted Woodlands natural windy-period frequency.' }),
      'Regional Frequency.UnknownFrequency': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Fallback natural windy-period frequency for unknown climates.' }),
      'Weather Frequency.SunnyFrequency': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Sunny-weather natural windy-period frequency.' }),
      'Weather Frequency.CloudyFrequency': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Cloudy-weather natural windy-period frequency.' }),
      'Weather Frequency.OvercastFrequency': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Overcast-weather natural windy-period frequency.' }),
      'Weather Frequency.FogFrequency': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Fog-weather natural windy-period frequency.' }),
      'Weather Frequency.RainFrequency': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Rain-weather natural windy-period frequency. This is separate from rain\'s 1.15 strength multiplier.' }),
      'Weather Frequency.SnowFrequency': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Snow-weather natural windy-period frequency. This is separate from snow\'s 1.10 strength multiplier.' }),
      'Windy Day.Strength': Object.freeze({ default: 0.2, min: 0.0, max: 1.5, float: true, step: 0.01, description: 'Overall windy-day vegetation response.' }),
      'Windy Day.SwayAmountPercent': Object.freeze({ default: 2.6, min: 0.0, max: 8.0, float: true, step: 0.1, description: 'Slow crown displacement as a percentage of billboard height.' }),
      'Windy Day.SwaySpeed': Object.freeze({ default: 0.6, min: 0.05, max: 1.5, float: true, step: 0.01, description: 'Slow sway cycles per second.' }),
      'Windy Day.ShiverAmountPercent': Object.freeze({ default: 1.2, min: 0.0, max: 3.0, float: true, step: 0.05, description: 'Small high-frequency crown displacement as a percentage of billboard height.' }),
      'Windy Day.ShiverSpeed': Object.freeze({ default: 1.1, min: 0.5, max: 8.0, float: true, step: 0.1, description: 'High-frequency shiver cycles per second.' }),
      'Gust.Strength': Object.freeze({ default: 0.6, min: 0.0, max: 1.5, float: true, step: 0.01, description: 'Overall vegetation response at gust peak.' }),
      'Gust.SwayAmountPercent': Object.freeze({ default: 2.6, min: 0.0, max: 8.0, float: true, step: 0.1, description: 'Slow crown displacement as a percentage of billboard height.' }),
      'Gust.SwaySpeed': Object.freeze({ default: 0.8, min: 0.05, max: 1.5, float: true, step: 0.01, description: 'Slow sway cycles per second.' }),
      'Gust.ShiverAmountPercent': Object.freeze({ default: 1.2, min: 0.0, max: 3.0, float: true, step: 0.05, description: 'Small high-frequency crown displacement as a percentage of billboard height.' }),
      'Gust.ShiverSpeed': Object.freeze({ default: 1.7, min: 0.5, max: 8.0, float: true, step: 0.1, description: 'High-frequency shiver cycles per second.' }),
      'Storm.Strength': Object.freeze({ default: 0.6, min: 0.0, max: 1.5, float: true, step: 0.01, description: 'Overall storm vegetation response.' }),
      'Storm.SwayAmountPercent': Object.freeze({ default: 2.6, min: 0.0, max: 8.0, float: true, step: 0.1, description: 'Slow crown displacement as a percentage of billboard height.' }),
      'Storm.SwaySpeed': Object.freeze({ default: 0.8, min: 0.05, max: 1.5, float: true, step: 0.01, description: 'Slow sway cycles per second.' }),
      'Storm.ShiverAmountPercent': Object.freeze({ default: 1.2, min: 0.0, max: 3.0, float: true, step: 0.05, description: 'Small high-frequency crown displacement as a percentage of billboard height.' }),
      'Storm.ShiverSpeed': Object.freeze({ default: 1.7, min: 0.5, max: 8.0, float: true, step: 0.1, description: 'High-frequency shiver cycles per second.' }),
      'Presentation.AudioEnabled': Object.freeze({ default: true, description: 'Enable intermittent wind passages, gusts, and tree-ruffle sounds. No source loops.' }),
      'Presentation.AudioVolume': Object.freeze({ default: 0.5, min: 0.0, max: 1.0, float: true, step: 0.01, description: 'Master mod wind and foliage volume before category and DFU sound-volume multipliers.' }),
      'Presentation.RegularWindVolume': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Normal breeze and sustained windy/storm passage volume.' }),
      'Presentation.GustVolume': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Short gust one-shot volume.' }),
      'Presentation.FoliageRuffleVolume': Object.freeze({ default: 100.0, min: 0.0, max: 200.0, float: true, step: 5, description: 'Ambient and gust-triggered foliage-ruffle volume.' }),
      'Presentation.LeavesEnabled': Object.freeze({ default: true, description: 'Enable ambient and gust-driven leaves in eligible climates and seasons.' }),
      'Presentation.LeafAmount': Object.freeze({ default: 2.4, min: 0.0, max: 3.0, float: true, step: 0.05, description: 'Gust-driven leaf emission multiplier.' }),
      'Presentation.AmbientLeafAmount': Object.freeze({ default: 1.0, min: 0.0, max: 3.0, float: true, step: 0.05, description: 'Ambient falling-leaf presence near trees. Windy days and storms use progressively higher base rates.' }),
      'Presentation.SnowFlurriesEnabled': Object.freeze({ default: true, description: 'Enable light drifting and gust-blown snow around snow-covered winter trees.' }),
      'Presentation.SnowFlurryAmount': Object.freeze({ default: 1.0, min: 0.0, max: 3.0, float: true, step: 0.05, description: 'Winter canopy-snow particle multiplier.' }),
    }),
  }),
  // MB-F: BLOOD N' DIRT 1.0.1 - GoatBoy-11's blood by lost health and dirt by fighting
  // time on every enemy's billboard, the shipped modsettings.json's keys restated verbatim (vendor/blood-n-dirt/), the
  // author's own descriptions. Read once at boot by the overlay's door (combat/bloodNDirtDoor.js); the mask is the mod's.
  'blood-n-dirt': Object.freeze({
    title: "Blood N' Dirt",
    author: 'GoatBoy-11',
    keys: Object.freeze({
      Enabled: Object.freeze({ default: true, get description() { return t('mods.bloodNDirt.Enabled.description', 'Enemies show blood by the health they have lost and dirt by the time they have spent fighting; monsters and dungeon dwellers start dirtier than townsfolk, and followers get clean again out of battle.'); } }),
      'Blood.Blood': Object.freeze({ default: true, get description() { return t('mods.bloodNDirt.Blood.Blood.description', 'Show blood on hurt enemies.'); } }),
      'Blood.BlendMode': Object.freeze({ default: 3, options: lazyWords(() => t('mods.bloodNDirt.option.tint', 'Tint'), () => t('mods.bloodNDirt.option.normal', 'Normal'), () => t('mods.bloodNDirt.option.multiply', 'Multiply'), () => t('mods.bloodNDirt.option.overlay', 'Overlay'), () => t('mods.bloodNDirt.option.softLight', 'Soft light'), () => t('mods.bloodNDirt.option.hardLight', 'Hard light'), () => t('mods.bloodNDirt.option.colour', 'Color')), get description() { return t('mods.bloodNDirt.Blood.BlendMode.description', 'How blood mixes with the enemy\'s colors, as in paint programs. Tint: colors and keeps shading. Normal: plain color. Multiply: darker. Overlay, Soft light, Hard light: keep more of the cloth. Color: hue only.'); } }),
      'Blood.Opacity': Object.freeze({ default: 85, min: 0, max: 100, get description() { return t('mods.bloodNDirt.Blood.Opacity.description', 'How strongly the blood shows, in percent.'); } }),
      'Dirt.Dirt': Object.freeze({ default: true, get description() { return t('mods.bloodNDirt.Dirt.Dirt.description', 'Show dirt on enemies: monsters and dungeon dwellers start dirtier than people in town; about 90 seconds of fighting makes anyone filthy. Followers and companions get clean again out of battle (2 game hours).'); } }),
      'Dirt.BlendMode': Object.freeze({ default: 4, options: lazyWords(() => t('mods.bloodNDirt.option.tint', 'Tint'), () => t('mods.bloodNDirt.option.normal', 'Normal'), () => t('mods.bloodNDirt.option.multiply', 'Multiply'), () => t('mods.bloodNDirt.option.overlay', 'Overlay'), () => t('mods.bloodNDirt.option.softLight', 'Soft light'), () => t('mods.bloodNDirt.option.hardLight', 'Hard light'), () => t('mods.bloodNDirt.option.colour', 'Color')), get description() { return t('mods.bloodNDirt.Dirt.BlendMode.description', 'How dirt mixes with the enemy\'s colors, as in paint programs. Tint: colors and keeps shading. Normal: plain color. Multiply: darker. Overlay, Soft light, Hard light: keep more of the cloth. Color: hue only.'); } }),
      'Dirt.Opacity': Object.freeze({ default: 50, min: 0, max: 100, get description() { return t('mods.bloodNDirt.Dirt.Opacity.description', 'How strongly the dirt shows, in percent.'); } }),
      'Pixels.Detail': Object.freeze({ default: 3, options: lazyWords(() => t('mods.bloodNDirt.option.detail1', '1x (sprite pixels)'), () => t('mods.bloodNDirt.option.detail2', '2x'), () => t('mods.bloodNDirt.option.detail3', '3x'), () => t('mods.bloodNDirt.option.detail4', '4x'), () => t('mods.bloodNDirt.option.detail5', '5x'), () => t('mods.bloodNDirt.option.detail6', '6x')), get description() { return t('mods.bloodNDirt.Pixels.Detail.description', 'Blood and dirt pixels per sprite pixel, each way. 1x: as blocky as the sprite. 6x: finest, edges barely show.'); } }),
    }),
  }),
  // M2-2: KILLER INSTINCTS 1.2.1 - RedRoryOTheGlen's charge, leap and back dash. The switch and
  // every maneuver key are G (ruleset rows: characters/enemy/killerInstinctsTunables.js); the two dust keys are P and
  // stay here (vendor/killer-instincts/). Read when a foe is minted (characters/enemy/killerInstinctsDoor.js).
  'killer-instincts': Object.freeze({
    title: 'Killer Instincts',
    author: 'RedRoryOTheGlen',
    keys: Object.freeze({
      'Particles.Enable': Object.freeze({ default: true, get description() { return t('mods.killerInstincts.Particles.Enable.description', 'Dust under a charge, a takeoff and a landing (the mod\'s own puff).'); } }),
      'Particles.ChargeInterval': Object.freeze({ default: 10, min: 0, max: 100, get description() { return t('mods.killerInstincts.Particles.ChargeInterval.description', 'Hundredths of a second between puffs under a charge.'); } }),
    }),
  }),
  // M2-2: RED BRICK REPLACER 1.0.1 - Ralzar's teleporter-wall marker. The switch is an owner
  // call, G meanwhile (the ruleset row red_brick.enabled, world/dungeon/redBrickReplacer.js); the two looks are P and stay
  // here (vendor/red-brick-replacer/). Read at the dungeon's entrance (world/dungeon/redBrickReplacerDoor.js).
  'red-brick-replacer': Object.freeze({
    title: 'Red Brick Replacer',
    author: 'Ralzar',
    keys: Object.freeze({
      'ReplaceTeleporterTexture.TeleporterTexture': Object.freeze({ default: 1, options: lazyWords(() => t('mods.redBrickReplacer.option.off', 'Off'), () => t('mods.redBrickReplacer.option.stars', 'Stars'), () => t('mods.redBrickReplacer.option.lava', 'Lava')), get description() { return t('mods.redBrickReplacer.ReplaceTeleporterTexture.TeleporterTexture.description', 'Select how walls that are teleporters will appear.'); } }),
      'ReplaceRedBrickTexture.WallTexture': Object.freeze({ default: 2, options: lazyWords(() => t('mods.redBrickReplacer.option.off', 'Off'), () => t('mods.redBrickReplacer.option.greyBricks', 'Grey Bricks'), () => t('mods.redBrickReplacer.option.brickedUp', 'Bricked Up Exit')), get description() { return t('mods.redBrickReplacer.ReplaceRedBrickTexture.WallTexture.description', 'Select how walls that are just walls will appear.'); } }),
    }),
  }),
  // M2-2: BASIC BOOT 1.0.1 - RedRoryOTheGlen's kick. The switch is G (the ruleset row
  // basic_boot.enabled, combat/technique/basicBoot.js); the sprite and control keys are P and stay here
  // (vendor/basic-boot/). Read at each press (combat/technique/basicBootDoor.js).
  'basic-boot': Object.freeze({
    title: 'Basic Boot',
    author: 'RedRoryOTheGlen',
    keys: Object.freeze({
      'Controls.HoldToAttack': Object.freeze({ default: false, get description() { return t('mods.basicBoot.Controls.HoldToAttack.description', 'Hold the key to keep kicking.'); } }),
      'Sprite.KickType': Object.freeze({ default: 0, options: lazyWords(() => t('mods.basicBoot.option.straight', 'Straight'), () => t('mods.basicBoot.option.roundhouse', 'Roundhouse'), () => t('mods.basicBoot.option.side', 'Side'), () => t('mods.basicBoot.option.random', 'Random'), () => t('mods.basicBoot.option.nonRepeating', 'Non-Repeating')), get description() { return t('mods.basicBoot.Sprite.KickType.description', 'Which kick plays: one of the three, a random one, or the three in turn.'); } }),
      'Sprite.Mirror': Object.freeze({ default: 0, options: lazyWords(() => t('mods.basicBoot.option.right', 'Right'), () => t('mods.basicBoot.option.left', 'Left'), () => t('mods.basicBoot.option.random', 'Random'), () => t('mods.basicBoot.option.alternating', 'Alternating')), get description() { return t('mods.basicBoot.Sprite.Mirror.description', 'Which foot kicks: right, left, a random one, or each in turn.'); } }),
      'Sprite.ModernSwing': Object.freeze({ default: true, get description() { return t('mods.basicBoot.Sprite.ModernSwing.description', 'The kick swings as Weapon Widget\'s modern swing does.'); } }),
    }),
  }),
  // M2-2: TAIL OF ARGONIA 1.5.3 - RedRoryOTheGlen's view-distance and fog controls, the shipped
  // modsettings.json's view and fog keys restated verbatim (vendor/tail-of-argonia/); the other modules (frame rate, smooth
  // clipping, ambient light, weather particles, Y-shearing) are left. Read when the world reads its fog and far clip (world/tailOfArgoniaDoor.js).
  'tail-of-argonia': Object.freeze({
    title: 'Tail of Argonia',
    author: 'RedRoryOTheGlen',
    keys: Object.freeze({
      Enabled: Object.freeze({ default: true, get description() { return t('mods.tailOfArgonia.Enabled.description', 'Lower the view distance - outside, in buildings, in dungeons - and shape the fog around it: how far it starts and ends, how thick, and the color of a building\'s or dungeon\'s haze.'); } }),
      'Modules.ViewDistance': Object.freeze({ default: true, get description() { return t('mods.tailOfArgonia.Modules.ViewDistance.description', 'Set the view distance by place.'); } }),
      'Modules.Fog': Object.freeze({ default: true, get description() { return t('mods.tailOfArgonia.Modules.Fog.description', 'Shape the fog around the view distance.'); } }),
      'ViewDistance.Maximum': Object.freeze({ default: 1, options: lazyWords(() => '32', () => '64', () => '128', () => '256', () => '512', () => '1024', () => '2048', () => '4096'), get description() { return t('mods.tailOfArgonia.ViewDistance.Maximum.description', 'How far you see outside, in units.'); } }),
      'ViewDistance.InteriorMaximum': Object.freeze({ default: 1, options: lazyWords(() => '32', () => '64', () => '128', () => '256'), get description() { return t('mods.tailOfArgonia.ViewDistance.InteriorMaximum.description', 'How far you see inside a building.'); } }),
      'ViewDistance.DungeonMaximum': Object.freeze({ default: 1, options: lazyWords(() => '32', () => '64', () => '128', () => '256'), get description() { return t('mods.tailOfArgonia.ViewDistance.DungeonMaximum.description', 'How far you see in a dungeon.'); } }),
      'ViewDistance.TerrainDistanceOverride': Object.freeze({ default: 0, options: lazyWords(() => t('mods.tailOfArgonia.option.automatic', 'Automatic'), () => '5', () => '6', () => '7', () => '8', () => '9', () => '10', () => '11', () => '12', () => '13', () => '14', () => '15', () => '16'), get description() { return t('mods.tailOfArgonia.ViewDistance.TerrainDistanceOverride.description', 'Stream more land than the view distance asks (the far clip follows it). Reload your game or travel to another location to apply changes to Terrain Distance.'); } }),
      'Fog.Type': Object.freeze({ default: 0, options: lazyWords(() => t('mods.tailOfArgonia.option.linear', 'Linear'), () => t('mods.tailOfArgonia.option.exponential', 'Exponential'), () => t('mods.tailOfArgonia.option.exponentialSquared', 'ExponentialSquared')), get description() { return t('mods.tailOfArgonia.Fog.Type.description', 'How the fog thickens with distance.'); } }),
      'Fog.LinearStartDistance': Object.freeze({ default: 33, min: 0, max: 100, get description() { return t('mods.tailOfArgonia.Fog.LinearStartDistance.description', 'Where linear fog starts, in percent of the view distance.'); } }),
      'Fog.LinearEndDistance': Object.freeze({ default: 67, min: 0, max: 100, get description() { return t('mods.tailOfArgonia.Fog.LinearEndDistance.description', 'Where linear fog is whole, in percent of the view distance.'); } }),
      'Fog.ExponentialDensityOffset': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, step: 0.05, get description() { return t('mods.tailOfArgonia.Fog.ExponentialDensityOffset.description', 'A multiplier on exponential fog\'s thickness.'); } }),
      'Fog.InteriorFogColor': Object.freeze({ default: true, get description() { return t('mods.tailOfArgonia.Fog.InteriorFogColor.description', 'Color a building\'s haze (white by day, blue by night) rather than black.'); } }),
      'Fog.InteriorFogColorScale': Object.freeze({ default: 1.0, min: 0.0, max: 3.0, float: true, step: 0.05, get description() { return t('mods.tailOfArgonia.Fog.InteriorFogColorScale.description', 'Saturation of a building\'s haze.'); } }),
      'Fog.InteriorFogBrightness': Object.freeze({ default: 0.1, min: 0.0, max: 1.0, float: true, step: 0.05, get description() { return t('mods.tailOfArgonia.Fog.InteriorFogBrightness.description', 'Brightness of a building\'s haze.'); } }),
      'Fog.DungeonFogColor': Object.freeze({ default: true, get description() { return t('mods.tailOfArgonia.Fog.DungeonFogColor.description', 'Color a dungeon\'s haze by its kind (red for a volcanic cave, green for a laboratory, blue for a crypt...) rather than black.'); } }),
      'Fog.DungeonFogColorScale': Object.freeze({ default: 1.0, min: 0.0, max: 3.0, float: true, step: 0.05, get description() { return t('mods.tailOfArgonia.Fog.DungeonFogColorScale.description', 'Saturation of a dungeon\'s haze.'); } }),
      'Fog.DungeonFogBrightness': Object.freeze({ default: 0.1, min: 0.0, max: 1.0, float: true, step: 0.05, get description() { return t('mods.tailOfArgonia.Fog.DungeonFogBrightness.description', 'Brightness of a dungeon\'s haze.'); } }),
    }),
  }),
  // MB-F: VARIED ENEMY APPEARANCES 1.3.1 - GoatBoy-11's size, height, width, tint and
  // darkening of every enemy's own, the shipped modsettings.json's keys restated verbatim (vendor/varied-enemy-appearances/),
  // the author's own descriptions. Read once at boot (characters/foeVariationDoor.js): a change applies to foes minted after it.
  'varied-enemy-appearances': Object.freeze({
    title: 'Varied Enemy Appearances',
    author: 'GoatBoy-11',
    keys: Object.freeze({
      Enabled: Object.freeze({ default: true, get description() { return t('mods.variedEnemyAppearances.Enabled.description', 'Every enemy gets its own size, height, width, color tint and darkening when it appears, rolled once so it keeps them; townspeople, NPC flats and the selective hue have switches of their own. Applies to enemies that appear after a change.'); } }),
      'Enemies.MonsterSize': Object.freeze({ default: true, get description() { return t('mods.variedEnemyAppearances.Enemies.MonsterSize.description', 'Non-humanoid creatures (rats, bats, spiders, centaurs...) are bigger or smaller. Humanoid-shaped enemies use Human Height instead.'); } }),
      'Enemies.MonsterSizePercent': Object.freeze({ default: 30, min: 0, max: 75, get description() { return t('mods.variedEnemyAppearances.Enemies.MonsterSizePercent.description', 'Largest overall size change of non-humanoid creatures. 75% allows 25% to 175% of normal size. Width applies on top.'); } }),
      'Enemies.HumanHeight': Object.freeze({ default: true, get description() { return t('mods.variedEnemyAppearances.Enemies.HumanHeight.description', 'Humanoid-shaped enemies (people, orcs, skeletons, giants, undead, atronachs...) and enabled townspeople are taller or shorter. Width is controlled separately.'); } }),
      'Enemies.HumanHeightPercent': Object.freeze({ default: 15, min: 0, max: 75, get description() { return t('mods.variedEnemyAppearances.Enemies.HumanHeightPercent.description', 'Largest humanoid height change, in percent taller or shorter. 75% allows 25% to 175% of normal height. Townspeople use this too.'); } }),
      'Enemies.Width': Object.freeze({ default: true, get description() { return t('mods.variedEnemyAppearances.Enemies.Width.description', 'Enemies of every kind and enabled townspeople are wider or narrower. Independent of humanoid height and non-humanoid size.'); } }),
      'Enemies.WidthPercent': Object.freeze({ default: 10, min: 0, max: 75, get description() { return t('mods.variedEnemyAppearances.Enemies.WidthPercent.description', 'Largest width change, in percent wider or narrower. 75% allows 25% to 175% of the width after any overall size variation.'); } }),
      'Enemies.Colours': Object.freeze({ default: true, get description() { return t('mods.variedEnemyAppearances.Enemies.Colours.description', 'Enable multiply tint (redder, greener, bluer...) for the selected Tint Groups. No color channel is brightened. Brightness is controlled separately.'); } }),
      'Enemies.TintPercent': Object.freeze({ default: 25, min: 5, max: 40, get description() { return t('mods.variedEnemyAppearances.Enemies.TintPercent.description', 'Strongest color tint, in percent. Townspeople use this too.'); } }),
      'Enemies.Brightness': Object.freeze({ default: true, get description() { return t('mods.variedEnemyAppearances.Enemies.Brightness.description', 'Randomly darken each enemy and enabled townsperson. Never makes them lighter. Works independently of Colors.'); } }),
      'Enemies.BrightnessPercent': Object.freeze({ default: 30, min: 0, max: 100, get description() { return t('mods.variedEnemyAppearances.Enemies.BrightnessPercent.description', 'Maximum random darkening, from 0% (unchanged) to this percentage darker. Townspeople use this too. No brightening is applied.'); } }),
      'TintGroups.Animals': Object.freeze({ default: true, get description() { return t('mods.variedEnemyAppearances.TintGroups.Animals.description', 'Tint animals such as rats, bats, bears, spiders, scorpions and fish. Includes Enemy Expansion animals such as wolves, dogs, boars and mudcrabs.'); } }),
      'TintGroups.Beasts': Object.freeze({ default: true, get description() { return t('mods.variedEnemyAppearances.TintGroups.Beasts.description', 'Tint non-humanoid enemies other than animals, such as centaurs and dragonlings. Includes Enemy Expansion hell hounds, wisps and centurion spheres.'); } }),
      'TintGroups.HumanoidEnemies': Object.freeze({ default: true, get description() { return t('mods.variedEnemyAppearances.TintGroups.HumanoidEnemies.description', 'Tint humanoid-shaped monsters such as orcs, skeletons, undead, daedra and atronachs. Includes Enemy Expansion goblins, trolls, ogres and other humanoid monsters.'); } }),
      'TintGroups.HumanEnemies': Object.freeze({ default: true, get description() { return t('mods.variedEnemyAppearances.TintGroups.HumanEnemies.description', 'Tint human class enemies such as mages, knights and hostile guards. Includes Enemy Expansion human classes and mounted riders.'); } }),
      'TintGroups.Townspeople': Object.freeze({ default: false, get description() { return t('mods.variedEnemyAppearances.TintGroups.Townspeople.description', 'Tint the people and city watch who walk the streets. Also requires the main Townspeople switch to be enabled.'); } }),
      'TintGroups.NpcFlats': Object.freeze({ default: true, get description() { return t('mods.variedEnemyAppearances.TintGroups.NpcFlats.description', 'Tint static NPC billboards. Also requires NPC Flats > Enabled.'); } }),
      'Townspeople.Townspeople': Object.freeze({ default: false, get description() { return t('mods.variedEnemyAppearances.Townspeople.Townspeople.description', 'Townspeople vary using the height, width and darkening switches and amounts above. For color tint, also enable Townspeople under Tint Groups. Overall Size does not affect them.'); } }),
      'NpcFlats.Enabled': Object.freeze({ default: false, get description() { return t('mods.variedEnemyAppearances.NpcFlats.Enabled.description', 'Vary flat NPC height, width and brightness using the existing controls. For multiply tint, also enable Npc Flats under Tint Groups. Selective Hue has its own switch. Does not change interaction colliders. Reload or re-enter to reset existing NPCs.'); } }),
      'SelectiveHue.Enabled': Object.freeze({ default: false, get description() { return t('mods.variedEnemyAppearances.SelectiveHue.Enabled.description', 'Enable selective hue variation. Only matching colored pixels change hue; shading and transparency are retained. Ghosts and unsupported custom shaders keep their original rendering. Matching colors anywhere on the sprite can change, including skin, hair and clothing.'); } }),
      'SelectiveHue.Colour': Object.freeze({ default: 5, options: lazyWords(() => t('mods.variedEnemyAppearances.option.red', 'Red'), () => t('mods.variedEnemyAppearances.option.orange', 'Orange'), () => t('mods.variedEnemyAppearances.option.yellow', 'Yellow'), () => t('mods.variedEnemyAppearances.option.green', 'Green'), () => t('mods.variedEnemyAppearances.option.cyan', 'Cyan'), () => t('mods.variedEnemyAppearances.option.blue', 'Blue'), () => t('mods.variedEnemyAppearances.option.purple', 'Purple')), get description() { return t('mods.variedEnemyAppearances.SelectiveHue.Colour.description', 'Source color to match on the original sprite. Blue is the default.'); } }),
      'SelectiveHue.RangeDegrees': Object.freeze({ default: 30, min: 1, max: 90, get description() { return t('mods.variedEnemyAppearances.SelectiveHue.RangeDegrees.description', 'Match hues this many degrees either side of the selected color, with a soft edge. Smaller ranges isolate colors more closely. Near-gray pixels are protected.'); } }),
      'SelectiveHue.ShiftDegrees': Object.freeze({ default: 180, min: 0, max: 180, get description() { return t('mods.variedEnemyAppearances.SelectiveHue.ShiftDegrees.description', 'Largest random hue shift in either direction, in degrees. 180 allows the full color wheel; 0 leaves hues unchanged. A sprite uses one consistent shift across every frame and facing.'); } }),
    }),
  }),
  // MB-F: VAMPIRE DIVERSITY REVAMPED 1.3 - Harbinger451's vampire face for every head
  // and the softer vampirism, the shipped modsettings.json's keys restated verbatim (vendor/vampire-diversity/), the
  // author's own descriptions; the law off the DLL's IL (systems/vampireDiversity.js), the hosts' lines the MB-F report's.
  'vampire-diversity': Object.freeze({
    title: 'Vampire Diversity ReVamped',
    author: 'Harbinger451',
    keys: Object.freeze({
      Enabled: Object.freeze({ default: true, get description() { return t('mods.vampireDiversity.Enabled.description', 'A vampire face for every player head (the author\'s 160, fangs and red eyes on each), the sun\'s harm two a round and none with a hood up, no daylight travel ban, and a blood thirst that sates for the days you set. The faces and the numbers are carried; the hosts read them as they land.'); } }),
      'Vampire Head Settings.Vampire Head Style': Object.freeze({ default: 1, options: lazyWords(() => t('mods.vampireDiversity.option.vanilla', 'Vanilla'), () => t('mods.vampireDiversity.option.diverse', 'Diverse'), () => t('mods.vampireDiversity.option.none', 'None')), get description() { return t('mods.vampireDiversity.vampireHeadStyle.description', 'Pick between Vanilla or Diverse or None.'); } }),
      'Blood Thirst Settings.Blood Thirst Penalties': Object.freeze({ default: 0, options: lazyWords(() => t('mods.vampireDiversity.option.penaltiesVanilla', 'Vanilla - No Resting and No Loitering'), () => t('mods.vampireDiversity.option.penaltiesModified', 'Modified - No Resting, but You Can Loiter'), () => t('mods.vampireDiversity.option.penaltiesNone', 'None - You Can Rest and You Can Loiter')), get description() { return t('mods.vampireDiversity.bloodThirstPenalties.description', 'Lets you decide whether Resting and Loitering is allowed when not sated.'); } }),
      'Blood Thirst Settings.Blood Thirst Delay': Object.freeze({ default: 1, min: 1, max: 7, get description() { return t('mods.vampireDiversity.bloodThirstDelay.description', 'Sets how long \'feeding\' sates your thirst for blood in days (Vanilla = 1 day).'); } }),
    }),
  }),
  // MB-F: UNLEVELED MOBS 1.01 - JayH's encounter tables the same at every level, off
  // by default (a rebalance; MODS-PLAN pairs it with Unleveled Quests). The mod ships no settings: one switch.
  'unleveled-mobs': Object.freeze({
    title: 'Unleveled Mobs',
    author: 'JayH',
    keys: Object.freeze({
      Enabled: Object.freeze({ default: false, get description() { return t('mods.unleveledMobs.Enabled.description', 'Enemies spawn the same at every level: the mod\'s own tables for the nineteen dungeon types, underwater and eighteen wilderness places replace the classic\'s level ladder (the last seven wilderness tables stay the game\'s). Off, the classic tables.'); } }),
    }),
  }),
  // MB-F: IMPROVED FLAT NPC INTERACTION 1.3 - Harbinger451's activatable town and
  // interior flats. The mod ships no settings of its own: one switch, and the law's own rolls below it.
  'improved-flat-npc-interaction': Object.freeze({
    title: 'Improved Flat NPC Interaction',
    author: 'Harbinger451',
    keys: Object.freeze({
      Enabled: Object.freeze({ default: true, get description() { return t('mods.improvedFlatNpcInteraction.Enabled.description', 'Townspeople you can act on: pick their pockets in steal mode, or in grab mode rob them by coercion, con them with charm - or, as a vampire or a werewolf, feed on them. Each way has its own roll, its own crime and its own cost to your standing in the region.'); } }),
    }),
  }),
  'snowfall': Object.freeze({
    title: 'Snowfall',
    author: 'demifiend000',
    keys: Object.freeze({
      Enabled: Object.freeze({ default: true, description: 'Deep snow on the winter ground in the enhanced outdoors, thicker in the wild than in towns: it builds while snow falls and melts in clear weather, and you, foes and townsfolk leave tracks that fill in over time.' }),
      'General.ActivationOverride': Object.freeze({ default: 0, options: Object.freeze(['Auto', 'Force On', 'Force Off']), description: 'Controls local deformation eligibility. Force On is for tuning; distance matching requires DFU to select a non-desert winter archive.' }),
      'Surface.SnowRadius': Object.freeze({ default: 32.0, min: 16.0, max: 64.0, float: true, step: 1, description: 'Radius in metres of the local snow window. Larger values push the exact mixed-tile handoff farther away but reduce grid density at the same mesh resolution.' }),
      'Surface.MeshResolution': Object.freeze({ default: 2, options: Object.freeze(['97', '129', '161']), description: 'Grid vertices per side. Rebuilds the snow mesh.' }),
      'Surface.MaskResolution': Object.freeze({ default: 1, options: Object.freeze(['128', '256', '512']), description: 'Local deformation-mask pixels per side. Rebuilds the disposable local view; persisted tracks remain recorded.' }),
      'Surface.RecenterDistance': Object.freeze({ default: 6.0, min: 2.0, max: 12.0, float: true, step: 0.25, description: 'Distance between internal off-screen window recycling. World-anchored samples should prevent a visible refresh.' }),
      'Surface.MaxSnowSlope': Object.freeze({ default: 55.0, min: 30.0, max: 75.0, float: true, step: 1, description: 'Snow depth tapers over the final 10 degrees and reaches a flat coating at this slope.' }),
      'Snowpack.SettlementMinimumDepth': Object.freeze({ default: 0.2, min: 0.1, max: 1.0, float: true, step: 0.01, description: 'Vanilla-location starting and minimum depth in metres, including towns, farms, homes, dungeons, religious sites, taverns and graveyards.' }),
      'Snowpack.SettlementMaximumDepth': Object.freeze({ default: 0.4, min: 0.1, max: 1.0, float: true, step: 0.01, description: 'Vanilla-location maximum depth in metres. If below the selected minimum, the minimum is used.' }),
      'Snowpack.WildernessMinimumDepth': Object.freeze({ default: 0.4, min: 0.1, max: 1.0, float: true, step: 0.01, description: 'Wilderness starting and minimum depth in metres.' }),
      'Snowpack.WildernessMaximumDepth': Object.freeze({ default: 0.8, min: 0.1, max: 1.0, float: true, step: 0.01, description: 'Wilderness maximum depth in metres. If below the selected minimum, the minimum is used.' }),
      'Snowpack.SnowfallDepthStep': Object.freeze({ default: 0.1, min: 0.01, max: 0.2, float: true, step: 0.001, description: 'Metres added per completed continuous snowfall interval.' }),
      'Snowpack.SnowfallDepthHours': Object.freeze({ default: 3.0, min: 0.25, max: 24.0, float: true, step: 0.25, description: 'Continuous game hours of snow per depth step.' }),
      'Snowpack.MeltDepthStep': Object.freeze({ default: 0.1, min: 0.01, max: 0.2, float: true, step: 0.001, description: 'Metres lost per completed continuous clear-weather interval.' }),
      'Snowpack.MeltDepthHours': Object.freeze({ default: 72.0, min: 1.0, max: 240.0, float: true, step: 1, description: 'Continuous game hours without snow per melt step.' }),
      'Snowpack.DebugSnowDepthOverride': Object.freeze({ default: 0.0, min: 0.0, max: 0.8, float: true, step: 0.01, description: 'Diagnostic: zero uses the snowpack; a positive value forces one depth across the physical snow surface.' }),
      'Context.SettlementBoundaryFeather': Object.freeze({ default: 8.0, min: 0.0, max: 32.0, float: true, step: 0.5, description: 'Metres of depth transition outside supported vanilla-location rectangles. Player ships are excluded.' }),
      'Context.LocationLoaderIntegration': Object.freeze({ default: true, description: 'Cap snow over authored Location Loader locations while leaving decorations at wilderness depth. Has no effect if Location Loader is absent.' }),
      'Context.LocationLoaderMaximumDepth': Object.freeze({ default: 0.1, min: 0.1, max: 1.0, float: true, step: 0.01, description: 'Maximum snow depth in metres within an authored Location Loader footprint.' }),
      'Context.LocationLoaderBoundaryFeather': Object.freeze({ default: 4.0, min: 0.0, max: 32.0, float: true, step: 0.5, description: 'Metres of cap transition outside an authored Location Loader footprint.' }),
      'Basic Roads.Enabled': Object.freeze({ default: true, description: 'Apply shallow path snow and road shoulders when the supported dependency is ready.' }),
      'Basic Roads.PathMaximumDepth': Object.freeze({ default: 0.1, min: 0.1, max: 1.0, float: true, step: 0.01, description: 'Absolute path snow cap in metres. Does not increase snow above the surrounding snowpack depth.' }),
      'Basic Roads.PathFeather': Object.freeze({ default: 1.0, min: 0.0, max: 4.0, float: true, step: 0.1, description: 'Outward path-depth transition in metres.' }),
      'Basic Roads.BermsEnabled': Object.freeze({ default: true, description: 'Modest static snow shoulders beside classified main roads, below all context caps.' }),
      'Basic Roads.BermRise': Object.freeze({ default: 0.05, min: 0.0, max: 0.1, float: true, step: 0.001, description: 'Maximum extra shoulder height in metres, bounded by the local snowpack maximum.' }),
      'Basic Roads.BermWidth': Object.freeze({ default: 2.0, min: 0.0, max: 4.0, float: true, step: 0.1, description: 'Snow-side shoulder width in metres; does not change road exclusion.' }),
      'Visual.TextureWorldSize': Object.freeze({ default: 4.0, min: 1.0, max: 12.0, float: true, step: 0.25, description: 'World-space repeat size in metres for the snow tile.' }),
      'Visual.CompressionDarkening': Object.freeze({ default: 0.18, min: 0.0, max: 0.5, float: true, step: 0.01, description: 'How strongly compressed snow darkens.' }),
      'Visual.ImpressionStrength': Object.freeze({ default: 1.0, min: 0.0, max: 1.0, float: true, step: 0.01, description: 'Focuses compression into a narrower, deeper track centre. Zero is the linear stored profile; one is the full focused profile.' }),
      'Visual.ImpressionShoulderWidth': Object.freeze({ default: 0.5, min: 0.0, max: 1.0, float: true, step: 0.01, description: 'Adds this many metres of gradual slope to each side of new player and NPC tracks. The nominal TrackWidth remains the compressed core.' }),
      'Distance Prototype.Enabled': Object.freeze({ default: true, description: 'Enable both the middle physical surface and loaded-terrain blanket. Turning this off retains local deformation and packaged winter textures. Startup and travel still depend on terrain streaming.' }),
      'Distance Prototype.DistantTracks': Object.freeze({ default: true, description: 'Show persisted tracks as low-cost darkened marks on the distance blanket out to 320 metres. The distant mesh is not displaced.' }),
      'Player.TrackWidth': Object.freeze({ default: 0.7, min: 0.3, max: 1.4, float: true, step: 0.01, description: 'Compressed core width in metres. ImpressionShoulderWidth adds a sloped shoulder on each side.' }),
      'Player.RemainingSnow': Object.freeze({ default: 0.18, min: 0.05, max: 0.8, float: true, step: 0.01, description: 'Fraction of snow depth left at the trench centre.' }),
      'Player.StampSpacing': Object.freeze({ default: 0.25, min: 0.1, max: 0.8, float: true, step: 0.01, description: 'Movement in metres required before another segment is stamped.' }),
      'NPC Tracks.Enabled': Object.freeze({ default: true, description: 'Allow grounded enemies and civilians to leave new tracks. Off preserves existing tracks and does not disable corpse impressions.' }),
      'NPC Tracks.TrackWidth': Object.freeze({ default: 0.55, min: 0.3, max: 1.4, float: true, step: 0.01, description: 'Minimum width in metres of an NPC track.' }),
      'NPC Tracks.RemainingSnow': Object.freeze({ default: 0.28, min: 0.05, max: 0.8, float: true, step: 0.01, description: 'Fraction of snow depth left at the NPC track centre.' }),
      'NPC Tracks.StampSpacing': Object.freeze({ default: 0.5, min: 0.2, max: 1.5, float: true, step: 0.01, description: 'NPC movement in metres required before another segment is stamped.' }),
      'Refill.PassiveRefillHours': Object.freeze({ default: 12.0, min: 0.0, max: 48.0, float: true, step: 1, description: 'Approximate game hours for fully compressed snow to refill; zero refills immediately.' }),
      'Refill.SnowfallRefillHours': Object.freeze({ default: 1.5, min: 0.1, max: 12.0, float: true, step: 0.1, description: 'Approximate game hours for fully compressed snow to refill during active snowfall.' }),
    }),
  }),
  // HCC (Nerd-Garden-Co: "Next mod I want to implement 1 to 1 and also
  // enhance its online integration functionality"): HORSE CART AND CARGO -
  // demifiend000's persistent horse and wagon, 1.0.0-rc12, its five
  // sections restated verbatim (vendor/horse-cart-and-cargo/modsettings.json).
  // The two TextKeys are Unity KeyCode names. THE PORT SHIPS THEM ON 5 AND 6
  // (Alpha5 / Alpha6), NOT THE MOD'S K AND G (HCC-KEYS, a recorded departure
  // on HT4's own law): K is Travel Options' FollowPathsKey and G is Handheld
  // Torches' ManualDropInput here, both vendored before this mod, and every
  // letter is spent - DFU's bindings, the port's own, the other mods'.
  // AUDIT HCC K1: the first departure shipped F7 and F10 and neither was
  // free. F10 is DFU's own LargeHUDToggle and Shift-F10 its HUDToggle
  // (DialogShortcuts.txt, systems/dialogShortcuts.js) - the HUD shortcuts
  // are world keys, not a window's, so one press flipped the HUD AND
  // summoned the team - and F7 is the browser's caret-browsing prompt.
  // The digits past the four quick slots are free on every count: DFU's
  // bindings, its world shortcuts, every vendored mod, and the browser.
  // The notes say the port's control, not the mod's text box: the Mods
  // pane captures a key, and its clear writes `None`, which disables one.
  'horse-cart-and-cargo': Object.freeze({
    title: 'Horse Cart and Cargo',
    author: 'demifiend000',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() {
          return t('mods.horseCartAndCargo.Enabled.description', 'Your horse and cart stay in the world: they wait where you get off, follow you or stay on command, '
            + 'and you hitch or mount them by walking up to them. Online, other players see them where you left '
            + 'them.');
        },
      }),
      'Persistence.PhysicalPersistence': Object.freeze({ default: true, get description() { return t('mods.horseCartAndCargo.Persistence.PhysicalPersistence.description', 'Physical Horse & Wagon Persistence. On: horse and wagon positions persist when left behind. Off: remote positions are forgotten and owned transport is recalled for vanilla-style transport and wagon access; the moving trailing wagon remains. Re-enabling starts fresh with owned transport at the player.'); } }),
      'Presentation.ShowTrailingWagon': Object.freeze({ default: true, get description() { return t('mods.horseCartAndCargo.Presentation.ShowTrailingWagon.description', 'Trailing Wagon While Riding. When disabled, hides only the wagon that trails behind you in Cart mode. Deployed and following wagons, cargo storage, physical persistence, and wagon gameplay remain enabled.'); } }),
      'Following.HorseFollowDistance': Object.freeze({ default: 3, min: 2, max: 8, get description() { return t('mods.horseCartAndCargo.Following.HorseFollowDistance.description', 'Horse Follow Distance. Sets how closely a following horse stays behind you. This also applies to the horse leading a following wagon.'); } }),
      'Following.AvoidCombat': Object.freeze({ default: true, get description() { return t('mods.horseCartAndCargo.Following.AvoidCombat.description', 'Following Horse Avoids Combat. When enabled, a following horse or horse-and-wagon team will try to keep away from hostile enemies during combat.'); } }),
      'Following.FollowFastTravel': Object.freeze({ default: true, get description() { return t('mods.horseCartAndCargo.Following.FollowFastTravel.description', 'Following Transport Fast Travels With You. When disabled, transport currently commanded to Follow waits where it was when fast travel begins.'); } }),
      'WagonAccess.InteriorAccessDistance': Object.freeze({ default: 50, min: 10, max: 100, get description() { return t('mods.horseCartAndCargo.WagonAccess.InteriorAccessDistance.description', 'Interior Wagon Access Distance. Sets how close your wagon must be parked to a building or dungeon entrance to access it from inside.'); } }),
      'Hotkeys.QuickMountDismount': Object.freeze({ default: 'Alpha5', text: true, get description() { return t('mods.horseCartAndCargo.Hotkeys.QuickMountDismount.description', 'Quick Mount / Dismount. Mounts your last-used horse or wagon using the same range and ownership rules as the Transport menu. Pressing it while riding dismounts immediately. Click it and press a key to rebind; \u2715 clears it (None).'); } }),   // not read by the mod any more - the key is the registry's action (inputActions.js MOD_ACTIONS); a player's saved value is carried there once (migrateKeyBinds)
      'Hotkeys.SummonTransport': Object.freeze({ default: 'Alpha6', text: true, get description() { return t('mods.horseCartAndCargo.Hotkeys.SummonTransport.description', 'Summon Horse & Wagon. Teleports owned transport to a nearby layout while outdoors. Click it and press a key to rebind; \u2715 clears it (None).'); } }),   // not read by the mod any more - the key is the registry's action (inputActions.js MOD_ACTIONS); a player's saved value is carried there once (migrateKeyBinds)
      // MB-R (1.3): the whistle's key - the mod ships J, which quick loot's open key holds here (KB1: a registry action, HorseWhistle, shipped on the numpad's point)
      'Hotkeys.HorseWhistle': Object.freeze({ default: 'NumpadDecimal', text: true, get description() { return t('mods.horseCartAndCargo.Hotkeys.HorseWhistle.description', 'Horse Whistle. Toggle Follow / Wait for your horse (and its hitched wagon) anywhere in the loaded outdoor area. Requires a Horse Whistle in your carried inventory and being on foot. Buy one from a general store or pawn shop. Click it and press a key to rebind; \u2715 clears it (None).'); } }),   // the registry's HorseWhistle action
    }),
  }),
  // LEGACY1 (Nerd-Garden-Co: "this is actually my DFU mod that I want to integrate"):
  // PROJECT LEGACY 0.4.1 (Nerd-Garden-Co, Ghð§† and Positronico). The mod's own "Family" section, its names and descriptions
  // as modsettings.json ships them (vendor/project-legacy/modsettings.json) - but B14: the mod shipped Max Siblings 0
  // and Siblings Probability 0, so a fresh install never rolled a sibling; the port ships 2 and 50. Its "Input" section
  // (the G key and the second key) is the keybinding registry's (KB1, inputActions.js MOD_ACTIONS: LegacyFamily). The
  // "Legacy" section is the port's own: the model a family founded without the chargen's answer takes, Arkay's toll in
  // an Enduring family, the heirloom's chance at a Bloodline death, and whether the family stands in the world
  // `Enabled` is the port's (MO1: on).
  'project-legacy': Object.freeze({
    title: 'Project Legacy',
    author: 'Nerd-Garden-Co, Gh\u00f0\u00a7\u2020 and Positronico',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        description: 'Your family and its tree, and an heir to carry your line on. A Bloodline house makes each death final; '
          + 'an Enduring one makes it cost years.',
      }),
      'Family.Descendants': Object.freeze({ default: 0, options: Object.freeze(['Random Descendants', 'Always have descendants']), description: 'Descendants Generation Probability' }),
      'Family.Max Siblings': Object.freeze({ default: 2, min: 0, max: 10, description: 'The number of siblings that can generate at the same time.' }),
      'Family.Siblings Probability': Object.freeze({ default: 50, min: 0, max: 100, description: 'The probability to generate siblings on the game.' }),
      'Legacy.Model': Object.freeze({ default: 0, options: Object.freeze(['Enduring', 'Bloodline']), description: 'The model a family takes when it is founded around a character made before this mod (a new character answers at creation). Enduring: a death costs years. Bloodline: a death is final.' }),
      'Legacy.Toll': Object.freeze({ default: 1, options: Object.freeze(['Light', 'Standard', 'Heavy']), description: 'Arkay\u2019s toll in an Enduring family: the years a death takes - 4%, 6% or 10% of the lifespan.' }),
      'Legacy.Heirloom Chance': Object.freeze({ default: 50, min: 0, max: 100, description: 'The chance a Bloodline death leaves an heirloom for the heir to recover.' }),
      // LEGACY-HOME (Legacy-Arc section 10b; Nerd-Garden-Co: "itll be default on but can be toggled off").
      'Legacy.Family In World': Object.freeze({ default: true, description: 'Your living family stands in the world when you are not playing them: at the family home (or in your seat\u2019s town, if the line holds no house), about their day. Speak with one to play as them.' }),
    }),
  }),
  // MB-U: REMEMBER TRANSPORT MODE 1.1.1 (Arshvir Goraya). No modsettings of its own; `Enabled` is the port's (MO1: on).
  'remember-transport-mode': Object.freeze({
    title: 'Remember Transport Mode',
    author: 'Arshvir Goraya',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() { return t('mods.rememberTransportMode.Enabled.description', 'The horse or cart you rode up to a building or a dungeon is yours again at the door out, where the game left you on foot. Boarding or leaving a ship keeps the mount remembered.'); },
      }),
    }),
  }),
  // MB-U: CONFIGURABLE HORSE AND WAGON SPEED 1.0.1 (demifiend000). Its two sliders, verbatim; the near-enemy
  // normalisation and its messages are not carried (vendor/horse-wagon-speed/README.md). `Enabled` is the port's (MO1: on).
  'horse-wagon-speed': Object.freeze({
    title: 'Configurable Horse and Wagon Speed',
    author: 'demifiend000',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() { return t('mods.horseWagonSpeed.Enabled.description', 'Two sliders over how fast a horse and a cart carry you: 10 is the game\u2019s own pace, 50 is five times it, 1 a tenth. Off keeps the game\u2019s pace.'); },
      }),
      'MovementSpeed.HorseSpeedMultiplier': Object.freeze({ default: 10, min: 1, max: 50, get description() { return t('mods.horseWagonSpeed.HorseSpeedMultiplier.description', '10 = vanilla horse speed (1.00x). Each step changes speed by 0.10x; 1 = 0.10x and 50 = 5.00x.'); } }),
      'MovementSpeed.WagonSpeedMultiplier': Object.freeze({ default: 10, min: 1, max: 50, get description() { return t('mods.horseWagonSpeed.WagonSpeedMultiplier.description', '10 = vanilla wagon speed (1.00x). Each step changes speed by 0.10x; 1 = 0.10x and 50 = 5.00x.'); } }),
    }),
  }),
  // MB-U: CONTEXT-SENSITIVE INTERACTION (fork) 0.3 (General_101). No modsettings of its own; `Enabled` is the port's (MO1: on).
  'context-sensitive-interaction': Object.freeze({
    title: 'Context-Sensitive Interaction',
    author: 'General_101',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() { return t('mods.contextSensitiveInteraction.Enabled.description', 'The interaction mode follows what is under the crosshair: a person is Talk (Steal while you crouch), a lever, a door, a ladder, a shelf or a pile is Grab, a building\u2019s wall is Info. F1-F4 still set it by hand until the crosshair moves on.'); },
      }),
    }),
  }),
  // MB-U: MAP HOURS 1.2.3 (Arshvir Goraya). Its ToolTips section and its 24 per-type sections, verbatim,
  // section and name joined with a dot (vendor/map-hours/modsettings.json); its five presets ride modpresets.json. `Enabled` is the port's (MO1: on).
  'map-hours': Object.freeze({
    title: 'Map Hours',
    author: 'Arshvir Goraya',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() { return t('mods.mapHours.Enabled.description', 'The town map\u2019s building names carry the hours a building keeps, whether it is open (or unlocked to you) and how good a shop it is - per building type, as its own switches say. Off leaves the names alone.'); },
      }),
      'ToolTips.Use12HourTimeFormatting': Object.freeze({ default: false, get description() { return t('mods.mapHours.ToolTips.Use12HourTimeFormatting.description', 'Uses AM/PM instead of 24 hour formatting.'); } }),
      'ToolTips.OpenIfUnlocked': Object.freeze({ default: true, get description() { return t('mods.mapHours.ToolTips.OpenIfUnlocked.description', 'Shows buildings as opened if they are unlocked to you, even if not within opening hours.'); } }),
      'ToolTips.ShowHoursAndOpenClosedInSameLine': Object.freeze({ default: true, get description() { return t('mods.mapHours.ToolTips.ShowHoursAndOpenClosedInSameLine.description', 'Instead of separating into 2 lines will show in the same line.'); } }),
      'ToolTips.HoursBeforeOpenClosed': Object.freeze({ default: false, get description() { return t('mods.mapHours.ToolTips.HoursBeforeOpenClosed.description', 'Shows Hours Before (Open/Closed) instead of After.'); } }),
      'ToolTips.ShowQualityNextToBuildingName': Object.freeze({ default: true, get description() { return t('mods.mapHours.ToolTips.ShowQualityNextToBuildingName.description', 'Shows Quality Text/Number next to the building name.'); } }),
      'ToolTips.QualityNumberBeforeQualityText': Object.freeze({ default: false, get description() { return t('mods.mapHours.ToolTips.QualityNumberBeforeQualityText.description', 'Shows Quality Number Before Quality Text instead of After.'); } }),
      'ToolTips.DontShowHoursForAlwaysAccessible': Object.freeze({ default: false, get description() { return t('mods.mapHours.ToolTips.DontShowHoursForAlwaysAccessible.description', 'Will not show hours if a building is always accessible.'); } }),
      'ToolTips.DontShowOpenClosedForAlwaysAccessible': Object.freeze({ default: false, get description() { return t('mods.mapHours.ToolTips.DontShowOpenClosedForAlwaysAccessible.description', 'Will not show (open/closed) if a building is always accessible.'); } }),
      'ToolTips.RevealUndiscoveredBuildings': Object.freeze({ default: false, get description() { return t('mods.mapHours.ToolTips.RevealUndiscoveredBuildings.description', 'Reveals all undiscovered buildings. Turn off to remove undiscovered buildings.'); } }),
      'Alchemist.ShowHours': Object.freeze({ default: false, description: '' }),
      'Alchemist.ShowOpenClosed': Object.freeze({ default: false, description: '' }),
      'Alchemist.ShowQualityNumber': Object.freeze({ default: false, description: '' }),
      'Alchemist.ShowQualityText': Object.freeze({ default: false, description: '' }),
      'Armorer.ShowHours': Object.freeze({ default: false, description: '' }),
      'Armorer.ShowOpenClosed': Object.freeze({ default: false, description: '' }),
      'Armorer.ShowQualityNumber': Object.freeze({ default: false, description: '' }),
      'Armorer.ShowQualityText': Object.freeze({ default: false, description: '' }),
      'Bank.ShowHours': Object.freeze({ default: false, description: '' }),
      'Bank.ShowOpenClosed': Object.freeze({ default: false, description: '' }),
      'Bank.ShowQualityNumber': Object.freeze({ default: false, description: '' }),
      'Bank.ShowQualityText': Object.freeze({ default: false, description: '' }),
      'Bookseller.ShowHours': Object.freeze({ default: false, description: '' }),
      'Bookseller.ShowOpenClosed': Object.freeze({ default: false, description: '' }),
      'Bookseller.ShowQualityNumber': Object.freeze({ default: false, description: '' }),
      'Bookseller.ShowQualityText': Object.freeze({ default: false, description: '' }),
      'GeneralStore.ShowHours': Object.freeze({ default: false, description: '' }),
      'GeneralStore.ShowOpenClosed': Object.freeze({ default: false, description: '' }),
      'GeneralStore.ShowQualityNumber': Object.freeze({ default: false, description: '' }),
      'GeneralStore.ShowQualityText': Object.freeze({ default: false, description: '' }),
      'ClothingStore.ShowHours': Object.freeze({ default: false, description: '' }),
      'ClothingStore.ShowOpenClosed': Object.freeze({ default: false, description: '' }),
      'ClothingStore.ShowQualityNumber': Object.freeze({ default: false, description: '' }),
      'ClothingStore.ShowQualityText': Object.freeze({ default: false, description: '' }),
      'GemStore.ShowHours': Object.freeze({ default: false, description: '' }),
      'GemStore.ShowOpenClosed': Object.freeze({ default: false, description: '' }),
      'GemStore.ShowQualityNumber': Object.freeze({ default: false, description: '' }),
      'GemStore.ShowQualityText': Object.freeze({ default: false, description: '' }),
      'Library.ShowHours': Object.freeze({ default: false, description: '' }),
      'Library.ShowOpenClosed': Object.freeze({ default: false, description: '' }),
      'Library.ShowQualityNumber': Object.freeze({ default: false, description: '' }),
      'Library.ShowQualityText': Object.freeze({ default: false, description: '' }),
      'GuildHall.ShowHours': Object.freeze({ default: false, description: '' }),
      'GuildHall.ShowOpenClosed': Object.freeze({ default: false, description: '' }),
      'GuildHall.ShowQualityNumber': Object.freeze({ default: false, description: '' }),
      'GuildHall.ShowQualityText': Object.freeze({ default: false, description: '' }),
      'PawnShop.ShowHours': Object.freeze({ default: false, description: '' }),
      'PawnShop.ShowOpenClosed': Object.freeze({ default: false, description: '' }),
      'PawnShop.ShowQualityNumber': Object.freeze({ default: false, description: '' }),
      'PawnShop.ShowQualityText': Object.freeze({ default: false, description: '' }),
      'WeaponSmith.ShowHours': Object.freeze({ default: false, description: '' }),
      'WeaponSmith.ShowOpenClosed': Object.freeze({ default: false, description: '' }),
      'WeaponSmith.ShowQualityNumber': Object.freeze({ default: false, description: '' }),
      'WeaponSmith.ShowQualityText': Object.freeze({ default: false, description: '' }),
      'Temple.ShowHours': Object.freeze({ default: false, description: '' }),
      'Temple.ShowOpenClosed': Object.freeze({ default: false, description: '' }),
      'Temple.ShowQualityNumber': Object.freeze({ default: false, description: '' }),
      'Temple.ShowQualityText': Object.freeze({ default: false, description: '' }),
      'Tavern.ShowHours': Object.freeze({ default: false, description: '' }),
      'Tavern.ShowOpenClosed': Object.freeze({ default: false, description: '' }),
      'Tavern.ShowQualityNumber': Object.freeze({ default: false, description: '' }),
      'Tavern.ShowQualityText': Object.freeze({ default: false, description: '' }),
      'Palace.ShowHours': Object.freeze({ default: false, description: '' }),
      'Palace.ShowOpenClosed': Object.freeze({ default: false, description: '' }),
      'Palace.ShowQualityNumber': Object.freeze({ default: false, description: '' }),
      'Palace.ShowQualityText': Object.freeze({ default: false, description: '' }),
      'FurnitureStore.ShowHours': Object.freeze({ default: false, description: '' }),
      'FurnitureStore.ShowOpenClosed': Object.freeze({ default: false, description: '' }),
      'FurnitureStore.ShowQualityNumber': Object.freeze({ default: false, description: '' }),
      'FurnitureStore.ShowQualityText': Object.freeze({ default: false, description: '' }),
      'HouseForSale.ShowHours': Object.freeze({ default: false, description: '' }),
      'HouseForSale.ShowOpenClosed': Object.freeze({ default: false, description: '' }),
      'HouseForSale.ShowQualityNumber': Object.freeze({ default: false, description: '' }),
      'HouseForSale.ShowQualityText': Object.freeze({ default: false, description: '' }),
      'House1.ShowHours': Object.freeze({ default: false, description: '' }),
      'House1.ShowOpenClosed': Object.freeze({ default: false, description: '' }),
      'House1.ShowQualityNumber': Object.freeze({ default: false, description: '' }),
      'House1.ShowQualityText': Object.freeze({ default: false, description: '' }),
      'House2.ShowHours': Object.freeze({ default: false, description: '' }),
      'House2.ShowOpenClosed': Object.freeze({ default: false, description: '' }),
      'House2.ShowQualityNumber': Object.freeze({ default: false, description: '' }),
      'House2.ShowQualityText': Object.freeze({ default: false, description: '' }),
      'House3.ShowHours': Object.freeze({ default: false, description: '' }),
      'House3.ShowOpenClosed': Object.freeze({ default: false, description: '' }),
      'House3.ShowQualityNumber': Object.freeze({ default: false, description: '' }),
      'House3.ShowQualityText': Object.freeze({ default: false, description: '' }),
      'House4.ShowHours': Object.freeze({ default: false, description: '' }),
      'House4.ShowOpenClosed': Object.freeze({ default: false, description: '' }),
      'House4.ShowQualityNumber': Object.freeze({ default: false, description: '' }),
      'House4.ShowQualityText': Object.freeze({ default: false, description: '' }),
      'House5.ShowHours': Object.freeze({ default: false, description: '' }),
      'House5.ShowOpenClosed': Object.freeze({ default: false, description: '' }),
      'House5.ShowQualityNumber': Object.freeze({ default: false, description: '' }),
      'House5.ShowQualityText': Object.freeze({ default: false, description: '' }),
      'House6.ShowHours': Object.freeze({ default: false, description: '' }),
      'House6.ShowOpenClosed': Object.freeze({ default: false, description: '' }),
      'House6.ShowQualityNumber': Object.freeze({ default: false, description: '' }),
      'House6.ShowQualityText': Object.freeze({ default: false, description: '' }),
      'Town4.ShowHours': Object.freeze({ default: false, description: '' }),
      'Town4.ShowOpenClosed': Object.freeze({ default: false, description: '' }),
      'Town4.ShowQualityNumber': Object.freeze({ default: false, description: '' }),
      'Town4.ShowQualityText': Object.freeze({ default: false, description: '' }),
      'Town23.ShowHours': Object.freeze({ default: false, description: '' }),
      'Town23.ShowOpenClosed': Object.freeze({ default: false, description: '' }),
      'Town23.ShowQualityNumber': Object.freeze({ default: false, description: '' }),
      'Town23.ShowQualityText': Object.freeze({ default: false, description: '' }),
    }),
  }),
  // MB-U: BETTER RIDING VIEW 1.1.0 (Arshvir Goraya). Its three positioning sections, verbatim
  // (vendor/better-riding-view/modsettings.json); the Compatibility section is not declared (README says why). `Enabled` is the port's (MO1: on).
  // M2-8b (MODS2-PLAN row M2-8): Free Rein 1.4 (RedRoryOTheGlen) - the riding law's keys as its modsettings
  // ships them (vendor/free-rein/modsettings.json); the Enabled row the pack door would mint is declared here so the
  // table (vendor/mod-settings-authority.json) classes it G with the law. The five keybinds are P and the
  // registry's actions when inputActions.js takes them; the handling, the gallop, the yaw limit, the trample and
  // full speed on travel are G; the controls, audio, feel, widget and graphics P.
  'free-rein': Object.freeze({
    title: 'Free Rein',
    author: 'RedRoryOTheGlen',
    keys: Object.freeze({
      'Enabled': Object.freeze({ default: true, get description() { return t('mods.freeRein.Enabled.description', 'Modern-TES horse riding: the reins steer, the throttle holds or steps, a gallop by token or stamina, a horse that tramples, its own hoof beats and whinnies, and a riding widget. Off rides as the game rides.'); } }),
      'Controls.DefaultSteeringType': Object.freeze({ default: 0, options: lazyWords(() => t('mods.freeRein.option.key', 'Key'), () => t('mods.freeRein.option.mouse', 'Mouse')), get description() { return t('mods.freeRein.Controls.DefaultSteeringType.description', 'Key: the turn keys steer the horse and the view is yours. Mouse: the horse follows the view; the keys sidestep when stopped and nudge when moving.'); } }),
      'Controls.DefaultThrottleType': Object.freeze({ default: 0, options: lazyWords(() => t('mods.freeRein.option.press', 'Press'), () => t('mods.freeRein.option.hold', 'Hold')), get description() { return t('mods.freeRein.Controls.DefaultThrottleType.description', 'Press: forward and back step the speed up and down. Hold: the horse moves while a key is held.'); } }),
      'Controls.DefaultViewType': Object.freeze({ default: 0, options: lazyWords(() => t('mods.freeRein.option.free', 'Free'), () => t('mods.freeRein.option.locked', 'Locked')), get description() { return t('mods.freeRein.Controls.DefaultViewType.description', 'Locked turns the view with the horse under Key steering.'); } }),
      'Controls.CycleSteeringTypeInput': Object.freeze({ default: 'Tab', text: true, get description() { return t('mods.freeRein.Controls.CycleSteeringTypeInput.description', 'Cycle Key / Mouse steering. Click it and press a key to rebind; \\u2715 clears it (None).'); } }),
      'Controls.CycleThrottleTypeInput': Object.freeze({ default: 'KeypadEnter', text: true, get description() { return t('mods.freeRein.Controls.CycleThrottleTypeInput.description', 'Cycle Press / Hold throttle. Click it and press a key to rebind; \\u2715 clears it (None).'); } }),
      'Controls.CycleViewTypeInput': Object.freeze({ default: 'KeypadPlus', text: true, get description() { return t('mods.freeRein.Controls.CycleViewTypeInput.description', 'Cycle Free / Locked view. Click it and press a key to rebind; \\u2715 clears it (None).'); } }),
      'Controls.AlignHorseToViewInput': Object.freeze({ default: 'C', text: true, get description() { return t('mods.freeRein.Controls.AlignHorseToViewInput.description', 'Hold to turn the horse to face where you look. Click it and press a key to rebind; \\u2715 clears it (None).'); } }),
      'Controls.AlignViewToHorseInput': Object.freeze({ default: 'X', text: true, get description() { return t('mods.freeRein.Controls.AlignViewToHorseInput.description', 'Press to turn the view to face where the horse does. Click it and press a key to rebind; \\u2715 clears it (None).'); } }),
      'Handling.Galloping': Object.freeze({ default: 0, options: lazyWords(() => t('mods.freeRein.option.none', 'None'), () => t('mods.freeRein.option.vanillaStyle', 'Vanilla-Style'), () => t('mods.freeRein.option.stamina', 'Stamina'), () => t('mods.freeRein.option.token', 'Token')), get description() { return t('mods.freeRein.Handling.Galloping.description', 'None: no galloping astride. Vanilla-Style: the run key gallops. Stamina: a gallop drains a bar that winds the horse at nothing. Token: the run key spends a token on a timed charge.'); } }),
      'Handling.GallopMaxStamina': Object.freeze({ default: 1.0, min: 0.2, max: 1.8, float: true, get description() { return t('mods.freeRein.Handling.GallopMaxStamina.description', 'How much stamina the horse has for a gallop (the drain base is two less this).'); } }),
      'Handling.GallopStaminaDrain': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, get description() { return t('mods.freeRein.Handling.GallopStaminaDrain.description', 'How fast a gallop drains the stamina.'); } }),
      'Handling.GallopDuration': Object.freeze({ default: 2.0, min: 1.0, max: 3.0, float: true, get description() { return t('mods.freeRein.Handling.GallopDuration.description', "How long a token's charge lasts, in seconds."); } }),
      'Handling.MaxGallopTokens': Object.freeze({ default: 3, min: 0, max: 10, get description() { return t('mods.freeRein.Handling.MaxGallopTokens.description', 'How many gallop tokens the horse holds.'); } }),
      'Handling.GallopTokenCooldown': Object.freeze({ default: 3, min: 0, max: 6, get description() { return t('mods.freeRein.Handling.GallopTokenCooldown.description', 'Seconds to earn a token back at rest; stretched by the throttle.'); } }),
      'Handling.Acceleration': Object.freeze({ default: true, get description() { return t('mods.freeRein.Handling.Acceleration.description', 'The throttle and the turn ease in and out rather than snapping.'); } }),
      'Handling.MoveAcceleration': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, get description() { return t('mods.freeRein.Handling.MoveAcceleration.description', 'How fast the throttle rises.'); } }),
      'Handling.MoveBraking': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, get description() { return t('mods.freeRein.Handling.MoveBraking.description', 'How fast the throttle falls.'); } }),
      'Handling.TurnSpeed': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, get description() { return t('mods.freeRein.Handling.TurnSpeed.description', 'How fast the horse turns.'); } }),
      'Handling.TurnAcceleration': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, get description() { return t('mods.freeRein.Handling.TurnAcceleration.description', 'How fast a turn builds.'); } }),
      'Handling.TurnBraking': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, get description() { return t('mods.freeRein.Handling.TurnBraking.description', 'How fast a turn dies away.'); } }),
      'Handling.LimitYawAngle': Object.freeze({ default: true, get description() { return t('mods.freeRein.Handling.LimitYawAngle.description', "The view may not look further round than the Maximum Yaw Angle from the horse's heading."); } }),
      'Handling.MaximumYawAngle': Object.freeze({ default: 165, min: 89, max: 179, get description() { return t('mods.freeRein.Handling.MaximumYawAngle.description', "The furthest the view may turn from the horse's heading, in degrees."); } }),
      'Handling.Trampling': Object.freeze({ default: 0, options: lazyWords(() => t('mods.freeRein.option.none', 'None'), () => t('mods.freeRein.option.enemiesOnly', 'Enemies only'), () => t('mods.freeRein.option.allEntities', 'All Entities')), get description() { return t('mods.freeRein.Handling.Trampling.description', 'A running horse that meets a creature strikes it with a blunt-weapon roll and knocks it aside.'); } }),
      'Handling.HorseTrampleSkill': Object.freeze({ default: 20, min: 1, max: 100, get description() { return t('mods.freeRein.Handling.HorseTrampleSkill.description', "The horse's own skill added to half the rider's Blunt Weapon for the trample's rolls."); } }),
      'CustomAudio.Enable': Object.freeze({ default: true, get description() { return t('mods.freeRein.CustomAudio.Enable.description', "The mod's own hoof beats, snorts, whinnies, mount and dismount clips in place of the game's riding loop."); } }),
      'CustomAudio.Volume': Object.freeze({ default: 1.0, min: 0.0, max: 2.0, float: true, get description() { return t('mods.freeRein.CustomAudio.Volume.description', "The mod's clips' volume over the sound setting."); } }),
      'CustomAudio.PlayerSprintVocalization': Object.freeze({ default: true, get description() { return t('mods.freeRein.CustomAudio.PlayerSprintVocalization.description', 'Your character calls out when the run key starts a gallop.'); } }),
      'Inertia.Enable': Object.freeze({ default: true, get description() { return t('mods.freeRein.Inertia.Enable.description', 'The horse picture swells on acceleration, shrinks on braking and drops with a fall.'); } }),
      'Inertia.Speed': Object.freeze({ default: 1.0, min: 0.0, max: 3.0, float: true, get description() { return t('mods.freeRein.Inertia.Speed.description', 'How fast the lean settles.'); } }),
      'Inertia.Strength': Object.freeze({ default: 1.0, min: 0.0, max: 3.0, float: true, get description() { return t('mods.freeRein.Inertia.Strength.description', 'How far the lean goes.'); } }),
      'SlopeFollowing.Enable': Object.freeze({ default: true, get description() { return t('mods.freeRein.SlopeFollowing.Enable.description', 'The horse picture tips with the ground under it.'); } }),
      'SlopeFollowing.Speed': Object.freeze({ default: 1.0, min: 0.0, max: 3.0, float: true, get description() { return t('mods.freeRein.SlopeFollowing.Speed.description', 'How fast the tip settles.'); } }),
      'SlopeFollowing.Strength': Object.freeze({ default: 1.0, min: 0.0, max: 3.0, float: true, get description() { return t('mods.freeRein.SlopeFollowing.Strength.description', 'How far the tip goes.'); } }),
      'Widget.Scaling': Object.freeze({ default: 0, options: lazyWords(() => t('mods.freeRein.option.doNotScale', 'Do Not Scale'), () => t('mods.freeRein.option.maintainAspectRatio', 'Maintain Aspect Ratio'), () => t('mods.freeRein.option.scaleToScreen', 'Scale To Screen')), get description() { return t('mods.freeRein.Widget.Scaling.description', 'How the widget pictures scale with the screen.'); } }),
      'Widget.Speed': Object.freeze({ default: true, get description() { return t('mods.freeRein.Widget.Speed.description', 'Show the speed dial.'); } }),
      'Widget.SpeedPosition': Object.freeze({ default: Object.freeze([0.5, 0.85]), tuple: 'float', get description() { return t('mods.freeRein.Widget.SpeedPosition.description', 'Where the speed dial sits on the screen, across and down.'); } }),
      'Widget.SpeedScale': Object.freeze({ default: 1.0, min: 0.0, max: 3.0, float: true, get description() { return t('mods.freeRein.Widget.SpeedScale.description', "The speed dial's size."); } }),
      'Widget.SpeedColor': Object.freeze({ default: '#ffffffff', color: true, get description() { return t('mods.freeRein.Widget.SpeedColor.description', "The speed dial's color."); } }),
      'Widget.Heading': Object.freeze({ default: true, get description() { return t('mods.freeRein.Widget.Heading.description', 'Show the heading rose.'); } }),
      'Widget.HeadingPosition': Object.freeze({ default: Object.freeze([0.5, 0.5]), tuple: 'float', get description() { return t('mods.freeRein.Widget.HeadingPosition.description', 'Where the heading rose sits on the screen, across and down.'); } }),
      'Widget.HeadingScale': Object.freeze({ default: 1.0, min: 0.0, max: 3.0, float: true, get description() { return t('mods.freeRein.Widget.HeadingScale.description', "The heading rose's size."); } }),
      'Widget.HeadingColor': Object.freeze({ default: '#ffffffff', color: true, get description() { return t('mods.freeRein.Widget.HeadingColor.description', "The heading rose's color."); } }),
      'Widget.HeadingInterval': Object.freeze({ default: 7, options: lazyWords(() => t('mods.freeRein.option.interval1', '1'), () => t('mods.freeRein.option.interval2', '2'), () => t('mods.freeRein.option.interval3', '3'), () => t('mods.freeRein.option.interval5', '5'), () => t('mods.freeRein.option.interval6', '6'), () => t('mods.freeRein.option.interval9', '9'), () => t('mods.freeRein.option.interval10', '10'), () => t('mods.freeRein.option.interval15', '15'), () => t('mods.freeRein.option.interval18', '18'), () => t('mods.freeRein.option.interval30', '30'), () => t('mods.freeRein.option.interval45', '45'), () => t('mods.freeRein.option.interval90', '90')), get description() { return t('mods.freeRein.Widget.HeadingInterval.description', 'Degrees a heading frame spans.'); } }),
      'Widget.Sprint': Object.freeze({ default: true, get description() { return t('mods.freeRein.Widget.Sprint.description', 'Show the sprint bar.'); } }),
      'Widget.SprintPosition': Object.freeze({ default: Object.freeze([0.1, 0.5]), tuple: 'float', get description() { return t('mods.freeRein.Widget.SprintPosition.description', 'Where the sprint bar sits on the screen, across and down.'); } }),
      'Widget.SprintScale': Object.freeze({ default: 1.0, min: 0.0, max: 3.0, float: true, get description() { return t('mods.freeRein.Widget.SprintScale.description', "The sprint bar's size."); } }),
      'Widget.SprintColor': Object.freeze({ default: '#ffffffff', color: true, get description() { return t('mods.freeRein.Widget.SprintColor.description', "The sprint bar's color."); } }),
      'Widget.SprintStaminaFrames': Object.freeze({ default: 20, min: 5, max: 20, get description() { return t('mods.freeRein.Widget.SprintStaminaFrames.description', 'Frames of the stamina bar (the token bar has a frame a token).'); } }),
      'Widget.HideSprint': Object.freeze({ default: true, get description() { return t('mods.freeRein.Widget.HideSprint.description', 'Hide the sprint bar once it has been full for Hide Sprint Time.'); } }),
      'Widget.HideSprintTime': Object.freeze({ default: 2.0, min: 1.0, max: 3.0, float: true, get description() { return t('mods.freeRein.Widget.HideSprintTime.description', 'Seconds a full bar shows before it hides.'); } }),
      'Graphics.Riding': Object.freeze({ default: 0, options: lazyWords(() => t('mods.freeRein.option.vanilla', 'Vanilla'), () => t('mods.freeRein.option.horse', 'Horse'), () => t('mods.freeRein.option.draftHorse', 'Draft Horse'), () => t('mods.freeRein.option.pony', 'Pony'), () => t('mods.freeRein.option.camel', 'Camel')), get description() { return t('mods.freeRein.Graphics.Riding.description', "The mount drawn: the game's own, or an Expanded Textures ride (archives 10002/10003)."); } }),
      'Graphics.Variant': Object.freeze({ default: 0, min: 0, max: 30, get description() { return t('mods.freeRein.Graphics.Variant.description', "Which of the ride kind's pictures, clamped to its range."); } }),
      'Compatibility.FullSpeedOnTravel': Object.freeze({ default: true, get description() { return t('mods.freeRein.Compatibility.FullSpeedOnTravel.description', "Travel Options' travel opens the throttle fully and closes it at the end."); } }),
      'Compatibility.TextureScaleFactor': Object.freeze({ default: 1.0, min: 0.0, max: 10.0, float: true, get description() { return t('mods.freeRein.Compatibility.TextureScaleFactor.description', 'The horse picture divided by this.'); } }),
    }),
  }),
  'better-riding-view': Object.freeze({
    title: 'Better Riding View',
    author: 'Arshvir Goraya',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() { return t('mods.betterRidingView.Enabled.description', 'Your horse or cart rides the look: it sinks as you look up and rises to its place as you look down, drifts with a turn, and eases up and back down over a jump. Off draws the mount where the game draws it.'); },
      }),
      'VerticalPositioning.VerticalPositioning': Object.freeze({ default: true, get description() { return t('mods.betterRidingView.VerticalPositioning.VerticalPositioning.description', 'Without this, the horse will just be positioned vertically at the "Horse Center Position."'); } }),
      'VerticalPositioning.HorseCenterPosition': Object.freeze({ default: 0, min: -10000, max: 10000, get description() { return t('mods.betterRidingView.VerticalPositioning.HorseCenterPosition.description', 'Horse\'s position when at the "center" position. 0 = middle of screen.'); } }),
      'VerticalPositioning.HorseCenterAngle': Object.freeze({ default: -10.0, min: -90.0, max: 0.0, float: true, get description() { return t('mods.betterRidingView.VerticalPositioning.HorseCenterAngle.description', 'Camera angle where horse will be positioned at it\'s "center" position. 0 = middle of screen.'); } }),
      'VerticalPositioning.HorseDownPosition': Object.freeze({ default: -570, min: -10000, max: 10000, get description() { return t('mods.betterRidingView.VerticalPositioning.HorseDownPosition.description', 'Horse\'s position when at the "down" position. 0 = middle of screen.'); } }),
      'VerticalPositioning.HorseDownAngle': Object.freeze({ default: 40.0, min: 0.0, max: 90.0, float: true, get description() { return t('mods.betterRidingView.VerticalPositioning.HorseDownAngle.description', 'Camera angle where horse will be positioned at the "bottom" position. 90 = looking straight up'); } }),
      'HorizontalPositioning.HorseHorizontalPosition': Object.freeze({ default: 0, min: -10000, max: 10000, get description() { return t('mods.betterRidingView.HorizontalPositioning.HorseHorizontalPosition.description', 'Horse\'s position horizontally. 0 = center of screen.'); } }),
      'HorizontalPositioning.LerpStrength': Object.freeze({ default: 8, min: 0, max: 100, get description() { return t('mods.betterRidingView.HorizontalPositioning.LerpStrength.description', 'Interpret as having "0." in front of your value. If set to 100, will not lerp and will just be set to "Horse Horizontal Position".'); } }),
      'DynamicJumping.DynamicHorseJumping': Object.freeze({ default: true, get description() { return t('mods.betterRidingView.DynamicJumping.DynamicHorseJumping.description', 'Simulates horse jump by moving horse up when jumping/falling and back down when on the ground.'); } }),
      'DynamicJumping.MaxJumpHeight': Object.freeze({ default: 50.0, min: 0.0, max: 100.0, float: true, get description() { return t('mods.betterRidingView.DynamicJumping.MaxJumpHeight.description', 'How far horse can go up from the Down Position. Horse will never go above the set "Horse Center Position".'); } }),
      'DynamicJumping.RandomJumpHeightRange': Object.freeze({ default: 0.4, min: 0.0, max: 1.0, float: true, get description() { return t('mods.betterRidingView.DynamicJumping.RandomJumpHeightRange.description', 'Selects a random number from 1.0 (maximum jump height) to selected value. If value is 1.0, jump will always be at maximum.'); } }),
      'DynamicJumping.JumpUpTime': Object.freeze({ default: 0.5, min: 0.0, max: 10.0, float: true, get description() { return t('mods.betterRidingView.DynamicJumping.JumpUpTime.description', 'How long it takes to ease the horse position up. In seconds.'); } }),
      'DynamicJumping.JumpDownTime': Object.freeze({ default: 0.5, min: 0.0, max: 10.0, float: true, get description() { return t('mods.betterRidingView.DynamicJumping.JumpDownTime.description', 'How long it takes for horse to come back down after landing. In seconds.'); } }),
      'DynamicJumping.JumpUpEasing': Object.freeze({ default: 16, options: Object.freeze(['SineEaseIn', 'SineEaseOut', 'SineEaseInOut', 'QuadraticEaseOut', 'QuadraticEaseIn', 'QuadraticEaseInOut', 'CubicEaseIn', 'CubicEaseOut', 'CubicEaseInOut', 'QuinticEaseIn', 'QuinticEaseOut', 'QuinticEaseInOut', 'CircularEaseIn', 'CircularEaseOut', 'CircularEaseInOut', 'QuarticEaseIn', 'QuarticEaseOut', 'QuarticEaseInOut', 'ExponentialEaseIn', 'ExponentialEaseOut', 'ExponentialEaseInOut', 'Linear']), get description() { return t('mods.betterRidingView.DynamicJumping.JumpUpEasing.description', 'The easing function used when jumping upwards.'); } }),
      'DynamicJumping.JumpDownEasing': Object.freeze({ default: 1, options: Object.freeze(['SineEaseIn', 'SineEaseOut', 'SineEaseInOut', 'QuadraticEaseOut', 'QuadraticEaseIn', 'QuadraticEaseInOut', 'CubicEaseIn', 'CubicEaseOut', 'CubicEaseInOut', 'QuinticEaseIn', 'QuinticEaseOut', 'QuinticEaseInOut', 'CircularEaseIn', 'CircularEaseOut', 'CircularEaseInOut', 'QuarticEaseIn', 'QuarticEaseOut', 'QuarticEaseInOut', 'ExponentialEaseIn', 'ExponentialEaseOut', 'ExponentialEaseInOut', 'Linear']), get description() { return t('mods.betterRidingView.DynamicJumping.JumpDownEasing.description', 'The easing function used when jumping downwards.'); } }),
    }),
  }),
  // MB-U: AFFILIATIONSPLUS 2.1.0fork (ClonedPuffin, after Rith Essa). Its ReputationDisplay key, verbatim; the
  // TextDisplay section (its own font-overlap tab stops) is not declared (vendor/affiliations-plus/README.md). `Enabled` is the port's (MO1: on).
  'affiliations-plus': Object.freeze({
    title: 'AffiliationsPlus',
    author: 'ClonedPuffin (original by Rith Essa)',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() { return t('mods.affiliationsPlus.Enabled.description', 'The Affiliations screen grows five tabs: your guilds with the region\u2019s people, court and law and the class factions; the gods, temple orders and the Eight\u2019s groups; the knightly orders; the vampire clans and witch covens; the notable people - every standing the game keeps, read as a rank word. Off shows the game\u2019s own list.'); },
      }),
      'ReputationDisplay.useRawNumbers': Object.freeze({ default: false, get description() { return t('mods.affiliationsPlus.ReputationDisplay.useRawNumbers.description', 'Displays raw numbers (-100 to 100) instead of Text for Reputation values | Default: false'); } }),
    }),
  }),
  // MB-U: INVENTORY FILTER 1.5 (Asesino). No modsettings of its own; `Enabled` is the port's (MO1: on).
  'inventory-filter': Object.freeze({
    title: 'Inventory Filter',
    author: 'Asesino',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() { return t('mods.inventoryFilter.Enabled.description', 'A typed filter over the pack and the shop counter: press / and type - steel finds what names steel, -steel what does not, -steel weapon both at once; Enter or Escape leaves the box. Off takes the key back.'); },
      }),
    }),
  }),
  // MB-U: TELESCOPE 1 (Asesino). Its five sections verbatim (vendor/telescope/modsettings.json): three key
  // dropdowns (telescope.js keyFromDropDown maps them to key codes), the price, the overlay pair. `Enabled` is the port's (MO1: on).
  'telescope': Object.freeze({
    title: 'Telescope',
    author: 'Asesino',
    keys: Object.freeze({
      Enabled: Object.freeze({
        default: true,
        get description() { return t('mods.telescope.Enabled.description', 'A telescope on every alchemist\u2019s shelf: use it from your pack to zoom the view by steps - the wheel or two keys - behind a black lens, held still until the exit key. Off takes it off the shelves.'); },
      }),
      'ExitTelescopeKey.DropDownExitKeys': Object.freeze({ default: 0, options: Object.freeze(['End', 'Del', 'Home', 'Ins', 'Page Up', 'Page Down', 'Up Arrow', 'Down Arrow', 'Left Arrow', 'Right Arrow', 'F8', 'F9', 'F10', 'F11', 'F12', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z']), description: '' }),
      'ZoomInKey.DropDownZoomInKey': Object.freeze({ default: 7, options: Object.freeze(['End', 'Del', 'Home', 'Ins', 'Page Up', 'Page Down', 'Up Arrow', 'Down Arrow', 'Left Arrow', 'Right Arrow', 'F8', 'F9', 'F10', 'F11', 'F12', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z']), description: '' }),
      'ZoomOutKey.DropDownZoomOutKey': Object.freeze({ default: 6, options: Object.freeze(['End', 'Del', 'Home', 'Ins', 'Page Up', 'Page Down', 'Up Arrow', 'Down Arrow', 'Left Arrow', 'Right Arrow', 'F8', 'F9', 'F10', 'F11', 'F12', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z']), description: '' }),
      'TelecopePrice.TelescopePrice': Object.freeze({ default: 10000, min: 1, max: 25000, description: '' }),
      'TelescopeOverlay.UseTelescopeOverlay': Object.freeze({ default: true, description: '' }),
      'TelescopeOverlay.ShowTelescopeDirectionsOnScreen': Object.freeze({ default: false, description: '' }),
    }),
  }),
  // MB-M: FIRST-PERSON-LIGHTING 1.0.1 (DunnyOfPenwick) - its one section restated verbatim
  // (vendor/first-person-lighting/modsettings.json, the descriptions its textdatabase.txt); Enabled is the port's
  // (on: a shading, not a balance). Only the tint law reads here (combat/fplTint.js); the three Options keys' laws
  // (the grope light, the drowned torch, the torch that sways with the walk) wait on the lamps lane.
  'first-person-lighting': Object.freeze({
    title: 'First-Person-Lighting',
    author: 'DunnyOfPenwick',
    keys: Object.freeze({
      Enabled: Object.freeze({ default: true, description: 'Your weapon and horse in first person take the light where you stand: dark in a black corridor, lit by a torch you pass, pale in the shade. Adds the Alchemical Flare, a thrown light.' }),
      'Options.GropeLight': Object.freeze({ default: true, description: 'Activates a short range light to allow the player to see in very dark areas. Only visible to the player.' }),
      'Options.ExtinguishFlames': Object.freeze({ default: true, description: 'Extinguish torches/lanterns when submerged.' }),
      'Options.MovementAffectsTorches': Object.freeze({ default: false, description: 'Movement affects torches and candles.' }),
    }),
  }),
  // MB-M: BANKS OVERHAUL 1.7.0 (Voicea Andrei) - its four sections restated verbatim
  // (vendor/banks-overhaul/modsettings.json). On by default, the ruleset's word; online every row is the
  // server's ruleset (systems/banksOverhaul.js says which).
  'banks-overhaul': Object.freeze({
    title: 'Banks Overhaul',
    author: 'Voicea Andrei',
    keys: Object.freeze({
      Enabled: Object.freeze({ default: true, description: 'A deposit left a month earns a bonus by the bank’s quality; one smaller loan at a time; a plague, famine, crime wave or lost war takes a share of your gold there; prison and banishment reach your account.' }),
      'DepositSettings.AllowDepositing': Object.freeze({ default: true, description: 'Allows the banks to use all the deposit options' }),
      'DepositSettings.BonusRate': Object.freeze({ default: 3, min: 1, max: 10, float: true, step: 0.5, description: 'The interest percentage' }),
      'DepositSettings.DepositDays': Object.freeze({ default: 30, min: 1, max: 30, description: 'Number of days until payout' }),
      'DepositSettings.AllowAutomaticDepositing': Object.freeze({ default: true, description: 'Redeposit after each payout' }),
      'DepositSettings.AllowBankQuality': Object.freeze({ default: true, description: 'Allows banks to have different qualities (affects bonus rate)' }),
      'DepositSettings.AllowStatsForBonus': Object.freeze({ default: false, description: 'Allows the Bonus Rate to be modified by stats' }),
      'DepositSettings.BonusRateOffset': Object.freeze({ default: 2, options: Object.freeze(['1', '1.05', '1.095', '1.15', '1.2', '1.25', '1.3', '1.35', '1.4', '1.45', '1.5']), description: 'Set how much the stats affects the payout' }),
      'LoanSettings.AllowLoanRestriction': Object.freeze({ default: true, description: 'Restrict to one loan in all the regions' }),
      'LoanSettings.LoanMaxPerLevel': Object.freeze({ default: 0, options: Object.freeze(['10000', '15000', '20000', '25000', '30000', '35000', '40000', '45000', '50000']), description: 'Set the loan max gold per level' }),
      'RegionEventsSettings.AllowRegionFactors': Object.freeze({ default: true, description: 'Allow region events(plague,famine,etc) to affect your gold' }),
      'RegionEventsSettings.GoldPercentageLost': Object.freeze({ default: 1, min: 1, max: 15, description: 'Set the percentage you lose when a disaster happens' }),
      'RegionEventsSettings.SpoilsOfWarPercentage': Object.freeze({ default: 5, min: 1, max: 15, description: 'Set the percentage you get if the region wins the war' }),
      'PrisonConsequencesSettings.AllowDepositDateReset': Object.freeze({ default: true, description: 'Reset your deposit date after prison' }),
      'PrisonConsequencesSettings.AllowBankBanning': Object.freeze({ default: true, description: 'If you get banished from the region, you will be banned from the bank' }),
    }),
  }),
  // MB-M: CLIMBING OVERHAUL 1.0.0-rc1 (demifiend000) - its two sections restated verbatim
  // (vendor/climbing-overhaul/modsettings.json). On by default (the plan's row); EnhancedWallJump rides DFU's
  // AdvancedClimbing wall eject, which the port never runs (Ledger A), so the key is carried and reads nothing.
  'climbing-overhaul': Object.freeze({
    title: 'Climbing Overhaul',
    author: 'demifiend000',
    keys: Object.freeze({
      Enabled: Object.freeze({ default: true, description: 'Climbing with a grip that runs out: fresh from your fatigue, drained by the distance climbed, exhaustion that drops you; slip and regain odds on a skill curve, a quicker start, a faster climb with skill, a grip meter.' }),
      'Gameplay.FiniteGrip': Object.freeze({ default: true, description: 'Use finite climbing grip, exhaustion, and grip-based endurance.' }),
      'Gameplay.GripDrain': Object.freeze({ default: 100, min: 50, max: 200, description: 'Percentage of the authored grip drain. 50 lasts about twice as long; 200 about half as long.' }),
      'Gameplay.SlipChance': Object.freeze({ default: 100, min: 50, max: 200, description: 'Percentage of the authored slip probability per normal continuation check.' }),
      'Gameplay.FatigueAttrition': Object.freeze({ default: true, description: 'Scale fresh grip from current fatigue and charge fatigue after true grip exhaustion.' }),
      'Gameplay.EnhancedWallJump': Object.freeze({ default: true, description: 'Use the mod’s higher wall jump, regrab bonus, and same-episode grip accounting.' }),
      'Gameplay.ResponsiveClimbingEntry': Object.freeze({ default: true, description: 'Use the tested shorter intentional wall-entry delay instead of vanilla timing.' }),
      'Hud.ShowGripMeter': Object.freeze({ default: true, description: 'Show the grip meter while a finite-grip climbing episode is active.' }),
      'Hud.ShowGripPercentage': Object.freeze({ default: false, description: 'Show the current numeric grip percentage beside the meter.' }),
    }),
  }),
  // MB-L3b: THE PENWICK PAPERS 1.0.0 (DunnyOfPenwick) - its three sections restated
  // verbatim as Section.Name (vendor/penwick-papers/modsettings.json; the descriptions its textdatabase.txt). The pack is
  // OFF: Enabled is pack.json's switch. : every feature and option is a G key (the ruleset's); Mouse3/Mouse4
  // (a control) and MinionSoundVolume (a volume) are the player's. Read through systems/penwick/penwickSettings.js.
  'penwick-papers': Object.freeze({
    title: 'The Penwick Papers',
    author: 'DunnyOfPenwick',
    keys: Object.freeze({
      Enabled: Object.freeze({ default: false, description: 'DunnyOfPenwick\'s hodgepodge of player features, spells and items, read off its DLL: enhanced info, a landmark journal, herbalism, trapping, a lockpick mini-game, five dirty tricks, a grappling hook, detailed encumbrance, governing-attribute advancement and seven spells.' }),
      'Features.EnhancedInfo': Object.freeze({ default: true, description: 'See extra information by clicking a creature or NPC while in \'Info\' mode.' }),
      'Features.Herbalism': Object.freeze({ default: true, description: 'Create herbal remedies by crouching and clicking ground while in \'Grab\' mode (Medical skill).' }),
      'Features.Trapping': Object.freeze({ default: true, description: 'Create traps by crouching and clicking ground while in \'Steal\' mode (Lockpicking skill).' }),
      'Features.LockpickMiniGame': Object.freeze({ default: true, description: 'Engage the lockpick mini-game when a standard lockpick attempt fails.' }),
      'Features.DirtyTricks-Blinding': Object.freeze({ default: true, description: 'Blind a facing enemy by clicking while in \'Steal\' mode; some enemies can blind the player.' }),
      'Features.DirtyTricks-Chock': Object.freeze({ default: true, description: 'Chock an inward-opening door by clicking while in \'Steal\' mode.' }),
      'Features.DirtyTricks-Diversion': Object.freeze({ default: true, description: 'Create a diversion by clicking a distant floor/wall while in \'Steal\' mode (Pebbles of Skulduggery).' }),
      'Features.DirtyTricks-TheBoot': Object.freeze({ default: true, description: 'Give The Boot, a knockback attack, by clicking an enemy while in \'Grab\' mode.' }),
      'Features.DirtyTricks-Peep': Object.freeze({ default: true, description: 'Peep through a hole by clicking a nearby door while in \'Info\' mode; peep under the door if crouching.' }),
      'Features.Mouse3': Object.freeze({ default: 0, options: Object.freeze(['<None>', 'Steal', 'Grab', 'Info', 'Talk']), description: 'One-shot quick action for mouse button 3.' }),
      'Features.Mouse4': Object.freeze({ default: 0, options: Object.freeze(['<None>', 'Steal', 'Grab', 'Info', 'Talk']), description: 'One-shot quick action for mouse button 4.' }),
      'Features.AddItems': Object.freeze({ default: true, description: 'Add the Landmark Journal, Hook & Rope and Potion of Seeking items.' }),
      'Features.AddSpells': Object.freeze({ default: true, description: 'Add the Summon Imp, Create Atronach, Reanimate, Scour, Illusory Decoy, Blind and Wind Walk spells.' }),
      'Options.TeleportMinions': Object.freeze({ default: true, description: 'Automatically teleport lost minions (atronachs/undead) to the player.' }),
      'Options.MinionsRegenerate': Object.freeze({ default: true, description: 'Minions slowly regenerate health/magicka.' }),
      'Options.MinionSoundVolume': Object.freeze({ default: 2, options: Object.freeze(['Mute', 'Low', 'Medium', 'Normal']), description: 'Loudness of summoned-minion sounds.' }),
      'Options.StartGameWithPotionOfSeeking': Object.freeze({ default: false, description: 'Start new games with a Potion of Seeking and its recipe.' }),
      'Options.LootAdjustment': Object.freeze({ default: true, description: 'Add appropriate items to the inventories of certain enemies.' }),
      'Options.RelaxFreeHandRestriction': Object.freeze({ default: true, description: 'Allow blinding/diversion with the other hand holding a weapon (not a shield).' }),
      'Advancement.GoverningAttributes': Object.freeze({ default: false, description: 'Experimental governing-attribute skill advancement (soft ceiling at the attribute value).' }),
      'Advancement.SkillPerLevel': Object.freeze({ default: 15, min: 15, max: 20, description: 'Skill gain needed to raise a level when Governing Attributes is enabled.' }),
    }),
  }),
  // MODSET-3 (coordinator addendum, MB-L2b's `## Mod keys`): DUNGEON TRAPS 1.2.1 (GoatBoy-11) - the pack's 55 modsettings keys
  // restated verbatim (vendor/dungeon-traps/modsettings.json) so the table (vendor/mod-settings-authority.json) can class
  // them (: the trap rules G, the mimic's cries and sprites P) and the stage's reader has rows to read; the
  // Enabled row the pack door would mint is declared here as penwick-papers' and free-rein's are.
  'dungeon-traps': Object.freeze({
    title: 'Dungeon Traps',
    author: 'GoatBoy-11',
    keys: Object.freeze({
      Enabled: Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.Enabled.description', 'Traps in dungeons (GoatBoy-11\'s Dungeon Traps, read off its sources): spikes, arrows, darts, blades, crushers, boulders, rockfalls, logs, glyphs, gas vents, descending ceilings, closing walls, bear traps, alarm plates, nets, flame jets, spear walls, trapped chests and doors, mimics. The same dungeon always gets the same traps; hidden triggers must be noticed (Stealth, Luck) and can be disarmed in steal mode. Takes effect on the next dungeon entered.'); } }),
      'Traps.Density': Object.freeze({ default: 30, min: 0, max: 100, get description() { return t('mods.dungeonTraps.Traps.Density.description', 'Percent of the suitable spots in a dungeon that get a trap (0: none).'); } }),
      'Traps.Damage': Object.freeze({ default: 100, min: 25, max: 300, get description() { return t('mods.dungeonTraps.Traps.Damage.description', 'Trap damage in percent, to you and to monsters alike.'); } }),
      'Traps.HiddenTraps': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.Traps.HiddenTraps.description', 'Trap triggers stay hidden until you notice them (Stealth and Luck, better while sneaking). Off: always visible.'); } }),
      'Traps.EnemyTriggers': Object.freeze({ default: 1, options: lazyWords(() => t('mods.dungeonTraps.option.neverTrigger', 'Never Trigger'), () => t('mods.dungeonTraps.option.nearPlayer', 'Near Player'), () => t('mods.dungeonTraps.option.alwaysTrigger', 'Always Trigger')), get description() { return t('mods.dungeonTraps.Traps.EnemyTriggers.description', 'Whether monsters set traps off. Never Trigger: only you do. Near Player: monsters only within 25 m of you. Always Trigger: monsters anywhere in the dungeon. Blades and ceiling spikes hurt monsters under them either way.'); } }),
      'Traps.EnemiesHurt': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.Traps.EnemiesHurt.description', 'Traps hurt monsters. Off: monsters still set traps off but take no harm from them.'); } }),
      'Traps.FollowersTrigger': Object.freeze({ default: false, get description() { return t('mods.dungeonTraps.Traps.FollowersTrigger.description', 'Followers set traps off: summons, charmed creatures and companions from mods such as Language Skills Overhaul. Off: only you do it for them.'); } }),
      'Traps.FollowersHurt': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.Traps.FollowersHurt.description', 'Traps hurt followers caught in them. Off: followers take no harm.'); } }),
      'Traps.CeilingSeconds': Object.freeze({ default: 15, min: 5, max: 60, get description() { return t('mods.dungeonTraps.Traps.CeilingSeconds.description', 'Seconds a descending ceiling takes to bring its spikes down to head height.'); } }),
      'Spikes.Enabled': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.Spikes.Enabled.description', 'Lay this kind of trap.'); } }),
      'Spikes.MaxPerDungeon': Object.freeze({ default: 10, min: 0, max: 30, get description() { return t('mods.dungeonTraps.Spikes.MaxPerDungeon.description', 'The most traps of this kind in one dungeon.'); } }),
      'Arrows.Enabled': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.Arrows.Enabled.description', 'Lay this kind of trap.'); } }),
      'Arrows.MaxPerDungeon': Object.freeze({ default: 8, min: 0, max: 30, get description() { return t('mods.dungeonTraps.Arrows.MaxPerDungeon.description', 'The most traps of this kind in one dungeon.'); } }),
      'Blades.Enabled': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.Blades.Enabled.description', 'Lay this kind of trap.'); } }),
      'Blades.MaxPerDungeon': Object.freeze({ default: 4, min: 0, max: 30, get description() { return t('mods.dungeonTraps.Blades.MaxPerDungeon.description', 'The most traps of this kind in one dungeon.'); } }),
      'Crushers.Enabled': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.Crushers.Enabled.description', 'Lay this kind of trap.'); } }),
      'Crushers.MaxPerDungeon': Object.freeze({ default: 2, min: 0, max: 30, get description() { return t('mods.dungeonTraps.Crushers.MaxPerDungeon.description', 'The most traps of this kind in one dungeon.'); } }),
      'Boulders.Enabled': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.Boulders.Enabled.description', 'Lay this kind of trap.'); } }),
      'Boulders.MaxPerDungeon': Object.freeze({ default: 1, min: 0, max: 30, get description() { return t('mods.dungeonTraps.Boulders.MaxPerDungeon.description', 'The most traps of this kind in one dungeon.'); } }),
      'Rockfall.Enabled': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.Rockfall.Enabled.description', 'Lay this kind of trap.'); } }),
      'Rockfall.MaxPerDungeon': Object.freeze({ default: 4, min: 0, max: 30, get description() { return t('mods.dungeonTraps.Rockfall.MaxPerDungeon.description', 'The most traps of this kind in one dungeon.'); } }),
      'Logs.Enabled': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.Logs.Enabled.description', 'Lay this kind of trap.'); } }),
      'Logs.MaxPerDungeon': Object.freeze({ default: 3, min: 0, max: 30, get description() { return t('mods.dungeonTraps.Logs.MaxPerDungeon.description', 'The most traps of this kind in one dungeon.'); } }),
      'Glyphs.Enabled': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.Glyphs.Enabled.description', 'Lay this kind of trap.'); } }),
      'Glyphs.MaxPerDungeon': Object.freeze({ default: 4, min: 0, max: 30, get description() { return t('mods.dungeonTraps.Glyphs.MaxPerDungeon.description', 'The most traps of this kind in one dungeon.'); } }),
      'Glyphs.Silence': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.Glyphs.Silence.description', 'Glyphs that cast Silence: no spellcasting for a while.'); } }),
      'Glyphs.Curse': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.Glyphs.Curse.description', 'Glyphs that drain Strength (or Magicka).'); } }),
      'Glyphs.Blindness': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.Glyphs.Blindness.description', 'Glyphs that blind you: the screen goes black for a few seconds.'); } }),
      'Glyphs.Teleport': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.Glyphs.Teleport.description', 'Glyphs that throw whoever steps on them to another part of the dungeon.'); } }),
      'GasVents.Enabled': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.GasVents.Enabled.description', 'Lay this kind of trap.'); } }),
      'GasVents.MaxPerDungeon': Object.freeze({ default: 4, min: 0, max: 30, get description() { return t('mods.dungeonTraps.GasVents.MaxPerDungeon.description', 'The most traps of this kind in one dungeon.'); } }),
      'SquareCeilings.Enabled': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.SquareCeilings.Enabled.description', 'Lay this kind of trap.'); } }),
      'SquareCeilings.MaxPerDungeon': Object.freeze({ default: 1, min: 0, max: 30, get description() { return t('mods.dungeonTraps.SquareCeilings.MaxPerDungeon.description', 'The most traps of this kind in one dungeon.'); } }),
      'RectCeilings.Enabled': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.RectCeilings.Enabled.description', 'Lay this kind of trap.'); } }),
      'RectCeilings.MaxPerDungeon': Object.freeze({ default: 1, min: 0, max: 30, get description() { return t('mods.dungeonTraps.RectCeilings.MaxPerDungeon.description', 'The most traps of this kind in one dungeon.'); } }),
      'BearTraps.Enabled': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.BearTraps.Enabled.description', 'Lay this kind of trap.'); } }),
      'BearTraps.MaxPerDungeon': Object.freeze({ default: 4, min: 0, max: 30, get description() { return t('mods.dungeonTraps.BearTraps.MaxPerDungeon.description', 'The most traps of this kind in one dungeon.'); } }),
      'PoisonDarts.Enabled': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.PoisonDarts.Enabled.description', 'Lay this kind of trap.'); } }),
      'PoisonDarts.MaxPerDungeon': Object.freeze({ default: 4, min: 0, max: 30, get description() { return t('mods.dungeonTraps.PoisonDarts.MaxPerDungeon.description', 'The most traps of this kind in one dungeon.'); } }),
      'AlarmPlates.Enabled': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.AlarmPlates.Enabled.description', 'Lay this kind of trap.'); } }),
      'AlarmPlates.MaxPerDungeon': Object.freeze({ default: 3, min: 0, max: 30, get description() { return t('mods.dungeonTraps.AlarmPlates.MaxPerDungeon.description', 'The most traps of this kind in one dungeon.'); } }),
      'Nets.Enabled': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.Nets.Enabled.description', 'Lay this kind of trap.'); } }),
      'Nets.MaxPerDungeon': Object.freeze({ default: 3, min: 0, max: 30, get description() { return t('mods.dungeonTraps.Nets.MaxPerDungeon.description', 'The most traps of this kind in one dungeon.'); } }),
      'FlameJets.Enabled': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.FlameJets.Enabled.description', 'Lay this kind of trap.'); } }),
      'FlameJets.MaxPerDungeon': Object.freeze({ default: 3, min: 0, max: 30, get description() { return t('mods.dungeonTraps.FlameJets.MaxPerDungeon.description', 'The most traps of this kind in one dungeon.'); } }),
      'SpearWalls.Enabled': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.SpearWalls.Enabled.description', 'Lay this kind of trap.'); } }),
      'SpearWalls.MaxPerDungeon': Object.freeze({ default: 3, min: 0, max: 30, get description() { return t('mods.dungeonTraps.SpearWalls.MaxPerDungeon.description', 'The most traps of this kind in one dungeon.'); } }),
      'TrappedChests.Enabled': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.TrappedChests.Enabled.description', 'Lay this kind of trap.'); } }),
      'TrappedChests.MaxPerDungeon': Object.freeze({ default: 3, min: 0, max: 30, get description() { return t('mods.dungeonTraps.TrappedChests.MaxPerDungeon.description', 'The most traps of this kind in one dungeon.'); } }),
      'TrappedChests.MimicPercent': Object.freeze({ default: 35, min: 0, max: 100, get description() { return t('mods.dungeonTraps.TrappedChests.MimicPercent.description', 'Percent of chests that are mimics. A dead mimic leaves a little less treasure than an untouched chest. The others are half plain, half trapped.'); } }),
      'TrappedChests.MimicSounds': Object.freeze({ default: 0, options: lazyWords(() => t('mods.dungeonTraps.option.mimicVoice', 'Mimic Voice'), () => t('mods.dungeonTraps.option.vanillaSounds', 'Vanilla sounds')), get description() { return t('mods.dungeonTraps.TrappedChests.MimicSounds.description', 'Mimic Voice: the mimic\'s own cries (waking and hunting, hurt, death). Vanilla sounds: Daggerfall\'s own creature sounds.'); } }),
      'TrappedChests.MimicTextures': Object.freeze({ default: 1, options: lazyWords(() => t('mods.dungeonTraps.option.lowResolution', 'Low resolution'), () => t('mods.dungeonTraps.option.standardResolution', 'Standard resolution'), () => t('mods.dungeonTraps.option.hd', 'HD')), get description() { return t('mods.dungeonTraps.TrappedChests.MimicTextures.description', 'Chest and mimic sprites. Standard: Daggerfall\'s own resolution. HD: four times as sharp, for HD texture packs such as DREAM. Low: three quarters.'); } }),
      'ClosingWalls.Enabled': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.ClosingWalls.Enabled.description', 'Lay this kind of trap.'); } }),
      'ClosingWalls.MaxPerDungeon': Object.freeze({ default: 1, min: 0, max: 30, get description() { return t('mods.dungeonTraps.ClosingWalls.MaxPerDungeon.description', 'The most traps of this kind in one dungeon.'); } }),
      'TrappedDoors.Enabled': Object.freeze({ default: true, get description() { return t('mods.dungeonTraps.TrappedDoors.Enabled.description', 'Lay this kind of trap.'); } }),
      'TrappedDoors.MaxPerDungeon': Object.freeze({ default: 3, min: 0, max: 30, get description() { return t('mods.dungeonTraps.TrappedDoors.MaxPerDungeon.description', 'The most traps of this kind in one dungeon.'); } }),
    }),
  }),
  // the port's own performance rows, P under - a player's
  // presentation on their own screen, never the ruleset's - carried as a vendor so the mod-key authority
  // (vendor/mod-settings-authority.json) classifies them with every other player row. No `Enabled`: the rows are
  // the switches (test/player/ngcfive.test.js lists this vendor among the switchless). Plain descriptions, no t().
  'tuo-perf': Object.freeze({
    title: 'Performance',
    author: 'Tamriel Unbound',
    keys: Object.freeze({
      'Deck.PresetAuto': Object.freeze({ default: true, description: 'On a Steam Deck (SteamDeck=1) pick the Steam Deck graphics preset and the FSR 1 upscale at 75% render scale once, on first launch; a row changed by hand afterwards stays yours.' }),
      'Upscale.Mode': Object.freeze({ default: 1, options: Object.freeze(['Off', 'Linear', 'FSR 1']), description: 'How a render scale below 100% reaches the screen: Off draws at the window\u2019s size whatever the scale says, Linear shows the smaller image smoothed (the web client\u2019s way - and the default, so a render scale below 100% always scales, as renderer.js does), FSR 1 upscales it edge-aware and sharpens it (AMD FidelityFX Super Resolution 1.0, the native client).' }),
      'Upscale.Sharpness': Object.freeze({ default: 0.5, min: 0.0, max: 1.0, float: true, step: 0.05, description: 'FSR 1\u2019s sharpening: 0 is none, 1 the most.' }),
      'Geometry.Lod': Object.freeze({ default: true, description: 'Far solids and placed models draw a reduced level of the same model: the planes too small to cover a pixel are left out, nothing is re-meshed (the native client; tools/perf/lod_build lists what each level drops).' }),
      'Geometry.LodDistance': Object.freeze({ default: 1.5, min: 1.0, max: 6.0, float: true, step: 0.5, description: 'Map pixels of eye distance where the first reduced level begins; the second one pixel further. Higher keeps more detail further out for a lower frame rate (the native client).' }),
      'Geometry.TerrainLod': Object.freeze({ default: true, description: 'Far ground drawn at every other, then every fourth, grid vertex: the same heights, a coarser cut (the native client).' }),
      'Geometry.Impostors': Object.freeze({ default: false, description: 'A placed model past the reduced levels drawn as a picture painted once off its own mesh and textures, facing the eye at its foot (the native client; measured on hardware).' }),
      'Shaders.DepthPrepass': Object.freeze({ default: false, description: 'The solids\u2019 and the ground\u2019s depth laid first so the colour pass shades each pixel once: more draws, less overdraw - a GPU-bound frame\u2019s trade, the Steam Deck preset\u2019s (the native client).' }),
      'Shadows.FarCascadeEvery': Object.freeze({ default: 2, min: 1, max: 8, description: 'Redraw the far sun shadow every Nth frame; 2 is the port\u2019s own cadence. Higher lags a far shadow\u2019s edge by that many frames for the maps\u2019 cost (the native client).' }),
      'Shadows.SunHold': Object.freeze({ default: false, description: 'Keep the far sun shadow while the sun and the view stand still (at most 120 frames); a far mover\u2019s shadow waits for the next redraw (the native client).' }),
      'Effects.HalfRes': Object.freeze({ default: false, description: 'Occlusion, bloom, light shafts and glow at half their width and height: the Steam Deck preset reads it on (the native client).' }),
      'Upscale.Temporal': Object.freeze({ default: false, description: 'Produce the temporal upscalers\u2019 inputs each frame (per-pixel motion vectors, a sub-pixel camera jitter, depth, exposure and a reactive mask for particles, water and alpha flats) so a temporal backend can read them; off, nothing extra is drawn. The native client only; the web client keeps FSR 1.' }),
      'Upscale.Temporal.Backend': Object.freeze({ default: 0, options: Object.freeze(['Off', 'FSR 2', 'DLSS', 'XeSS']), description: 'The temporal upscaler that rebuilds the full picture from a smaller frame, when its SDK is in the build and the GPU and system allow it: FSR 2 (any GPU; Windows and Linux), DLSS (NVIDIA RTX only), XeSS (Windows only; Intel Arc, or the DP4a path on other GPUs). A backend that cannot run leaves the Upscale Mode row in charge.' }),
      'Upscale.Temporal.Quality': Object.freeze({ default: 1, options: Object.freeze(['Native', 'Quality', 'Balanced', 'Performance', 'Ultra Performance']), description: 'How much smaller the temporal backend renders: Native anti-aliases at full size; Quality, Balanced, Performance and Ultra Performance follow each SDK\u2019s own ratios (FSR 2 1.5 / 1.7 / 2 / 3, DLSS 1.5 / 1.72 / 2 / 3, XeSS 1.7 / 2 / 2.3 / 3).' }),
      'Draw.StaticRuns': Object.freeze({ default: true, description: 'One draw per texture archive for each block\u2019s merged mesh instead of one per sub-mesh run (the same triangles, fewer commands). Off keeps the renderer\u2019s run-by-run draws.' }),
      'Draw.Sort': Object.freeze({ default: true, description: 'The opaque layers\u2019 draws ordered by shader, texture and buffers before they are sent, so the GPU switches state less often. Off draws them in the order the world lists them.' }),
      'Draw.Cull': Object.freeze({ default: true, description: 'A draw whose bounds lie wholly outside the view is skipped on the CPU before it is sent. Off sends every draw of the loaded area.' }),
      'Draw.Indirect': Object.freeze({ default: false, description: 'Runs that share shader, textures and buffers go as one multi-draw-indirect where the GPU supports it (the native client; measured on hardware). Off sends them one draw each.' }),
      'Draw.FlatRing': Object.freeze({ default: true, description: 'The flats of every map pixel in view drawn as one instanced draw per texture archive for the whole ring, instead of one per archive per pixel (the same flats at the same places, fewer commands). Off draws them pixel by pixel.' }),
    }),
  }),
});
// the vendor packs' switches come from vendor/<pack>/pack.json, so a deployed pack needs no row
// above; a vendor that already has one keeps it and its pack's is skipped.
export const VENDOR_PACKS = Object.freeze(vendorPackDefs().filter((p) => !Object.hasOwn(MOD_SETTINGS_SHIPPED, p.name)));
export const PACK_VENDORS = Object.freeze(VENDOR_PACKS.map((p) => p.name));
export const MOD_SETTINGS = Object.freeze({ ...MOD_SETTINGS_SHIPPED, ...packModRows(VENDOR_PACKS, MOD_SETTINGS_SHIPPED) });

let memory = null;

/** AUDIT SOC D4 - THE ONE MIGRATION THIS STORE HAS.
 *
 *  Handheld Torches shipped its light toggle on "F" and the port carried that verbatim until SOC5 spent F on the
 *  port's own SocialInteract action; HT4's gate forbids a vendored mod SHIPPING a key the port has already spent,
 *  so the declared default moved to "O" (see the key's own comment above). A default only answers for a player who
 *  never touched the dial - and every player who opened the Mods pane before this slice has a SAVED "F" in this
 *  file, written by the pane from the old default, which would light a torch on every press of the social key.
 *
 *  So a stored value that is EXACTLY "F" is deleted on load, once, and the file written back without it: the
 *  shipped "O" then applies, like it does for everyone else. A player who deliberately chose some other key keeps
 *  it, and a player who deliberately chose F... also loses it, which is the trade - there is nothing in the file
 *  that tells the two apart, and a torch on the social key is the worse of the two wrongs. */
const HT_LIGHT_KEY = Object.freeze({ vendor: 'handheld-torches', key: 'Handling.ToggleLightInput', was: 'F' });
/** AUDIT HCC K1: the same law, twice more - Horse Cart and Cargo shipped its keys on F7 and F10 (HUD shortcuts and
 *  the browser's), and a player who opened the Mods pane holds them SAVED. Exactly those values go, once. */
export const KEY_MIGRATIONS = Object.freeze([
  HT_LIGHT_KEY,
  Object.freeze({ vendor: 'horse-cart-and-cargo', key: 'Hotkeys.QuickMountDismount', was: 'F7' }),
  Object.freeze({ vendor: 'horse-cart-and-cargo', key: 'Hotkeys.SummonTransport', was: 'F10' }),
]);
/** DISC20-E (Nerd-Garden-Co: "The weapon widget default toggle under diverse weapons should be set to off by
 *  default"): A SWITCH WHOSE DEFAULT MOVED, RESET ONCE. Diverse Weapons' Weapon Widget Preset has shipped off since
 *  DISC16-B, but a default only answers for a player who never touched the switch, and every player who turned it on
 *  while DW-CLIP shipped it on (or tried it) holds a SAVED value and still sees it on. So a stored value WITHOUT this
 *  entry's stamp is let go on load and the file written back, and the shipped off applies. setModSetting stamps the
 *  key when a player sets it from now on, so a choice made after the reset is kept across reloads - unlike
 *  KEY_MIGRATIONS, which can only match a value. A file that never mentioned the mod is not grown one. */
export const SWITCH_RESETS = Object.freeze([
  Object.freeze({ vendor: 'diverse-weapons', key: 'WeaponWidgetPreset', stamp: 'WeaponWidgetPreset@DISC20' }),
  // the three wear switches that moved to off
  Object.freeze({ vendor: 'pcaao', key: 'equipmentDamageEnhanced', stamp: 'equipmentDamageEnhanced@WEAR-VANILLA' }),
  Object.freeze({ vendor: 'pcaao', key: 'fadingEnchantedItems', stamp: 'fadingEnchantedItems@WEAR-VANILLA' }),
  Object.freeze({ vendor: 'roleplay-realism', key: 'equipDamage', stamp: 'equipDamage@WEAR-VANILLA' }),
]);
/** FGH2H-R (Nerd-Garden-Co: "retire it"): A SWITCH TAKEN OFF THE PANE. Roleplay & Realism's
 *  fightersTeachHandToHand swapped Giantish for HandToHand in the Fighters Guild's lists; FGH2H put HandToHand in the
 *  base lists beside Giantish, which left the switch one effect - taking Giantish away - so it is retired whole (the
 *  The FGH2H row). A player who turned it on holds a SAVED true for a key nothing declares, so the stored
 *  value is let go on load, once, and the file written back; a file that never mentioned the key is not touched. */
export const RETIRED_KEYS = Object.freeze([
  Object.freeze({ vendor: 'roleplay-realism', key: 'fightersTeachHandToHand' }),
]);
function migrate(m) {
  let changed = false;
  // MB-R 0.1.34 (KEY_RENAMES): a saved key under a moved section follows once, BEFORE the sweep below reads the new names.
  // this loop had come to rest inside the HELD-MODS doc comment (dead code) - the pin test/systems/pi1_physicalitems.test.js caught it.
  for (const { vendor, from, to } of KEY_RENAMES) {
    const held = m?.[vendor];
    if (!held || typeof held !== 'object') continue;
    for (const k of Object.keys(held)) {
      if (!k.startsWith(from)) continue;
      const nk = to + k.slice(from.length);
      if (!Object.hasOwn(held, nk) && declaredKey(vendor, nk)) held[nk] = held[k];
      delete held[k];
      changed = true;
    }
  }
  for (const [vendor, held] of Object.entries(m ?? {})) {   // a saved value for a G key is let go - the shelf carries P keys alone
    if (!held || typeof held !== 'object') continue;
    let swept = false;
    for (const key of Object.keys(held)) {
      if (!declaredKey(vendor, key) || !isRulesetModKey(vendor, key)) continue;
      delete held[key];
      swept = true;
    }
    if (swept) { changed = true; if (Object.keys(held).length === 0) delete m[vendor]; }
  }
  for (const { vendor, key } of RETIRED_KEYS) {
    const held = m?.[vendor];
    if (!held || !Object.hasOwn(held, key)) continue;
    delete held[key];
    changed = true;
  }
  for (const { vendor, key, was } of KEY_MIGRATIONS) {
    const held = m?.[vendor];
    if (!held || held[key] !== was) continue;
    delete held[key];
    changed = true;
  }
  for (const { vendor, key, stamp } of SWITCH_RESETS) {
    const held = m?.[vendor];
    if (!held || !Object.hasOwn(held, key) || held[stamp] === true) continue;
    delete held[key];
    changed = true;
  }
  // a vendor the sweeps above emptied leaves the shelf (FGH2H-R: the retired key was the last word the file held of the mod)
  for (const vendor of Object.keys(m ?? {})) {
    if (m[vendor] && typeof m[vendor] === 'object' && Object.keys(m[vendor]).length === 0) { delete m[vendor]; changed = true; }
  }
  return changed;
}

function load() {
  if (memory) return memory;
  memory = {};
  try {
    const raw = appStorage()?.getItem(STORE_KEY);
    if (raw) memory = JSON.parse(raw) ?? {};
  } catch { memory = {}; }
  if (migrate(memory)) save();   // AUDIT SOC D4: once, on the load that found it
  return memory;
}
function save() {
  try { appStorage()?.setItem(STORE_KEY, JSON.stringify(memory ?? {})); } catch { /* no storage */ }
}

/** a SliderIntKey (declared with min/max) reads as an integer
 *  clamped to its range; every other key is a ToggleKey and reads as a
 *  boolean, exactly as before. */
export function isIntKey(def) { return def && typeof def.min === 'number' && typeof def.max === 'number' && !def.float; }
/** a SliderFloatKey (Weapon Widget's speeds and sizes) - `float`
 *  declared, min/max its range, `step` the pane's stepper. */
export function isFloatKey(def) { return def && def.float === true && typeof def.min === 'number' && typeof def.max === 'number'; }
/** a MultipleChoiceKey - `options` is the list, the value its index. */
export function isChoiceKey(def) { return def && Array.isArray(def.options); }
/** a TextKey (Handheld Torches' three key bindings) - a Unity
 *  KeyCode name, `text` declared; the pane captures a key for it. */
export function isTextKey(def) { return def && def.text === true; }
/** a TupleIntKey / TupleFloatKey - `tuple` names the pair's kind,
 *  the value `[first, second]`. */
export function isTupleKey(def) { return def && (def.tuple === 'int' || def.tuple === 'float'); }
/** a ColorKey (DFU's ModSettings.ColorKey - Travel Options has
 *  seventeen) - `color` declared, the value an `#rrggbbaa` string. */
export function isColorKey(def) { return def && def.color === true; }

/** the eight hex digits of a ColorKey, in either of the two
 *  spellings the mod itself uses - `#rrggbbaa` as this store writes it
 *  and `RRGGBBAA` as its own presets write it (modpresets.json:
 *  "D77727FF") - as `[r, g, b, a]` 0..255. Three or six digits are
 *  accepted too and take a full alpha, because a player typing a
 *  colour into the pane types "#c08a3e". Anything unreadable answers
 *  null, and the caller falls back to the declared default. */
export function colorKeyRgba(value) {
  if (Array.isArray(value) && value.length === 4 && value.every((n) => Number.isFinite(n))) {
    return value.map((n) => Math.max(0, Math.min(255, Math.trunc(n))));
  }
  if (typeof value !== 'string') return null;
  let s = value.trim();
  if (s.startsWith('#')) s = s.slice(1);
  if (!/^[0-9a-fA-F]+$/.test(s)) return null;
  if (s.length === 3) s = s.split('').map((c) => c + c).join('') + 'ff';
  else if (s.length === 4) s = s.split('').map((c) => c + c).join('');
  else if (s.length === 6) s += 'ff';
  else if (s.length !== 8) return null;
  return [0, 2, 4, 6].map((i) => parseInt(s.slice(i, i + 2), 16));
}

/** The canonical spelling this store keeps: `#rrggbbaa`, lower case. */
export function colorKeyHex(rgba) {
  const c = colorKeyRgba(rgba);
  if (!c) return null;
  return '#' + c.map((n) => n.toString(16).padStart(2, '0')).join('');
}

function coerce(def, v) {
  if (isColorKey(def)) {
    const hex = colorKeyHex(v);
    return hex ?? def.default;
  }
  if (isTextKey(def)) {
    const t = typeof v === 'string' ? v.trim() : '';
    return t.length ? t : def.default;
  }
  if (isTupleKey(def)) {
    if (!Array.isArray(v) || v.length !== 2) return def.default;
    const pair = v.map((x) => (def.tuple === 'int' ? Math.trunc(Number(x)) : Math.round(Number(x) * 1000) / 1000));
    return pair.every(Number.isFinite) ? Object.freeze(pair) : def.default;
  }
  if (isChoiceKey(def)) {
    const n = Math.trunc(Number(v));
    return Number.isFinite(n) ? Math.max(0, Math.min(def.options.length - 1, n)) : def.default;
  }
  if (isFloatKey(def)) {
    const f = Number(v);
    return Number.isFinite(f) ? Math.max(def.min, Math.min(def.max, Math.round(f * 1000) / 1000)) : def.default;   // on its range, to a thousandth
  }
  if (!isIntKey(def)) return !!v;
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) ? Math.max(def.min, Math.min(def.max, n)) : def.default;
}

/** a read across mods - `ModManager.GetMod(...)` / another mod's
 *  ModSettings - that answers undefined for a mod the port has not
 *  vendored (DFU: the mod is not loaded) instead of throwing. */
export function modSettingIfDeclared(vendor, key) {
  return declaredKey(vendor, key) ? modSetting(vendor, key) : undefined;
}

/** MB-R (Physical Items 0.1.29 -> 0.1.34): A SECTION RENAMED, ITS SAVED VALUES CARRIED ONCE. The mod's own
 *  SettingsLayoutMigration moves a player's file - Enemy Loot into General, Enemy Categories to Enemy drops - and so does
 *  this store on load: a value saved under the old name goes to the new one (a new one already saved wins, as the mod's
 *  Move keeps it), the old is let go, and a file that never held the mod is not grown one. By key prefix. */
export const KEY_RENAMES = Object.freeze([
  Object.freeze({ vendor: 'physical-items', from: 'Enemy Loot.', to: 'General.' }),
  Object.freeze({ vendor: 'physical-items', from: 'Enemy Categories.', to: 'Enemy drops.' }),
]);
/**
 * MODS-ONLINE-2: A DECLARED KEY IS AN OWN KEY. The three doors below
 * read `MOD_SETTINGS[vendor].keys[key]` and treated anything truthy as
 * a declaration - so every name on Object.prototype was one. A read of
 * `toString`, `constructor` or `valueOf` sailed past "is not a declared
 * switch" and answered `undefined` (its `def.default` does not exist)
 * instead of throwing, and a WRITE of one coerced against a function
 * and stored it under the vendor. Nothing in the port asks for those
 * names, which is why it was never seen; a mod id or key that ever
 * comes from data would have found it.
 *
 * The same mistake, made in the lane, is what caught this: the survivor
 * of tools/mutants/modsonline1.json dropped `Object.hasOwn` from
 * onlineForcedModSetting, where `room['toString']` is a FUNCTION and
 * would have been handed back as a forced setting value.
 */
const declaredKey = (vendor, key) =>
  (Object.hasOwn(MOD_SETTINGS, vendor) && Object.hasOwn(MOD_SETTINGS[vendor].keys, key) ? MOD_SETTINGS[vendor].keys[key] : undefined);

/** REALM P0.2: THE VALUE A KEY READS ONLINE WHEN THE ROOM OWNS IT - its room value (onlineLane.js
 *  ONLINE_ROOM_MOD_KEYS), or for a balance mod the room owns whole (ONLINE_WHOLE_MODS) its shipped default - else
 *  undefined. One home for the three readers: modSetting below, the Mods pane's lock and the offline sync's copy. */
export function onlineModSetting(vendor, key, search) {
  const def = declaredKey(vendor, key);
  if (!def || !isRulesetModKey(vendor, key)) return undefined;   // a P key is the player's everywhere
  return coerce(def, modRuleValue(vendor, key, search));   // and a G key the ruleset's, online and off - the shelf is never read for it
}

/** a vendored mod held out of the game until a later patch. Its `Enabled` reads false
 *  whatever a player saved, so no character is asked about it and nothing of it runs; the code and the vendor folder stay. */
export const HELD_MODS = Object.freeze([
  'project-legacy',   // held for a later patch
  'warm-ashes-ships',   // held for a later patch
  'ocean-holes',
  'daggerfall-enemy-expansion',
  'event-grounds',   // held; nothing reaches its switch
  'layered-armor',   // held with the feature it belongs to
  'order-service',   // held; nothing reaches its switch
  'skulduggery',   // held with the feature it belongs to
  'skulduggery-fixer',   // held with the feature it belongs to
  'trespasser',   // held with the feature it belongs to
  'tuo-stud-lore',   // held with the feature it belongs to; nothing reads its lore books
  'context-sensitive-interaction',   // held for a later patch
  'improved-flat-npc-interaction',   // held for a later patch
  'map-hours',   // held for a later patch
  'telescope',   // held for a later patch
  'families-of-daggerfall',   // held for a later patch
  'sprite-sounds',   // held for a later patch
  'lively-cities',   // held for a later patch
  'dramatic-deaths',   // held for a later patch
  'horrible-hordes',   // held for a later patch
  'killer-instincts',   // held for a later patch
  'lousy-lycans',   // held for a later patch
  'vampire-diversity',   // held for a later patch
  'tome-of-battle',   // held for a later patch
  'tome-of-battle-addendum',   // held for a later patch
  'elves-beastfolk',   // held for a later patch
  'sigil-cults',   // held for a later patch; also waits on another held feature
  'basic-wilderness-encounters',   // held for a later patch; also waits on another held feature
  'tail-of-argonia',   // held for a later patch
  'tempered-interiors',   // held for a later patch
  'playable-pianos',   // held for a later patch
  'penwick-papers',   // held for a later patch
  'first-person-lighting',   // held for a later patch
  'come-sail-away',   // held for a later patch
  'unleveled-mobs',   // its ruleset row is off for everyone: a locked switch would offer what does not run
  'orcish-hovel',
  'basic-urban-encounters',
  'chronicle-great-knight',
  'classes-expanded',
  'classes-redone',
  'monster-university',
  'names-of-tamriel',
  'prostitutes-and-lovers',
  'rebalanced-vanilla-quests',
  'red-lantern-guild',
  'thieves-guild-pimps-and-pushers',
  'unleveled-quests',
  'dark-brotherhood-invitation',   // a prompt-only pack: nothing to switch
  'rw-test-line',   // a test storyline, not content
  'tuo-perf',   // the JS client reads none of its keys
]);
/** Held mods whose title is an ordinary word: a patch note may use the word, while the id and every other title stay refused. */
export const HELD_PLAIN_TITLES = Object.freeze([
  'tuo-perf',
]);
let _lifted = false;   // a test's own seam: the held mods' code and tests stay live, so a later patch can lift the hold
/** Lift the hold for a test's duration; returns the restore. Never called by the game. */
export function liftHeldModsForTest() { _lifted = true; return () => { _lifted = false; }; }
export const isModHeld = (vendor) => !_lifted && HELD_MODS.includes(vendor);
// Part of the game, not a player's choice: offline the switch reads on whatever was saved or set, online the room's
// ruleset row decides, no screen draws it, and the credit stays.
export const CORE_MODS = Object.freeze([
  'roads-hazelnut',   // the world's places, roads and ships
  'beautiful-villages',
  'beautiful-cities',
  'cities-overhauled-armourers',
  'guilds-overhauled-dark-brotherhood',
  'guilds-overhauled-knights-of-the-horn',
  'guilds-overhauled-thieves',
  'cities-overhauled-orsinium',
  'locations-overhauled-shedungent',
  'forts-overhauled-woodborne-hall',
  'locations-overhauled-privateers-hold',
  'forts-overhauled-llugwych',
  'village-of-fishguard',
  'world-of-daggerfall',
  'world-events-raiding-parties',
  'detailed-ships',
  'unleveledLoot',   // rules, foes, loot, travel, the bank and the world's systems
  'roleplay-realism-items',
  'physical-items',
  'handheld-torches',
  'roleplay-realism',
  'banks-overhaul',
  'climbing-overhaul',
  'foraging',
  'meanerMonsters',
  'varied-enemy-appearances',
  'pcaao',
  'better-ambience',
  'travel-options',
  'immersive-travel',
  'horse-cart-and-cargo',
  'horse-wagon-speed',
  'remember-transport-mode',
  'iliac-puddle-no-more',
  'adoring-fans',   // quests, books, items, names and places
  'background-fixes',
  'bards-and-balladeers',
  'battle-creatures',
  'book-imports',
  'dungeon-traps',
  'field-alchemical-kit',
  'fishing-framework',
  'free-rein',
  'games-and-gambling',
  'main-quest-definitive',
  'new-canon-locations',
  'potions-iliac-bay',
  'quest-pack-1',
  'random-little-quests',
  'reanimated-animals',
  'rosys-namegen',
  'rosys-residences',
  'rosys-resources',
  'shield-armor-improved',
  'skill-books',
  'soldiers-luxury',
  'temples-and-templar-orders',
  'the-tale-continues',
  'thieves-guild-pimps-and-pushers-items',
  'tuo-oblivion-tear',
  'tuo-shortage',
  'usable-starting-equipment',
  'witch-covens-guide',
  'witch-curses',
]);
export const isModCore = (vendor) => CORE_MODS.includes(vendor);
// the owner's travel law: a land trip picked on the map is always walked, offline as online - the two keys that forked
// one to DFU's fast travel are held on as a core mod's Enabled is (a ship's passage is the only jump the map takes)
export const LAND_TRIP_WALKED_KEYS = Object.freeze({
  'travel-options': Object.freeze(['CautiousTravel.PlayerControlledCautiousTravel', 'StopAtInnsTravel.PlayerControlledInnsTravel']),
});
let _coreLifted = false;   // a test's own seam: a core mod's off arm stays live online, where the room's row may say off
export function liftCoreModsForTest() { _coreLifted = true; return () => { _coreLifted = false; }; }

export function modSetting(vendor, key) {
  const def = declaredKey(vendor, key);
  if (!def) throw new Error(`modSetting: ${vendor}/${key} is not a declared switch`);
  if (key === 'Enabled' && isModHeld(vendor)) return false;   // HELD-MODS
  if (key === 'Enabled' && !_coreLifted && isModCore(vendor) && !isOnlinePage()) return true;
  if (!_coreLifted && LAND_TRIP_WALKED_KEYS[vendor]?.includes(key)) return true;
  const forced = onlineModSetting(vendor, key);   // MODS-ONLINE-2: online, a key the room's ground depends on reads the room's value and the store is not written; REALM P0.2: and a balance mod's every key its shipped default
  if (forced !== undefined) return forced;
  const v = load()[vendor]?.[key];
  return ceilingClamp(vendor, key, v === undefined ? def.default : coerce(def, v));   // the fairness guard: never more than the ruleset's ceiling, less is the player's
}

/**
 * AUDIT PRE-MERGE 0928 S4: A MOD LOADED FOR THE GAME. A mod whose tile says it takes effect when the game (or the world)
 * next loads is loaded or not for the game, as DFU's mods are: the host that builds it reads its switch once, at its
 * mount, and latches the answer here. The mod's other doors - a shelf's row, its keys, an effect's restore - ask the
 * latch, so a switch flipped mid-game reaches none of them before the next load. A vendor no host latched answers
 * undefined, and its door reads the switch as it stands.
 */
const _loadedForGame = new Map();
export function latchModLoaded(vendor, on) { _loadedForGame.set(vendor, !!on); return !!on; }
export const modLatchedOn = (vendor) => _loadedForGame.get(vendor);

/** every key of one vendored mod, resolved - what a mod reads its
 *  ModSettings as, in one object. */
/** the value a player SAVED for a key, raw, or undefined when they never touched it - the keybinding registry's
 *  one-time carry of the mods' old TextKeys (systems/inputActions.js migrateKeyBinds) needs "chose" from "shipped". */
export function storedModSetting(vendor, key) {
  if (!declaredKey(vendor, key)) return undefined;
  return load()[vendor]?.[key];
}

let _settingsMemo = null;   // repeated per-frame readers rebuilt each vendor's full settings object and revalidated every key; memoize until a settings generation or URL context changes.
const _memoVersion = { v: -1, context: '', m: new Map() };

export function modSettingsOf(vendor) {
  const keys = MOD_SETTINGS[vendor]?.keys;
  if (!keys) throw new Error(`modSettingsOf: ${vendor} is not a vendored mod with switches`);
  const context = modSettingsContext();
  if (_settingsMemo === null || _memoVersion.v !== _generation || _memoVersion.context !== context) { _settingsMemo = new Map(); _memoVersion.v = _generation; _memoVersion.context = context; }
  const hit = _settingsMemo.get(vendor);
  if (hit) return hit;
  const out = {};
  for (const k of Object.keys(keys)) out[k] = modSetting(vendor, k);
  Object.freeze(out);
  _settingsMemo.set(vendor, out);
  return out;
}


/** AUDIT 68 S15-eotb-settings-snapshot: DFU's ModSettingsChange, as a
 *  number. Every write moves it, so a reader that holds a resolved copy
 *  (the EOTB camera and body) re-reads when there is something new
 *  rather than never - the same idiom as `morrowindDataGeneration`. */
let _generation = 0;
export const modSettingsGeneration = () => _generation;

/** online settings resolve from the page query; memoize that context too. */
const modSettingsContext = () => { try { return globalThis.location?.search ?? ''; } catch { return ''; } };

export function setModSetting(vendor, key, value) {
  const def = declaredKey(vendor, key);
  if (!def) throw new Error(`setModSetting: ${vendor}/${key} is not a declared switch`);
  const v = coerce(def, value);
  if (isRulesetModKey(vendor, key)) {   // a G key never reaches the shelf - the dev door takes it offline, a built player client is refused
    if (!setModRule(vendor, key, v)) return modSetting(vendor, key);
    _generation++;
    return v;
  }
  const m = load();
  (m[vendor] ??= {})[key] = v;
  for (const r of SWITCH_RESETS) if (r.vendor === vendor && r.key === key) m[vendor][r.stamp] = true;   // DISC20-E: chosen after the reset - kept
  save();
  _generation++;
  return v;
}

/**
 * A DFU ModSettings PRESET, flattened to this store's keys.
 *
 * A mod's presets ship as `{ Values: { Section: { Key: "string" } } }`
 * (ModSettingsData.cs's Preset, every value a string - "True", "142",
 * "1"), and a preset one mod ships FOR ANOTHER mod's settings is the
 * same shape under the other mod's sections. This turns one into the
 * `Section.Key` map this store speaks, each value coerced by the
 * DECLARED key's kind, and drops any key the vendor does not declare
 * rather than inventing a switch. `presetKeys` the other way round, for
 * a caller that wants to know what a preset would touch.
 */
export function flattenModPreset(vendor, values) {
  const keys = MOD_SETTINGS[vendor]?.keys;
  if (!keys || !values || typeof values !== 'object') return Object.freeze({});
  const out = {};
  for (const [section, entries] of Object.entries(values)) {
    if (!entries || typeof entries !== 'object') continue;
    for (const [key, raw] of Object.entries(entries)) {
      const name = `${section}.${key}`;
      const def = keys[name];
      if (!def) continue;
      // DFU writes booleans as "True"/"False"; `coerce`'s boolean arm is
      // `!!v`, which would read the string "False" as on.
      const v = (typeof raw === 'string' && /^(true|false)$/i.test(raw.trim())) ? /^true$/i.test(raw.trim()) : raw;
      out[name] = coerce(def, v);
    }
  }
  return Object.freeze(out);
}

/** For tests: forget everything. */
export function _resetModSettings() { memory = null; _generation++; _loadedForGame.clear(); _resetModRules(); try { appStorage()?.removeItem(STORE_KEY); } catch { /* none */ } }
