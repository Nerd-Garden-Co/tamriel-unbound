// @ts-check
// CRAFT-C6: THE MAKER WINDOW'S OWN WORDS - the parts' heads, a slot's kinds, the grades, the stations' skins, the
// preview's and the result's lines - one home, read in the player's language. The slot, station, finish, book and
// refusal words are craftWords.js's (C2/C5), the rungs' rungWords.js's (C3); nothing here is a law.
import { t } from '../../systems/textManager.js';
import { GRADE_NAMES } from '../../net/craft/grades.js';
import { QUALITY_NAMES } from '../../net/recipeLaw.js';
import { rungWord } from './rungWords.js';
import { stationWord, finishWord } from './craftWords.js';

/** @type {Record<string, () => string>} */
const SKIN = {
  forge: () => t('prof.maker.skin.forge', 'The Forge'), retort: () => t('prof.maker.skin.retort', 'The Retort'), cauldron: () => t('prof.maker.skin.cauldron', 'The Cauldron'),
  workbench: () => t('prof.maker.skin.workbench', 'The Workbench'), hand: () => t('prof.maker.skin.hand', 'By Hand'),
};
/** The window's head for a station skin (net/craft/stations.js STATION_SKINS). */
export const skinWord = (/** @type {string} */ skin) => SKIN[skin]?.() ?? skin;
/** @type {Record<string, () => string>} */
const KIND = {
  metal: () => t('prof.maker.kind.metal', 'metal'), stone: () => t('prof.maker.kind.stone', 'stone'), plank: () => t('prof.maker.kind.plank', 'plank'),
  leather: () => t('prof.maker.kind.leather', 'leather'), hide: () => t('prof.maker.kind.hide', 'hide'), cloth: () => t('prof.maker.kind.cloth', 'cloth'),
  gem: () => t('prof.maker.kind.gem', 'gem'), herb: () => t('prof.maker.kind.herb', 'herb'), food: () => t('prof.maker.kind.food', 'food'),
  solvent: () => t('prof.maker.kind.solvent', 'solvent'), essence: () => t('prof.maker.kind.essence', 'essence'), fat: () => t('prof.maker.kind.fat', 'fat'),
};
/** What a slot takes, as a kind (net/craft/slots.js SLOT_KIND_IDS). */
export const kindWord = (/** @type {string} */ id) => KIND[id]?.() ?? id;
/** @type {(() => string)[]} */
const GRADE = [
  () => t('prof.maker.grade.rough', 'Rough'), () => t('prof.maker.grade.plain', 'Plain'), () => t('prof.maker.grade.choice', 'Choice'),
  () => t('prof.maker.grade.prime', 'Prime'), () => t('prof.maker.grade.flawless', 'Flawless'),
];
/** A material grade's word (net/craft/grades.js GRADE_NAMES, 0 Rough .. 4 Flawless). */
export const gradeWord = (/** @type {number} */ g) => GRADE[g]?.() ?? GRADE_NAMES[g] ?? String(g);
/** @type {(() => string)[]} */
const WORK_GRADE = [
  () => t('prof.maker.work.botched', 'Botched'), () => t('prof.maker.work.plain', 'Plain'), () => t('prof.maker.work.clean', 'Clean'),
  () => t('prof.maker.work.keen', 'Keen'), () => t('prof.maker.work.flawless', 'Flawless'),
];
/** The work grade's word (recipeLaw QUALITY_NAMES: Botched .. Flawless). */
export const workGradeWord = (/** @type {number} */ G) => WORK_GRADE[G]?.() ?? QUALITY_NAMES[G] ?? String(G);

