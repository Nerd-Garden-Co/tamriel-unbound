#!/usr/bin/env node
// M2-8 (DIRECTIVE 42, MODS2-PLAN row M2-8): the three packs that ride OUR flat replacer -
// Elves & Beastfolk - Resources 1.1 (WilhelmBlack, Nexus 509), Lively Cities 1.3.4 (Cliffworms, Nexus 239) and
// Free Rein 1.4 (RedRoryOTheGlen, Nexus 854) - out of their shipped bundles and into `vendor/<pack>/`.
//
// A check-or-write twin of the tree's other extract tools (reanimatedAnimalsExtract.mjs' shape): every picture
// goes out as an INDEXED PNG where it fits one and RGBA where it does not, read back and compared before it is
// written, so nothing is resampled or repainted. Text assets (the manifest, the billboard xml, Lively Cities'
// world data) go out verbatim. The DLLs are written as bytes and READ, NEVER RUN.
//
//   node tools/m2FlatPacksExtract.mjs <elves-beastfolk|lively-cities|free-rein> "<path to>/<mod>.dfmod" [--write]
//
// Without --write every file is computed and compared with what the tree carries and a difference is an error.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import zlib from 'node:zlib';
import { readUnityBundle, readUnityFs, readSerializedFile } from '../src/formats/unity/unityBundle.js';
import { readPng } from './pngIO.mjs';
import { encodeSprite, sameOnScreen } from './diverseWeaponsExtract.mjs';
import { fsb5ToOgg } from './lib/fsb5Vorbis.mjs';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const sha16 = (b) => createHash('sha256').update(b).digest('hex').slice(0, 16);

