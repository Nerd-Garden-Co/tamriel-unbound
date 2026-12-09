// @ts-check
// THE TRAINING QUEUE (EVE Online) - a book is a PLAN (one job per subject skill, each point priced off the
// grind baseline x the grade's ratio / the learner's speed), the queue trains FIFO on a real clock (the server's
// online, the local one offline), points land at their own second, a finished job starts the next at its end, a
// cancel keeps what landed. Pure over a ladder and a clock; the host answers both.
import { tune } from './skillBooksTunables.js';
import { capLevelFor, gradeFloor, gradeTimeRatio, skillVerdict } from './skillBookGrades.js';
import { subjectSkillsAtPlan } from './skillBookSubjects.js';
import { classicMinutesToRealSeconds, intelligenceSpeed } from './skillGrind.js';

/** @typedef {import('./skillGrind.js').Ladder} Ladder */
/**
 * @typedef {object} TrainingJob
 * @property {number} id
 * @property {string} ladder
 * @property {string|number} skill
 * @property {string} skillName
 * @property {number} from
 * @property {number} to
 * @property {string} grade
 * @property {string} subject
 * @property {string} title
 * @property {string|null} author
 * @property {number[]} pointSeconds   each point's own length
 * @property {number|null} startedAt    seconds on the queue's clock; null while queued behind another
 * @property {number} landed
 */
/** @typedef {{ jobs: TrainingJob[], nextId: number }} TrainingQueue */

export const newTrainingQueue = () => ({ jobs: [], nextId: 1 });

/** The verdict words, the mod's lines (ReadingBook's three boxes). */
export const PLAN_TEXT = Object.freeze({
  tooAdvanced: 'This book is too advanced for you.',
  nothingNew: 'You spend an hour reading, but learn nothing new.',
});

/**
 * One skill's plan under a grade: its cap and floor, the mod's verdict, and the seconds per point when it trains.
 * @param {Ladder} ladder
 */
export function planSkill(ladder, key, grade, subjectCap = null, subjectFloor = null, fromOverride = null) {
  const level = ladder.levelOf(key);
  const from = fromOverride ?? level;
  const cap = capLevelFor(grade, ladder.classOf(key), from, ladder.maxOf(key), subjectCap);
  const floor = subjectFloor ?? gradeFloor(grade);
  const verdict = skillVerdict(from, floor, cap);
  const speed = intelligenceSpeed(ladder.intelligence());
  const ratio = gradeTimeRatio(grade);
  const pointSeconds = [];
  if (verdict === 'train') {
    for (let l = from; l < cap; l++) pointSeconds.push((classicMinutesToRealSeconds(ladder.grindMinutesPerPoint(key, l)) * ratio) / speed);
  }
  return { key, name: ladder.nameOf(key), level, from, cap, floor, verdict, pointSeconds };
}

/**
 * The plan a book makes: every subject skill judged, a job for each that trains. The verdict is the mod's: 'planned'
 * when any trains; else 'too-advanced' when none stood above its cap (all under the floor); else 'nothing-new'.
 * A skill already queued extends from the queued job's end (or is refused as queued when that reaches the cap).
 * @param {{ subject: import('./skillBookSubjects.js').SkillBookSubject, grade: string, ladder: Ladder, rolls: () => number, queue?: TrainingQueue|null, title?: string, author?: string|null }} a
 */
export function planTraining({ subject, grade, ladder, rolls, queue = null, title = subject.title, author = null }) {
  const skills = subjectSkillsAtPlan(subject, rolls);
  const plans = [];
  let anyAbove = false;
  const jobs = [];
  for (const key of skills) {
    const queued = queue ? queue.jobs.filter((j) => j.ladder === ladder.name && String(j.skill) === String(key)) : [];
    const queuedTo = queued.length ? Math.max(...queued.map((j) => j.to)) : null;
    const p = planSkill(ladder, key, grade, subject.cap, subject.floor, queuedTo == null ? null : Math.max(queuedTo, ladder.levelOf(key)));
    plans.push(p);
    if (p.verdict === 'above') { anyAbove = true; continue; }
    if (p.verdict !== 'train') continue;
    jobs.push({ id: 0, ladder: ladder.name, skill: key, skillName: p.name, from: p.from, to: p.cap, grade, subject: subject.id, title, author, pointSeconds: p.pointSeconds, startedAt: null, landed: 0 });
  }
  const verdict = jobs.length ? 'planned' : anyAbove ? 'nothing-new' : 'too-advanced';
  return { verdict, plans, jobs, skills: jobs.map((j) => j.skillName), text: verdict === 'too-advanced' ? PLAN_TEXT.tooAdvanced : verdict === 'nothing-new' ? PLAN_TEXT.nothingNew : null };
}

export const jobSeconds = (job) => job.pointSeconds.reduce((a, b) => a + b, 0);
/** Seconds of training still ahead in the queue at `now` (the head's remaining and every job behind it). */
export function queuedSeconds(queue, now) {
  let total = 0;
  for (const j of queue.jobs) total += remainingSeconds(j, now);
  return total;
}
export function remainingSeconds(job, now) {
  const whole = jobSeconds(job);
  if (job.startedAt == null) return whole - job.pointSeconds.slice(0, job.landed).reduce((a, b) => a + b, 0);
  return Math.max(0, job.startedAt + whole - now);
}

