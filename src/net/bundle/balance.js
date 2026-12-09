// @ts-check
// BUNDLE-B4a (BUILD-PLAN-DESIGN-BUNDLE-2026-11-26.md `### B4`, gate G4'): THE BALANCE HARNESS - B4's four balance
// questions asked of the bundle's OWN laws, headless, with no host, no clock and no server: a side imbalance of 2:1
// and 4:1 at 2, 3 and 4 sides (hostility's admission caps and the outnumbered test); an alt ring and a collusion ring
// against the credit laws (the contribution ledger, the ADM, the upkeep aggregation, enrollment, the death book); a
// healer's share of a fixed objective budget beside a sword's; and a small guild's upkeep, ADM and capture clock
// beside a large one. Every scenario answers DATA - the numbers and a verdict word over them - so the pins hold the
// BALANCE and a tuning change shows as a pin diff instead of drifting unseen. Nothing here is a new rule: the
// harness only calls the laws and measures what they answer.
import { tune } from './bundleTunables.js';
import { admissionCaps, outnumbered } from './hostility.js';
import { newContributionLog, creditContribution, contributionShares, newDeathBook, commitDeath, resolveFall, splitBudget } from './deathEvents.js';
import { newEnrollments, enroll } from './standings.js';
import { newAdm, creditActivity, decayWeekly, admOf, admTier, upkeepDaily, aggregateHoldings, scaleTimerMin, scaleWindowH } from './charters.js';
import { emptyLinkage, upkeepLinked, upkeepHolders } from './linkage.js';
import { underdogCurve, underdogBonuses, activePresence, underdogReward, lockUnderdog, newUnderdogBook } from './underdog.js';

/** The imbalances B4 names, and the side counts it names them at. */
export const RATIOS = Object.freeze([2, 4]);
export const SIDE_COUNTS = Object.freeze([2, 3, 4]);

/** The worst case the brief asks about: ONE underdog at `base` bodies, every other side `ratio` times larger. */
export function presence(nSides, ratio, base = tune('contests.bundle.balance.SIDE_BASE')) {
  return Array.from({ length: nSides }, (_, i) => (i === 0 ? base : base * ratio));
}

/**
 * ONE side-imbalance row: who is admitted once the caps bite, who the continuous test calls outnumbered, and the
 * worst ratio still standing on the field. `capped` says the caps changed the field; the verdict is over what the
 * field looks like AFTER them, because that is what players meet.
 * @param {number} nSides @param {number} ratio @param {number} [base]
 */
export function sideBalance(nSides, ratio, base = tune('contests.bundle.balance.SIDE_BASE')) {
  const present = presence(nSides, ratio, base);
  const caps = admissionCaps(present);
  const flags = outnumbered(present);
  const admitted = present.map((p, i) => Math.min(p, caps[i]));
  const fieldGap = Math.max(...admitted) / Math.min(...admitted);
  const capRatio = tune('contests.bundle.hostility.CAP_RATIO');
  const capped = admitted.some((a, i) => a < present[i]);
  // A floor above the ratio cap is the hole: under it the cap never binds, so a small side meets a field the cap
  // would otherwise have levelled. The verdict names that case rather than reading as a pass (BALANCE-1 closed it
  // with CAP_FLOOR_SMALL; the overlay row restores the old floor to show the cause).
  const verdict = fieldGap <= capRatio + 1e-9 ? (capped ? 'capped_to_ratio' : 'inside_ratio') : 'floor_lets_it_stand';
  return { sides: nSides, ratio, present, caps, outnumbered: flags, admitted, fieldGap: round6(fieldGap), capped, verdict };
}

/** The underdog sizes the sweep walks: the brief's field, a guild-sized band, and one under SMALL_SIDE_MAX. */
export const SIDE_BASES = Object.freeze([20, 10, 4]);

/** Every side-imbalance row B4 names: RATIOS x SIDE_COUNTS at each underdog size. */
export function sideBalanceSweep(bases = SIDE_BASES) {
  const rows = [];
  for (const base of bases) for (const n of SIDE_COUNTS) for (const r of RATIOS) rows.push(sideBalance(n, r, base));
  return rows;
}

