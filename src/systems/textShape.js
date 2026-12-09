// L10N7 (2026-11-14, the owner: "implement right to left shaping for languages that require it"): BIDI AND ARABIC
// SHAPING FOR THE CLASSIC SCREENS. The enhanced skin has the browser's bidi and the fonts' own joining; the classic
// windows draw a face one code point at a time, left to right, so this leaf turns a logical line into the code points
// to draw: Arabic joined to Unicode's Presentation Forms-B (the system fonts carry them), then a reduced UAX #9 - the
// rules a line of game text meets, no embeddings or isolates. Pure: no DOM, no font.

const RTL_LETTER = /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFE]/;
/** Whether `text` holds a letter that reads right to left (Hebrew, Arabic, their presentation forms). */
export const hasRtl = (text) => RTL_LETTER.test(String(text ?? ''));

/** Dual-joining letters: [isolated, final, initial, medial]. */
const DUAL = new Map([
  [0x0628, [0xFE8F, 0xFE90, 0xFE91, 0xFE92]], [0x062A, [0xFE95, 0xFE96, 0xFE97, 0xFE98]], [0x062B, [0xFE99, 0xFE9A, 0xFE9B, 0xFE9C]],
  [0x062C, [0xFE9D, 0xFE9E, 0xFE9F, 0xFEA0]], [0x062D, [0xFEA1, 0xFEA2, 0xFEA3, 0xFEA4]], [0x062E, [0xFEA5, 0xFEA6, 0xFEA7, 0xFEA8]],
  [0x0633, [0xFEB1, 0xFEB2, 0xFEB3, 0xFEB4]], [0x0634, [0xFEB5, 0xFEB6, 0xFEB7, 0xFEB8]], [0x0635, [0xFEB9, 0xFEBA, 0xFEBB, 0xFEBC]],
  [0x0636, [0xFEBD, 0xFEBE, 0xFEBF, 0xFEC0]], [0x0637, [0xFEC1, 0xFEC2, 0xFEC3, 0xFEC4]], [0x0638, [0xFEC5, 0xFEC6, 0xFEC7, 0xFEC8]],
  [0x0639, [0xFEC9, 0xFECA, 0xFECB, 0xFECC]], [0x063A, [0xFECD, 0xFECE, 0xFECF, 0xFED0]], [0x0641, [0xFED1, 0xFED2, 0xFED3, 0xFED4]],
  [0x0642, [0xFED5, 0xFED6, 0xFED7, 0xFED8]], [0x0643, [0xFED9, 0xFEDA, 0xFEDB, 0xFEDC]], [0x0644, [0xFEDD, 0xFEDE, 0xFEDF, 0xFEE0]],
  [0x0645, [0xFEE1, 0xFEE2, 0xFEE3, 0xFEE4]], [0x0646, [0xFEE5, 0xFEE6, 0xFEE7, 0xFEE8]], [0x0647, [0xFEE9, 0xFEEA, 0xFEEB, 0xFEEC]],
  [0x064A, [0xFEF1, 0xFEF2, 0xFEF3, 0xFEF4]], [0x0626, [0xFE89, 0xFE8A, 0xFE8B, 0xFE8C]],
  // Persian
  [0x067E, [0xFB56, 0xFB57, 0xFB58, 0xFB59]], [0x0686, [0xFB7A, 0xFB7B, 0xFB7C, 0xFB7D]], [0x06AF, [0xFB92, 0xFB93, 0xFB94, 0xFB95]],
  [0x06A9, [0xFB8E, 0xFB8F, 0xFB90, 0xFB91]], [0x06CC, [0xFBFC, 0xFBFD, 0xFBFE, 0xFBFF]],
]);
/** Right-joining letters: [isolated, final]. */
const RIGHT = new Map([
  [0x0627, [0xFE8D, 0xFE8E]], [0x0622, [0xFE81, 0xFE82]], [0x0623, [0xFE83, 0xFE84]], [0x0625, [0xFE87, 0xFE88]], [0x0624, [0xFE85, 0xFE86]],
  [0x0629, [0xFE93, 0xFE94]], [0x062F, [0xFEA9, 0xFEAA]], [0x0630, [0xFEAB, 0xFEAC]], [0x0631, [0xFEAD, 0xFEAE]], [0x0632, [0xFEAF, 0xFEB0]],
  [0x0648, [0xFEED, 0xFEEE]], [0x0649, [0xFEEF, 0xFEF0]], [0x0671, [0xFB50, 0xFB51]], [0x0698, [0xFB8A, 0xFB8B]],
]);
/** Lam followed by an alef: one ligature, [isolated, final]. */
const LAM_ALEF = new Map([[0x0622, [0xFEF5, 0xFEF6]], [0x0623, [0xFEF7, 0xFEF8]], [0x0625, [0xFEF9, 0xFEFA]], [0x0627, [0xFEFB, 0xFEFC]]]);
const ZWJ = 0x200D, ZWNJ = 0x200C, TATWEEL = 0x0640;
const isMark = (c) => (c >= 0x064B && c <= 0x065F) || c === 0x0670 || (c >= 0x06D6 && c <= 0x06ED) || (c >= 0x0591 && c <= 0x05BD) || c === 0x05BF || c === 0x05C1 || c === 0x05C2 || c === 0x05C4 || c === 0x05C5 || c === 0x05C7;
/** Joining types: D dual (joins both sides), R right-joining (joins the letter before it only), U non-joining,
 *  T transparent (a mark or a joiner the context looks through). */
