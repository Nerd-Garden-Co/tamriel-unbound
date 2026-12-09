// MB-W: the host half of Dungeon Variety - the vendored pack's switch on the law's gate, its rules read
// once when first asked, and the bundle (vendor/dungeon-variety/daggerfall dungeon variety.dfmod, shipped as-is) opened
// the first time a dungeon under an enabled profile asks for a picture, in the bundle client's worker; every picture
// is the mod's own texel, decoded once and kept. The per-type toggles the mod ships (modsettings.json, all on) are
// read as the pack's own settings where a stored one exists, else on.
import { openUnityBundle } from '../formats/unity/unityBundleClient.js';
import { PACK_VENDORS, modSetting, isModHeld } from './modSettings.js';
import { DUNGEON_VARIETY_VENDOR, readReplacementRules, dungeonVarietyKey, dungeonVarietyFlatKey, setDungeonVarietyGate } from '../world/dungeon/dungeonVariety.js';

const IN_BROWSER = typeof window !== 'undefined' && !!import.meta.env;   // a test's fake window has no Vite - the globs are the bundler's alone
const RULES_FILES = IN_BROWSER ? import.meta.glob('../../vendor/dungeon-variety/Generated/replacement_rules.json', { import: 'default' }) : {};
const BUNDLE_FILES = IN_BROWSER ? import.meta.glob('../../vendor/dungeon-variety/*.dfmod', { eager: true, query: '?url', import: 'default' }) : {};

const packOn = () => PACK_VENDORS.includes(DUNGEON_VARIETY_VENDOR) && !isModHeld(DUNGEON_VARIETY_VENDOR) && modSetting(DUNGEON_VARIETY_VENDOR, 'Enabled') === true;
/** A type's toggle: the pack's stored setting of that name when one exists, else on (the mod ships every type on). */
export const dungeonVarietyTypeEnabled = (typeName) => { try { return modSetting(DUNGEON_VARIETY_VENDOR, typeName) !== false; } catch { return true; } };

let _rules = null;
let _bundle = null;
let _bundleUrl = null;
let _pictures = new Map();
let _open = openUnityBundle;
let _fetch = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.blob(); };

/** One call per boot: the pack's switch on the law's gate. */
export function installDungeonVariety({ on = packOn, typeEnabled = dungeonVarietyTypeEnabled, open = openUnityBundle, fetchBlob = _fetch, bundleUrl = Object.values(BUNDLE_FILES)[0] ?? null } = {}) {
  setDungeonVarietyGate(on, typeEnabled);
  _open = open; _fetch = fetchBlob; _bundleUrl = bundleUrl;
  _rules = null; _bundle = null; _pictures = new Map();
}

/** The rules, read once (the vendored JSON is a lazy chunk - 2 MB nobody pays for until a dungeon asks). */
export async function dungeonVarietyRules(files = RULES_FILES) {
  if (!_rules) {
    const load = Object.values(files)[0];
    _rules = load ? load().then((json) => readReplacementRules(json).rules).catch((e) => { console.warn('[dungeonVariety] the rules did not load:', e?.message ?? e); return []; }) : Promise.resolve([]);
  }
  return _rules;
}

/** The bundle, opened once from the served file; null when it will not open (the classic art draws). */
async function bundle() {
  if (!_bundle) {
    const url = _bundleUrl;
    _bundle = url ? _fetch(url).then((blob) => _open(blob)).catch((e) => { console.warn('[dungeonVariety] the bundle did not open:', e?.message ?? e); return null; }) : Promise.resolve(null);
  }
  return _bundle;
}

/** The mod's picture for a key (`{ width, height, data }`), decoded once; null for a key the bundle has not got. */
export async function dungeonVarietyPicture(key) {
  const k = String(key).toLowerCase();
  if (!_pictures.has(k)) {
    _pictures.set(k, bundle().then((b) => (b ? b.rgba(k) : null)).catch((e) => { console.warn(`[dungeonVariety] ${k} would not decode:`, e?.message ?? e); return null; }));
  }
  return _pictures.get(k);
}

/** A mesh material's replacement in one ask: the key the rules name for this dungeon type, and its picture. */
export async function dungeonVarietyTexture(typeName, archive, record, renderedArchive, renderedRecord) {
  const key = dungeonVarietyKey(await dungeonVarietyRules(), typeName, archive, record, renderedArchive, renderedRecord);
  if (!key) return null;
  const picture = await dungeonVarietyPicture(key);
  return picture ? { key, picture } : null;
}
/** A flat's, by the same rules (none as shipped). */
export async function dungeonVarietyFlat(typeName, archive, record) {
  const key = dungeonVarietyFlatKey(await dungeonVarietyRules(), typeName, archive, record);
  if (!key) return null;
  const picture = await dungeonVarietyPicture(key);
  return picture ? { key, picture } : null;
}

export function _resetDungeonVarietyForTests() { setDungeonVarietyGate(() => false); _rules = null; _bundle = null; _bundleUrl = null; _pictures = new Map(); _open = openUnityBundle; }
