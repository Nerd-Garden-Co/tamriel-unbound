#!/usr/bin/env node
// MB-0 (DIRECTIVE 40): A QUEST BUNDLE'S TEXT ASSETS, OUT OF THE .dfmod AND INTO A VENDOR PACK. Six of the E:\Mods
// packs ship their quests only as a .dfmod's TextAssets (Jay_H's Quest Pack 1, Random Little Quests, Chronicle of the
// Great Knight, The Tale Continues, the Dark Brotherhood invitation); the runtime door reads loose files
// (scenes/quest/questData.js globs vendor/*/Quests/*.txt), so vendoring extracts once, as the registry's other
// bundles were extracted. The bundle is read with the tree's own UnityFS reader (src/formats/unity/unityBundle.js);
// nothing in it is run - a DLL text asset is listed and left.
//
//   node tools/dfmodQuestExtract.mjs <pack.dfmod | archive.zip> --pack <name> [--out vendor/<name>] [--nexus <id>]
//        [--archive "<shipped file name>"] [--title "<t>"] [--author "<a>"] [--version "<v>"] [--kind quests] [--dry-run]
//
// What is written (MODS-PLAN.md section 6, the data-pack shape): `Quests/<quest>.txt` for every quest the manifest's
// Contributes.LooseQuestsList names (and every other text asset that parses as a quest), `Tables/QuestList-<x>.txt`
// for every Contributes.QuestLists entry, the bundle's readme as `<readme>.txt` beside them, `pack.json` (format
// tuo-pack, kind quests, the owner's permission record), `README.md` from the registry's template (section 7) with the
// permission "granted (owner 2026-11-29)" and RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02), and `<name>.dfmod.json`, the
// manifest verbatim. A zip is searched for its one .dfmod (the first by name when several).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, basename, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { readUnityBundle } from '../src/formats/unity/unityBundle.js';
import { inflateRaw } from '../src/formats/rawDeflate.js';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const PERMISSION = 'granted (owner 2026-11-29)';
export const PERMISSION_RECORD = 'Permission: granted. The owner\'s record, 2026-11-29 (DIRECTIVE 40): "E:\\Mods ... permissions have been give on all mods." RECORDED (owner holds the author\'s written permission, DIRECTIVE 132, 2026-12-02).';
const sha = (b) => createHash('sha256').update(b).digest('hex');
const sha16 = (b) => sha(b).slice(0, 16);

/** The entries of a zip's central directory - `[{ name, bytes() }]`; stored and deflated members only. */
export function zipEntries(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= 0 && i >= bytes.length - 65557; i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('not a zip: no end-of-central-directory record');
  const count = v.getUint16(eocd + 10, true);
  let at = v.getUint32(eocd + 16, true);
  const out = [];
  for (let n = 0; n < count; n++) {
    if (v.getUint32(at, true) !== 0x02014b50) throw new Error('not a zip: a central directory entry is missing');
    const method = v.getUint16(at + 10, true);
    const compressed = v.getUint32(at + 20, true);
    const size = v.getUint32(at + 24, true);
    const nameLen = v.getUint16(at + 28, true), extraLen = v.getUint16(at + 30, true), commentLen = v.getUint16(at + 32, true);
    const local = v.getUint32(at + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLen));
    out.push({
      name, size, method,
      bytes: () => {
        const ln = v.getUint16(local + 26, true), le = v.getUint16(local + 28, true);
        const data = bytes.subarray(local + 30 + ln + le, local + 30 + ln + le + compressed);
        if (method === 0) return data;
        if (method === 8) return inflateRaw(data);
        throw new Error(`zip member ${name}: compression method ${method} is not read here`);
      },
    });
    at += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

/** The .dfmod's bytes out of a path: the file itself, or a zip's first .dfmod by name. */
export function bundleBytesOf(path) {
  const bytes = new Uint8Array(readFileSync(path));
  if (/\.dfmod$/i.test(path)) return { bytes, member: basename(path) };
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
    const members = zipEntries(bytes).filter((e) => /\.dfmod$/i.test(e.name)).sort((a, b) => (a.name < b.name ? -1 : 1));
    if (!members.length) throw new Error(`${path}: no .dfmod in the zip`);
    return { bytes: members[0].bytes(), member: members[0].name };
  }
  throw new Error(`${path}: neither a .dfmod nor a zip`);
}

