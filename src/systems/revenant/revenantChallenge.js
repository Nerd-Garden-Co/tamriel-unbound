// @ts-check
// THE HUMAN RESPONSE - a returning revenant, in sight, puts a question only a person at the keys can
// answer: pick the one true line about THIS revenant among plausible ones (what it is, what they call it, its rising,
// how often it got away, what it did first), or show it an order of acts it names (sheathe, look to the sky, crouch...).
// The true line, its place, its wording and the acts vary draw by draw, so no fixed pattern answers it; a window
// closes it. Failed or left unanswered: no revenant - it slips back into the dark, due again later - the fail is
// counted on the session's ledger, staff are told, and the server ruleset's ladder (warn, hold, review) is read off the
// count; never a ban from here. Only the rolled player answers: the record is theirs; the party sees the foe as any.
import { REVENANT_TUNABLES as T } from './revenantTunables.js';
import { revenantEvent, revenantById, revenantStandRefused, revenantRankNumeral, REVENANT_EPITHETS, REVENANT_MAX_RANK } from './revenant.js';
import { sessionNoteEvent, sessionNoteFail, sessionFails, escalationOf, sessionRollToken } from './revenantSession.js';
import { setRevenantAnswerer } from './revenantVoice.js';
import { enemyDisplayName, ENEMY_BASICS } from '../../characters/enemy/enemyBasics.js';
import { t } from '../textManager.js';

export const CHALLENGE_ACTS = Object.freeze(['sheathe', 'draw', 'lookUp', 'lookDown', 'crouch', 'jump', 'stepBack', 'turnAround']);
const FIRST_DEEDS = Object.freeze(['slew', 'fled', 'felled', 'routed']);
const KEYS = Object.freeze(['1', '2', '3', '4', '5', '6']);
const WORDS = Object.freeze({
  act: { sheathe: () => t('rvn.challenge.act.sheathe', 'sheathe your blade'), draw: () => t('rvn.challenge.act.draw', 'draw your blade'), lookUp: () => t('rvn.challenge.act.lookUp', 'look to the sky'), lookDown: () => t('rvn.challenge.act.lookDown', 'look at your feet'), crouch: () => t('rvn.challenge.act.crouch', 'crouch'), jump: () => t('rvn.challenge.act.jump', 'jump'), stepBack: () => t('rvn.challenge.act.stepBack', 'step back'), turnAround: () => t('rvn.challenge.act.turnAround', 'turn your back on me') },
  deed: { slew: () => t('rvn.challenge.deed.slew', 'I cut you down'), fled: () => t('rvn.challenge.deed.fled', 'I ran from you, and you let me'), felled: () => t('rvn.challenge.deed.felled', 'I felled the one at your side'), routed: () => t('rvn.challenge.deed.routed', 'you ran from me') },
});
const PROMPTS = Object.freeze({
  lines: [
    (a) => t('rvn.challenge.lines.1', 'Do you remember me, {p}? Say the one thing that is true.', a),
    (a) => t('rvn.challenge.lines.2', 'Before we begin, {p} - which of these is no lie?', a),
    (a) => t('rvn.challenge.lines.3', 'I know you, {p}. Prove you know me: one of these is true.', a),
  ],
  gesture: [
    (a) => t('rvn.challenge.gesture.1', 'Show me there is somebody behind those eyes, {p}: {acts}.', a),
    (a) => t('rvn.challenge.gesture.2', 'A puppet could not do this, {p}. In this order: {acts}.', a),
    (a) => t('rvn.challenge.gesture.3', 'Humor me before you die, {p}: {acts}.', a),
  ],
});
const FACT = Object.freeze({
  kind: { line: (a) => t('rvn.challenge.fact.kind', 'I am {x}', a) },
  epithet: { line: (a) => t('rvn.challenge.fact.epithet', 'They call me {x}', a) },
  rank: { line: (a) => t('rvn.challenge.fact.rank', 'This is my rising the {x}', a) },
  escapes: { line: (a) => t('rvn.challenge.fact.escapes', 'I have slipped away from you {x, plural, =0 {not once} one {once} other {# times}}', a) },
  deed: { line: (a) => t('rvn.challenge.fact.deed', 'The first thing between us: {x}', a) },
});