export const patternsHead = () => t('prof.maker.head.patterns', 'Patterns');
export const slotsHead = () => t('prof.maker.head.slots', 'The slots');
export const stationHead = () => t('prof.maker.head.station', 'The station');
export const previewHead = () => t('prof.maker.head.preview', 'What it would make');
export const workHead = () => t('prof.maker.head.work', 'The work');
export const resultHead = () => t('prof.maker.head.result', 'Made');
export const booksHead = () => t('prof.maker.head.books', 'Recipe books');
export const openWord = () => t('prof.maker.open', 'Open the maker');
export const closeWord = () => t('prof.maker.close', 'Close the maker');
export const makeWord = () => t('prof.maker.make', 'Make');
export const quickWord = () => t('prof.maker.quick', 'Quick make (Plain)');
export const feedWord = () => t('prof.maker.feed', 'Feed (hold Space)');
export const finishActWord = () => t('prof.maker.finishAct', 'Finish (Enter)');
export const coolWord = () => t('prof.maker.cool', 'Let it cool');
export const retryWord = () => t('prof.maker.retry', 'Try again');
export const emptyWord = () => t('prof.maker.slot.empty', 'empty');
export const takeOutWord = () => t('prof.maker.slot.takeOut', 'Take out');
export const buildWord = () => t('prof.maker.station.build', 'Build');
export const rebuildWord = () => t('prof.maker.station.rebuild', 'Rebuild');
export const setFeeWord = () => t('prof.maker.station.setFee', 'Set fee');
export const ledgerWord = () => t('prof.maker.station.ledger', 'Ledger');
export const saveWord = () => t('prof.maker.book.save', 'Save recipe');
export const useWord = () => t('prof.maker.book.use', 'Use recipe');
export const copyWord = () => t('prof.maker.book.copy', 'Copy');
export const workingWord = () => t('prof.maker.working', 'At the work...');

/** A pattern's line: "Longsword - rank 25" / locked: "Longsword - not yet known". */
export const patternLine = (/** @type {{ word: string, rank: number, locked: boolean, open: boolean }} */ p) => (p.locked
  ? t('prof.maker.pattern.locked', '{pattern} - not yet known', { pattern: p.word })
  : p.open ? p.word : t('prof.maker.pattern.rank', '{pattern} - rank {rank}', { pattern: p.word, rank: p.rank }));
/** The hint under a locked pattern: how its schematic is found (net/craft/discovery.js craftFinds). */
export const hiddenHint = (/** @type {{ station: string }} */ p) => t('prof.maker.pattern.hint', 'Found by making a piece of its family at a {station} or better with every slot filled, or by a page carried.', { station: stationWord(p.station) });
/** A slot's head: "Blade (3 metal) - carries damage". */
export const slotLine = (/** @type {{ word: string, need: number, takes: string[], stat: string, gradeOnly: boolean }} */ s) => t('prof.maker.slot.line', '{slot} ({n} {kinds}){gradeOnly, select, yes { - grade alone} other {}}', { slot: s.word, n: s.need, kinds: s.takes.map(kindWord).join('/'), gradeOnly: s.gradeOnly ? 'yes' : 'no' });
/** A filled slot's reading: "Prime Mithril Ingot x3 - tier 5.5". */
export const filledLine = (/** @type {{ name: string, n: number, e: number|null }} */ f) => t('prof.maker.slot.filled', '{name} x{n} - tier {tier}', { name: f.name, n: f.n, tier: f.e == null ? '-' : f.e.toFixed(2) });
/** A candidate's line: "Prime Mithril Ingot (12)". */
export const candidateLine = (/** @type {{ name: string, n: number }} */ c) => t('prof.maker.slot.candidate', '{name} ({n})', { name: c.name, n: c.n });
/** A station's line: "Hearth, tier 1 - up to Fine; 50 gold; 120 uses left". */
export const stationLine = (/** @type {{ word: string, tier: number, ceiling: string|null, fee: number, uses: number|null }} */ s) => t('prof.maker.station.line', '{station}, tier {tier} - up to {ceiling}{fee, plural, =0 {} other {; # gold}}{uses, select, none {} other {; {uses} uses left}}',
  { station: s.word, tier: s.tier, ceiling: s.ceiling ? rungWord(s.ceiling) : '-', fee: s.fee, uses: s.uses == null ? 'none' : String(s.uses) });