const isQuestText = (text) => /^\s*Quest:\s*\S+/m.test(text);
const isQuestList = (text) => /^\s*schema:\s*\*?name,\s*group,\s*membership,\s*minReq,\s*flag/m.test(text);

/**
 * The plan over a bundle's text assets (pure: `textAssets` as the reader gives them, `[{ name, text, bytes }]`):
 * the manifest, the quests, the lists, the readmes, and what is left (a DLL, an unknown text). Honours the manifest's
 * Contributes.QuestLists / LooseQuestsList; an asset the manifest does not name is placed by its shape.
 */
export function planBundle(textAssets) {
  const manifestAsset = textAssets.find((t) => /\.dfmod(\.json)?$/i.test(t.name) && !/\.dll$/i.test(t.name));
  let manifest = null;
  if (manifestAsset) { try { manifest = JSON.parse(manifestAsset.text); } catch { manifest = null; } }
  const lists = new Set(manifest?.Contributes?.QuestLists ?? []);
  const loose = new Set(manifest?.Contributes?.LooseQuestsList ?? []);
  const quests = [], tables = [], readmes = [], left = [];
  for (const t of textAssets) {
    if (t === manifestAsset) continue;
    if (/\.dll$/i.test(t.name) || (t.bytes?.length > 1 && t.bytes[0] === 0x4d && t.bytes[1] === 0x5a)) { left.push({ name: t.name, why: 'an assembly - read never, run never' }); continue; }
    const text = String(t.text ?? '');
    const listName = /^QuestList-(.+)$/.exec(t.name)?.[1];
    if (listName && (lists.has(listName) || isQuestList(text))) tables.push({ name: t.name, text });
    else if (isQuestText(text)) quests.push({ name: t.name, text });
    else if (/readme/i.test(t.name) || (loose.has(t.name) && !isQuestText(text))) readmes.push({ name: t.name, text });
    else left.push({ name: t.name, why: 'not a quest, a list or a readme' });
  }
  const byName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  quests.sort(byName); tables.sort(byName); readmes.sort(byName);
  return { manifest, manifestText: manifestAsset?.text ?? null, quests, tables, readmes, left, listsDeclared: [...lists], looseDeclared: [...loose] };
}

/** pack.json for the pack (MODS-PLAN.md section 6's sample, the owner's permission record). */
export function packManifestOf(plan, { name, title, author, version, nexus, archive, kind = 'quests', slice = 'MB-Q1' }) {
  const m = plan.manifest ?? {};
  const t = title ?? m.ModTitle ?? name;
  const a = author ?? m.ModAuthor ?? `author not named in the archive${nexus ? ` (Nexus ${nexus})` : ''}`;
  const v = version ?? m.ModVersion ?? '1.0';
  const counts = `${plan.quests.length} quest${plan.quests.length === 1 ? '' : 's'}${plan.tables.length ? ` and ${plan.tables.length} quest list${plan.tables.length === 1 ? '' : 's'}` : ''}`;
  return {
    format: 'tuo-pack', name, title: t, version: v, author: a,
    licence: 'permission granted (owner\'s record 2026-11-29, DIRECTIVE 40); RECORDED (owner holds the author\'s written permission, DIRECTIVE 132, 2026-12-02)', kind,
    switch: { default: true, description: `${t}: ${counts}, as the bundle ships them.` }, online: 'player',
    credits: {
      what: `${counts}, verbatim out of \`${plan.bundleName ?? 'the bundle'}\``,
      terms: 'Permission granted to Tamriel Unbound by the author (owner\'s record 2026-11-29)',
      contact: a, link: nexus ? `https://www.nexusmods.com/daggerfallunity/mods/${nexus}` : null,
    },
    registry: {
      takes: `the ${counts}, verbatim`, upstream: a,
      readFrom: `shipped ${archive ? `\`${archive}\`` : 'archive'}, text assets out of \`${plan.bundleName ?? 'the bundle'}\``,
      permission: `${PERMISSION} - RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02)`, slice, sourceRecord: '-',
    },
  };
}

