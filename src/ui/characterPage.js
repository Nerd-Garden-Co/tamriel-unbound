// THE CHARACTER PAGE - the SERVER's page for a character, opened from the F-menu's
// Player info row for another player and from the account card for one's own. Every group below the header is drawn only
// when the service's answer carries it (it filtered by the viewer's relation; this client never filters another's page).
// The header's badge, Renown, tag and house are the ROOM's word (the relay's, off the signed token), never the answer's.
// The own page edits the bio and the visibility, previews through the same law the server runs (net/profileLaw.js),
// and shows the censor's cut before the save (net/bioCensor.js) - the cut that counts is the service's.
// A pointer surface like ui/profileWindow.js; prefix `dfcharpage`, a sheet of its own (AUDIT SOC C1).
import { isTextEntryTarget } from './input.js';
import { titleBadge, glyphBadges, glyphSvgNode, paintTitle } from './playerBadge.js';
import { PIXELIFY_FIVE_FACE, PIXEL_FONT_CSS } from './pixelifyFive.js';
import { ATTR_SHORT, ATTR_LABELS, VITAL_LABELS, profileDuelLine, profileGateLine, profileRaidLine, profileSerpentLine, profileSdLine } from './profileWindow.js';
import { profileSeaLine } from '../net/sea/seaRecord.js';   // GUILD-SEA-A: the Sea record, a line of the Record group (its visibility tier)
import { profileSeaGuildLine } from '../net/sea/seaGuildBook.js';   // GUILD-SEA-B3: the guild's trade at sea, a line of the same group
import { raceDisplayName } from '../systems/talk/talkSession.js';
import { STAT_KEYS_ORDER } from '../systems/chargen.js';
import { renownText } from '../net/renown.js';
import { guildTagText, GUILD_RANK_NAMES } from '../net/guild/guildLaw.js';
import { houseLine } from '../net/houseLaw.js';
import { PROFESSIONS, rankName } from '../net/professionLaw.js';
import { VISIBILITY_GROUPS, VISIBILITY_LEVELS, VISIBILITY_DEFAULTS, BIO_MAX, BIO_LINES_MAX, normaliseVisibility, filterProfile } from '../net/profileLaw.js';
import { censorBio } from '../net/bioCensor.js';
import { t } from '../systems/textManager.js';

export const CHARACTER_PAGE_STYLE_ID = 'dagger-charpage-style';
export const PAGE_STATES = Object.freeze(['asking', 'answered', 'silent', 'offline', 'notRealm']);
/** The groups under the header, in the order the page draws them. */
export const PAGE_GROUPS = Object.freeze(VISIBILITY_GROUPS.filter((g) => g !== 'header'));
/** Who the own page can be previewed as. */
export const PREVIEW_AS = Object.freeze(['stranger', 'party', 'guild']);

export function groupTitle(g) {
  switch (g) {
    case 'header': return t('charpage.group.header', 'Name, race, class and level');
    case 'titles': return t('charpage.group.titles', 'Titles');
    case 'guilds': return t('charpage.group.guilds', 'Guilds');
    case 'professions': return t('charpage.group.professions', 'Professions');
    case 'quests': return t('charpage.group.quests', 'Quest lines');
    case 'stats': return t('charpage.group.stats', 'Attributes');
    case 'record': return t('charpage.group.record', 'Record');
    case 'bio': return t('charpage.group.bio', 'Bio');
    default: return String(g);
  }
}
export function levelWord(l) {
  switch (l) {
    case 'hidden': return t('charpage.level.hidden', 'Hidden');
    case 'party': return t('charpage.level.party', 'Party');
    case 'guild': return t('charpage.level.guild', 'Guild');
    case 'everyone': return t('charpage.level.everyone', 'Everyone');
    default: return String(l);
  }
}
export function previewWord(as) {
  switch (as) {
    case 'stranger': return t('charpage.preview.stranger', 'As a stranger sees it');
    case 'party': return t('charpage.preview.party', 'As a party mate sees it');
    case 'guild': return t('charpage.preview.guild', 'As a guild mate sees it');
    default: return t('charpage.preview.off', 'View as others see it');
  }
}
export function pageNote(state, who) {
  if (state === 'asking') return t('charpage.note.asking', 'Asking the account service for {who}\'s page...', { who });
  if (state === 'silent') return t('charpage.note.silent', 'The account service did not answer about {who}.', { who });
  if (state === 'offline') return t('charpage.note.offline', 'Not signed in: the page cannot be read.');
  if (state === 'notRealm') return t('charpage.note.notRealm', '{who} is not in this realm.', { who });
  return null;
}
/** The one line after a save that cut something - never the words. */
export const removedNotice = (n) => (Number.isSafeInteger(n) && n > 0 ? t('charpage.removed', '{n, plural, one {# word was} other {# words were}} removed from your bio.', { n }) : null);
export const removedPreview = (n) => (Number.isSafeInteger(n) && n > 0 ? t('charpage.removedPreview', '{n, plural, one {# word will be} other {# words will be}} removed when you save.', { n }) : null);

