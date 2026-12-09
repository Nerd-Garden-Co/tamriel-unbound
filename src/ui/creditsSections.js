import { t, intlLocale } from '../systems/textManager.js';
import { CREDITS, translationCredits, listOf } from './credits.js';
import { BUILT_VERSION, shownVersion } from '../net/builtServices.js';
import CREDITS_DATA from './creditsLibraries.json' with { type: 'json' };

export const CREDITS_SECTION_ORDER = Object.freeze(['team', 'notices', 'mods', 'libraries', 'fontsAndSound', 'translations', 'thanks']);

// The built-on rows are kept in one table for the record; the page files each under the section that owes it.
const TEAM_WORKS = Object.freeze(['raum-book', 'decor-index', 'event-grounds', 'housing']);
const FONT_AND_SOUND_WORKS = Object.freeze(['silkscreen-five', 'vorbis-fsb-setups']);
export function builtOnSection(row) {
  const v = row.vendor ?? [];
  if (!v.length || v.includes('dfu-quests')) return 'notices';
  if (v.some((x) => TEAM_WORKS.includes(x))) return 'team';
  if (v.some((x) => FONT_AND_SOUND_WORKS.includes(x))) return 'fontsAndSound';
  return 'mods';
}

const holderOf = (notice) => /^Copyright \([cC]\) [\d-]+ (.+)$/m.exec(notice ?? '')?.[1] ?? null;

// The holders and links are the OFL files' own words (credits_page.test.js reads each file for them).
const FONTS = Object.freeze([
  Object.freeze({ title: 'Jacquard 12', project: 'Soft Type', designer: 'Sarah Cadigan-Fried', path: 'public/fonts/jacquard12/', link: 'https://github.com/scfried/soft-type-jacquard', role: 'wordmark' }),
  Object.freeze({ title: 'Pixelify Sans', project: 'Pixelify Sans', designer: 'Stefie Justprince', path: 'public/fonts/pixelifysans/', link: 'https://github.com/eifetx/Pixelify-Sans', role: 'pixel' }),
  Object.freeze({ title: 'Cormorant', project: 'Cormorant', designer: 'Christian Thalmann', path: 'public/fonts/cormorant/', role: 'display' }),
  Object.freeze({ title: 'Barlow Semi Condensed', project: 'Barlow', designer: 'Jeremy Tribby', path: 'public/fonts/barlowsemicondensed/', link: 'https://github.com/jpt/barlow', role: 'data' }),
  Object.freeze({ title: 'Grenze Gotisch', project: 'Grenze Gotisch', designer: 'Omnibus-Type', path: 'public/fonts/grenzegotisch/', link: 'https://github.com/Omnibus-Type/Grenze-Gotisch', role: 'gothic' }),
  Object.freeze({ title: 'OpenDyslexic', holder: 'Abbie Gonzalez', path: 'public/fonts/opendyslexic/', link: 'https://abbiecod.es', role: 'dyslexic' }),
]);
const fontRole = (role) => ({
  wordmark: t('credits.font.wordmark', 'The pixel blackletter of the wordmark, in the menu and the launcher.'),
  pixel: t('credits.font.pixel', 'The pixel face of the menu and the enhanced interface, beside the wordmark.'),
  display: t('credits.font.display', 'The serif of the menu\'s titles and the enhanced interface\'s book text.'),
  data: t('credits.font.data', 'The condensed sans of the menu\'s small print.'),
  gothic: t('credits.font.gothic', 'The gothic face the menu keeps beside its wordmark.'),
  dyslexic: t('credits.font.dyslexic', 'One of the faces a player may choose to read the interface in.'),
})[role];

function fontRows() {
  return FONTS.map((f) => Object.freeze({
    title: f.title,
    author: f.holder ?? t('credits.author.projectAuthors', 'The {project} Project Authors', { project: f.project }),
    what: f.designer ? t('credits.font.designed', '{role} Designed by {designer}.', { role: fontRole(f.role), designer: f.designer }) : fontRole(f.role),
    terms: t('credits.font.terms', 'SIL Open Font License 1.1; the license travels with the face in {path}.', { path: f.path }),
    link: f.link,
    source: f.path,
  }));
}

