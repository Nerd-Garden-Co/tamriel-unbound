// @ts-check
// THE ITEMS - the mod's four rows (ItemTemplates.json, group 9 Books, registered at import) and the port's
// manual (ItemTemplates.tuo.json); the mint off the four constructors (the subject roll, the red cover roll); the
// use (UseItem's bars in the IL's order, the mod's ReadingPrompt, then a PLAN into the training queue instead of
// the mod's hour of tallies); the install: the handlers, the two loot hooks, the six pictures through the door.
import MOD_TEMPLATES_JSON from '../../../vendor/skill-books/ItemTemplates.json' with { type: 'json' };
import TUO_TEMPLATES_JSON from '../../../vendor/skill-books/ItemTemplates.tuo.json' with { type: 'json' };
import { registerCustomTemplates, registerItemUseHandler, setItemFields, mintCondition } from '../item/itemTemplates.js';
import { addVendorTextures } from '../textureReplacement.js';
import { liveStat } from '../statMods.js';
import { registerContainerLootHandler } from '../containerLoot.js';
import { registerEnemyDeathHandler } from '../../scenes/corpseMarker.js';
import { tune } from './skillBooksTunables.js';
import {
  BASIC_SKILL_BOOK, ADVANCED_SKILL_BOOK, TOMES_OF_ARCANE_KNOWLEDGE, TABLET_OF_ARCANE_KNOWLEDGE, MASTERS_MANUAL, SKILL_BOOK_TEMPLATES,
  gradeOfTemplate, gradeIntelligenceMin, gradeNeedsMagicka,
} from './skillBookGrades.js';
import {
  BASIC_TITLES, ADVANCED_TITLES, TOMES_TITLE, TABLET_TITLE, ROLLED_SUBJECT_COUNT, packIdFor, subjectIdOf, skillBookSubject, manualSubject,
} from './skillBookSubjects.js';
import { newTrainingQueue, restoreTrainingQueue, planTraining, enqueueTraining, advanceTraining } from './trainingQueue.js';
import { skillBooksOn, skillBookPromptOn, skillBooksHost, trainingNow, ladderFor, laddersFor, SKILL_BOOKS_VENDOR } from './skillBooksDoor.js';
import { rangeInt, skillBookForDeath, skillBooksForShelf } from './skillBookLoot.js';

/** The mod's four rows verbatim and the manual's, registered at import. */
export const SKILL_BOOK_TEMPLATE_ROWS = Object.freeze([...MOD_TEMPLATES_JSON, ...TUO_TEMPLATES_JSON].map((t) => Object.freeze({ ...t })));
registerCustomTemplates(SKILL_BOOK_TEMPLATE_ROWS);
export const SKILL_BOOK_GROUP = 'Books';
/** DyeColors.Red - the cover half the basic and advanced books get. */
export const RED_COVER = 2;
export const isSkillBook = (item) => SKILL_BOOK_TEMPLATES.includes(item?.templateIndex);

/** The mod's refusals and lines, verbatim. */
export const SKILL_BOOK_TEXT = Object.freeze({
  enemies: 'There are enemies nearby.',
  intelligence: 'Your intelligence is too low to learn anything from this book.',
  stamina: 'You do not have the stamina to study.',
  magicka: 'You do not have the magical energies to study.',
  prompt: 'Do you wish to spend an hour studying?',
  wornBook: 'The book is so old and worn it has become unreadable.',
  wornTomes: 'The tomes have become so worn you are no longer able to decipher them.',
  wornTablet: 'The tablet cracks, and the magic energies within fades away.',
});

/** A book's title by template and subject (GetSkillBookName; the magic books' fixed names). */
export function skillBookTitle(template, subject) {
  if (template === BASIC_SKILL_BOOK) return BASIC_TITLES[subject] ?? null;
  if (template === ADVANCED_SKILL_BOOK) return ADVANCED_TITLES[subject] ?? null;
  if (template === TOMES_OF_ARCANE_KNOWLEDGE) return TOMES_TITLE;
  if (template === TABLET_OF_ARCANE_KNOWLEDGE) return TABLET_TITLE;
  return null;
}

