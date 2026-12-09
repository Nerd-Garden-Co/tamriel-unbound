#!/usr/bin/env node
// M2-13 (DIRECTIVE 42 ruling (d), MODS2-PLAN row M2-13): DIEP - Rosy's Residences 1.1 (RosyTheRascal & PRAEst76;
// Nexus 1053) AS A WORLD-DATA PACK - the 4,277 furnished residential interiors (`<BLOCK>.RMB-<index>-building<n>`
// building records) out of the shipped bundle into vendor/rosys-residences/WorldDataPack/ in WD3's shape
// (tools/worldDataPackBuild.mjs: the author's edits over the player's own BLOCKS.BSA, every shared piece once, every
// file rebuilt and checked sha256 for sha256), the fourteen billboard-scale xml as data, the manifest verbatim.
//
// The bundle keeps its records under `Buildings/` and `Buildings/Expansion/` (not WorldData/), and 69 names appear in
// both - 11 the same bytes, 58 different. DFU loads a TextAsset by its short name and the bundle's container answers
// the FIRST match, so the port carries what DFU loads (the first by container order) and lists the shadowed
// expansion files in the README, uncarried.
//
//   node tools/rosysResidencesExtract.mjs <arena2> "<path to diep - rosy's residences.dfmod>" [--write]
//
// Without --write the pack is built and compared with what the tree carries and a difference is an error.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import zlib from 'node:zlib';
import { readUnityFs, readSerializedFile, CLASS_ID } from '../src/formats/unity/unityBundle.js';
import { buildPack, dfuWorldDataName, parseFullSerializerJson } from './worldDataPackBuild.mjs';
import { Arch3dFile } from '../src/formats/arch3dFile.js';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const RRES_GUID = '7d449ed9-f8f8-4d3b-99f8-01563df7bb5e';
export const PACK = 'rosys-residences';
export const NEXUS = 1053;
export const VENDOR_DIR = `vendor/${PACK}`;
const sha = (b) => createHash('sha256').update(b).digest('hex');
const sha16 = (b) => sha(b).slice(0, 16);

/** The bundle's building records by DFU name - the first of a name by container order, as DFU's lookup answers - with
 *  every shadowed duplicate, the xml, the manifest and what no DFU name reaches. */
export function residencesBundle(bytes) {
  const fs = readUnityFs(bytes);
  const main = fs.files.find((f) => !/\.res(S|ource)$/.test(f.path));
  const sf = readSerializedFile(main, main.path);
  const byId = new Map(sf.objects.map((o) => [String(o.pathId), o]));
  const ab = sf.objects.find((o) => o.classId === CLASS_ID.AssetBundle).read();
  const files = new Map(), shadowed = [], xml = new Map(), ignored = [];
  let manifest = null, manifestName = null, dll = null;
  for (const p of ab.m_Container) {
    const path = p.first;
    const o = byId.get(String(p.second.asset.m_PathID));
    if (o?.classId !== CLASS_ID.TextAsset) continue;
    const b = Buffer.from(o.read().m_Script);
    if (/\.dfmod\.json$/i.test(path)) { manifest = b; manifestName = path.split('/').pop(); continue; }
    if (/\.dll\.bytes$/i.test(path)) { dll = b; continue; }
    if (/\.xml$/i.test(path)) { xml.set(path.split('/').pop(), b); continue; }
    const name = dfuWorldDataName(path);
    if (!name || !/\/buildings\//i.test(path)) { ignored.push(path); continue; }
    const text = b.toString('utf8');
    if (files.has(name)) { shadowed.push({ name, path, same: files.get(name).text === text, bytes: b.length }); continue; }
    files.set(name, { path, text });
  }
  return { files, shadowed, xml, manifest, manifestName, dll, ignored };
}

/** Counts the pins hold: building types, qualities, every model id past ARCH3D's (the art the layouts lean on) and
 *  every flat archive, read off the parsed records. */
export function residencesFacts(files, arch3d = null) {
  const types = {}, qualities = {}, models = {}, flatArchives = {}, flats = {};
  for (const [name, f] of files) {
    const j = parseFullSerializerJson(f.text);
    types[j.BuildingType] = (types[j.BuildingType] ?? 0) + 1;
    qualities[j.Quality] = (qualities[j.Quality] ?? 0) + 1;
    for (const half of ['Exterior', 'Interior']) {
      const h = j.RmbSubRecord?.[half] ?? {};
      for (const m of h.Block3dObjectRecords ?? []) if (!arch3d || arch3d.getRecordIndex(m.ModelIdNum) < 0) models[m.ModelIdNum] = (models[m.ModelIdNum] ?? 0) + 1;
      for (const fl of h.BlockFlatObjectRecords ?? []) {
        flatArchives[fl.TextureArchive] = (flatArchives[fl.TextureArchive] ?? 0) + 1;
        if (fl.TextureArchive > 511) { const k = `${fl.TextureArchive}_${fl.TextureRecord}`; flats[k] = (flats[k] ?? 0) + 1; }
      }
    }
    void name;
  }
  const sortNum = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => Number(a) - Number(b)));
  return { files: files.size, types: sortNum(types), qualities: sortNum(qualities), models: sortNum(models), flatArchives: sortNum(flatArchives), flats: Object.fromEntries(Object.entries(flats).sort()) };
}