/** The three packs: the GUID the bundle must carry, the vendor folder, the manifest's file name. */
export const M2_FLAT_PACKS = Object.freeze({
  'elves-beastfolk': {
    guid: 'e508f8c4-f153-4725-98d4-9dfc2a1fcf9d', manifest: 'Elves & Beastfolk - Resources.dfmod.json', dll: null,
    nexus: 509, archive: 'Elves and Beastfolk - Resources-509-1-1-1761414383.zip', archiveSha256: 'ac34e3dbbd2a75ce8fefbf04b1f3cf1890f97ce78d863f361e29ac5656a91360',
    terms: 'RECORDED (owner holds the author\'s written permission, DIRECTIVE 132, 2026-12-02).',
    not: 'The mod ships no code and no sound. Nothing here is run.',
    notes: 'WHICH ARCHIVE IS WHICH RACE IS NOT RECORDED ANYWHERE IN THE SHIPPED ARCHIVE. The manifest says only "Resources of elves and beast race flat npcs"; the nine archives (1300-1308, 44 records) carry no names, and the mod ships no table that places any of them. So this pack carries NO flat-replacer rules: inventing a race for an archive would be inventing lore, and the ASSET RULE\'s sibling holds for facts as well as for art. What it does carry is an `rw-palette.json`, so an author can stand any of the 43 records by hand in Raven Wright today; a rule pack can be added under `FlatRules/` the moment the races are known (the author\'s Nexus page or the owner).',
  },
  'lively-cities': {
    guid: '8445fd1c-7455-4c18-8850-70e1416c5c4f', manifest: 'LivelyCities.dfmod.json', dll: 'Lively Cities.dll',
    nexus: 239, archive: 'Lively Cities-239-1-3-4-1775337525.zip', archiveSha256: '3e5005c0000455620a25757bcffb3530d774cc63b5b9fe98b8060d7df569843d',
    terms: 'The author\'s own readme grants it: "The mod may be distributed/translated without my authorization as long as I am credited as the author. Spread the love!"',
    notes: 'The seven rows of the mod\'s own flat-replacement table are carried as `FlatRules/10-lively-cities.json` in the port\'s rule shape (tools/m2FlatRules.mjs); the schedule its assembly runs is re-written as `src/world/livelyCities.js` off the IL under `il/`. The 119 world-data files (117 `<BLOCK>.RMB-<index>-building<n>` records and the whole MARKAA00/MARKAA01 blocks) ride the world-data door\'s loose arm (scenes/modWorldData.js; Rust tuo-world worlddata/door.rs) behind the pack\'s switch - M2-8b, pinned both trees. THE MARKAA00 RULE (MODS-PLAN section 8): `vendor/red-lantern-guild` ships the whole MARKAA00.RMB too, and the door keys by file name; the guild\'s block stands above this one (WORLD_DATA_PRIORITY: red-lantern-guild 6, lively-cities 5) because its hall, factions and quests are built on it, while this block\'s street people are dressing - so while both packs are on, Lively Cities\' MARKAA00 people are not stood (its MARKAA01 and its 117 building records are unaffected). Laying this block\'s flats onto whichever MARKAA00 is served (the Immersive Travel layer\'s shape) is the better answer and is left as a later lane\'s.',
    not: 'The shipped readme and the loose `FlatReplacements/` table are not copied here - the table is converted into `FlatRules/10-lively-cities.json` instead (tools/m2FlatRules.mjs). The assembly is read (its IL is under `il/`), never run.',
  },
  'free-rein': {
    guid: 'c01eeb80-b41f-477b-a5ba-e0bfbc68637f', manifest: 'HorseRidingOverhaul.dfmod.json', dll: 'Free Rein.dll',
    nexus: 854, archive: 'Free Rein 854 1.4 2026-09-12T00-24Z rxSSknzmq.zip', archiveSha256: 'df58b5df9a2974b6bd0f0c520d73d69b71fc15d31db4078e5e29059f90a1b328',
    terms: 'RECORDED (owner holds the author\'s written permission, DIRECTIVE 132, 2026-12-02).',
    audio: true,
    notes: 'The 62 clips the manifest lists as 49 WAV + 13 OGG are ALL Vorbis inside the bundle (Unity imported every one as Vorbis FSB5), so each goes out as an Ogg file under `Sound/` with its packets untouched - the container rebuilt by `tools/lib/fsb5Vorbis.mjs` around the Vorbis setup header the bank names (vendor/vorbis-fsb-setups/; M2-8b added the eight these clips name, from vgmstream\'s table). `Sound/sounds.json` lists each clip\'s channels, rate, sample count and setup. The riding law is `src/systems/freeRein/` (M2-8b) off the IL under `il/`; the clips are named by the law\'s audio table and played by the host.',
    not: 'Nothing of the shipped bundle is left out. The assembly is read (its IL is under `il/`), never run.',
  },
});

const TEX_NAME = /^(\d+)_(\d+)-(\d+)$/;
const RCI_NAME = /^([A-Z0-9]+\.RCI)_(\d+)-(\d+)$/i;
/** A world-data record (Lively Cities' 120): `<BLOCK>.RMB-<id>-building<n>` or a whole `<BLOCK>.RMB`. */
const WORLD_NAME = /^[A-Z0-9]+\.RMB(-\d+-building\d+)?$/i;

/**
 * One bundle read into the files the pack carries. A texture whose name is neither `<archive>_<record>-<frame>`
 * nor a `<FILE>.RCI_<record>-<frame>` face is a stranger (reported, never written); the billboard xml and the
 * world data keep their own names.
 */
