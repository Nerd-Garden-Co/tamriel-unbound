// M2-1 (f): a name spelled with its accents where the active font can show every glyph of it, and from
// the pack's plain-ASCII twin where it cannot. The twin is never drawn a second time - the two files differ only in
// spelling, so the parts that differ, aligned set by set and index by index, give a fold table (ë -> ee, ñ -> gn)
// and the one name is folded through it.

/** DFU's classic arm (DaggerfallFont.cs:304 Encoding.ASCII.GetBytes, then HasGlyph): a code above 127 reaches the
 *  font as '?', a code below 33 draws as a space - so the font SHOWS a space and the 95 printable ASCII codes. */
export const classicCovers = (code) => code === 32 || (code >= 33 && code <= 127);

let _covers = null;
let _session = null;

/** The host's word on the active font: a predicate over a code point (text.js's SDF arm answers through the face it
 *  grows; the classic arm needs no word). Taken by the session's first name and held for the session - a name is a
 *  key, made again from its seed each time it is shown, so the arm cannot move under it. */
export function setNameGlyphCoverage(fn) { _covers = typeof fn === 'function' ? fn : null; }
export function nameGlyphCoverage() {
  if (!_session) _session = _covers ?? classicCovers;
  return _session;
}
/** A new session's read; tests only. */
export function resetNameGlyphCoverage() { _session = null; _covers = null; }

/** Every code point of the name shown by `covers`. */
export function coversName(name, covers = nameGlyphCoverage()) {
  for (const ch of String(name ?? '')) if (!covers(ch.codePointAt(0))) return false;
  return true;
}

/** The fold table of a bank set and its plain twin: for every part that differs, the common prefix and suffix are
 *  taken off and what is left maps accented -> plain. Null when the twin is missing or disagrees with itself (one
 *  accented run, two plain spellings) or with the shape (a bank, set or index the twin lacks) - then no fold stands. */
export function foldTableOf(banks, twin) {
  if (!banks || !twin) return null;
  const table = new Map();
  for (const [name, bank] of Object.entries(banks)) {
    const t = twin[name];
    if (!Array.isArray(t?.sets) || t.sets.length !== bank.sets.length) return null;
    for (let s = 0; s < bank.sets.length; s++) {
      const p = bank.sets[s].parts, q = t.sets[s].parts;
      if (!Array.isArray(q) || q.length !== p.length) return null;
      for (let i = 0; i < p.length; i++) {
        if (p[i] === q[i]) continue;
        const a = Array.from(p[i]), b = Array.from(q[i]);
        let head = 0;
        while (head < a.length && head < b.length && a[head] === b[head]) head++;
        let tail = 0;
        while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
        const from = a.slice(head, a.length - tail).join('');
        const to = b.slice(head, b.length - tail).join('');
        if (!from) return null;
        if (table.has(from) && table.get(from) !== to) return null;
        table.set(from, to);
      }
    }
  }
  return table;
}

/** The name with every table key replaced, longest keys first. */
export function foldName(name, table) {
  let out = String(name ?? '');
  if (!table?.size) return out;
  for (const from of [...table.keys()].sort((x, y) => y.length - x.length)) out = out.split(from).join(table.get(from));
  return out;
}

/** The spelling shown: the name itself when the font covers it, else its fold; a name the table cannot fold stands. */
export function coverName(name, table, covers = nameGlyphCoverage()) {
  if (!table?.size || coversName(name, covers)) return name;
  return foldName(name, table);
}