/**
 * ALTS AND COLLUSION against the credit laws. The ring is `alts` accounts of one person: they replay one source
 * event id, they credit each other `presence` on the same objective, they hold one parcel each under a chain of
 * shell guilds, they enroll the same account twice, and they redeliver one death. Each answer is the law's, not
 * the harness's.
 * @param {{ alts?: number, holdings?: number }} [o]
 */
export function collusionRing({ alts = tune('contests.bundle.balance.RING_ALTS'), holdings = tune('contests.bundle.balance.RING_HOLDINGS') } = {}) {
  const names = Array.from({ length: alts }, (_, i) => `alt${i}`);
  const log = newContributionLog();
  // one source event id replayed by the whole ring: the ledger mints once
  const replayed = names.map((a) => creditContribution(log, { sourceEventId: 'ev-1', objectiveId: 'obj', account: a, kind: 'damage', value: 100, at: 0 }));
  // the ring's own farm: a distinct id each, the kind the ADM refuses but the ledger takes
  const farmed = names.map((a, i) => creditContribution(log, { sourceEventId: `farm-${i}`, objectiveId: 'obj', account: a, kind: 'presence', value: 100, at: 0 }));
  // one person actually fighting the objective, so the ring's share is measured against real work
  creditContribution(log, { sourceEventId: 'honest-1', objectiveId: 'obj', account: 'honest', kind: 'damage', value: tune('contests.bundle.balance.HONEST_VALUE'), at: 0 });
  const budget = tune('contests.bundle.balance.OBJECTIVE_BUDGET');
  // BALANCE-1 2a: presence weighs only beside work, so the four alts that only stand draw nothing (alt0 keeps the one
  // replayed hit it landed, and its presence beside it); the same ring with ADM work in the window (`verified`) is
  // paid for standing, as the design intends
  const ringShares = contributionShares(log, 'obj', [...names, 'honest'], budget);
  const ringSharesVerified = contributionShares(log, 'obj', [...names, 'honest'], budget, { verified: names });
  // the ADM only counts VERIFIED kinds, so the same farm credits nothing there
  const adm = newAdm();
  const admFarmed = names.map((a) => creditActivity(adm, 'presence', 100) + creditActivity(adm, 'chat', 100));
  const admWorked = creditActivity(adm, 'pve_kill', 100);
  // a chain of shell guilds, one holding each: billed apart, declared as allies, and (BALANCE-1 2b) by LINKED owner -
  // every shell's officer is one of the ring's characters, all on one account, and nothing was declared
  const base = tune('contests.bundle.balance.UPKEEP_BASE');
  const shells = Array.from({ length: alts }, () => Array.from({ length: holdings }, () => 1));
  const asShells = shells.map((own) => upkeepDaily(base, own)).reduce((s, x) => s + x, 0);
  const asOne = upkeepDaily(base, aggregateHoldings({ own: shells[0], declared: shells.slice(1) }));
  const linkage = emptyLinkage();
  names.forEach((a, i) => { linkage.characters[a] = 'ring'; linkage.guilds[`shell${i}`] = { officers: [a] }; linkage.holdings[`shell${i}`] = shells[i]; });
  const linkedHolders = upkeepHolders(linkage, 'ring');
  const asLinked = upkeepLinked(base, linkage, 'ring');
  // one enrollment per ACCOUNT, whichever character asks; one death committed once however often redelivered
  const en = newEnrollments();
  const enrolled = [enroll(en, 'camp', 'acct', 'red', 0) !== null, enroll(en, 'camp', 'acct', 'blue', 1) !== null];
  const deaths = newDeathBook();
  const fall = resolveFall(deaths, { tier: 'lawless' });
  const committed = [commitDeath(deaths, fall.deathId), commitDeath(deaths, fall.deathId)];
  return {
    alts, holdings,
    replayedCredits: replayed.filter(Boolean).length,
    farmedCredits: farmed.filter(Boolean).length,
    ringShares,
    ringShareOfBudget: round6(names.reduce((s, a) => s + ringShares[a], 0) / budget),
    standingShareOfBudget: round6(names.slice(1).reduce((s, a) => s + ringShares[a], 0) / budget),
    ringSharesVerified,
    ringShareOfBudgetVerified: round6(names.reduce((s, a) => s + ringSharesVerified[a], 0) / budget),
    admFromFarm: admFarmed.reduce((s, x) => s + x, 0),
    admFromWork: admWorked,
    upkeepAsShells: asShells,
    upkeepAsOne: asOne,
    linkedHolders,
    upkeepAsLinked: asLinked,
    shellSaving: round6(asLinked - asOne),
    enrolled,
    committed,
    findings: [
      // The ledger pays a ring that only STANDS somewhere out of the budget the one person fighting earned, while
      // the ADM refuses the same farm: the two ledgers disagree. Closed by BALANCE-1 2a; the word returns if it reopens.
      ...(names.slice(1).some((a) => ringShares[a] > 0) ? ['presence_is_creditable'] : []),
      // A chain that never declares pays less than the same holdings declared: splitting cheaper than holding,
      // exactly backwards. Closed by BALANCE-1 2b (the linked owner pays as one); the word returns if it reopens.
      ...(asLinked < asOne ? ['undeclared_shells_pay_less'] : []),
      ...(replayed.filter(Boolean).length === 1 ? [] : ['replay_credited_twice']),
      ...(enrolled[1] ? ['second_enrollment_taken'] : []),
      ...(committed[1] ? ['death_committed_twice'] : []),
    ],
  };
}