export function flatPackAssets(pack, bundleBytes) {
  const spec = M2_FLAT_PACKS[pack];
  if (!spec) throw new Error(`${pack}: not one of ${Object.keys(M2_FLAT_PACKS).join(', ')}`);
  const bundle = readUnityBundle(bundleBytes);
  const manifest = bundle.textAssets.map((t) => { try { return JSON.parse(t.text); } catch { return null; } }).find((m) => m?.GUID) ?? null;
  if (manifest?.GUID !== spec.guid) throw new Error(`the bundle is ${manifest?.ModTitle ?? 'unreadable'} (${manifest?.GUID ?? '-'}), not ${pack} (${spec.guid})`);

  const files = {};
  const pictures = [];
  const strangers = [];
  const seen = new Set();
  let dups = 0;
  for (const t of bundle.textures) {
    if (seen.has(t.name)) { dups++; continue; }
    const tex = TEX_NAME.exec(t.name), rci = RCI_NAME.exec(t.name);
    if (!tex && !rci) { strangers.push(t.name); continue; }
    seen.add(t.name);
    const img = t.rgba();
    const { png, indexed } = encodeSprite(img);
    if (!sameOnScreen(img, readPng(png))) throw new Error(`${t.name}: the PNG read back differs from the texel`);
    const rel = rci ? `Textures/CifRci/${t.name}.png` : `Textures/${t.name}.png`;
    files[rel] = png;
    pictures.push({ rel, name: t.name, width: img.width, height: img.height, bytes: png.length, indexed, sha16: sha16(png), face: !!rci, archive: tex ? Number(tex[1]) : null, record: tex ? Number(tex[2]) : null, frame: tex ? Number(tex[3]) : null });
  }

  // Every text asset goes out BYTE FOR BYTE off `m_Script` (never re-encoded from the decoded view), so a manifest
  // keeps its own line endings and the DLL - read, never run - keeps its own bytes.
  const texts = [];
  for (const t of bundle.textAssets) {
    const bytes = Buffer.from(t.bytes);
    const body = t.name === spec.dll ? '' : t.text ?? '';
    let rel = null;
    if (spec.dll && t.name === spec.dll) rel = t.name;
    else if (body.includes('"GUID"') && body.includes(spec.guid)) rel = spec.manifest;
    else if (t.name === 'modsettings') rel = 'modsettings.json';
    else if (TEX_NAME.test(t.name)) rel = `Textures/${t.name}.xml`;
    else if (WORLD_NAME.test(t.name)) rel = `WorldData/${t.name}.json`;
    if (!rel) { strangers.push(`(text) ${t.name}`); continue; }
    files[rel] = bytes;
    texts.push({ rel, name: t.name, bytes: bytes.length, dll: rel === spec.dll, sha16: sha16(bytes) });
  }

  // M2-8b: the clips (Free Rein's 62) - Unity imported every one as Vorbis FSB5; the packets go out whole inside an Ogg
  // container (tools/lib/fsb5Vorbis.mjs, the playable-pianos / fishing-framework recipe). A clip whose setup header
  // the tree does not carry is reported and not written, never guessed at.
  const clips = [];
  const missingSetups = [];
  if (spec.audio) {
    const fs = readUnityFs(bundleBytes);
    const main = fs.files.find((f) => !/\.res(S|ource)$/.test(f.path));
    const sf = readSerializedFile(main, main.path);
    const resource = (path, offset, size) => {
      const base = path.slice(path.lastIndexOf('/') + 1);
      const f = fs.files.find((x) => x.path === base || x.path === path);
      if (!f) throw new Error(`the bundle has no stream ${path}`);
      return f.read(offset, size);
    };
    const setups = setupHeaders();
    for (const o of sf.objects) {
      if (o.classId !== CLASS_AUDIO_CLIP) continue;
      const c = o.read();
      if (seen.has(`clip:${c.m_Name}`)) { dups++; continue; }
      seen.add(`clip:${c.m_Name}`);
      const fsb = resource(c.m_Resource.m_Source, Number(c.m_Resource.m_Offset), Number(c.m_Resource.m_Size));
      try {
        const r = fsb5ToOgg(fsb, (crc) => setups.get(crc) ?? null);
        const rel = `Sound/${c.m_Name}.ogg`;
        files[rel] = Buffer.from(r.ogg);
        clips.push({ rel, name: c.m_Name, channels: r.channels, frequency: r.rate, samples: r.numSamples, length: Math.fround(c.m_Length), setup: r.crc.toString(16).padStart(8, '0'), bytes: r.ogg.length, fsbBytes: fsb.length, sha16: sha16(r.ogg) });
      } catch (e) {
        missingSetups.push(`${c.m_Name}: ${e?.message ?? e}`);
      }
    }
    clips.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    if (clips.length) files['Sound/sounds.json'] = Buffer.from(`[\n${clips.map((c) => `  ${JSON.stringify({ name: c.name, channels: c.channels, frequency: c.frequency, samples: c.samples, length: c.length, setup: c.setup, bytes: c.bytes, fsbBytes: c.fsbBytes })}`).join(',\n')}\n]\n`);
  }

  pictures.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
  texts.sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
  return { pack, manifest, files, pictures, texts, clips, missingSetups, strangers: strangers.sort(), dups, bundleSha256: createHash('sha256').update(bundleBytes).digest('hex') };
}

