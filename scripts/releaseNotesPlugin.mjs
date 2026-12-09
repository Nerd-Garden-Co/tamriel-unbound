// The build reads the notes from disk and nothing else: a game copy shows its notes with no network at all.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readVersion } from './buildVersion.mjs';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const RELEASES_DIR = join(ROOT, 'content', 'releases');
export const SECTIONS = Object.freeze([
  ['new', 'New'], ['changed', 'Changed'], ['fixed', 'Fixed'], ['online', 'Online and safety'], ['performance', 'Performance'],
  ['removed', 'Removed'],
]);
export const SECTION_TITLE = Object.freeze(Object.fromEntries(SECTIONS));
export const CHANNELS = Object.freeze(['changelog', 'github', 'discord', 'devlog', 'game']);
// a draft marker must never reach a player outside the team, and PTR testers are outside it
export const STRICT_CHANNELS = Object.freeze(['prod', 'ptr']);

const CORE_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

export const coreOf = (v) => String(v ?? '').trim().replace(/^v/, '').split(/[-+]/)[0];
export const isCore = (v) => CORE_RE.test(String(v));
export function cmpCore(a, b) {
  const x = coreOf(a).split('.').map(Number), y = coreOf(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

export function stableJson(value, indent = 2) {
  const sort = (v) => {
    if (Array.isArray(v)) return v.map(sort);
    if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sort(v[k])]));
    return v;
  };
  return `${JSON.stringify(sort(value), null, indent)}\n`;
}

export const linesOf = (text) => String(text ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
export const carries = (entry, channel) => !Array.isArray(entry?.only) || entry.only.includes(channel);
export const listOf = (x) => (Array.isArray(x) ? x : []);
export const itemsOf = (release, channel) => listOf(release.sections).map((s) => ({ id: s.id, items: (s.items ?? []).filter((i) => carries(i, channel)) }))
  .filter((s) => s.items.length);
export const areasOf = (release) => listOf(release?.testers?.areas);

export function entriesOf(release) {
  const out = [];
  for (const h of listOf(release?.highlights)) out.push(['highlights', h]);
  for (const s of listOf(release?.sections)) for (const i of listOf(s?.items)) out.push([`sections.${s.id}`, i]);
  for (const k of listOf(release?.knownIssues)) out.push(['knownIssues', k]);
  return out;
}

export const hasMarkers = (x) => typeof x?.pending === 'string' || typeof x?.confirm === 'string';
export function draftMarkers(release) {
  const found = [];
  for (const [at, e] of entriesOf(release)) if (hasMarkers(e)) found.push(`${at}:${e.key}`);
  if (hasMarkers(release.report)) found.push('report');
  for (const a of areasOf(release)) if (hasMarkers(a)) found.push(`testers:${a.key}`);
  return found;
}

export function readReleases(dir = RELEASES_DIR) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((n) => n.endsWith('.json') && isCore(n.slice(0, -5))).map((n) => {
    let release;
    try { release = JSON.parse(readFileSync(join(dir, n), 'utf8')); } catch (e) { throw new Error(`${n}: not JSON: ${e.message}`); }
    if (release?.version !== n.slice(0, -5)) throw new Error(`${n}: the file says version ${release?.version}`);
    return release;
  }).sort((a, b) => cmpCore(b.version, a.version));
}

const isText = (v) => typeof v === 'string' && v.trim() !== '';
const entryProblems = (list, at) => (list == null ? [] : !Array.isArray(list) ? [`${at} is no list`]
  : list.flatMap((e, i) => (isText(e?.key) && isText(e?.text) ? [] : [`${at}[${i}] needs a key and a text`])));

// what the game and the launcher need to draw a release; the lint holds the rest
export function shapeProblems(r) {
  const out = [];
  if (!isText(r?.summary)) out.push('no summary');
  if (r?.title != null && typeof r.title !== 'string') out.push('a title is text');
  if (r?.date != null && typeof r.date !== 'string') out.push('a date is text or null');
  out.push(...entryProblems(r?.highlights, 'highlights'), ...entryProblems(r?.knownIssues, 'knownIssues'));
  if (!Array.isArray(r?.sections)) out.push('sections is no list');
  else r.sections.forEach((s, i) => {
    if (!Object.hasOwn(SECTION_TITLE, s?.id)) out.push(`sections[${i}] has no known id`);
    out.push(...entryProblems(s?.items ?? null, `sections[${i}].items`));
    if (!Array.isArray(s?.items)) out.push(`sections[${i}].items is no list`);
  });
  if (r?.report != null && !isText(r.report.text)) out.push('report.text is the how-to-report lines');
  return out;
}

