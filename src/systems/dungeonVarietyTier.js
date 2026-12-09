// MB-W: Dungeon Variety's pictures through the texture door. The mod swaps a mesh material's _MainTex
// after the dungeon is laid (OnDungeonEntered walks every renderer); the port's dungeon draws a material through
// texRemap -> uploadRecord(renderedArchive, record) -> decodedTexture, so the same swap is a CONTEXTUAL VENDOR TIER:
// for the dungeon being entered, every (rendered archive, record) a rule of its type can reach under the canonical
// reset registers as a vendored entry whose picture is the bundle's, behind the pack's switch; the set leaves with
// the dungeon (one owner's entries removed, every other vendor's kept), so the next dungeon's type registers its own.
import { addVendorTextures, removeVendorTextures } from './textureReplacement.js';
import { applyTextureTable, DEFAULT_TEXTURE_TABLE } from '../world/dungeon/dungeonTextures.js';
import { dungeonVarietyProfile, dungeonVarietyKey, dungeonVarietyOn, DUNGEON_VARIETY_VENDOR } from '../world/dungeon/dungeonVariety.js';
import { dungeonVarietyRules, dungeonVarietyPicture, dungeonVarietyTypeEnabled } from './dungeonVarietyPack.js';

/** The entries' fileName prefix - what names them this tier's at removal. */
export const TIER_PREFIX = `${DUNGEON_VARIETY_VENDOR}/`;

/**
 * The entries a dungeon of `typeName` registers: for every base archive the type's rules target, the archive the
 * table renders it as (applyTextureTable - the exit door's 74 shifts by the climate base), and for every record a
 * rule names at that (base, rendered) pair the key the resolution law answers (first match in file order, so two
 * rules on one pair resolve as the mod resolves them). One entry per (rendered archive, record); `has` is the
 * bundle's word on a key (every key, as shipped).
 * @returns {{ archive: number, record: number, base: number, key: string }[]} sorted by archive then record
 */
export function dungeonVarietyTierEntries(rules, typeName, table = DEFAULT_TEXTURE_TABLE, climateBaseType = 0, has = undefined) {
  const bases = new Set();
  const recordsOf = new Map();   // base -> Set(record)
  for (const r of rules) {
    if (!r.enabled || !r.target || !r.assetKey) continue;
    if (r.target.assetType && r.target.assetType !== 'Texture') continue;
    if (!r.conditions.some((c) => c?.type === 'DungeonType' && (c.values.length ? c.values.includes(typeName) : c.value === typeName))) continue;
    for (const base of r.target.archives) {
      bases.add(base);
      if (!recordsOf.has(base)) recordsOf.set(base, new Set());
      for (const i of r.target.indices) recordsOf.get(base).add(i);
    }
  }
  const out = new Map();
  for (const base of [...bases].sort((a, b) => a - b)) {
    const rendered = applyTextureTable(base, table, climateBaseType);
    for (const record of [...recordsOf.get(base)].sort((a, b) => a - b)) {
      const k = `${rendered}_${record}`;
      if (out.has(k)) continue;   // two bases rendering as one archive: the lower base's rule is what the mesh asks first
      const key = dungeonVarietyKey(rules, typeName, base, record, rendered, record, has);
      if (key) out.set(k, { archive: rendered, record, base, key });
    }
  }
  return [...out.values()].sort((a, b) => a.archive - b.archive || a.record - b.record);
}

let _installed = 0;
let _type = null;
const isMine = (e) => typeof e?.fileName === 'string' && e.fileName.startsWith(TIER_PREFIX);

/**
 * The dungeon being entered registers its type's set (or the set a hand-placed RW record names - one law, two
 * placers); nothing under a disabled profile, and whatever the last dungeon registered leaves first. Answers how many
 * entries stand. `rules`/`picture` default to the pack's lazy reads.
 */
export async function installDungeonVarietyTier(dfLocation, climateBaseType = 0, { rules = null, picture = dungeonVarietyPicture, typeEnabled = dungeonVarietyTypeEnabled, has = undefined } = {}) {
  clearDungeonVarietyTier();
  const placed = dfLocation?.dungeonVariety ?? null;
  const p = dungeonVarietyProfile({ dungeonType: dfLocation?.mapTableData?.dungeonType, mapId: dfLocation?.mapTableData?.mapId ?? 0, typeEnabled, placed });
  if (!p.enabled) return 0;
  const all = rules ?? await dungeonVarietyRules();
  const entries = dungeonVarietyTierEntries(all, p.name, DEFAULT_TEXTURE_TABLE, climateBaseType, has);
  const name = p.name;
  const gate = () => dungeonVarietyOn() && typeEnabled(name) !== false;
  _type = name;
  _installed = addVendorTextures(entries.map((e) => ({
    archive: e.archive, record: e.record, frame: 0, fileName: `${TIER_PREFIX}${e.key}`, gate,
    build: () => picture(e.key),   // the bundle's texel, top-down like a PNG - never a file (WD2's derived arm)
  })));
  return _installed;
}

/** The set leaves with the dungeon; every other vendor's entries stay. */
export function clearDungeonVarietyTier() {
  const n = removeVendorTextures(isMine);
  _installed = 0; _type = null;
  return n;
}
export const dungeonVarietyTierCount = () => _installed;
export const dungeonVarietyTierType = () => _type;
