// @ts-check
// ONE LAW, TWO PLACERS. A built-in row and a Raven Wright file are the SAME `tuo-course v1`
// record, read by the same reader (courseSchema.readCourse) and marked by the same placer (courseSchema.signpostsOf);
// nothing downstream may ask which placer a course came from except by the record's own `placed_by`. This is the book
// both land in. A refused file is NAMED and SKIPPED, never thrown - the door's departure RW-MODS' placedInstances.js
// took (a half-copied content folder loses one course, never the mode).
import { readCourse, signpostsOf, offCourse, nearestOnRoute, SIGNPOST_ART, courseKm, tierOfKm } from './courseSchema.js';
import { BUILTIN_COURSES, ATLAS_COURSES } from './builtinCourses.js';

/** The two placers of as the record's `placed_by` names them. */
export const COURSE_PLACERS = Object.freeze(['builtin', 'rw']);

/** @typedef {import('./courseSchema.js').CourseRecord} CourseRecord */
/** @typedef {{ courses: CourseRecord[], problems: string[], refused: { id: string, why: string }[] }} CourseRead */
/** @typedef {{ byId: Map<string, CourseRecord>, order: string[] }} CourseBook */

/** The record a `tuo-course v1` file holds, or the bundle of them a folder may ship as one file. @param {any} json */
function recordsIn(json) {
  if (Array.isArray(json)) return json;
  if (json && typeof json === 'object' && Array.isArray(json.courses)) return json.courses;
  return [json];
}

/**
 * Read one file's records through the ONE reader: the courses it carries, and a problem line per record refused.
 * `held` lists the held ids the caller holds (ER-5: an atlas row and a held row are refused by name, never repaired).
 * @param {any} json @param {{ held?: readonly string[], from?: string }} [o] @returns {CourseRead}
 */
export function readCourseFile(json, o = {}) {
  const from = o.from ?? 'course';
  const courses = [];
  const problems = [];
  const refused = [];
  recordsIn(json).forEach((rec, i) => {
    const r = readCourse(rec, { held: o.held ?? [] });
    if (r.ok && r.course) { courses.push(r.course); return; }
    const id = rec && typeof rec.id === 'string' ? rec.id : `#${i}`;
    // `held` and `atlas` are the reader's BY-DESIGN refusals (ER-5: a row waiting on the atlas is not a broken file) -
    // they are counted, never warned about; only a record the reader calls invalid is a problem.
    if (r.why === 'held' || r.why === 'atlas') { refused.push({ id, why: r.why }); return; }
    problems.push(`${from}: ${id} refused (${r.why}${r.errors.length ? `: ${r.errors.join(', ')}` : ''})`);
  });
  return { courses, problems, refused };
}

/** A fresh book. The module keeps one for the game; a test makes its own so the two never share a row. @returns {CourseBook} */
export function newCourseBook() {
  return { byId: new Map(), order: [] };
}

const BOOK = newCourseBook();

/**
 * Put records into a book under a placer. A record whose `placed_by` is not the placer named is refused (an RW file
 * claiming `builtin` would shadow a shipped row through the back door); an id a book already holds is refused, the
 * row standing is kept - operator content never silently replaces a shipped course.
 * @param {string} placer @param {CourseRecord[]} records @param {{ book?: CourseBook, from?: string }} [o]
 * @returns {string[]} the problems
 */
export function addCourses(placer, records, o = {}) {
  const book = o.book ?? BOOK;
  const from = o.from ?? placer;
  const problems = [];
  for (const c of records) {
    if (c.placed_by !== placer) { problems.push(`${from}: ${c.id} says placed_by ${c.placed_by}, read as ${placer}`); continue; }
    if (book.byId.has(c.id)) { problems.push(`${from}: ${c.id} is already a ${book.byId.get(c.id).placed_by} course - kept`); continue; }
    book.byId.set(c.id, c);
    book.order.push(c.id);
  }
  return problems;
}

/** The shipped rows (ER-5's ten on the Daggerfall map; the atlas rows ride as held and are refused by the reader while the caller holds `nirn-isles`). @param {{ book?: CourseBook, held?: readonly string[] }} [o] */
export function installBuiltinCourses(o = {}) {
  const r = readCourseFile([...BUILTIN_COURSES, ...ATLAS_COURSES], { held: o.held ?? [], from: 'builtin' });
  return [...r.problems, ...addCourses('builtin', r.courses, { book: o.book, from: 'builtin' })];
}

/**
 * THE RAVEN WRIGHT DOOR: the editor's files, keyed by name, into the same book as the built-ins.
 * Operator-shipped content (content/courses/*.json), never a player's upload.
 * @param {Record<string, any>} named file name -> the file's parsed JSON @param {{ book?: CourseBook, held?: readonly string[] }} [o]
 */
export function installRwCourses(named, o = {}) {
  const problems = [];
  for (const name of Object.keys(named).sort()) {
    const r = readCourseFile(named[name], { held: o.held ?? [], from: name });
    problems.push(...r.problems, ...addCourses('rw', r.courses, { book: o.book, from: name }));
  }
  return problems;
}

/** @param {{ book?: CourseBook }} [o] */
export const allCourses = (o = {}) => (o.book ?? BOOK).order.map((id) => (o.book ?? BOOK).byId.get(id));
/** @param {string} id @param {{ book?: CourseBook }} [o] */
export const courseOf = (id, o = {}) => (o.book ?? BOOK).byId.get(id) ?? null;
/** @param {string} tier @param {{ book?: CourseBook }} [o] */
export const coursesOfTier = (tier, o = {}) => allCourses(o).filter((c) => c.tier === tier);
/** @param {string} placer @param {{ book?: CourseBook }} [o] */
export const coursesOfPlacer = (placer, o = {}) => allCourses(o).filter((c) => c.placed_by === placer);
/** @param {{ book?: CourseBook }} [o] */
export function clearCourses(o = {}) { const b = o.book ?? BOOK; b.byId.clear(); b.order.length = 0; }

/** The marks of a course in the book, whatever placed it: its own dragged set when it has one, the placer's else. @param {string} id @param {{ book?: CourseBook }} [o] */
export function signpostsFor(id, o = {}) {
  const c = courseOf(id, o);
  return c ? signpostsOf(c) : [];
}

/** ER-5's off-course law over a course in the book - the same answer for a built-in and an RW row. @param {string} id @param {{x:number,y:number}} pos @param {{ gatesPassed?: number, gateReached?: number, book?: CourseBook }} [r] */
export function offCourseOf(id, pos, r = {}) {
  const c = courseOf(id, { book: r.book });
  if (!c) return null;
  return offCourse(c, pos, { gatesPassed: r.gatesPassed, gateReached: r.gateReached });
}

/** What a course is worth saying in a list: the length the pixels give, the tier the length lands, the marks it carries. @param {CourseRecord} c */
export function courseCard(c) {
  const km = courseKm(c.points);
  const signs = signpostsOf(c);
  return {
    id: c.id, name: c.name, placed_by: c.placed_by, tier: c.tier, format_kind: c.format_kind,
    km, tierOfKm: tierOfKm(km), permadeath: c.permadeath,
    points: c.points.length, gates: c.points.filter((p) => p.kind === 'gate').length,
    signposts: signs.length, dragged: !!(c.signposts && c.signposts.length),
  };
}

/** The signpost's art for every placer alike (TEXTURE.212 record 6; ASSET RULE - never new art). */
export const signpostArt = () => SIGNPOST_ART;

export { nearestOnRoute };
