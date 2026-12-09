// L10N7c (2026-11-14, the owner: "the ~160 UI images with English painted into the art"): A LANGUAGE'S OWN PICTURES.
// Daggerfall's classic screens carry English in the art itself - button faces, the reputation window's "Peasants", the
// tutorial plates. DFU answers it with a localized texture pack; the port answers it here: a language may bundle
// `locales/<tag>/img/<NAME>.png` for any classic IMG, and the loader (ui/native/nativePanel.js loadImg) draws that
// picture over the classic one's size and layout, exactly as a worn UI pack's picture is drawn (ui/packArt.js
// packTexture - SMOOTH, ALPHA, the classic w/h kept). A picture a language does not carry leaves the classic art
// standing, and English carries none. The build's pictures are told in by scenes/localeData.js (setLocaleArtSource);
// this leaf names no build file. tools/l10nPaintedArt.mjs lists the pictures the code draws, for the artist.
let _source = null;   // (code, name) => url | null
let _code = 'en';

/** The build's lookup: `(code, name) => url` for a bundled picture, null for none. */
export function setLocaleArtSource(fn) { _source = typeof fn === 'function' ? fn : null; }
/** The language whose pictures are asked for (switchLocale tells it). */
export function setLocaleArtLocale(code) { _code = code || 'en'; }
/** The URL of `name`'s picture (`FOO00I0.IMG`) in the current language, or null - English, and a language with no
 *  picture for it, answer null. */
export function localeImageUrl(name) {
  if (!_source || !_code || _code === 'en' || !name) return null;
  return _source(_code, String(name).toUpperCase()) ?? null;
}
