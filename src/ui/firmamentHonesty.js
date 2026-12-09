// @ts-check
// What the Firmament window tells a player about THEIR sky, computed from the law alone. Every function takes the law as
// its last argument so a pin can hand in a changed one and watch the sentence move: no number here is the window's own.

import * as LAW from '../net/firmament/firmamentLaw.js';
import { FIRM_NODES, SIGNS } from '../net/firmament/firmamentTree.js';
import { t } from '../systems/textManager.js';
import { statText, WEAPON, AT, schoolName } from './firmamentWords.js';

const signed = (v) => (v >= 0 ? `+${v}` : `${v}`);
const pct = (v) => t('firm.pct', '{v}%', { v: signed(v) });

// a channel feeds the cells the law's own readers move it in, so this file never restates which channel is whose
const blowCells = (L) => {
  const out = [];
  for (const skill of Object.keys(L.FAMILY_OF_SKILL)) {
    for (const group of [null, ...Object.keys(L.GROUP_KEY)]) out.push({ skill, group });
    out.push({ skill, group: null, unaware: true }, { skill, group: null, wounded: true });
  }
  return out;
};
const castCells = (L) => [[], ...L.SCHOOLS.map((s) => [s])];
const feedsBlow = (L, k, cell) => L.blowPct({ [k]: 1 }, cell) > 0;
const feedsCast = (L, k, schools) => L.castCostPct({ [k]: 1 }, schools) > 0;
const atOf = (cell) => (cell.unaware ? 'unaware' : cell.wounded ? 'wounded' : cell.group);

function capWords(k, kind, L) {
  if (kind === 'blow') return t('firm.cap.blow', 'the sky adds at most {cap}% to a blow', { cap: L.BLOW_CAP });
  if (kind === 'total') return t('firm.cap.blowTotal', 'the sky adds at most {cap}% to a blow, its conditions with it', { cap: L.BLOW_TOTAL_CAP });
  if (kind === 'cast') return t('firm.cap.cast', 'the sky takes at most {cap}% off a spell\'s price', { cap: L.CAST_COST_CAP });
  const d = L.statDef(k);
  return t('firm.cap.channel', 'the most the whole sky gives is {most}', { most: statText(k, d.max) });
}
// read off the law at every call: Speed's ceiling moves with the held list
export function capText(k, v, L = LAW) {
  const d = L.statDef(k);
  return d ? t('firm.cap.title', 'The most the whole sky gives: {most}.', { most: statText(k, v < 0 ? d.min : d.max) }) : '';
}

// a star is weighed against the sky as it stands, every cap applied, so the card says what it changes for this
// character - a held star without itself, one not held at the end of its way - not what it carries
export function cardFor(tree, key, L = LAW) {
  const n = FIRM_NODES.get(key);
  if (!n || n.kind === 'start' || !tree?.start) return [];
  const keys = tree.keys ?? [];
  let withIt;
  if (keys.includes(key)) withIt = keys;
  else {
    const path = L.pathTo(tree, key);
    if (!path.length) return [];
    withIt = [...keys, ...path];
  }
  const before = L.treeStats({ start: tree.start, keys: withIt.filter((k) => k !== key) });
  const after = L.treeStats({ start: tree.start, keys: withIt });
  const out = [];
  for (const [k, v] of Object.entries(n.stats)) {
    if (!L.statDef(k)) continue;
    const channel = (after[k] ?? 0) - (before[k] ?? 0);
    if (L.isPrice(k, v)) {
      out.push({ text: channel ? t('firm.card.full', 'For you: {what}.', { what: statText(k, channel) }) : t('firm.card.priceNone', '{what}: nothing more to pay here.', { what: statText(k, v) }), neg: true });
      continue;
    }
    let got = channel, cap = 'channel';
    const blow = blowCells(L).filter((c) => feedsBlow(L, k, c));
    const cast = castCells(L).filter((s) => feedsCast(L, k, s));
    if (blow.length) {
      let best = null;
      for (const c of blow) { const d = L.blowPct(after, c) - L.blowPct(before, c); if (best === null || d > best.d) best = { d, c }; }
      if (best.d < channel) cap = best.c.unaware || best.c.wounded ? 'total' : 'blow';
      got = Math.min(channel, best.d);
    } else if (cast.length) {
      let best = null;
      for (const s of cast) { const d = L.castCostPct(after, s) - L.castCostPct(before, s); if (best === null || d > best) best = d; }
      if (best < channel) cap = 'cast';
      got = Math.min(channel, best);
    }
    if (got >= v) out.push({ text: t('firm.card.full', 'For you: {what}.', { what: statText(k, got) }), neg: false });
    else if (got > 0) out.push({ text: t('firm.card.part', 'For you: {what} - the rest is past the cap ({cap}).', { what: statText(k, got), cap: capWords(k, cap, L) }), neg: false });
    else out.push({ text: t('firm.card.none', '{what}: already at the cap - buys nothing more ({cap}).', { what: statText(k, v), cap: capWords(k, cap, L) }), neg: true });
  }
  return out;
}

