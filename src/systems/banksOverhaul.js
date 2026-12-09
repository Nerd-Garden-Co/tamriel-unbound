// Banks Overhaul 1.7.0 (Voicea Andrei), BanksRemastered + BankExpanded + BankMessageHandler off the IL
// (vendor/banks-overhaul/il/BanksOverhaul.il.txt). Every number here is a ruleset row online (manifest/server.csv).
import { modSetting, modLatchedOn } from './modSettings.js';
import { REGION_FLAGS } from './region/regionConditions.js';

export const BANKS_OVERHAUL_VENDOR = 'banks-overhaul';
export const CLASSIC_TIME_OFFSET = 518400;
export const MINUTES_PER_DAY = 1440;
export const REGION_EVENTS_PERIOD = 55500;
export const BANK_BUILDING_TYPE = 3;
export const BANKER_FACTION = 510;
export const SEVERE_PUNISHMENT_BANISHED = 1;
export const STATS_DIVISOR = 1000000;
export const MERCANTILE_SKILL = 14;
export const HUD_SECONDS = 6;
export const LOAN_VALUES = Object.freeze([10000, 15000, 20000, 25000, 30000, 35000, 40000, 45000, 50000]);
export const BONUS_RATE_OFFSETS = Object.freeze([1, 1.05, 1.095, 1.15, 1.2, 1.25, 1.3, 1.35, 1.4, 1.45, 1.5]);
export const QUALITY = Object.freeze({ UNDEFINED: -3, WORST: -2, POOR: -1, AVERAGE: 0, GOOD: 1, BEST: 2 });
export const QUALITY_ROLL = Object.freeze({ min: -2, max: 3 });
export const EVENT_FLAGS = Object.freeze({ lostWar: REGION_FLAGS.WarLost, plague: REGION_FLAGS.PlagueOngoing, famine: REGION_FLAGS.FamineOngoing, crimeWave: REGION_FLAGS.CrimeWave, warWon: REGION_FLAGS.WarWon });
export const TRANSACTION_NONE = 0;
export const TRANSACTION_OVERPAID_LOAN = 294;

export const banksOverhaulOn = () => (modLatchedOn(BANKS_OVERHAUL_VENDOR) ?? modSetting(BANKS_OVERHAUL_VENDOR, 'Enabled')) === true;

export const DEFAULT_RULES = Object.freeze({
  allowDepositing: true, bonusRate: 3, depositDays: 30, automaticDeposit: true, bankQuality: true, statsForBonus: false, bonusRateOffset: BONUS_RATE_OFFSETS[2],
  loanRestriction: true, loanMaxPerLevel: LOAN_VALUES[0], regionFactors: true, goldPercentageLost: 1, spoilsOfWar: 5, resetDatePunish: true, bankBan: true,
});

/** LoadSettings: the mod's rows read into one rule set; a choice key names its index. */
export function rulesFrom(read = (k) => modSetting(BANKS_OVERHAUL_VENDOR, k)) {
  const r = (k, d) => { const v = read(k); return v == null ? d : v; };
  return Object.freeze({
    allowDepositing: r('DepositSettings.AllowDepositing', true) === true,
    bonusRate: Number(r('DepositSettings.BonusRate', 3)),
    depositDays: Math.trunc(Number(r('DepositSettings.DepositDays', 30))),
    automaticDeposit: r('DepositSettings.AllowAutomaticDepositing', true) === true,
    bankQuality: r('DepositSettings.AllowBankQuality', true) === true,
    statsForBonus: r('DepositSettings.AllowStatsForBonus', false) === true,
    bonusRateOffset: BONUS_RATE_OFFSETS[Number(r('DepositSettings.BonusRateOffset', 2))] ?? BONUS_RATE_OFFSETS[2],
    loanRestriction: r('LoanSettings.AllowLoanRestriction', true) === true,
    loanMaxPerLevel: LOAN_VALUES[Number(r('LoanSettings.LoanMaxPerLevel', 0))] ?? LOAN_VALUES[0],
    regionFactors: r('RegionEventsSettings.AllowRegionFactors', true) === true,
    goldPercentageLost: Math.trunc(Number(r('RegionEventsSettings.GoldPercentageLost', 1))),
    spoilsOfWar: Math.trunc(Number(r('RegionEventsSettings.SpoilsOfWarPercentage', 5))),
    resetDatePunish: r('PrisonConsequencesSettings.AllowDepositDateReset', true) === true,
    bankBan: r('PrisonConsequencesSettings.AllowBankBanning', true) === true,
  });
}

