// A lazy chunk that imports nothing of the menu's: the boot chunk stays as it was, and the menu hands it the law's source.
import { t, currentLocale, BASE_LOCALE } from '../systems/textManager.js';

const IN_BUILD = typeof window !== 'undefined' && !!import.meta.env;
// a translation is an overlay over the English, read key by key; none ships yet, so the build finds none
const OVERLAYS = IN_BUILD ? import.meta.glob('../../locales/*/releases/*.json') : {};
let overlays = OVERLAYS;
const loaded = new Map();
let view = { key: null, state: 'idle', releases: [] };
export function notesPaneForTest(map) { overlays = map ?? OVERLAYS; loaded.clear(); view = { key: null, state: 'idle', releases: [] }; card = { version: null, lines: [] }; }

const SECTION_TEXT = Object.freeze({
  new: () => t('notes.section.new', 'New'),
  changed: () => t('notes.section.changed', 'Changed'),
  fixed: () => t('notes.section.fixed', 'Fixed'),
  online: () => t('notes.section.online', 'Online and safety'),
  performance: () => t('notes.section.performance', 'Performance'),
  removed: () => t('notes.section.removed', 'Removed'),
});
const SYSTEMS = Object.freeze({ windows: 'Windows', linux: 'Linux', mac: 'macOS' });
const OS_OF = Object.freeze({ win32: 'windows', linux: 'linux', darwin: 'mac' });

// a line the record keeps but the game has no use for (`only` without `game`) is never drawn
const carried = (e) => !Array.isArray(e?.only) || e.only.includes('game');
const list = (x) => (Array.isArray(x) ? x : []);
// a JSON chunk answers its module; a test hands the object itself
const json = (m) => m?.default ?? m;

export const buildWhere = (shell = globalThis.daggerShell) => (shell ? ['desktop', OS_OF[shell.platform]].filter(Boolean) : ['browser']);

// a line for elsewhere is marked, never hidden, so a reader can tell what changed for others
export function lineMarks(item, where) {
  const marks = [];
  const w = list(item?.where);
  if (w.length && !w.some((x) => where.includes(x))) {
    const systems = w.filter((x) => SYSTEMS[x]).map((x) => SYSTEMS[x]);
    marks.push(!where.includes('browser') && w.includes('browser') ? t('notes.browserOnly', 'Browser only')
      : where.includes('browser') ? t('notes.desktopOnly', 'Desktop only') : t('notes.systemsOnly', '{systems} only', { systems: systems.join(', ') }));
  }
  const m = list(item?.mode);
  if (m.length === 1 && m[0] === 'online') marks.push(t('notes.onlineOnly', 'Online only'));
  if (m.length === 1 && m[0] === 'offline') marks.push(t('notes.offlineOnly', 'Offline only'));
  return marks;
}

// a string replaces an entry's text; an object replaces the fields it names; a key it lacks keeps the English
export function overlayRelease(release, overlay) {
  const o = overlay && typeof overlay === 'object' ? overlay : {};
  let fellBack = false;
  const word = (val, field, english) => {
    const tr = typeof val === 'string' && field === 'text' ? val : val?.[field];
    if (typeof tr === 'string' && tr.trim()) return tr;
    if (english != null) fellBack = true;
    return english;
  };
  const entry = (e, fields) => Object.fromEntries([...Object.entries(e), ...fields.filter((f) => e[f] != null).map((f) => [f, f === 'steps' ? list(e.steps).map((s, i) => word(o[e.key]?.steps, i, s)) : word(o[e.key], f, e[f])])]);
  const out = {
    ...release,
    title: release.title ? word(o.title, 'text', release.title) : release.title,
    summary: word(o.summary, 'text', release.summary),
    highlights: list(release.highlights).filter(carried).map((h) => entry(h, ['text'])),
    sections: list(release.sections).map((s) => ({ ...s, items: list(s.items).filter(carried).map((i) => entry(i, ['text'])) })),
    knownIssues: list(release.knownIssues).filter(carried).map((k) => entry(k, ['text', 'workaround'])),
    report: release.report ? { text: word(o.report, 'text', release.report.text) } : release.report,
    testers: release.testers ? { intro: word(o.testers, 'intro', release.testers.intro), areas: list(release.testers.areas).map((a) => entry(a, ['title', 'why', 'steps', 'expect', 'report', 'note'])) } : release.testers,
  };
  return { release: out, fellBack };
}

// the notes come out of the bundle the build shipped, and nothing else: no network, online or off
export function loadRelease(version, files, locale = currentLocale()) {
  const id = `${locale}|${version}`;
  if (loaded.has(id)) return loaded.get(id);
  const file = Object.keys(files ?? {}).find((p) => p.endsWith(`/${version}.json`));
  const lang = String(locale ?? BASE_LOCALE);
  const tags = lang === BASE_LOCALE ? [] : [lang, lang.split('-')[0]];
  const over = tags.map((tag) => Object.keys(overlays).find((p) => p.endsWith(`/locales/${tag}/releases/${version}.json`))).find(Boolean);
  const p = !file ? Promise.resolve(null)
    : Promise.all([files[file](), over ? overlays[over]() : null]).then(([release, overlay]) => {
      const r = overlayRelease(json(release), json(overlay));
      return tags.length ? r : { ...r, fellBack: false };
    });
  loaded.set(id, p);
  p.catch(() => loaded.delete(id));
  return p;
}

