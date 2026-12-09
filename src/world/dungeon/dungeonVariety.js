// DAGGERFALL DUNGEON VARIETY 1.3 (demifiend000, Nexus 1341) - the rule law off
// the mod's DLL (vendor/dungeon-variety/il/DaggerfallDungeonVariety.il.txt, ContextualDungeonTexturesMod) and its
// Generated/replacement_rules.json. What the C# does, in order:
//   - a PROFILE per DungeonTypes value but NoDungeon (BuildDefaultDungeonProfiles: prefix = the type name lower-cased,
//     letters and digits only; Enabled from modsettings "Dungeon Types"/<Type>, every type on as shipped);
//   - OnDungeonSet: a main-story dungeon is left alone (IsMainStoryDungeon); for a dungeon whose profile is on the
//     texture table is RESET to DFU's default table (ApplyCanonicalDungeonTexturePolicy -> ResetDungeonTextureTable),
//     so the classic per-dungeon archive draw no longer applies - base and rendered archives coincide for the six slots
//     and the exit door still shifts by the climate base;
//   - OnDungeonEntered: every mesh material's (archive, record) is read back (MaterialReader.ReverseTextureKey; the
//     material's name "TEXTURE.nnn [Index=n]" when the mesh keeps no key), the rendered archive is the table applied to
//     it, and TryResolveRuleReplacement walks the rules IN FILE ORDER: the first Enabled rule whose Target lists match
//     (an empty list matches anything; AssetType "Texture", Provider "DaggerfallArchive") and whose Conditions all hold
//     (DungeonType Equals/In/NotEquals/NotIn against the type's name; InteriorExterior against "DungeonInterior"; any
//     other condition type fails the rule) names the bundle texture by AssetKey, lower-cased, that replaces _MainTex -
//     when the bundle carries it (DiscoverReplacementTextures keys every bundled picture by its lower-cased name);
//   - billboards walk the same rules as ("Billboard", "DaggerfallFlat") with rendered = base; the shipped rules carry no
//     Billboard target, so no flat is touched.
// Priority is read into the rule and never consulted; the material maps (normal/height/gloss from the DLL's embedded
// zip) ship off and are not carried. Numbers here are the mod's own (the DFU default table it resets to), not tunables.

import { DEFAULT_TEXTURE_TABLE, isMainStoryDungeon } from './dungeonTextures.js';
import { DUNGEON_TYPES } from '../../formats/mapsFile.js';
import { RW_PALETTE_FORMAT } from '../../systems/packRwPalette.js';   // the one palette format

export const DUNGEON_VARIETY_VENDOR = 'dungeon-variety';
export const RULES_SCHEMA = 'ConditionalReplacementRules';
export const RULES_VERSION = 1;
/** The settings section the per-type toggles sit in (modsettings.json), as LoadPublicDungeonTypeSettings reads them. */
export const TYPES_SECTION = 'Dungeon Types';

const DUNGEON_TYPE_NAMES = Object.freeze(Object.fromEntries(Object.entries(DUNGEON_TYPES).map(([k, v]) => [v, k])));
/** DungeonTypes.ToString(): the enum member's name for a MapTableData dungeonType value; null for a value no member has. */
export const dungeonTypeName = (dungeonType) => DUNGEON_TYPE_NAMES[dungeonType] ?? null;