const titleEntry = (x) => (typeof x === 'string' ? { title: x } : x && typeof x === 'object' ? { title: x.id ?? x.title, ts: x.ts } : null);
export const titlesLines = (titles) => (Array.isArray(titles) ? titles : []).map(titleEntry).filter(Boolean).map((p) => titleBadge(p)?.text ?? null).filter(Boolean);
export const guildLines = (guilds) => (Array.isArray(guilds) ? guilds : []).filter((g) => g && typeof g.name === 'string').map((g) => {
  const rank = Number.isSafeInteger(g.rank) ? GUILD_RANK_NAMES[g.rank] ?? null : null;
  const tag = guildTagText(g.tag);
  return [g.name, tag, rank ? `- ${rank}` : null, typeof g.seat === 'string' && g.seat ? `, ${g.seat}` : null].filter(Boolean).join(' ').replace(' ,', ',');
});
export const professionLines = (professions) => (Array.isArray(professions) ? professions : []).map((p) => {
  const prof = PROFESSIONS.find((x) => x.id === p?.id);
  if (!prof) return null;
  const rank = Number.isSafeInteger(p.rank) ? Math.max(0, Math.min(100, p.rank)) : 0;
  return `${prof.name} - ${rankName(rank)} ${rank}${typeof p.spec === 'string' && p.spec ? ` (${p.spec})` : ''}`;
}).filter(Boolean);
export const questLines = (quests) => (Array.isArray(quests) ? quests : []).filter((q) => q && typeof q.id === 'string' && typeof q.name === 'string')
  .map((q) => ({ id: q.id, text: typeof q.step === 'string' && q.step ? `${q.name} - ${q.step}` : q.name, shared: q.shared === true }));
export function statsBlock(stats) {
  const attrs = Array.isArray(stats?.attrs) && stats.attrs.length === STAT_KEYS_ORDER.length ? stats.attrs : null;
  const vitals = Array.isArray(stats?.vitals) && stats.vitals.length === VITAL_LABELS.length ? stats.vitals : null;
  if (!attrs) return null;
  return {
    attrs: STAT_KEYS_ORDER.map((key, i) => ({ key, short: ATTR_SHORT[i], label: ATTR_LABELS[i], value: attrs[i] })),
    vitals: vitals ? VITAL_LABELS.map((label, i) => ({ label, value: vitals[i] })) : [],
  };
}
export const recordLines = (record) => [profileDuelLine(record), profileGateLine(record), profileRaidLine(record), profileSerpentLine(record), profileSdLine(record), profileSeaLine(record), profileSeaGuildLine(record)].filter(Boolean);
export const bioLines = (bio) => (typeof bio === 'string' && bio ? bio.split('\n') : []);

const emptyWord = (g) => (g === 'bio' ? t('charpage.empty.bio', 'No bio yet.') : t('charpage.empty.group', 'Nothing to show yet.'));

/** One group's body off the answer's value - null where the group was not answered. */
export function groupBody(g, value) {
  if (value == null) return null;
  if (g === 'stats') { const s = statsBlock(value); return s ? { kind: 'stats', ...s } : { kind: 'empty', text: emptyWord(g) }; }
  if (g === 'quests') { const lines = questLines(value); return lines.length ? { kind: 'quests', lines } : { kind: 'empty', text: emptyWord(g) }; }
  if (g === 'bio') { const lines = bioLines(value); return lines.length ? { kind: 'bio', lines } : { kind: 'empty', text: emptyWord(g) }; }
  const lines = g === 'titles' ? titlesLines(value) : g === 'guilds' ? guildLines(value) : g === 'professions' ? professionLines(value) : recordLines(value);
  return lines.length ? { kind: 'lines', lines } : { kind: 'empty', text: emptyWord(g) };
}

