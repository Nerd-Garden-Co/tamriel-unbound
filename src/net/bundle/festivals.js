// @ts-check
// BUNDLE-B3-8 (design bundle Lore Puzzles: the Ninth Lantern, the Counterfeit Manifest; Living World v2: Pilgrim's
// Lanterns, Letters Across the Bay, Coin and Cargo; PUZZLES-DESIGN.md sections 3, 5): THE THREE FESTIVALS on the
// holiday tables' days (New Life 1 Morning Star, Heart's Day 16 Sun's Dawn, the Merchants' Festival 10 Sun's Height),
// each a UTC window apart from the in-world date. The Ninth Lantern: eight temple DEVICES (fixed canon, never
// shuffled) lit in a seeded verse order from a couplet bank (3 per Divine; the bundle's line and two placeholder rows
// the content owner fills), out of order gutters, relit after a wait, the eighth in order opens the blessing, the
// merchant's bargain at a seeded lantern (both choices valid, recorded). Letters: seeded NPC letters as courier
// commissions under a daily cap. Coin and Cargo: the Toll Edict's arithmetic, three consistent manifests with
// exactly one corruption of four kinds (the seal forgery = the T3 walk), the audit recomputing every line, the
// festival faucet's cap, no stackable discounts, route repair rushes. Pure; the generator runs server-side and the
// client sees carriers and verdicts (every answer is the server's); a solo client runs it offline alone.
import { tune } from './bundleTunables.js';
import { seededStream } from './gauntlet.js';
import { HOLIDAYS, HOLIDAY_DAYS_OF_YEAR } from '../../systems/holidayTables.js';

