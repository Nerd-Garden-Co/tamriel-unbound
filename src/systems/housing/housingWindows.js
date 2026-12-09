// @ts-check
// THE PLOT WINDOW AND THE PLACING WINDOW AS PURE MODELS - what the
// town stead's board and the placing ghost say, built from the service's answers and the laws alone, so the DOM
// (ui/housing/housingWindowDom.js) and the Rust twin (tuo-ui-game housing) draw one model. Every press the windows
// offer is named here as an act the host routes (`housing:<act>:<arg>`); nothing here asks a server.
import { t } from '../textManager.js';
import { HOUSING_TUNABLES as T } from './housingTunables.js';
import { HOUSING_TEXT as X } from './housingText.js';
import { FREE_KINDS, HOUSE_KINDS, deedPriceOf, houseKindOk, houseClassOk, kindClassOk } from './housingKinds.js';
import { PLACE_RULES, placeGhost } from './placeLaw.js';
import { plotDepositOf, plotUpkeepPerDay, PLOT_STATE } from '../marches/plotLaw.js';

export const HOUSING_WINDOW_TEXT = Object.freeze({
  steadTitle: (town) => t('housing.win.stead.title', 'Town stead - {town}', { town }),
  steadOff: () => t('housing.win.stead.off', 'Housing is closed on this realm.'),
  steadNone: () => t('housing.win.stead.none', 'No stead is laid out here.'),
  steadFree: () => t('housing.win.stead.free', 'Plots to claim'),
  steadMine: () => t('housing.win.stead.mine', 'My plots'),
  steadNoMine: () => t('housing.win.stead.noMine', 'You hold no plot here.'),
  plotRow: (size, slot) => t('housing.win.plot.row', '{size} plot {slot}', { size, slot }),
  plotBond: (gold, upkeep) => t('housing.win.plot.bond', 'Bond {gold} gold; {upkeep} a day', { gold, upkeep }),
  plotMine: (state, days) => t('housing.win.plot.mine', '{state} - paid {days} days ahead', { state, days }),
  plotState: (s) => ({ available: t('housing.win.plot.state.available', 'Free'), active: t('housing.win.plot.state.active', 'Held'), delinquent: t('housing.win.plot.state.delinquent', 'Upkeep owed'), grace: t('housing.win.plot.state.grace', 'Notice to quit'), reclaimable: t('housing.win.plot.state.reclaimable', 'To be reclaimed') })[s] ?? s,
  size: (s) => ({ player: t('housing.win.size.player', 'Homestead'), guild: t('housing.win.size.guild', 'Guild') })[s] ?? s,
  caps: (houses, max) => t('housing.win.caps', 'Houses {houses} of {max}', { houses, max }),
  purse: (gold) => t('housing.win.purse', '{gold} gold owed to you', { gold }),
  act: (a) => ({ claim: t('housing.win.act.claim', 'Claim'), pay: t('housing.win.act.pay', 'Pay upkeep'), release: t('housing.win.act.release', 'Give up'), collect: t('housing.win.act.collect', 'Collect'), place: t('housing.win.act.place', 'Place'), nudge: t('housing.win.act.nudge', 'Nudge'), demolish: t('housing.win.act.demolish', 'Demolish'), salvage: t('housing.win.act.salvage', 'Salvage'), coffer: t('housing.win.act.coffer', 'Pay'), expand: t('housing.win.act.expand', 'Expand'), level: t('housing.win.act.level', 'Set'), add: t('housing.win.act.add', 'Add'), remove: t('housing.win.act.remove', 'Remove'), offer: t('housing.win.act.offer', 'Offer'), take: t('housing.win.act.take', 'Take'), renew: t('housing.win.act.renew', 'Renew'), notice: t('housing.win.act.notice', 'Give notice'), touch: t('housing.win.act.touch', 'Visit'), close: t('housing.win.act.close', 'Close'), build: t('housing.win.act.build', 'Built'), unbuild: t('housing.win.act.unbuild', 'Taken down'), 'servant-hire': t('housing.win.act.servantHire', 'Hired'), 'servant-fetch': t('housing.win.act.servantFetch', 'Fetched'), 'servant-dismiss': t('housing.win.act.servantDismiss', 'Dismissed') })[a] ?? a,
  placeTitle: (kind) => t('housing.win.place.title', 'Placing: {kind}', { kind }),
  placeDeed: (gold) => t('housing.win.place.deed', 'Deed of kind: {gold} gold', { gold }),
  placeOk: () => t('housing.win.place.ok', 'The ground takes it.'),
  placeKinds: () => t('housing.win.place.kinds', 'What to place'),
  placeRules: () => t('housing.win.place.rules', 'The ground'),
  placed: (kind, left) => t('housing.win.placed', 'Your {kind} stands; {left} minutes to nudge it.', { kind, left }),
  rule: (r) => ({
    account: t('housing.win.rule.account', 'A registered account'), held: t('housing.win.rule.held', 'Not held'), kind: t('housing.win.rule.kind', 'A known building'), class: t('housing.win.rule.class', 'A shell of its size'),
    tenure: t('housing.win.rule.tenure', 'Placed in the open'), guild: t('housing.win.rule.guild', 'The right hand'), deed: t('housing.win.rule.deed', 'The deed of kind'), wilderness: t('housing.win.rule.wilderness', 'Open country'),
    water: t('housing.win.rule.water', 'Dry ground'), core: t('housing.win.rule.core', 'Off the march heart'), cityPx: t('housing.win.rule.cityPx', 'Clear of the city'), sitePx: t('housing.win.rule.sitePx', 'Clear of settlements'),
    road: t('housing.win.rule.road', 'Clear of the road'), struct: t('housing.win.rule.struct', 'Clear of other houses'), keep: t('housing.win.rule.keep', 'Clear of keeps'), site: t('housing.win.rule.site', 'Clear of sites'),
    rise: t('housing.win.rule.rise', 'Level enough'), shore: t('housing.win.rule.shore', 'Off the wet shore'), pixelFull: t('housing.win.rule.pixelFull', 'Room in this country'), pixelKeeps: t('housing.win.rule.pixelKeeps', 'No keep here yet'),
    towers: t('housing.win.rule.towers', 'Your tower'), keeps: t('housing.win.rule.keeps', 'The guild\'s keep'), lockout: t('housing.win.rule.lockout', 'The tool unlocked'), perDay: t('housing.win.rule.perDay', 'Placings today'),
    replaceHold: t('housing.win.rule.replaceHold', 'No prior owner\'s hold'), collapseHold: t('housing.win.rule.collapseHold', 'The ground settled'),
  })[r] ?? r,
});
const W = HOUSING_WINDOW_TEXT;
/** A press's parts ride a `:`-joined action, so a part with its own colon (`deed:7:300`, `guild:<id>`, a hotspot's
 *  `hall:bed:0`, a catalogue piece's `house:bed-41000`) is written with tildes and read back - no id, handle, account or
 *  catalogue key carries a tilde. */