/** The own row as the server holds it, with the edits laid over - what the preview filters. */
function ownRow(profile, { draft, visibility, sharedQuests }) {
  return {
    character: profile?.character ?? null,
    visibility: normaliseVisibility(visibility),
    sharedQuests: Array.isArray(sharedQuests) ? sharedQuests : [],
    bioLocked: !!profile?.bioLocked,
    groups: { ...(profile?.groups ?? {}), bio: censorBio(String(draft ?? '')).text },
    updatedAt: profile?.updatedAt ?? null,
  };
}

/**
 * THE VIEW, pure. `mode` own or other; `name` the room's name for them; `peer` the room's record (the badge, Renown, tag,
 * house - null when they are not in this realm); `profile` the service's answer (net/profileClient.js get) or null;
 * `state` one of PAGE_STATES. Own: `draft`, `visibility`, `sharedQuests`, `previewAs` (null, or who to preview as),
 * `saved` the last PUT's `{ removed }`, `pending` true while a draft waits for a sign-in.
 */
export function characterPageView({ mode = 'other', name = null, peer = null, profile = null, state = 'asking', draft = null, visibility = null, sharedQuests = null, previewAs = null, saved = null, pending = false } = {}) {
  const who = (typeof name === 'string' && name) ? name : (typeof profile?.character?.name === 'string' && profile.character.name) || t('charpage.someone', 'Someone');
  const own = mode === 'own';
  const preview = own && PREVIEW_AS.includes(previewAs) ? previewAs : null;
  const edits = { draft: draft ?? profile?.groups?.bio ?? '', visibility: visibility ?? profile?.visibility ?? VISIBILITY_DEFAULTS, sharedQuests: sharedQuests ?? profile?.sharedQuests ?? [] };
  const answer = preview ? filterProfile(ownRow(profile, edits), preview) : profile;
  const lv = Number.isSafeInteger(peer?.lv) ? peer.lv : null;
  const ch = answer?.character ?? {};
  const race = typeof ch.race === 'string' ? raceDisplayName(ch.race) : null;
  const level = Number.isSafeInteger(ch.level) ? t('charpage.level', 'Level {n}', { n: ch.level }) : null;
  const vis = normaliseVisibility(edits.visibility);
  const groups = [];
  for (const g of PAGE_GROUPS) {
    const body = groupBody(g, answer?.groups?.[g]);
    if (own && !preview) groups.push({ key: g, title: groupTitle(g), level: vis[g], body: g === 'bio' ? { kind: 'editor' } : (body ?? { kind: 'empty', text: emptyWord(g) }) });
    else if (body) groups.push({ key: g, title: groupTitle(g), level: null, body });
  }
  const cut = own && !preview ? censorBio(String(edits.draft)) : null;
  return {
    mode: own ? 'own' : 'other',
    preview,
    name: who,
    level: renownText(lv),
    levelTitle: renownText(lv) ? `Renown ${lv}` : null,
    guild: guildTagText(peer?.gt),
    house: houseLine(peer?.house),
    title: titleBadge(peer),
    glyphs: glyphBadges(peer),
    realmNote: peer ? null : (own ? null : t('charpage.notHere', 'Not in this realm')),
    line: [level, race, typeof ch.class === 'string' ? ch.class : null].filter(Boolean).join(' '),
    note: preview ? previewWord(preview) : pageNote(PAGE_STATES.includes(state) ? state : 'silent', who),
    state,
    groups,
    headerLevel: own && !preview ? vis.header : null,
    bio: own && !preview ? { draft: String(edits.draft), count: Array.from(String(edits.draft)).length, max: BIO_MAX, linesMax: BIO_LINES_MAX, locked: !!profile?.bioLocked, removedPreview: removedPreview(cut.removed) } : null,
    sharedQuests: own ? [...edits.sharedQuests] : null,
    notice: removedNotice(saved?.removed) ?? (own && pending ? t('charpage.pending', 'Saved when you sign in.') : null),
    actions: own ? ['preview', 'save', 'close'] : ['report', 'close'],
  };
}