const CLASS_AUDIO_CLIP = 83;
/** The Vorbis setup headers the tree carries, by CRC32 (vendor/vorbis-fsb-setups/README.md). */
function setupHeaders() {
  const setups = new Map();
  const dir = join(ROOT, 'vendor/vorbis-fsb-setups');
  for (const f of readdirSync(dir).filter((n) => /^setup_[0-9a-f]{8}\.bin$/.test(n))) {
    const b = new Uint8Array(readFileSync(join(dir, f)));
    setups.set(zlib.crc32(b) >>> 0, b);
  }
  return setups;
}

/** The README the pack carries - MODS-PLAN section 7's template, filled from this run. A pack with more than
 *  FULL_TABLE_MAX files lists its world data as one grouped row rather than a page of names. */
const FULL_TABLE_MAX = 130;
export function readme(a) {
  const spec = M2_FLAT_PACKS[a.pack];
  const m = a.manifest;
  const rows = [...a.pictures.map((p) => ({ rel: p.rel, what: `${p.width}x${p.height}`, bytes: p.bytes, how: p.indexed ? 'indexed PNG' : 'RGBA PNG', sha16: p.sha16 })),
    ...a.texts.map((t) => ({ rel: t.rel, what: t.dll ? 'assembly' : 'text', bytes: t.bytes, how: t.dll ? 'bytes, read never run' : 'verbatim', sha16: t.sha16 })),
    ...(a.clips ?? []).map((c) => ({ rel: c.rel, what: `${c.channels} ch, ${c.frequency} Hz, ${c.samples} samples (${c.length.toFixed(3)} s)`, bytes: c.bytes, how: `Vorbis packets whole, Ogg container; setup ${c.setup}`, sha16: c.sha16 }))];
  let table;
  if (rows.length <= FULL_TABLE_MAX) table = rows.map((r) => `| \`${r.rel}\` | ${r.what} | ${r.bytes} | ${r.how} | \`${r.sha16}\` |`).join('\n');
  else {
    const world = rows.filter((r) => r.rel.startsWith('WorldData/'));
    const rest = rows.filter((r) => !r.rel.startsWith('WorldData/'));
    const roll = sha16(Buffer.from(world.map((w) => `${w.rel} ${w.sha16}`).join('\n')));
    table = [...rest.map((r) => `| \`${r.rel}\` | ${r.what} | ${r.bytes} | ${r.how} | \`${r.sha16}\` |`),
      `| \`WorldData/\` (${world.length} files) | world data | ${world.reduce((n, w) => n + w.bytes, 0)} | verbatim | \`${roll}\` over the sorted \`<name> <sha16>\` lines |`].join('\n');
  }
  return `**${m.ModTitle} ${m.ModVersion}** for Daggerfall Unity, by **${m.ModAuthor}** (shipped archive \`${spec.archive}\`, Nexus mod ${spec.nexus}; GUID \`${m.GUID}\`). The mod's own description: "${m.ModDescription}".

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 42): permission is granted for every mod of E:\\Mods2.** ${spec.terms}
${spec.notes ? `\n${spec.notes}\n` : ''}
Read out of the shipped bundle with the client's own \`src/formats/unity/unityBundle.js\` by \`tools/m2FlatPacksExtract.mjs\`; every picture is written as an indexed PNG where it fits one and RGBA where it does not, read back and compared with the texel before it is written, so nothing is resampled or repainted. Re-run the tool without \`--write\` to prove the tree carries every file byte for byte.

- archive sha256 \`${spec.archiveSha256}\`
- bundle sha256 \`${a.bundleSha256}\`

What is NOT here: ${spec.not}

| file | size | bytes | how | sha256 (first 16) |
|---|---|---|---|---|
${table}
`;
}

