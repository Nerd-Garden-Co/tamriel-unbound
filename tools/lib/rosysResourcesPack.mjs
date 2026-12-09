// M2-13: what tools/rosysResourcesExtract.mjs writes beside the data - the Raven Wright palette (DIRECTIVE 41), the
// pack manifest and the README - every line a function of the bundle's own facts, nothing named that the bundle does
// not name (a model's purpose is not in the archive: an entry says what it is made of, not what it is for).
import { createHash } from 'node:crypto';

export const PACK = 'rosys-resources';
export const NEXUS = 1053;
/** The six bed cloths the pack recolours Daggerfall's three beds (41000-41002) in: the material suffix is the cloth. */
export const BED_CLOTHS = Object.freeze({ B: 'blue', Br: 'brown', G: 'green', O: 'orange', P: 'purple', Y: 'yellow' });
/** The eighteen beds: 42069 + 3 x cloth + bed (the mesh is Daggerfall's `model4100<n>-node`, the cloth the suffix). */
export const BED_FIRST = 42069;
export const BED_LAST = 42086;
/** The assembly's activations (vendor/rosys-resources/il/, CustomBedActivator::Start): a bed rests, the organ (classic
 *  41120) plays the clip, 69471 steps to the nearest 199/13 marker and 69472 to the nearest 199/14 (a cell's way in and
 *  out), each at 3.2 m. */
export const ACTIVATIONS = Object.freeze({ sleep: Object.freeze([41000, 41001, 41002, ...Array.from({ length: 18 }, (_, i) => BED_FIRST + i)]), organ: 41120, cellIn: 69471, cellOut: 69472, reach: 3.2 });
/** FlowerDeActivator: the DET pieces hidden while the player is inside (its TargetModelIds) and the chimneys it nudges. */
export const HIDDEN_INDOORS = Object.freeze([45084, 45116, 45117, 45086, 45120, 45122, 45076, 45077]);
export const CHIMNEYS = Object.freeze([41116, 41117]);

const sha16 = (b) => createHash('sha256').update(b).digest('hex').slice(0, 16);

/** A mesh's size in metres (the AABB's full extent at the root's scale) and the band the decor catalogue would put it in. */
export function sizeOf(prefab, mesh) {
  const s = prefab.scale ?? [1, 1, 1];
  const e = mesh.aabb.extent;
  const dims = [e[0] * 2 * s[0], e[1] * 2 * s[1], e[2] * 2 * s[2]].map((v) => Math.round(v * 1000) / 1000);
  const radius = Math.hypot(e[0] * s[0], e[1] * s[1], e[2] * s[2]);
  return { dims, radius: Math.round(radius * 1000) / 1000, band: radius < 0.4 ? 'small' : radius < 1.2 ? 'medium' : 'large' };
}

function bedOf(id) {
  if (id < BED_FIRST || id > BED_LAST) return null;
  const k = id - BED_FIRST;
  const cloth = Object.keys(BED_CLOTHS)[Math.floor(k / 3)];
  return { bed: 41000 + (k % 3), cloth, colour: BED_CLOTHS[cloth] };
}

/** What a prefab is, from the bundle alone: a bed (its classic bed and cloth), a re-export of a classic model (the
 *  mesh's `model<id>-node` name), a cell door (the activation), or the pack's own piece. */
export function describe(id, prefab, facts) {
  const bed = bedOf(id);
  if (bed) return { title: `Bed ${bed.bed} in ${bed.colour} cloth`, what: `Daggerfall's bed ${bed.bed} re-meshed with the pack's ${bed.colour} cloth (TEXTURE.090 records 5-7 recoloured); rests the player as the bed does (SleepActivator)`, act: 'sleep' };
  const re = /^model(\d+)-node$/.exec(prefab.mesh ?? '');
  if (id === facts.cellIn) return { title: 'Cell way in (69471)', what: `a re-export of Daggerfall's model ${re?.[1] ?? '?'} with the pack's own picture; activated, steps the player to the nearest TEXTURE.199 record 13 marker (EnterActivator)`, act: 'cellIn' };
  if (id === facts.cellOut) return { title: 'Cell way out (69472)', what: `a re-export of Daggerfall's model ${re?.[1] ?? '?'} with the pack's own picture; activated, steps the player to the nearest TEXTURE.199 record 14 marker (ExitActivator)`, act: 'cellOut' };
  if (re) return { title: `Piece ${id} (over Daggerfall's ${re[1]})`, what: `a re-export of Daggerfall's model ${re[1]} wearing the pack's own picture(s) ${prefab.pictures.join(', ') || '(classic records)'}`, act: null };
  return { title: `Piece ${id}`, what: `the pack's own mesh ${prefab.mesh} wearing ${prefab.pictures.join(', ') || 'classic records'}`, act: null };
}