// the law refuses a whole tree that holds a keystone short of its own stars, so a refund that would leave one takes it too
export function refundCascade(tree, key, L = LAW) {
  const takes = new Set(L.refundTakes(tree, key));
  const closes = [];
  for (let guard = tree?.keys?.length ?? 0; guard > 0; guard--) {
    const rest = (tree.keys ?? []).filter((k) => !takes.has(k));
    const shallow = L.shallowKeystone(rest);
    if (!shallow) break;
    closes.push(shallow);
    for (const k of L.refundTakes({ start: tree.start, keys: rest }, shallow)) takes.add(k);
  }
  return { takes: [...takes].sort(), closes: closes.sort() };
}

// below the paid-refund Renown, unlearning the birthsign gives the whole sky back for nothing
export const respecOffered = (renown, L = LAW) => L.refundSilver(1, renown) > 0;
export const respecGold = (L = LAW) => L.FIRM_RESPEC_GOLD.toLocaleString('en-US');

export function footLines(renown, L = LAW) {
  const lines = [
    t('firm.side.budget', 'No arrangement of stars grants more than +{blow}% to a weapon\'s blow or +{spell}% to a spell, nor turns aside more than {ward}% of a blow.',
      { blow: L.BLOW_CAP, spell: L.statDef('spellPower').max, ward: -L.statDef('blowTaken').min }),
    t('firm.side.sleeps', 'The stars hold no power offline, in duels, in the Arena, in sieges, or while you mentor. In the Wrothgarian Mountains they fight its beasts, never its players.'),
  ];
  if (respecOffered(renown, L)) lines.push(t('firm.side.refundPaid', 'Each star unlearned costs {silver} silver. A new reading returns the whole sky to you for {gold} gold.', { silver: L.refundSilver(1, renown), gold: respecGold(L) }));
  else lines.push(t('firm.side.refundFree', 'Unlearning stars costs nothing until Renown {free}: unlearn your birthsign to choose the whole sky again.', { free: L.REFUND_FREE_BELOW_RENOWN }));
  return lines;
}

function keystoneNeed(tree, k, L) {
  const path = L.pathTo(tree, k.key);
  if (!path.length) return null;
  const own = L.ownStars([...(tree.keys ?? []), ...path], k);
  return { key: k.key, own, more: L.firmCostOf(path).combat + Math.max(0, L.KEYSTONE_MIN_SIGN_STARS - own) };
}
function renownFor(spent, more, L) {
  for (let r = 1; r <= L.FIRM_RENOWN_MAX; r++) if (L.starsFor(r) >= spent + more) return r;
  return null;
}
export function firstKeystoneRenown(L = LAW) {
  let best = null;
  for (const s of SIGNS) {
    for (const k of FIRM_NODES.values()) {
      if (k.kind !== 'keystone' || k.ring !== 'combat' || k.sector !== s.id) continue;
      const need = keystoneNeed({ start: `${s.id}.start`, keys: [] }, k, L);
      const r = need && renownFor(0, need.more, L);
      if (r !== null && (best === null || r < best)) best = r;
    }
  }
  return best;
}