/**
 * The four constructors: a basic / advanced book rolls its subject Range(0, 13) (or takes the one set, the console
 * command's messageSet) and then a red cover on Range(1, 3) > 1; the tomes and the tablet are fixed. `message` is the
 * pack book id of the subject; `name` the title the sheet shows.
 */
export function createSkillBook(template, rolls = Math.random, subject = null) {
  if (!SKILL_BOOK_TEMPLATES.includes(template) || template === MASTERS_MANUAL) return null;
  const rolled = template === BASIC_SKILL_BOOK || template === ADVANCED_SKILL_BOOK;
  const s = rolled ? (subject ?? rangeInt(0, ROLLED_SUBJECT_COUNT, rolls)) : 0;
  const item = { group: SKILL_BOOK_GROUP, templateIndex: template, material: 0, flags: 0, variant: 0, message: packIdFor(template, s), stackCount: 1, name: skillBookTitle(template, s) };
  if (rolled && rangeInt(1, tune('skillbooks.mint.RED_ROLL_MAX'), rolls) > tune('skillbooks.mint.RED_OVER')) item.dyeColor = RED_COVER;
  return mintCondition(setItemFields(item));
}

/** A master's manual from an authoring record (skillBookAuthoring.js manualRecord): one skill, the author's name on it. */
export function createMastersManual(record) {
  const item = { group: SKILL_BOOK_GROUP, templateIndex: MASTERS_MANUAL, material: 0, flags: 0, variant: 0, message: record.message, stackCount: 1, name: record.title, authored: { by: record.author ?? null, skill: record.skill } };
  return mintCondition(setItemFields(item));
}

/** The subject a book carries, or null for a book outside the pack's ids. */
export function subjectOfItem(item) {
  const id = subjectIdOf(item?.templateIndex, item?.message);
  if (!id) return null;
  if (id.startsWith('manual:')) return manualSubject(Number(id.slice(7)), item.name ?? "Master's Manual");
  return skillBookSubject(id);
}

/** The character's queue, minted or restored from a save's plain record on first touch. */
export function trainingQueueOf(entity) {
  if (!entity.skillTraining || !Array.isArray(entity.skillTraining.jobs) || !Number.isInteger(entity.skillTraining.nextId)) entity.skillTraining = restoreTrainingQueue(entity.skillTraining) ?? newTrainingQueue();
  return entity.skillTraining;
}

const refused = (text) => ({ kind: 'refused', refused: true, text });

/** UseItem's bars, in the IL's order: enemies near, the grade's Intelligence, the stamina, a magic book's magicka. */
export function skillBookRefusal(item, entity, grade = gradeOfTemplate(item.templateIndex)) {
  if (skillBooksHost()?.enemiesNearby?.()) return SKILL_BOOK_TEXT.enemies;
  if (liveStat(entity, 'intelligence') < gradeIntelligenceMin(grade)) return SKILL_BOOK_TEXT.intelligence;
  if ((entity.fatigue ?? 0) <= tune('skillbooks.read.FATIGUE_MIN')) return SKILL_BOOK_TEXT.stamina;
  if (gradeNeedsMagicka(grade) && (entity.magicka ?? 0) <= Math.trunc((entity.maxMagicka ?? 0) * tune('skillbooks.grade.M.MAGICKA_SHARE'))) return SKILL_BOOK_TEXT.magicka;
  return null;
}

/** ReadingBook's costs: the fatigue, a magic book's quarter magicka, the hour raised through the host. */
export function studyCosts(entity, grade) {
  entity.fatigue = (entity.fatigue ?? 0) - tune('skillbooks.read.FATIGUE_COST');
  if (gradeNeedsMagicka(grade)) entity.magicka = (entity.magicka ?? 0) - Math.trunc((entity.maxMagicka ?? 0) * tune('skillbooks.grade.M.MAGICKA_SHARE'));
  skillBooksHost()?.raiseMinutes?.(tune('skillbooks.read.LESSON_MINUTES'));
}

