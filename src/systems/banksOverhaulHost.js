// Banks Overhaul 1.7.0 (Voicea Andrei): the component half of BanksRemastered - the one bank record a save, the
// DaggerfallBankManager events it listens to (OnDepositGold / OnDepositLOC / OnBorrowLoan / OnRepayLoan), the
// CalculateMaxBankLoan override behind Roleplay & Realism's, the Update walk and the interior transition. The law
// is systems/banksOverhaul.js; this file only hands it the world .
import { registerMaxBankLoan, maxBankLoanOverride, registerBankTransactionHook, hasLoan, createBankAccounts, TRANSACTION_TYPE, BANK_REGION_COUNT } from './banking.js';
import { registerModSaveData } from './modSaveData.js';
import { MOD_SETTINGS, modSettingsGeneration } from './modSettings.js';
import { permanentSkillValue } from './skills.js';
import { raceDisplayName } from './talk/talkSession.js';
import { REGION_NAMES } from '../formats/mapsTables.js';
import {
  BANKS_OVERHAUL_VENDOR, BANK_BUILDING_TYPE, MERCANTILE_SKILL, MINUTES_PER_DAY, HUD_SECONDS, banksOverhaulOn, rulesFrom, newBankState, nowStamp,
  qualityText, maxBankLoan, bonusRate, depositDaysDue, depositMessage, onDeposit, onBorrowLoan, onRepayLoan, tick, punishBanishment, saveState,
  restoreState,
} from './banksOverhaul.js';

let _host = null;
let _state = null;
let _rules = null;
let _rulesGeneration = -1;

/** The rules as the pane has them, read again whenever a setting moves (the C# reads them at LoadSettings and on every ModSettingsChange). */
export function banksOverhaulRules() {
  const generation = modSettingsGeneration();
  if (_rules === null || generation !== _rulesGeneration) { _rules = rulesFrom(); _rulesGeneration = generation; }
  return _rules;
}
export function resetBanksOverhaulRules() { _rules = null; }
export const banksOverhaulState = () => _state;
// held: the Go lane's server mints no bank gold, so the client's minting arms stand down there whatever the ruleset says
const on = () => _host != null && !_host.held?.() && banksOverhaulOn();
const rolls = () => _host?.rolls?.() ?? Math.random();
// a place outside the realm's regions (the open sea) has no bank of its own, and every arm indexes this region's bank
const bankRegion = (regionIndex) => Number.isInteger(regionIndex) && regionIndex >= 0 && regionIndex < (_state?.banks.length ?? 0);
const NO_ACCOUNTS = createBankAccounts(BANK_REGION_COUNT);

/**
 * host: { now() -> classic minutes, regionIndex(), accounts() -> the bank accounts, regions() -> the region records
 * ({ flags, severePunishmentFlags }), level(), stats() -> { personality, luck, mercantile } (permanent values) or null,
 * inPrison(), arrested(), raceName(), say(line), rolls(), held() }.
 */
export function installBanksOverhaul(host) {
  _host = host;
  _state = newBankState(BANK_REGION_COUNT, rolls);
  const prev = maxBankLoanOverride();
  registerMaxBankLoan((level) => (on() ? maxBankLoan(banksOverhaulRules(), _state, level) : (prev?.(level) ?? undefined)));
  registerBankTransactionHook((type, result, regionIndex, { accounts }) => {
    if (!on()) return;
    const rules = banksOverhaulRules();
    if ((type === TRANSACTION_TYPE.Depositing_gold || type === TRANSACTION_TYPE.Depositing_LOC) && rules.allowDepositing) {
      const line = onDeposit(rules, _state, regionIndex, result, nowStamp(host.now()));
      if (line) host.say?.(line);
    }
    if (type === TRANSACTION_TYPE.Borrowing_loan && rules.loanRestriction) onBorrowLoan(_state, result);
    if (type === TRANSACTION_TYPE.Repaying_loan && rules.loanRestriction) onRepayLoan(_state, result, hasLoan(accounts, regionIndex));
  });
  registerModSaveData(BANKS_OVERHAUL_VENDOR, {
    newSaveData: () => saveState(newBankState(BANK_REGION_COUNT, rolls)),
    getSaveData: () => saveState(_state),
    restoreSaveData: (saved) => { _state = restoreState(saved, BANK_REGION_COUNT, rolls); },
  });
}