export const encodeArg = (s) => String(s ?? '').replaceAll(':', '~');
export const decodeArg = (s) => String(s ?? '').replaceAll('~', ':');
/** `housing:<verb>:<part>:...` - the action the host's `press` reads. */
export const housingAction = (verb, ...parts) => ['housing', verb, ...parts.map(encodeArg)].join(':');

/** The acts a held plot offers its owner: upkeep while the ring runs, giving up while it may be given up. */
export const plotActsOf = (state) => [...(['active', 'delinquent', 'grace', 'reclaimable'].includes(state) ? ['pay'] : []), ...(['active', 'delinquent', 'grace'].includes(state) ? ['release'] : [])];

/**
 * THE PLOT WINDOW: the stead's free plots with their bond, mine with their state and acts, the cap line, the purse.
 * `stead` is `/v1/housing/steads`' answer (null before it lands); `holdings` the service's counts.
 */
/** @param {any} [o] */
export function plotWindowModel({ enabled = true, town = '', stead = null, holdings = null, nowDay = 0 } = {}) {
  const title = W.steadTitle(town);
  if (!enabled) return { title, enabled: false, empty: W.steadOff(), free: [], mine: [], purse: 0, caps: '' };
  if (!stead || !Array.isArray(stead.stead) || !stead.stead.length) return { title, enabled: true, empty: W.steadNone(), free: [], mine: [], purse: 0, caps: '' };
  const slotOf = Object.fromEntries(stead.stead.map((r) => [r.id, r.slot]));
  const free = (stead.free ?? []).map((p) => ({ id: p.id, size: p.size, sizeWord: W.size(p.size), slot: slotOf[p.id] ?? 0, deposit: plotDepositOf(p.size), upkeep: plotUpkeepPerDay(p.size), row: W.plotRow(W.size(p.size), (slotOf[p.id] ?? 0) + 1), line: W.plotBond(plotDepositOf(p.size), plotUpkeepPerDay(p.size)) }));
  const mine = (stead.plots ?? []).filter((p) => p.state !== PLOT_STATE.available).map((p) => {
    const days = Math.max(0, (p.paid_through_day ?? nowDay) - nowDay);
    return { id: p.id, size: p.size, state: p.state, days, row: W.plotRow(W.size(p.size), (slotOf[p.id] ?? 0) + 1), line: W.plotMine(W.plotState(p.state), days), acts: plotActsOf(p.state) };
  });
  const houses = holdings?.houses ?? 0;
  return { title, enabled: true, empty: mine.length ? '' : W.steadNoMine(), march: stead.march, free, mine, purse: stead.purse ?? 0, caps: W.caps(houses, T['housing.cap.houses']) };
}