/**
 * The jobs accepted into the queue at `now` - all or none: refused `queue-full` past MAX_JOBS, `queue-hours` past
 * MAX_TOTAL_HOURS ahead. The head starts at once.
 */
export function enqueueTraining(queue, jobs, now) {
  if (!jobs.length) return { ok: false, refused: 'nothing-to-train', ids: [] };
  if (queue.jobs.length + jobs.length > tune('skillbooks.queue.MAX_JOBS')) return { ok: false, refused: 'queue-full', ids: [] };
  const ahead = queuedSeconds(queue, now) + jobs.reduce((a, j) => a + jobSeconds(j), 0);
  if (ahead > tune('skillbooks.queue.MAX_TOTAL_HOURS') * 3600) return { ok: false, refused: 'queue-hours', ids: [] };
  const ids = [];
  for (const j of jobs) {
    const job = { ...j, id: queue.nextId++, pointSeconds: [...j.pointSeconds], startedAt: null, landed: 0 };
    queue.jobs.push(job);
    ids.push(job.id);
  }
  if (queue.jobs[0].startedAt == null) queue.jobs[0].startedAt = now;
  return { ok: true, refused: null, ids };
}

const pointEnd = (job, n) => job.startedAt + job.pointSeconds.slice(0, n + 1).reduce((a, b) => a + b, 0);

/**
 * The clock's tick: every point whose second has come lands on the ladder (a point the character already reached by
 * other means lands silently), a finished job leaves and the next starts at its end second. Answers what landed and
 * which jobs completed (the host's "You learn more about the skill X" line).
 * @param {TrainingQueue} queue @param {number} now @param {(name: string) => Ladder|null} ladders
 */
export function advanceTraining(queue, now, ladders) {
  const landed = [];
  const completed = [];
  while (queue.jobs.length) {
    const job = queue.jobs[0];
    if (job.startedAt == null) job.startedAt = now;
    const ladder = ladders(job.ladder);
    while (job.landed < job.pointSeconds.length && pointEnd(job, job.landed) <= now) {
      const to = job.from + job.landed + 1;
      const raised = ladder ? ladder.raise(job.skill, to) : false;
      job.landed++;
      landed.push({ id: job.id, skill: job.skill, skillName: job.skillName, to, raised, at: pointEnd(job, job.landed - 1) });
    }
    if (job.landed < job.pointSeconds.length) break;
    const end = job.pointSeconds.length ? pointEnd(job, job.landed - 1) : job.startedAt;
    queue.jobs.shift();
    completed.push(job);
    if (queue.jobs.length) queue.jobs[0].startedAt = end;
  }
  return { landed, completed, text: completed.length ? learnedText(completed.map((j) => j.skillName)) : null };
}

/** ReadingBook's learned line, by count: one skill, two, three (the mod's three shapes; more join with commas). */
export function learnedText(names) {
  if (!names.length) return PLAN_TEXT.nothingNew;
  if (names.length === 1) return `You learn more about the skill ${names[0]}.`;
  return `You learn more about the skills ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}.`;
}

/** A job out of the queue: what landed stays; a cancelled head hands its clock to the next at `now`. */
export function cancelTraining(queue, id, now) {
  const i = queue.jobs.findIndex((j) => j.id === id);
  if (i < 0) return false;
  const [gone] = queue.jobs.splice(i, 1);
  if (i === 0 && queue.jobs.length && queue.jobs[0].startedAt == null) queue.jobs[0].startedAt = now;
  return gone;
}

/** The rows a window draws: each job's skill, from -> to, the points landed, and the seconds left at `now`. */
export const queueSummary = (queue, now) => queue.jobs.map((j) => ({ id: j.id, skill: j.skillName, from: j.from, to: j.to, landed: j.landed, points: j.pointSeconds.length, grade: j.grade, title: j.title, remaining: remainingSeconds(j, now), active: j.startedAt != null }));

/** The queue as a save or a server record (plain data), and back. */
export const trainingQueueData = (queue) => ({ nextId: queue.nextId, jobs: queue.jobs.map((j) => ({ ...j, pointSeconds: [...j.pointSeconds] })) });
export function restoreTrainingQueue(data) {
  const q = newTrainingQueue();
  if (!data || !Array.isArray(data.jobs)) return q;
  q.nextId = Number.isInteger(data.nextId) ? data.nextId : 1;
  for (const j of data.jobs) {
    if (!j || !Array.isArray(j.pointSeconds)) continue;
    q.jobs.push({ ...j, pointSeconds: j.pointSeconds.map(Number), landed: j.landed | 0, startedAt: j.startedAt == null ? null : Number(j.startedAt) });
    q.nextId = Math.max(q.nextId, (j.id | 0) + 1);
  }
  return q;
}