export function ladderLines(tree, { renown, stars, craft }, L = LAW) {
  const r = Math.max(1, Math.min(L.FIRM_RENOWN_MAX, Math.trunc(Number(renown) || 1)));
  const lines = [t('firm.ladder.renown', 'Renown {renown}: {stars} Stars, {per} for each Renown level after the first.', { renown: r, stars: L.starsFor(r), per: L.STARS_PER_RENOWN })];
  lines.push(r < L.FIRM_RENOWN_MAX
    ? t('firm.ladder.next', 'Renown {next} brings {stars} Stars.', { next: r + 1, stars: L.starsFor(r + 1) })
    : t('firm.ladder.top', 'Renown {top} is the last: every Star is yours.', { top: L.FIRM_RENOWN_MAX }));
  if (!tree?.start) {
    const at = firstKeystoneRenown(L);
    lines.push(at === null
      ? t('firm.ladder.depthOnly', 'A Lodestar opens with {depth} stars of its own sign held.', { depth: L.KEYSTONE_MIN_SIGN_STARS })
      : t('firm.ladder.depth', 'A Lodestar opens with {depth} stars of its own sign held - Renown {at} at the soonest.', { depth: L.KEYSTONE_MIN_SIGN_STARS, at }));
    return lines;
  }
  let near = null;
  for (const k of FIRM_NODES.values()) {
    if (k.kind !== 'keystone' || k.ring !== 'combat' || (tree.keys ?? []).includes(k.key)) continue;
    const need = keystoneNeed(tree, k, L);
    if (need && (near === null || need.more < near.more)) near = need;
  }
  if (!near) return lines;
  const left = L.pointsLeft(tree.keys ?? [], stars, craft);
  const spent = stars - left.stars;
  const at = near.more <= left.stars ? null : renownFor(spent, near.more, L);
  const when = near.more <= left.stars ? t('firm.ladder.now', 'within your Stars now')
    : at === null ? t('firm.ladder.never', 'more than Renown {top} brings', { top: L.FIRM_RENOWN_MAX })
      : t('firm.ladder.at', 'at Renown {at}', { at });
  lines.push(t('firm.ladder.keystone', 'Nearest Lodestar, {name}: {own} of {depth} stars of its sign held; {more} more Stars, {when}.',
    { name: FIRM_NODES.get(near.key)?.name ?? near.key, own: Math.min(near.own, L.KEYSTONE_MIN_SIGN_STARS), depth: L.KEYSTONE_MIN_SIGN_STARS, more: near.more, when }));
  return lines;
}

function groupBy(items, sig) {
  const m = new Map();
  for (const it of items) { const s = sig(it); if (!m.has(s)) m.set(s, []); m.get(s).push(it); }
  return [...m.values()];
}
const weaponList = (skills, all, L) => (skills.length === Object.keys(L.FAMILY_OF_SKILL).length ? t('firm.ceiling.every', 'every weapon')
  : all ? t('firm.ceiling.others', 'every other weapon') : skills.map((s) => WEAPON[s]()).join(' / '));
const atWords = (at) => (at ? AT[at]() : '');

export function ceilingLine(signId, L = LAW) {
  const keys = [...FIRM_NODES.values()].filter((n) => n.sector === signId && n.kind !== 'start').map((n) => n.key);
  if (!keys.length) return null;
  const c = L.treeStats({ start: `${signId}.start`, keys });
  const ats = [...Object.keys(L.GROUP_KEY), 'unaware', 'wounded'];
  const rows = Object.keys(L.FAMILY_OF_SKILL).map((skill) => {
    const base = L.blowPct(c, { skill });
    const at = ats.map((a) => [a, L.blowPct(c, { skill, group: Object.hasOwn(L.GROUP_KEY, a) ? a : null, unaware: a === 'unaware', wounded: a === 'wounded' })]);
    return { skill, base, at, sig: [base, ...at.map(([, v]) => v)].join(',') };
  });
  const parts = [];
  const shown = new Set();
  const groups = groupBy(rows, (r) => r.sig).filter((g) => g[0].base !== 0 || g[0].at.some(([, v]) => v !== g[0].base))
    .sort((a, b) => Math.max(b[0].base, ...b[0].at.map(([, v]) => v)) - Math.max(a[0].base, ...a[0].at.map(([, v]) => v)));
  for (const g of groups) {
    const skills = g.map((r) => r.skill);
    const rest = Object.keys(L.FAMILY_OF_SKILL).filter((s) => !shown.has(s));
    const who = weaponList(skills, shown.size > 0 && skills.length === rest.length && skills.length > 1, L);
    for (const s of skills) shown.add(s);
    const { base, at } = g[0];
    const extras = at.filter(([, v]) => v !== base).map(([a, v]) => t('firm.ceiling.extra', '{pct} {at}', { pct: pct(v), at: atWords(a) }));
    parts.push(base !== 0
      ? [t('firm.ceiling.weapon', '{who} {pct}', { who, pct: pct(base) }), ...extras].join(', ')
      : t('firm.ceiling.weaponOnly', '{who} {extras}', { who, extras: extras.join(', ') }));
  }
  const cast = castCells(L).map((s) => [s, L.castCostPct(c, s)]);
  const price = (who, v) => (v > 0 ? t('firm.ceiling.cheaper', '{who} {v}% cheaper', { who, v }) : t('firm.ceiling.dearer', '{who} {v}% dearer', { who, v: -v }));
  if (cast.every(([, v]) => v === cast[0][1])) { if (cast[0][1] !== 0) parts.push(price(t('firm.ceiling.everySpell', 'every spell'), cast[0][1])); }
  else {
    for (const g of groupBy(cast.filter(([s, v]) => s.length && v !== 0), ([, v]) => String(v))) {
      parts.push(price(t('firm.ceiling.spells', '{schools} spells', { schools: g.map(([s]) => schoolName(s[0])).join(' / ') }), g[0][1]));
    }
  }
  return parts.length ? t('firm.ceiling.line', 'Your sign at its fullest: {parts}.', { parts: parts.join('; ') }) : null;
}

