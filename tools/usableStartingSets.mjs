#!/usr/bin/env node
// M2-5 (DIRECTIVE 42 (a)): the eighteen classic starting sets - ARENA2's CLASS00..17.CFG read through Usable Starting
// Equipment's law (systems/usableStartingEquipment/startingSetLaw.js) - written as the pack's data,
// vendor/usable-starting-equipment/StartingSets.json. The quest table names the step each start's quest logs when it
// offers the set (quest/questPatches.js). test/systems/usableStartingEquipment.test.js pins the file equal to this.
//
//   ARENA2_PATH=<arena2> node tools/usableStartingSets.mjs [--write]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ClassFile } from '../src/formats/classFile.js';
import { CLASS_CAREERS } from '../src/systems/chargen.js';
import { usableSetFor, FALLBACK } from '../src/systems/usableStartingEquipment/startingSetLaw.js';
import { STARTING_SET_STEP } from '../src/systems/quest/questPatches.js';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const SETS_FILE = 'vendor/usable-starting-equipment/StartingSets.json';

/** The careers off ARENA2, in file order. */
export function classicCareers(arena2) {
  return CLASS_CAREERS.map((name, i) => {
    const cf = new ClassFile();
    cf.load(new Uint8Array(readFileSync(join(arena2, `CLASS${String(i).padStart(2, '0')}.CFG`))));
    return { classIndex: i, name: cf.career.name || name, career: cf.career };
  });
}

/** The pack's data as text. */
export function startingSetsJson(arena2) {
  const sets = classicCareers(arena2).map(({ classIndex, name, career }) => ({ classIndex, name, items: usableSetFor(career, classIndex, false, FALLBACK) }));
  const doc = {
    format: 'tuo-starting-sets',
    pack: 'usable-starting-equipment',
    quests: { _STARTIB: STARTING_SET_STEP, _STARTHD: STARTING_SET_STEP },
    fallback: FALLBACK.map((f) => [...f]),
    sets,
  };
  return `${JSON.stringify(doc, null, 2)}\n`;
}

if (isMain(import.meta.url)) {
  const arena2 = process.env.ARENA2_PATH;
  if (!arena2 || !existsSync(join(arena2, 'CLASS00.CFG'))) { console.error('set ARENA2_PATH to a folder holding CLASS00..17.CFG'); process.exit(2); }
  const text = startingSetsJson(arena2);
  const out = join(ROOT, SETS_FILE);
  if (process.argv.includes('--write')) { writeFileSync(out, text); console.log(`wrote ${SETS_FILE}`); }
  else if (existsSync(out) && readFileSync(out, 'utf8') === text) console.log(`${SETS_FILE} is current`);
  else { console.error(`${SETS_FILE} differs from the law (run with --write)`); process.exit(1); }
}
