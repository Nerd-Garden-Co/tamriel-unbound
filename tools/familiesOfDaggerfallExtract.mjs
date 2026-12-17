#!/usr/bin/env node
// M2-13 (DIRECTIVE 42, MODS2-PLAN row M2-13): DIEP - Families of Daggerfall 1.1 (RosyTheRascal; Nexus 1053) out of the
// shipped bundle into vendor/families-of-daggerfall/ - the three dialogue tables (GreetingsAndSalutations,
// FamilyMatters, PlayerSays: four bands of lines each) and the link.xml / modsettings.json byte for byte, the manifest
// verbatim, the assembly byte for byte (read never run; its IL under il/ is the port's law - the bundle carries none
// of the nine C# the manifest names).
//
//   node tools/familiesOfDaggerfallExtract.mjs "<path to diep - families of daggerfall.dfmod>" [--write]
//
// Without --write every file is computed and compared with what the tree carries and a difference is an error.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readUnityBundle } from '../src/formats/unity/unityBundle.js';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const FOD_GUID = 'e17d1c80-92f4-4c10-b09c-ccce2280ad93';
export const PACK = 'families-of-daggerfall';
export const NEXUS = 1053;
export const VENDOR_DIR = `vendor/${PACK}`;
export const TABLES = Object.freeze(['GreetingsAndSalutations', 'FamilyMatters', 'PlayerSays']);
const sha = (b) => createHash('sha256').update(b).digest('hex');
const textBytes = (t) => (t.bytes instanceof Uint8Array ? Buffer.from(t.bytes) : Buffer.from(t.text, 'utf8'));

/** A table's bands: `Key,Value` rows, each value a list of lines split on `[/record]` - the mod's own grammar. */
export function parseBands(csv) {
  const bands = {};
  for (const line of csv.split(/\r?\n/)) {
    const m = /^(\d+),(.*)$/.exec(line);
    if (!m) continue;
    bands[m[1]] = m[2].split('[/record]').map((s) => s.trim()).filter(Boolean);
  }
  return bands;
}

export function familiesAssets(bundleBytes, { il = null } = {}) {
  const b = readUnityBundle(bundleBytes);
  const texts = new Map(b.textAssets.map((t) => [t.name, textBytes(t)]));
  const manifestName = [...texts.keys()].find((n) => /\.dfmod$/i.test(n));
  if (!manifestName) throw new Error('the bundle carries no manifest');
  const manifest = JSON.parse(texts.get(manifestName).toString('utf8'));
  if (manifest.GUID !== FOD_GUID) throw new Error(`the bundle is ${manifest.ModTitle} (${manifest.GUID}), not Families of Daggerfall (${FOD_GUID})`);
  const out = new Map();
  out.set(`${manifestName}.json`, texts.get(manifestName));
  const dll = [...texts.keys()].find((n) => /\.dll$/i.test(n));
  if (dll) out.set(dll, texts.get(dll));
  if (texts.has('modsettings')) out.set('modsettings.json', texts.get('modsettings'));
  if (texts.has('link')) out.set('link.xml', texts.get('link'));
  const bands = {};
  for (const t of TABLES) {
    if (!texts.has(t)) throw new Error(`the bundle lacks ${t}.csv`);
    out.set(`Text/${t}.csv`, texts.get(t));
    bands[t] = parseBands(texts.get(t).toString('utf8'));
  }
  const settings = JSON.parse(texts.get('modsettings').toString('utf8'));
  const keys = settings.Sections.flatMap((s) => s.Keys.map((k) => ({ name: k.Name, value: k.Value, description: k.Description })));
  out.set('pack.json', Buffer.from(`${JSON.stringify(familiesPackJson(manifest, keys), null, 2)}\n`));
  if (il) out.set('il/DIEP_Families_of_Daggerfall.il.txt', il);
  out.set('README.md', Buffer.from(familiesReadme({ manifest, bands, keys, bundleSha: sha(bundleBytes), out, manifestName, dll })));
  return { out, manifest, bands, keys, report: [`${manifest.ModTitle} ${manifest.ModVersion} by ${manifest.ModAuthor}: ${TABLES.map((t) => `${t} ${Object.keys(bands[t]).length} bands / ${Object.values(bands[t]).reduce((a, l) => a + l.length, 0)} lines`).join(', ')}; settings ${keys.map((k) => `${k.name}=${k.value}`).join(', ')}; dll ${dll ?? 'none'}; bundle sha256 ${sha(bundleBytes)}`] };
}