/** BanksRemastered.Update, once a frame: the lines it says, said. */
export function banksOverhaulFrame() {
  if (!on()) return [];
  const h = _host;
  const regionIndex = h.regionIndex();
  if (!bankRegion(regionIndex)) return [];
  const lines = tick(banksOverhaulRules(), _state, {
    regionIndex,
    accounts: h.accounts(),
    regions: h.regions(),
    now: nowStamp(h.now()),
    inPrison: !!h.inPrison?.(),
    arrested: !!h.arrested?.(),
    banished: banishedIn(regionIndex),
    stats: h.stats?.() ?? null,
  });
  for (const l of lines) h.say?.(l);
  return lines;
}

/** RegionDataRecord.SeverePunishmentFlags == 1, as the IL compares it - the Banished bit alone. */
export const banishedIn = (regionIndex) => (_host?.regions?.()?.[regionIndex]?.severePunishmentFlags ?? 0) === 1;

/** HandleTransitionToInterior: an open bank's quality, in a box. */
export function banksOverhaulEnteredBuilding({ buildingType, isOpen }) {
  if (!on() || buildingType !== BANK_BUILDING_TYPE || !isOpen) return null;
  const rules = banksOverhaulRules();
  const regionIndex = _host.regionIndex();
  // Update subscribes the handler only while AllowBankQuality and AllowDepositing both stand
  if (!rules.bankQuality || !rules.allowDepositing || !bankRegion(regionIndex)) return null;
  return qualityText(_state.banks[regionIndex].quality);
}

/** PunishBanishment's banker arm: the banker (faction 510) clicked in a region that banished you - the window pops
 *  and the race's line is said; null when the banker serves you. */
export function banksOverhaulBankerClick({ raceName = _host?.raceName?.() ?? '', inBank = true } = {}) {
  if (!on() || !banksOverhaulRules().bankBan) return null;
  const regionIndex = _host.regionIndex();
  if (!bankRegion(regionIndex)) return null;
  return punishBanishment(_state, { regionIndex, arrested: !!_host.arrested?.(), banished: banishedIn(regionIndex), inBank, bankerClicked: true, raceName }).turnedAway;
}

// the mod says its terms only on the HUD as a deposit lands; the counter keeps them in its own words, the rate as its payout line rounds it
export function banksOverhaulDepositRow(regionIndex) {
  if (!on()) return null;
  const rules = banksOverhaulRules();
  if (!rules.allowDepositing || !bankRegion(regionIndex)) return null;
  const bank = _state.banks[regionIndex];
  const rate = Math.trunc(bonusRate(rules, bank, _host.stats?.() ?? null));
  const pending = bank.depositDate !== 0 && (rules.automaticDeposit || !bank.bonusRewarded);
  const dueAt = bank.depositDate + depositDaysDue(rules) - (rules.automaticDeposit ? bank.remainedDays : 0);
  const days = pending ? Math.max(0, Math.ceil((dueAt - nowStamp(_host.now())) / MINUTES_PER_DAY)) : rules.depositDays;
  return [MOD_SETTINGS[BANKS_OVERHAUL_VENDOR].title, `${rate}%: ${depositMessage(days)}`];
}

// one named view a store: the law reads a region's name beside its flags, every frame
const regionViews = new WeakMap();
const namedRegions = (store) => {
  if (!Array.isArray(store)) return [];
  let view = regionViews.get(store);
  if (!view) {
    view = store.map((r, i) => ({ get flags() { return r?.flags ?? []; }, get severePunishmentFlags() { return r?.severePunishmentFlags ?? 0; }, name: REGION_NAMES[i] ?? '' }));
    regionViews.set(store, view);
  }
  return view;
};

export function banksOverhaulWorldHost({ entity, regionIndex, now, say, rolls: roll = Math.random, held }) {
  return {
    now,
    held,
    regionIndex,
    accounts: () => entity.bankAccounts ?? NO_ACCOUNTS,
    regions: () => namedRegions(entity.regionConditions),
    level: () => entity.level ?? 1,
    stats: () => (entity.stats ? { personality: Math.trunc(entity.stats.personality ?? 0), luck: Math.trunc(entity.stats.luck ?? 0), mercantile: Math.trunc(permanentSkillValue(entity, MERCANTILE_SKILL)) } : null),
    inPrison: () => !!entity.inPrison,
    arrested: () => !!entity.arrested,
    raceName: () => raceDisplayName(entity.race),
    say: (line) => say(line, HUD_SECONDS),
    rolls: roll,
  };
}