/** README.md from MODS-PLAN.md section 7's template. */
export function readmeOf(plan, pack, { archive, archiveSha, bundleSha, nexus }) {
  const m = plan.manifest ?? {};
  const files = [...plan.quests.map((q) => `Quests/${q.name}.txt`), ...plan.tables.map((t) => `Tables/${t.name}.txt`), ...plan.readmes.map((r) => `${r.name}.txt`)];
  return [
    `# ${pack.name} - ${pack.title} (MB-0 extract, DIRECTIVE 40)`, '',
    `**${pack.title} ${pack.version}** for Daggerfall Unity${m.DFUnity_Version ? ` ${m.DFUnity_Version}` : ''}, by **${pack.author}** (shipped archive \`${archive ?? plan.bundleName ?? '-'}\`${nexus ? `, Nexus mod ${nexus}` : ''}${m.GUID ? `; GUID \`${m.GUID}\`` : ''}). The mod's own description: "${String(m.ModDescription ?? '').replace(/\s+/g, ' ').trim()}".`, '',
    `**${PERMISSION_RECORD}**`, '',
    `What is here: the bundle's text assets, written once by \`tools/dfmodQuestExtract.mjs\`${archiveSha ? ` (archive sha256 \`${archiveSha.slice(0, 16)}\`` : ' ('}${bundleSha ? `${archiveSha ? ', ' : ''}bundle sha256 \`${bundleSha.slice(0, 16)}\`` : ''}): ${files.map((f) => `\`${f}\``).join(', ')}; \`${pack.name}.dfmod.json\` is the manifest verbatim.`,
    `What is NOT here: ${plan.left.length ? plan.left.map((l) => `\`${l.name}\` (${l.why})`).join(', ') : 'nothing was left out'}. The runtime door is the quest pack door (\`src/scenes/quest/questData.js\`, Rust \`crates/tuo-stages/src/quest_host/pack.rs\`); the port's quest-text patches are for DFU's own texts and leave these as written.`, '',
  ].join('\n');
}

/** Extract into `out`; `{ written: [paths], plan, pack }`. `dryRun` writes nothing. */
export function extractBundle(bundleBytes, out, opts) {
  const b = readUnityBundle(bundleBytes);
  const plan = planBundle(b.textAssets);
  plan.bundleName = opts.member ?? opts.bundleName ?? null;
  const pack = packManifestOf(plan, opts);
  const readme = readmeOf(plan, pack, { archive: opts.archive, archiveSha: opts.archiveSha, bundleSha: sha(bundleBytes), nexus: opts.nexus });
  const files = [];
  const put = (rel, text) => files.push([rel, text]);
  for (const q of plan.quests) put(`Quests/${q.name}.txt`, q.text);
  for (const t of plan.tables) put(`Tables/${t.name}.txt`, t.text);
  for (const r of plan.readmes) put(`${r.name}.txt`, r.text);
  if (plan.manifestText != null) put(`${pack.name}.dfmod.json`, plan.manifestText);
  put('pack.json', `${JSON.stringify(pack, null, 2)}\n`);
  put('README.md', readme);
  if (!opts.dryRun) {
    for (const [rel, text] of files) {
      const at = join(out, rel);
      mkdirSync(dirname(at), { recursive: true });
      writeFileSync(at, text);
    }
  }
  return { written: files.map(([rel]) => rel), plan, pack, bundleSha: sha(bundleBytes) };
}

function args(argv) {
  const o = { dryRun: false };
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') o.dryRun = true;
    else if (a.startsWith('--')) o[a.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = argv[++i];
    else rest.push(a);
  }
  return { o, rest };
}

if (isMain(import.meta.url)) {
  const { o, rest } = args(process.argv.slice(2));
  const [input] = rest;
  if (!input || !o.pack || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(o.pack)) {
    console.error('usage: node tools/dfmodQuestExtract.mjs <pack.dfmod | archive.zip> --pack <name> [--out dir] [--nexus id] [--archive name] [--title t] [--author a] [--version v] [--dry-run]');
    process.exit(2);
  }
  const out = o.out ?? join(ROOT, 'vendor', o.pack);
  if (existsSync(join(out, 'pack.json')) && !o.dryRun) { console.error(`${out}/pack.json exists; remove it first (this tool never overwrites a pack)`); process.exit(3); }
  const { bytes, member } = bundleBytesOf(input);
  const r = extractBundle(bytes, out, { ...o, name: o.pack, member, archive: o.archive ?? basename(input), archiveSha: sha16(new Uint8Array(readFileSync(input))) });
  console.log(`${o.dryRun ? 'would write' : 'wrote'} ${r.written.length} files to ${out}: ${r.plan.quests.length} quests, ${r.plan.tables.length} lists, ${r.plan.readmes.length} readmes${r.plan.left.length ? `; left: ${r.plan.left.map((l) => l.name).join(', ')}` : ''}`);
  for (const w of r.written) console.log(`  ${w}`);
}
