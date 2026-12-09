// @ts-check
// A STORYLINE ON DISK - one folder, read by the loader with no code line per line:
//   <line>/line.json          the manifest (this file's shape: STORYLINE_FORMAT / STORYLINE_VERSION)
//   <line>/<QUEST>.txt        each step's script, `Quest: <QUEST>` equal to its file name
// The manifest carries what qlLines.js QL_LINES, sheets/questlines.json and net/questlineClaims.js QL_SERVICE_LINES
// carry for the shipped fourteen, so a shipped line is expressible without loss (storylineOf <-> lineOfStoryline, pinned
// by test/systems/questlines/ql_storyline_format.test.js). The rules are; every
// one has a failing case in the pins. The game reads a storyline only through storylineProblems: a manifest with one
// problem is refused whole, never repaired (qlRegistry.js).
import { QL_WITNESS_KINDS } from '../../net/questlineClaims.js';
import { PAY_NAMES } from './qlSheets.js';
import { ACT_IDS } from './qlActs.js';
import { MARKS_MAX } from '../../net/marksLaw.js';

export const STORYLINE_FORMAT = 'tuo-storyline';
export const STORYLINE_VERSION = 1;
export const STORYLINE_MANIFEST = 'line.json';

export const LINE_GROUPS = Object.freeze(['cycle', 'hour', 'coil', 'ketch', 'intro', 'festival']);
export const LINE_POSTS = Object.freeze(['board', 'magery', 'temple', 'tavern']);
export const LINE_NEEDS = Object.freeze(['lootRarity', 'kingsGambit', 'naval', 'renown', 'starfall', 'breach']);   // DAGON-Q: `breach` holds only while dagons-breach is not held (qlLines.js breachNeedHolds)
export const OFFER_KINDS = Object.freeze(['board', 'giver', 'courier']);
export const GIVER_PLACES = Object.freeze(['magery', 'temple', 'tavern']);
export const REWARD_KINDS = Object.freeze(['weapon', 'armor', 'jewel']);
export const ELITE_TIERS = Object.freeze(['elite', 'super']);
export const MAX_STEPS = 16;
export const COURIER_HOURS_MAX = 720;

export const LINE_ID_RE = /^[a-z][a-zA-Z0-9]{1,31}$/;
export const QUEST_NAME_RE = /^[A-Z0-9_$][A-Z0-9_$]{1,15}$/;
export const TITLE_RE = /^[a-z]{2,24}$/;
export const FAMILY_RE = /^[A-Z][A-Za-z]{1,31}$/;
export const OUTCOME_ID_RE = /^[a-z][a-zA-Z0-9-]{0,31}$/;

const TOP_KEYS = Object.freeze(['format', 'version', 'id', 'group', 'tier', 'post', 'title', 'lead', 'giver', 'opens', 'steps', 'sheets', 'offers', 'rewards', 'service', 'ladder', 'family', 'eliteFoes']);
const OPENS_KEYS = Object.freeze(['level', 'after', 'online', 'account', 'event', 'feature']);
export const FEATURE_ID_RE = /^[a-z][a-z0-9-]{1,40}$/;   // the server ruleset's held id (backend-go internal/held ParseList)
const REWARD_KEYS = Object.freeze(['marks', 'recipes']);

const isText = (s, max = 240) => typeof s === 'string' && s.trim().length > 0 && s.length <= max;
const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
const idx = (n) => Number.isSafeInteger(n) && n >= 0;

/** The `Quest:` header a script carries, or null. */
export const scriptHeader = (text) => /^Quest:\s*(\S+)/m.exec(String(text ?? ''))?.[1] ?? null;
/** Every `ql act <kind> <n>` a script says: `[{ kind, n }]`. */
export const scriptActs = (text) => [...String(text ?? '').matchAll(/^\s*ql act\s+([a-z-]+)\s+(\d+)/gm)].map((m) => ({ kind: m[1], n: Number(m[2]) }));
/** Every `outcome _x_` a script writes, by inner name. */
export const scriptOutcomes = (text) => [...String(text ?? '').matchAll(/^\s*outcome\s+_?([A-Za-z0-9.-]+?)_?\s*$/gm)].map((m) => m[1]);
/** Every task a script declares (`_x_ task:` and `variable _x_`), by inner name. */
export const scriptTasks = (text) => [...String(text ?? '').matchAll(/^\s*(?:_([A-Za-z0-9.-]+)_\s+task:|variable\s+_([A-Za-z0-9.-]+)_)/gm)].map((m) => m[1] ?? m[2]);

