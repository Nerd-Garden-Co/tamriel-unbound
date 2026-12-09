// @ts-check
// NAVAL-V2 6 - CREW JOBS: the data table the hosts and the expansion seam read (NAVAL-DESIGN 6.1/8). The six posts as
// they stand (shipCrew.js POST_WORTH, untouched) and four new ones - Quartermaster, Navigator, Surgeon, Sea-mage -
// each a ROW: its ring on the deck (a neighbour's post, second place - no deck grid changes), its worth kind, its four
// ranks, the least grade a hall signs it at, its fee premium, its line bank. The Grim rule: at Grim spirits no post
// counts (the one sting, the reason to pay). seam: a post's `holder` is `{ kind: 'ai' | 'account', id }`.
import { POST_WORTH, postWorth, veteranOf, crewWorth, NO_WORTH, spiritsOf, MORALE_EVENT, FIRST_MATE } from '../shipCrew.js';
import { RECRUIT_TRADES } from '../../crewHall.js';
import { t } from '../../textManager.js';

export const JOB_KEYS = Object.freeze({ mate: FIRST_MATE, bosun: 'Bosun', gunner: 'Gunner', carpenter: 'Carpenter', lookout: 'Lookout', cook: 'Cook',
  quartermaster: 'Quartermaster', navigator: 'Navigator', surgeon: 'Surgeon', seamage: 'Seamage', deckhand: 'Deckhand', bard: 'Bard' });
