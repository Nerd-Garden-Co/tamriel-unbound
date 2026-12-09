// @ts-check
// ER-3 (design "Lore breadcrumbs"): ancient stud books in ruins, a bard's song, carvings near a legendary herd - each
// gives ONE condition of a secret formula in riddle form. The client carries the design's own first clue for each of
// the twelve (BREADCRUMBS_PER_SPEC); every other condition is server-held and reaches a player through the glint, the
// registry's count and a treatise. The rows are the port book shape (systems/portBooks.js) and ship through MB-B's
// books door as `vendor/tuo-stud-lore/Books/` (tools/studLoreBooks.mjs writes the BOK files and the mapping from
// here; the pack is the row's carrier, this file its source). Existing book art only - a book is text.
import { SPECS } from './secretSpecs.js';
import { tune } from './specTunables.js';

/** @typedef {{ spec: string, name: string, title: string, author: string, source: string, lines: readonly string[] }} Breadcrumb */

const SOURCE_AUTHOR = Object.freeze({ 'stud-book': 'an unnamed stud master', song: 'a bard of the Bay', carving: 'cut into the stone' });
const SOURCE_WHERE = Object.freeze({ 'stud-book': 'found in a ruin', song: 'sung in the taverns', carving: 'carved where the wild herd grazes' });

/** The riddles, one per spec in SPECS order - the design's first clue, said sideways. */
const RIDDLES = Object.freeze({
  saltwind: ['Two salt-marked parents, and a foal', 'dropped where the summer sun is cruel', 'and the sand gives nothing back:', 'that one the heat will never own.'],
  ironhide: ['Heavy on both sides, bred true in the bone;', 'a brave one to a mad one, in the dead of winter -', 'and the foal has the heart of a lion.'],
  nightwalker: ['Amble to amble, so the gait breeds true;', 'two nervous hearts under no moon at all,', 'and what is born walks like a ghost.'],
  stonefoot: ['Three mothers born in the mountains,', 'sure feet on the sire\'s side and the dam\'s,', 'the covering above the last of the trees:', 'the foal leaps what others refuse.'],
  frostmane: ['Of the steppe line, steady to steady,', 'foaled when the snow comes sideways -', 'the frost does not touch its step.'],
  oxback: ['A draft line gone feral,', 'and a dam that hauled through her whole carrying:', 'the foal bears twice what a bonded rider asks.'],
  thunderhoof: ['Fire in the blood from one parent only,', 'the sun in the coat beside it;', 'two fires, and the first gallop is the last.'],
  'great-mule': ['A Saltwind dam and a jack of a marked line;', 'tireless, and barren - every one bred fresh.'],
  marshlight: ['Of a river dam, dropped in the marsh', 'while the storm beat the reeds flat:', 'it walks the mud as others walk the road.'],
  oakheart: ['Three generations under the oaks,', 'a happy dam, a spring foaling, the moon full:', 'it reads a path as a scholar reads a page.'],
  fordwarden: ['Barley mash through the carrying,', 'the covering at the ford:', 'the foal that will not fear deep water.'],
  duneshadow: ['A wild sire of the onager kind, wild salt at the covering,', 'an autumn foal of the desert:', 'swift as a shadow, and the last of its line.'],
});

/** @type {readonly Breadcrumb[]} */
export const BREADCRUMBS = Object.freeze(SPECS.map((s) => Object.freeze({
  spec: s.id, name: `STUDLORE-${s.id.toUpperCase().replace(/-/g, '')}.TXT`,
  title: s.breadcrumb.source === 'song' ? `The Song of the ${s.name}` : s.breadcrumb.source === 'carving' ? `The ${s.name} Stone` : `A Stud Master's Note on the ${s.name}`,
  author: SOURCE_AUTHOR[s.breadcrumb.source], source: s.breadcrumb.source, lines: RIDDLES[s.id],
})));

/** The breadcrumb for a spec, or null. */
export const breadcrumbFor = (specId) => BREADCRUMBS.find((b) => b.spec === specId) ?? null;

/** The port book shape of one breadcrumb (a title page, the riddle). @param {Breadcrumb} b */
export function breadcrumbBook(b) {
  return Object.freeze({
    title: b.title, author: b.author,
    pages: Object.freeze([
      Object.freeze([{ text: b.title, center: true }, '', { text: b.author, center: true }, { text: SOURCE_WHERE[b.source], center: true }]),
      Object.freeze([...b.lines, '', 'One condition of five at most; the rest is for the journal to find.']),
    ]),
  });
}

/** The mapping rows MB-B's door reads (BookMappingEntry): one per breadcrumb, the spec's book id, never unique, no global. */
export const breadcrumbMapping = () => SPECS.map((s, i) => ({ Name: BREADCRUMBS[i].name, Title: BREADCRUMBS[i].title, ID: s.breadcrumb.bookId, IsUnique: false, WhenVarSet: null }));

/** How many breadcrumbs the client carries per spec - the rest are server-held. */
export const breadcrumbsPerSpec = () => Math.floor(tune('endurance.lore.BREADCRUMBS_PER_SPEC'));
