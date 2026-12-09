// @ts-check
// ER-3 (design "Stud Journal"): a writeable book that records each covering's pedigree, the conditions the world showed
// (what the breeder could see - the season, the place, the weather, the items - never the formula) and the outcome,
// with room for notes. Copies sell; copies can be forged - a forged copy carries a tell that a Vet's eye or a blood
// test on the foal finds. The journal is the breeder's own data; the server keeps the registry's.
import { tune } from './specTunables.js';
import { stream } from './seedStream.js';
import { readingLine } from './reading.js';

/** @typedef {{ id: string, sire: string, dam: string, at: number, circumstance: Readonly<Record<string, any>>, items: readonly string[], witness: string|null, outcome: any, note: string }} Entry */

/** @param {string} owner */
export const newJournal = (owner) => Object.freeze({ owner, entries: Object.freeze(/** @type {readonly Entry[]} */ ([])), copyOf: null, copiedBy: null, forged: false, tell: 0 });

const clean = (v) => (v == null ? null : typeof v === 'number' ? v : String(v));

/**
 * A covering goes in as the breeder saw it: the pair, the day, what the world recorded, the items used and the
 * witness. The circumstance is the formula grammar's field names so a reader can match a treatise against it.
 * @param {ReturnType<typeof newJournal>} j
 * @param {{ id: string, sire: string, dam: string, at: number, circumstance?: Record<string, any>, items?: readonly string[], witness?: string|null }} c
 */
export function recordCovering(j, c) {
  if (j.entries.some((e) => e.id === c.id)) return j;
  const circ = {};
  for (const k of ['season', 'biome', 'altitudeM', 'weather', 'moon', 'diet', 'work', 'coveredAt', 'coveredAltitudeM']) if (c.circumstance?.[k] != null) circ[k] = clean(c.circumstance[k]);
  const e = Object.freeze({ id: c.id, sire: c.sire, dam: c.dam, at: c.at, circumstance: Object.freeze(circ), items: Object.freeze([...(c.items ?? [])]), witness: c.witness ?? null, outcome: null, note: '' });
  return Object.freeze({ ...j, entries: Object.freeze([...j.entries, e]) });
}

/**
 * The outcome: the foal (or its death), the glint and the registry's reading when the breeder paid for one. A
 * covering not in the journal is left alone.
 * @param {ReturnType<typeof newJournal>} j @param {string} coveringId
 * @param {{ foal?: string|null, dead?: string|null, glint?: string|null, reading?: { kind: string, met: number, of: number }|null, spec?: string|null }} o
 */
export function recordOutcome(j, coveringId, o) {
  const i = j.entries.findIndex((e) => e.id === coveringId);
  if (i < 0) return j;
  const outcome = Object.freeze({ foal: o.foal ?? null, dead: o.dead ?? null, glint: o.glint ?? null, reading: o.reading ? Object.freeze({ kind: o.reading.kind, met: o.reading.met, of: o.reading.of }) : null, spec: o.spec ?? null });
  const entries = j.entries.map((e, k) => (k === i ? Object.freeze({ ...e, outcome }) : e));
  return Object.freeze({ ...j, entries: Object.freeze(entries) });
}

/** A note on a covering, cut at NOTE_MAX. @param {ReturnType<typeof newJournal>} j */
export function annotate(j, coveringId, note) {
  const i = j.entries.findIndex((e) => e.id === coveringId);
  if (i < 0) return j;
  const text = String(note ?? '').slice(0, tune('endurance.journal.NOTE_MAX'));
  return Object.freeze({ ...j, entries: Object.freeze(j.entries.map((e, k) => (k === i ? Object.freeze({ ...e, note: text }) : e))) });
}