/** The symbols a binding names as tasks (qlLaw.js bindingSymbols' task arm, without the law's import). */
function bindingTasks(b, out = []) {
  if (!b || typeof b !== 'object') return out;
  for (const k of ['all', 'any']) if (Array.isArray(b[k])) for (const x of b[k]) bindingTasks(x, out);
  if (b.not) bindingTasks(b.not, out);
  if (b.task != null) out.push(String(b.task).replace(/^_+|_+$/g, ''));
  return out;
}

/**
 * Every problem with a storyline manifest - its shape alone, or against its steps' scripts (`scripts`: quest name ->
 * text). An empty list is a storyline the loader installs.
 * @param {any} story @param {{ scripts?: Record<string, string> | null }} [against]
 * @returns {string[]}
 */
export function storylineProblems(story, { scripts = null } = {}) {
  const out = [];
  if (!isObj(story)) return ['not a manifest object'];
  const id = typeof story.id === 'string' ? story.id : '?';
  const at = (s) => `${id}: ${s}`;
  for (const k of Object.keys(story)) if (!TOP_KEYS.includes(k)) out.push(at(`unknown field "${k}"`));
  if (story.format !== STORYLINE_FORMAT) out.push(at(`format: must be "${STORYLINE_FORMAT}"`));
  if (story.version !== STORYLINE_VERSION) out.push(at(`version: must be ${STORYLINE_VERSION}`));
  if (typeof story.id !== 'string' || !LINE_ID_RE.test(story.id)) out.push(`id: "${story.id}" is not a line id (${LINE_ID_RE})`);
  if (!LINE_GROUPS.includes(story.group)) out.push(at(`group: one of ${LINE_GROUPS.join(', ')}`));
  if (!Number.isSafeInteger(story.tier) || story.tier < 1 || story.tier > 4) out.push(at('tier: 1 to 4'));
  if (story.post != null && !LINE_POSTS.includes(story.post)) out.push(at(`post: one of ${LINE_POSTS.join(', ')}`));
  for (const k of ['title', 'lead', 'giver']) if (!isText(story[k])) out.push(at(`${k}: text, at most 240 characters`));
  const opens = story.opens ?? {};
  if (!isObj(opens)) out.push(at('opens: an object'));
  else {
    for (const k of Object.keys(opens)) if (!OPENS_KEYS.includes(k)) out.push(at(`opens.${k}: unknown (${OPENS_KEYS.join(', ')})`));
    if (opens.level != null && (!Number.isSafeInteger(opens.level) || opens.level < 1 || opens.level > 40)) out.push(at('opens.level: 1 to 40'));
    if (opens.after != null && (typeof opens.after !== 'string' || !LINE_ID_RE.test(opens.after))) out.push(at('opens.after: a line id'));
    for (const k of ['online', 'account']) if (opens[k] != null && typeof opens[k] !== 'boolean') out.push(at(`opens.${k}: true or false`));
    if (opens.event != null && !LINE_NEEDS.includes(opens.event)) out.push(at(`opens.event: one of ${LINE_NEEDS.join(', ')}`));
    if (opens.feature != null && (typeof opens.feature !== 'string' || !FEATURE_ID_RE.test(opens.feature))) out.push(at(`opens.feature: ${FEATURE_ID_RE}`));
    if (opens.account === true && opens.online !== true) out.push(at('opens.account: a registered account is an online line (opens.online: true)'));
  }
  const steps = Array.isArray(story.steps) ? story.steps : null;
  const questNames = [];
  if (!steps || !steps.length || steps.length > MAX_STEPS) out.push(at(`steps: 1 to ${MAX_STEPS} steps`));
  else {
    steps.forEach((s, i) => {
      const w = `steps[${i}]`;
      if (!isObj(s)) { out.push(at(`${w}: an object`)); return; }
      if (!QUEST_NAME_RE.test(String(s.quest))) out.push(at(`${w}.quest: a quest name (${QUEST_NAME_RE})`));
      else if (questNames.includes(s.quest)) out.push(at(`${w}.quest: ${s.quest} is a step twice`));
      else questNames.push(s.quest);
      if (!isText(s.title, 80)) out.push(at(`${w}.title: text, at most 80 characters`));
      if (s.needs != null && (!Array.isArray(s.needs) || s.needs.some((n) => !LINE_NEEDS.includes(n)))) out.push(at(`${w}.needs: a list of ${LINE_NEEDS.join(', ')}`));
      for (const k of Object.keys(s)) if (!['quest', 'title', 'needs'].includes(k)) out.push(at(`${w}.${k}: unknown`));
    });
  }
  const sheets = story.sheets ?? {};
  if (!isObj(sheets)) out.push(at('sheets: an object keyed by step quest'));
  else {
    for (const q of Object.keys(sheets)) if (!questNames.includes(q)) out.push(at(`sheets.${q}: no step is ${q}`));
    for (const q of questNames) {
      const sh = sheets[q];
      if (!isObj(sh)) { out.push(at(`sheets.${q}: every step has a sheet`)); continue; }
      if (sh.quest !== q) out.push(at(`sheets.${q}.quest: must be ${q}`));
      if (sh.tier != null && sh.tier !== story.tier) out.push(at(`sheets.${q}.tier: the line's tier (${story.tier})`));
      if (!Array.isArray(sh.objectives)) out.push(at(`sheets.${q}.objectives: a list`));
      else sh.objectives.forEach((o, i) => { if (!isObj(o) || !OUTCOME_ID_RE.test(String(o.id)) || !isText(o.text, 160) || !isObj(o.done)) out.push(at(`sheets.${q}.objectives[${i}]: { id, text, done }`)); });
      if (!Array.isArray(sh.outcomes) || !sh.outcomes.length) out.push(at(`sheets.${q}.outcomes: at least one outcome`));
      else {
        const ids = new Set();
        sh.outcomes.forEach((o, i) => {
          const w = `sheets.${q}.outcomes[${i}]`;
          if (!isObj(o) || !OUTCOME_ID_RE.test(String(o.id)) || !isText(o.text, 240) || !isObj(o.on)) { out.push(at(`${w}: { id, text, on }`)); return; }
          if (ids.has(o.id)) out.push(at(`${w}: ${o.id} twice`)); ids.add(o.id);
          if (o.pay != null && !PAY_NAMES.includes(o.pay)) out.push(at(`${w}.pay: one of ${PAY_NAMES.join(', ')}`));
          if (o.failure != null && typeof o.failure !== 'boolean') out.push(at(`${w}.failure: true or false`));
          if (o.standing != null && (!isObj(o.standing) || Object.values(o.standing).some((v) => !Number.isSafeInteger(v) || v === 0))) out.push(at(`${w}.standing: faction name -> a nonzero whole number`));
          if (o.named != null && (!isObj(o.named) || !isText(o.named.name, 48) || !REWARD_KINDS.includes(o.named.kind) || !isText(o.named.base, 32))) out.push(at(`${w}.named: { name, kind: ${REWARD_KINDS.join('|')}, base }`));
        });
        if (!sh.outcomes.some((o) => isObj(o) && !o.failure)) out.push(at(`sheets.${q}.outcomes: no outcome that is not a failure`));
      }
    }
  }
  const offers = story.offers ?? [];
  if (!Array.isArray(offers)) out.push(at('offers: a list'));
  else {
    const kinds = new Set();
    offers.forEach((o, i) => {
      const w = `offers[${i}]`;
      if (!isObj(o) || !OFFER_KINDS.includes(o.kind)) { out.push(at(`${w}.kind: one of ${OFFER_KINDS.join(', ')}`)); return; }
      if (kinds.has(o.kind)) out.push(at(`${w}: a second ${o.kind} offer`)); kinds.add(o.kind);
      if (o.kind === 'giver' && !GIVER_PLACES.includes(o.at)) out.push(at(`${w}.at: one of ${GIVER_PLACES.join(', ')}`));
      if (o.kind === 'courier' && !(Array.isArray(o.delay) && o.delay.length === 2 && o.delay.every((h) => Number.isSafeInteger(h) && h >= 0 && h <= COURIER_HOURS_MAX) && o.delay[0] <= o.delay[1])) out.push(at(`${w}.delay: [minHours, maxHours], 0 to ${COURIER_HOURS_MAX}`));
      for (const k of Object.keys(o)) if (!['kind', 'at', 'delay'].includes(k)) out.push(at(`${w}.${k}: unknown`));
    });
  }
  const rewards = story.rewards ?? {};
  if (!isObj(rewards)) out.push(at('rewards: an object keyed by step quest'));
  else {
    for (const [q, byOutcome] of Object.entries(rewards)) {
      if (!questNames.includes(q)) { out.push(at(`rewards.${q}: no step is ${q}`)); continue; }
      if (!isObj(byOutcome)) { out.push(at(`rewards.${q}: outcome id (or *) -> rewards`)); continue; }
      const ids = (isObj(sheets) && isObj(sheets[q]) && Array.isArray(sheets[q].outcomes) ? sheets[q].outcomes : []).map((o) => o?.id);
      for (const [oid, r] of Object.entries(byOutcome)) {
        const w = `rewards.${q}.${oid}`;
        if (oid !== '*' && !ids.includes(oid)) out.push(at(`${w}: the sheet names no outcome ${oid}`));
        if (!isObj(r)) { out.push(at(`${w}: an object`)); continue; }
        for (const k of Object.keys(r)) if (!REWARD_KEYS.includes(k)) out.push(at(`${w}.${k}: unknown - gold, items and reputation are the sheet's outcome (pay, named, standing); titles and keys the service's`));
        if (r.marks != null && (!Number.isSafeInteger(r.marks) || r.marks < 1 || r.marks > MARKS_MAX)) out.push(at(`${w}.marks: 1 to ${MARKS_MAX}`));
        if (r.recipes != null && (!Array.isArray(r.recipes) || !r.recipes.length || r.recipes.some((x) => !isText(x, 48)))) out.push(at(`${w}.recipes: a list of recipe ids`));
      }
    }
  }
  const service = story.service;
  if (service != null) {
    if (!isObj(service)) out.push(at('service: an object'));
    else {
      const n = questNames.length;
      for (const k of Object.keys(service)) if (!['witness', 'title', 'titleAt', 'after', 'key'].includes(k)) out.push(at(`service.${k}: unknown`));
      if (service.witness != null) {
        if (!isObj(service.witness)) out.push(at('service.witness: step index -> witness kind'));
        else for (const [k, v] of Object.entries(service.witness)) { if (!/^\d+$/.test(k) || Number(k) >= n) out.push(at(`service.witness.${k}: no step ${k}`)); if (!QL_WITNESS_KINDS.includes(v)) out.push(at(`service.witness.${k}: one of ${QL_WITNESS_KINDS.join(', ')}`)); }
      }
      if ((service.title != null) !== (service.titleAt != null)) out.push(at('service.title and service.titleAt come together'));
      if (service.title != null && (typeof service.title !== 'string' || !TITLE_RE.test(service.title))) out.push(at(`service.title: ${TITLE_RE}`));
      if (service.titleAt != null && !(idx(service.titleAt) && service.titleAt < n)) out.push(at('service.titleAt: a step index'));
      if (service.after != null && (typeof service.after !== 'string' || !LINE_ID_RE.test(service.after))) out.push(at('service.after: a line id'));
      if (service.key != null && !(isObj(service.key) && idx(service.key.at) && service.key.at < n && typeof service.key.choice === 'string' && TITLE_RE.test(service.key.choice))) out.push(at('service.key: { at: a step index, choice: a word }'));
    }
  }
  if (story.ladder != null && !(isObj(story.ladder) && isText(story.ladder.guild, 48) && Number.isSafeInteger(story.ladder.rank) && story.ladder.rank >= 0 && story.ladder.rank <= 9)) out.push(at('ladder: { guild, rank: 0 to 9 }'));
  if (story.family != null && (typeof story.family !== 'string' || !FAMILY_RE.test(story.family))) out.push(at(`family: ${FAMILY_RE}`));
  if (story.eliteFoes != null) {
    if (!Array.isArray(story.eliteFoes)) out.push(at('eliteFoes: a list'));
    else story.eliteFoes.forEach((e, i) => {
      const w = `eliteFoes[${i}]`;
      if (!isObj(e) || !questNames.includes(e.step)) { out.push(at(`${w}.step: a step quest`)); return; }
      if (e.act !== 'elite-foe-slain') out.push(at(`${w}.act: elite-foe-slain`));
      if (!Number.isSafeInteger(e.n) || e.n < 1) out.push(at(`${w}.n: a count`));
      if (!(Array.isArray(e.tiers) && e.tiers.length && e.tiers.every((t) => ELITE_TIERS.includes(t)))) out.push(at(`${w}.tiers: a list of ${ELITE_TIERS.join(', ')}`));
      if (scripts && typeof scripts[e.step] === 'string' && !scriptActs(scripts[e.step]).some((a) => a.kind === 'elite-foe-slain' && a.n === e.n)) out.push(at(`${w}: ${e.step} says no \`ql act elite-foe-slain ${e.n}\``));
    });
  }
  if (scripts) {
    for (const q of questNames) {
      const text = scripts[q];
      if (typeof text !== 'string') { out.push(at(`${q}.txt: no script`)); continue; }
      const h = scriptHeader(text);
      if (h !== q) out.push(at(`${q}.txt: header "Quest: ${h ?? ''}" is not ${q}`));
      if (!/^QRC:/m.test(text) || !/^QBN:/m.test(text)) out.push(at(`${q}.txt: QRC: and QBN: sections`));
      for (const a of scriptActs(text)) if (!ACT_IDS.includes(a.kind)) out.push(at(`${q}.txt: no act "${a.kind}" (qlActs.js ACT_KINDS)`));
      const sh = isObj(sheets) ? sheets[q] : null;
      if (isObj(sh)) {
        const tasks = scriptTasks(text);
        const ids = (Array.isArray(sh.outcomes) ? sh.outcomes : []).map((o) => o?.id);
        for (const o of scriptOutcomes(text)) if (!ids.includes(o)) out.push(at(`${q}.txt: outcome _${o}_ is none the sheet names`));
        for (const o of [...(Array.isArray(sh.objectives) ? sh.objectives : []), ...(Array.isArray(sh.outcomes) ? sh.outcomes : [])]) {
          if (!isObj(o)) continue;
          for (const b of [o.open, o.done, o.fail, o.on]) for (const t of bindingTasks(b)) if (!tasks.includes(t)) out.push(at(`sheets.${q}: ${o.id} names task _${t}_, which ${q}.txt has not`));
        }
      }
    }
    for (const f of Object.keys(scripts)) if (!questNames.includes(f)) out.push(at(`${f}.txt: no step is ${f}`));
  }
  return out;
}

