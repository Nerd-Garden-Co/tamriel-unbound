// @ts-check
// CRAFT-C2: THE SLOT, STATION AND FINISH WORDS the maker windows (C6) show - one home, read in the player's language.
// The ids are the tables' (net/craft/slots.js, stations.js, heat.js); nothing here is a law.
import { t } from '../../systems/textManager.js';

/** @type {Record<string, () => string>} */
const SLOT = {
  blade: () => t('prof.craft.slot.blade', 'Blade'), guard: () => t('prof.craft.slot.guard', 'Guard'), hilt: () => t('prof.craft.slot.hilt', 'Hilt'),
  wrap: () => t('prof.craft.slot.wrap', 'Wrap'), pommel: () => t('prof.craft.slot.pommel', 'Pommel'), head: () => t('prof.craft.slot.head', 'Head'),
  haft: () => t('prof.craft.slot.haft', 'Haft'), binding: () => t('prof.craft.slot.binding', 'Binding'), grip: () => t('prof.craft.slot.grip', 'Grip'),
  tip: () => t('prof.craft.slot.tip', 'Tip'), shaft: () => t('prof.craft.slot.shaft', 'Shaft'), butt: () => t('prof.craft.slot.butt', 'Butt'),
  stave: () => t('prof.craft.slot.stave', 'Stave'), string: () => t('prof.craft.slot.string', 'String'), plate: () => t('prof.craft.slot.plate', 'Plate'),
  liner: () => t('prof.craft.slot.liner', 'Liner'), fittings: () => t('prof.craft.slot.fittings', 'Fittings'), mesh: () => t('prof.craft.slot.mesh', 'Mesh'),
  backing: () => t('prof.craft.slot.backing', 'Backing'), fasteners: () => t('prof.craft.slot.fasteners', 'Fasteners'), hide: () => t('prof.craft.slot.hide', 'Hide'),
  straps: () => t('prof.craft.slot.straps', 'Straps'), lining: () => t('prof.craft.slot.lining', 'Lining'), body: () => t('prof.craft.slot.body', 'Body'),
  trim: () => t('prof.craft.slot.trim', 'Trim'), face: () => t('prof.craft.slot.face', 'Face'), core: () => t('prof.craft.slot.core', 'Core'),
  setting: () => t('prof.craft.slot.setting', 'Setting'), stone: () => t('prof.craft.slot.stone', 'Stone'), band: () => t('prof.craft.slot.band', 'Band'),
  base: () => t('prof.craft.slot.base', 'Base'), agent: () => t('prof.craft.slot.agent', 'Agent'), flux: () => t('prof.craft.slot.flux', 'Flux'),
  main: () => t('prof.craft.slot.main', 'Main'), side: () => t('prof.craft.slot.side', 'Side'), prep: () => t('prof.craft.slot.prep', 'Preparation'),
  herb: () => t('prof.craft.slot.herb', 'Herb'), frame: () => t('prof.craft.slot.frame', 'Frame'), surface: () => t('prof.craft.slot.surface', 'Surface'),
  finish: () => t('prof.craft.slot.finish', 'Finish'),
};
/** @type {Record<string, () => string>} */
const STATION = {
  hand: () => t('prof.craft.station.hand', 'By hand'), hearth: () => t('prof.craft.station.hearth', 'Hearth'), workshop: () => t('prof.craft.station.workshop', 'Workshop'),
  'guild-forge': () => t('prof.craft.station.guildForge', 'Guild Forge'), 'masters-workshop': () => t('prof.craft.station.mastersWorkshop', "Master's Workshop"),
};
/** @type {Record<string, () => string>} */
const FINISH = {
  flawless: () => t('prof.craft.finish.flawless', 'Flawless'), clean: () => t('prof.craft.finish.clean', 'Clean'), plain: () => t('prof.craft.finish.plain', 'Plain'),
  rough: () => t('prof.craft.finish.rough', 'Rough'), cold: () => t('prof.craft.finish.cold', 'Cold - try again, nothing lost'), burned: () => t('prof.craft.finish.burned', 'Burned'),
};
/** CRAFT-C5: the recipe books' tiers (net/craft/books.js BOOK_TIER_IDS). */
/** @type {Record<string, () => string>} */
const BOOK = {
  journeyman: () => t('prof.craft.book.journeyman', "Journeyman's Recipe Book"), master: () => t('prof.craft.book.master', "Master's Recipe Book"),
  grand: () => t('prof.craft.book.grand', 'Grand Recipe Book'),
};
export const bookWord = (/** @type {string} */ id) => BOOK[id]?.() ?? id;
/** A page's line at a station: the pattern's word, the maker's and the rung's. */
export const pageLine = (/** @type {{ pattern: string, maker: string|null, rung: string|null }} */ page) => t('prof.craft.book.pageLine', '{pattern} - {maker}, {rung}', { pattern: page.pattern, maker: page.maker ?? t('prof.craft.book.noMaker', 'no maker'), rung: page.rung ?? t('prof.craft.book.noRung', 'no rung') });
/** A re-use where a lesser grade stood in for a slot's (acts.js bookUseAct `substituted`). */
export const substitutedLine = (/** @type {[string, string, string]} */ [slot, asked, used]) => t('prof.craft.book.substituted', '{slot}: {used} stood in for {asked}', { slot: slotWord(slot), asked, used });
export const slotWord = (/** @type {string} */ id) => SLOT[id]?.() ?? id;
export const stationWord = (/** @type {string} */ id) => STATION[id]?.() ?? id;
export const finishWord = (/** @type {string} */ id) => FINISH[id]?.() ?? id;
/** The refusals the craft and station acts answer with (net/craft/acts.js), each a sentence. */
/** @type {Record<string, () => string>} */
const REFUSAL = {
  'fill-missing': () => t('prof.craft.refusal.fillMissing', 'Every slot of the pattern needs a material in it.'),
  'fill-kind': () => t('prof.craft.refusal.fillKind', 'That material does not go in that slot.'),
  'fill-count': () => t('prof.craft.refusal.fillCount', 'The pattern asks more units of that slot than you put in.'),
  'fill-short': () => t('prof.craft.refusal.fillShort', 'Your Stores do not hold what the fill asks.'),
  'station-spent': () => t('prof.craft.refusal.stationSpent', 'That station is worn out - rebuild it first.'),
  'station-depth': () => t('prof.craft.refusal.stationDepth', "A Master's Workshop is built by a maker of 250 pieces in the pattern."),
  'station-build-short': () => t('prof.craft.refusal.stationBuildShort', 'The build asks units at a grade your Stores do not hold.'),
  'station-fee': () => t('prof.craft.refusal.stationFee', 'That fee is more than a station of that tier may ask.'),
  'station-owner': () => t('prof.craft.refusal.stationOwner', 'Only the owner sets the fee or rebuilds the station.'),
  'recipe-hidden': () => t('prof.craft.refusal.recipeHidden', 'That pattern is not known to you yet - its schematic must be found.'),
  // CRAFT-C5: the recipe books' (acts.js bookSaveAct / bookUseAct / bookCopyAct / bookBindAct)
  'book-full': () => t('prof.craft.refusal.bookFull', 'That book has no page left - bind a bigger one, or copy into another.'),
  'book-bind-short': () => t('prof.craft.refusal.bookBindShort', 'Binding a book takes paper and leather your Stores do not hold.'),
  'book-paper-short': () => t('prof.craft.refusal.bookPaperShort', 'Copying that recipe takes more paper than your Stores hold.'),
  'page-pattern': () => t('prof.craft.refusal.pagePattern', 'That recipe names a pattern no bench knows any more.'),
  'page-missing': () => t('prof.craft.refusal.pageMissing', 'That recipe leaves a slot of its pattern empty - it cannot be followed.'),
  'page-dup': () => t('prof.craft.refusal.pageDup', 'That recipe is in the book already.'),
  'page-made': () => t('prof.craft.refusal.pageMade', 'Only a finished piece can be saved as a recipe.'),
};
export const craftRefusalWord = (/** @type {string} */ code) => REFUSAL[code]?.() ?? code;