export function familiesPackJson(manifest, keys) {
  return {
    format: 'tuo-pack', name: PACK, title: manifest.ModTitle, version: manifest.ModVersion, author: manifest.ModAuthor,
    licence: "permission granted (owner's record 2026-11-29, DIRECTIVE 42); RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02)",
    kind: 'data', group: 'world',
    switch: { default: true, description: `Families of Daggerfall: the people of a home carry one family name, greet by their own disposition, the windows of each building light and darken by its trade's hours, and a home entered after dark goes dark around an intruder who may be caught (Nexus ${NEXUS}). The three feature switches (${keys.map((k) => k.name).join(', ')}) are the ruleset's (DIRECTIVE 47).` },
    online: 'player',
    credits: {
      what: 'The three dialogue tables (Text/*.csv), link.xml and modsettings.json byte for byte, the manifest verbatim, the assembly byte for byte with its IL dump (il/, read never run): the law restated in src/systems/living/families/ and crates/tuo-living/src/families/',
      terms: 'Permission granted to Tamriel Unbound by the author (owner\'s record 2026-11-29, DIRECTIVE 42); RECORDED (owner holds the author\'s written permission, DIRECTIVE 132, 2026-12-02) - see vendor/families-of-daggerfall/README.md',
      contact: `${manifest.ModAuthor} (${manifest.ContactInfo})`, link: `https://www.nexusmods.com/daggerfallunity/mods/${NEXUS}`,
    },
    registry: {
      takes: 'the three dialogue tables, link.xml, modsettings.json and the manifest verbatim; the assembly byte for byte with its IL dump (il/; the bundle carries none of the nine C# the manifest names); the four laws restated off the IL - window lights by trade and hour, the family name per home and race names for the elf and beast flats, the lights-out break-in with its stealth check, the greeting bands',
      upstream: manifest.ModAuthor,
      readFrom: `shipped \`.zip\` \`Families of Daggerfall-Windows-1053-1-1-2026-06-21T14-59Z\` (Nexus ${NEXUS}), its \`diep - families of daggerfall.dfmod\` opened by tools/familiesOfDaggerfallExtract.mjs with the tree's UnityFS reader; the DLL dumped with tools/ilDump.py, read never run`,
      permission: "granted (owner 2026-11-29, DIRECTIVE 42: permission granted for every E:\\Mods2 mod); the author's own words are not in the archive",
      slice: 'M2-13 (DIRECTIVE 42 d)', sourceRecord: '-',
    },
  };
}