const circWords = (c) => Object.entries(c).map(([k, v]) => `${k} ${v}`).join(', ') || 'nothing noted';
/** One entry's lines. @param {Entry} e */
export function entryLines(e) {
  const out = [`${e.sire} x ${e.dam}, day ${e.at}${e.witness ? `, witnessed by ${e.witness}` : ''}`, `Seen: ${circWords(e.circumstance)}.`];
  if (e.items.length) out.push(`Used: ${e.items.join(', ')}.`);
  if (e.outcome) {
    out.push(e.outcome.dead ? `The foal died (${e.outcome.dead}).` : e.outcome.foal ? `Foaled ${e.outcome.foal}${e.outcome.spec ? `, a ${e.outcome.spec}` : ''}.` : 'No foal yet.');
    if (e.outcome.glint) out.push(`A glint: ${e.outcome.glint}.`);
    if (e.outcome.reading) out.push(readingLine(e.outcome.reading));
  }
  if (e.note) out.push(`Note: ${e.note}`);
  return out;
}

/** The journal as book pages: a title page, then ENTRIES_PER_PAGE coverings a page. @param {ReturnType<typeof newJournal>} j */
export function journalPages(j) {
  const per = Math.max(1, Math.floor(tune('endurance.journal.ENTRIES_PER_PAGE')));
  const pages = [Object.freeze([{ text: `Stud Journal of ${j.owner}`, center: true }, '', ...(j.copyOf ? [{ text: `a copy made by ${j.copiedBy}`, center: true }] : []), `${j.entries.length} coverings.`])];
  for (let i = 0; i < j.entries.length; i += per) {
    const rows = [];
    for (const e of j.entries.slice(i, i + per)) { rows.push(...entryLines(e), ''); }
    pages.push(Object.freeze(rows));
  }
  return Object.freeze(pages);
}

/** A copy: the same entries under the copier's name, priced COPY_PRICE_GOLD; it names its source. @param {ReturnType<typeof newJournal>} j */
export const copyJournal = (j, by) => Object.freeze({ ...j, copyOf: j.copyOf ?? j.owner, copiedBy: by, forged: false, tell: 0 });
export const journalPrice = () => tune('endurance.journal.COPY_PRICE_GOLD');

/**
 * A forgery: a copy with entries changed (`edits` keyed by covering id, replacing fields of the entry or its outcome).
 * Its tell is 1 - FORGE_TELL_PER_PT a point of Forgery over FORGE_SKILL, floored at 0; under the skill the forgery is
 * plain (tell 1).
 * @param {ReturnType<typeof newJournal>} j @param {Record<string, Record<string, any>>} edits
 */
export function forgeJournal(j, by, edits, forgery) {
  const entries = j.entries.map((e) => {
    const ed = edits[e.id];
    if (!ed) return e;
    const { outcome, ...rest } = ed;
    return Object.freeze({ ...e, ...rest, outcome: outcome ? Object.freeze({ ...(e.outcome ?? {}), ...outcome }) : e.outcome });
  });
  const over = (forgery ?? 0) - tune('endurance.journal.FORGE_SKILL');
  const tell = over < 0 ? 1 : Math.max(0, 1 - over * tune('endurance.journal.FORGE_TELL_PER_PT'));
  return Object.freeze({ ...copyJournal(j, by), entries: Object.freeze(entries), forged: true, tell });
}

/**
 * Whether a reader catches a forgery: a blood test on a foal the journal names always does; a Vet at VET_READ_SKILL
 * draws against the tell off the copy's owner and copier; a plain reader never.
 * @param {ReturnType<typeof newJournal>} j @param {{ veterinary?: number, bloodTest?: boolean }} r
 */
export function journalGenuine(j, r = {}) {
  if (!j.forged) return { genuine: true, how: null };
  if (r.bloodTest) return { genuine: false, how: 'blood-test' };
  if ((r.veterinary ?? 0) >= tune('endurance.journal.VET_READ_SKILL')) {
    const d = stream(j.owner, j.copiedBy ?? '', 'forgery')();
    if (d < j.tell) return { genuine: false, how: 'vet' };
  }
  return { genuine: true, how: null };
}