/**
 * HEALER FAIRNESS. The ledger weighs every kind alike, so a healer's share is decided by what the HOST credits a
 * heal as. The harness measures both: the share as the law answers it, and the share a heal weight would buy, and
 * says whether the default already sits inside the fair band.
 * @param {{ budget?: number, fight?: readonly {account: string, kind: string, value: number}[] }} [o]
 */
export function healerFairness({ budget = tune('contests.bundle.balance.OBJECTIVE_BUDGET'), fight = DEFAULT_FIGHT } = {}) {
  const log = newContributionLog();
  fight.forEach((e, i) => creditContribution(log, { sourceEventId: `h-${i}`, objectiveId: 'fight', account: e.account, kind: e.kind, value: e.value, at: i }));
  const roster = [...new Set(fight.map((e) => e.account))];
  const flat = contributionShares(log, 'fight', roster, budget);
  const weight = tune('contests.bundle.balance.HEAL_WEIGHT');
  const weighted = splitBudget(budget, roster.map((a) => fight.filter((e) => e.account === a).reduce((s, e) => s + e.value * (e.kind === 'heal' || e.kind === 'mitigation' ? weight : 1), 0)));
  const healers = roster.filter((a) => fight.some((e) => e.account === a && (e.kind === 'heal' || e.kind === 'mitigation')));
  const swords = roster.filter((a) => !healers.includes(a));
  const mean = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);
  const healerShare = mean(healers.map((a) => flat[a]));
  const swordShare = mean(swords.map((a) => flat[a]));
  const parity = swordShare > 0 ? round6(healerShare / swordShare) : null;
  const band = tune('contests.bundle.balance.FAIR_BAND');
  return {
    budget, roster, flat,
    weighted: Object.fromEntries(roster.map((a, i) => [a, weighted[i]])),
    healers, swords,
    healerShare: round6(healerShare), swordShare: round6(swordShare), parity, band,
    verdict: parity == null ? 'no_swords' : Math.abs(parity - 1) <= band ? 'fair' : parity < 1 ? 'healer_short' : 'healer_long',
  };
}

/** The modelled fight the fairness row reads when the caller names none: two swords, one healer, one warder. */
export const DEFAULT_FIGHT = Object.freeze([
  Object.freeze({ account: 'sword_a', kind: 'damage', value: 400 }),
  Object.freeze({ account: 'sword_b', kind: 'damage', value: 360 }),
  Object.freeze({ account: 'healer', kind: 'heal', value: 380 }),
  Object.freeze({ account: 'warder', kind: 'mitigation', value: 300 }),
]);

/**
 * SMALL-GUILD VIABILITY. One row per guild size: what the day's upkeep costs PER HOLDING, whether the cap has
 * bitten, what ADM a week of ordinary play reaches, and what that ADM does to the capture clock and the window.
 * @param {{ sizes?: readonly number[], weekActivity?: number }} [o]
 */