export function familiesReadme({ manifest, bands, keys, bundleSha, out, manifestName, dll }) {
  const files = [...out.keys()].filter((k) => !k.endsWith('README.md')).sort();
  const deps = (manifest.Dependencies ?? []).map((d) => `\`${d.Name}\``).join(', ');
  return `**${manifest.ModTitle} ${manifest.ModVersion}** for Daggerfall Unity, by **${manifest.ModAuthor}** (shipped archive \`Families of Daggerfall-Windows-1053-1-1-2026-06-21T14-59Z\`, Nexus mod ${NEXUS}; GUID \`${manifest.GUID}\`). The mod's own description: "${manifest.ModDescription}". Its manifest depends on ${deps}.

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 42): permission is granted for every mod of E:\\Mods2.** RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

WHAT IT IS. The bundle ships no C# (the manifest names nine sources compiled into \`${dll}\`), so the law was read off the assembly's IL (\`il/\`, tools/ilDump.py; read, never run) and restated in \`src/systems/living/families/\` with its Rust twin in \`crates/tuo-living/src/families/\` (the Families of Daggerfall design notes give every rule with its IL offsets):
- **Window lights by trade** (LightsOutScript::ShouldEnableEmissiveForBuildingType): each building type's windows glow inside its own hours - an alchemist 7-22, an armorer 8-19, a bank 8-17, a bookseller 8-21, a clothier 8-19, a furniture store 6-20, a gem store 8-18, a general store 6-23, a library 8-23, a guild hall 8-23, a pawn shop 8-20, a weapon smith 8-20; temples, taverns and palaces always; houses by the day's three bands (day 8-17, evening 6-8 and 17-18, night otherwise - HandleNewHourEvent).
- **A home's family** (FamilyNameModifier): one surname per home seeded by the building (\`<mapId>-<location>-<buildingKey>\`): a Redguard surname in the Hammerfell regions, "son of <first name>" in the High Rock regions, a Breton surname elsewhere; the elf and beast flats of archives 1300-1305 get a race first name (Dark Elf 1300, High Elf 1301, Wood Elf 1302, Khajiit 1305) and - the High Elves - one of twelve "of <Summerset town>" surnames.
- **Lights out and the break-in** (LightsOutScript::TurnOutTheLights, PeriodicStealthCheckCoroutine): inside a building outside its trade's hours (houses 18-6, a house for sale always; taverns, temples, palaces never; factions 42, 108 and 77 never) the lamps go out, the music stops and crickets play; in a Residence with no faction a stealth check runs every seven seconds - clamp01(0.5 - Stealth/180 + Luck/1000 + U(-0.1, 0.1)) + 0.1 per tenth-second run, x3.5 + 0.1 with a guard dog about - and a failed check is "You've been caught!", Trespassing then Breaking and Entering, and city guards at the way in; a passed one tallies Stealth.
- **Greetings** (CustomTalkManager::GetGreeting): each resident keeps one of ${Object.keys(bands.GreetingsAndSalutations).length} bands by the hash of their display name and greets with a line of it; the same band answers "family" (FamilyMatters) and the player's own openers (PlayerSays).
- **The pickpocket boost** (CustomNPCBridge): Pickpocket raised to 100 while a resident is robbed and put back after - carried as data in the design notes, not ported (the port's crime law is its own).

The three feature switches the mod ships (${keys.map((k) => `\`${k.name}\`: ${k.description}`).join('; ')}) change what every player in a room sees and are G keys (DIRECTIVE 47): \`families.enabled\`, \`families.lightsOut\`, \`families.breakIn\`, \`families.names\` tunables, never a player row.

The tables (\`Text/*.csv\`, \`Key,Value\`; a value's lines split on \`[/record]\`): ${Object.entries(bands).map(([t, b]) => `${t} ${Object.keys(b).length} bands, ${Object.values(b).reduce((a, l) => a + l.length, 0)} lines`).join('; ')}. \`%pcf\` and \`%oth\` are Daggerfall's own macros.

- bundle sha256 \`${bundleSha}\`
- the manifest \`${manifestName}\` verbatim

What is NOT here: the nine C# sources (not in the bundle), the custom talk window's own textures (Rosy's Resources ships the faces and buttons it draws). Nothing here is run.

| file | bytes | sha256 (first 16) |
|---|---|---|
${files.map((k) => `| \`${k}\` | ${out.get(k).length} | \`${sha(out.get(k)).slice(0, 16)}\` |`).join('\n')}
`;
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const src = args.find((a) => !a.startsWith('--'));
  if (!src) { console.error('usage: node tools/familiesOfDaggerfallExtract.mjs "<diep - families of daggerfall.dfmod>" [--write]'); process.exit(2); }
  const ilPath = join(ROOT, VENDOR_DIR, 'il/DIEP_Families_of_Daggerfall.il.txt');
  const il = existsSync(ilPath) ? readFileSync(ilPath) : null;
  const { out, report } = familiesAssets(new Uint8Array(readFileSync(src)), { il });
  console.log(report.join('\n'));
  const dir = join(ROOT, VENDOR_DIR);
  if (write) {
    for (const [rel, b] of out) { mkdirSync(dirname(join(dir, rel)), { recursive: true }); writeFileSync(join(dir, rel), b); }
    console.log(`wrote ${out.size} files under ${VENDOR_DIR}/`);
  } else {
    const problems = [];
    for (const [rel, b] of out) {
      const p = join(dir, rel);
      if (!existsSync(p)) problems.push(`${rel}: missing`);
      else if (!readFileSync(p).equals(b)) problems.push(`${rel}: differs`);
    }
    const walk = (d, rel) => { for (const f of readdirSync(d)) { const r = rel ? `${rel}/${f}` : f; if (statSync(join(d, f)).isDirectory()) walk(join(d, f), r); else if (!out.has(r) && r !== 'il/DIEP_Families_of_Daggerfall.il.txt') problems.push(`${r}: not the bundle's`); } };
    if (existsSync(dir)) walk(dir, '');
    if (problems.length) { console.error(`${problems.length} differences from the tree:\n  ${problems.join('\n  ')}`); process.exit(1); }
    console.log(`the tree carries every file, byte for byte (${out.size} files)`);
  }
}
