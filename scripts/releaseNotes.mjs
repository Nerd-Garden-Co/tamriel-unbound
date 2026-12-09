// One file per release feeds every channel, so CHANGELOG.md, GitHub, Discord and the game can never tell two stories.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { steFindings } from './steNotes.mjs';
import {
  ROOT, RELEASES_DIR, SECTIONS, SECTION_TITLE, CHANNELS, STRICT_CHANNELS, coreOf, isCore, cmpCore, stableJson, linesOf, carries,
  listOf, itemsOf, areasOf, entriesOf, hasMarkers, draftMarkers, readReleases, launcherText, bundleReleases, writeBundle,
} from './releaseNotesPlugin.mjs';
import { stringBreach, STRING_WORDS_MAX, SENTENCE_WORDS_MAX } from '../tools/plainText.mjs';
import { HELD_FEATURES, SERVER_HELD_ID, isFeatureHeld } from '../src/systems/heldFeatures.js';
import { HELD_MODS, HELD_PLAIN_TITLES, MOD_SETTINGS, isModHeld } from '../src/systems/modSettings.js';
import { isMain } from '../tools/lib/isMain.mjs';

export {
  ROOT, RELEASES_DIR, SECTIONS, CHANNELS, STRICT_CHANNELS, coreOf, isCore, cmpCore, stableJson, linesOf, draftMarkers, readReleases,
  launcherText, bundleReleases, writeBundle,
};

const require = createRequire(import.meta.url);
const { DOWNLOAD_FILES } = require('../app/lib/downloads.cjs');

export const SCHEMA = 1;
export const FOLDER_MAX = 24;
export const KINDS = Object.freeze(['hotfix', 'patch', 'content', 'major', 'testing', 'release']);
const HOTFIX_SECTIONS = Object.freeze(['fixed', 'online']);
export const KAC = Object.freeze(['added', 'changed', 'deprecated', 'fixed', 'security', 'removed']);
const KAC_TITLE = { added: 'Added', changed: 'Changed', deprecated: 'Deprecated', fixed: 'Fixed', security: 'Security', removed: 'Removed' };
export const WHERE = Object.freeze(['browser', 'desktop', 'windows', 'linux', 'mac']);
export const MODES = Object.freeze(['offline', 'online']);
export const DISCORD_MAX = 1900;
export const SUMMARY_WORDS_MAX = 60;
export const TITLE_WORDS_MAX = 8;
export const HIGHLIGHTS_MIN = 3;
export const HIGHLIGHTS_MAX = 6;
const HIGHLIGHTS_REQUIRED = new Set(['content', 'major', 'testing', 'release']);
export const PUBLIC_HOSTS = Object.freeze(['github.com', 'tamrielunbound.online', 'www.tamrielunbound.online']);
export const PLACEHOLDERS = Object.freeze(['<PLAY-LINK>', '<DOWNLOAD-LINK>', '<RELEASE-LINK>', '<TESTERS-LINK>']);

const KEY_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const US_SPELLING_RE = /colour|armour|honour|defence|centre|favour|\bgrey|licence|recognis|organis|travell/i;
const LEAKS = Object.freeze([
  ['lane-id', /\b[A-Z][A-Z0-9]+-[A-Z0-9][A-Z0-9-]*\b/],
  ['directive', /\bdirective\b/i],
  ['sha', /\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}\b/i],
  ['ip-address', /\b(?:\d{1,3}\.){3}\d{1,3}\b|(?:^|[^\w:])(?=[0-9a-f:]*(?:::|[a-f]))(?:[0-9a-f]{0,4}:){2,7}[0-9a-f]{0,4}(?![\w:])/i],
  ['handle', /(?:^|[\s(])@[A-Za-z0-9_]/],
  ['credit', /\b(?:thanks? to|courtesy of|credits? to|credited to)\b/i],
  ['credit', /\b(?:[Mm]ade|[Cc]reated|[Ww]ritten|[Dd]rawn|[Cc]omposed|[Pp]orted) by [A-Z]/],
]);
const HOST_RE = /\b(?:https?:\/\/)?((?:[a-z0-9-]+\.)+(?:com|net|org|io|online|dev|app|gg|co|uk|de|fr|cloud|xyz|ai|sh|me|tv|info|biz|us|eu))\b/gi;

const isTestBuild = (v) => /-/.test(String(v ?? '').split('+')[0]);

function refuseDrafts(release) {
  const left = draftMarkers(release);
  if (left.length) throw new Error(`${release.version} still holds draft markers (pending or confirm): ${left.join(', ')}`);
}
const markersOf = (x, draft) => (draft && x ? `${x.pending ? ` [pending: ${x.pending}]` : ''}${x.confirm ? ` [confirm: ${x.confirm}]` : ''}` : '');

const DRAFT_SECTIONS = Object.freeze({
  header: 'header', summary: 'summary', highlights: 'highlights', new: 'new', changed: 'changed', fixed: 'fixed',
  'online and safety': 'online', performance: 'performance', removed: 'removed', 'known issues': 'knownIssues',
  'how to report': 'report', 'what to test': 'testers',
});
const AREA_FIELDS = Object.freeze({ why: 'why', expect: 'expect', report: 'report', note: 'note' });
const MARKER_RE = /\s*\[(pending|confirm|workaround):\s*([^\]]*)\]\s*$/;