/** The worth kinds every host reads (an enum: a new job names one). */
export const WORTH_KINDS = Object.freeze(['reload', 'mend', 'sight', 'wear', 'way', 'hands', 'hold', 'lots', 'cone', 'travel', 'tough', 'rest', 'mage', 'plug', 'rations', 'trim', 'none']);
const ranks = (...v) => Object.freeze(v);
/** The four new jobs' worth by rank of service (VETERANCY 0..3). */
export const V2_WORTH = Object.freeze({
  Quartermaster: Object.freeze({ kind: 'hold', hold: ranks(0.1, 0.2, 0.3, 0.4), lots: ranks(0, 0, 1, 1) }),
  Navigator: Object.freeze({ kind: 'cone', cone: ranks(30, 25, 20, 15), travel: ranks(0.05, 0.1, 0.15, 0.2) }),
  Surgeon: Object.freeze({ kind: 'tough', tough: ranks(0.9, 0.8, 0.7, 0.6), rest: ranks(0.25, 0.5, 0.75, 0.75) }),
  Seamage: Object.freeze({ kind: 'mage', mage: ranks(1, 2, 3, 4) }),
});
/** The journey's hand's no-go cone with no Navigator (seaHelm.js SEA_HELM.noGoFore). */
export const CONE_DEFAULT = 35;
/** The Cook's second worth: the rations last this much longer per rank; the Bosun's: sail-state changes quicker. */
export const COOK_RATIONS_PER_RANK = 1.1;
export const BOSUN_TRIM_QUICKER = 0.2;
/** Where each new post stands: a neighbour's ring (crewLife.js ROLE_POSTS), the place after the neighbour. */
export const JOB_POSTS = Object.freeze({
  Quartermaster: Object.freeze({ ring: 'Carpenter', place: 1 }),
  Navigator: Object.freeze({ ring: FIRST_MATE, place: 1 }),
  Surgeon: Object.freeze({ ring: 'Cook', place: 1 }),
  Seamage: Object.freeze({ ring: FIRST_MATE, place: 2 }),
});
/** The four trades a v2 hall offers beside RECRUIT_TRADES (the Sea-mage only where a Mages Guild stands). */
export const V2_TRADES = Object.freeze({
  Quartermaster: Object.freeze({ premium: 1.3, least: 1, weight: 1 }),
  Navigator: Object.freeze({ premium: 1.2, least: 1, weight: 1 }),
  Surgeon: Object.freeze({ premium: 1.4, least: 2, weight: 1 }),
  Seamage: Object.freeze({ premium: 1.8, least: 2, weight: 0.5, mages: true }),
});
/** The job rows, in roster order; a new job is one more row. */
export const JOBS = Object.freeze([
  job(FIRST_MATE, 'hands', () => t('naval.v2.job.firstMate', 'First Mate')),
  job('Bosun', 'way', () => t('naval.v2.job.bosun', 'Bosun')),
  job('Gunner', 'reload', () => t('naval.v2.job.gunner', 'Master of Engines')),
  job('Carpenter', 'mend', () => t('naval.v2.job.carpenter', 'Carpenter')),
  job('Lookout', 'sight', () => t('naval.v2.job.lookout', 'Lookout')),
  job('Cook', 'wear', () => t('naval.v2.job.cook', 'Cook')),
  job('Quartermaster', 'hold', () => t('naval.v2.job.quartermaster', 'Quartermaster')),
  job('Navigator', 'cone', () => t('naval.v2.job.navigator', 'Navigator')),
  job('Surgeon', 'tough', () => t('naval.v2.job.surgeon', 'Surgeon')),
  job('Seamage', 'mage', () => t('naval.v2.job.seamage', 'Sea-mage')),
  job('Deckhand', 'none', () => t('naval.v2.job.deckhand', 'Deckhand')),
  job('Bard', 'none', () => t('naval.v2.job.bard', 'Bard')),
]);
function job(key, kind, label) {
  const trade = RECRUIT_TRADES[key] ?? V2_TRADES[key] ?? null;
  return Object.freeze({ key, kind, least: trade?.least ?? 0, premium: trade?.premium ?? 1, post: JOB_POSTS[key] ?? null, get label() { return label(); } });
}
export const jobOf = (key) => JOBS.find((j) => j.key === key) ?? null;
export const JOB_ROLES = Object.freeze(JOBS.filter((j) => j.key !== 'Bard').map((j) => j.key));
/** The trades a hall draws from: the six as pinned, plus v2's four when on (`mages` false drops the Sea-mage). */
export function recruitTradesOf(on, mages = false) {
  if (!on) return RECRUIT_TRADES;
  const out = { ...RECRUIT_TRADES };
  for (const [k, v] of Object.entries(V2_TRADES)) if (!(/** @type {any} */ (v)).mages || mages) out[k] = Object.freeze({ premium: v.premium, least: v.least, weight: v.weight });
  return Object.freeze(out);
}
/** A post's worth at a rank: the six as shipCrew.js answers, the four new ones their own row (0 for none). */
export function worthOf(key, tier) {
  const tr = Math.max(0, Math.min(3, tier | 0));
  const v = V2_WORTH[key];
  if (v) return v[v.kind][tr];
  return POST_WORTH[key] ? postWorth(key, tier) : 0;
}
/** Spirits at Grim: no post counts. */
export const grim = (morale) => spiritsOf(morale).key === 'grim';
/**
 * Her posts over JOBS: each job's best holder aboard (not `away`), the first where two stand level; empty at Grim
 * when `on`. Off, exactly shipCrew.js postsOf (the pins' world).
 */
export function postsOfV2(hands, { away = null, morale = 50, on = true } = {}) {
  /** @type {Record<string, { name: string, tier: number, label: string, holder: { kind: string, id: string|null } }>} */
  const out = {};
  if (on && grim(morale)) return out;
  for (const h of hands ?? []) {
    if (!h || away?.has(h.name)) continue;
    const known = on ? (POST_WORTH[h.role] || V2_WORTH[h.role]) : POST_WORTH[h.role];
    if (!known) continue;
    const v = veteranOf(h);
    if (!out[h.role] || v.tier > out[h.role].tier) out[h.role] = { name: h.name, tier: v.tier, label: v.label, holder: h.holder ?? { kind: 'ai', id: null } };
  }
  return out;
}
/** Every worth's identity: what a boat with no crew reads. */
export const NO_WORTH_V2 = Object.freeze({ ...NO_WORTH, hold: 1, lots: 0, cone: CONE_DEFAULT, travel: 1, tough: 1, rest: 1, mage: 0, plug: 1, rations: 1, trim: 1 });
/**
 * What her posts are worth as every host reads them - the six kinds of crewWorth and the new ones: `hold` (her hold
 * times), `lots` (more lots from a prize), `cone` (the no-go cone, degrees), `travel` (sea travel's time times), `tough`
 * (the men a blow takes times), `rest` (a knocked hand's rest times), `mage` (the Sea-mage's rank, 0 none), `plug`
 * (leaks plugged times - the Carpenter's), `rations` (a ration lasts times - the Cook's), `trim` (sail changes take times).
 * Off: crewWorth's six with the new ones at identity.
 */
