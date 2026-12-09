// THE REGISTRATION DOOR. A vendor pack declares itself in `vendor/<pack>/pack.json` and the
// game reads that at boot: the vendor's switch (modSettings.js), its Features row (features.js), its credit (ui/
// credits.js) and its quest lists (scenes/quest/questData.js) come from the manifest, so a pack deployed by Raven
// Wright needs no hand-typed code line. A vendor that already has a hand-written row keeps it; its pack.json is read
// for the credit and the registry only. The same reader refuses the same manifests the tool refuses
// (scripts/release/pack_manifest.py twins PACK_KINDS and the rules below).

export const PACK_FORMAT = 'tuo-pack';
export const PACK_KINDS = Object.freeze(['world', 'quests', 'questlines', 'models', 'textures', 'voice', 'sound', 'data']);
/** The Features group a kind's row sits in; a `data` pack names its own with `group` (MB-0: books and names read as world, classes and BIOGs as character). */
export const PACK_GROUPS = Object.freeze({ world: 'world', quests: 'world', questlines: 'world', models: 'world', textures: 'sight', voice: 'sound', sound: 'sound', data: 'world' });
/** features.js GROUP_ORDER, twinned here so the reader needs no import of the table it feeds (pinned equal). */
export const PACK_GROUP_NAMES = Object.freeze(['sight', 'interface', 'sound', 'world', 'loot', 'combat', 'character']);
const NAME = /^[a-z0-9][a-z0-9-]{0,63}$/;

const IN_BROWSER = typeof window !== 'undefined' && !!import.meta.env;   // a test's fake window has no Vite - the glob is the bundler's alone
const PACK_FILES = IN_BROWSER
  ? import.meta.glob('../../vendor/*/pack.json', { eager: true, import: 'default' })
  : {};

const str = (v) => typeof v === 'string' && v.trim() ? v.trim() : null;

/**
 * Read one manifest against the contract; `folder` is the vendor directory it sits in. Answers the normalized
 * definition and every problem found - a manifest with any problem declares nothing.
 * @param {any} json @param {string} folder
 * @returns {{ ok: boolean, def: any, problems: string[] }}
 */
export function readPackManifest(json, folder) {
  const problems = [];
  const o = json && typeof json === 'object' && !Array.isArray(json) ? json : null;
  if (!o) return { ok: false, def: null, problems: ['pack.json is not an object'] };
  if (o.format !== PACK_FORMAT) problems.push(`format must be "${PACK_FORMAT}"`);
  const name = str(o.name);
  if (!name || !NAME.test(name)) problems.push('name must be lower-case letters, digits and dashes');
  else if (name !== folder) problems.push(`name "${name}" is not the folder "${folder}"`);
  if (!PACK_KINDS.includes(o.kind)) problems.push(`kind must be one of ${PACK_KINDS.join(', ')}`);
  for (const k of ['version', 'author', 'licence']) if (!str(o[k])) problems.push(`${k} is required`);
  const sw = o.switch == null ? {} : o.switch;
  const links = { excludes: [], requires: [] };
  if (typeof sw !== 'object' || Array.isArray(sw)) problems.push('switch must be an object');
  else {
    if (sw.default !== undefined && typeof sw.default !== 'boolean') problems.push('switch.default must be true or false');
    for (const k of ['excludes', 'requires']) {
      if (sw[k] === undefined) continue;
      if (!Array.isArray(sw[k]) || !sw[k].every((v) => typeof v === 'string' && NAME.test(v))) problems.push(`switch.${k} must be a list of pack names`);
      else if (sw[k].includes(name)) problems.push(`switch.${k} names the pack itself`);
      else links[k] = [...new Set(sw[k])];
    }
  }
  if (o.adult !== undefined && typeof o.adult !== 'boolean') problems.push('adult must be true or false');
  if (o.group !== undefined && !PACK_GROUP_NAMES.includes(o.group)) problems.push(`group must be one of ${PACK_GROUP_NAMES.join(', ')}`);
  if (o.online !== undefined && o.online !== 'player') problems.push('online must be "player" (a room-owned switch needs a hand row in onlineLane.js)');
  const credits = o.credits && typeof o.credits === 'object' ? o.credits : null;
  if (!credits) problems.push('credits { what, terms } is required');
  else {
    if (!str(credits.what)) problems.push('credits.what is required');
    if (!str(credits.terms)) problems.push('credits.terms is required');
    else if (!/permission|licen[cs]e|own work|MIT|CC[ -]BY/i.test(credits.terms)) problems.push('credits.terms must say the permission or licence the pack ships under');
    if (credits.contact && /^https?:/i.test(String(credits.contact))) problems.push('credits.contact is a name, not a URL (put the URL in credits.link)');
  }
  const registry = o.registry && typeof o.registry === 'object' ? o.registry : {};
  // `textures.named` - pictures the pack's own host reads BY NAME (a first-person widget's), not records; the
  // record door passes them by without its refused-name word, so a stranger under Textures/ still says itself
  const named = o.textures === undefined ? [] : o.textures?.named;
  if (o.textures !== undefined && (typeof o.textures !== 'object' || Array.isArray(o.textures) || o.textures === null)) problems.push('textures must be an object');
  else if (named !== undefined && (!Array.isArray(named) || !named.every((v) => typeof v === 'string' && /^[A-Za-z0-9][A-Za-z0-9_./-]*$/.test(v) && !v.endsWith('.png')))) problems.push('textures.named must be a list of picture names under Textures/ (no .png)');
  if (problems.length) return { ok: false, def: null, problems };
  const title = str(o.title) ?? name;
  const def = Object.freeze({
    name, title, kind: o.kind, version: str(o.version), author: str(o.author), licence: str(o.licence),
    online: 'player', adult: o.adult === true, group: o.group ?? PACK_GROUPS[o.kind],
    switch: Object.freeze({
      default: sw.default !== false, description: str(sw.description) ?? `${title}, as shipped by its pack.`,
      excludes: Object.freeze(links.excludes), requires: Object.freeze(links.requires),
    }),
    credits: Object.freeze({ what: str(credits.what), terms: str(credits.terms), contact: str(credits.contact), link: str(credits.link) }),
    textures: Object.freeze({ named: Object.freeze([...new Set(named ?? [])].sort()) }),
    registry: Object.freeze({
      takes: str(registry.takes) ?? `the pack's files (${o.kind})`, upstream: str(registry.upstream) ?? str(o.author),
      readFrom: str(registry.readFrom) ?? 'deployed by Raven Wright', permission: str(registry.permission) ?? str(o.licence),
      slice: str(registry.slice) ?? 'RW20', sourceRecord: str(registry.sourceRecord) ?? '-',
    }),
  });
  return { ok: true, def, problems };
}

