// @ts-check
// MB-L3e: THE LANDMARK JOURNAL'S POPUP - the page over journalHost.js's `popup` act
// [LandmarkJournalPopupWindow::.ctor + ::Setup]: three choices stacked on the mod's own panel with Exit beneath
// them. A choice the book cannot offer is GREYED, never hidden - the mod leaves the label there and simply hangs
// no handler on it, so the page draws it disabled in the same place. The spot list is the shared list picker.
// Presses: `penwick:journal:travel` / `:remember` / `:forget` / `:exit`.
import { el, penwickAction, rect, tint } from './penwickDom.js';

/** The window as the mod lays it [the .ctor's four Rects and Setup's panel]; 320x200 DFU units. */
export const JOURNAL_POPUP = Object.freeze({
  panel: { pos: [0, 50], size: [130, 62] },
  travel: [5, 5, 120, 7],
  remember: [5, 14, 120, 7],
  forget: [5, 23, 120, 7],
  exit: [44, 32, 43, 10],
  /** The label a choice the book cannot offer wears [Setup's Color32(100, 100, 100, 255)]. */
  disabledColor: [100 / 255, 100 / 255, 100 / 255],
});

/**
 * @typedef {{ buttons: { travel: boolean, remember: boolean, forget: boolean },
 *   words: { travel: string, remember: string, forget: string, exit: string } }} JournalPopupModel
 */

function choice(verb, box, text, enabled) {
  const b = el('button', `pw-journal-btn ${verb}`, text);
  b.setAttribute('type', 'button');
  b.setAttribute('tabindex', '-1');
  b.setAttribute('data-action', penwickAction('journal', verb));
  if (!enabled) {
    b.setAttribute('disabled', '');
    b.setAttribute('data-tint', tint(JOURNAL_POPUP.disabledColor));
  }
  return rect(b, box);
}

/** @param {JournalPopupModel} m */
export function journalPopupNode(m) {
  const P = JOURNAL_POPUP;
  const shell = el('div', 'dlg-shell pw-journal');
  const win = el('section', 'dlg-win px-win pw-journal-win');
  win.setAttribute('role', 'group');
  rect(win, [P.panel.pos[0], P.panel.pos[1], P.panel.size[0], P.panel.size[1]]);
  win.append(
    choice('travel', P.travel, m.words.travel, m.buttons.travel),
    choice('remember', P.remember, m.words.remember, m.buttons.remember),
    choice('forget', P.forget, m.words.forget, m.buttons.forget),
    choice('exit', P.exit, m.words.exit, true),
  );
  shell.append(win);
  return shell;
}

/**
 * The name asked for a remembered spot [InputMessageBox over LandmarkName]: the prompt and the field whose value
 * the host hands back to `journalHost.remember(name)`.
 * @param {{ prompt: string, value: string, accept: string, cancel: string }} m
 */
export function journalNameBoxNode(m) {
  const shell = el('div', 'dlg-shell pw-journal-name');
  const win = el('section', 'dlg-win px-win');
  win.append(el('p', 'pw-journal-prompt', m.prompt));
  const field = el('input', 'pw-journal-field');
  field.setAttribute('type', 'text');
  field.setAttribute('aria-label', m.prompt);
  field.setAttribute('value', m.value);
  win.append(field);
  const acts = el('footer', 'dlg-acts');
  for (const [verb, word] of [['accept', m.accept], ['cancel', m.cancel]]) {
    const b = el('button', 'dlg-btn', word);
    b.setAttribute('type', 'button');
    b.setAttribute('tabindex', '-1');
    b.setAttribute('data-action', penwickAction('journal', verb));
    acts.append(b);
  }
  win.append(acts);
  shell.append(win);
  return shell;
}
