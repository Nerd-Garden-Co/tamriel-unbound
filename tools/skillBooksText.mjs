// M2-11: the skill books' readable text through MB-B's books door - one BOK file per title under
// vendor/skill-books/Books/ (the port's own encoder, systems/portBooks.js encodePortBook: a title page and what the
// book teaches, off the law's own tables) and the mapping Books/Mapping/SkillBooksPack.json (every entry IsUnique,
// so the shelf and loot draws never mint a plain book of a skill-book id - the items are the law's own).
//   node tools/skillBooksText.mjs            writes the 28 files + the mapping
//   node tools/skillBooksText.mjs --check    exits 1 when a file on disk differs from what it would write
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const { encodePortBook, BOOK_TITLE_FONT } = await import(new URL('../src/systems/portBooks.js', import.meta.url).href);
const S = await import(new URL('../src/systems/skillBooks/skillBookSubjects.js', import.meta.url).href);
const { SKILL_KEYS } = await import(new URL('../src/systems/skills.js', import.meta.url).href);

const BOOKS = join(ROOT, 'vendor', 'skill-books', 'Books');
const MAPPING = join(BOOKS, 'Mapping', 'SkillBooksPack.json');
const AUTHOR = 'Anonymous';
const skillWord = (id) => SKILL_KEYS[id].replace(/([a-z])([A-Z])/g, '$1 $2').replace('Hand To Hand', 'Hand-to-Hand');
const list = (ids) => ids.map(skillWord).join(', ').replace(/, ([^,]+)$/, ' and $1');

/** The pages: a title page, then what the book teaches and how far it reads, in the law's own words. */
function pages(title, grade, skillIds) {
  const teaches = skillIds ? `It teaches ${list(skillIds)}.` : 'It teaches three schools of magic among the six, chosen as the lessons begin.';
  const howFar = grade === 'II'
    ? 'A treatise of the second grade: it reads a primary skill to ninety, a major one to eighty, a minor one to seventy and any other to sixty, and only a skill already at forty can follow it.'
    : 'A primer of the first grade: it reads a primary skill to seventy, a major one to sixty, a minor one to fifty and any other to forty.';
  const cost = skillIds ? 'The first lesson costs an hour and your breath.' : 'The first lesson costs an hour, your breath and a quarter of your magicka.';
  return [
    [{ text: title, center: true, font: BOOK_TITLE_FONT }, '', { text: `by ${AUTHOR}`, center: true }, '', teaches, '', howFar, ''],
    ['Use the book to begin its study. The lessons land one after another over the days that follow, while you go about the world or rest from it, and the book is spent the moment they begin.', '', cost, ''],
  ];
}

const entries = [];
const files = [];
for (let i = 0; i < S.MOD_SUBJECT_SKILLS.length; i++) {
  files.push({ name: `SKILLBOOK-B${String(i).padStart(2, '0')}.TXT`, title: S.BASIC_TITLES[i], id: S.SKILL_BOOK_PACK_ID_BASE + i, grade: 'I', skills: S.MOD_SUBJECT_SKILLS[i] });
}
files.push({ name: 'SKILLBOOK-TOMES.TXT', title: S.TOMES_TITLE, id: S.SKILL_BOOK_PACK_ID_BASE + S.TOMES_ID_OFFSET, grade: 'I', skills: null });
for (let i = 0; i < S.MOD_SUBJECT_SKILLS.length; i++) {
  files.push({ name: `SKILLBOOK-A${String(i).padStart(2, '0')}.TXT`, title: S.ADVANCED_TITLES[i], id: S.SKILL_BOOK_PACK_ID_BASE + S.ADVANCED_ID_OFFSET + i, grade: 'II', skills: S.MOD_SUBJECT_SKILLS[i] });
}
files.push({ name: 'SKILLBOOK-TABLET.TXT', title: S.TABLET_TITLE, id: S.SKILL_BOOK_PACK_ID_BASE + S.TABLET_ID_OFFSET, grade: 'II', skills: null });

const check = process.argv.includes('--check');
let differs = 0;
mkdirSync(dirname(MAPPING), { recursive: true });
for (const f of files) {
  const bytes = encodePortBook({ title: f.title, author: AUTHOR, pages: pages(f.title, f.grade, f.skills) });
  const path = join(BOOKS, f.name);
  if (check) {
    if (!existsSync(path) || Buffer.compare(readFileSync(path), Buffer.from(bytes)) !== 0) { console.log(`differs: ${f.name}`); differs++; }
  } else writeFileSync(path, bytes);
  entries.push({ Name: f.name, Title: f.title, ID: f.id, IsUnique: true });
}
const mapping = JSON.stringify(entries, null, 2) + '\n';
if (check) {
  if (!existsSync(MAPPING) || readFileSync(MAPPING, 'utf8') !== mapping) { console.log('differs: Mapping/SkillBooksPack.json'); differs++; }
  console.log(differs ? `${differs} differ` : `${files.length} books + the mapping as written`);
  process.exit(differs ? 1 : 0);
}
writeFileSync(MAPPING, mapping);
console.log(`wrote ${files.length} books + ${MAPPING}`);