/** The palette (DIRECTIVE 41): one `fixture` entry per prefab the door draws, one `flat` entry per record of the pack's
 *  own flat archive; each prefab entry carries the housing catalogue's facts (size band, placement) for M2-13's law. */
export function rosysResourcesPalette(facts) {
  const { manifest, index, meshes, meta } = facts;
  const consts = { cellIn: ACTIVATIONS.cellIn, cellOut: ACTIVATIONS.cellOut };
  const fixtures = Object.keys(index).map(Number).sort((a, b) => a - b).map((id) => {
    const p = index[String(id)];
    const d = describe(id, p, consts);
    const size = sizeOf(p, meshes[p.mesh]);
    const assets = [`vendor/${PACK}/Models/${meshes[p.mesh].bin}`, ...p.pictures.map((n) => `vendor/${PACK}/Textures/${n}.png`)];
    return {
      id: `${PACK}.model-${id}`, kind: 'fixture', title: d.title,
      law: 'src/world/rosysResources.js installRosysResources (the vendored-prefab door, world/vendoredPrefabs.js) - a hand-placed record is a model record at `at` with `yaw`',
      assets, preview: p.pictures.length ? `vendor/${PACK}/Textures/${p.pictures[0]}.png` : undefined,
      target: 'a point of a room or a yard, the model stood on its lowest vertex',
      attach: ['floor', 'point'],
      settings: { yaw: { type: 'float', min: 0, max: 360, default: 0 }, scale: { type: 'float', min: 0.25, max: 4, default: 1 } },
      record: { model: id, placed_by: 'rw' },
      housing: { size: size.band, dims: size.dims, radius: size.radius, placement: 'floor', act: d.act, what: d.what },
    };
  });
  const flatRecords = new Map();
  for (const m of meta) {
    const r = /^(\d+)_(\d+)-(\d+)$/.exec(m.name);
    if (!r || Number(r[1]) <= 511) continue;
    const key = `${r[1]}_${r[2]}`;
    if (!flatRecords.has(key)) flatRecords.set(key, { archive: Number(r[1]), record: Number(r[2]), frames: [], w: m.width, h: m.height });
    flatRecords.get(key).frames.push(m.name);
  }
  const flats = [...flatRecords.values()].sort((a, b) => a.archive - b.archive || a.record - b.record).map((f) => ({
    id: `${PACK}.flat-${f.archive}_${f.record}`, kind: 'flat', title: `Flat ${f.archive}/${f.record} (${f.w}x${f.h}, ${f.frames.length} frame${f.frames.length === 1 ? '' : 's'})`,
    law: 'src/systems/packTextures.js (the loose texture door) - a billboard of archive 56790 drawn from the pack\'s picture; a hand-placed record is a flat record at `at`',
    assets: f.frames.sort().map((n) => `vendor/${PACK}/Textures/${n}.png`), preview: `vendor/${PACK}/Textures/${f.frames.sort()[0]}.png`,
    target: 'a point of a room, the billboard stood on its foot', attach: ['floor', 'point'],
    settings: { scale: { type: 'float', min: 0.25, max: 4, default: facts.billboards?.[f.frames[0]]?.scaleX ?? 1 } },
    record: { flat: [f.archive, f.record], placed_by: 'rw' },
  }));
  return {
    format: 'tuo-rw-palette', pack: PACK, version: manifest.ModVersion,
    law: 'src/world/rosysResources.js (the pack on the vendored-prefab door + the loose texture door); src/systems/housing/ (the hotspot catalogue reads each fixture entry\'s `housing` block)',
    record: { placed_by: 'rw', model: '<id> (a fixture)', flat: '[archive, record] (a flat)', at: '[x, y, z] (room frame)', settings: '{ per the entry }' },
    note: 'The prefabs are furniture and props the DIEP mods lay in homes (Rosy\'s Residences places them by id). What each is FOR is not in the archive: an entry says what it is made of and how big it is, and the housing law bands it by size. The beds and the two cell doors are named from the assembly\'s own activation table.',
    bundle: `vendor/${PACK}/RosysResources - Windows.dfmod.json`,
    textures: meta.map((m) => `vendor/${PACK}/Textures/${m.name}.png`),
    sounds: facts.clips.filter((c) => c.carried).map((c) => `vendor/${PACK}/Sound/${c.name}.ogg`),
    models: [...new Set(Object.keys(index).map((id) => `vendor/${PACK}/Models/${meshes[index[id].mesh].bin}`))].sort(),
    fixtures, flats,
  };
}

