// ER-3: writes vendor/tuo-stud-lore/Books/*.TXT (the BOK bytes of systems/endurance/loreBooks.js's rows through
// portBooks.js's encoder) and Books/Mapping/StudLore.json. Run from the clone root: node tools/studLoreBooks.mjs
// (`--check` compares and writes nothing). The header price is the lore tunable's; the reader's classic-price law
// does not apply to a pack book (its name is not BOK-).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

globalThis.localStorage = undefined;
globalThis.window = undefined;
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { BREADCRUMBS, breadcrumbBook, breadcrumbMapping } = await import('../src/systems/endurance/loreBooks.js');
const { tune } = await import('../src/systems/endurance/specTunables.js');
const { encodePortBook } = await import('../src/systems/portBooks.js');

const check = process.argv.includes('--check');
const dir = join(root, 'vendor', 'tuo-stud-lore', 'Books');
mkdirSync(join(dir, 'Mapping'), { recursive: true });
let differ = 0;
const put = (path, bytes) => {
  const same = existsSync(path) && Buffer.compare(readFileSync(path), Buffer.from(bytes)) === 0;
  if (!same) differ++;
  if (!check && !same) writeFileSync(path, bytes);
};
for (const b of BREADCRUMBS) {
  const bytes = encodePortBook(breadcrumbBook(b));
  new DataView(bytes.buffer).setUint32(224, tune('endurance.lore.BOOK_PRICE_GOLD'), true);
  put(join(dir, b.name), bytes);
}
put(join(dir, 'Mapping', 'StudLore.json'), Buffer.from(JSON.stringify(breadcrumbMapping(), null, 2) + '\n'));
console.log(`${BREADCRUMBS.length} books, ${differ} ${check ? 'differ' : 'written'}`);
if (check && differ) process.exit(1);