/** The doors the menus knock on: the host (scenes/world.js) hangs the own page and the visibility push here. */
let _openOwn = null;
let _visibilityPush = null;
export function setCharacterPageDoor(fn) { _openOwn = typeof fn === 'function' ? fn : null; }
export const hasCharacterPageDoor = () => !!_openOwn;
export function openOwnCharacterPage() { return _openOwn ? _openOwn() === true : false; }
export function setProfileVisibilityDoor(fn) { _visibilityPush = typeof fn === 'function' ? fn : null; }
/** A visibility level changed somewhere (the settings rows, the own page): the host pushes the whole map. */
export function profileVisibilityChanged(visibility) { if (_visibilityPush) _visibilityPush(normaliseVisibility(visibility)); }

export const CHARACTER_PAGE_CSS = `
${PIXELIFY_FIVE_FACE}
.dfcharpage { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 7; display: none;
  width: min(600px, calc(100vw - 28px)); pointer-events: none; ${PIXEL_FONT_CSS} color: var(--bone, #e9e4d9); }
.dfcharpage[data-state="open"] { display: block; }
.dfcharpage-card { pointer-events: auto; background: rgba(14, 16, 19, .94); border: 1px solid var(--iron, #2b323b); border-radius: 6px;
  backdrop-filter: blur(4px); padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; box-sizing: border-box;
  max-height: calc(100vh - 28px); overflow-y: auto; }
.dfcharpage-card:focus { outline: none; }
.dfcharpage-head { text-align: center; padding-bottom: 8px; border-bottom: 1px solid var(--iron, #2b323b); }
.dfcharpage-title { font-size: 12px; letter-spacing: .08em; text-transform: uppercase; line-height: 1.4; width: fit-content; max-width: 100%; margin-inline: auto; }
.dfcharpage-name { display: inline-flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 2px 6px; font-size: 19px; line-height: 1.3; overflow-wrap: anywhere; }
.dfcharpage-glyph { width: 16px; height: 16px; flex: none; }
.dfcharpage-glyphs { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 6px; margin: 6px auto 0; max-width: 100%; }
.dfcharpage-renown { flex: none; font-size: 13px; line-height: 1.3; padding: 1px 5px; border-radius: 2px; min-width: 1.4em; text-align: center;
  font-variant-numeric: tabular-nums; color: #f2c46b; background: rgba(242, 196, 107, .1); border: 1px solid rgba(242, 196, 107, .8); }
.dfcharpage-house { font-size: 12px; letter-spacing: .03em; color: #d8c79a; font-style: italic; margin-top: 2px; }
.dfcharpage-guild { flex: none; font-size: 13px; letter-spacing: .04em; color: #a9c4dd; }
.dfcharpage-line { font-size: 13px; color: var(--dim, #9a9486); line-height: 1.4; }
.dfcharpage-note { font-size: 12px; font-style: italic; color: #c8c2b4; text-align: center; }
.dfcharpage-notice { font-size: 12px; color: #f2c46b; text-align: center; }
.dfcharpage-group { display: flex; flex-direction: column; gap: 4px; }
.dfcharpage-grouphead { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.dfcharpage-h { font-size: 11px; color: var(--dim, #9a9486); letter-spacing: .08em; text-transform: uppercase; }
.dfcharpage-vis { display: inline-flex; gap: 2px; }
.dfcharpage-chip { background: none; color: var(--dim, #9a9486); border: 1px solid var(--iron, #2b323b); border-radius: 3px; font: inherit; font-size: 11px;
  padding: 2px 6px; min-height: 28px; cursor: pointer; }
.dfcharpage-chip[aria-pressed="true"] { background: var(--iron, #2b323b); color: var(--bone, #e9e4d9); }
.dfcharpage-chip:hover { background: var(--brass, #c08a3e); color: var(--ink, #0e1013); }
.dfcharpage-row { font-size: 13px; line-height: 1.5; overflow-wrap: anywhere; }
.dfcharpage-quest { display: flex; justify-content: space-between; gap: 8px; align-items: baseline; }
.dfcharpage-share { background: none; color: var(--dim, #9a9486); border: 1px solid var(--iron, #2b323b); border-radius: 3px; font: inherit; font-size: 11px;
  padding: 2px 6px; min-height: 28px; cursor: pointer; flex: none; }
.dfcharpage-share[aria-pressed="true"] { background: var(--iron, #2b323b); color: var(--bone, #e9e4d9); }
.dfcharpage-attrs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px 12px; }
.dfcharpage-stat, .dfcharpage-vital { display: flex; justify-content: space-between; gap: 6px; font-size: 14px; line-height: 1.5; }
.dfcharpage-k { color: var(--dim, #9a9486); }
.dfcharpage-v { color: var(--bone, #e9e4d9); }
.dfcharpage-page { white-space: pre-wrap; font-size: 13px; line-height: 1.5; overflow-wrap: anywhere; padding: 6px 8px;
  background: rgba(255, 255, 255, .03); border: 1px solid var(--iron, #2b323b); border-radius: 3px; }
.dfcharpage-edit { width: 100%; min-height: 7em; box-sizing: border-box; resize: vertical; font: inherit; font-size: 13px; line-height: 1.5; padding: 6px 8px;
  color: var(--bone, #e9e4d9); background: rgba(255, 255, 255, .03); border: 1px solid var(--iron, #2b323b); border-radius: 3px; }
.dfcharpage-count { font-size: 11px; color: var(--dim, #9a9486); text-align: right; font-variant-numeric: tabular-nums; }
.dfcharpage-cut { font-size: 12px; color: #f2c46b; }
.dfcharpage-none { font-size: 13px; color: var(--dim, #9a9486); }
.dfcharpage-actions { display: flex; flex-wrap: wrap; gap: 8px; justify-content: center; }
.dfcharpage-btn { min-width: 120px; min-height: 44px; background: var(--iron, #2b323b); color: var(--bone, #e9e4d9); border: 0; border-radius: 3px;
  font: inherit; font-size: 14px; padding: 6px 12px; cursor: pointer; text-align: center; }
.dfcharpage-btn:hover:not([disabled]) { background: var(--brass, #c08a3e); color: var(--ink, #0e1013); }
.dfcharpage-btn[disabled] { opacity: .55; cursor: default; }
`;