export const festivalsOn = () => tune('contests.bundle.festival.FESTIVALS_ON') > 0;
const MIN_MS = 60_000;
const fnv = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h; };
const pick = (u, n) => Math.min(n - 1, Math.floor(u * n));
/** A seeded permutation of 0..n-1 (Fisher-Yates over mulberry32), both ends alike. */
export function seededOrder(seed, n) {
  const rng = seededStream(seed >>> 0);
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = pick(rng(), i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/** The holiday's 1-based day of the year (the tables' index trap: row = id - 1). */
export const holidayDay = (id) => HOLIDAY_DAYS_OF_YEAR[id - 1];

/** The three rows: the festival, its holiday, its puzzle, its tier. */
export const FESTIVAL_ROWS = Object.freeze([
  Object.freeze({ id: 'pilgrims_lanterns', holiday: HOLIDAYS.New_Life, dayOfYear: holidayDay(HOLIDAYS.New_Life), puzzle: 'ninth_lantern', tier: 1, reward: 'housing' }),
  Object.freeze({ id: 'letters_across_the_bay', holiday: HOLIDAYS.Hearts_Day, dayOfYear: holidayDay(HOLIDAYS.Hearts_Day), puzzle: null, tier: 1, reward: 'commission' }),
  Object.freeze({ id: 'coin_and_cargo', holiday: HOLIDAYS.Merchants_Festival, dayOfYear: holidayDay(HOLIDAYS.Merchants_Festival), puzzle: 'counterfeit_manifest', tier: 2, reward: 'title' }),
]);
export const festivalForDay = (dayOfYear) => FESTIVAL_ROWS.find((f) => f.dayOfYear === dayOfYear) ?? null;
/** A UTC window the server opens (the in-world date is shown apart; one lore day is never a real day). */
export const festivalWindow = (id, openAtMs, hours = 24) => ({ id, openAtMs, closeAtMs: openAtMs + hours * 3_600_000 });
export const windowOpen = (w, nowMs) => nowMs >= w.openAtMs && nowMs < w.closeAtMs;
/** One seed per (festival, event day, salt): the ruleset's salt keeps a client from computing the answer. */
export const festivalSeed = (id, eventDay, salt) => fnv(`${id}:${eventDay}:${salt}`);

// ── the Ninth Lantern ──
/** The eight temple devices, canon, never shuffled; the verse's answer order is per seed. */
export const DEVICES = Object.freeze([
  Object.freeze({ divine: 'kynareth', temple: 'Temple of Kynareth' }), Object.freeze({ divine: 'zenithar', temple: "Resolution of Z'en" }),
  Object.freeze({ divine: 'mara', temple: 'Benevolence of Mara' }), Object.freeze({ divine: 'akatosh', temple: 'Akatosh Chantry' }),
  Object.freeze({ divine: 'arkay', temple: 'Order of Arkay' }), Object.freeze({ divine: 'stendarr', temple: 'Temple of Stendarr' }),
  Object.freeze({ divine: 'julianos', temple: 'School of Julianos' }), Object.freeze({ divine: 'dibella', temple: 'House of Dibella' }),
]);
/** The couplet bank: three rows per Divine, the bundle's verse line first, two rows the content owner fills (Q16). */
export const COUPLET_BANK = Object.freeze({
  kynareth: Object.freeze(['Light first for the wind that fills the sail and the breath that fills the lung.', null, null]),
  zenithar: Object.freeze(['Then for the honest coin and the callused palm.', null, null]),
  mara: Object.freeze(['Then for the hearth kept warm and the vow kept whole.', null, null]),
  akatosh: Object.freeze(['Then for the one who counts the hours and whose wings are the sun.', null, null]),
  arkay: Object.freeze(['Then for the hands that wash the dead and bless the cradle.', null, null]),
  stendarr: Object.freeze(['Then for the mercy that spares the beaten foe.', null, null]),
  julianos: Object.freeze(["Then for the mind that measures and the ledger's truth.", null, null]),
  dibella: Object.freeze(['Last for her who makes the plain face lovely.', null, null]),
});
/** The verse for a seed: the order of the eight Divines and the couplet row each (a placeholder row answers the bundle's line until filled). */
export function verseOf(seed) {
  const order = seededOrder(seed ^ fnv('verse'), DEVICES.length).map((i) => DEVICES[i].divine);
  const rng = seededStream((seed ^ fnv('couplets')) >>> 0);
  const lines = order.map((d) => { const row = pick(rng(), tune('contests.bundle.festival.COUPLETS_PER_DIVINE')); const bank = COUPLET_BANK[d]; return { divine: d, row, text: bank[row] ?? bank[0], placeholder: bank[row] == null }; });
  return { order, lines, merchantAt: pick(seededStream((seed ^ fnv('merchant')) >>> 0)(), DEVICES.length) };
}
/** @typedef {{ order: readonly string[], lit: string[], gutteredUntil: Map<string, number>, blessed: boolean, blessingFailedAt: number|null, choices: Map<string, string> }} LanternRoad */
/** @returns {LanternRoad} */
export const newLanternRoad = (seed) => ({ order: verseOf(seed).order, lit: [], gutteredUntil: new Map(), blessed: false, blessingFailedAt: null, choices: new Map() });
/** LIGHT a lantern: in the verse's order it stays lit (the eighth opens the blessing); out of order it gutters for RELIGHT_WAIT_S; a guttered lantern cannot be lit before then. */
export function lightLantern(road, divine, nowMs) {
  if (!DEVICES.some((d) => d.divine === divine)) return 'no_such_lantern';
  if (road.lit.includes(divine)) return 'already_lit';
  const until = road.gutteredUntil.get(divine);
  if (until != null && nowMs < until) return 'guttered';
  if (road.order[road.lit.length] !== divine) { road.gutteredUntil.set(divine, nowMs + tune('contests.bundle.festival.RELIGHT_WAIT_S') * 1000); return 'gutters'; }
  road.lit.push(divine);
  road.gutteredUntil.delete(divine);
  if (road.lit.length === tune('contests.bundle.festival.LANTERNS')) { road.blessed = true; return 'blessing'; }
  return 'lit';
}
/** THE BARGAIN at the merchant's lantern, once per account, after the blessing: accept = the eighth lamp's light handed over (the road's blessing fails for all until relit, the Bargain Lantern, the chronicle names you); decline by the handout's formula = the Pilgrim's Lantern. */
export function bargain(road, account, choice, nowMs) {
  if (!road.blessed || road.choices.has(account)) return null;
  if (choice === 'accept') { road.choices.set(account, choice); road.blessed = false; road.blessingFailedAt = nowMs; road.lit.pop(); return { reward: 'bargain_lantern', roadBlessingFailed: true, chronicle: account }; }
  if (choice === 'decline') { road.choices.set(account, choice); return { reward: 'pilgrims_lantern', roadBlessingFailed: false, chronicle: null }; }
  return null;
}
/** The declined formula on the handout. */
export const DECLINE_FORMULA = 'keep your lamp, keep your dog';
/** Festival escort contracts (Living World: safe-road escorts): one per road leg, ESCORT_PAY each from the festival faucet. */
export const escortRows = (seed, legs) => legs.map((leg, i) => ({ kind: 'escort', festival: 'pilgrims_lanterns', leg, reward: tune('contests.bundle.festival.ESCORT_PAY'), id: `esc:${(seed ^ fnv(`leg:${i}`)) >>> 0}` }));

// ── Letters Across the Bay ──
export const TOWNS = Object.freeze(['Daggerfall', 'Wayrest', 'Sentinel', 'Anticlere', 'Alcaire', 'Glenpoint']);
export const SEALS = Object.freeze(['candle', 'dragon', 'flame', 'rose', 'plain']);
/** The day's letters: n seeded (from, to, seal) rows, never a letter to its own town. */
export function lettersOf(seed, n) {
  const rng = seededStream((seed ^ fnv('letters')) >>> 0);
  const out = [];
  for (let i = 0; i < n; i++) {
    const from = TOWNS[pick(rng(), TOWNS.length)];
    let to = TOWNS[pick(rng(), TOWNS.length)];
    if (to === from) to = TOWNS[(TOWNS.indexOf(from) + 1) % TOWNS.length];
    out.push({ id: `letter:${i}`, from, to, seal: SEALS[pick(rng(), SEALS.length)] });
  }
  return out;
}
/** @typedef {{ delivered: Set<string>, perDay: Map<string, number> }} LetterBook */
/** @returns {LetterBook} */
export const newLetterBook = () => ({ delivered: new Set(), perDay: new Map() });
/** DELIVER once, at the letter's town with its seal unbroken, under LETTERS_PER_DAY per account; the pay is LETTER_PAY from the festival faucet. */
export function deliverLetter(book, letter, { account, at, sealOk, dayId }) {
  if (book.delivered.has(letter.id)) return { ok: false, why: 'delivered' };
  if (at !== letter.to) return { ok: false, why: 'wrong_town' };
  if (!sealOk) return { ok: false, why: 'seal_broken' };
  const key = `${account}|${dayId}`;
  const n = book.perDay.get(key) ?? 0;
  if (n >= tune('contests.bundle.festival.LETTERS_PER_DAY')) return { ok: false, why: 'daily_cap' };
  book.delivered.add(letter.id);
  book.perDay.set(key, n + 1);
  return { ok: true, pay: tune('contests.bundle.festival.LETTER_PAY') };
}

// ── Coin and Cargo: the Toll Edict of the Bay ──
export const TOLLHOUSES = Object.freeze({ sentinel_gate: 'candle', daggerfall_gate: 'dragon', anticlere: 'flame', wayrest_gate: 'rose', alcaire_crossing: 'plain' });
export const ROUTES = Object.freeze([
  Object.freeze({ id: 'sentinel-daggerfall', from: 'Sentinel', to: 'Daggerfall', leagues: 24, houses: Object.freeze(['sentinel_gate', 'daggerfall_gate']) }),
  Object.freeze({ id: 'daggerfall-wayrest', from: 'Daggerfall', to: 'Wayrest', leagues: 30, houses: Object.freeze(['daggerfall_gate', 'anticlere', 'wayrest_gate']) }),
  Object.freeze({ id: 'wayrest-sentinel', from: 'Wayrest', to: 'Sentinel', leagues: 40, houses: Object.freeze(['wayrest_gate', 'alcaire_crossing', 'sentinel_gate']) }),
]);
export const routeOf = (id) => ROUTES.find((r) => r.id === id) ?? null;
export const tollPerHouse = (value) => Math.min(Math.floor(value * tune('contests.bundle.festival.TOLL_RATE')), tune('contests.bundle.festival.TOLL_CAP'));
export const tollFor = (route, value) => route.houses.length * tollPerHouse(value);
export const payFor = (route, value, leagues = route.leagues) => leagues * tune('contests.bundle.festival.PAY_PER_LEAGUE') + Math.floor(value * tune('contests.bundle.festival.PAY_RATE'));
export const sealsFor = (route) => route.houses.map((h) => TOLLHOUSES[h]);
export const ERRORS = Object.freeze(['cap_by_habit', 'wrong_leagues', 'reversed_route', 'foreign_seal']);
/** @typedef {{ id: string, route: string, value: number, toll: number, pay: number, seals: readonly string[] }} ManifestCarrier */
/** A consistent manifest on a route. @returns {ManifestCarrier} */
export const consistentManifest = (id, route, value) => ({ id, route: route.id, value, toll: tollFor(route, value), pay: payFor(route, value), seals: Object.freeze(sealsFor(route)) });
/**
 * THE GENERATOR: three manifests over the three routes in a seeded order with seeded values (hundreds, 100..2000),
 * exactly one corrupted by one of the four errors (the seal forgery is the T3 walk; the two variants alternate by
 * the seed's parity); the answer is the server's. A cap-by-habit needs a value under the cap's break (1,000).
 */
export function generateManifests(seed) {
  const order = seededOrder(seed ^ fnv('routes'), ROUTES.length);
  const rng = seededStream((seed ^ fnv('values')) >>> 0);
  const ids = ['A', 'B', 'C'];
  const rows = order.map((ri, i) => consistentManifest(ids[i], ROUTES[ri], 100 * (1 + pick(rng(), 20))));
  const corrupt = pick(rng(), rows.length);
  const arithmetic = ERRORS.slice(0, 3);
  const error = (seed & 1) === 1 ? 'foreign_seal' : arithmetic[pick(rng(), arithmetic.length)];
  const m = rows[corrupt];
  const route = routeOf(m.route);
  let skimmed = 0;
  if (error === 'cap_by_habit') {
    const value = Math.min(m.value, 100 * (1 + pick(rng(), 9)));
    const honest = consistentManifest(m.id, route, value);
    const toll = route.houses.length * tune('contests.bundle.festival.TOLL_CAP');
    skimmed = toll - honest.toll;
    rows[corrupt] = { ...honest, toll };
  } else if (error === 'wrong_leagues') {
    const delta = 2 + pick(rng(), 8);
    const pay = payFor(route, m.value, route.leagues + delta);
    skimmed = pay - m.pay;
    rows[corrupt] = { ...m, pay };
  } else if (error === 'reversed_route') {
    rows[corrupt] = { ...m, seals: Object.freeze([...m.seals].reverse()) };
  } else {
    const onRoute = new Set(m.seals);
    const foreign = SEALS.find((s) => !onRoute.has(s)) ?? 'plain';
    const seals = [...m.seals];
    seals[pick(rng(), seals.length)] = foreign;
    rows[corrupt] = { ...m, seals: Object.freeze(seals) };
  }
  return { manifests: rows, answer: { id: rows[corrupt].id, error, skimmed, tier: error === 'foreign_seal' ? 3 : 2 } };
}
/** THE AUDIT recomputes every line: the toll, the pay, the seals' set and order against the route. */
export function auditManifest(m) {
  const route = routeOf(m.route);
  if (!route) return { consistent: false, problems: ['route'] };
  const problems = [];
  if (m.toll !== tollFor(route, m.value)) problems.push(tollPerHouse(m.value) < tune('contests.bundle.festival.TOLL_CAP') && m.toll === route.houses.length * tune('contests.bundle.festival.TOLL_CAP') ? 'cap_by_habit' : 'toll');
  if (m.pay !== payFor(route, m.value)) problems.push((m.pay - Math.floor(m.value * tune('contests.bundle.festival.PAY_RATE'))) % tune('contests.bundle.festival.PAY_PER_LEAGUE') === 0 ? 'wrong_leagues' : 'pay');
  const want = sealsFor(route);
  if (m.seals.length !== want.length || m.seals.some((s) => !want.includes(s))) problems.push('foreign_seal');
  else if (m.seals.some((s, i) => s !== want[i])) problems.push('reversed_route');
  return { consistent: problems.length === 0, problems };
}
/** The worked seed as the bundle printed it (A, B consistent; C's toll 150 on 900 g, true 135: cap by habit, 15 skimmed). */
export const WORKED_MANIFESTS = Object.freeze([
  Object.freeze({ id: 'A', route: 'sentinel-daggerfall', value: 600, toll: 60, pay: 252, seals: Object.freeze(['candle', 'dragon']) }),
  Object.freeze({ id: 'B', route: 'daggerfall-wayrest', value: 1400, toll: 150, pay: 328, seals: Object.freeze(['dragon', 'flame', 'rose']) }),
  Object.freeze({ id: 'C', route: 'wayrest-sentinel', value: 900, toll: 150, pay: 418, seals: Object.freeze(['rose', 'plain', 'candle']) }),
]);
/** ACCUSE: right = the corrupted manifest AND the error kind -> the audit bounty (under the festival faucet's cap), the title, the fence's cargo to the relief pool; wrong = the accused courier's house refuses the group's contracts and the gazette records the fence's take. */
export function accuse(answer, { manifestId, error, faucetRoom }) {
  if (manifestId === answer.id && error === answer.error) return { right: true, bounty: Math.max(0, Math.min(tune('contests.bundle.festival.AUDIT_BOUNTY'), Math.floor(faucetRoom))), title: 'auditor_of_the_bay', cargoToRelief: true };
  return { right: false, houseRefuses: manifestId, gazette: { category: 'war_losses', value: answer.skimmed, note: 'the fence collected' } };
}
/** NO STACKABLE DISCOUNTS: the best DISCOUNT_MAX of them applies. @param {readonly number[]} discounts fractions */
export function applyDiscounts(price, discounts) {
  const best = [...discounts].filter((d) => d > 0 && d < 1).sort((a, b) => b - a).slice(0, tune('contests.bundle.festival.DISCOUNT_MAX'));
  return Math.ceil(best.reduce((p, d) => p * (1 - d), price));
}
/** Route REPAIR RUSHES: a reconstruction contract per route under a REPAIR_RUSH_MIN window, seeded which routes need it. */
export function repairRushes(seed, nowMs) {
  const rng = seededStream((seed ^ fnv('rush')) >>> 0);
  return ROUTES.filter(() => rng() < 0.5).map((r) => ({ kind: 'reconstruction', festival: 'coin_and_cargo', route: r.id, opensAt: nowMs, closesAt: nowMs + tune('contests.bundle.festival.REPAIR_RUSH_MIN') * MIN_MS }));
}
/** The festival faucet's room: what the published cap still allows. */
export const festivalFaucetRoom = (spent) => Math.max(0, tune('contests.bundle.festival.FAUCET_CAP') - Math.max(0, Math.floor(spent)));
