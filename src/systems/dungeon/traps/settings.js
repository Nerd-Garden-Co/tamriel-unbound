// Dungeon Traps 1.2.1 (GoatBoy-11) - modsettings.json and DungeonTrapsMod.ApplySettings: the Traps section, the
// twenty kinds' sections (Enabled, MaxPerDungeon), the Glyphs spells and the TrappedChests extras, each read with its
// default and clamp. A missing key reads its default, as the mod's Read<T> swallows the throw.
import { KIND_COUNT, ENEMIES_NEVER, ENEMIES_NEAR_PLAYER, ENEMIES_ALWAYS } from './rules.js';
import { modSettingIfDeclared } from '../../modSettings.js';

export const SECTION = 'Traps';
/** Settings section of each kind, indexed by TrapKind. */
export const KIND_SECTIONS = Object.freeze(['Spikes', 'Arrows', 'Blades', 'Crushers', 'Boulders', 'Rockfall', 'Logs', 'Glyphs', 'GasVents',
  'SquareCeilings', 'RectCeilings', 'BearTraps', 'PoisonDarts', 'AlarmPlates', 'Nets', 'FlameJets', 'SpearWalls', 'TrappedChests', 'ClosingWalls', 'TrappedDoors']);
export const DEFAULT_MAX = Object.freeze([10, 8, 4, 2, 1, 4, 3, 4, 4, 1, 1, 4, 4, 3, 3, 3, 3, 3, 1, 3]);
/** Glyph spells beyond the original four (Glyphs section): silence, curse, blindness, teleport. */
export const GLYPH_SPELL_KEYS = Object.freeze(['Silence', 'Curse', 'Blindness', 'Teleport']);
export const MIMIC_TEXTURE_NAMES = Object.freeze(['low', 'standard', 'HD']);
export const ENEMY_TRIGGER_NAMES = Object.freeze(['never', 'near the player', 'always']);

const clampInt = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.trunc(v)));
const readInt = (read, section, key, fallback) => { const v = read?.(section, key); return Number.isFinite(Number(v)) && v !== null && v !== undefined && v !== '' ? Math.trunc(Number(v)) : fallback; };
const readBool = (read, section, key, fallback) => { const v = read?.(section, key); return typeof v === 'boolean' ? v : fallback; };

/** ApplySettings over a `read(section, key)` (undefined = not set): the live settings the law takes. */
export function readTrapSettings(read = () => undefined) {
  const enabled = [], maxPerDungeon = [];
  for (let k = 0; k < KIND_COUNT; k++) {
    enabled.push(readBool(read, KIND_SECTIONS[k], 'Enabled', true));
    maxPerDungeon.push(clampInt(readInt(read, KIND_SECTIONS[k], 'MaxPerDungeon', DEFAULT_MAX[k]), 0, 30));
  }
  return {
    densityPercent: clampInt(readInt(read, SECTION, 'Density', 30), 0, 100),
    damagePercent: clampInt(readInt(read, SECTION, 'Damage', 100), 25, 300),
    hiddenTraps: readBool(read, SECTION, 'HiddenTraps', true),
    ceilingSeconds: clampInt(readInt(read, SECTION, 'CeilingSeconds', 15), 5, 60),
    enemyTriggers: clampInt(readInt(read, SECTION, 'EnemyTriggers', ENEMIES_NEAR_PLAYER), ENEMIES_NEVER, ENEMIES_ALWAYS),
    enemiesHurt: readBool(read, SECTION, 'EnemiesHurt', true),
    followersTrigger: readBool(read, SECTION, 'FollowersTrigger', false),
    followersHurt: readBool(read, SECTION, 'FollowersHurt', true),
    enabled, maxPerDungeon,
    glyphSpells: GLYPH_SPELL_KEYS.map((key) => readBool(read, 'Glyphs', key, true)),
    mimicPercent: clampInt(readInt(read, 'TrappedChests', 'MimicPercent', 35), 0, 100),
    mimicVanillaSounds: readInt(read, 'TrappedChests', 'MimicSounds', 0) === 1,
    mimicTextures: clampInt(readInt(read, 'TrappedChests', 'MimicTextures', 1), 0, 2),
  };
}

export const DEFAULT_SETTINGS = Object.freeze(readTrapSettings());

/** The mod's settings log line (ApplySettings), the report of what the law was handed. */
export function settingsLine(s) {
  let kinds = '';
  for (let k = 0; k < KIND_COUNT; k++) kinds += `, ${KIND_SECTIONS[k].toLowerCase()} ${s.enabled[k] ? `up to ${s.maxPerDungeon[k]}` : 'off'}`;
  for (let g = 0; g < GLYPH_SPELL_KEYS.length; g++) if (!s.glyphSpells[g]) kinds += `, no ${GLYPH_SPELL_KEYS[g].toLowerCase()} glyphs`;
  kinds += `, mimics ${s.mimicPercent}% of chests (${s.mimicVanillaSounds ? 'vanilla sounds' : 'mimic voice'}, ${MIMIC_TEXTURE_NAMES[s.mimicTextures]} textures)`;
  return `Settings: density ${s.densityPercent}%, damage ${s.damagePercent}%, hidden traps ${s.hiddenTraps}, enemies set off traps ${ENEMY_TRIGGER_NAMES[s.enemyTriggers]}, enemies hurt ${s.enemiesHurt}, followers set off traps ${s.followersTrigger}, followers hurt ${s.followersHurt}${kinds} (from the next dungeon on).`;
}

/** MODSET-3: a `read` over the mod-settings store - every trap rule is a G row `mods.dungeon-traps.<Section>.<Key>`
 *  the ruleset carries (the server online, the dev door offline), the mimic's cries and sprites the player's; the stage's
 *  twin is tuo-stages dungeon_traps::settings::Ruleset. */
export const storeReader = () => (section, key) => modSettingIfDeclared('dungeon-traps', `${section}.${key}`);

/** A `read` over the shipped modsettings.json's Keys (section -> key -> Value): the defaults the mod ships. */
export function readerOf(modsettings) {
  const sections = new Map((modsettings?.Sections ?? []).map((s) => [s.Name, new Map((s.Keys ?? []).map((k) => [k.Name, k.Value]))]));
  return (section, key) => sections.get(section)?.get(key);
}

/** The settings schema a palette entry carries, in Raven Wright's types (docs/rw-palette.md): every key of a
 *  section as { type, min, max, default, options }. */
export function sectionSchema(modsettings, name) {
  const section = (modsettings?.Sections ?? []).find((s) => s.Name === name);
  const out = {};
  for (const k of section?.Keys ?? []) {
    if (Array.isArray(k.Options)) out[k.Name] = { type: 'enum', options: k.Options, default: k.Value };
    else if (typeof k.Value === 'boolean') out[k.Name] = { type: 'bool', default: k.Value };
    else out[k.Name] = { type: 'int', min: k.Min, max: k.Max, default: k.Value };
  }
  return out;
}