/**
 * A folder's files, read: `files` is file name -> text (the manifest and every `.txt`). Answers the manifest parsed, the
 * scripts by quest name, and every problem (a manifest that does not parse is one problem).
 * @param {Record<string, string>} files
 */
export function readStoryline(files) {
  const scripts = {};
  for (const [name, text] of Object.entries(files ?? {})) if (/\.txt$/i.test(name)) scripts[name.replace(/\.txt$/i, '')] = text;
  const raw = files?.[STORYLINE_MANIFEST];
  if (typeof raw !== 'string') return { story: null, scripts, problems: [`no ${STORYLINE_MANIFEST}`] };
  let story;
  try { story = JSON.parse(raw.replace(/^﻿/, '')); } catch (e) { return { story: null, scripts, problems: [`${STORYLINE_MANIFEST}: ${e?.message ?? e}`] }; }
  return { story, scripts, problems: storylineProblems(story, { scripts }) };
}

/** The storyline's offers as the line's `post` (qlLines.js LinePost), or undefined: a board offer posts at the board, a
 *  giver at its place; a courier posts nowhere (the Quests tab, then the letter). */
export const postOfOffers = (offers) => {
  const giver = (offers ?? []).find((o) => o?.kind === 'giver');
  if (giver) return giver.at;
  return (offers ?? []).some((o) => o?.kind === 'board') ? 'board' : undefined;
};
/** A shipped line's `post` as offers. */
export const offersOfPost = (post) => (post == null ? [] : post === 'board' ? [{ kind: 'board' }] : [{ kind: 'giver', at: post }]);