const joinType = (c) => (c == null ? 'U' : DUAL.has(c) || c === TATWEEL || c === ZWJ ? 'D' : RIGHT.has(c) ? 'R' : isMark(c) ? 'T' : 'U');

/** Arabic letters joined to their contextual forms, in logical order. Every other code point is kept as it is. */
export function joinArabic(codes) {
  const out = [];
  const n = codes.length;
  const beside = (i, step) => { for (let j = i + step; j >= 0 && j < n; j += step) { if (joinType(codes[j]) !== 'T') return codes[j]; } return null; };
  for (let i = 0; i < n; i++) {
    const c = codes[i];
    const t = joinType(c);
    if (t !== 'D' && t !== 'R') { if (c !== ZWJ && c !== ZWNJ) out.push(c); continue; }   // the joiners have done their work: a face has no glyph for them
    const prev = beside(i, -1), next = beside(i, 1);
    // joins to what stands before it when that letter reaches forward (dual, or a joiner); ZWNJ is non-joining, so it breaks
    const joinedBefore = joinType(prev) === 'D';
    const joinedAfter = t === 'D' && (joinType(next) === 'D' || joinType(next) === 'R');
    if (c === 0x0644 && next != null && LAM_ALEF.has(next)) {
      // the ligature takes the alef's place: lam's own context before it decides the form
      const lig = LAM_ALEF.get(next);
      out.push(joinedBefore ? lig[1] : lig[0]);
      let j = i + 1; while (j < n && joinType(codes[j]) === 'T') out.push(codes[j++]);
      i = j;
      continue;
    }
    if (c === TATWEEL || c === ZWJ) { if (c === TATWEEL) out.push(c); continue; }
    if (t === 'R') { out.push(RIGHT.get(c)[joinedBefore ? 1 : 0]); continue; }
    const f = DUAL.get(c);
    out.push(joinedBefore ? (joinedAfter ? f[3] : f[1]) : (joinedAfter ? f[2] : f[0]));
  }
  return out;
}