export function crewWorthV2(hands, { away = null, morale = 50, on = true } = {}) {
  if (!on) return { ...crewWorth(hands, away), hold: 1, lots: 0, cone: CONE_DEFAULT, travel: 1, tough: 1, rest: 1, mage: 0, plug: 1, rations: 1, trim: 1 };
  const posts = postsOfV2(hands, { away, morale, on });
  const tier = (k) => (posts[k] ? posts[k].tier : -1);
  const w = (k) => (posts[k] ? worthOf(k, posts[k].tier) : 0);
  const r4 = (x) => Math.round(x * 10000) / 10000;
  const mend = 1 + w('Carpenter');
  return {
    reload: r4(1 - w('Gunner')), mend: r4(mend), sight: r4(1 + w('Lookout')), wear: r4(1 + w('Cook')), way: r4(1 + w('Bosun')), hands: w(FIRST_MATE),
    hold: r4(1 + w('Quartermaster')), lots: posts.Quartermaster ? V2_WORTH.Quartermaster.lots[tier('Quartermaster')] : 0,
    cone: posts.Navigator ? V2_WORTH.Navigator.cone[tier('Navigator')] : CONE_DEFAULT,
    travel: posts.Navigator ? r4(1 - V2_WORTH.Navigator.travel[tier('Navigator')]) : 1,
    tough: posts.Surgeon ? V2_WORTH.Surgeon.tough[tier('Surgeon')] : 1,
    rest: posts.Surgeon ? r4(1 - V2_WORTH.Surgeon.rest[tier('Surgeon')]) : 1,
    mage: posts.Seamage ? V2_WORTH.Seamage.mage[tier('Seamage')] : 0,
    plug: r4(mend), rations: posts.Cook ? r4(COOK_RATIONS_PER_RANK ** (tier('Cook') + 1)) : 1,
    trim: posts.Bosun ? r4(1 - BOSUN_TRIM_QUICKER) : 1,
    posts,
  };
}
/** The Surgeon's rule: a hand of mine down on her deck is knocked, not lost, while a Surgeon stands. */
export const handFallEvent = (worth) => (worth?.posts?.Surgeon ? MORALE_EVENT.knocked : MORALE_EVENT.handLost);
/** A hand released: nothing in port; at sea the crew feels a hand lost (he is put ashore at the next port). */
export const dismissEvent = (atSea, on = true) => (on && atSea ? MORALE_EVENT.handLost : 0);
/** The halls' race draws by the hall's waters: High Rock, Hammerfell, a freeport. */
export const HALL_RACES = Object.freeze({
  highRock: Object.freeze([['Breton', 70], ['Redguard', 20], ['Nord', 5], ['Orc', 5]]),
  hammerfell: Object.freeze([['Redguard', 75], ['Breton', 15], ['Khajiit', 5], ['Argonian', 5]]),
  freeport: Object.freeze([['Breton', 40], ['Redguard', 35], ['Nord', 10], ['Khajiit', 5], ['Dunmer', 5], ['WoodElf', 5]]),
});
/** A recruit's race off a draw in [0,1) at a hall of `kind` (highRock for a kind the table lacks). */
export function raceOf(r, kind) {
  const table = HALL_RACES[kind] ?? HALL_RACES.highRock;
  const total = table.reduce((n, [, w]) => n + w, 0);
  let x = Math.max(0, Math.min(0.999999, r)) * total;
  for (const [race, w] of table) { x -= w; if (x < 0) return race; }
  return table[table.length - 1][0];
}
/** The hall kind of a region's waters: Sentinel's Hammerfell, the Bay's High Rock, past the Veil a freeport. */
export const hallKindOf = ({ hammerfell = false, freeport = false } = {}) => (freeport ? 'freeport' : hammerfell ? 'hammerfell' : 'highRock');
