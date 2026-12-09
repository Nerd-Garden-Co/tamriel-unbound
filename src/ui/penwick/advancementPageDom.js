// @ts-check
// MB-L3e: THE LEVEL BUTTON - the page over advancementHost.js's `levelButton()` model and its `levelBar` act
// [SkillAdvancement::LevelButton_OnMouseClick]: the strip the mod lays across the character sheet's level line,
// and the box its press opens, which says how far through the level the player's skills have carried them.
// The percent is the law's; the words are the game's own `levelProgress` row, resolved by the host.
import { el, penwickAction, rect, u } from './penwickDom.js';

/** @param {{ position: number[], size: number[], shortcut: number, percent: number, label: string }} m */
export function levelButtonNode(m) {
  const b = el('button', 'pw-level-btn');
  b.setAttribute('type', 'button');
  b.setAttribute('tabindex', '-1');
  b.setAttribute('data-action', penwickAction('level', 'show'));
  b.setAttribute('data-shortcut', String(m.shortcut));
  b.setAttribute('aria-label', m.label);
  rect(b, [m.position[0], m.position[1], m.size[0], m.size[1]]);
  const bar = el('div', 'pw-level-bar');
  bar.setAttribute('data-percent', String(u(m.percent)));
  rect(bar, [0, 0, (m.size[0] * m.percent) / 100, m.size[1]]);
  b.append(bar);
  return b;
}

/** @param {{ text: string, close: string }} m */
export function levelProgressBoxNode(m) {
  const shell = el('div', 'dlg-shell pw-level');
  const win = el('section', 'dlg-win px-win');
  win.setAttribute('role', 'dialog');
  win.append(el('p', 'pw-level-line', m.text));
  const acts = el('footer', 'dlg-acts');
  const close = el('button', 'dlg-btn', m.close);
  close.setAttribute('type', 'button');
  close.setAttribute('tabindex', '-1');
  close.setAttribute('data-action', penwickAction('level', 'close'));
  acts.append(close);
  win.append(acts);
  shell.append(win);
  return shell;
}