// only the Markdown the launcher's news panel draws: headings, bullets, paragraphs, bold
export function launcherText(release) {
  const out = [];
  if (release.title) out.push(`# ${release.title}`, '');
  out.push(release.summary, '');
  const hl = (release.highlights ?? []).filter((h) => carries(h, 'game'));
  if (hl.length) out.push('## Highlights', ...hl.map((h) => `- ${h.text}`), '');
  for (const s of itemsOf(release, 'game')) out.push(`## ${SECTION_TITLE[s.id]}`, ...s.items.map((i) => `- ${i.text}`), '');
  const known = listOf(release.knownIssues).filter((k) => carries(k, 'game'));
  if (known.length) out.push('## Known issues', ...known.map((k) => `- ${k.text}${k.workaround ? ` ${k.workaround}` : ''}`), '');
  if (release.report) out.push('## How to report', ...linesOf(release.report.text).map((l) => `- ${l}`));
  return out.join('\n').trim();
}

const gameItem = ({ key, text, server, where, mode }) => ({ key, text, ...(server ? { server: true } : {}), ...(where ? { where } : {}), ...(mode ? { mode } : {}) });

// a build never ships the notes of a version newer than itself, nor draft markers to players outside the team
export function bundleReleases(releases, { version, strict = false, warn = () => {} } = {}) {
  const shipped = releases.filter((r) => cmpCore(r.version, version) <= 0).sort((a, b) => cmpCore(b.version, a.version));
  for (const r of shipped) {
    const broken = shapeProblems(r);
    if (broken.length) throw new Error(`releases.json refused: ${r.version}: ${broken.join('; ')}`);
    const left = draftMarkers(r);
    if (!left.length) continue;
    if (strict) throw new Error(`${r.version} still holds draft markers, and this channel ships only finished notes: ${left.join(', ')}`);
    warn(`${r.version} still holds draft markers (${left.length}); a prod or ptr build refuses it`);
  }
  return shipped.map((r) => ({
    version: r.version, date: r.date ?? null, title: r.title ?? null, summary: r.summary,
    highlights: (r.highlights ?? []).filter((h) => carries(h, 'game')).map(({ key, text }) => ({ key, text })),
    sections: itemsOf(r, 'game').map((s) => ({ id: s.id, items: s.items.map(gameItem) })),
    knownIssues: (r.knownIssues ?? []).filter((k) => carries(k, 'game')).map(({ key, text, workaround }) => ({ key, text, ...(workaround ? { workaround } : {}) })),
    report: r.report ? linesOf(r.report.text) : [],
    text: launcherText(r),
  }));
}

export function writeBundle(dist, { dir = RELEASES_DIR, version = readVersion(ROOT), channel = '', warn = (m) => console.warn(m) } = {}) {
  const list = bundleReleases(readReleases(dir), { version, strict: STRICT_CHANNELS.includes(channel), warn });
  mkdirSync(dist, { recursive: true });
  writeFileSync(join(dist, 'releases.json'), stableJson(list, 0));
  return list;
}

// configResolved names the channel the bundle bakes in, so a strict channel refuses exactly what it would ship
export function releaseNotesBundle({ root = ROOT, write = writeBundle, warn = (m) => console.warn(m) } = {}) {
  let channel = '';
  let outDir = join(root, 'dist');
  return {
    name: 'release-notes',
    apply: 'build',
    configResolved(config) {
      channel = String(config.env?.VITE_TUO_CHANNEL ?? '');
      outDir = resolve(config.root ?? root, config.build?.outDir ?? 'dist');
    },
    closeBundle() {
      write(outDir, { dir: join(root, 'content', 'releases'), version: readVersion(root), channel, warn });
    },
  };
}