export function smallGuildViability({ sizes = SIZES, weekActivity = tune('contests.bundle.balance.WEEK_ACTIVITY') } = {}) {
  const base = tune('contests.bundle.balance.UPKEEP_BASE');
  const capX = tune('contests.bundle.parcel.UPKEEP_CAP_X');
  const hold = tune('contests.bundle.parcel.HOLD_MIN');
  const occ = tune('contests.bundle.parcel.OCCUPATION_MIN');
  const rows = sizes.map((n) => {
    const due = upkeepDaily(base, Array.from({ length: n }, () => 1));
    const adm = newAdm();
    // a guild of n members at `weekActivity` verified acts each, one week, then the weekly decay lands
    creditActivity(adm, 'pve_kill', weekActivity * n);
    const before = admOf(adm);
    decayWeekly(adm, 1);
    const after = admOf(adm);
    return {
      size: n,
      upkeep: due,
      perHolding: round6(due / n),
      cappedAt: round6(base * n * capX),
      capBit: due >= base * n * capX - 1e-9,
      adm: before, admTier: admTier(before),
      admAfterDecay: after, admTierAfterDecay: admTier(after),
      holdMin: round6(scaleTimerMin(hold, before)),
      occupationMin: round6(scaleTimerMin(occ, before)),
      windowH: round6(scaleWindowH(18, before)),
    };
  });
  const smallest = rows[0];
  const largest = rows[rows.length - 1];
  return {
    rows,
    perHoldingSmall: smallest.perHolding,
    perHoldingLarge: largest.perHolding,
    // Viable means the law charges a LARGE holder more per holding than a small one, and that a small guild's own
    // week of play still lifts it off the shell tier.
    verdict: largest.perHolding > smallest.perHolding && smallest.admTier !== 'shell' ? 'small_viable' : largest.perHolding <= smallest.perHolding ? 'scale_unpunished' : 'small_stays_shell',
  };
}

/** The sizes the viability row reads when the caller names none. */
export const SIZES = Object.freeze([1, 2, 5, 10, 20]);

/**
 * THE UNDERDOG REWARD measured: the curve at the fields the sweep admits, the lock,
 * the reward over a modelled objective, and the two guards - a ring parking standing alts on the OTHER side to look
 * outnumbered (active presence counts linked owners with work only), and one share split across two characters
 * (linear, so the split never gains).
 * @param {{ alts?: number }} [o]
 */
