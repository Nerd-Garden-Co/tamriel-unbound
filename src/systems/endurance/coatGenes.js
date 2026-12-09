// @ts-check
// ER-2 (design "Coat", eight loci): base colour, agouti, grey, cream, dun, roan, tobiano and frame. Cosmetic, but the
// coat is the visible hint of lineage - and the frame locus is the lethal one: one copy is the overo pattern, two kill
// the foal within hours (UC Davis's lethal white overo, the design's source).
//
// ASSET RULE: a coat is a tint over the pictures already in the tree. COATS1 (systems/horse/horseCoats.js) dyes the one
// bay horse into seven coats, five patterns and three legs; this law reads the genes and then DEGRADES the reading onto
// that vocabulary - a smoky black is drawn black, a cremello is drawn palomino, a frame overo is drawn pinto - and says
// so (`degraded`). Nothing here asks for a picture that does not exist.
import { tune } from './geneticsTunables.js';

/** The eight, in the design's order. An allele is 0 absent, 1 the named allele, 2 a sport allele (mendel.js). */
export const COAT_LOCI = Object.freeze(['base', 'agouti', 'grey', 'cream', 'dun', 'roan', 'tobiano', 'frame']);
/** What each locus's named allele is, for a pedigree's reading. */
export const COAT_ALLELE = Object.freeze({ base: 'E', agouti: 'A', grey: 'G', cream: 'Cr', dun: 'D', roan: 'Rn', tobiano: 'TO', frame: 'O' });
/** The art COATS1 has: a genetic coat is drawn as one of these or not at all. */
export const ART_COATS = Object.freeze(['bay', 'chestnut', 'black', 'grey', 'dun', 'buckskin', 'palomino']);
export const ART_PATTERNS = Object.freeze(['solid', 'pinto', 'appaloosa', 'dapples', 'roan']);
export const ART_LEGS = Object.freeze(['plain', 'socks', 'stockings']);

const copies = (g, l) => (g.coat?.[l]?.[0] ? 1 : 0) + (g.coat?.[l]?.[1] ? 1 : 0);
const hasSport = (g, l) => (g.coat?.[l]?.[0] ?? 0) === 2 || (g.coat?.[l]?.[1] ?? 0) === 2;

/** The base coat the eight loci make, before age greys it: the design's colours, not the art's. */
export function coatPhenotype(g) {
  const lethal = copies(g, 'frame') === 2;
  const chestnutBase = copies(g, 'base') === 0;
  const bay = !chestnutBase && copies(g, 'agouti') > 0;
  const cream = copies(g, 'cream');
  let colour = chestnutBase ? 'chestnut' : bay ? 'bay' : 'black';
  if (cream === 1) colour = chestnutBase ? 'palomino' : bay ? 'buckskin' : 'smokyBlack';
  else if (cream === 2) colour = chestnutBase ? 'cremello' : bay ? 'perlino' : 'smokyCream';
  const dun = copies(g, 'dun') > 0;
  if (dun) colour = chestnutBase ? 'redDun' : bay ? 'dun' : 'grulla';
  const patterns = [];
  if (copies(g, 'roan') > 0) patterns.push('roan');
  if (copies(g, 'tobiano') > 0) patterns.push('tobiano');
  if (hasSport(g, 'tobiano')) patterns.push('leopard');
  if (copies(g, 'frame') === 1) patterns.push('frameOvero');
  return Object.freeze({
    colour,
    dun,
    cream,
    grey: copies(g, 'grey') > 0,
    patterns: Object.freeze(patterns),
    lethalWhite: lethal,
  });
}

/** A grey is born its base colour and greys out with age: 0 at GREY_START_YEARS, 1 at GREY_FULL_YEARS. */
export function greyShare(ageYears) {
  const a = Number.isFinite(ageYears) ? ageYears : 0;
  const from = tune('endurance.coat.GREY_START_YEARS');
  const to = tune('endurance.coat.GREY_FULL_YEARS');
  if (!(to > from)) return a >= from ? 1 : 0;
  return Math.min(1, Math.max(0, (a - from) / (to - from)));
}

