// @ts-check
// The sigil drawn under the card's tier list: the rune in its own colour, the stage it stands at in my hand, and a bar toward the next stage.
// The rune's colour is one no tier wears, so it never reads as a rarity; the facts come from systems/sigil/sigil.js and this file only draws them.
import { sigilView, sigilProgressText } from '../systems/sigil/sigil.js';
import { setIdOf, setsSleep } from '../systems/sigil/sigilSets.js';
import { SIGIL_RUNE_SVG } from './sigilRune.js';

export { SIGIL_RUNE_SVG, SIGIL_RUNE_TILE_SVG, SIGIL_RUNE_TILE_URL } from './sigilRune.js';

/** @param {string} tag @param {string|null} [cls] @param {string|null} [text] */
const el = (tag, cls = null, text = null) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const pctText = (p) => (Number.isInteger(p) ? `${p}` : p.toFixed(1));

/**
 * The sigil block for an item's card, or null for an item without a sigil. CARD-FIT: the card's two rows by default,
 * the Info box's whole block with `full`.
 * @param {any} item @param {{ full?: boolean }} [opts]
 */
export function sigilCard(item, { full = false } = {}) {
  const v0 = sigilView(item);
  if (!v0 || typeof document === 'undefined') return null;
  // AUDIT SET U11: a set's armour's sigil sleeps with its set - in a duel it read "Kindled", two gems burning, beside the
  // set's own block saying the set slept (a set's weapon keeps its own: its blow is SIGIL1's, and lands on a foe in a
  // duel). U12: and only a real set piece's sigil is called a set's (a forged set sigil on a ring answers no set)
  const setPiece = !!setIdOf(item);
  const duel = setPiece && !v0.blow && setsSleep() === 'duel';
  const v = duel ? { ...v0, dormant: true, held: false, name: 'Asleep', stages: v0.stages.map((st) => ({ ...st, awake: false })) } : v0;
  const box = el('section', full ? 'sigilbox' : 'sigilbox compact');
  box.dataset.stage = v.dormant ? 'dormant' : String(v.stage);
  box.setAttribute('aria-label', `Sigil, ${v.name}`);
  const head = el('div', 'sigil-head');
  const rune = el('span', 'sigil-rune');
  rune.innerHTML = SIGIL_RUNE_SVG;
  rune.setAttribute('aria-hidden', 'true');
  const title = el('span', 'sigil-title');
  title.append(el('span', 'sigil-word', 'Sigil'), el('span', 'sigil-stage', v.name));
  head.append(rune, title);
  box.append(head);
  if (!full) return compactSigil(box, head, v, setPiece);
  // what it gives in my hand now, and at its full growth - SET5: a set's armour carries no blow; its sigil is its
  // share of its set's stage (the set's own block, ui/setCard.js, says what the set does)
  box.append(el('p', 'sigil-effect', !v.blow
    ? (!setPiece ? 'A sigil that answers no set'
      : duel ? 'A set\'s sigil: it sleeps in a duel'
        : v.dormant ? 'A set\'s sigil: it wakes online, with your Renown' : 'A set\'s sigil: its set grows with its lowest piece')
    : v.dormant
      ? `Wakes online, with your Renown: +${v.full}% damage at Ascendant`
      : `+${pctText(v.pct)}% damage now · +${v.full}% at Ascendant`));
  // the five stages: grown = the sigil reached it; awake = my Renown lets it burn there
  const gems = el('div', 'sigil-stages');
  gems.setAttribute('role', 'list');
  for (const st of v.stages) {
    const g = el('span', `sigil-gem${st.grown ? ' grown' : ''}${st.awake ? ' awake' : ''}`);
    g.setAttribute('role', 'listitem');
    g.title = st.name + (st.awake ? '' : st.grown ? ' (held by your Renown)' : '');
    gems.append(g);
  }
  box.append(gems);
  // the drink toward the next stage
  const meter = el('div', 'sigil-meter');
  meter.setAttribute('role', 'progressbar');
  meter.setAttribute('aria-valuemin', '0');
  meter.setAttribute('aria-valuemax', '100');
  meter.setAttribute('aria-valuenow', String(Math.round(v.frac * 100)));
  meter.setAttribute('aria-label', 'Sigil growth');
  const fill = el('i', 'sigil-fill');
  fill.style.width = `${(v.frac * 100).toFixed(1)}%`;
  meter.append(fill);
  // the numbers under the bar, and the fight that won it on the same line - the block stays short enough for the
  // hover card beside a pack of one row
  const prog = el('p', 'sigil-progress');
  prog.append(el('span', null, sigilProgressText(v)));
  if (v.party > 1) prog.append(el('span', 'sigil-party', `won in a fight of ${v.party}`));
  box.append(meter, prog);
  if (v.held) box.append(el('p', 'sigil-note', `Your Renown holds it at ${v.name} - ${v.stages[v.stage + 1].name} at Renown ${v.unlock}`));
  else if (!v.dormant && v.xp === 0) box.append(el('p', 'sigil-note', v.blow ? 'It grows as this weapon earns Renown in your hand.' : 'It grows as you earn Renown wearing it.'));   // said once, while it has drunk nothing (SET5: a set's armour grows worn)
  return box;
}

/** CARD-FIT: THE CARD'S SIGIL - the numbers toward the next stage beside the stage's name; the five stages as one bar,
 *  the stage it grows into filled as far as it has drunk (`--fill`), lit where my Renown lets it burn; a weapon's blow
 *  in a line; the Renown's hold, when it holds it. A set's armour says no more: its set's block says what it does. */
function compactSigil(box, head, v, setPiece) {
  const prog = el('span', 'sigil-progress', v.to == null ? 'Fully grown' : `${v.xp.toLocaleString('en-US')}/${v.to.toLocaleString('en-US')}`);
  prog.title = sigilProgressText(v);   // "7,420 / 12,500 to Bright" - the stage it grows into is the bar's lit edge
  head.append(prog);
  const bar = el('div', 'sigil-stages');
  bar.setAttribute('role', 'progressbar');
  bar.setAttribute('aria-valuemin', '0');
  bar.setAttribute('aria-valuemax', '100');
  bar.setAttribute('aria-valuenow', String(Math.round(v.frac * 100)));
  bar.setAttribute('aria-label', 'Sigil growth');
  v.stages.forEach((st, i) => {
    const next = i === v.rank + 1;   // the stage it is growing INTO - its own growth's, whatever my Renown lets it burn at
    const g = el('span', `sigil-gem${st.grown ? ' grown' : ''}${st.awake ? ' awake' : ''}${next ? ' next' : ''}`);
    if (next) { const fill = `${(v.frac * 100).toFixed(1)}%`; g.dataset.fill = fill; g.style?.setProperty?.('--fill', fill); }   // the sheet reads the property; a headless host has no style door
    g.title = st.name + (st.awake ? '' : st.grown ? ' (held by your Renown)' : '');
    bar.append(g);
  });
  box.append(bar);
  if (v.blow) box.append(el('p', 'sigil-effect', v.dormant ? `Wakes online: up to +${v.full}% damage` : `+${pctText(v.pct)}% damage (up to +${v.full}%)`));
  else if (!setPiece) box.append(el('p', 'sigil-effect', 'A sigil that answers no set'));
  if (v.held) box.append(el('p', 'sigil-note', `Renown holds it: ${v.stages[v.stage + 1].name} at Renown ${v.unlock}`));
  return box;
}