/** The assembly's line: "Assembly 5.45 - the materials reach Fine, the station Fine". */
export const assemblyLine = (/** @type {{ A: number, material: string, station: string, spec: string|null }} */ p) => t('prof.maker.preview.assembly', 'Assembly {A} - the materials reach {material}, the station {station}{spec, select, none {} other {, your depth {spec}}}',
  { A: p.A.toFixed(2), material: rungWord(p.material), station: rungWord(p.station), spec: p.spec ? rungWord(p.spec) : 'none' });
/** The rung a finish would most likely reach: "Flawless finish: Fine (62%), Legendary (38%)". */
export const rungAtLine = (/** @type {{ finish: string, odds: [string, number][] }} */ r) => t('prof.maker.preview.rungAt', '{finish} finish: {odds}', { finish: finishWord(r.finish), odds: r.odds.map(([rung, pct]) => `${rungWord(rung)} (${pct}%)`).join(', ') });
/** The work grade's odds: "Plain 40% | Clean 35% | Keen 20% | Flawless 5%". */
export const gradeOddsLine = (/** @type {[number, number][]} */ odds) => odds.filter(([, pct]) => pct > 0).map(([G, pct]) => `${workGradeWord(G)} ${pct}%`).join(' | ');
/** One stat beside the found ceiling: "damage 14 (found 12)". */
export const statLine = (/** @type {string} */ stat, /** @type {number} */ mine, /** @type {number} */ found) => t('prof.maker.preview.stat', '{stat} {mine} (found {found})', { stat: statWord(stat), mine, found });
/** @type {Record<string, () => string>} */
const STAT = {
  damage: () => t('prof.maker.stat.damage', 'damage'), toHit: () => t('prof.maker.stat.toHit', 'to-hit'), armor: () => t('prof.maker.stat.armor', 'armor'),
  cond: () => t('prof.maker.stat.cond', 'condition'), weight: () => t('prof.maker.stat.weight', 'weight'), points: () => t('prof.maker.stat.points', 'points'),
  lines: () => t('prof.maker.stat.lines', 'lines'), power: () => t('prof.maker.stat.power', 'power'),
};
export const statWord = (/** @type {string} */ id) => STAT[id]?.() ?? id;
/** The machine's reading: "Heat 0.52 in the band - a Clean finish (0.71)". */
export const heatLine = (/** @type {{ heat: number, inBand: boolean, finish: string|null, p: number }} */ h) => (h.inBand
  ? t('prof.maker.work.inBand', 'Heat {heat} in the band - a {finish} finish ({p})', { heat: h.heat.toFixed(2), finish: h.finish ? finishWord(h.finish) : '-', p: h.p.toFixed(2) })
  : t('prof.maker.work.outBand', 'Heat {heat} - {side, select, under {under the band: cold} other {over the band: it burns}}', { heat: h.heat.toFixed(2), side: h.finish === 'burned' ? 'over' : 'under' }));
/** The precision dice as C2 writes them: "Flawless (p 0.91) = +1 step, grade up to Flawless". */
export const diceLine = (/** @type {{ finish: string, p: number, step: number, cap: number }} */ d) => t('prof.maker.work.dice', '{finish} (p {p}) = {step, plural, =0 {no step} one {+1 step} other {{step} steps}}, grade up to {cap}', { finish: finishWord(d.finish), p: d.p.toFixed(2), step: d.step, cap: workGradeWord(d.cap) });
/** The result card's line: "Longsword - Fine, Keen work, Flawless finish, signed Ann". */
export const resultLine = (/** @type {{ pattern: string, rung: string|null, G: number, finish: string, maker: string|null }} */ r) => t('prof.maker.result.line', '{pattern} - {rung}, {grade} work, {finish} finish{maker, select, none {} other {, signed {maker}}}',
  { pattern: r.pattern, rung: r.rung ? rungWord(r.rung) : t('prof.maker.result.noRung', 'no rung'), grade: workGradeWord(r.G), finish: finishWord(r.finish), maker: r.maker ?? 'none' });