// the title screen's card, drawn here so the boot chunk carries none of it: its version and up to three highlights
let card = { version: null, lines: [] };
export const prepareCard = (version, files) => loadRelease(version, files).then((r) => { card = { version, lines: list(r?.release.highlights).slice(0, 3).map((h) => h.text) }; });
export function notesCardNode({ el, acts, version, read, hide }) {
  const box = el('div', 'px-langoffer');
  box.append(el('div', 'px-langoffer-q', t('notes.cardTitle', 'New in {version}', { version: `v${version}` })));
  for (const line of card.version === version ? card.lines : []) box.append(el('div', 'px-langoffer-note', line));
  box.append(acts([
    { label: t('notes.cardRead', 'Read the patch notes'), primary: true, onClick: read },
    { label: t('notes.cardHide', 'Hide until the next update'), onClick: hide },
  ]));
  return box;
}

function want(repaint, { files, versions }) {
  const key = `${currentLocale()}|${versions.join(',')}`;
  if (view.key === key) return view;
  view = { key, state: versions.length ? 'loading' : 'none', releases: [] };
  if (versions.length) {
    Promise.all(versions.map((v) => loadRelease(v, files))).then((rs) => {
      if (view.key !== key) return;
      view = { ...view, state: 'ready', releases: rs.filter(Boolean) };
      repaint?.();
    }, (err) => {
      if (view.key !== key) return;
      console.warn('[notes] the patch notes could not be read:', err?.message ?? err);
      view = { ...view, state: 'failed' };
      repaint?.();
    });
  }
  return view;
}

function drawRelease(el, box, { release, fellBack }, { open, testBuild, where }) {
  const head = el('h3', null, release.title || `v${release.version}`);
  if (open) box.append(head);
  else { const s = el('summary', null); s.append(head); box.append(s); }
  const meta = el('p', 'meta', [release.title ? `v${release.version}` : '', open && testBuild ? '' : release.date ?? ''].filter(Boolean).join(' · '));
  if (open && testBuild) meta.append(' ', el('span', 'tag', t('notes.testBuild', 'Test build')));
  box.append(meta);
  if (fellBack) box.append(el('p', 'meta', t('settings.language.machine', 'Translation being worked on by humans')));
  box.append(el('p', null, release.summary));
  const block = (title, rows, line) => {
    if (!rows.length) return;
    box.append(el('h4', null, title));
    const ul = el('ul', null);
    for (const r of rows) ul.append(line(r));
    box.append(ul);
  };
  block(t('notes.highlights', 'Highlights'), list(release.highlights), (h) => el('li', null, h.text));
  for (const s of list(release.sections)) {
    if (!SECTION_TEXT[s.id]) continue;
    block(SECTION_TEXT[s.id](), list(s.items), (i) => {
      const li = el('li', null, i.text);
      if (i.server) li.append(' ', el('span', 'tag', t('notes.realmTag', 'Realm')));
      for (const m of lineMarks(i, where)) li.append(' ', el('span', 'tag grey', m));
      return li;
    });
  }
  block(t('notes.knownIssues', 'Known issues'), list(release.knownIssues), (k) => el('li', null, k.workaround ? `${k.text} ${k.workaround}` : k.text));
  block(t('notes.howToReport', 'How to report'), String(release.report?.text ?? '').split('\n').map((l) => l.trim()).filter(Boolean), (l) => el('li', null, l));
  // a test build's players are its testers: what to test stands under the release it leads to
  if (open && testBuild && release.testers) {
    box.append(el('h4', null, t('notes.whatToTest', 'What to test')));
    for (const l of String(release.testers.intro ?? '').split('\n').filter((x) => x.trim())) box.append(el('p', 'meta', l));
    for (const a of list(release.testers.areas)) {
      box.append(el('p', null, a.title));
      const ol = el('ol', null);
      for (const s of list(a.steps)) ol.append(el('li', null, s));
      box.append(ol);
      if (a.expect) box.append(el('p', 'meta', t('notes.expect', 'What you should see: {expect}', { expect: a.expect })));
    }
  }
}

export function drawNotesPane(body, { el, repaint, files, versions, testBuild }) {
  const v = want(repaint, { files, versions });
  if (v.state === 'none') {
    const e = el('div', 'empty');
    e.append(el('p', null, t('notes.none', 'This copy of the game carries no patch notes.')));
    body.append(e);
    return;
  }
  if (v.state !== 'ready') {
    body.append(el('p', 'meta', v.state === 'failed' ? t('notes.unread', 'The patch notes could not be read.') : t('notes.loading', 'Reading the patch notes')));
    return;
  }
  const where = buildWhere();
  v.releases.forEach((r, i) => {
    const box = el(i === 0 ? 'div' : 'details', 'card');
    drawRelease(el, box, r, { open: i === 0, testBuild, where });
    body.append(box);
  });
}
