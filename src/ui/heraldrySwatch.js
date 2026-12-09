// @ts-check
// A guild's heraldry as a swatch: the one DOM door for small faces, drawn as a data URI so it is never markup.
// Where a face finds the heraldry: net/heraldryIndex.js keeps the index for a face asked every frame.
import { heraldryOf, heraldryText, heraldryKey } from '../net/heraldryLaw.js';
import { heraldryIndex, armsNamed } from '../net/heraldryIndex.js';
import { shieldSvg } from './heraldryArt.js';

/** The swatch's class. */
export const HERALDRY_SWATCH_CLASS = 'dfherald';
/** A swatch's width in the text it stands in, CSS px. */
export const HERALDRY_SWATCH_PX = 14;

/** A heraldry's swatch as a picture's source - a data: URI of its shield - or '' for none. */
export const heraldrySwatchSrc = (heraldry) => {
  const svg = shieldSvg(heraldry, { size: HERALDRY_SWATCH_PX });
  return svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : '';
};

/** Each picture's heraldry as last painted, so a face asked every frame writes only a change. */
const painted = new WeakMap();
/**
 * PAINT a picture `img` with `heraldry` - its shield, its words for a reader - or hide it for none. Written only when the
 * heraldry changes. Whether it shows one.
 */
export function paintSwatch(img, heraldry) {
  const h = heraldryOf(heraldry);
  const key = h ? heraldryKey(h) : '';   // AUDIT GUILD2 G12: the whole arms - a division or a device's colour changed is a new picture
  if (painted.get(img) === key) return !!h;
  painted.set(img, key);
  if (h) {
    img.src = heraldrySwatchSrc(h);
    img.alt = heraldryText(h);
    img.title = heraldryText(h);
  } else img.alt = '';
  img.style.display = h ? '' : 'none';
  return !!h;
}

/**
 * A GUILD'S SWATCH on `doc`: a small picture of its shield (`size` px wide), or null for a guild with none - so a face
 * only appends what there is.
 */
export function heraldrySwatch(doc, heraldry, { size = HERALDRY_SWATCH_PX, className = HERALDRY_SWATCH_CLASS } = {}) {
  if (!heraldryOf(heraldry)) return null;
  const img = doc.createElement('img');
  img.className = className;
  img.setAttribute('width', String(size));
  img.setAttribute('height', String(Math.round(size * 1.04)));
  img.style.verticalAlign = 'middle';
  img.style.marginRight = '0.3em';
  paintSwatch(img, heraldry);
  return img;
}

/**
 * A LOOKUP BY TAG for a face asked every frame: `sources()` names what the client holds (heraldryIndex's), and the index
 * is built again only when one of them is another object than the last time. `(tag, name?) => heraldry`, or null - with
 * `name` (a Chronicle row's guild as it was that day), only where the guild holding the tag now bears that name too
 * (AUDIT HERALDRY H3: a disbanded guild's tag taken by a new one is not its arms); a name tag's live guild asks by tag.
 * @param {() => any[]} sources
 */
export function heraldryLookup(sources) {
  /** @type {any[]} */ let seen = [];
  let index = new Map();
  return (tag, name = undefined) => {
    if (typeof tag !== 'string' || !tag) return null;
    const now = sources() ?? [];
    if (now.length !== seen.length || now.some((x, i) => x !== seen[i])) { seen = [...now]; index = heraldryIndex(...now); }
    return armsNamed(index, tag, name);
  };
}

/** The guild each Chronicle row's line names first (net/townSeatLaw.js chronicleLine), where it is not `guild`. */
const CHRONICLE_FIRST = Object.freeze({
  contested: 'a', 'siege-forfeit': 'against', 'siege-void': 'holder',
  'fealty-sworn': 'vassal', 'fealty-broken': 'breaker', 'fealty-tribute': 'vassal', 'fealty-lapsed': 'vassal',
});
/**
 * THE GUILD A CHRONICLE ROW IS ABOUT - the one its line names first, `{ name, tag }` as it was that day - or null for a row
 * that names none (a Royal Tourney's, a work's raising, a battle moved, a void Tourney's, a voided battle that restored
 * no holder).
 */
export function chronicleGuildOf(row) {
  const d = row?.data ?? {};
  if (row?.kind === 'siege-void' && d.battle === 'tourney') return null;   // its line names neither guild
  // AUDIT HERALDRY H1: a battle the Moderators voided names the holder it went back to, if any - never its attacker (`guild`)
  const g = row?.kind === 'siege-voided' ? (d.restored ? d.holder : null) : d[CHRONICLE_FIRST[row?.kind] ?? 'guild'];
  return g && typeof g === 'object' && typeof g.tag === 'string' && g.tag ? g : null;
}
