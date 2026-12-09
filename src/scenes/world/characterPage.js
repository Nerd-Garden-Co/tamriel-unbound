// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - characterPage (written as a seam from the first, the carve header being the family read's door - test/worldFamily.mjs).
// makeCharacterPage(deps) takes the host names by getter - `online`, `social` and `guildBook` are reassigned, and the page is made beside the profile window later - and gives back the doors world.js binds where they stood.
import { createCharacterPage, setCharacterPageDoor, setProfileVisibilityDoor } from '../../ui/characterPage.js';
import { createProfileClient, goProfileIo, profileRefusalText, SNAPSHOT_EVERY_MS } from '../../net/profileClient.js';
import { PROFESSIONS } from '../../net/professionLaw.js';
import { goCharacterId } from '../../net/goAccount.js';
import { appStorage } from '../../systems/appStorage.js';
import { t } from '../../systems/textManager.js';

const SNAPSHOT_PUMP_MS = SNAPSHOT_EVERY_MS / 3;
const SNAPSHOT_QUESTS_MAX = 64;   // the service's QuestLinesMax (internal/profile/profile.go)

export function makeCharacterPage({ online, social, guildBook, profBook, questBridge, reportDesk, peerName, surfaceOpen, surfaceClose, canOpen, closePause, openReportPane, say, storage = () => appStorage(), doc = () => document, win = () => globalThis, now = () => performance.now() }) {
  let page = null;
  let ask = 0;       // the newest show or save - an answer for an older one draws nothing
  let ownRow = null;   // my own page as the service last answered it (the visibility door's sharedQuests ride with it)
  let client = null, clientSecret = null;
  let _pumpAt = -Infinity;

  const io = () => goProfileIo(storage());
  const me = () => goCharacterId(storage());
  // the client is made per bearer: a sign-in after boot, or another account since, is a new one (the report desk's law)
  const profiles = () => {
    const i = io();
    if (!i || !me()) { client = null; clientSecret = null; return null; }
    if (!client || clientSecret !== i.secret) { client = createProfileClient({ io: i, me, now: () => Date.now() }); clientSecret = i.secret; }
    return client;
  };
  const peerCharacterId = (peerId) => online()?.peers?.get?.(peerId)?.cid ?? null;
  const stateOf = (error) => (error === 'not-in-realm' ? 'notRealm' : error === 'offline' ? 'offline' : 'silent');
  const relOf = (peerId) => {
    const out = [];
    if (social()?.isPartyPeer?.(peerId)) out.push('party');
    const tag = guildBook()?.guild?.tag ?? null;
    const p = online()?.peers?.get?.(peerId) ?? null;
    if (tag && p?.gt === tag) out.push('guild');
    return out;
  };
  // the header's badge, renown and guild tag on my own page - the session's own word of what the service issued
  const selfRow = () => {
    const s = online();
    if (!s) return null;
    return { title: s.title ?? null, glyphs: Array.isArray(s.glyphs) ? s.glyphs : [], lv: s.renownOf?.(s.id) ?? null, gt: guildBook()?.guild?.tag ?? null, house: null };
  };
  const ownInput = (profile, state, saved = null) => ({ mode: 'own', name: online()?.name ?? null, peer: selfRow(), profile, state, saved });

  const refreshOwn = async (seq, saved) => {
    const c = profiles();
    if (!c) return;
    const r = await c.get(me(), { force: true });
    if (seq !== ask || page?.key() !== 'me') return;
    if (r.ok) ownRow = r.data;
    page.update('me', ownInput(r.ok ? r.data : ownRow, r.ok ? 'answered' : stateOf(r.error), saved));
  };
  const openOwn = () => {
    if (!page) return false;
    closePause();
    const c = profiles();
    if (!page.show('me', ownInput(ownRow, c ? 'asking' : 'offline'))) return false;
    if (c) refreshOwn(++ask, null).catch(() => {});
    return true;
  };
  const onSave = async ({ bio, visibility, sharedQuests }) => {
    const c = profiles();
    if (!c) { say(t('charpage.save.offline', 'Not signed in: the page is not saved.')); return; }
    const seq = ++ask;
    const b = await c.putBio(bio);
    if (!b.ok) { say(profileRefusalText(b.error)); return; }
    const v = await c.putVisibility(visibility, sharedQuests);
    if (!v.ok) say(profileRefusalText(v.error));
    await refreshOwn(seq, { removed: Number.isSafeInteger(b.data?.removed) ? b.data.removed : 0 });
  };
  const onReport = (key, bio) => {
    const name = peerName(key) ?? t('charpage.someone', 'Someone');
    const id = peerCharacterId(key) ?? '';
    reportDesk.setDraft({ kind: 'bio', subject: t('charpage.report.subject', 'Bio of {name}', { name }), body: `${t('charpage.report.body', 'Character page bio of {name} ({id}):', { name, id })}\n${String(bio ?? '')}` });
    page?.hide();
    openReportPane();
  };

  /** The page, made beside the profile window and under the same gate; the account card's door and the settings' visibility door hang on it. */
  const charPageMake = () => {
    page?.destroy?.();
    page = createCharacterPage({ doc: doc(), win: win(), canOpen, onOpen: () => surfaceOpen('charpage'), onClose: () => { surfaceClose('charpage'); ask++; }, above: () => false, onSave, onReport });
    setCharacterPageDoor(openOwn);
    setProfileVisibilityDoor((v) => { const c = profiles(); if (c) c.putVisibility(v, ownRow?.sharedQuests ?? []).catch(() => {}); });
    return page;
  };
  /** The Player info act: the page over the peer at once from what the room knows, their page asked of the service a frame later. */
  const infoPeer = (peerId) => {
    const s = online();
    const p = s?.peers?.get?.(peerId) ?? null;
    const cid = p?.cid ?? null;
    if (!page || !p || !cid) return false;
    const c = profiles();
    if (!page.show(peerId, { mode: 'other', name: peerName(peerId), peer: p, profile: null, state: c ? 'asking' : 'offline' })) return false;
    if (!c) return true;
    const seq = ++ask;
    c.get(cid, { rel: relOf(peerId) }).then((r) => {
      if (seq !== ask || page?.key() !== peerId) return;
      page.update(peerId, { mode: 'other', name: peerName(peerId), peer: s.peers?.get?.(peerId) ?? p, profile: r.ok ? r.data : null, state: r.ok ? 'answered' : stateOf(r.error) });
    }).catch(() => {});
    return true;
  };
  /** The F-menu's word: the row stands when a Go session stands and the room carries the peer's character id. */
  const infoActsFor = (peerId) => {
    const signed = !!(io() && me());
    const cid = peerCharacterId(peerId);
    return { canInfo: signed && !!cid, whyNotInfo: !signed ? t('charpage.why.signedOut', 'Not signed in') : !cid ? t('charpage.why.noId', 'No character id') : null };
  };
  const spec = (tr) => (typeof tr.specs?.[100] === 'string' && tr.specs[100]) || (typeof tr.specs?.[50] === 'string' && tr.specs[50]) || null;
  const step = (q) => { const s = Array.isArray(q.steps) && q.steps.length ? q.steps[q.steps.length - 1] : null; return s && s.stepID != null ? String(s.stepID) : null; };
  /** My own word of what the Go side does not own yet - the guild, the profession ranks, the quest lines. */
  const facts = () => {
    const g = guildBook()?.guild ?? null;
    const guilds = g && typeof g.name === 'string' ? [{ name: g.name, tag: typeof g.tag === 'string' ? g.tag : null, rank: Number.isSafeInteger(g.rank) ? g.rank : null }] : [];
    const pb = profBook();
    const professions = pb ? PROFESSIONS.map((p) => pb.track?.(p.id)).filter((tr) => tr && Number.isSafeInteger(tr.rank) && tr.rank > 0).map((tr) => ({ id: tr.profession, rank: tr.rank, ...(spec(tr) ? { spec: spec(tr) } : {}) })) : [];
    const log = questBridge()?.questLog?.() ?? null;
    const quests = (Array.isArray(log?.active) ? log.active : []).map((q) => ({ id: String(q.id), name: typeof q.name === 'string' && q.name ? q.name : String(q.questName ?? ''), ...(step(q) ? { step: step(q) } : {}) })).filter((q) => q.name).slice(0, SNAPSHOT_QUESTS_MAX);
    return { guilds, professions, quests };
  };
  /** The frame: the page put away under a cover, and the snapshot pumped - the client sends once a minute at most, and only what moved. */
  const charPageFrame = ({ covered = false } = {}) => {
    page?.render({ covered });
    if (now() - _pumpAt < SNAPSHOT_PUMP_MS) return;
    _pumpAt = now();
    const c = profiles();
    if (c && online()) c.snapshot(facts()).catch(() => {});
  };
  const charPageOpen = () => !!page?.isOpen?.();
  const charPageHide = () => { if (!page?.isOpen?.()) return false; page.hide(); return true; };

  return { charPageMake, infoPeer, infoActsFor, peerCharacterId, charPageFrame, charPageOpen, charPageHide, charPageFacts: facts, charPageProfiles: profiles };
}