function soundRow() {
  return Object.freeze({
    title: t('credits.sound.title', 'Sound effects'),
    author: 'Tamriel Unbound (TUO)',
    what: t('credits.sound.what', 'The sea fight\'s guns, the climb and the gathering crafts sound as the port\'s own tools synthesize them from noise and sine. Daggerfall\'s own sounds and music play from your copy of the game, and a mod\'s sounds are credited with the mod.'),
    terms: t('credits.sound.terms', 'Every file\'s source is listed in {path}.', { path: 'public/sfx/SOURCES.md' }),
  });
}

function noticeRows(builtOn, notices) {
  const rows = [];
  for (const r of builtOn) {
    if (!(r.vendor ?? []).length) {
      rows.push(Object.freeze({ title: r.title, author: r.author, what: r.what, notice: notices.bethesda, vendor: r.vendor }));
      rows.push(Object.freeze({ title: t('credits.notice.trademark', 'Trademark notice'), notice: notices.trademark }));
    } else {
      rows.push(Object.freeze({ title: r.title, author: r.author, what: r.what, link: r.link, notice: notices.daggerfallUnity, vendor: r.vendor }));
    }
  }
  rows.push(Object.freeze({ title: t('credits.notice.frenchGrammar', 'French grammar processor'), author: holderOf(notices.frenchGrammar), notice: notices.frenchGrammar }));
  return rows;
}

const byTitle = (rows) => {
  const order = new Intl.Collator(intlLocale(), { sensitivity: 'base' });
  return [...rows].sort((a, b) => order.compare(a.title, b.title));
};

// The inputs are open because node has no pack rows: a test hands in the ones the browser globs.
export function creditsSections({ credits = CREDITS, data = CREDITS_DATA, languages = translationCredits() } = {}) {
  const { notices } = data;
  const builtOn = (s) => credits.builtOn.filter((r) => builtOnSection(r) === s);
  const team = Object.freeze({ title: 'Tamriel Unbound', author: listOf(notices.team), what: t('credits.team.what', 'The game itself: its code, its own data and its own sounds, under the MIT License.') });
  const mods = byTitle([...builtOn('mods'), ...credits.mods]).map((m) => Object.freeze({
    title: m.title, version: m.version, detail: t('menu.credits.by', 'by {author}', { author: m.author }), vendor: m.vendor,
  }));
  const libraries = data.libraries.map((l) => Object.freeze({
    title: l.name, version: l.version, detail: l.scope === 'desktop' ? t('credits.library.desktop', '{license}, in the desktop app', { license: l.license }) : l.license,
  }));
  const sections = {
    team: { heading: t('credits.page.team', 'The Tamriel Unbound team'), rows: [team, ...builtOn('team')] },
    notices: { heading: t('credits.page.notices', 'Daggerfall and Daggerfall Unity'), rows: noticeRows(builtOn('notices'), notices) },
    mods: { heading: t('menu.credits.mods', 'Mods'), note: t('credits.page.modsNote', 'Every mod below ships with its author\'s recorded permission.'), rows: mods, compact: true },
    libraries: { heading: t('credits.page.libraries', 'Libraries'), note: t('credits.page.librariesNote', 'Read from the lockfiles: each direct dependency, the version it is locked at and the license it declares.'), rows: libraries, compact: true },
    fontsAndSound: { heading: t('credits.page.fontsAndSound', 'Fonts and sound'), rows: [...fontRows(), ...builtOn('fontsAndSound'), soundRow()] },
    translations: { heading: t('menu.credits.translations', 'Translations'), rows: languages },
    thanks: { heading: t('credits.page.thanks', 'Special thanks'), rows: thanksRows() },
  };
  return CREDITS_SECTION_ORDER.map((id) => Object.freeze({ id, ...sections[id] })).filter((s) => s.rows.length);
}

function thanksRows() {
  const what = t('credits.thanks.formats', 'The format documentation the readers were checked against.');
  return [
    Object.freeze({ title: 'Daggerfall Workshop', what, link: 'https://www.dfworkshop.net/' }),
    Object.freeze({ title: 'UESP', what, link: 'https://en.uesp.net/wiki/Daggerfall:Daggerfall' }),
  ];
}

export function creditsFoot(version = BUILT_VERSION) {
  const shown = shownVersion(version);
  return shown ? t('credits.page.foot', 'Tamriel Unbound {version}', { version: shown }) : t('credits.page.footDev', 'Tamriel Unbound, a development build');
}