/** A burn's line: "Burned - lost 3 Mithril Ingot; the piece is slag". */
export const burnedLine = (/** @type {{ lost: { name: string, n: number }[], slag: boolean }} */ b) => t('prof.maker.result.burned', 'Burned - lost {lost}{slag, select, yes {; the piece is slag} other {}}', { lost: b.lost.map((l) => `${l.n} ${l.name}`).join(', '), slag: b.slag ? 'yes' : 'no' });
/** A book's line: "Master's Recipe Book - 3 of 20 pages". */
export const bookLine = (/** @type {{ word: string, count: number, capacity: number }} */ b) => t('prof.maker.book.line', '{book} - {n} of {max} pages', { book: b.word, n: b.count, max: b.capacity });
/** What a re-use would spend: "Copy costs 2 paper (you hold 5)". */
export const copyLine = (/** @type {{ paper: number, held: number }} */ c) => t('prof.maker.book.copyLine', 'Copy costs {n} paper (you hold {held})', { n: c.paper, held: c.held });
/** The host has not opened the maker's door (scenes/world.js's provider lacks `craftFill`). */
export const noDoorLine = () => t('prof.maker.noDoor', 'The maker\'s door is not open on this host yet.');
export const noPatternLine = () => t('prof.maker.noPattern', 'Pick a pattern.');
export const noBooksLine = () => t('prof.maker.book.none', 'No recipe book in your pack.');
export const rankLine = (/** @type {number} */ rank) => t('prof.maker.refusal.rank', 'Your rank is short of this pattern - rank {rank} opens it.', { rank });
export const depthLine = (/** @type {number} */ depth) => t('prof.maker.depth', 'Your depth in this pattern: {depth}', { depth });
/** The refusals craftWords.js has no sentence for (the fill's shape words, a station no table knows, the books' page
 *  shapes, the book's own latch) - every code the window can meet is a sentence. */
/** @type {Record<string, () => string>} */
const MORE_REFUSAL = {
  'fill-shape': () => t('prof.maker.refusal.fillShape', 'That fill is not a map of slots to units.'),
  'fill-family': () => t('prof.maker.refusal.fillFamily', 'That pattern has no slots to fill - it is made whole.'),
  'fill-slot': () => t('prof.maker.refusal.fillSlot', 'That slot is not one of the pattern\'s.'),
  'fill-key': () => t('prof.maker.refusal.fillKey', 'That is no material the Stores know.'),
  'station-tier': () => t('prof.maker.refusal.stationTier', 'No station of that kind stands here.'),
  'station-none': () => t('prof.maker.refusal.stationNone', 'That station is gone.'),
  'station-not-spent': () => t('prof.maker.refusal.stationNotSpent', 'That station has uses left - nothing to rebuild.'),
  'station-where': () => t('prof.maker.refusal.stationWhere', 'A station is built where you stand - name the place.'),
  'book-tier': () => t('prof.maker.refusal.bookTier', 'No book of that kind is bound.'),
  'page-shape': () => t('prof.maker.refusal.pageShape', 'That page is not a recipe.'),
  'page-slot': () => t('prof.maker.refusal.pageSlot', 'That recipe names a slot its pattern has not.'),
  'page-kind': () => t('prof.maker.refusal.pageKind', 'That recipe puts a material in a slot that does not take it.'),
  'bad-recipe': () => t('prof.maker.refusal.badRecipe', 'No bench knows that pattern.'),
  'prof-busy': () => t('prof.maker.refusal.busy', 'Your hands are busy - finish the craft under way first.'),
  'no-session': () => t('prof.maker.refusal.noSession', 'The maker works online - sign in first.'),
  offline: () => t('prof.maker.refusal.offline', 'The service did not answer - the craft is kept and asked again.'),
  'no-pattern': () => t('prof.maker.noPattern', 'Pick a pattern.'),
};
export const moreRefusalWord = (/** @type {string} */ code) => MORE_REFUSAL[code]?.() ?? null;