export const depositDaysDue = (rules) => MINUTES_PER_DAY * rules.depositDays;
export const nowStamp = (classicMinutes) => classicMinutes + CLASSIC_TIME_OFFSET;

/** BankExpanded(): one bank a region, its quality rolled once - Random.Range(-2, 3) over the engine's roll. */
export const rollQuality = (roll) => QUALITY_ROLL.min + Math.floor(roll * (QUALITY_ROLL.max - QUALITY_ROLL.min));
export const newBank = (roll) => ({ depositDate: 0, remainedDays: 0, bonusRewarded: false, quality: rollQuality(roll) });
export const newBankState = (regionCount, rolls) => ({
  banks: Array.from({ length: regionCount }, (_, i) => newBank(rolls(i))),
  hasLoan: false, regionEventsRemainedDays: 0, lastCheckoutDate: 0, punishPrisonApplied: false, punishBanishApplied: false,
});

export const QUALITY_TEXT = Object.freeze({
  [QUALITY.WORST]: 'The walls are faded, and a few shelves with records look like they might collapse at any moment. The clerks seem bored, performing their tasks slowly and without much care.',
  [QUALITY.POOR]: 'The bank has a cold atmosphere, with old but still sturdy furniture. The clerks work without haste, double-checking documents before approving transactions.',
  [QUALITY.AVERAGE]: 'The interior is simple but well-organized. The furniture is clean, without unnecessary decorations. The clerks work efficiently but don’t seem to go out of their way for clients.',
  [QUALITY.GOOD]: 'The floor is spotless, and the furniture looks new, though without any extravagance. The clerks serve customers quickly and efficiently, with a polite but formal attitude.',
  [QUALITY.BEST]: 'The room is well-lit, and documents are meticulously organized. The clerks are quick and respectful, wasting no time on unnecessary pleasantries.',
});
export const qualityText = (q) => QUALITY_TEXT[q] ?? 'Undefined Bank Quality';

export const MESSAGE = Object.freeze({
  depositOneDay: (days) => `Bonus deposit gold in ${days} day`,
  deposit: (days) => `Bonus deposit gold in ${days} days`,
  reward: (gold, rate) => `Your Deposit Generated ${gold} Gold with ${rate}% rate`,
  failedDeposit: 'Failed Deposit',
  missedDeposit: 'You Missed The Bonus Gold',
  prison: 'Because of your actions, the bank canceled your deposit',
  banned: 'You have been banned from the bank',
});
export const depositMessage = (days) => (days === 1 ? MESSAGE.depositOneDay(days) : MESSAGE.deposit(days));
export function regionEventsBad(regionName, mask, lost) {
  let s = regionName + ' is ravaged by';
  if (mask & 1) s += ' Lost War ';
  if (mask & 2) s += ' Plague ';
  if (mask & 4) s += ' Famine ';
  if (mask & 8) s += ' Crime Waves ';
  return s + ', you lost ' + lost + ' gold';
}
export const regionEventsGood = (regionName, got) => `War won in ${regionName}, you got ${got} gold`;
export const RACE_BAN = Object.freeze({
  Breton: 'Dog? You greet me as a breton, mongrel race of Tamriel, motherless lackeys of every great empire that conquered your home land, be gone',
  Redguard: "You'll have to do better than that you dust dwelling goat herder pathetic remnant of infamous Yokuda, be gone",
  Nord: "You'll have to do better than that you pasty faced mongrel of an upstart race, back to the slave pens where you were bred",
  'Dark Elf': "You'll have to do better than that you ashen faced god cursed product of a daedra's bowels, be gone",
  'High Elf': "You'll have to do better than that you yellow faced prig inbred arogant pretender to everything that the mazken hold as your birthright, be gone",
  'Wood Elf': "You'll have to do better than that you yellow faced pointy eared monkey, be gone",
  Khajiit: 'I expected better from you, are you the one witless khajiit in all the world? Be gone',
  Argonian: "You'll have to do better than that you mud crawling sap licking jumped-up reptile, crawl back to your hole",
});
export const raceBanMessage = (raceName) => RACE_BAN[raceName] ?? 'Criminals like you belong to a cross, be gone';