/** The README's file table. */
export const listing = (a) => [...a.pictures.map((p) => `| \`${p.rel}\` | ${p.width}x${p.height} | ${p.bytes} | ${p.indexed ? 'indexed' : 'RGBA'} | \`${p.sha16}\` |`),
  ...a.texts.map((t) => `| \`${t.rel}\` | ${t.dll ? 'assembly (read, never run)' : 'text'} | ${t.bytes} | verbatim | \`${t.sha16}\` |`)].join('\n');

/** What the tree already carries under the pack that this run did NOT compute - the files the lane wrote by hand. */
const OURS = new Set(['pack.json', 'README.md', 'rw-palette.json']);
const ourFile = (rel) => OURS.has(rel) || rel.startsWith('FlatRules/') || rel.startsWith('il/');

function main() {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const wantReadme = args.includes('--readme');
  const [pack, src] = args.filter((a) => !a.startsWith('--'));
  if (!pack || !src) { console.error('usage: node tools/m2FlatPacksExtract.mjs <elves-beastfolk|lively-cities|free-rein> "<mod>.dfmod" [--write] [--readme]'); process.exit(2); }
  const t0 = Date.now();
  const a = flatPackAssets(pack, new Uint8Array(readFileSync(src)));
  const dir = join(ROOT, 'vendor', pack);
  console.log(`${a.manifest.ModTitle} ${a.manifest.ModVersion} by ${a.manifest.ModAuthor}: ${a.pictures.length} pictures (${a.pictures.filter((p) => p.indexed).length} indexed, ${a.pictures.filter((p) => p.face).length} faces), ${a.texts.length} text files, ${a.clips.length} clips; bundle sha256 ${a.bundleSha256}; ${Date.now() - t0} ms`);
  if (a.strangers.length) console.warn(`${a.strangers.length} assets not written:`, a.strangers.join(', '));
  if (a.missingSetups.length) { console.error(`${a.missingSetups.length} clips NOT remuxed (no Vorbis setup header for their CRC in vendor/vorbis-fsb-setups): ${a.missingSetups.join('; ')}`); process.exit(1); }
  if (a.dups) console.warn(`${a.dups} duplicate names skipped`);
  if (wantReadme) {
    const text = readme(a);
    const out = join(dir, 'README.md');
    if (write) { writeFileSync(out, text); console.log(`wrote vendor/${pack}/README.md`); }
    else if (!existsSync(out) || readFileSync(out, 'utf8') !== text) { console.error(`vendor/${pack}/README.md ${existsSync(out) ? 'differs from' : 'is missing against'} this run`); process.exit(1); }
    else console.log(`vendor/${pack}/README.md matches this run`);
    return;
  }
  if (write) {
    for (const rel of Object.keys(a.files)) mkdirSync(join(dir, dirname(rel)), { recursive: true });
    for (const [rel, bytes] of Object.entries(a.files)) writeFileSync(join(dir, rel), bytes);
    console.log(`wrote ${Object.keys(a.files).length} files under vendor/${pack}/`);
    return;
  }
  const problems = [];
  for (const [rel, bytes] of Object.entries(a.files)) {
    const p = join(dir, rel);
    if (!existsSync(p)) problems.push(`${rel}: missing`);
    else if (!readFileSync(p).equals(Buffer.from(bytes))) problems.push(`${rel}: differs`);
  }
  const walk = (d, prefix = '') => { if (!existsSync(d)) return; for (const f of readdirSync(d)) { const p = join(d, f), rel = prefix ? `${prefix}/${f}` : f; if (statSync(p).isDirectory()) walk(p, rel); else if (!(rel in a.files) && !ourFile(rel)) problems.push(`${rel}: not the bundle's`); } };
  walk(dir);
  if (problems.length) { console.error(`${problems.length} differences from the tree:\n  ${problems.join('\n  ')}`); process.exit(1); }
  console.log(`the tree carries every file, byte for byte (${Object.keys(a.files).length} files)`);
}
if (isMain(import.meta.url)) main();