// prices aside, so a keystone's price is never mistaken for a cap; inside one sign nothing lands here (firm2_balance pins
// it), so these lines are a second sign's stars over the same channels
export function heldBackLines(tree, L = LAW) {
  if (!tree?.start) return [];
  const { gains, prices } = L.treeParts(tree);
  const c = L.treeStats(tree);
  const sum = (part, feeds) => Object.entries(part).reduce((a, [k, v]) => a + (feeds(k) ? v : 0), 0);
  const lost = [];
  const everyday = new Map();
  for (const cell of blowCells(L)) {
    const feeds = (k) => feedsBlow(L, k, cell);
    const raw = sum(gains, feeds), read = L.blowPct(c, cell) - sum(prices, feeds);
    const at = atOf(cell);
    if (!at) everyday.set(cell.skill, raw - read);
    // a foe's kind or a condition is worth a line only where it loses more than the everyday blow already does
    if (raw > read && (!at || raw - read > (everyday.get(cell.skill) ?? 0))) lost.push({ skill: cell.skill, at, raw, read });
  }
  const lines = [];
  const byWeapon = groupBy(lost, (x) => `${x.skill}|${x.raw}|${x.read}`).map((g) => ({ ...g[0], ats: g.map((x) => x.at) }));
  for (const g of groupBy(byWeapon, (x) => `${x.ats.join(',')}|${x.raw}|${x.read}`)) {
    const ats = g[0].ats.filter(Boolean).map(atWords).join(', ');
    lines.push(t('firm.held.blow', 'Your {who} blow{at}: your stars add {raw}%, {read}% counts.',
      { who: weaponList(g.map((x) => x.skill), false, L), at: ats ? ` ${ats}` : '', raw: g[0].raw, read: g[0].read }));
  }
  const spells = [];
  for (const schools of castCells(L)) {
    const feeds = (k) => feedsCast(L, k, schools);
    const raw = sum(gains, feeds), read = L.castCostPct(c, schools) - sum(prices, feeds);
    if (raw > read) spells.push({ schools, raw, read });
  }
  for (const g of groupBy(spells, (x) => `${x.raw}|${x.read}`)) {
    const named = g.filter((x) => x.schools.length).map((x) => schoolName(x.schools[0]));
    const args = { raw: g[0].raw, read: g[0].read };
    lines.push(g.length === castCells(L).length ? t('firm.held.spellAll', 'Every spell: your stars take {raw}% off the price, {read}% counts.', args)
      : named.length ? t('firm.held.spell', '{schools} spells: your stars take {raw}% off the price, {read}% counts.', { schools: named.join(' / '), ...args })
        : t('firm.held.spellMixed', 'A spell of mixed schools: your stars take {raw}% off the price, {read}% counts.', args));
  }
  return lines;
}
