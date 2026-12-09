#!/usr/bin/env node
// MB-G (DIRECTIVE 40, MODS-PLAN rows 08 + 63): the two Harbinger451 guild mods out of their shipped bundles and into
// their vendor packs at the paths the mods' own manifests name - the WorldData records verbatim (a whole block or a
// building record, the JSON bytes as they ship), the two sign strips of TEXTURE.067 and the guild's own sign picture
// as PNG (indexed where it fits, RGBA where not, each read back and compared before it is written), the manifest
// verbatim. The .fbx sign models are Unity meshes the port cannot read and are NOT written: the sign stands on
// Daggerfall's own signboard instead (src/world/packSignStandIns.js, ASSET RULE).
//
//   node tools/guildPackExtract.mjs <pack> "<path to .dfmod>" [--write]
//
// Without --write every file is computed and compared with what the tree carries; a difference is an error.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readUnityBundle } from '../src/formats/unity/unityBundle.js';
import { readPng } from './pngIO.mjs';
import { encodeSprite, sameOnScreen } from './diverseWeaponsExtract.mjs';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** The two packs: the bundle's GUID, where its files land, and the archive its own named pictures are records of
 *  (10000 + the Nexus id, as the vendored packs' pictures already are - tuo-world standins::vendored). */
export const GUILD_PACKS = Object.freeze({
  'bards-and-balladeers': {
    guid: 'af5c0fd8-88dd-4ab1-b845-c53aed364041', nexus: 561, manifest: 'Bards And Balladeers.dfmod.json',
    pictureArchive: 10561, sign: 'BardSign', modelId: 46001, version: '1.4',
    guild: { title: 'The Bards Guild', factionId: 1310, guildGroup: 12 },
  },
  'red-lantern-guild': {
    guid: '5cef090d-b26d-4c70-8bf8-81a10d2c8059', nexus: 483, manifest: 'The Red Lantern Guild.dfmod.json',
    pictureArchive: 10483, sign: 'RedLantSign', modelId: 46000, version: '2.1',
    guild: { title: 'The Red Lantern', factionId: 1300, guildGroup: 8 },
  },
});

const LOOSE_TEXTURE = /^(\d{1,3})_(\d{1,3})-(\d+)$/;
const WORLD_DATA = /^([A-Z0-9]+\.RMB)(?:-(\d+)-building(\d+))?$/;

export const sha16 = (b) => createHash('sha256').update(b).digest('hex').slice(0, 16);

/**
 * The plan over a guild bundle, pure over the reader's own lists: which text asset is the manifest, which are
 * WorldData records (a whole `<BLOCK>.RMB` or one `<BLOCK>.RMB-<index>-building<n>`), which is the DLL (named, never
 * written), and which textures replace a classic record (`<archive>_<record>-<frame>`) against the pack's own sign.
 */
export function planGuildBundle(textAssets, textures, sign) {
  const plan = { manifest: null, world: [], dll: [], loose: [], own: [], refused: [] };
  for (const t of textAssets) {
    if (/\.dll$/i.test(t.name)) { plan.dll.push(t.name); continue; }
    if (/\.dfmod$/i.test(t.name)) { plan.manifest = t; continue; }
    const m = WORLD_DATA.exec(t.name);
    if (m) plan.world.push({ name: t.name, block: m[1], index: m[2] ? Number(m[2]) : null, record: m[3] ? Number(m[3]) : null, asset: t });
    else plan.refused.push(t.name);
  }
  for (const t of textures) {
    const m = LOOSE_TEXTURE.exec(t.name);
    if (m) plan.loose.push({ name: t.name, archive: Number(m[1]), record: Number(m[2]), frame: Number(m[3]), texture: t });
    else if (t.name === sign) plan.own.push({ name: t.name, texture: t });
    else plan.refused.push(t.name);
  }
  plan.world.sort((a, b) => (a.name < b.name ? -1 : 1));
  plan.loose.sort((a, b) => (a.name < b.name ? -1 : 1));
  return plan;
}

const textBytes = (t) => (t.bytes instanceof Uint8Array ? Buffer.from(t.bytes) : Buffer.from(t.text, 'utf8'));

/** Every file the pack takes, `path -> bytes`, with the textures read back and compared before they are handed on. */
export function guildPackFiles(plan, pack) {
  const out = {};
  if (plan.manifest) out[pack.manifest] = textBytes(plan.manifest);
  for (const w of plan.world) out[`WorldData/${w.name}.json`] = textBytes(w.asset);
  for (const t of [...plan.loose, ...plan.own]) {
    const img = t.texture.rgba();
    const { png } = encodeSprite(img);
    if (!sameOnScreen(img, readPng(png))) throw new Error(`${t.name}: the PNG read back differs from the texel`);
    out[`Textures/${t.name}.png`] = png;
  }
  return out;
}

/** The RW palette (DIRECTIVE 41): the hall records a handcrafted town may place, the sign that hangs over one, and
 *  the two classic sign records the pack re-skins. `law` names the law a hand-placed record reaches. */
export function guildPackPalette(name, pack, plan, guild) {
  const kits = plan.world.map((w) => ({
    id: `${name}.${w.block.slice(0, -4).toLowerCase()}${w.record == null ? '' : `-${w.index}-building${w.record}`}`,
    kind: w.record == null ? 'texture-set' : 'building',
    title: w.record == null ? `${w.block} (the whole block)` : `${w.block} record ${w.record} (BLOCKS.BSA ${w.index})`,
    law: w.record == null
      ? 'worldDataReplacement.js getDFBlockReplacementData (the whole RMB block, the hall and its street)'
      : 'worldDataReplacement.js getBuildingReplacementData (the record\'s two halves and its building data)',
    assets: [`vendor/${name}/WorldData/${w.name}.json`],
    target: w.record == null ? `block ${w.block} wherever MAPS.BSA lays it` : `block ${w.block} at BLOCKS.BSA index ${w.index}, record ${w.record}`,
    attach: ['room'],
    settings: {},
    record: { factionId: guild.factionId, guildGroup: guild.guildGroup, placed_by: 'table|rw' },
  }));
  kits.push({
    id: `${name}.sign`, kind: 'fixture', title: `${guild.title} sign`,
    law: 'src/world/packSignStandIns.js packSignAlias (classic signboard 43701, the pack\'s own face on it)',
    assets: [`vendor/${name}/Textures/${pack.sign}.png`],
    preview: `vendor/${name}/Textures/${pack.sign}.png`,
    target: 'a point on the hall\'s outside wall, the board hanging from it',
    attach: ['wall', 'point'],
    settings: { yaw: { type: 'float', min: 0, max: 360, default: 0 } },
    record: { modelId: pack.modelId, pictureArchive: pack.pictureArchive },
  });
  for (const t of plan.loose) {
    kits.push({
      id: `${name}.${t.name.replace(/-/g, '_')}`, kind: 'texture-set',
      title: `TEXTURE.0${t.archive} record ${t.record} (the sign's ${t.record === 13 ? 'post' : 'bracket'})`,
      law: 'src/systems/packDoors.js packTextureEntries (the loose-texture door: the record replaced wherever it is drawn)',
      assets: [`vendor/${name}/Textures/${t.name}.png`], preview: `vendor/${name}/Textures/${t.name}.png`,
      target: `every drawing of archive ${t.archive} record ${t.record}`, attach: ['dungeon'], settings: {},
    });
  }
  return {
    format: 'tuo-rw-palette', pack: name, version: pack.version,
    law: 'src/systems/guild/packGuildInstall.js installPackGuild (the guild and its halls) + src/world/packSignStandIns.js (the sign)',
    record: { placed_by: 'rw', kit: '<id>', at: '[x, y, z] (dungeon units)', settings: '{ per the kit }' },
    note: 'The halls are a town\'s buildings, not a dungeon\'s: the building records are placeable through the World lane and the sign is the fixture a hand-built hall hangs. One law, two placers - a stamped hall and a hand-placed one both reach installPackGuild\'s record.',
    bundle: `vendor/${name}/${pack.manifest}`,
    textures: [...plan.loose, ...plan.own].map((t) => `vendor/${name}/Textures/${t.name}.png`),
    kits,
  };
}

if (isMain(import.meta.url)) {
  const [name, src] = process.argv.slice(2);
  const pack = GUILD_PACKS[name];
  if (!pack || !src) { console.error(`usage: node tools/guildPackExtract.mjs <${Object.keys(GUILD_PACKS).join('|')}> "<path to .dfmod>" [--write]`); process.exit(2); }
  const write = process.argv.includes('--write');
  const bundle = readUnityBundle(new Uint8Array(readFileSync(src)));
  const manifest = bundle.textAssets.map((t) => { try { return JSON.parse(t.text); } catch { return null; } }).find((m) => m?.GUID);
  if (manifest?.GUID !== pack.guid) throw new Error(`the bundle is ${manifest?.ModTitle} (${manifest?.GUID}); ${name} is ${pack.guid}`);
  const plan = planGuildBundle(bundle.textAssets, bundle.textures, pack.sign);
  const files = guildPackFiles(plan, pack);
  files['rw-palette.json'] = Buffer.from(`${JSON.stringify(guildPackPalette(name, pack, plan, pack.guild), null, 1)}\n`, 'utf8');
  console.log(`${manifest.ModTitle} ${manifest.ModVersion}: ${plan.world.length} WorldData, ${plan.loose.length} loose textures, ${plan.own.length} own picture, dll ${plan.dll.join(', ') || 'none'}${plan.refused.length ? `, refused ${plan.refused.join(', ')}` : ''}`);
  for (const [rel, bytes] of Object.entries(files)) {
    const at = join(ROOT, 'vendor', name, rel);
    const had = existsSync(at) ? readFileSync(at) : null;
    const same = had && had.equals(bytes);
    console.log(`  ${same ? 'same' : had ? 'DIFFERS' : 'new '} ${rel} ${bytes.length} ${sha16(bytes)}`);
    if (!write) { if (had && !same) process.exitCode = 1; continue; }
    mkdirSync(dirname(at), { recursive: true });
    writeFileSync(at, bytes);
  }
}