/** The palette (DIRECTIVE 41): one `building` kit per record, the RW World lane's (MB-W's soldiers-luxury shape). */
export function residencesPalette(files, manifest) {
  const kits = [...files.keys()].sort().map((name) => {
    const m = /^(.+\.RMB)-(\d+)-building(\d+)\.json$/.exec(name);
    const j = parseFullSerializerJson(files.get(name).text);
    return {
      id: `${PACK}.${m[1].slice(0, -4).toLowerCase()}-${m[2]}-building${m[3]}`, kind: 'building',
      title: `${m[1]} record ${m[3]} (BLOCKS.BSA ${m[2]})`,
      law: 'worldDataReplacement.js getBuildingReplacementData (the record\'s two halves and its building data) - served out of the WD3 pack',
      assets: [`vendor/${PACK}/WorldDataPack/${PACK}.pack.json.gz#${name}`],
      target: `block ${m[1]} at BLOCKS.BSA index ${m[2]}, record ${m[3]}`, attach: ['room'], settings: {},
      record: { factionId: j.FactionId, buildingType: j.BuildingType, quality: j.Quality, interiorModels: j.RmbSubRecord?.Interior?.Block3dObjectRecords?.length ?? 0 },
    };
  });
  return {
    format: 'tuo-rw-palette', pack: PACK, version: manifest.ModVersion,
    law: 'src/scenes/modWorldData.js (the WorldDataPack arm) - the RW World lane opens and edits a record out of the pack',
    record: { placed_by: 'rw', kit: '<id>', edit: 'the RW World lane opens the record; a saved edit is a WorldData/ file beside the pack (pack kind world)' },
    note: `${kits.length} furnished residential interiors, each an edit of the classic record at its block and index; placeable as a whole room\'s dressing through the World lane, not in a dungeon.`,
    bundle: `vendor/${PACK}/RosysResidences - Windows.dfmod.json`,
    kits,
  };
}

export function residencesPackJson(manifest, facts, shadowed) {
  return {
    format: 'tuo-pack', name: PACK, title: manifest.ModTitle, version: manifest.ModVersion, author: manifest.ModAuthor,
    licence: "permission granted (owner's record 2026-11-29, DIRECTIVE 42); RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02)",
    kind: 'world', group: 'world',
    switch: { default: true, description: `Rosy's Residences: ${facts.files} furnished residential interiors (houses, taverns, shops) laid as the author dressed them, over Rosy's Resources' furniture and the RMB Resource Pack's (Nexus ${NEXUS}). A home bought keeps the layout its town was bought in.` },
    online: 'player',
    credits: {
      what: `${facts.files} building records (\`<BLOCK>.RMB-<index>-building<n>\`) out of the shipped bundle as a WD3 world-data pack (every file rebuilds the author's, sha256 for sha256), fourteen billboard scales and the manifest verbatim; ${shadowed.filter((s) => !s.same).length} expansion-folder variants the bundle shadows are listed and not carried`,
      terms: 'Permission granted to Tamriel Unbound by the author (owner\'s record 2026-11-29, DIRECTIVE 42); RECORDED (owner holds the author\'s written permission, DIRECTIVE 132, 2026-12-02) - see vendor/rosys-residences/README.md',
      contact: `${manifest.ModAuthor} (${manifest.ContactInfo})`, link: `https://www.nexusmods.com/daggerfallunity/mods/${NEXUS}`,
    },
    registry: {
      takes: `${facts.files} building records as a WD3 pack (WorldDataPack/${PACK}.pack.json.gz), 14 billboard xml (Textures/), the manifest verbatim; the assembly byte for byte (read never run)`,
      upstream: manifest.ModAuthor,
      readFrom: `shipped \`.zip\` \`Rosy's Residences-Windows-1053-1-1-2026-06-21T15-00Z\` (Nexus ${NEXUS}), the TextAssets out of \`diep - rosy's residences.dfmod\` by tools/rosysResidencesExtract.mjs over the tree's UnityFS reader and tools/worldDataPackBuild.mjs`,
      permission: "granted (owner 2026-11-29, DIRECTIVE 42: permission granted for every E:\\Mods2 mod); the author's own words are not in the archive",
      slice: 'M2-13 (DIRECTIVE 42 d)', sourceRecord: '-',
    },
  };
}

