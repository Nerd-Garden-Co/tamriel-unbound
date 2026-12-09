// @ts-check
// THE STORYLINES INSTALLED - a folder the loader globbed (scenes/quest/questData.js, or the
// harness's disk read) becomes a line the game knows: its line in qlLines.js's registry, its sheets under its family,
// its service record beside the claims' table, its reward extras, its ladder rung and the elite tiers it counts. One
// door, `installStorylineFolder`; the duplicate rule is here and nowhere else.
//
// THE DUPLICATE RULE (asked for one, documented): A LINE ID OR A STEP NAME ALREADY KNOWN IS REFUSED, THE
// EARLIER STANDS - the shipped fourteen first (their ids key the service's witness table and their steps the sheet pins:
// a pack that shadowed one would be paid by the service for a line it did not play), then packs in the loader's order
// (vendor folder, then line folder, both by name). A refused pack is a problem the loader warns of and
// `storylineProblems()` lists for the Mods pane and the editor; its scripts never reach the machine, so no quest of a
// refused pack can start. Nothing is repaired: one problem refuses the whole folder.
import { readStoryline, lineOfStoryline, sheetsOfStoryline, serviceOfStoryline, STORYLINE_MANIFEST } from './qlStoryline.js';
import { registerLine, unregisterLines, isLineQuest, lineById } from './qlLines.js';
import { registerSheets, unregisterSheets } from './qlSheets.js';
import { registerFamily, unregisterFamilies } from './qlFamilies.js';
import { registerServiceLine, unregisterServiceLines } from '../../net/questlineClaims.js';
import { registerEliteFoeTiers, resetEliteFoeTiers } from './qlEliteFoe.js';
import { t } from '../textManager.js';

/** The family a pack's sheets are filed under when its manifest names none. */
export const PACK_FAMILY = 'Questlines';

const installed = new Map();   // line id -> { story, source, scripts }
const problems = [];           // [{ source, problems: [...] }] - every folder refused, with why

/** A storyline's reward extras by step: quest -> outcome id (or `*`) -> { marks?, recipes? } (qlStoryline.js rewardRecordOf). */
export const rewardExtrasOf = (questName) => {
  for (const { story } of installed.values()) { const x = story.rewards?.[questName]; if (x) return x; }
  return null;
};
/** The ladder rungs the installed storylines claim: `[{ guild, rank, line }]` (qlLadders.js draws each on its guild's rung). */
export const ladderRungs = () => [...installed.values()].filter(({ story }) => story.ladder).map(({ story }) => ({ guild: story.ladder.guild, rank: story.ladder.rank, line: lineById(story.id) }));
/** The installed storylines, in install order: `[{ id, source, story }]`. */
export const installedStorylines = () => [...installed.values()].map(({ story, source }) => ({ id: story.id, source, story }));
/** Every folder refused, with why. */
export const storylineProblems = () => problems.map((p) => ({ ...p, problems: [...p.problems] }));

/**
 * A storyline installed from its manifest and scripts: the line, its sheets, its service record, its extras. `taken(q)`
 * answers whether a quest name is already the loader's (a DFU quest, a mod's, a start's) - a step that would shadow one
 * is refused with the folder. Answers `{ ok, id, problems, scripts }`; the scripts are the loader's to key, by name.
 * @param {{ story: any, scripts: Record<string, string>, problems?: string[] }} read @param {{ source: string, taken?: (q: string) => boolean }} where
 */
export function installStoryline({ story, scripts, problems: found = [] }, { source, taken = () => false }) {
  const out = [...found];
  if (story && !out.length) {
    if (lineById(story.id)) out.push(`${story.id}: a line of that id is already installed (the earlier stands)`);
    for (const s of story.steps) {
      if (isLineQuest(s.quest)) out.push(`${story.id}: step ${s.quest} is already a line's step (the earlier stands)`);
      else if (taken(s.quest)) out.push(`${story.id}: step ${s.quest} is already a quest the loader holds`);
    }
  }
  if (out.length) { problems.push({ source, problems: out }); return { ok: false, id: story?.id ?? null, problems: out, scripts: {} }; }
  const family = registerFamily(story.family ?? PACK_FAMILY);
  registerSheets(family, sheetsOfStoryline(story));
  const service = serviceOfStoryline(story);
  if (service) registerServiceLine(story.id, service);
  for (const e of story.eliteFoes ?? []) registerEliteFoeTiers(e.tiers);
  registerLine(lineOfStoryline(story, t));
  installed.set(story.id, { story, source, scripts });
  return { ok: true, id: story.id, problems: [], scripts: { ...scripts } };
}

/**
 * THE LOADER'S DOOR: a folder's files (file name -> text, `line.json` among them) installed. `source` names the folder
 * for the warnings (`vendor/rw-test-line/Questlines/testLine`).
 * @param {Record<string, string>} files @param {{ source: string, taken?: (q: string) => boolean }} where
 */
export function installStorylineFolder(files, where) {
  const read = readStoryline(files);
  const r = installStoryline(read, where);
  if (!r.ok) console.warn(`[questlines] ${where.source}/${STORYLINE_MANIFEST} refused: ${r.problems.slice(0, 3).join('; ')}${r.problems.length > 3 ? ` (+${r.problems.length - 3})` : ''}`);
  return r;
}

/** Every storyline forgotten - a test's seam; the game installs once at its load. */
export function resetStorylinesForTests() {
  installed.clear(); problems.length = 0;
  unregisterLines(); unregisterSheets(); unregisterFamilies(); unregisterServiceLines(); resetEliteFoeTiers();
}

/** The glob's paths grouped by storyline folder: `.../Questlines/<line>/<file>` and `src/systems/questlines/quests/<line>/<file>`
 *  -> folder key -> { vendor (or null for the shipped folder), source, files: name -> loader }. Pure: the loader's own. */
export function groupStorylineFiles(entries) {
  const folders = new Map();
  for (const [path, load] of entries) {
    const m = /(?:vendor\/([^/]+)\/Questlines|systems\/questlines\/quests)\/([^/]+)\/([^/]+)$/.exec(path);
    if (!m) continue;
    const vendor = m[1] ?? null, line = m[2], file = m[3];
    const key = `${vendor ?? 'shipped'}/${line}`;
    if (!folders.has(key)) folders.set(key, { vendor, line, source: vendor ? `vendor/${vendor}/Questlines/${line}` : `src/systems/questlines/quests/${line}`, files: {} });
    folders.get(key).files[file] = load;
  }
  return [...folders.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => v);
}