function takeMarkers(text) {
  const out = {};
  let rest = text;
  for (let m = MARKER_RE.exec(rest); m; m = MARKER_RE.exec(rest)) {
    const value = m[2].trim();
    out[m[1]] = out[m[1]] ? `${value}; ${out[m[1]]}` : value;
    rest = rest.slice(0, m.index);
  }
  return { text: rest.trim(), ...out };
}

function parseFlags(inner, where) {
  const tokens = inner.split('|').flatMap((t) => t.trim().split(/\s+/)).filter(Boolean);
  const out = { key: tokens.shift() };
  for (const t of tokens) {
    if (KAC.includes(t)) {
      if (out.kac) throw new Error(`${where}: two changelog headings`);
      out.kac = t;
    } else if (t === 'server') out.server = true;
    else if (MODES.includes(t)) (out.mode ??= []).push(t);
    else if (WHERE.includes(t)) (out.where ??= []).push(t);
    else if (t.startsWith('test:') && t.length > 5) out.test = t.slice(5);
    else if (t.startsWith('only:') && t.length > 5) out.only = t.slice(5).split('+');
    else throw new Error(`${where}: unknown flag "${t}"`);
  }
  return out;
}

function parseEntry(text, where, { braces }) {
  const m = /^\{([^}]*)\}\s*(.*)$/.exec(text);
  if (braces && !m) throw new Error(`${where}: an item opens with {key | kac | flags}`);
  if (!braces && m) throw new Error(`${where}: this section takes plain lines`);
  const flags = m ? parseFlags(m[1], where) : {};
  const { text: body, ...markers } = takeMarkers(m ? m[2] : text);
  if (!body) throw new Error(`${where}: an item with no text`);
  return { ...flags, text: body, ...markers };
}