/** The worn line by template (ReadingBook's three), when a reading that taught nothing wore the book out. */
export const wornText = (template) => (template === TABLET_OF_ARCANE_KNOWLEDGE ? SKILL_BOOK_TEXT.wornTablet : template === TOMES_OF_ARCANE_KNOWLEDGE ? SKILL_BOOK_TEXT.wornTomes : SKILL_BOOK_TEXT.wornBook);

const hoursText = (seconds) => { const h = seconds / 3600; return h >= 1 ? `${Math.round(h * 10) / 10} hours` : `${Math.max(1, Math.round(seconds / 60))} minutes`; };
const removeFrom = (collection, item) => { const i = Array.isArray(collection) ? collection.indexOf(item) : -1; if (i >= 0) collection.splice(i, 1); return i >= 0; };

/**
 * The book's plan into the queue (ReadingBook's second half, rebuilt): nothing to train pays the hour and wears the
 * book as the mod did; a plan the queue refuses costs nothing; a plan accepted costs the hour, consumes the book
 * and answers the jobs. Pure but for the entity, the collection and the host's clock.
 */
export function beginTraining(item, collection, entity, rolls = Math.random) {
  const grade = gradeOfTemplate(item.templateIndex);
  const subject = subjectOfItem(item);
  if (!grade || !subject) return refused(SKILL_BOOK_TEXT.wornBook);
  const ladder = ladderFor(entity, subject.ladder);
  const queue = trainingQueueOf(entity);
  const now = trainingNow();
  const plan = planTraining({ subject, grade, ladder, rolls, queue, title: item.name ?? subject.title, author: item.authored?.by ?? null });
  if (plan.verdict === 'too-advanced') return { kind: 'skillBook', item, planned: false, verdict: plan.verdict, text: plan.text };
  if (plan.verdict === 'nothing-new') {
    studyCosts(entity, grade);
    item.currentCondition = (item.currentCondition ?? 1) - 1;
    if (item.currentCondition <= 0) { removeFrom(collection, item); return { kind: 'skillBook', item, planned: false, verdict: plan.verdict, worn: true, text: wornText(item.templateIndex) }; }
    return { kind: 'skillBook', item, planned: false, verdict: plan.verdict, text: plan.text };
  }
  const put = enqueueTraining(queue, plan.jobs, now);
  if (!put.ok) return { kind: 'refused', refused: true, queueRefused: put.refused, text: put.refused === 'queue-full' ? 'Your mind is full: finish or set aside a study first.' : 'You have too much study ahead of you already.' };
  studyCosts(entity, grade);
  removeFrom(collection, item);
  const seconds = plan.jobs.reduce((a, j) => a + j.pointSeconds.reduce((x, y) => x + y, 0), 0);
  const names = plan.skills;
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return { kind: 'skillBook', item, planned: true, verdict: plan.verdict, jobs: put.ids, skills: names, seconds, text: `You begin studying ${item.name ?? subject.title}: ${list} will train over ${hoursText(seconds)}.` };
}

/**
 * The registered use handler (ItemHelper.RegisterCustomItem's UseItem): null when the pack is off or the item is no
 * skill book (the ladder goes on); a refusal; the prompt (the P key) unless `confirmed`; else the plan.
 * @param {any} item @param {any[]} collection @param {{ entity?: any, rolls?: () => number, confirmed?: boolean }} [opts]
 */
export function useSkillBook(item, collection, { entity = null, rolls = Math.random, confirmed = false } = {}) {
  if (!skillBooksOn() || !isSkillBook(item) || !entity) return null;
  const grade = gradeOfTemplate(item.templateIndex);
  const r = skillBookRefusal(item, entity, grade);
  if (r) return refused(r);
  if (skillBookPromptOn() && !confirmed) return { kind: 'skillBookPrompt', item, text: SKILL_BOOK_TEXT.prompt };
  return beginTraining(item, collection, entity, rolls);
}