export function injectCharacterPageStyle(doc = document) {
  if (!doc?.getElementById || doc.getElementById(CHARACTER_PAGE_STYLE_ID)) return;
  const s = doc.createElement('style');
  s.id = CHARACTER_PAGE_STYLE_ID;
  s.textContent = CHARACTER_PAGE_CSS;
  (doc.head ?? doc.body)?.append(s);
}

/** The edits the own page keeps between paints, seeded from the host's input. */
export function seedEdits(input) {
  return {
    draft: String(input?.draft ?? input?.profile?.groups?.bio ?? ''),
    visibility: normaliseVisibility(input?.visibility ?? input?.profile?.visibility),
    sharedQuests: [...(Array.isArray(input?.sharedQuests) ? input.sharedQuests : Array.isArray(input?.profile?.sharedQuests) ? input.profile.sharedQuests : [])],
    previewAs: PREVIEW_AS.includes(input?.previewAs) ? input.previewAs : null,
  };
}
/** The next level a chip press moves to, wrapping; the header never reaches `hidden`. */
export function nextLevel(group, level) {
  const i = VISIBILITY_LEVELS.indexOf(level);
  const next = VISIBILITY_LEVELS[(i + 1) % VISIBILITY_LEVELS.length];
  return group === 'header' && next === 'hidden' ? 'party' : next;
}
/** The next preview a press moves to: off -> stranger -> party -> guild -> off. */
export const nextPreview = (as) => (as === null ? PREVIEW_AS[0] : PREVIEW_AS[(PREVIEW_AS.indexOf(as) + 1) % (PREVIEW_AS.length + 1)] ?? null);
/** The preview button's word: what the next press shows. */
export function previewAct(as) {
  const next = nextPreview(as);
  if (next === null) return t('charpage.act.previewOff', 'Back to editing');
  return as === null ? previewWord(null) : previewWord(next);
}

/**
 * The page over the document. `onSave({ bio, visibility, sharedQuests })` the host's PUTs; `onReport(key, bio)` opens
 * the report; `canOpen` / `onOpen` / `onClose` / `above` as the profile window's.
 */
