// MB-L2 (DIRECTIVE 41): writes vendor/dungeon-traps/rw-palette.json out of the law's own kit table, the shipped
// modsettings sections and the pack's files - one entry per trap kind Raven Wright's Dungeon lane can place by
// hand. Run from the clone root: node tools/dungeonTrapsRwPalette.mjs [--write]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { KIT } from '../src/systems/dungeon/traps/kits.js';
import { KIND } from '../src/systems/dungeon/traps/rules.js';
import { sectionSchema } from '../src/systems/dungeon/traps/settings.js';
import { archiveFiles, soundFile, MIMIC_ARCHIVE, MIMIC_LOW_ARCHIVE, MIMIC_HD_ARCHIVE, MIMIC_SOUNDS } from '../src/systems/dungeon/traps/textures.js';

const PACK = 'vendor/dungeon-traps';
const modsettings = JSON.parse(readFileSync(`${PACK}/modsettings.json`, 'utf8'));
const pack = JSON.parse(readFileSync(`${PACK}/pack.json`, 'utf8'));

// What a hand-placed trap of this kind may be fixed to: Raven Wright's own closed set (docs/rw-palette.md), so
// a boulder's corridor is a `dungeon` thing - the record's own attach block carries its two ends.
const ATTACH = {
  [KIND.Spikes]: ['floor'], [KIND.Arrows]: ['floor', 'wall'], [KIND.Blade]: ['ceiling'],
  [KIND.Crusher]: ['floor', 'ceiling'], [KIND.Boulder]: ['dungeon'], [KIND.Rockfall]: ['floor', 'ceiling'],
  [KIND.Log]: ['ceiling'], [KIND.Glyph]: ['floor'], [KIND.Gas]: ['floor'],
  [KIND.SquareCeiling]: ['room'], [KIND.RectCeiling]: ['room'], [KIND.BearTrap]: ['floor'],
  [KIND.Dart]: ['floor', 'wall'], [KIND.Alarm]: ['floor'], [KIND.Net]: ['floor', 'ceiling'],
  [KIND.FlameJet]: ['floor', 'wall'], [KIND.SpearWall]: ['floor', 'wall'], [KIND.Chest]: ['floor', 'chest'],
  [KIND.ClosingWalls]: ['room'], [KIND.TrappedDoor]: ['door'],
};
/** Where the law applies the kind (the palette's `target`). */
const TARGET = {
  plate: 'a floor point + its normal (the trigger plate)',
  shoot: 'a floor point + a wall point to shoot from',
  swing: 'a ceiling pivot + a swing direction',
  crush: 'a floor point + the ceiling over it',
  rockfall: 'a floor point + the ceiling over it',
  log: 'a ceiling pivot + a swing direction',
  net: 'a floor point + the ceiling over it',
  flame: 'a floor point + a wall point to jet from',
  spear: 'a floor point + a wall point to thrust from',
  runs: "a corridor's two ends + the wire's place along it",
  rooms: "a room's centre, half extents and its doors",
  chests: 'a treasure pile + the floor under it',
  doors: 'an action door',
};

/** The probe a hand-placed trap of this kind still has to pass: the author picks the spot, the law vets it. */
const FIT_NOTE = {
  plate: 'floor.js floorAt - a level 1.6 m plate with head room',
  shoot: 'floor.js findWall - a wall 2.5-9 m away at 1.1 m, not a door',
  swing: 'fits.js bladeSwing - a ceiling with 1.2 m of arm and a 30-55 degree clear swing',
  crush: 'fits.js crusherCeiling - a flat ceiling 2.2-5 m up over the whole platform',
  rockfall: 'fits.js rockfallCeiling - a ceiling 2.4 m+ over the spot and its four Area points',
  log: 'fits.js logSwing - a ceiling 2.3-5 m up with room for a 1.2-2.4 m log to swing 70 degrees each way',
  net: 'fits.js rockfallCeiling - the same ceiling the rockfall asks for',
  flame: 'floor.js findWall - a wall 1.5-4.5 m away at 1.0 m',
  spear: 'floor.js findWall - a wall 1-2.6 m away at 1.05 m',
};
/** The candidates each non-site pass finds for itself; a hand-placed one names the thing directly instead. */
const PASS_NOTE = {
  runs: 'runs.js findRuns - a walled corridor 15 m+ with an escape to the side; the hand-placed record names the corridor by its two ends',
  rooms: 'rooms.js findRooms - a closed room 3-12 m across and 2.4-6 m high with every gap a door; the hand-placed record names the room',
  chests: 'place.js placeChests - a treasure pile with open floor round it; the hand-placed record names the loot pile',
  doors: 'place.js placeDoors - a closed plain action door; the hand-placed record names the door',
};