/** The kinds a character may place in the open, with the deed of kind's price (a guild's kinds marked). */
export const placeKindRows = () => FREE_KINDS.map((k) => ({ kind: k, word: X.kind(k), price: deedPriceOf(k), guild: HOUSE_KINDS[k].guild, classes: [...HOUSE_KINDS[k].classes] }));

/**
 * THE PLACING WINDOW: the kind chosen with its classes, the deed's price, every rule of the ghost with its word and
 * verdict (the MO2 preview - red when any refuses), and the act: `place` while the ghost stands, `nudge` / `demolish`
 * once it is placed (`placed` = the service's structure answer, `nowS` for the nudge minutes).
 */
/** @param {any} [o] */
export function placeWindowModel({ enabled = true, kind = 'cottage', cls = null, ask = null, placed = null, nowS = 0 } = {}) {
  const k = houseKindOk(kind) ? kind : 'cottage';
  const classes = HOUSE_KINDS[k].classes;
  const c = houseClassOk(cls) && kindClassOk(k, cls) ? cls : classes[0];
  const title = W.placeTitle(X.kind(k));
  if (!enabled) return { title, enabled: false, kind: k, cls: c, price: 0, kinds: [], classes: [], rules: [], ok: false, refusal: W.steadOff(), acts: [], line: '' };
  if (placed) {
    const left = Math.max(0, Math.ceil(((placed.nudge_until_s ?? nowS) - nowS) / 60));
    return { title, enabled: true, kind: k, cls: c, price: 0, kinds: [], classes: [], rules: [], ok: true, refusal: '', acts: left > 0 ? ['nudge', 'demolish'] : ['demolish'], line: W.placed(X.kind(k).toLowerCase(), left), id: placed.id ?? null };
  }
  const rows = ask ? placeGhost({ ...ask, kind: k, cls: c }) : PLACE_RULES.map((r) => [r, false]);
  const rules = rows.map(([rule, ok]) => ({ rule, ok, word: W.rule(rule) }));
  const bad = rules.find((r) => !r.ok);
  return {
    title, enabled: true, kind: k, cls: c, price: deedPriceOf(k), kinds: placeKindRows(), classes: classes.map((x) => ({ cls: x, word: X.cls(x), on: x === c })),
    rules, ok: !bad, refusal: bad ? X.refusal(`place-${bad.rule}`) : W.placeOk(), acts: bad ? [] : ['place'], line: W.placeDeed(deedPriceOf(k)),
  };
}