export function rosysResourcesPackJson(facts) {
  const { manifest } = facts;
  return {
    format: 'tuo-pack', name: PACK, title: manifest.ModTitle, version: manifest.ModVersion, author: manifest.ModAuthor,
    licence: "permission granted (owner's record 2026-11-29, DIRECTIVE 42); RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02)",
    kind: 'data', group: 'world',
    switch: { default: true, description: `Rosy's Resources: the DIEP furniture and props (${Object.keys(facts.index).length} models, ${facts.meta.length} pictures) drawn from the pack's own meshes wherever a layout or a player places them; the recoloured beds rest the player as Daggerfall's do (Nexus ${NEXUS}). The player-housing catalogue reads the same pieces.` },
    online: 'player',
    credits: {
      what: `The DIEP's custom resources as data: ${Object.keys(facts.index).length} prefabs with their meshes and materials, ${facts.meta.length} pictures, ${Object.keys(facts.billboards).length} billboard scales and the organ clip, out of the shipped bundle; the assembly's three activations restated (beds rest, the organ plays, the cell doors step to their markers)`,
      terms: 'Permission granted to Tamriel Unbound by the author (owner\'s record 2026-11-29, DIRECTIVE 42); RECORDED (owner holds the author\'s written permission, DIRECTIVE 132, 2026-12-02) - see vendor/rosys-resources/README.md',
      contact: `${manifest.ModAuthor} (${manifest.ContactInfo})`, link: `https://www.nexusmods.com/daggerfallunity/mods/${NEXUS}`,
    },
    registry: {
      takes: `${Object.keys(facts.index).length} prefabs (Models/: meshes, materials, index), ${facts.meta.length} pictures lossless (Textures/), ${Object.keys(facts.billboards).length} billboard xml as scales, the organ clip ${facts.clips.some((c) => c.carried) ? 'remuxed to Ogg' : 'NOT carried (no setup header)'}, the manifest verbatim, the assembly byte for byte with its IL dump (il/, read never run); the activation table restated as data (src/world/rosysResources.js)`,
      upstream: manifest.ModAuthor,
      readFrom: `shipped \`.zip\` \`Rosy's Resources-Windows-1053-1-1-2026-06-21T15-00Z\` (Nexus ${NEXUS}; bundle sha256 ${facts.bundleSha256.slice(0, 16)}), read with the tree's UnityFS reader by tools/rosysResourcesExtract.mjs`,
      permission: "granted (owner 2026-11-29, DIRECTIVE 42: permission granted for every E:\\Mods2 mod); the author's own words are not in the archive",
      slice: 'M2-13 (DIRECTIVE 42 d)', sourceRecord: '-',
    },
  };
}