const pick = (list, rolls) => list[Math.min(list.length - 1, Math.floor(rolls() * list.length))];
function shuffle(list, rolls) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) { const j = Math.min(i, Math.floor(rolls() * (i + 1))); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
function drawOthers(pool, not, n, rolls) {
  const left = pool.filter((x) => x !== not);
  const out = [];
  while (out.length < n && left.length) out.push(left.splice(Math.min(left.length - 1, Math.floor(rolls() * left.length)), 1)[0]);
  return out;
}
const allEpithets = () => [...new Set(Object.values(REVENANT_EPITHETS).flat().filter((e) => !e.includes('{')))];
const kindNames = () => [...new Set(Object.keys(ENEMY_BASICS).map((k) => enemyDisplayName(Number(k))).filter((n) => typeof n === 'string' && n))];
const firstName = (s) => String(s ?? '').trim().split(/\s+/)[0] || '';

/** The facts this record can be asked about, each the true answer and three false ones. */
export function challengeFacts(r, rolls = Math.random) {
  const n = T['revenant.challenge.options'] - 1;
  const out = [];
  const kind = enemyDisplayName(r.mobileType);
  if (kind) out.push({ fact: 'kind', truth: kind, lies: drawOthers(kindNames(), kind, n, rolls) });
  if (r.epithet) out.push({ fact: 'epithet', truth: r.epithet, lies: drawOthers(allEpithets(), r.epithet, n, rolls) });
  const ranks = []; for (let i = 1; i <= REVENANT_MAX_RANK; i++) ranks.push(revenantRankNumeral(i));
  out.push({ fact: 'rank', truth: revenantRankNumeral(r.rank), lies: drawOthers(ranks, revenantRankNumeral(r.rank), n, rolls) });
  const e = r.escapes | 0;
  out.push({ fact: 'escapes', truth: e, lies: drawOthers([0, 1, 2, 3, 4, 5, 6].filter((x) => Math.abs(x - e) <= 3), e, n, rolls) });
  const first = r.history?.[0]?.deed;
  if (FIRST_DEEDS.includes(first)) out.push({ fact: 'deed', truth: first, lies: drawOthers(FIRST_DEEDS, first, n, rolls) });
  return out.filter((f) => f.lies.length === n);
}
const optionText = (fact, x) => FACT[fact].line({ x: fact === 'deed' ? WORDS.deed[x]() : x });

/** A fresh challenge for `r`, drawn on `rolls`: its kind, prompt, options (the true one hidden in `answer`) and window. */
export function drawChallenge(r, { playerName = '', wall = Date.now(), rolls = Math.random, gestureChance = T['revenant.challenge.gestureChance'] } = {}) {
  const p = firstName(playerName) || t('rvn.challenge.stranger', 'stranger');
  const windowMs = T['revenant.challenge.windowMs'];
  if (rolls() < gestureChance) {
    const acts = drawOthers(CHALLENGE_ACTS, null, T['revenant.challenge.gestureSteps'], rolls);
    const words = acts.map((a) => WORDS.act[a]()).join(t('rvn.challenge.then', ', then '));
    return { id: r.id, kind: 'gesture', prompt: pick(PROMPTS.gesture, rolls)({ p, acts: words }), acts, done: 0, options: [], answer: null, askedAt: wall, windowMs };
  }
  const facts = challengeFacts(r, rolls);
  const f = pick(facts, rolls);
  const options = shuffle([{ id: 'true', text: optionText(f.fact, f.truth) }, ...f.lies.map((x, i) => ({ id: `lie${i}`, text: optionText(f.fact, x) }))], rolls)
    .map((o, i) => ({ ...o, key: KEYS[i] }));
  return { id: r.id, kind: 'lines', fact: f.fact, prompt: pick(PROMPTS.lines, rolls)({ p }), options, answer: 'true', acts: [], done: 0, askedAt: wall, windowMs };
}
export const challengeExpired = (ch, wall = Date.now()) => !!ch && wall - ch.askedAt > ch.windowMs;
/** A line picked: pass, fail or late. */
export function answerChallenge(ch, optionId, wall = Date.now()) {
  if (!ch || ch.kind !== 'lines') return 'fail';
  if (challengeExpired(ch, wall)) return 'late';
  return optionId === ch.answer ? 'pass' : 'fail';
}
/** An act seen (the host's word): the next in order moves it on; the last passes; a wrong one fails. */
export function observeChallenge(ch, act, wall = Date.now()) {
  if (!ch || ch.kind !== 'gesture') return 'fail';
  if (challengeExpired(ch, wall)) return 'late';
  if (ch.acts[ch.done] !== act) return 'fail';
  ch.done++;
  return ch.done >= ch.acts.length ? 'pass' : 'more';
}
/** A key press for the lines: the option it names, or null. */
export function challengeKey(e, ch) {
  if (!ch || ch.kind !== 'lines' || !e?.key) return null;
  return ch.options.find((o) => o.key === e.key)?.id ?? null;
}
/** The event a face draws: its words, and the options as the body (the card lists them to click; a text surface says them). */
export function challengeEvent(r, ch, { archive = null } = {}) {
  const body = ch.kind === 'lines' ? ch.options.map((o) => `${o.key}. ${o.text}`).join('\n') : t('rvn.challenge.window', 'You have {n} seconds.', { n: Math.round(ch.windowMs / 1000) });
  const ev = revenantEvent('challenge', r, { speech: ch.prompt, body, line: `${r.name}: ${ch.prompt} ${body.replace(/\n/g, ' ')}`, archive });
  return { ...ev, options: ch.kind === 'lines' ? ch.options.map((o) => ({ id: o.id, key: o.key, text: o.text })) : [] };
}

// ── the pending stand ───────────────────────────────────────────────
/** @type {{ ch: any, player: any, archive: number|null, playerName: string } | null} */
let _pending = null;
/** @type {Array<{ result: 'pass'|'fail'|'late'|'void', id: string, ev: any, fails: number, step: string }>} */
let _taken = [];
/** @type {null | ((rep: { ev: string, id: string, fails: number, step: string, token: string|null }) => void)} */
let _reporter = null;
/** The net layer's ear: every fail (and pass) reported for the server's own ledger (manifest/server.csv). */
export function setChallengeReporter(fn) { _reporter = typeof fn === 'function' ? fn : null; }
export const revenantChallengePending = () => _pending?.ch ?? null;

/** A returning revenant in sight, once a return: its question instead of its taunt. Answers the event to say, or null
 *  when one is already pending (one at a time) or the record is not standing. */
export function revenantChallengeStart(player, r, { playerName = '', wall = Date.now(), rolls = Math.random, archive = null, gestureChance = undefined } = {}) {
  if (!r || !r.out || _pending) return null;
  const ch = drawChallenge(r, { playerName, wall, rolls, gestureChance });
  _pending = { ch, player, archive, playerName };
  return challengeEvent(r, ch, { archive });
}
function resolve(result, wall, now) {
  const p = _pending;
  if (!p) return null;
  _pending = null;
  const r = revenantById(p.ch.id);
  let ev = null, fails = sessionFails(wall), step = escalationOf(fails);
  if (result === 'pass') {
    sessionNoteEvent(wall);
    ev = r ? revenantEvent('challenge', r, { speech: t('rvn.challenge.pass', 'So there is somebody there after all.'), line: t('rvn.challenge.passLine', '{name} laughs, and comes on.', { name: r.name }), archive: p.archive }) : null;
  } else if (result !== 'void') {
    if (r) revenantStandRefused(p.player, r, { now });
    fails = sessionNoteFail(wall);
    sessionNoteEvent(wall);
    step = escalationOf(fails);
    ev = r ? revenantEvent('slip', r, { speech: t('rvn.challenge.fail', 'Nobody home. Another time, then.'), line: t('rvn.challenge.failLine', '{name} slips back into the dark.', { name: r.name }), archive: p.archive }) : null;
    try { console.warn(`[revenant-challenge] result=${result},step=${step},fails=${fails},id=${p.ch.id}`); } catch { /* no console */ }
    try { _reporter?.({ ev: 'fail', id: p.ch.id, fails, step, token: sessionRollToken() }); } catch { /* the ear is the net's */ }
  }
  if (result === 'pass') { try { _reporter?.({ ev: 'pass', id: p.ch.id, fails, step, token: sessionRollToken() }); } catch { /* the ear is the net's */ } }
  const out = { result, id: p.ch.id, ev, fails, step };
  _taken.push(out);
  return out;
}
/** The player's pick (a key, the card's row). */
export function revenantChallengeAnswer(optionId, { wall = Date.now(), now = undefined } = {}) {
  if (!_pending) return null;
  return resolve(answerChallenge(_pending.ch, optionId, wall), wall, now);
}
/** An act the host saw (the gesture form). */
export function revenantChallengeObserve(act, { wall = Date.now(), now = undefined } = {}) {
  if (!_pending || _pending.ch.kind !== 'gesture') return null;
  const r = observeChallenge(_pending.ch, act, wall);
  return r === 'more' ? null : resolve(r, wall, now);
}
/** One frame: the window closing is a fail; a record no longer standing (slain, gone) voids it. */
export function revenantChallengeTick({ wall = Date.now(), now = undefined } = {}) {
  if (!_pending) return null;
  const r = revenantById(_pending.ch.id);
  if (!r || !r.out || r.defeated) return resolve('void', wall, now);
  if (challengeExpired(_pending.ch, wall)) return resolve('late', wall, now);
  return null;
}
/** The host's hand: every stand resolved since it last asked (the fails to retire, the events to say). */
export function revenantChallengeTake() { const out = _taken; _taken = []; return out; }
setRevenantAnswerer((id) => !!revenantChallengeAnswer(id));

/** Tests only. */
export function _resetRevenantChallengeForTests() { _pending = null; _taken = []; _reporter = null; }