/**
 * A shipped line as a storyline manifest - lossless: `lineOfStoryline(storylineOf(l)).` reads back the same line.
 * `sheetFor` the sheets registry, `service` the service's record of the line (null for one it pays nothing).
 * @param {any} line @param {{ sheetFor: (q: string) => any, service?: any }} doors
 */
export function storylineOf(line, { sheetFor, service = null }) {
  const sheets = {};
  for (const s of line.steps) {
    const sh = sheetFor(s.quest);
    if (sh) { const { family: _f, ...rest } = sh; sheets[s.quest] = rest; }
  }
  const opens = {};
  for (const k of OPENS_KEYS) if (line.opens[k] != null) opens[k] = line.opens[k];
  const story = {
    format: STORYLINE_FORMAT, version: STORYLINE_VERSION, id: line.id, group: line.group, tier: line.tier,
    title: line.title(), lead: line.lead(), giver: line.giver(), opens,
    steps: line.steps.map((s) => ({ quest: s.quest, title: s.title(), ...(s.needs?.length ? { needs: [...s.needs] } : {}) })),
    sheets, offers: offersOfPost(line.post), rewards: {},
  };
  if (service) {
    const sv = {};
    if (service.witness && Object.keys(service.witness).length) sv.witness = { ...service.witness };
    if (service.title != null) { sv.title = service.title; sv.titleAt = service.titleAt; }
    if (service.after != null) sv.after = service.after;
    if (service.key) sv.key = { ...service.key };
    story.service = sv;
  }
  return story;
}

