// @ts-check
// The screens a world door's refusal opens, one per word the account service turns an account away with
// (net/loginQueue.js doorRefusalOf). A screen says what the account must answer, sends the one request that answers it,
// and only then asks the door again, once. "Not now" sends nothing and leaves online alone for this sign-in; offline
// play never passes a world door, so it is never touched. The flow is DOM-free so node drives it; the window is the
// enhanced decision dialog's own vocabulary (.dlg-*) with the account card's boxes (.card label.acctagree).
import { t } from '../systems/textManager.js';
import { ACCEPTED } from '../net/legalLaw.js';
import { call, accountBase, accountRefusalText } from '../net/accountClient.js';
import { goSession } from '../net/goAccount.js';
import { AGREEMENT_SPEC } from './accountFlow.js';
import { injectEnhancedStyle } from './enhanced/enhancedStyle.js';
import { appStorage } from '../systems/appStorage.js';

// The lines say what the documents in force changed, so a version bump in legalLaw.js re-cuts them with the pages.
export const DOOR_SCREENS = Object.freeze({
  'legal-reaccept': Object.freeze({
    title: () => t('door.legal.title', 'The Terms of Service and the Privacy Policy have changed'),
    lines: () => [
      t('door.legal.age', 'Players must now be 16 or older.'),
      t('door.legal.chat', 'Chat is kept only when a player reports it, with that report, and deleted on a published clock.'),
      t('door.legal.who', 'The policy now names who runs the game, how to reach us about your data, and where it is stored.'),
    ],
    note: () => t('door.legal.notNow', 'Not now keeps you offline for this sign-in. Nothing on your account changes.'),
    ticks: Object.freeze(['terms', 'privacy']),
    path: '/v1/auth/legal',
    body: (/** @type {{terms: string, privacy: string}} */ accepted) => ({ terms: accepted.terms, privacy: accepted.privacy }),
  }),
});

/**
 * @param {{word: string}} door
 * @param {{answer: (path: string, body: object) => Promise<{ok: boolean, error?: string}>, retry: () => void, close: () => void, accepted?: {terms: string, privacy: string}}} o
 */
export function doorFlow(door, { answer, retry, close, accepted = ACCEPTED }) {
  const screen = DOOR_SCREENS[/** @type {keyof typeof DOOR_SCREENS} */ (door?.word)];
  if (!screen) return null;
  const flow = {
    word: door.word,
    screen,
    /** @type {Record<string, boolean>} */
    ticked: {},
    busy: false,
    done: false,
    /** @type {string|null} */
    refusal: null,
    /** Only `true` ticks a box: an agreement is never merely truthy. @param {string} key @param {unknown} on */
    tick(key, on) {
      if (!screen.ticks.includes(key) || flow.done) return;
      flow.ticked[key] = on === true;
      flow.refusal = null;
    },
    ready: () => !flow.busy && !flow.done && screen.ticks.every((k) => flow.ticked[k] === true),
    // the door is asked again only once the service has recorded the answer: asked before, it refuses the same way
    async accept() {
      if (!flow.ready()) return false;
      flow.busy = true;
      let r;
      try { r = await answer(screen.path, screen.body(accepted)); } catch { r = { ok: false, error: 'offline' }; }
      flow.busy = false;
      if (!r?.ok) { flow.refusal = accountRefusalText(r?.error); return false; }
      flow.done = true;
      retry();
      return true;
    },
    notNow() {
      if (flow.done || flow.busy) return;
      flow.done = true;
      close();
    },
  };
  return flow;
}

/** @param {Document} doc @param {NonNullable<ReturnType<typeof doorFlow>>} flow */
export function mountDoorScreen(doc, flow) {
  injectEnhancedStyle(doc);
  const el = (/** @type {string} */ tag, /** @type {string|null} */ cls, /** @type {string|null} */ text = null) => {
    const n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const shell = el('div', 'dlg-shell redesign');
  const win = el('section', 'dlg-win px-win');
  win.setAttribute('role', 'alertdialog');
  win.setAttribute('aria-modal', 'true');
  const body = el('div', 'dlg-body');
  body.append(el('p', 'dlg-row center hl', flow.screen.title()));
  for (const line of flow.screen.lines()) body.append(el('p', 'dlg-row', line));
  const boxes = el('div', 'card acct');
  /** @type {HTMLButtonElement} */
  const accept = /** @type {any} */ (el('button', 'dlg-btn primary', t('door.accept', 'Accept')));
  const why = el('p', 'dlg-row center', '');
  const sync = () => { accept.disabled = !flow.ready(); why.textContent = flow.refusal ?? flow.screen.note(); };
  for (const key of flow.screen.ticks) {
    const spec = AGREEMENT_SPEC[/** @type {keyof typeof AGREEMENT_SPEC} */ (key)];
    const wrap = el('label', 'acctagree');
    /** @type {HTMLInputElement} */
    const box = /** @type {any} */ (el('input', null));
    box.type = 'checkbox';
    box.onchange = () => { flow.tick(key, box.checked); sync(); };
    const link = /** @type {HTMLAnchorElement} */ (el('a', null, spec.label));
    link.href = spec.url;
    link.target = '_blank';
    link.rel = 'noopener';
    const [before, after = ''] = t('account.card.agree', 'I have read and agree to the {doc}', { doc: '\u0001' }).split('\u0001');
    const words = el('span', null);
    words.append(el('span', null, before), link);
    if (after) words.append(el('span', null, after));
    wrap.append(box, words);
    boxes.append(wrap);
  }
  body.append(boxes, why);
  const notNow = /** @type {HTMLButtonElement} */ (el('button', 'dlg-btn', t('door.notNow', 'Not now')));
  accept.type = 'button';
  notNow.type = 'button';
  const close = () => { shell.remove(); };
  accept.onclick = async () => { if (await flow.accept()) close(); else sync(); };
  notNow.onclick = () => { flow.notNow(); close(); };
  const acts = el('footer', 'dlg-acts');
  acts.append(accept, notNow);
  win.append(body, acts);
  shell.append(win);
  // a press on the scrim is not an answer, and must not reach the world under it
  shell.addEventListener('pointerdown', (e) => { if (e.target === shell) e.stopPropagation(); });
  sync();
  doc.body.append(shell);
  return close;
}

/**
 * The world asks its door again at every place change, so a word the player put off with Not now is remembered for
 * the session rather than shown at each one.
 * @param {any} online
 * @param {{fetch?: typeof globalThis.fetch, storage?: any, doc?: Document|null}} [io]
 */
export function doorScreenHooks(online, { fetch = (u, i) => globalThis.fetch(u, i), storage = appStorage(), doc = globalThis.document ?? null } = {}) {
  if (!online) return;
  const declined = new Set();
  let open = null;
  online.onDoor = (/** @type {{word: string, room?: string}} */ door) => {
    if (open || declined.has(door?.word) || !doc?.body) return;
    const flow = doorFlow(door, {
      answer: (path, body) => call({ fetch, base: accountBase(storage), secret: goSession(storage)?.token ?? null }, path, body),
      retry: () => { open = null; online.join(door.room); },
      close: () => { open = null; declined.add(door.word); online.leave(); },
    });
    if (!flow) return;
    open = mountDoorScreen(doc, flow);
  };
}