/** The nearest coat COATS1 can dye. A colour with no art degrades to the closest one there is. */
const ART_OF_COLOUR = Object.freeze({
  bay: 'bay', chestnut: 'chestnut', black: 'black',
  palomino: 'palomino', buckskin: 'buckskin',
  smokyBlack: 'black', cremello: 'palomino', perlino: 'palomino', smokyCream: 'palomino',
  redDun: 'dun', dun: 'dun', grulla: 'dun',
});
const EXACT_ART = Object.freeze(['bay', 'chestnut', 'black', 'palomino', 'buckskin', 'dun']);

/** The pattern COATS1 can lay: roan is roan, every other white pattern is drawn pinto, a leopard appaloosa. */
function artPattern(patterns) {
  if (patterns.includes('leopard')) return { pattern: 'appaloosa', degraded: false };
  if (patterns.includes('tobiano')) return { pattern: 'pinto', degraded: false };
  if (patterns.includes('frameOvero')) return { pattern: 'pinto', degraded: true };
  if (patterns.includes('roan')) return { pattern: 'roan', degraded: false };
  return { pattern: 'solid', degraded: false };
}

/** White legs follow a white pattern, drawn from the horse's own seed so they fall where they fall. */
export function artLegs(patterns, seedDraw) {
  if (!patterns.some((p) => p === 'tobiano' || p === 'frameOvero')) return 'plain';
  if (seedDraw >= tune('endurance.coat.WHITE_LEGS_CHANCE')) return 'plain';
  return seedDraw < tune('endurance.coat.WHITE_LEGS_CHANCE') * tune('endurance.coat.WHITE_LEGS_STOCKING') ? 'stockings' : 'socks';
}

/**
 * What is actually drawn: a COATS1 coat, pattern and legs, and whether the genes asked for something the art has not.
 * A grey past half its greying reads grey whatever it was born; a lethal white foal is never drawn at all.
 * @param {object} g @param {number} ageYears @param {number} [seedDraw] a 0..1 off the horse's own seed
 */
export function coatArt(g, ageYears = 0, seedDraw = 1) {
  const p = coatPhenotype(g);
  if (p.lethalWhite) return Object.freeze({ drawn: false, coat: null, pattern: null, legs: null, degraded: true, why: 'lethal white: the foal does not live to be drawn' });
  const grey = p.grey && greyShare(ageYears) >= 0.5;
  const coat = grey ? 'grey' : ART_OF_COLOUR[p.colour] ?? 'bay';
  const pat = artPattern(p.patterns);
  const colourDegraded = !grey && !EXACT_ART.includes(p.colour);
  return Object.freeze({
    drawn: true,
    coat,
    pattern: pat.pattern,
    legs: artLegs(p.patterns, seedDraw),
    degraded: colourDegraded || pat.degraded,
    why: colourDegraded ? `${p.colour} has no art: drawn ${coat}` : pat.degraded ? 'frame overo has no art: drawn pinto' : null,
  });
}

/** A founder's eight loci off the shared stream, each allele at its own frequency, in COAT_LOCI order. */
export function rollFounderCoat(draw) {
  const freq = {
    base: tune('endurance.coat.FREQ_E'), agouti: tune('endurance.coat.FREQ_A'), grey: tune('endurance.coat.FREQ_G'),
    cream: tune('endurance.coat.FREQ_CR'), dun: tune('endurance.coat.FREQ_D'), roan: tune('endurance.coat.FREQ_RN'),
    tobiano: tune('endurance.coat.FREQ_TO'), frame: tune('endurance.coat.FREQ_O'),
  };
  const out = {};
  for (const l of COAT_LOCI) out[l] = [draw() < freq[l] ? 1 : 0, draw() < freq[l] ? 1 : 0];
  return out;
}