/** The clock's tick for one character: what landed and the line to say (the host calls it each frame or on load). */
export function skillBooksFrame(entity, now = trainingNow()) {
  if (!skillBooksOn() || !entity?.skillTraining?.jobs?.length) return null;
  const r = advanceTraining(trainingQueueOf(entity), now, laddersFor(entity));
  if (r.text) skillBooksHost()?.say?.(r.text);
  return r;
}

/** The pictures: the mod's six at their own size; the manual draws the red advanced cover under its own archive 557 (555/556 are Paints And Dyes'). */
export const SKILL_BOOK_TEXTURES = Object.freeze([
  Object.freeze({ archive: 551, record: 0, dye: null, file: '551_0-0' }),
  Object.freeze({ archive: 551, record: 0, dye: 'Red', file: '551_0-0_Red' }),
  Object.freeze({ archive: 552, record: 0, dye: null, file: '552_0-0' }),
  Object.freeze({ archive: 552, record: 0, dye: 'Red', file: '552_0-0_Red' }),
  Object.freeze({ archive: 553, record: 0, dye: null, file: '553_0-0' }),
  Object.freeze({ archive: 554, record: 0, dye: null, file: '554_0-0' }),
  Object.freeze({ archive: 557, record: 0, dye: null, file: '552_0-0_Red' }),
]);
export const skillBookTextureUrl = (file) => new URL(`../../../vendor/skill-books/Textures/${file}.png`, import.meta.url).href;

/** OnEnemyDeath's handler: a body that rolls a book carries it, worn by the divisor. */
export function skillBookDeathDrop(entity, { rolls = Math.random, luck = 50 } = {}) {
  if (!skillBooksOn() || !entity || !Array.isArray(entity.items)) return null;
  const r = skillBookForDeath({ affinity: entity.basics?.affinity, mobileType: entity.mobileType, luck, rolls });
  if (!r) return null;
  const item = createSkillBook(r.template, rolls);
  item.currentCondition = Math.trunc((item.currentCondition ?? 0) / r.conditionDivisor);
  entity.items.push(item);
  return item;
}
/** OnLootSpawned's handler: a bookseller's shelf gets its books. */
export function skillBookShelfStock(args) {
  if (!skillBooksOn() || !Array.isArray(args?.items)) return [];
  const rolls = args.rolls ?? Math.random;
  const out = skillBooksForShelf({ containerType: args.containerType, buildingType: args.buildingType, quality: args.quality, rolls }).map((t) => createSkillBook(t, rolls));
  args.items.push(...out);
  return out;
}

let _installed = false;
/** Once, at the scene boot (Init): the five use handlers, the two loot hooks, the pictures on the texture door. */
export function installSkillBooks({ fetchBytes = null } = {}) {
  if (_installed) return 0;
  _installed = true;
  const use = (item, collection, opts) => useSkillBook(item, collection, opts);
  use.usable = () => skillBooksOn();
  for (const t of SKILL_BOOK_TEMPLATES) registerItemUseHandler(t, use);
  registerEnemyDeathHandler(SKILL_BOOKS_VENDOR, (entity, opts = {}) => { skillBookDeathDrop(entity, opts); });
  registerContainerLootHandler(SKILL_BOOKS_VENDOR, (a) => { skillBookShelfStock(a); });
  const load = fetchBytes ?? (async (file) => {
    const r = await fetch(skillBookTextureUrl(file));
    if (!r.ok) throw new Error(`skill-books ${file}: ${r.status}`);
    return new Uint8Array(await r.arrayBuffer());
  });
  return addVendorTextures(SKILL_BOOK_TEXTURES.map((e) => ({ archive: e.archive, record: e.record, frame: 0, dye: e.dye, standIn: true, lazy: true, fileName: e.file, load: () => load(e.file) })));
}
export function _resetSkillBooksInstall() { _installed = false; }