export function residencesReadme({ manifest, facts, shadowed, ignored, bundleSha, packBytes, xml, manifestName, out }) {
  const deps = (manifest.Dependencies ?? []).map((d) => `\`${d.Name}\``).join(', ');
  const vendored = (id) => (id >= 42069 && id <= 42086) || (id >= 69420 && id <= 69473) || id === 74226;
  const unknownModels = Object.entries(facts.models).filter(([id]) => !vendored(Number(id)));
  const files = [...out.keys()].filter((k) => !k.endsWith('README.md')).sort();
  return `**${manifest.ModTitle} ${manifest.ModVersion}** for Daggerfall Unity, by **${manifest.ModAuthor}** (shipped archive \`Rosy's Residences-Windows-1053-1-1-2026-06-21T15-00Z\`, Nexus mod ${NEXUS}; GUID \`${manifest.GUID}\`). The mod's own description: "${manifest.ModDescription}". Its manifest depends on ${deps}.

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 42): permission is granted for every mod of E:\\Mods2.** RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

WHAT IT IS. ${facts.files} building records (\`<BLOCK>.RMB-<index>-building<n>\`), each a residential interior furnished by the author over the classic record - by building type ${Object.entries(facts.types).map(([t, n]) => `${t}: ${n}`).join(', ')}; by quality ${Object.entries(facts.qualities).map(([q, n]) => `${q}: ${n}`).join(', ')}. Carried as ONE WD3 world-data pack (\`WorldDataPack/${PACK}.pack.json.gz\`, ${packBytes} bytes gzipped): the author's edits over the player's own BLOCKS.BSA, every shared piece stored once, every file rebuilt by the runtime's own reader and refused if one sha256 differed from the author's (tools/worldDataPackBuild.mjs). The door serves a record wherever the block stands (src/scenes/modWorldData.js, crates/tuo-world/src/worlddata/door.rs).

WHAT THE LAYOUTS LEAN ON. The records place ${Object.keys(facts.models).length} model ids ARCH3D.BSA has not got: Rosy's Resources' 42069-42086 (the recoloured beds) and 69420-69473 (vendored by M2-13, drawn), the RMB Resource Pack's 74226, and ids no vendored pack carries - ${unknownModels.map(([id, n]) => `${id} (${n})`).join(', ')} - which stand as nothing (the ASSET RULE: missing art degrades and is never invented; these are the \`new paintings\` and other dependencies the inventory listed as absent). Flats past the classic archives: Rosy's Resources' 56790 (drawn through the loose texture door), Elves & Beastfolk's 1300-1305 (vendored by M2-8, the people's pictures), the RMB pack's 1210, DET's 10009-10028 (the port's stand-ins) and 1021/1025 (no pack carries them; nothing drawn). The full tally is pinned (test/formats/worldData/rosys_residences.test.js).

THE BUNDLE'S SHADOWED FILES. The records sit under \`Buildings/\` and \`Buildings/Expansion/\`, and ${shadowed.length} names appear in both: ${shadowed.filter((s) => s.same).length} with the same bytes, ${shadowed.filter((s) => !s.same).length} different. DFU loads a TextAsset by its short name and Unity's bundle answers the first match in the container, so the port carries what DFU loads and does NOT carry the shadowed expansion variants:
${shadowed.filter((s) => !s.same).map((s) => `- \`${s.name}\` (shadowed: \`${s.path}\`, ${s.bytes} bytes)`).join('\n')}
${ignored.length ? `TextAssets no DFU name reaches, not carried: ${ignored.map((p) => `\`${p.split('/').pop()}\``).join(', ')}.` : ''}

The fourteen billboard-scale xml (${[...xml.keys()].sort().join(', ')}) ride as data under \`Textures/\`; their scales are Elves & Beastfolk's and the RMB pack's records, read by the host that registers that pack's xml (reported to WIRE under M2-13's Shared lines). The manifest \`${manifestName}\` is verbatim; the assembly \`DIEP - Rosy's Residences.dll\` (read never run) carries no law of its own the port needs - the mod's behaviour is its data.

- bundle sha256 \`${bundleSha}\`

| file | bytes | sha256 (first 16) |
|---|---|---|
${files.map((k) => `| \`${k}\` | ${out.get(k).length} | \`${sha16(out.get(k))}\` |`).join('\n')}
`;
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const [arena2, src] = args.filter((a) => !a.startsWith('--'));
  if (!arena2 || !src) { console.error('usage: node tools/rosysResidencesExtract.mjs <arena2> "<diep - rosy\'s residences.dfmod>" [--write]'); process.exit(2); }
  const bytes = new Uint8Array(readFileSync(src));
  const b = residencesBundle(bytes);
  const manifest = JSON.parse(b.manifest.toString('utf8'));
  if (manifest.GUID !== RRES_GUID) throw new Error(`the bundle is ${manifest.ModTitle} (${manifest.GUID}), not Rosy's Residences (${RRES_GUID})`);
  const arch3d = new Arch3dFile();
  if (!arch3d.load(new Uint8Array(readFileSync(join(arena2, 'ARCH3D.BSA'))))) throw new Error('ARCH3D.BSA did not load');
  const facts = residencesFacts(b.files, arch3d);
  const { shipped } = buildPack({ arena2, source: { files: b.files, ignored: b.ignored, manifest: b.manifest.toString('utf8') }, vendor: PACK, mod: { title: manifest.ModTitle, version: manifest.ModVersion, author: manifest.ModAuthor }, log: (s) => console.log(s) });
  const gz = zlib.gzipSync(Buffer.from(shipped, 'utf8'), { level: 9 });
  const out = new Map();
  out.set(`WorldDataPack/${PACK}.pack.json.gz`, gz);
  out.set(b.manifestName, b.manifest);
  if (b.dll) out.set("DIEP - Rosy's Residences.dll", b.dll);
  for (const [n, x] of b.xml) out.set(`Textures/${n}`, x);
  out.set('facts.json', Buffer.from(`${JSON.stringify(facts, null, 1)}\n`));
  out.set('rw-palette.json', Buffer.from(`${JSON.stringify(residencesPalette(b.files, manifest), null, 1)}\n`));
  out.set('pack.json', Buffer.from(`${JSON.stringify(residencesPackJson(manifest, facts, b.shadowed), null, 2)}\n`));
  out.set('README.md', Buffer.from(residencesReadme({ manifest, facts, shadowed: b.shadowed, ignored: b.ignored, bundleSha: sha(bytes), packBytes: gz.length, xml: b.xml, manifestName: b.manifestName, out })));
  console.log(`${manifest.ModTitle} ${manifest.ModVersion}: ${b.files.size} records (${b.shadowed.length} shadowed, ${b.shadowed.filter((s) => !s.same).length} differing), ${b.xml.size} xml, pack ${gz.length} bytes gzipped`);
  const dir = join(ROOT, VENDOR_DIR);
  if (write) {
    for (const [rel, data] of out) { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), data); }
    console.log(`wrote ${out.size} files under ${VENDOR_DIR}/`);
  } else {
    const problems = [];
    // the gzip stream carries a header the OS may stamp differently: compare the shipped text, not the bytes
    for (const [rel, data] of out) {
      const p = join(dir, rel);
      if (!existsSync(p)) { problems.push(`${rel}: missing`); continue; }
      const had = readFileSync(p);
      const same = rel.endsWith('.gz') ? zlib.gunzipSync(had).equals(zlib.gunzipSync(data)) : had.equals(data);
      if (!same) problems.push(`${rel}: differs`);
    }
    if (problems.length) { console.error(`${problems.length} differences from the tree:\n  ${problems.join('\n  ')}`); process.exit(1); }
    console.log(`the tree carries every file (${out.size} files; the pack text equal)`);
  }
}