export function createCharacterPage({ canOpen = () => true, onOpen = null, onClose = null, above = () => false, onSave = null, onReport = null, doc = document, win = globalThis } = {}) {
  injectCharacterPageStyle(doc);
  const el = (tag, cls, text) => { const n = doc.createElement(tag); n.className = cls; if (text != null) n.textContent = text; return n; };
  const root = el('div', 'dfcharpage');
  root.dataset.state = 'closed';
  const card = el('div', 'dfcharpage-card');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-labelledby', 'dfcharpage-name-node');
  card.setAttribute('tabindex', '-1');
  root.append(card);
  doc.body?.append(root);

  let alive = true;
  let open = false;
  let shown = null;   // { key, input, edits }

  const button = (text, onClick, { disabled = false, cls = 'dfcharpage-btn' } = {}) => {
    const b = el('button', cls, text);
    b.type = 'button';
    if (disabled) b.disabled = true;
    b.addEventListener('click', () => { if (!b.disabled) onClick(); });
    return b;
  };
  const repaint = () => { if (shown) paint(characterPageView({ ...shown.input, ...shown.edits })); };

  const paintBody = (g, body, view) => {
    const out = [];
    if (body.kind === 'empty') out.push(el('div', 'dfcharpage-none', body.text));
    else if (body.kind === 'lines') for (const line of body.lines) out.push(el('div', 'dfcharpage-row', line));
    else if (body.kind === 'bio') out.push(el('div', 'dfcharpage-page', body.lines.join('\n')));
    else if (body.kind === 'stats') {
      const grid = el('div', 'dfcharpage-attrs');
      for (const a of body.attrs) { const r = el('div', 'dfcharpage-stat'); r.title = a.label; r.append(el('span', 'dfcharpage-k', a.short), el('span', 'dfcharpage-v', String(a.value))); grid.append(r); }
      out.push(grid);
      for (const x of body.vitals) { const r = el('div', 'dfcharpage-vital'); r.append(el('span', 'dfcharpage-k', x.label), el('span', 'dfcharpage-v', String(x.value))); out.push(r); }
    } else if (body.kind === 'quests') {
      for (const q of body.lines) {
        const r = el('div', 'dfcharpage-quest');
        r.append(el('span', 'dfcharpage-row', q.text));
        if (view.mode === 'own' && !view.preview) {
          const on = view.sharedQuests.includes(q.id);
          const b = button(on ? t('charpage.share.on', 'Shared') : t('charpage.share.off', 'Not shared'), () => {
            const set = new Set(shown.edits.sharedQuests);
            if (set.has(q.id)) set.delete(q.id); else set.add(q.id);
            shown.edits.sharedQuests = [...set];
            repaint();
          }, { cls: 'dfcharpage-share' });
          b.setAttribute('aria-pressed', String(on));
          r.append(b);
        }
        out.push(r);
      }
    } else if (body.kind === 'editor') {
      const ta = el('textarea', 'dfcharpage-edit');
      ta.value = view.bio.draft;
      ta.rows = 6;
      ta.setAttribute('maxlength', String(view.bio.max));
      ta.setAttribute('aria-label', groupTitle('bio'));
      if (view.bio.locked) ta.disabled = true;
      const count = el('div', 'dfcharpage-count', `${view.bio.count} / ${view.bio.max}`);
      const cut = el('div', 'dfcharpage-cut', view.bio.removedPreview ?? '');
      ta.addEventListener('input', () => {
        shown.edits.draft = String(ta.value ?? '');
        count.textContent = `${Array.from(shown.edits.draft).length} / ${view.bio.max}`;
        cut.textContent = removedPreview(censorBio(shown.edits.draft).removed) ?? '';
      });
      out.push(ta, count, cut);
    }
    return out;
  };

  const paint = (v) => {
    card.replaceChildren();
    const head = el('div', 'dfcharpage-head');
    if (v.title) head.append(paintTitle(el('div', 'dfcharpage-title', v.title.text), v.title));
    const nm = el('div', 'dfcharpage-name');
    nm.id = 'dfcharpage-name-node';
    if (v.level) { const lv = el('span', 'dfcharpage-renown', v.level); if (v.levelTitle) lv.title = v.levelTitle; nm.append(lv); }
    nm.append(el('span', 'dfcharpage-nametext', v.name));
    if (v.guild) nm.append(el('span', 'dfcharpage-guild', v.guild));
    head.append(nm);
    if (v.glyphs.length) {
      const glyphs = el('div', 'dfcharpage-glyphs');
      for (const g of v.glyphs) { const svg = glyphSvgNode(doc, g, 'dfcharpage-glyph'); if (!svg) break; glyphs.append(svg); }
      head.append(glyphs);
    }
    if (v.house) head.append(el('div', 'dfcharpage-house', v.house));
    if (v.realmNote) head.append(el('div', 'dfcharpage-line', v.realmNote));
    if (v.line) head.append(el('div', 'dfcharpage-line', v.line));
    if (v.headerLevel) head.append(chips('header', v.headerLevel));
    card.append(head);
    if (v.note) card.append(el('div', 'dfcharpage-note', v.note));
    if (v.notice) card.append(el('div', 'dfcharpage-notice', v.notice));
    for (const g of v.groups) {
      const sec = el('div', `dfcharpage-group dfcharpage-${g.key}`);
      const gh = el('div', 'dfcharpage-grouphead');
      gh.append(el('div', 'dfcharpage-h', g.title));
      if (g.level) gh.append(chips(g.key, g.level));
      sec.append(gh, ...paintBody(g.key, g.body, v));
      card.append(sec);
    }
    const actions = el('div', 'dfcharpage-actions');
    for (const a of v.actions) {
      if (a === 'preview') actions.append(button(previewAct(v.preview), () => { shown.edits.previewAs = nextPreview(shown.edits.previewAs); repaint(); }));
      else if (a === 'save') actions.append(button(t('charpage.act.save', 'Save'), () => { if (shown && onSave) onSave({ bio: shown.edits.draft, visibility: { ...shown.edits.visibility }, sharedQuests: [...shown.edits.sharedQuests] }); }, { disabled: !onSave || !!v.preview || !!v.bio?.locked }));
      else if (a === 'report') actions.append(button(t('charpage.act.report', 'Report'), () => { if (shown && onReport) onReport(shown.key, shown.input?.profile?.groups?.bio ?? ''); }, { disabled: !onReport }));
      else actions.append(button(t('charpage.act.close', 'Close'), () => { hide(); }));
    }
    card.append(actions);
  };

  const chips = (group, level) => {
    const row = el('div', 'dfcharpage-vis');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', groupTitle(group));
    for (const l of VISIBILITY_LEVELS) {
      if (group === 'header' && l === 'hidden') continue;
      const b = button(levelWord(l), () => { shown.edits.visibility = { ...shown.edits.visibility, [group]: l }; repaint(); }, { cls: 'dfcharpage-chip' });
      b.dataset.level = l;
      b.setAttribute('aria-pressed', String(l === level));
      row.append(b);
    }
    return row;
  };

  const hide = () => {
    if (!alive || !open) return false;
    open = false;
    shown = null;
    root.dataset.state = 'closed';
    onClose?.();
    return true;
  };

  /** Stand the page for `key` (a peer id, or 'me'). False when the host will not have a surface now. */
  const show = (key, input) => {
    if (!alive || !key || !input || !canOpen()) return false;
    shown = { key, input, edits: seedEdits(input) };
    paint(characterPageView({ ...input, ...shown.edits }));
    const was = open;
    open = true;
    root.dataset.state = 'open';
    card.focus?.();
    if (!was) onOpen?.();
    return true;
  };

  /** The host's answer landed (or its save did): redraw the page standing for `key`, the edits reseeded from what was
   *  saved - unless `keepEdits`, for an answer that lands while the player types. Another key's answer draws nothing. */
  const update = (key, input, { keepEdits = false } = {}) => {
    if (!alive || !open || !key || key !== shown?.key || !input) return false;
    const edits = keepEdits ? { ...seedEdits(input), draft: shown.edits.draft, visibility: shown.edits.visibility, sharedQuests: shown.edits.sharedQuests, previewAs: shown.edits.previewAs } : seedEdits(input);
    shown = { key, input, edits };
    paint(characterPageView({ ...input, ...edits }));
    return true;
  };

  const onKey = (e) => {
    if (!open) return;
    if (isTextEntryTarget(e.target)) return;
    if (e.code !== 'Escape') return;
    if (above()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    hide();
  };
  win.addEventListener('keydown', onKey, true);
  const swallow = (e) => e.stopPropagation();
  for (const ev of ['pointerdown', 'mousedown', 'click', 'touchstart', 'wheel', 'contextmenu']) card.addEventListener(ev, swallow);

  return {
    root,
    show, update, hide,
    isOpen: () => open,
    key: () => shown?.key ?? null,
    /** The own page's edits as they stand - the host's save reads them through onSave; the pins read them here. */
    edits: () => (shown ? { ...shown.edits, visibility: { ...shown.edits.visibility }, sharedQuests: [...shown.edits.sharedQuests] } : null),
    render({ covered = false } = {}) {
      if (!alive) return;
      if (covered && open) hide();
    },
    destroy() {
      if (!alive) return;
      alive = false;
      open = false;
      win.removeEventListener('keydown', onKey, true);
      root.remove?.();
    },
  };
}