/** The vendor folder a glob path names. @param {string} path */
export const packFolderOf = (path) => /vendor\/([^/]+)\/pack\.json$/.exec(path)?.[1] ?? '';

/**
 * Every manifest the glob found, read; `[defs, refused]` with the refused ones' problems. Pure over the table so the
 * node twin can hand it a folder read from disk.
 * @param {Record<string, any>} files
 */
export function readPackTable(files) {
  const defs = [];
  const refused = [];
  for (const [path, json] of Object.entries(files)) {
    const folder = packFolderOf(path);
    const r = readPackManifest(json, folder);
    if (r.ok) defs.push(r.def);
    else refused.push({ folder, problems: r.problems });
  }
  defs.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return { defs: Object.freeze(defs), refused };
}

let _read = null;
/** The packs the shipped tree carries, read once; a refused pack is warned once and declares nothing. */
export function vendorPackDefs() {
  if (!_read) {
    _read = readPackTable(PACK_FILES);
    for (const r of _read.refused) console.warn(`[vendorPacks] vendor/${r.folder}/pack.json refused: ${r.problems.join('; ')}`);
  }
  return _read.defs;
}
export const vendorPackProblems = () => (_read ?? readPackTable(PACK_FILES)).refused;

/** A pack's row in the mod-settings table: one switch, `Enabled`, as the manifest declares it. */
export const packModRow = (def) => Object.freeze({
  title: def.title, author: def.author,
  keys: Object.freeze({ Enabled: Object.freeze({ default: def.switch.default, description: def.switch.description }) }),
});

/** The rows for the packs the table does not already declare by hand - the hand-written row wins. */
export function packModRows(defs, table) {
  const out = {};
  for (const d of defs) if (!Object.hasOwn(table, d.name)) out[d.name] = packModRow(d);
  return out;
}

/** A pack's credit row, the About pane's shape (ui/credits.js CR1). */
export const packCreditRow = (def) => Object.freeze({
  title: def.title, version: def.version, author: def.author,
  what: def.credits.what, terms: def.credits.terms, contact: def.credits.contact, link: def.credits.link,
  vendor: Object.freeze([def.name]),
});
export const packCreditRows = (defs) => defs.map(packCreditRow);

// The packs' quest sources (`vendor/<pack>/Quests/*.txt`), globbed once for every vendor; questData.js takes only the
// vendors the packs declared, so a vendor with a hand-written glob of its own is never loaded twice.
// a pack's lists may sit in `Tables/` (DFU's own layout - the bundle extractor and the Rust pack reader
// keep them there), which the Quests/ glob never saw; only QuestList- files are read from there.
const QUEST_FILES = IN_BROWSER
  ? {
    ...import.meta.glob('../../vendor/*/Quests/*.txt', { query: '?raw', import: 'default' }),
    ...import.meta.glob('../../vendor/*/Tables/QuestList-*.txt', { query: '?raw', import: 'default' }),
  }
  : {};
/** `[{ vendor, name, list, load }]` for the vendors named - `list` is the QuestList-<name>'s name, null for a quest. */
export function packQuestEntries(vendors, files = QUEST_FILES) {
  const out = [];
  for (const [path, load] of Object.entries(files)) {
    const m = /vendor\/([^/]+)\/(Quests|Tables)\/([^/]+)\.txt$/.exec(path);
    if (!m || !vendors.includes(m[1])) continue;
    const list = m[3].startsWith('QuestList-') ? m[3].slice('QuestList-'.length) : null;
    if (m[2] === 'Tables' && !list) continue;
    out.push({ vendor: m[1], name: m[3], list, load });
  }
  return out;
}