const mimicFiles = [
  ...archiveFiles(MIMIC_ARCHIVE), ...archiveFiles(MIMIC_LOW_ARCHIVE), ...archiveFiles(MIMIC_HD_ARCHIVE),
  ...Object.values(MIMIC_SOUNDS).map(soundFile),
];

const kits = KIT.map((k) => {
  const entry = {
    id: `dungeon-traps.${k.name.toLowerCase()}`,
    kind: 'trap',
    title: `${k.trigger} (${k.section})`,
    description: k.description,
    law: `src/systems/dungeon/traps/place.js placeTraps -> the ${k.name} row; the Rust twin crates/tuo-stages/src/dungeon_traps/place.rs`,
    hideable: k.hideable,
    disarmSkill: k.disarmSkill,
    triggerSize: k.size,
    attach: ATTACH[k.kind],
    target: k.fit ? TARGET[k.fit] : TARGET[k.pass],
    requires: k.fit ? FIT_NOTE[k.fit] : PASS_NOTE[k.pass],
    settings: sectionSchema(modsettings, k.section),
    assets: [],
  };
  if (k.kind === KIND.Chest) {
    // The mimic is the only kind with art of its own; every other trap is drawn from the dungeon's own stone.
    entry.assets = mimicFiles;
    entry.title = 'trapped chest / mimic (TrappedChests)';
    entry.note = 'The mimic draws archives 2848 / 2851 / 2852 and the three cries; which archive is the MimicTextures setting. Every other kind is built from the dungeon\'s own floor and wall material, so it carries no art of its own.';
  }
  if (k.kind === KIND.Glyph) entry.spells = ['fire', 'frost', 'shock', 'paralysis', 'silence', 'curse', 'blindness', 'teleport'];
  return entry;
});

const palette = {
  format: 'tuo-rw-palette',
  pack: 'dungeon-traps',
  version: pack.version,
  law: 'src/systems/dungeon/traps/place.js placeTraps - one law, two placers: the seed walk over the dungeon\'s markers (placed_by seed) and the hand-placed record (placed_by rw). A hand-placed trap skips pickSites (the author chose the spot) and still asks its kind\'s own fit probe.',
  record: {
    placed_by: 'rw',
    kit: '<id>',
    at: '[x, y, z] (the dungeon frame the rw- runtime resolves to scene units = metres)',
    rot: 'number optional (degrees about up; the kinds that need a direction take it from their own probe when this is left out)',
    attach: 'one of the kit\'s attach words, with the thing it attaches to: { to: "door", id } / { to: "room", center, half } / { to: "dungeon", from, to } (a boulder run: its two ends) / { to: "chest", id }',
    seed: 'int optional - the trap\'s own seed; left out, the rw- runtime draws it from the dungeon seed and the record\'s index so the hand-placed dungeon still replays',
    settings: '{ per the kit\'s settings schema } optional - each key overrides the player\'s setting for this one trap',
  },
  sounds: Object.values(MIMIC_SOUNDS).map(soundFile),
  kits,
};

const path = `${PACK}/rw-palette.json`;
const text = JSON.stringify(palette, null, 1) + '\n';
if (process.argv.includes('--write')) {
  writeFileSync(path, text);
  console.log(`wrote ${path} (${kits.length} kits, ${mimicFiles.length} mimic files)`);
} else {
  const same = existsSync(path) && readFileSync(path, 'utf8') === text;
  console.log(same ? `${path} is up to date` : `${path} would change (run with --write)`);
  if (!same) process.exitCode = 1;
}