// ─── a reduced UAX #9 ──────────────────────────────────────────────────────────────────────────────────────────────
const MIRROR = new Map([[0x28, 0x29], [0x29, 0x28], [0x5B, 0x5D], [0x5D, 0x5B], [0x7B, 0x7D], [0x7D, 0x7B], [0x3C, 0x3E], [0x3E, 0x3C], [0xAB, 0xBB], [0xBB, 0xAB]]);
const STRONG_L = /^[\p{L}\p{Nl}\p{Nd}]$/u;
const ANY_MARK = /^\p{M}$/u;
const isArabic = (c) => (c >= 0x0600 && c <= 0x06FF) || (c >= 0x0750 && c <= 0x077F) || (c >= 0x08A0 && c <= 0x08FF) || (c >= 0xFB50 && c <= 0xFDFF) || (c >= 0xFE70 && c <= 0xFEFE);
const isHebrew = (c) => (c >= 0x0590 && c <= 0x05FF) || (c >= 0xFB1D && c <= 0xFB4F);
/** The bidi class of a code point, reduced: L, R, AL, EN, AN, ES, ET, CS, NSM, or N (every other neutral and whitespace).
 *  Letters of any other script are strong L by Unicode property, so punctuation and symbols stay neutral. */
export function bidiClass(c) {
  if ((c >= 0x30 && c <= 0x39) || (c >= 0xFF10 && c <= 0xFF19)) return 'EN';
  if ((c >= 0x0660 && c <= 0x0669) || (c >= 0x06F0 && c <= 0x06F9)) return 'AN';
  if (c === 0x2C || c === 0x2E || c === 0x3A || c === 0x2F || c === 0xA0 || c === 0x060C) return 'CS';
  if (c === 0x2B || c === 0x2D) return 'ES';
  if (c === 0x23 || c === 0x24 || c === 0x25 || c === 0xA2 || c === 0xA3 || c === 0xA5 || c === 0xB0 || c === 0x066A || c === 0x20AC || c === 0x2030) return 'ET';
  if (isArabic(c)) return isMark(c) ? 'NSM' : 'AL';
  if (isHebrew(c)) return isMark(c) ? 'NSM' : 'R';
  if (c === ZWJ || c === ZWNJ) return 'NSM';
  const ch = String.fromCodePoint(c);
  if (ANY_MARK.test(ch)) return 'NSM';
  return STRONG_L.test(ch) ? 'L' : 'N';
}

/**
 * The code points of one logical line in visual order, left to right. `dir` is the paragraph's base direction:
 * 'rtl', 'ltr', or 'auto' (the first strong letter decides; left to right when none).
 */
