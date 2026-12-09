// @ts-check
// (B3-8's dressing): THE FESTIVAL CARRIERS - what a festival town shows and what an activation says, over
// festivals.js (the law) and seatFestival.js (the dressing): the Ninth Lantern's eight lanterns at their temples with
// lit / guttered / dark as the road stands (never the order - the verse is the clue), the verse as a plaque, the
// merchant at a seeded lantern with the bargain open after the blessing, the Toll Edict as a handout the books door
// reads, the audit ledger's manifest rows. The answers stay the server's; a lantern's activate asks it.
import { DEVICES, verseOf, lightLantern, bargain, DECLINE_FORMULA, ROUTES, TOLLHOUSES, festivalForDay, festivalsOn, FESTIVAL_ROWS } from '../../net/bundle/festivals.js';
import { tune } from '../../net/bundle/bundleTunables.js';

export const LANTERN_WORDS = Object.freeze({
  lit: 'The lantern burns.', gutters: 'The flame gutters and dies.', guttered: 'The wick is still warm; wait.', already_lit: 'It burns already.',
  blessing: 'The eighth flame rises - the road is blessed.', no_such_lantern: '',
  dark: 'A dark lantern hangs here.', litState: 'lit', gutteredState: 'guttered', darkState: 'dark',
});
export const MERCHANT_WORDS = Object.freeze({ offer: 'A lamp for a lamp - mine burns longer. And the dog comes with it.', accept: 'Take the bargain', decline: DECLINE_FORMULA, closed: 'The merchant waits for the eighth flame.' });
export const TOLL_EDICT_ID = 'toll-edict-of-the-bay';

/** The lantern state at each temple: the lit set and the guttered set, never the verse's order. */
export const lanternCarriers = (road, nowMs) => DEVICES.map((d) => ({
  divine: d.divine, temple: d.temple,
  state: road.lit.includes(d.divine) ? LANTERN_WORDS.litState : (road.gutteredUntil.get(d.divine) ?? 0) > nowMs ? LANTERN_WORDS.gutteredState : LANTERN_WORDS.darkState,
}));
/** A lantern's activate: the law's word and the line said. */
export function lanternActivate(road, divine, nowMs) {
  const word = lightLantern(road, divine, nowMs);
  return { word, line: LANTERN_WORDS[word] ?? '', blessed: road.blessed };
}
/** The verse plaque: the lines in the verse's order (the clue), and where the merchant stands. */
export function verseCarrier(seed) {
  const v = verseOf(seed);
  return { lines: v.lines.map((l) => l.text), placeholders: v.lines.filter((l) => l.placeholder).length, merchantAt: DEVICES[v.merchantAt].divine };
}
/** The merchant at his lantern: the offer stands after the blessing for an account that has not chosen. */
export function merchantCarrier(seed, road, account) {
  const at = DEVICES[verseOf(seed).merchantAt];
  const open = road.blessed && !road.choices.has(account);
  return { divine: at.divine, temple: at.temple, open, line: open ? MERCHANT_WORDS.offer : MERCHANT_WORDS.closed, choices: open ? [MERCHANT_WORDS.accept, MERCHANT_WORDS.decline] : [] };
}
/** The merchant's answer to a choice: the law's bargain (null when nothing was open). */
export const merchantChoose = (road, account, choice, nowMs) => bargain(road, account, choice, nowMs);
/** The Toll Edict handout as a book row the books door reads: the rates and the routes as text. */
export function tollEdictHandout() {
  const rate = Math.round(tune('contests.bundle.festival.TOLL_RATE') * 100), cap = tune('contests.bundle.festival.TOLL_CAP');
  const perLeague = tune('contests.bundle.festival.PAY_PER_LEAGUE'), payRate = Math.round(tune('contests.bundle.festival.PAY_RATE') * 100);
  const pages = [
    `THE TOLL EDICT OF THE BAY\n\nAt every tollhouse a carrier pays ${rate} in the hundred of the goods' declared value, and never more than ${cap} gold at one house.\n\nA carrier is paid ${perLeague} gold the league and ${payRate} in the hundred of the value.`,
    `THE HOUSES AND THEIR SEALS\n\n${Object.entries(TOLLHOUSES).map(([h, s]) => `${h.replace(/_/g, ' ')}: the ${s} seal`).join('\n')}`,
    `THE ROUTES\n\n${ROUTES.map((r) => `${r.from} to ${r.to}: ${r.leagues} leagues, ${r.houses.length} houses`).join('\n')}`,
  ];
  return { id: TOLL_EDICT_ID, title: 'The Toll Edict of the Bay', pages };
}
/** The audit ledger's rows: the three manifests as carried (the answer is never among them). */
export const manifestCarrierRows = (manifests) => manifests.map((m) => ({ id: m.id, route: m.route, value: m.value, toll: m.toll, pay: m.pay, seals: [...m.seals], line: `Manifest ${m.id}: ${m.route}, ${m.value} gold declared, toll ${m.toll}, pay ${m.pay}, seals ${m.seals.join(', ')}` }));
/** What a town dresses for the festival of the day: the carriers it stands (lanterns at the temples, the plaque, the merchant; the letters board; the tollhouse ledger). */
export function festivalDressing(dayOfYear) {
  if (!festivalsOn()) return null;
  const f = festivalForDay(dayOfYear);
  if (!f) return null;
  const carriers = f.id === 'pilgrims_lanterns' ? ['lanterns', 'verse_plaque', 'merchant'] : f.id === 'letters_across_the_bay' ? ['letters_board'] : ['toll_edict_handout', 'audit_ledger', 'tollhouses'];
  return { festival: f.id, puzzle: f.puzzle, tier: f.tier, carriers };
}
export const festivalDays = () => FESTIVAL_ROWS.map((f) => f.dayOfYear);
