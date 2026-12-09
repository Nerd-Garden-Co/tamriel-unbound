// The operator's ARENA2 is licensed content, so this file's output is built on the box and never committed.
// Usage: ARENA2_PATH=<dir> node tools/seedCareers.mjs [--arena2 <dir>] [--out <file>]
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ENEMY_BASICS, isClassEnemyId } from '../src/characters/enemy/enemyBasics.js';
import { BsaFile } from '../src/formats/bsaFile.js';
import { ClassFile } from '../src/formats/classFile.js';
import { isMain } from './lib/isMain.mjs';

// Every foe type the client's enemy table carries: the seed keys its careers by type, and the Go world spawns class foes too.
export const careerTypes = () => Object.keys(ENEMY_BASICS).map(Number).sort((a, b) => a - b);

const pad = (n, w) => String(n).padStart(w, '0');

// Monsters read ENEMY{nnn}.CFG inside MONSTER.BSA and class enemies CLASS{type - 128}.CFG as a loose file (enemyEntity.js
// :6-7 and :140). loadMonsterCareer's BSA parse is cached once per session, so this repeats its three reader lines to let one
// process read two archives. The Speed is the record's own u16, the same value the client paces by, and is never lowered.
export async function buildCareers(fetchBytes) {
  const careers = [];
  const bad = [];
  const bsa = new BsaFile(await fetchBytes('MONSTER.BSA'));
  for (const type of careerTypes()) {
    let bytes;
    let name;
    if (isClassEnemyId(type)) {
      name = `CLASS${pad(type - 128, 2)}.CFG`;
      try { bytes = await fetchBytes(name); } catch (e) { bad.push(`type ${type}: no ${name} (${e.message})`); continue; }
    } else {
      name = `ENEMY${pad(type, 3)}.CFG`;
      const idx = bsa.getRecordIndex(name);
      if (idx === -1) { bad.push(`type ${type}: no ${name} in MONSTER.BSA`); continue; }
      bytes = bsa.getRecordBytes(idx);
    }
    const cf = new ClassFile();
    cf.load(bytes);
    careers.push({ type, speed: cf.career.speed });
  }
  if (bad.length) throw new Error(`seedCareers: ${bad.join('; ')}`);
  return { careers };
}

export const arena2Fetch = (dir) => async (name) => new Uint8Array(readFileSync(join(dir, name)));

function parseArgs(argv) {
  const o = { arena2: process.env.ARENA2_PATH, out: null };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--arena2') o.arena2 = argv[++i];
    else if (argv[i] === '--out') o.out = argv[++i];
    else throw new Error(`seedCareers: unknown argument ${argv[i]}`);
  }
  if (!o.arena2) throw new Error('seedCareers: set ARENA2_PATH or pass --arena2 <dir>');
  return o;
}

async function main() {
  const { arena2, out } = parseArgs(process.argv.slice(2));
  const doc = JSON.stringify(await buildCareers(arena2Fetch(arena2)), null, 2) + '\n';
  if (out) writeFileSync(out, doc); else process.stdout.write(doc);
}

if (isMain(import.meta.url)) {
  main().catch((e) => { process.stderr.write(`${e.message}\n`); process.exit(1); });
}