export function reorderBidi(codes, dir = 'auto') {
  const n = codes.length;
  if (!n) return [];
  const types = new Array(n);
  for (let i = 0; i < n; i++) types[i] = bidiClass(codes[i]);
  const marks = types.map((t) => t === 'NSM');   // L3: a mark rides its base through every reversal
  let base = dir === 'rtl' ? 1 : 0;
  if (dir === 'auto') { for (const t of types) { if (t === 'L') { base = 0; break; } if (t === 'R' || t === 'AL') { base = 1; break; } } }
  const sor = base ? 'R' : 'L';
  // a mark takes what precedes it; a European digit after an Arabic letter is an Arabic number; AL reads as R
  let lastStrong = sor;
  for (let i = 0; i < n; i++) {
    if (types[i] === 'NSM') types[i] = i ? types[i - 1] : sor;
    if (types[i] === 'L' || types[i] === 'R' || types[i] === 'AL') lastStrong = types[i];
    if (types[i] === 'EN' && lastStrong === 'AL') types[i] = 'AN';
    if (types[i] === 'AL') types[i] = 'R';
  }
  // a separator between two digits is part of the number (12:30, 1,234, 3/4), a terminator beside one too (25%, $5);
  // what is left of them is neutral
  for (let i = 1; i < n - 1; i++) {
    const t = types[i];
    if ((t === 'ES' || t === 'CS') && types[i - 1] === 'EN' && types[i + 1] === 'EN') types[i] = 'EN';
    else if (t === 'CS' && types[i - 1] === 'AN' && types[i + 1] === 'AN') types[i] = 'AN';
  }
  for (let i = 0; i < n;) {
    if (types[i] !== 'ET') { i++; continue; }
    let j = i; while (j < n && types[j] === 'ET') j++;
    if ((i > 0 && types[i - 1] === 'EN') || (j < n && types[j] === 'EN')) for (let k = i; k < j; k++) types[k] = 'EN';
    i = j;
  }
  for (let i = 0; i < n; i++) if (types[i] === 'ES' || types[i] === 'ET' || types[i] === 'CS') types[i] = 'N';
  // W7: a European number after a left-to-right letter reads with it
  lastStrong = sor;
  for (let i = 0; i < n; i++) {
    if (types[i] === 'L' || types[i] === 'R') lastStrong = types[i];
    else if (types[i] === 'EN' && lastStrong === 'L') types[i] = 'L';
  }
  // a neutral run between two sides of one direction takes it (a number counts as right-to-left), else the base
  const side = (t) => (t === 'L' ? 'L' : t === 'R' || t === 'EN' || t === 'AN' ? 'R' : null);
  const resolved = types.slice();
  for (let i = 0; i < n;) {
    if (side(types[i])) { i++; continue; }
    let j = i; while (j < n && !side(types[j])) j++;
    const before = i ? side(types[i - 1]) : sor, after = j < n ? side(types[j]) : sor;
    const take = before === after ? before : sor;
    for (let k = i; k < j; k++) resolved[k] = take;
    i = j;
  }
  // levels
  const levels = new Array(n);
  for (let i = 0; i < n; i++) {
    const t = resolved[i];
    if (base === 0) levels[i] = t === 'L' ? 0 : t === 'R' ? 1 : 2;
    else levels[i] = t === 'R' ? 1 : 2;
  }
  // L2: reverse from the highest level down to 1, a base with its marks as one piece
  const starts = [];
  for (let i = 0; i < n; i++) if (i === 0 || !marks[i]) starts.push(i);
  const m = starts.length;
  const pieces = new Array(m), lv = new Array(m);
  let max = 0, min = Infinity;
  for (let i = 0; i < m; i++) {
    pieces[i] = codes.slice(starts[i], i + 1 < m ? starts[i + 1] : n);
    lv[i] = levels[starts[i]];
    if (lv[i] > max) max = lv[i];
    if (lv[i] < min) min = lv[i];
  }
  for (let lvl = max; lvl >= Math.max(1, min); lvl--) {
    for (let i = 0; i < m;) {
      if (lv[i] < lvl) { i++; continue; }
      let j = i; while (j < m && lv[j] >= lvl) j++;
      for (let a = i, b = j - 1; a < b; a++, b--) { const t = pieces[a]; pieces[a] = pieces[b]; pieces[b] = t; const l = lv[a]; lv[a] = lv[b]; lv[b] = l; }
      i = j;
    }
  }
  // L4: a bracket that reads right to left is drawn as its mirror
  const out = [];
  for (let i = 0; i < m; i++) {
    const piece = pieces[i];
    if (lv[i] % 2 === 1 && MIRROR.has(piece[0])) piece[0] = MIRROR.get(piece[0]);
    for (let k = 0; k < piece.length; k++) out.push(piece[k]);
  }
  return out;
}

/** One logical line as the classic drawer should paint it, left to right: joined and reordered. Unchanged when it
 *  holds nothing that reads right to left. */
export function shapeLine(text, dir = 'auto') {
  const s = String(text ?? '');
  if (!hasRtl(s)) return s;
  const codes = Array.from(s, (ch) => ch.codePointAt(0));
  const out = reorderBidi(joinArabic(codes), dir);
  let line = '';
  for (let i = 0; i < out.length; i += 4096) line += String.fromCodePoint.apply(null, out.slice(i, i + 4096));   // a page-long line, never a spread
  return line;
}