/** CalculateBonusRate: the rate, plus the bank's quality (floored at 1), times the stats term. */
export function bonusRate(rules, bank, stats = null) {
  let rate = rules.bonusRate;
  if (rules.bankQuality) rate = rate + bank.quality >= 1 ? rate + bank.quality : 1;
  if (rules.statsForBonus && stats) {
    rate = Math.fround(rate * Math.fround(rules.bonusRateOffset + Math.fround(Math.imul(Math.imul(stats.personality, stats.luck), stats.mercantile) / STATS_DIVISOR)));
  }
  return rate;
}
export const bonusGold = (rate, accountGold) => Math.trunc(Math.fround(Math.fround(rate / 100) * Math.fround(accountGold)));

/** CalculateMaxBankLoan: level x the mod's choice; under the restriction a loan held anywhere makes it 0. */
export const maxBankLoan = (rules, state, level) => level * (rules.loanRestriction && state.hasLoan ? 0 : rules.loanMaxPerLevel);
export function onBorrowLoan(state, result) { if (result === TRANSACTION_NONE) state.hasLoan = true; }
export function onRepayLoan(state, result, regionStillHasLoan) {
  if (result === TRANSACTION_NONE) { if (!regionStillHasLoan) state.hasLoan = false; return; }
  if (result === TRANSACTION_OVERPAID_LOAN) state.hasLoan = false;
}

/** SetDepositTimer / AUTOSetDepositTimer: a deposit (result 0) stamps the region - automatic mode only when none stands. */
export function onDeposit(rules, state, regionIndex, result, now) {
  if (result !== TRANSACTION_NONE) return null;
  const bank = state.banks[regionIndex];
  if (rules.automaticDeposit) {
    if (bank.depositDate !== 0) return null;
    bank.depositDate = now;
    return depositMessage(rules.depositDays);
  }
  bank.depositDate = now;
  bank.bonusRewarded = false;
  return depositMessage(rules.depositDays);
}

/** RewardBonusDeposit: the manual bonus, once past the due time with gold in the account. */
export function rewardBonus(rules, state, regionIndex, account, now, stats = null) {
  const bank = state.banks[regionIndex];
  if (account.accountGold === 0) return null;
  if (now < bank.depositDate + depositDaysDue(rules)) return null;
  if (bank.bonusRewarded || bank.depositDate === 0) return null;
  const rate = bonusRate(rules, bank, stats);
  const gold = bonusGold(rate, account.accountGold);
  account.accountGold += gold;
  bank.bonusRewarded = true;
  return MESSAGE.reward(gold, Math.trunc(rate));
}

/** AUTORewardBonusDeposit: every whole period passed compounds a bonus; the remainder is carried; an empty account misses. */
export function autoRewardBonus(rules, state, regionIndex, account, now, stats = null) {
  const bank = state.banks[regionIndex];
  const due = depositDaysDue(rules);
  const dueAt = bank.depositDate + due - bank.remainedDays;
  if (now < dueAt || bank.depositDate === 0) return null;
  const passed = now - bank.depositDate + bank.remainedDays;
  const start = account.accountGold;
  let msg;
  if (start === 0) msg = MESSAGE.missedDeposit;
  else {
    const rate = bonusRate(rules, bank, stats);
    for (let i = 1; i <= Math.trunc(passed / due); i++) account.accountGold += bonusGold(rate, account.accountGold);
    msg = MESSAGE.reward(account.accountGold - start, Math.trunc(rate));
  }
  bank.depositDate = now;
  if (passed < due) { bank.depositDate = 0; return msg; }
  bank.remainedDays = passed % due;
  return msg;
}

