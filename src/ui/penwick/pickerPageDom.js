// @ts-check
// MB-L3e: THE PENWICK LIST PICKERS - one page over the four `picker` models the hosts hand [ListPickerWindow]:
// the journal's spots, Reanimate's filled soul traps, Herbalism's remedies and Trapping's traps. The rows keep the
// law's own order and its colours (a remedy the patient does not need is green, one whose ingredients are missing
// grey); the press is `penwick:<verb>:<row index>` and the cancel `penwick:<verb>:cancel`, which the host answers
// with the law's pick. The classes are the enhanced picker's, so a Penwick list looks like every other list.
import { el, penwickAction, tint } from './penwickDom.js';

/**
 * @typedef {{ index: number, label: string, color?: number[]|null, needed?: boolean, hasAll?: boolean }} PickRow
 * @typedef {{ verb: string, rows: PickRow[], cancel: string, showPatientInfo?: boolean, patient?: string|null }} PickerModel
 */

/** A press the host routes, in the picker's own skin (never the `act` button's). */
function pressable(cls, action) {
  const b = el('button', cls);
  b.setAttribute('type', 'button');
  b.setAttribute('tabindex', '-1');
  b.setAttribute('data-action', action);
  return b;
}

/** @param {PickerModel} m */
export function listPickerNode(m) {
  const shell = el('div', 'dlg-shell pick-shell pw-pick');
  shell.setAttribute('data-picker', m.verb);
  const win = el('section', 'dlg-win px-win pick-win');
  win.setAttribute('role', 'listbox');
  if (m.showPatientInfo && m.patient) win.append(el('p', 'pw-pick-patient', m.patient));
  const list = el('div', 'pick-list');
  m.rows.forEach((r, i) => {
    const b = pressable('pick-row', penwickAction(m.verb, String(r.index)));
    b.append(el('span', 'pick-mark', '\u25c6'), el('span', 'pick-label', String(r.label ?? '')));
    if (i < 9) b.append(el('span', 'pick-num', String(i + 1)));
    const c = tint(r.color ?? null);
    if (c) b.setAttribute('data-tint', c);
    if (r.needed === false) b.setAttribute('data-unneeded', '');
    if (r.hasAll === false) b.setAttribute('data-missing', '');
    list.append(b);
  });
  win.append(list);
  const acts = el('footer', 'dlg-acts');
  const cancel = pressable('dlg-btn', penwickAction(m.verb, 'cancel'));
  cancel.append(el('span', 'dlg-key', 'Esc'), el('span', 'dlg-label', m.cancel));
  acts.append(cancel);
  win.append(acts);
  shell.append(win);
  return shell;
}

/** The journal's remembered spots, already sorted by the law. */
export const journalPickerNode = (m) => listPickerNode({ verb: 'journal', rows: m.rows.map((label, i) => ({ index: i, label })), cancel: m.cancel });

/** Reanimate's filled soul traps: the row is the trap's place in the bag, the label the soul's own enemy name. */
export const soulPickerNode = (m) => listPickerNode({ verb: 'soul', rows: m.traps.map((t) => ({ index: t.index, label: t.label })), cancel: m.cancel });

/** Herbalism's remedies, with the law's two greys. */
export const remedyPickerNode = (m) => listPickerNode({ verb: 'remedy', rows: m.rows, cancel: m.cancel, showPatientInfo: m.showPatientInfo, patient: m.patient ?? null });

/** Trapping's traps. */
export const trapPickerNode = (m) => listPickerNode({ verb: 'trap', rows: m.rows, cancel: m.cancel });
