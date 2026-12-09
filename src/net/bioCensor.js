// @ts-check
// The bio censor's preview - slurs REMOVED (never masked, never refused), curse words kept. The cut
// that counts is Go's on save (internal/profile/censor.go, the operator's list); this twin runs on keyup so the author sees
// it coming. Pinned by test/fixtures/bio_censor.json, shared with tuo-net-law::social::bio_censor and censor_test.go.
import { caughtWords, isWordChar, textCaught, SLURS } from './nameFilter.js';
import { shapeBio } from './profileLaw.js';

export const CENSOR_LIST = SLURS;
/** The longest run of letters spelled one at a time that is read as a word (nameFilter.js's own SPELLED_MAX). */
export const SPELLED_MAX = 12;

const isLetter = (s) => /^\p{L}\p{M}*$/u.test(s);

/** The one-letter words from `at` on, as `[from, to)` ranges, up to SPELLED_MAX - a word spelled out, letter by letter. */
function letterRun(cps, at) {
  const run = [];
  let i = at;
  while (i < cps.length && run.length < SPELLED_MAX) {
    while (i < cps.length && !isWordChar(cps[i])) i++;
    let j = i;
    while (j < cps.length && isWordChar(cps[j])) j++;
    if (j === i || !isLetter(cps.slice(i, j).join(''))) break;
    run.push({ from: i, to: j });
    i = j;
  }
  return run;
}

/**
 * The spans of `text` the list catches, merged: a word spelled a letter at a time is one span - the longest window of
 * its run the lists read, so `n i g g e r` goes whole where the name reader stops at its first three letters.
 * @returns {{ cps: string[], spans: { from: number, to: number, word: string }[] }}
 */
export function censorSpans(text, list = CENSOR_LIST) {
  const { cps, out } = caughtWords(text);
  const hits = out.filter((h) => list.includes(h.word)).sort((a, b) => a.from - b.from || a.to - b.to);
  /** @type {{ from: number, to: number, word: string, spelled: boolean }[]} */
  const spans = [];
  for (const h of hits) {
    const last = spans[spans.length - 1];
    if (last && h.from < last.to) { last.to = Math.max(last.to, h.to); continue; }
    const gap = last ? cps.slice(last.to, h.from) : null;
    if (last && last.word === h.word && gap && !gap.some(isWordChar) && isLetter(cps.slice(h.from, h.to).join('')) && last.spelled) { last.to = h.to; continue; }
    spans.push({ from: h.from, to: h.to, word: h.word, spelled: h.to - h.from === 1 && isLetter(cps[h.from]) });
  }
  for (const s of spans) {
    if (!s.spelled) continue;
    const run = letterRun(cps, s.from);
    for (let n = run.length; n > 0; n--) {
      const word = textCaught(run.slice(0, n).map((r) => cps.slice(r.from, r.to).join('')).join(''));
      if (word && list.includes(word)) { s.to = Math.max(s.to, run[n - 1].to); break; }
    }
  }
  return { cps, spans: spans.map(({ from, to, word }) => ({ from, to, word })) };
}

/**
 * THE CUT: every caught span deleted with one adjacent space (the one after it, else the one before), each line's
 * runs of spaces folded and its ends trimmed, the line kept. `removed` counts the spans. Idempotent.
 * @returns {{ text: string, removed: number }}
 */
export function censorBio(text, list = CENSOR_LIST) {
  const { cps, spans } = censorSpans(text, list);
  if (!spans.length) return { text: String(text ?? ''), removed: 0 };
  const drop = new Array(cps.length).fill(false);
  for (const { from, to } of spans) {
    for (let i = from; i < to; i++) drop[i] = true;
    if (cps[to] === ' ' && !drop[to]) drop[to] = true;
    else if (from > 0 && cps[from - 1] === ' ' && !drop[from - 1]) drop[from - 1] = true;
  }
  const kept = cps.filter((_, i) => !drop[i]).join('');
  return { text: kept.split('\n').map((l) => l.replace(/ {2,}/g, ' ').trim()).join('\n'), removed: spans.length };
}

/**
 * What the save path does, in order: the shape (the caps refuse BEFORE the censor - a long bio is refused, not cut), the
 * cut, the shape again (a line left empty folds into the blank line it became).
 * @returns {{ ok: true, text: string, removed: number } | { ok: false, error: string }}
 */
export function prepareBio(text, list = CENSOR_LIST) {
  const shaped = shapeBio(text);
  if (!shaped.ok) return /** @type {{ ok: false, error: string }} */ (shaped);
  const cut = censorBio(shaped.text, list);
  const again = shapeBio(cut.text);
  if (!again.ok) return /** @type {{ ok: false, error: string }} */ (again);
  return { ok: true, text: again.text, removed: cut.removed };
}