export function importDraft(markdown) {
  const release = { schema: SCHEMA, highlights: [], sections: [], knownIssues: [] };
  const summary = [], report = [], intro = [], areas = [];
  const reportMarks = {};
  let section = null, entry = null, area = null, field = null, sawHeader = false;
  const sectionItems = new Map();
  const lines = String(markdown).replace(/\r\n?/g, '\n').split('\n');
  const close = () => { entry = null; };
  lines.forEach((raw, n) => {
    const where = `line ${n + 1}`;
    const line = raw.trimEnd();
    const h2 = /^##\s+(.+?)\s*$/.exec(line);
    if (h2 && !line.startsWith('###')) {
      close(); area = null; field = null;
      section = DRAFT_SECTIONS[h2[1].toLowerCase()] ?? null;
      if (section === 'header') sawHeader = true;
      return;
    }
    if (/^ {0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line)) { close(); section = null; return; }
    if (!section || /^#\s/.test(line)) return;
    if (!line.trim()) { if (section !== 'testers') close(); return; }
    const cont = /^\s{2,}\S/.test(line) && !/^\s*(?:-|\d+\.)\s/.test(line);
    if (section === 'summary') { summary.push(line.trim()); return; }
    if (section === 'header') {
      const kv = /^-\s+(\w+):\s*(.*)$/.exec(line);
      if (!kv) throw new Error(`${where}: a header line is "- name: value"`);
      const value = kv[2].replace(/\s+\(.*\)\s*$/, '').trim();
      if (kv[1] === 'version') release.version = value;
      else if (kv[1] === 'kind') release.kind = value;
      else if (kv[1] === 'date') release.date = value === 'null' ? null : value;
      else if (kv[1] === 'title') release.title = value;
      else throw new Error(`${where}: unknown header "${kv[1]}"`);
      return;
    }
    if (section === 'testers') {
      const h3 = /^###\s+(.*?)\s*(?:\{([^}]*)\})\s*$/.exec(line);
      if (line.startsWith('###')) {
        if (!h3) throw new Error(`${where}: an area heading is "### Title {key | flags}"`);
        const { key, where: w, test, kac, ...rest } = parseFlags(h3[2], where);
        if (test || kac || rest.server || rest.only || rest.mode) throw new Error(`${where}: an area takes only its key and where flags`);
        area = { key, title: h3[1], steps: [], ...(w ? { where: w } : {}) };
        areas.push(area);
        field = null;
        return;
      }
      if (!area) {
        const b = /^-\s+(.*)$/.exec(line);
        if (b) { intro.push(b[1]); return; }
        if (cont && intro.length) { intro[intro.length - 1] += ` ${line.trim()}`; return; }
        throw new Error(`${where}: the testers' intro is a list of "- " lines`);
      }
      const { text, ...marks } = takeMarkers(line.trim());
      Object.assign(area, marks);
      if (!text) return;
      const step = /^\d+\.\s+(.*)$/.exec(text);
      const named = /^(Why|Expect|Report|Note):\s*(.*)$/.exec(text);
      if (cont && field) {
        if (field === 'steps') area.steps[area.steps.length - 1] += ` ${text}`;
        else area[field][area[field].length - 1] += ` ${text}`;
      } else if (step) { area.steps.push(step[1]); field = 'steps'; } else if (named) {
        field = AREA_FIELDS[named[1].toLowerCase()];
        (area[field] ??= []).push(named[2]);
      } else throw new Error(`${where}: an area line is a numbered step or "Why:", "Expect:", "Report:" or "Note:"`);
      return;
    }
    if (cont) {
      if (!entry) throw new Error(`${where}: a continued line with no item above it`);
      entry.raw += ` ${line.trim()}`;
      return;
    }
    const b = /^-\s+(.*)$/.exec(line);
    if (!b) throw new Error(`${where}: an item is one "- " line`);
    entry = { raw: b[1], where };
    if (section === 'report') report.push(entry);
    else if (section === 'highlights') release.highlights.push(entry);
    else if (section === 'knownIssues') release.knownIssues.push(entry);
    else {
      if (!sectionItems.has(section)) sectionItems.set(section, []);
      sectionItems.get(section).push(entry);
    }
  });
  if (!sawHeader) throw new Error('the draft has no "## Header" section');
  const parse = (e) => parseEntry(e.raw, e.where, { braces: true });
  release.highlights = release.highlights.map(parse);
  release.knownIssues = release.knownIssues.map(parse).map(({ workaround, ...k }) => ({ ...k, ...(workaround ? { workaround } : {}) }));
  release.sections = SECTIONS.map(([id]) => id).filter((id) => sectionItems.has(id)).map((id) => ({ id, items: sectionItems.get(id).map(parse) }));
  release.summary = summary.join(' ');
  if (report.length) {
    const parsed = report.map((e) => parseEntry(e.raw, e.where, { braces: false }));
    for (const p of parsed) for (const k of ['pending', 'confirm']) if (p[k]) reportMarks[k] = reportMarks[k] ? `${reportMarks[k]}; ${p[k]}` : p[k];
    release.report = { text: parsed.map((p) => p.text).join('\n'), ...reportMarks };
  }
  if (intro.length || areas.length) {
    release.testers = {
      intro: intro.join('\n'),
      areas: areas.map(({ why, expect, report: rep, note, ...a }) => ({
        ...a, ...(why ? { why: why.join('\n') } : {}), expect: (expect ?? []).join('\n'), report: (rep ?? []).join('\n'),
        ...(note ? { note: note.join('\n') } : {}),
      })),
    };
  }
  if (!release.knownIssues.length) delete release.knownIssues;
  return release;
}

function flagsOf(x, { kac = true } = {}) {
  const t = [x.key];
  if (kac && x.kac) t.push(x.kac);
  if (x.server) t.push('server');
  for (const m of x.mode ?? []) t.push(m);
  for (const w of x.where ?? []) t.push(w);
  if (x.test) t.push(`test:${x.test}`);
  if (x.only) t.push(`only:${x.only.join('+')}`);
  return `{${t.join(' | ')}}`;
}

export function exportDraft(release) {
  const out = [`# Tamriel Unbound ${release.version}: patch notes draft`, '', '## Header', `- version: ${release.version}`,
    `- kind: ${release.kind}`, `- date: ${release.date ?? 'null'}`];
  if (release.title) out.push(`- title: ${release.title}`);
  out.push('', '## Summary', release.summary ?? '');
  const items = (title, list) => {
    if (!list?.length) return;
    out.push('', `## ${title}`);
    for (const x of list) out.push(`- ${flagsOf(x)} ${x.text}${x.workaround ? ` [workaround: ${x.workaround}]` : ''}${markersOf(x, true)}`);
  };
  items('Highlights', release.highlights);
  for (const s of release.sections ?? []) items(SECTION_TITLE[s.id], s.items);
  items('Known issues', release.knownIssues);
  if (release.report) {
    out.push('', '## How to report');
    const lines = linesOf(release.report.text);
    lines.forEach((l, i) => out.push(`- ${l}${i === lines.length - 1 ? markersOf(release.report, true) : ''}`));
  }
  if (release.testers) {
    out.push('', '## What to test');
    for (const l of linesOf(release.testers.intro)) out.push(`- ${l}`);
    for (const a of areasOf(release)) {
      out.push('', `### ${a.title} ${flagsOf(a, { kac: false })}`);
      for (const w of linesOf(a.why)) out.push(`Why: ${w}`);
      a.steps.forEach((s, i) => out.push(`${i + 1}. ${s}`));
      for (const e of linesOf(a.expect)) out.push(`Expect: ${e}`);
      for (const r of linesOf(a.report)) out.push(`Report: ${r}`);
      for (const n of linesOf(a.note)) out.push(`Note: ${n}`);
      if (hasMarkers(a)) out.push(markersOf(a, true).trim());
    }
  }
  return `${out.join('\n')}\n`;
}

const squash = (s) => String(s).toLowerCase().replace(/[’']/g, '').replace(/[-_]+/g, ' ');
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// read on every call, never copied: a hold lifted or added changes what the lint refuses
export function heldWords() {
  const ids = [...HELD_FEATURES, SERVER_HELD_ID].filter(isFeatureHeld);
  const mods = HELD_MODS.filter(isModHeld);
  const titled = mods.filter((id) => !HELD_PLAIN_TITLES.includes(id));
  return [...new Set([...ids, ...mods, ...titled.map((id) => MOD_SETTINGS[id]?.title).filter(Boolean)].map(squash))];
}
export function heldIn(text, words = heldWords()) {
  const flat = squash(text);
  return words.filter((w) => new RegExp(`(?<![a-z0-9])${escapeRe(w)}(?![a-z0-9])`).test(flat));
}

const wordCount = (s) => String(s).split(/\s+/).filter(Boolean).length;

function textsOf(release) {
  const out = [];
  const add = (where, text, { kind = 'item', key } = {}) => { if (typeof text === 'string' && text.trim()) out.push({ where, text, kind, key }); };
  add('title', release.title, { kind: 'title' });
  add('summary', release.summary, { kind: 'summary' });
  for (const [at, e] of entriesOf(release)) {
    add(`${at}:${e.key}`, e.text, { key: e.key });
    add(`${at}:${e.key}.workaround`, e.workaround, { key: e.key });
  }
  linesOf(release.report?.text).forEach((l, i) => add(`report.${i + 1}`, l));
  linesOf(release.testers?.intro).forEach((l, i) => add(`testers.intro.${i + 1}`, l));
  for (const a of areasOf(release)) {
    add(`testers:${a.key}.title`, a.title, { kind: 'title', key: a.key });
    for (const f of ['why', 'expect', 'report', 'note']) linesOf(a[f]).forEach((l, i) => add(`testers:${a.key}.${f}.${i + 1}`, l, { key: a.key }));
    (a.steps ?? []).forEach((s, i) => add(`testers:${a.key}.step.${i + 1}`, s, { key: a.key }));
  }
  return out;
}

function schemaFindings(release, find) {
  if (release?.schema !== SCHEMA) find('schema', 'schema', `schema must be ${SCHEMA}`);
  if (!isCore(release?.version)) find('schema', 'version', 'version is MAJOR.MINOR.PATCH (a pre-release has no file of its own)');
  if (!KINDS.includes(release?.kind)) find('schema', 'kind', `kind is one of ${KINDS.join(', ')}`);
  if (!('date' in (release ?? {})) || (release.date !== null && !(DATE_RE.test(release.date) && !Number.isNaN(Date.parse(release.date))))) {
    find('schema', 'date', 'date is YYYY-MM-DD, or null until the tag');
  }
  if (release?.title != null && (typeof release.title !== 'string' || wordCount(release.title) > TITLE_WORDS_MAX)) {
    find('schema', 'title', `a title is at most ${TITLE_WORDS_MAX} words`);
  }
  if (typeof release?.summary !== 'string' || !release.summary.trim()) find('schema', 'summary', 'a summary is required');
  else if (wordCount(release.summary) > SUMMARY_WORDS_MAX) find('words', 'summary', `the summary is ${wordCount(release.summary)} words, at most ${SUMMARY_WORDS_MAX}`);
  const hl = release?.highlights ?? [];
  if (!Array.isArray(hl) || hl.length > HIGHLIGHTS_MAX || (HIGHLIGHTS_REQUIRED.has(release?.kind) && hl.length < HIGHLIGHTS_MIN)) {
    find('schema', 'highlights', `${HIGHLIGHTS_MIN} to ${HIGHLIGHTS_MAX} highlights (a hotfix or patch may have none)`);
  }
  const ids = (release?.sections ?? []).map((s) => s?.id);
  const order = SECTIONS.map(([id]) => id);
  ids.forEach((id, i) => {
    if (!order.includes(id)) find('schema', `sections.${id}`, `a section id is one of ${order.join(', ')}`);
    else if (i && order.indexOf(id) <= order.indexOf(ids[i - 1])) find('schema', `sections.${id}`, 'sections stand once each, in the fixed order');
    if (release?.kind === 'hotfix' && !HOTFIX_SECTIONS.includes(id)) find('schema', `sections.${id}`, 'a hotfix carries only fixed and online');
    if (!(release.sections[i]?.items ?? []).length) find('schema', `sections.${id}`, 'an empty section is left out');
  });
  const areas = new Set(areasOf(release).map((a) => a.key));
  const keys = new Set();
  const checkKey = (at, key) => {
    if (typeof key !== 'string' || !KEY_RE.test(key)) find('schema', at, `the key "${key}" is not kebab-case`);
    else if (keys.has(key)) find('schema', at, `the key "${key}" stands twice`);
    else keys.add(key);
  };
  for (const [at, e] of entriesOf(release)) {
    const where = `${at}:${e?.key}`;
    checkKey(where, e?.key);
    if (typeof e?.text !== 'string' || !e.text.trim()) find('schema', where, 'an item needs its text');
    if (at.startsWith('sections.') && !KAC.includes(e?.kac)) find('schema', where, `kac is one of ${KAC.join(', ')}`);
    if (e?.kac != null && !KAC.includes(e.kac)) find('schema', where, `kac is one of ${KAC.join(', ')}`);
    for (const [f, allowed] of [['where', WHERE], ['mode', MODES], ['only', CHANNELS]]) {
      if (e?.[f] != null && (!Array.isArray(e[f]) || !e[f].length || e[f].some((v) => !allowed.includes(v)) || new Set(e[f]).size !== e[f].length)) {
        find('schema', where, `${f} lists some of ${allowed.join(', ')}`);
      }
    }
    if (e?.server != null && typeof e.server !== 'boolean') find('schema', where, 'server is true or false');
    if (e?.test != null && !areas.has(e.test)) find('schema', where, `no testers' area "${e.test}"`);
  }
  if (release?.report != null && (typeof release.report.text !== 'string' || !release.report.text.trim())) find('schema', 'report', 'report.text is the how-to-report lines');
  if (release?.testers != null) {
    const seen = new Set();
    if (typeof release.testers.intro !== 'string') find('schema', 'testers.intro', 'the testers\' intro is text');
    for (const a of areasOf(release)) {
      const at = `testers:${a?.key}`;
      if (typeof a?.key !== 'string' || !KEY_RE.test(a.key) || seen.has(a.key)) find('schema', at, 'an area key is kebab-case and stands once');
      seen.add(a?.key);
      if (typeof a?.title !== 'string' || !a.title.trim()) find('schema', at, 'an area needs a title');
      if (!Array.isArray(a?.steps) || !a.steps.length || a.steps.some((s) => typeof s !== 'string' || !s.trim())) find('schema', at, 'an area needs its steps');
      for (const f of ['expect', 'report']) if (typeof a?.[f] !== 'string' || !a[f].trim()) find('schema', at, `an area needs "${f}"`);
      if (a?.where != null && (!Array.isArray(a.where) || a.where.some((v) => !WHERE.includes(v)))) find('schema', at, `where lists some of ${WHERE.join(', ')}`);
    }
  }
}

export function lintRelease(release, { release: cut = false } = {}) {
  const findings = [];
  const find = (rule, where, message) => findings.push({ rule, where, message });
  schemaFindings(release, find);
  const held = heldWords();
  for (const t of textsOf(release)) {
    const body = t.kind === 'title' ? `### ${t.text}` : t.kind === 'summary' ? t.text : `- ${t.text}`;
    for (const f of steFindings(`## Patch notes\n\n${body}\n`)) find(`ste:${f.rule}`, t.where, f.message);
    const b = stringBreach(t.text);
    if (b) {
      if (t.kind !== 'summary' && b.words > STRING_WORDS_MAX) find('words', t.where, `${b.words} words, at most ${STRING_WORDS_MAX}`);
      if (b.sentence > SENTENCE_WORDS_MAX) find('words', t.where, `a sentence of ${b.sentence} words, at most ${SENTENCE_WORDS_MAX}`);
      for (const p of b.padding) find('padding', t.where, `padding or a long dash or emoji: ${p}`);
    }
    const uk = US_SPELLING_RE.exec(t.text);
    if (uk) find('spelling', t.where, `US spelling: "${uk[0]}"`);
    for (const w of heldIn(t.text, held)) find('held', t.where, `names a held feature or mod: "${w}"`);
    for (const [rule, re] of LEAKS) if (re.test(t.text)) find(rule, t.where, `${rule}: ${re.exec(t.text)[0].trim()}`);
    for (const m of t.text.matchAll(HOST_RE)) if (!PUBLIC_HOSTS.includes(m[1].toLowerCase())) find('host', t.where, `a host that is not public: ${m[1]}`);
  }
  for (const k of [...entriesOf(release).map(([, e]) => e?.key), ...areasOf(release).map((a) => a?.key)]) {
    if (typeof k === 'string') for (const w of heldIn(k, held)) find('held', `key:${k}`, `a key names a held feature or mod: "${w}"`);
  }
  if (cut) for (const m of draftMarkers(release)) find('draft', m, 'a pending or confirm marker is left at the cut');
  return findings;
}

export function lintFolder(dir = RELEASES_DIR, opts = {}) {
  const findings = [];
  if (!existsSync(dir)) return findings;
  const names = readdirSync(dir).sort();
  const files = names.filter((n) => n.endsWith('.json'));
  for (const n of names) if (n !== 'README.md' && !n.endsWith('.json')) findings.push({ rule: 'folder', where: n, message: 'the folder holds release files and its README only' });
  if (files.length > FOLDER_MAX) findings.push({ rule: 'folder', where: dir, message: `${files.length} files, at most ${FOLDER_MAX}: delete the oldest in the release commit (CHANGELOG.md keeps their text)` });
  for (const n of files) {
    const v = n.slice(0, -'.json'.length);
    if (!isCore(v)) { findings.push({ rule: 'folder', where: n, message: 'a file is named <MAJOR.MINOR.PATCH>.json' }); continue; }
    let release;
    try { release = JSON.parse(readFileSync(join(dir, n), 'utf8')); } catch (e) {
      findings.push({ rule: 'folder', where: n, message: `not JSON: ${e.message}` });
      continue;
    }
    if (release?.version !== v) findings.push({ rule: 'folder', where: n, message: `the file says version ${release?.version}` });
    for (const f of lintRelease(release, opts)) findings.push({ ...f, where: `${n} ${f.where}` });
  }
  return findings;
}

export function readRelease(version, dir = RELEASES_DIR) {
  const core = coreOf(version);
  if (!isCore(core)) throw new Error(`"${version}" is no version`);
  const path = join(dir, `${core}.json`);
  if (!existsSync(path)) throw new Error(`no notes file for ${core} (${path})`);
  return JSON.parse(readFileSync(path, 'utf8'));
}

const serverMark = (x) => (x.server ? ' *(server)*' : '');
const heading = (release, version = release.version) => `Tamriel Unbound ${version}${release.title ? `: ${release.title}` : ''}`;

function wrap(text, width = 120, first = '- ', next = '  ') {
  const out = [];
  let line = first;
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const lead = line === first || line === next;
    if (!lead && line.length + 1 + word.length > width) { out.push(line); line = next + word; } else line += (lead ? '' : ' ') + word;
  }
  out.push(line);
  return out.join('\n');
}

export function renderChangelog(release, { draft = false } = {}) {
  if (!draft) refuseDrafts(release);
  const out = [`## [${release.version}] - ${release.date ?? 'not yet tagged'}`, '', wrap(release.summary, 120, '', '')];
  const all = itemsOf(release, 'changelog').flatMap((s) => s.items);
  for (const kac of ['added', 'changed', 'deprecated', 'fixed', 'security', 'removed']) {
    const lines = all.filter((i) => i.kac === kac);
    if (!lines.length) continue;
    out.push('', `### ${KAC_TITLE[kac]}`, ...lines.map((i) => wrap(`${i.text}${serverMark(i)}${markersOf(i, draft)}`)));
  }
  return `${out.join('\n')}\n`;
}

export function changelogSection(text, version) {
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
  const start = lines.findIndex((l) => l.startsWith(`## [${version}]`));
  if (start < 0) return null;
  let end = lines.findIndex((l, i) => i > start && l.startsWith('## '));
  if (end < 0) end = lines.length;
  return `${lines.slice(start, end).join('\n').trimEnd()}\n`;
}

export function checkChangelog(release, changelogText) {
  const want = renderChangelog(release);
  const have = changelogSection(changelogText, release.version);
  if (have === null) return [`CHANGELOG.md has no "## [${release.version}]" section`];
  if (have === want) return [];
  const a = have.split('\n'), b = want.split('\n');
  const i = a.findIndex((l, n) => l !== b[n]);
  const at = i < 0 ? Math.min(a.length, b.length) : i;
  return [`CHANGELOG.md's [${release.version}] section and the notes file disagree at its line ${at + 1}: "${a[at] ?? ''}" vs "${b[at] ?? ''}"`];
}

const bullets = (list, draft, channel) => list.map((x) => `- ${x.text}${channel === 'game' ? '' : serverMark(x)}${x.workaround ? ` ${x.workaround}` : ''}${markersOf(x, draft)}`);

function sectionBlocks(release, channel, draft, level = '##') {
  return itemsOf(release, channel).map((s) => [`${level} ${SECTION_TITLE[s.id]}`, '', ...bullets(s.items, draft, channel)].join('\n'));
}

function areaBlock(a, draft, lineTexts) {
  const out = [];
  for (const w of linesOf(a.why)) out.push(`**Why:** ${w}`, '');
  out.push(...a.steps.map((s, i) => `${i + 1}. ${s}`), '');
  for (const e of linesOf(a.expect)) out.push(`**Expect:** ${e}`, '');
  for (const r of linesOf(a.report)) out.push(`**Report:** ${r}`, '');
  for (const n of linesOf(a.note)) out.push(`**Note:** ${n}`, '');
  if (a.where) out.push(`**Where:** ${a.where.join(', ')}`, '');
  if (lineTexts.length) out.push('**Lines in this area:**', ...lineTexts.map((t) => `- ${t}`), '');
  if (draft && hasMarkers(a)) out.push(markersOf(a, true).trim(), '');
  return out;
}

const linesByArea = (release, draft) => {
  const by = new Map();
  for (const [at, e] of entriesOf(release)) if (e.test && at !== 'highlights') by.set(e.test, [...(by.get(e.test) ?? []), `${e.text}${markersOf(e, draft)}`]);
  return by;
};

// a -rc.N build reads the notes of the release it leads to
export function renderGithub(release, { draft = false, version = release.version } = {}) {
  if (!draft) refuseDrafts(release);
  const out = [`# ${heading(release, version)}`, ''];
  if (isTestBuild(version)) out.push(`A test build of ${release.version}.`, '');
  out.push(release.summary, '');
  const hl = (release.highlights ?? []).filter((h) => carries(h, 'github'));
  if (hl.length) out.push('## Highlights', '', ...bullets(hl, draft, 'github'), '');
  for (const b of sectionBlocks(release, 'github', draft)) out.push(b, '');
  if (release.knownIssues?.length) out.push('## Known issues', '', ...bullets(release.knownIssues, draft, 'github'), '');
  if (release.testers) {
    out.push('## What to test', '', ...linesOf(release.testers.intro).map((l) => `- ${l}`), '');
    const by = linesByArea(release, draft);
    for (const a of areasOf(release)) {
      out.push('<details>', `<summary>${a.title}</summary>`, '', ...areaBlock(a, draft, by.get(a.key) ?? []), '</details>', '');
    }
  }
  if (release.report) out.push('## How to report', '', ...linesOf(release.report.text).map((l) => `- ${l}`), ...(draft && hasMarkers(release.report) ? [markersOf(release.report, true).trim()] : []), '');
  out.push('## Install and check', '',
    `- Windows installer: \`${DOWNLOAD_FILES.winSetup}\``, `- Windows, no install: \`${DOWNLOAD_FILES.winPortable}\``,
    `- macOS: \`${DOWNLOAD_FILES.mac}\``, `- Linux: \`${DOWNLOAD_FILES.linux}\``,
    '- Each file has its signature bundle beside it, with the same name and `.sigstore.json` at the end.');
  return `${out.join('\n')}\n`;
}

// split only between items, so no line is ever cut in two across posts
export function splitPosts(blocks, max = DISCORD_MAX) {
  const posts = [];
  let cur = '';
  const len = (s) => [...s].length;
  const push = () => { if (cur.trim()) posts.push(`${cur.trimEnd()}\n`); cur = ''; };
  for (const { title, lines } of blocks) {
    let head = `## ${title}\n\n`;
    if (cur && len(cur) + len(head) + len(lines[0] ?? '') + 2 > max) push();
    cur += (cur ? '\n' : '') + head;
    for (const line of lines) {
      if (len(`## ${title} (continued)\n\n`) + len(line) + 1 > max) throw new Error(`one line is too long for a post: ${line.slice(0, 60)}`);
      if (len(cur) + len(line) + 1 > max) {
        push();
        head = `## ${title} (continued)\n\n`;
        cur = head;
      }
      cur += `${line}\n`;
    }
  }
  push();
  return posts;
}

const thousands = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const POST_GROUPS = Object.freeze([['new', ['new']], ['changed-fixed', ['changed', 'fixed', 'removed']], ['online', ['online', 'performance']]]);

// the owner posts these by hand: under Discord's 2,000 so an edit has room
export function renderDiscord(release, { draft = false } = {}) {
  if (!draft) refuseDrafts(release);
  const len = (s) => [...s].length;
  const files = [];
  const sections = new Map(itemsOf(release, 'discord').map((s) => [s.id, s.items]));
  const lines = (id) => bullets(sections.get(id) ?? [], draft, 'discord');
  if (release.kind === 'hotfix') {
    const posts = splitPosts(HOTFIX_SECTIONS.filter((id) => sections.has(id)).map((id) => ({ title: SECTION_TITLE[id], lines: lines(id) })));
    const text = `# Tamriel Unbound ${release.version}\n\n${release.summary}\n\n${posts.join('\n')}`;
    if (len(text) > DISCORD_MAX) throw new Error(`a hotfix is one post, and this one is ${len(text)} characters (at most ${DISCORD_MAX})`);
    files.push({ name: '01-announce.txt', text, channel: '#announcements' });
  } else {
    const hl = (release.highlights ?? []).filter((h) => carries(h, 'discord'));
    const announce = [`# ${heading(release)}`, '', release.summary, '',
      ...(hl.length ? ['**Highlights**', ...bullets(hl, draft, 'discord'), ''] : []),
      '**Play:** <PLAY-LINK>', '**Desktop:** <DOWNLOAD-LINK>', '**Full notes and what to test:** <RELEASE-LINK>, and in the thread below.',
      '-# In the game: Main menu > Patch notes, any time, also offline.'].join('\n');
    if (len(announce) > DISCORD_MAX) throw new Error(`the announcement is ${len(announce)} characters (at most ${DISCORD_MAX})`);
    files.push({ name: '01-announce.txt', text: `${announce}\n`, channel: '#announcements' });
    const groups = [...POST_GROUPS.map(([name, ids]) => [name, ids.filter((id) => sections.has(id)).map((id) => ({ title: SECTION_TITLE[id], lines: lines(id) }))])];
    const tail = [];
    if (release.knownIssues?.length) tail.push({ title: 'Known issues', lines: bullets(release.knownIssues, draft, 'discord') });
    if (release.report) tail.push({ title: 'How to report', lines: linesOf(release.report.text).map((l) => `- ${l}`) });
    groups.push(['known-issues', tail]);
    for (const [name, blocks] of groups) {
      if (!blocks.length) continue;
      splitPosts(blocks).forEach((text, i) => files.push({ name: `${name}${i ? '-continued' : ''}`, text, channel: 'thread' }));
    }
    files.forEach((f, i) => { if (i) f.name = `${String(i + 1).padStart(2, '0')}-thread-${f.name}.txt`; });
  }
  if (release.testers) {
    const checks = areasOf(release).map((a) => `- **${a.title}**: ${linesOf(a.expect)[0] ?? ''}`);
    const head = `# Tamriel Unbound ${release.version}: what to test\n\n${linesOf(release.testers.intro).map((l) => `- ${l}`).join('\n')}\n\n`;
    const posts = splitPosts([{ title: 'Checklist', lines: [...checks, '', 'Full steps: <TESTERS-LINK>'] }], DISCORD_MAX - len(head));
    posts.forEach((p, i) => files.push({ name: posts.length > 1 ? `testers-${i + 1}.txt` : 'testers.txt', text: i ? p : head + p, channel: '#testers' }));
  }
  const title = `Tamriel Unbound ${release.version}: patch notes`;
  const readme = [`Discord drafts for Tamriel Unbound ${release.version}. Nothing here is posted: the owner posts them by hand, with no ping.`, '',
    'Post in this order:',
    ...files.map((f, i) => `${i + 1}. ${f.name} (${thousands(len(f.text))} characters) -> ${f.channel === 'thread' ? `the thread "${title}" under the announcement` : f.channel}`),
    '', `Fill in before posting: ${PLACEHOLDERS.filter((p) => files.some((f) => f.text.includes(p))).join(', ') || 'nothing'}.`,
    `Every file is at most ${thousands(DISCORD_MAX)} characters, so an edit has room under Discord's 2,000.`];
  return [...files.map(({ name, text }) => ({ name, text })), { name: 'README.txt', text: `${readme.join('\n')}\n` }];
}

export function renderTesters(release, { draft = false } = {}) {
  if (!draft) refuseDrafts(release);
  if (!release.testers) throw new Error(`${release.version} has no testers' section`);
  const out = [`# Tamriel Unbound ${release.version}: what to test`, '', ...linesOf(release.testers.intro).map((l) => `- ${l}`), ''];
  const by = linesByArea(release, draft);
  areasOf(release).forEach((a, i) => out.push(`## ${i + 1}. ${a.title}`, '', ...areaBlock(a, draft, by.get(a.key) ?? [])));
  if (release.knownIssues?.length) out.push('## Known issues (do not report these)', '', ...bullets(release.knownIssues, draft, 'github'), '');
  return `${out.join('\n').trimEnd()}\n`;
}

// the devlog site refuses SET-ON-PUBLISH, so a draft cannot go live before the owner dates it
export function renderDevlog(release, { draft = false } = {}) {
  if (!draft) refuseDrafts(release);
  const out = ['---', `title: ${JSON.stringify(heading(release))}`, 'date: SET-ON-PUBLISH', '---', '', release.summary, ''];
  const hl = (release.highlights ?? []).filter((h) => carries(h, 'devlog'));
  if (hl.length) out.push('## Highlights', '', ...bullets(hl, draft, 'devlog'), '');
  for (const b of sectionBlocks(release, 'devlog', draft)) out.push(b, '');
  if (release.knownIssues?.length) out.push('## Known issues', '', ...bullets(release.knownIssues, draft, 'devlog'), '');
  out.push('The full notes and what to test: <RELEASE-LINK>');
  return `${out.join('\n')}\n`;
}

export function renderAll(release, outdir, { draft = false, version = release.version } = {}) {
  mkdirSync(join(outdir, 'discord'), { recursive: true });
  const written = [];
  const put = (name, text) => { writeFileSync(join(outdir, ...name.split('/')), text); written.push(name); };
  put('CHANGELOG-section.md', renderChangelog(release, { draft }));
  put('github-release.md', renderGithub(release, { draft, version }));
  for (const f of renderDiscord(release, { draft })) put(`discord/${f.name}`, f.text);
  if (release.testers) put('testers.md', renderTesters(release, { draft }));
  put('devlog.md', renderDevlog(release, { draft }));
  return written;
}

function options(args) {
  const out = { _: [] };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--release') out.release = true;
    else if (a === '--check') out.check = args[i + 1] && !args[i + 1].startsWith('--') ? args[++i] : join(ROOT, 'CHANGELOG.md');
    else if (a === '--dir' || a === '--channel' || a === '--version') out[a.slice(2)] = args[++i];
    else out._.push(a);
  }
  return out;
}

function main(argv) {
  const [cmd, ...rest] = argv;
  const o = options(rest);
  const dir = o.dir ?? RELEASES_DIR;
  const draft = !o.release;
  const say = (findings) => { for (const f of findings) console.error(`${f.rule}  ${f.where}  ${f.message}`); return findings.length ? 1 : 0; };
  switch (cmd) {
    case 'import': {
      const release = importDraft(readFileSync(o._[0], 'utf8'));
      mkdirSync(dir, { recursive: true });
      const path = join(dir, `${release.version}.json`);
      writeFileSync(path, stableJson(release));
      console.log(`wrote ${path}`);
      return say(lintRelease(release));
    }
    case 'draft': process.stdout.write(exportDraft(readRelease(o._[0], dir))); return 0;
    case 'lint': {
      const findings = o._[0] ? lintRelease(readRelease(o._[0], dir), { release: o.release }) : lintFolder(dir, { release: o.release });
      if (!findings.length) console.log('the notes keep every rule the lint reads');
      return say(findings);
    }
    case 'changelog': {
      const release = readRelease(o._[0], dir);
      if (!o.check) { process.stdout.write(renderChangelog(release, { draft })); return 0; }
      const problems = checkChangelog(release, readFileSync(o.check, 'utf8'));
      for (const p of problems) console.error(p);
      if (!problems.length) console.log(`CHANGELOG.md's [${release.version}] section is the notes file's`);
      return problems.length ? 1 : 0;
    }
    case 'github': process.stdout.write(renderGithub(readRelease(o._[0], dir), { draft, version: coreOf(o._[0]) === o._[0] ? undefined : String(o._[0]).replace(/^v/, '') })); return 0;
    case 'discord': {
      mkdirSync(o._[1], { recursive: true });
      for (const f of renderDiscord(readRelease(o._[0], dir), { draft })) writeFileSync(join(o._[1], f.name), f.text);
      return 0;
    }
    case 'testers': process.stdout.write(renderTesters(readRelease(o._[0], dir), { draft })); return 0;
    case 'devlog': process.stdout.write(renderDevlog(readRelease(o._[0], dir), { draft })); return 0;
    case 'bundle': {
      const list = writeBundle(o._[0], { dir, channel: o.channel ?? '', ...(o.version ? { version: o.version } : {}) });
      console.log(`releases.json: ${list.length} release${list.length === 1 ? '' : 's'}`);
      return 0;
    }
    case 'all': {
      if (say(lintRelease(readRelease(o._[0], dir), { release: o.release })) && o.release) return 1;
      const written = renderAll(readRelease(o._[0], dir), o._[1], { draft, version: String(o._[0]).replace(/^v/, '') });
      console.log(`wrote ${written.length} files into ${o._[1]}`);
      return 0;
    }
    default:
      console.error('usage: releaseNotes.mjs import <draft.md> | draft <v> | lint [<v>] | changelog <v> [--check [<file>]] | github <v> | discord <v> <outdir> | testers <v> | devlog <v> | bundle <dist> | all <v> <outdir>  [--release] [--dir <dir>]');
      return 2;
  }
}

if (isMain(import.meta.url)) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) {
    console.error(`releaseNotes: ${e.message}`);
    process.exitCode = 1;
  }
}