/** WriteRegionFlags: every 55,500 classic minutes, each region with banked gold pays for its events or is paid for a war won. */
export function regionEvents(rules, state, accounts, regions, now) {
  const elapsed = now - state.lastCheckoutDate + state.regionEventsRemainedDays;
  const lines = [];
  if (elapsed < REGION_EVENTS_PERIOD) return lines;
  for (let i = 0; i < state.banks.length; i++) {
    const gold = accounts[i]?.accountGold ?? 0;
    if (gold <= 0) continue;
    const flags = regions[i]?.flags ?? [];
    const name = regions[i]?.name ?? '';
    if (flags[EVENT_FLAGS.lostWar] || flags[EVENT_FLAGS.plague] || flags[EVENT_FLAGS.famine] || flags[EVENT_FLAGS.crimeWave]) {
      const mask = (flags[EVENT_FLAGS.lostWar] ? 1 : 0) | (flags[EVENT_FLAGS.plague] ? 2 : 0) | (flags[EVENT_FLAGS.famine] ? 4 : 0) | (flags[EVENT_FLAGS.crimeWave] ? 8 : 0);
      const lost = Math.trunc(Math.imul(gold, rules.goldPercentageLost) / 100);
      accounts[i].accountGold -= lost;
      lines.push(regionEventsBad(name, mask, lost));
    }
    if (flags[EVENT_FLAGS.warWon]) {
      const got = Math.trunc(Math.imul(gold, rules.spoilsOfWar) / 100);
      accounts[i].accountGold += got;
      lines.push(regionEventsGood(name, got));
    }
  }
  state.regionEventsRemainedDays = elapsed % REGION_EVENTS_PERIOD;
  state.lastCheckoutDate = now;
  return lines;
}

/** PunishPrison: a standing stamp is cleared on the way in; the line is said on the way out. */
export function punishPrison(state, regionIndex, inPrison) {
  if (inPrison && !state.punishPrisonApplied) {
    const bank = state.banks[regionIndex];
    if (bank.depositDate === 0) return null;
    bank.depositDate = 0;
    state.punishPrisonApplied = true;
    return null;
  }
  if (!inPrison && state.punishPrisonApplied) { state.punishPrisonApplied = false; return MESSAGE.prison; }
  return null;
}

/** PunishBanishment: an arrest under a banishment clears the stamp; released, the ban is said; the banker turns a banished race away. */
export function punishBanishment(state, { regionIndex, arrested, banished, inBank = false, bankerClicked = false, raceName = '' }) {
  const out = { line: null, turnedAway: null };
  if (arrested && !state.punishBanishApplied) {
    if (banished) { state.banks[regionIndex].depositDate = 0; state.punishBanishApplied = true; }
  } else if (!arrested && state.punishBanishApplied) {
    state.punishBanishApplied = false;
    out.line = MESSAGE.banned;
  }
  if (inBank && banished && bankerClicked) out.turnedAway = raceBanMessage(raceName);
  return out;
}

/** Update: the per-frame order - the first-run banks, the region events, the prison, the banishment, the bonus, the loan cap. */
export function tick(rules, state, { regionIndex, accounts, regions, now, inPrison, arrested, banished, stats = null }) {
  const lines = [];
  if (rules.regionFactors) lines.push(...regionEvents(rules, state, accounts, regions, now));
  if (rules.resetDatePunish) { const l = punishPrison(state, regionIndex, inPrison); if (l) lines.push(l); }
  if (rules.bankBan) { const r = punishBanishment(state, { regionIndex, arrested, banished }); if (r.line) lines.push(r.line); }
  if (rules.allowDepositing) {
    const l = rules.automaticDeposit ? autoRewardBonus(rules, state, regionIndex, accounts[regionIndex], now, stats) : rewardBonus(rules, state, regionIndex, accounts[regionIndex], now, stats);
    if (l) lines.push(l);
  }
  return lines;
}

/** The save's shape (BanksRemasteredSaveData) and its restore - a missing or short array is filled with fresh banks. */
export const saveState = (state) => ({ bankstruct: state.banks.map((b) => ({ ...b })), hasLoan: state.hasLoan, regionEventsRemainedDays: state.regionEventsRemainedDays, lastCheckoutDate: state.lastCheckoutDate });
export function restoreState(saved, regionCount, rolls) {
  const fresh = newBankState(regionCount, rolls);
  if (!saved) return fresh;
  for (let i = 0; i < regionCount; i++) { const b = saved.bankstruct?.[i]; if (b) fresh.banks[i] = { depositDate: b.depositDate ?? 0, remainedDays: b.remainedDays ?? 0, bonusRewarded: !!b.bonusRewarded, quality: b.quality ?? QUALITY.AVERAGE }; }
  fresh.hasLoan = !!saved.hasLoan;
  fresh.regionEventsRemainedDays = saved.regionEventsRemainedDays ?? 0;
  fresh.lastCheckoutDate = saved.lastCheckoutDate ?? 0;
  return fresh;
}