/**
 * A storyline manifest as the line the registry reads (qlLines.js Line): its words through `t` under the shipped keys
 * (`ql.line.<id>`, `.lead`, `.giver`, `ql.step.<QUEST>`), so a pack's own locale rows under those keys read in a
 * translation's words. `t(key, en)` is textManager's.
 * @param {any} story @param {(key: string, en: string) => string} t
 */
export function lineOfStoryline(story, t) {
  const post = postOfOffers(story.offers);
  const opens = {};
  for (const k of OPENS_KEYS) if (story.opens?.[k] != null) opens[k] = story.opens[k];
  const line = {
    id: story.id, group: story.group, tier: story.tier, ...(post ? { post } : {}),
    title: () => t(`ql.line.${story.id}`, story.title),
    lead: () => t(`ql.line.${story.id}.lead`, story.lead),
    giver: () => t(`ql.line.${story.id}.giver`, story.giver),
    opens: Object.freeze(opens),
    steps: Object.freeze(story.steps.map((s) => Object.freeze({ quest: s.quest, title: () => t(`ql.step.${s.quest}`, s.title), ...(s.needs?.length ? { needs: Object.freeze([...s.needs]) } : {}) }))),
  };
  return Object.freeze(line);
}

/** The storyline's sheets as the registry files them: each under `family`, in the steps' order. */
export const sheetsOfStoryline = (story) => story.steps.map((s) => story.sheets[s.quest]).filter(Boolean);