export function rosysResourcesReadme(facts, out) {
  const { manifest, index, meshes, materials, meta, billboards, clips, classicNamed, stats } = facts;
  const files = [...out.keys()].filter((k) => !k.endsWith('README.md')).sort();
  const rows = files.map((k) => `| \`${k}\` | ${out.get(k).length} | \`${sha16(out.get(k))}\` |`).join('\n');
  const beds = Object.keys(index).map(Number).filter((id) => id >= BED_FIRST && id <= BED_LAST).length;
  return `**${manifest.ModTitle} ${manifest.ModVersion}** for Daggerfall Unity, by **${manifest.ModAuthor}** (shipped archive \`Rosy's Resources-Windows-1053-1-1-2026-06-21T15-00Z\`, Nexus mod ${NEXUS}; GUID \`${manifest.GUID}\`). The mod's own description: "${manifest.ModDescription}".

**Permission: granted. The owner's record, 2026-11-29 (DIRECTIVE 42): permission is granted for every mod of E:\\Mods2.** RECORDED (owner holds the author's written permission, DIRECTIVE 132, 2026-12-02).

WHAT IT IS. The furniture and props the DIEP mods (Rosy's Residences, Families of Daggerfall) lay in Daggerfall's homes: ${Object.keys(index).length} prefabs, each one node with a mesh, a renderer and (mostly) a mesh collider - ${beds} of them Daggerfall's three beds re-meshed in six cloths (blue, brown, green, orange, purple, yellow: TEXTURE.090 records 5-7 recoloured, the suffix of each material names the cloth), ${Object.keys(index).length - beds} the pack's own pieces (meshes \`69420\`..\`69473\`, some re-exports of classic models named \`model<id>-node\`). The port draws them through the vendored-prefab door (\`src/world/vendoredPrefabs.js\`, Rust \`crates/tuo-world/src/standins/vendored.rs\`): the mesh at the root's scale, each submesh on its slot's picture. WHAT EACH PIECE IS FOR is not in the archive and is not invented: the palette names what a piece is made of and how big it is; the beds and the two cell doors are named from the assembly's own activation table.

THE ASSEMBLY (\`DIEP - Rosy's Resources.dll\`, read never run; its IL under \`il/\`) does three things, restated in \`src/world/rosysResources.js\`: (1) CustomBedActivator registers a rest activation at 3.2 m on the beds 41000-41002 and 42069-42086 (SleepActivator: the game's own rest window, refused with the game's own words when enemies are near, the player swims or rest is prevented), an organ activation on classic model 41120 (OrganActivator: "You play a tune." and the clip \`Organ.ogg\` at half the sound volume), and two cell-door activations - 69471 steps the player to the nearest TEXTURE.199 record 13 marker, 69472 to the nearest record 14; (2) FlowerDeActivator hides eight DET pieces (${HIDDEN_INDOORS.join(', ')}) while the player is inside a building and nudges the chimneys (${CHIMNEYS.join(', ')}) up - a host fix for the Unity scene, recorded, not ported.

THE SLOT LAW. A material named for a classic record outright (\`TEXTURE.090_5\`, \`TEXTURE.000_78\`) resolves to that record and the player's own art draws it - the pack's copy of the picture rides along as data and never draws; a material named with a suffix (\`TEXTURE.090_5-1B\`, the blue cloth; \`TEXTURE.000_78A\`, a colour-only variant) is the pack's own picture where it has one, else the record it varies. ${stats.slots} renderer slots: ${stats.pack} wear a pack picture, ${stats.classic} a classic record, ${stats.none} nothing. The pictures named as classic records (${[...classicNamed.keys()].join(', ') || 'none'}) are carried but never draw for the same reason.

Read out of the shipped bundle with the client's own \`src/formats/unity/unityBundle.js\` by \`tools/rosysResourcesExtract.mjs\`; every picture is written as an indexed PNG where it fits one and RGBA where it does not, read back and compared with the texel before it is written, so nothing is resampled or repainted. The organ clip is the bundle's FSB5 Vorbis packets remuxed into Ogg untouched (${clips.map((c) => `${c.name}: ${c.carried ? `setup header \`${c.setup}\`` : `NOT carried - ${c.why}`}`).join('; ')}). Re-run the tool without \`--write\` to prove the tree carries every file byte for byte.

- bundle sha256 \`${facts.bundleSha256}\` (${facts.bundleBytes} bytes)
- ${Object.keys(meshes).length} meshes, ${facts.verts} vertices, ${facts.tris} triangles; ${Object.keys(materials).length} materials; ${meta.length} pictures (${facts.indexed} indexed PNG); ${Object.keys(billboards).length} billboard xml (\`Textures/billboards.json\`)

What is NOT here: the two C# sources the manifest names (\`CustomBedActivator.cs\`, \`FlowerDeActivator.cs\`) are not in the bundle - only the assembly, dumped as IL; the \`.asset\` import sidecars and the \`.dae\`/\`.fbx\` sources Unity compiled into the meshes. Nothing here is run.

| file | bytes | sha256 (first 16) |
|---|---|---|
${rows}
`;
}