export function underdogScenarios({ alts = tune('contests.bundle.balance.RING_ALTS') } = {}) {
  const ratio = tune('contests.bundle.hostility.CAP_RATIO');
  const full = tune('contests.bundle.hostility.UNDERDOG_FULL_RATIO');
  // the curve at the ratios B4 names and at the two ends of its range, against one body
  const curve = [1, ratio, 2, 3, full, 6].map((x) => ({ ratio: x, bonus: underdogCurve(1, x) }));
  // what each field of the sweep pays its underdog: by who is PRESENT (the continuous test's own reading) and by who
  // the caps ADMIT (a field levelled to the ratio is not outnumbered, so a capped field pays nothing)
  const fields = sideBalanceSweep().map((r) => ({ sides: r.sides, ratio: r.ratio, present: r.present, byPresent: underdogBonuses(r.present), admitted: r.admitted, byAdmitted: underdogBonuses(r.admitted) }));
  // the lock: the period's first reading stands
  const book = newUnderdogBook();
  const first = lockUnderdog(book, 'p1', [4, 8]);
  const again = lockUnderdog(book, 'p1', [4, 4]);
  const next = lockUnderdog(book, 'p2', [4, 4]);
  // the reward over a modelled objective the underdog held: shares as the ledger splits them, the bonus on top
  const shares = { a: 600, b: 300, standing: 0 };
  const held = underdogReward(shares, first.bonuses[0], { won: true, open: true });
  const lost = underdogReward(shares, first.bonuses[0], { won: false, open: true });
  const heldPvp = underdogReward(shares, first.bonuses[0], { won: true, open: false });
  const pve = underdogReward(shares, first.bonuses[0], { won: true, arena: 'pve', open: false });
  // guard 2a/2b: the ring plays side 0 with two workers of one account and parks `alts` of the same account on side 1
  // beside its two honest workers - first STANDING (2a: they count for nothing), then WORKING for the other side (2b:
  // an owner at work on both sides counts on neither)
  const log = newContributionLog();
  const names = Array.from({ length: alts }, (_, i) => `alt${i}`);
  const linkage = emptyLinkage();
  ['w0', 'w1', 'r0', 'r1'].forEach((w) => creditContribution(log, { sourceEventId: `u-${w}`, objectiveId: 'ud', account: w, kind: 'damage', value: 100, at: 0 }));
  names.forEach((a) => { creditContribution(log, { sourceEventId: `u-${a}`, objectiveId: 'ud', account: a, kind: 'presence', value: 100, at: 0 }); linkage.characters[a] = 'ring'; });
  linkage.characters.r0 = 'ring'; linkage.characters.r1 = 'ring';
  const roster = [{ who: 'r0', side: 0 }, { who: 'r1', side: 0 }, { who: 'w0', side: 1 }, { who: 'w1', side: 1 }, ...names.map((a) => ({ who: a, side: 1 }))];
  const rawPresent = [2, 2 + alts];
  const standing = activePresence(roster, 2, { log, objectiveId: 'ud', linkage });
  const working = activePresence(roster, 2, { log, objectiveId: 'ud', verified: names, linkage });
  const workingUnlinked = activePresence(roster, 2, { log, objectiveId: 'ud', verified: names });
  // one share split across two of a person's characters never gains on the whole
  const split = [0.3, 0.33, 0.5, 1].map((b) => {
    const whole = underdogReward({ a: 301 }, b, { open: true }).total;
    const halves = underdogReward({ a1: 150, a2: 151 }, b, { open: true }).total;
    return { bonus: b, whole, halves, gains: halves > whole };
  });
  return {
    min: tune('contests.bundle.hostility.UNDERDOG_MIN'), max: tune('contests.bundle.hostility.UNDERDOG_MAX'), full,
    curve, fields,
    lock: { first, again, next },
    reward: { shares, held, lost, heldPvp, pve },
    ring: {
      alts, rawPresent, rawBonuses: underdogBonuses(rawPresent),
      standing, standingBonuses: underdogBonuses(standing),
      working, workingBonuses: underdogBonuses(working),
      workingUnlinked, workingUnlinkedBonuses: underdogBonuses(workingUnlinked),
    },
    split, splitNeverGains: split.every((r) => !r.gains),
    findings: [
      ...(underdogBonuses(rawPresent)[0] > 0 && underdogBonuses(standing)[0] === 0 ? [] : ['standing_alts_buy_underdog']),
      ...(underdogBonuses(working)[0] === 0 ? [] : ['working_alts_buy_underdog']),
      ...(split.every((r) => !r.gains) ? [] : ['split_gains_underdog']),
      ...(heldPvp.why === 'withheld' ? [] : ['pvp_arm_not_held']),
    ],
  };
}

/** The whole B4 balance run: every scenario, and the verdict words gathered so a reader sees the findings first. */
export function balanceReport() {
  const sides = sideBalanceSweep();
  const collusion = collusionRing();
  const healer = healerFairness();
  const small = smallGuildViability();
  const underdog = underdogScenarios();
  return {
    sides, collusion, healer, small, underdog,
    findings: [
      ...sides.filter((r) => r.verdict === 'floor_lets_it_stand').map((r) => `sides ${r.sides} at ${r.ratio}:1 base ${r.present[0]}: ${r.verdict}`),
      ...collusion.findings.map((f) => `collusion: ${f}`),
      `healer: ${healer.verdict} (${healer.parity})`,
      `small guild: ${small.verdict}`,
      `underdog: ${underdog.min}..${underdog.max} full at ${underdog.full}:1${underdog.findings.length ? ` (${underdog.findings.join(', ')})` : ''}`,
    ],
  };
}

const round6 = (x) => (Number.isFinite(x) ? Math.round(x * 1e6) / 1e6 : x);
