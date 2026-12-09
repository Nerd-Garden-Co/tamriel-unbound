// The Bay's tavern bed table: every tavern interior (an RMB sub-record whose building type is Tavern) with the
// rest markers its flats carry. A room is one bed per marker, so the table is what an inn's room-letting law
// counts beds from. The rest marker is the editor's flat at texture archive 199 record 4 (DFU's Rest marker);
// a tavern with no such flat holds no bed and is still listed, so the histogram covers every interior.
// It reads BLOCKS.BSA from the player's own ARENA2 through the port's BlocksFile; the servers hold none.
//
// Usage: ARENA2_PATH=/path/to/arena2 node tools/tavernBeds.mjs [--write | --check]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './lib/isMain.mjs';
import { BlocksFile, BLOCK_TYPES } from '../src/formats/blocksFile.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const OUT_FILE = join(ROOT, 'vendor/housing/tavern-beds.json');
export const TAVERN_BUILDING_TYPE = 15;
export const REST_TEXTURE = Object.freeze({ archive: 199, record: 4 });

const isRestFlat = (f) => f.textureArchive === REST_TEXTURE.archive && f.textureRecord === REST_TEXTURE.record;

export function tavernInteriors(blocks) {
  const out = [];
  let rmbBlocks = 0;
  for (let b = 0; b < blocks.count; b++) {
    const name = blocks.getBlockName(b);
    if (!name || !name.endsWith('.RMB')) continue;
    rmbBlocks++;
    const dfBlock = blocks.readClassicBlock(b);
    if (!dfBlock) throw new Error(`${name} does not read`);
    if (dfBlock.type !== BLOCK_TYPES.Rmb) continue;
    const { fldHeader, subRecords } = dfBlock.rmbBlock;
    for (let i = 0; i < fldHeader.numBlockDataRecords; i++) {
      if (fldHeader.buildingDataList[i].buildingType !== TAVERN_BUILDING_TYPE) continue;
      const markers = subRecords[i].interior.blockFlatObjectRecords.filter(isRestFlat).map((f) => [f.xPos, f.yPos, f.zPos]);
      out.push({ block: name, sub: i, buildingType: TAVERN_BUILDING_TYPE, beds: markers.length, markers });
    }
  }
  out.sort((a, b) => (a.block < b.block ? -1 : a.block > b.block ? 1 : a.sub - b.sub));
  return { taverns: out, rmbBlocks };
}

export function buildTable(blocks) {
  const { taverns, rmbBlocks } = tavernInteriors(blocks);
  const max = taverns.reduce((m, t) => Math.max(m, t.beds), 0);
  const histogram = new Array(max + 1).fill(0);
  for (const t of taverns) histogram[t.beds]++;
  const blockSet = new Set(taverns.map((t) => t.block));
  return {
    schema: 1,
    source: 'BLOCKS.BSA via src/formats/blocksFile.js (tools/tavernBeds.mjs)',
    buildingType: TAVERN_BUILDING_TYPE,
    markerTexture: [REST_TEXTURE.archive, REST_TEXTURE.record],
    rmbBlocks,
    blocksWithTavern: blockSet.size,
    interiors: taverns.length,
    beds: taverns.reduce((s, t) => s + t.beds, 0),
    histogram,
    taverns,
  };
}

export function renderTable(table) {
  return JSON.stringify(table) + '\n';
}

export function deriveTable(arena2) {
  const blocks = new BlocksFile();
  if (!blocks.load(new Uint8Array(readFileSync(join(arena2, 'BLOCKS.BSA'))))) throw new Error('BLOCKS.BSA is not a name-record archive');
  return buildTable(blocks);
}

if (isMain(import.meta.url)) {
  const A = process.env.ARENA2_PATH;
  if (!A) { console.error('set ARENA2_PATH'); process.exit(2); }
  const text = renderTable(deriveTable(A));
  const table = JSON.parse(text);
  const summary = { interiors: table.interiors, beds: table.beds, histogram: table.histogram, rmbBlocks: table.rmbBlocks, blocksWithTavern: table.blocksWithTavern };
  if (process.argv.includes('--check')) {
    const onDisk = existsSync(OUT_FILE) ? readFileSync(OUT_FILE, 'utf8') : null;
    const same = onDisk === text;
    console.log(JSON.stringify({ check: same ? 'match' : 'drift', file: OUT_FILE, ...summary }));
    process.exit(same ? 0 : 1);
  }
  if (process.argv.includes('--write')) writeFileSync(OUT_FILE, text);
  console.log(JSON.stringify({ wrote: process.argv.includes('--write'), ...summary }));
}