/** The storyline's service record (net/questlineClaims.js QL_SERVICE_LINES' shape), or null for a line the service pays nothing. */
export function serviceOfStoryline(story) {
  const sv = story.service;
  if (!sv) return null;
  const rec = { steps: story.steps.length, witness: Object.freeze({ ...(sv.witness ?? {}) }) };
  if (sv.title != null) { rec.title = sv.title; rec.titleAt = sv.titleAt; }
  if (sv.after != null) rec.after = sv.after;
  if (sv.key) rec.key = Object.freeze({ ...sv.key });
  return Object.freeze(rec);
}

/**
 * WHAT A STEP'S OUTCOME PAYS, in one record - the rewards layer's read (qlRewardLayer.js): the sheet's outcome (gold
 * factor by its pay, the named piece, the standing) and the manifest's extras (marks, recipes) under the outcome's id
 * or `*`. `sheet` the step's sheet, `extras` the manifest's `rewards[quest]` (or null).
 * @returns {{ gold: string, items: any[], reputation: Record<string, number>, marks: number, recipes: string[], failure: boolean } | null}
 */
export function rewardRecordOf(sheet, outcomeId, extras = null) {
  const o = (sheet?.outcomes ?? []).find((x) => x.id === outcomeId);
  if (!o) return null;
  const x = { ...(extras?.['*'] ?? {}), ...(extras?.[outcomeId] ?? {}) };
  return {
    gold: o.pay ?? 'standard', items: o.named ? [{ ...o.named }] : [], reputation: { ...(o.standing ?? {}) },
    marks: Number.isSafeInteger(x.marks) ? x.marks : 0, recipes: Array.isArray(x.recipes) ? [...x.recipes] : [], failure: !!o.failure,
  };
}