/** NormalizePrefix: letters and digits only, lower-cased; null when nothing is left. */
export function normalizePrefix(name) {
  const s = String(name ?? '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  return s.length ? s : null;
}

/** BuildAssetKey - the per-target key of the mod's own coverage count (`{prefix}_{archive:000}_{index}`), not a texture's name. */
export const buildAssetKey = (prefix, archive, index) => `${String(prefix).toLowerCase()}_${String(archive).padStart(3, '0')}_${index}`;

const intList = (v) => (Array.isArray(v) ? v.filter((x) => Number.isInteger(x)) : []);
const strList = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
const str = (v) => (typeof v === 'string' ? v : '');

/**
 * The rules document read: `{ version, schema, rules, refused }` - a rule with no Target or no Replacement is kept as
 * the C# keeps it (it can match nothing / replace nothing) but counted under `refused`; the key is lower-cased once,
 * as the lookup lower-cases it.
 */
export function readReplacementRules(json) {
  const o = json && typeof json === 'object' ? json : {};
  const rules = [];
  let refused = 0;
  for (const r of Array.isArray(o.Rules) ? o.Rules : []) {
    if (!r || typeof r !== 'object') { refused++; continue; }
    const t = r.Target && typeof r.Target === 'object' ? r.Target : null;
    const rep = r.Replacement && typeof r.Replacement === 'object' ? r.Replacement : null;
    if (!t || !rep) refused++;
    rules.push(Object.freeze({
      id: str(r.Id), enabled: r.Enabled !== false, priority: Number.isInteger(r.Priority) ? r.Priority : 0,
      target: t ? Object.freeze({
        assetType: str(t.AssetType), provider: str(t.Provider),
        archives: Object.freeze(intList(t.Archives)), indices: Object.freeze(intList(t.Indices)),
        renderedArchives: Object.freeze(intList(t.RenderedArchives)), renderedIndices: Object.freeze(intList(t.RenderedIndices)),
      }) : null,
      conditions: Object.freeze((Array.isArray(r.Conditions) ? r.Conditions : []).map((c) => (c && typeof c === 'object'
        ? Object.freeze({ type: str(c.Type), operator: str(c.Operator), value: str(c.Value), values: Object.freeze(strList(c.Values)) })
        : null))),
      assetKey: rep && typeof rep.AssetKey === 'string' && rep.AssetKey ? rep.AssetKey.toLowerCase() : null,
      replacementType: rep ? str(rep.AssetType) : '', replacementProvider: rep ? str(rep.Provider) : '',
    }));
  }
  return { version: Number.isInteger(o.Version) ? o.Version : null, schema: str(o.Schema), rules: Object.freeze(rules), refused };
}

/** DoesRuleTargetMatch: a type or provider the target names must equal the ask's; each list, when it has members, must hold the ask's number. */
export function ruleTargetMatches(target, assetType, provider, archive, index, renderedArchive, renderedIndex) {
  if (!target) return false;
  if (target.assetType && target.assetType !== assetType) return false;
  if (target.provider && target.provider !== provider) return false;
  if (target.archives.length && !target.archives.includes(archive)) return false;
  if (target.indices.length && !target.indices.includes(index)) return false;
  if (target.renderedArchives.length && !target.renderedArchives.includes(renderedArchive)) return false;
  if (target.renderedIndices.length && !target.renderedIndices.includes(renderedIndex)) return false;
  return true;
}

/** EvaluateStringCondition: Values (when any) hold the value, else Value equals it; Equals/In say so, NotEquals/NotIn say the opposite, any other operator is false. */
export function evaluateStringCondition(value, cond) {
  const op = cond.operator || 'Equals';
  const matched = cond.values.length ? cond.values.includes(value) : cond.value === value;
  if (op === 'Equals' || op === 'In') return matched;
  if (op === 'NotEquals' || op === 'NotIn') return !matched;
  return false;
}

/** DoRuleConditionsMatch: no conditions is a match; a null or typeless condition is skipped; an unsupported type fails the rule. */
export function ruleConditionsMatch(conditions, dungeonTypeName) {
  for (const c of conditions) {
    if (!c || !c.type) continue;
    if (c.type === 'DungeonType') { if (!evaluateStringCondition(dungeonTypeName, c)) return false; continue; }
    if (c.type === 'InteriorExterior') { if (!evaluateStringCondition('DungeonInterior', c)) return false; continue; }
    return false;
  }
  return true;
}

/**
 * TryResolveRuleReplacement: the first enabled rule in file order whose target and conditions hold and whose key the
 * bundle carries (`has`) answers its lower-cased key; null otherwise.
 */
export function resolveReplacement(rules, dungeonTypeName, assetType, provider, archive, index, renderedArchive, renderedIndex, has = () => true) {
  for (const r of rules) {
    if (!r.enabled) continue;
    if (!ruleTargetMatches(r.target, assetType, provider, archive, index, renderedArchive, renderedIndex)) continue;
    if (!ruleConditionsMatch(r.conditions, dungeonTypeName)) continue;
    if (!r.assetKey || !has(r.assetKey)) continue;
    return r.assetKey;
  }
  return null;
}
/** A mesh material's picture (TryResolveReplacement). */
export const dungeonVarietyKey = (rules, typeName, archive, record, renderedArchive, renderedRecord, has) => resolveReplacement(rules, typeName, 'Texture', 'DaggerfallArchive', archive, record, renderedArchive, renderedRecord, has);
/** A billboard's picture (ReplaceDungeonBillboards: rendered is the flat's own archive and record). */
export const dungeonVarietyFlatKey = (rules, typeName, archive, record, has) => resolveReplacement(rules, typeName, 'Billboard', 'DaggerfallFlat', archive, record, archive, record, has);

let _gate = () => false;
let _typeEnabled = () => true;
/** The host's word on the pack (its switch, read live) and on each type's toggle: the law answers nothing while the pack is off. */
export function setDungeonVarietyGate(fn, typeEnabled = () => true) {
  _gate = typeof fn === 'function' ? fn : () => false;
  _typeEnabled = typeof typeEnabled === 'function' ? typeEnabled : () => true;
}
export const dungeonVarietyOn = () => _gate() === true;

/** the palette entry id of a type's set (`dungeon-variety.<prefix>`), and the type a hand-placed set names. */
export const RW_KIT_PREFIX = 'dungeon-variety.';
export const setKitId = (typeName) => `${RW_KIT_PREFIX}${normalizePrefix(typeName)}`;
/** The DungeonTypes name a hand-placed record's kit stands for (`dungeon-variety.<prefix>`, or the bare prefix); null for none. */
export function placedSetType(placed) {
  const kit = typeof placed === 'string' ? placed : placed?.kit;
  if (typeof kit !== 'string') return null;
  const prefix = normalizePrefix(kit.startsWith(RW_KIT_PREFIX) ? kit.slice(RW_KIT_PREFIX.length) : kit);
  const t = Object.keys(DUNGEON_TYPES).find((k) => k !== 'NoDungeon' && normalizePrefix(k) === prefix);
  return t ?? null;
}

/**
 * The profile a dungeon falls under - ONE LAW, TWO PLACERS: the procedural placer is the location's dungeon type; a
 * hand-placed record (`placed`, Raven Wright's `{ placed_by: 'rw', kit: 'dungeon-variety.<set>' }` on a handcrafted
 * dungeon) names the set outright and stands in for the type. On when the pack is on, the dungeon is not main story,
 * the type (or the placed set) has a name and its toggle is on (`typeEnabled(name)`, the host's, every type on as the
 * mod ships); `prefix` is the type's lower-cased name, `placed` whether a record named it.
 */
export function dungeonVarietyProfile({ dungeonType, mapId, typeEnabled = _typeEnabled, placed = null } = {}) {
  const placedType = placedSetType(placed);
  const name = placedType ?? dungeonTypeName(dungeonType);
  const out = { enabled: false, name, prefix: normalizePrefix(name), placed: placedType != null };
  if (!dungeonVarietyOn() || name == null || (placedType == null && dungeonType === DUNGEON_TYPES.NoDungeon)) return out;
  if (isMainStoryDungeon(mapId)) return out;
  return { ...out, enabled: typeEnabled(name) !== false };
}

/** ApplyCanonicalDungeonTexturePolicy: the DFU default table for a dungeon under an enabled profile, else null (the classic draw stands). */
export function dungeonVarietyTextureTable(dfLocation, { typeEnabled, placed = dfLocation?.dungeonVariety ?? null } = {}) {
  const p = dungeonVarietyProfile({ dungeonType: dfLocation?.mapTableData?.dungeonType, mapId: dfLocation?.mapTableData?.mapId ?? 0, typeEnabled, placed });
  return p.enabled ? DEFAULT_TEXTURE_TABLE.slice() : null;
}

export { RW_PALETTE_FORMAT };
/**
 * the palette Raven Wright places from - one entry per texture SET (a dungeon type's rules), its pictures
 * named inside the vendored bundle (`<bundle>#<key>`), the rule row it instantiates. `rwPalette(doc, version)` over
 * the rules document is `vendor/dungeon-variety/rw-palette.json` (tools/mbwRwPalette.mjs, test-pinned equal).
 */
export function rwPalette(doc, version = '1.3') {
  const bundle = `vendor/${DUNGEON_VARIETY_VENDOR}/daggerfall dungeon variety.dfmod`;
  const sets = new Map();
  for (const r of doc.rules) {
    const type = r.conditions.find((c) => c?.type === 'DungeonType')?.value;
    if (!type || !r.assetKey) continue;
    if (!sets.has(type)) sets.set(type, { keys: [], live: 0 });
    const s = sets.get(type);
    s.keys.push(r.assetKey);
    if (r.target && r.target.archives[0] === r.target.renderedArchives[0]) s.live++;
  }
  const kits = [...sets.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([type, s]) => ({
    id: setKitId(type), kind: 'texture-set', title: `${type} dungeon set (${s.keys.length} pictures, ${s.live} reachable under the canonical reset)`,
    law: `dungeonVariety.js resolveReplacement (DungeonType Equals ${type}) after dungeonVarietyTextureTable's reset`,
    assets: s.keys.map((k) => `${bundle}#${k}`), target: 'a whole handcrafted dungeon: every mesh material whose base/rendered archive and record a rule of the set names', settings: {},
  }));
  return {
    format: RW_PALETTE_FORMAT, pack: DUNGEON_VARIETY_VENDOR, version, law: 'src/world/dungeon/dungeonVariety.js dungeonVarietyProfile (placed) + resolveReplacement',
    record: { placed_by: 'rw', kit: '<id>', scope: 'dungeon (the RW dungeon file\'s own record; dfLocation.dungeonVariety at the layout)', settings: '{}' },
    bundle, kits,
  };
}
