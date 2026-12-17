// @ts-check
// THE ONE HEAL A POWER GIVES MY ENTITY (and SCHOOLS3: the one magicka gift, manaMine) - LOOT4's leech and its heals (systems/loot/lootPowers.js: Divine Grace, the Vigil,
// the Sanctified, Rage, the Histrionic's) and SERPENT-SET's Shed Skin (systems/sigil/sigilSetPowers.js). It lived in
// lootPowers.js until the serpent's set needed it, and lootPowers.js reads the blow's law out of sigilSetPowers.js - so
// it stands here, below both, and neither imports the other to reach it (an import cycle there would read the set
// powers' registries before they stood). Pure but for the fraction it carries.
//
// Not a DFU member: the port's own powers. Ledger A.

import { t } from './textManager.js';
import { REST_KIND, HEAL_SOURCE } from '../net/goWireWords.js';   // the wire's words, never a copy

// online my health and magicka are the server's and only a heal it serves raises them, so one made here would be taken
// back: it is refused, said, and spends nothing. The Go lane's foe host installs the test while its session stands.
let _refused = () => false;
let _sayRefusal = (_line) => {};
const _said = new Set();
export function refuseLocalHealsWhen(refused, say = null) {
  _refused = typeof refused === 'function' ? refused : () => false;
  _sayRefusal = typeof say === 'function' ? say : () => {};
  _said.clear();
}
export const localHealsRefused = () => _refused() === true;

// the one heal the server does serve: a finished rest. The Go lane's host installs the asker while its session stands.
let _serverRest = null;
export function serverRestWith(ask) { _serverRest = typeof ask === 'function' ? ask : null; _restHours = 0; }
export const serverRestStands = () => localHealsRefused() && _serverRest !== null;
/** A rest has ended: online, ask the server to raise my health and magicka (kind 1 short, 2 whole, 3 rested hours); offline nothing
 *  (the local heal ran). Resolves the receipt ({status, reason, ...}) or false. A served whole rest drops the hours still queued:
 *  the night they belonged to is paid. */
export function askServerRest(kind, hours = 0) {
  if (!serverRestStands()) return Promise.resolve(false);
  return Promise.resolve(_serverRest(kind, hours)).then((rc) => {
    if (rc?.status === 'APPLIED' && kind === REST_KIND_WHOLE) _restHours = 0;
    return rc ?? false;
  }, () => false);
}
// DFU's rested hours (shared.js restVitals) online: each hour is the server's at its Medical rate, asked in batches so a
// long rest stays inside the rest door's pace - every REST_HOURS_FLUSH_MS, and whatever is left when the rest ends
export const REST_KIND_WHOLE = REST_KIND.WHOLE;
export const REST_KIND_HOURS = REST_KIND.HOURS;
export const REST_HOURS_FLUSH_MS = 10_000;
export const REST_HOURS_MAX = 24;
let _restHours = 0, _restFlushedAt = 0;
/** A rested hour online with the server rest standing: queued for the next flush. Answers whether it was queued. */
export function queueRestHour() {
  if (!serverRestStands()) return false;
  _restHours += 1;
  return true;
}
/** The host's frame and the rest's end: asks the queued hours, at most REST_HOURS_MAX an ask. The server serves hours up to what
 *  a real rest could have passed since its last served rest (rest_heal.go hoursBook); a batch it refuses on the clock
 *  (COOLDOWN) goes back on the queue for the next flush, so no rested hour is lost. */
export function flushRestHours(nowMs, { force = false } = {}) {
  if (_restHours <= 0 || (!force && nowMs - _restFlushedAt < REST_HOURS_FLUSH_MS)) return;
  _restFlushedAt = nowMs;
  const hours = Math.min(REST_HOURS_MAX, _restHours);
  _restHours -= hours;
  void askServerRest(REST_KIND_HOURS, hours).then((rc) => { if (rc?.status === 'REJECTED' && rc.reason === REFUSAL.COOLDOWN) _restHours += hours; });
}
/** Tests only: the rested hours still queued. */
export const _queuedRestHours = () => _restHours;
// the other heal the server serves: a restorative potion. The host names the bottle; the answer says whether it was served.
let _serverPotion = null;
export function serverPotionWith(ask) { _serverPotion = typeof ask === 'function' ? ask : null; }
export const serverPotionStands = () => localHealsRefused() && _serverPotion !== null;
/** A restorative bottle was drunk: online, ask the server to serve it (true = served and the bottle is spent, false = refused and the bottle stays). */
export function askServerPotion(bottle) { return serverPotionStands() ? Promise.resolve(_serverPotion(bottle)) : Promise.resolve(false); }
// every other heal the game allows (ClientAction 16): the host names the sources' asker while its session stands. The
// server decides each amount from its own tables and the stored sheet (Option B), so a heal here names what was used -
// the item's uid, the law's key - never an amount: the receipt lays the pools and says the numbers.
export const HEAL = HEAL_SOURCE;
/** The guild services the server knows by key (HEAL.GUILD): a temple's free healing, the Mages Guild's recharge. */
export const GUILD_SERVICE = Object.freeze({ HEALING: 1, MAGICKA: 2 });
let _serverHeal = null;
export function serverHealWith(ask) { _serverHeal = typeof ask === 'function' ? ask : null; _queued.clear(); }
export const serverHealStands = () => localHealsRefused() && _serverHeal !== null;
/** True when a heal can be had at all: offline (done here) or online with the server's asker standing. */
export const healsServed = () => !localHealsRefused() || _serverHeal !== null;
/**
 * Ask the server for a heal now. `ask` names what was used: `itemId` (the consumable's save uid), `key` (a template, a
 * menu row, a drink row, a guild service), `count`; `health` / `magicka` ride only for the worn and power sources, whose
 * amount is still the client's (lane B's tick replaces them). Resolves the receipt's numbers ({health, healed,
 * healedMagicka, magicka, fatigue, gold, source}) when served, false when refused or with no door.
 * @param {number} source @param {{itemId?: string, key?: number, count?: number, health?: number, magicka?: number}} [ask]
 */
export function askHeal(source, ask = {}) { return askHealAnswer(source, ask).then((a) => a.served); }
/** askHeal with the refusal kept: `{served}` the receipt's numbers or false, `reason` the server's ActionReason when it refused (0 when none),
 *  `receipt` whether a refused receipt came back at all (the host said its line) or the ask was lost on the way. */
export function askHealAnswer(source, ask = {}) {
  if (!serverHealStands()) return Promise.resolve({ served: false, reason: 0, receipt: false });
  const perTick = source === HEAL.WORN || source === HEAL.POWER;   // the two sources whose amount is still the client's
  const h = perTick ? Math.max(0, Math.round(ask.health ?? 0)) : 0, m = perTick ? Math.max(0, Math.round(ask.magicka ?? 0)) : 0;
  if (perTick && h === 0 && m === 0) return Promise.resolve({ served: false, reason: 0, receipt: false });
  const word = { itemId: typeof ask.itemId === 'string' ? ask.itemId : '', key: Math.max(0, ask.key | 0), count: Math.max(0, ask.count | 0), health: h, magicka: m };
  return Promise.resolve(_serverHeal(source, word)).then((rc) => {
    if (rc && typeof rc === 'object' && rc.status === 'REJECTED') return { served: false, reason: rc.reason | 0, receipt: true };
    return { served: rc && typeof rc === 'object' ? rc : rc === true ? {} : false, reason: 0, receipt: false };
  }, () => ({ served: false, reason: 0, receipt: false }));
}
/**
 * A cast priced here that never reached the server (a scene the client owns, a local body the server does not hold):
 * the server's pool is the truth the row word follows, so the price is spent there too (HEAL.SPEND, a negative delta
 * on the daemon's pool, never a heal). Answers whether it was asked.
 */
export function askServerSpend(magicka) {
  const n = Math.max(0, Math.round(magicka));
  if (n <= 0 || !serverHealStands()) return false;
  void Promise.resolve(_serverHeal(HEAL.SPEND, { itemId: '', key: 0, count: 0, health: 0, magicka: n })).catch(() => {});
  return true;
}
/** The server's refusal words a heal can come back with (proto ActionReason); their lines are net/goHealRefusal.js's one table. */
export const REFUSAL = Object.freeze({ COOLDOWN: 3, NO_POTION: 26, NO_HEAL: 27, NO_ITEM: 28, NO_GOLD: 29, NO_STANDING: 30, NO_TRAVEL: 31 });
// a per-tick source (a worn regeneration, a power's leech) is asked in batches: fractions carried, one ask a flush
const _queued = new Map();
const FLUSH_EVERY_MS = 2000;
let _flushedAt = 0;
function queueHeal(source, health, magicka) {
  const q = _queued.get(source) ?? { health: 0, magicka: 0 };
  q.health += health; q.magicka += magicka; _queued.set(source, q);
}
/** The host's frame: asks every queued source's whole points, at most every FLUSH_EVERY_MS; and the rested hours. */
export function flushQueuedHeals(nowMs) {
  flushRestHours(nowMs);
  if (!_queued.size || nowMs - _flushedAt < FLUSH_EVERY_MS) return;
  _flushedAt = nowMs;
  for (const [source, q] of [..._queued]) {
    const h = Math.floor(q.health + 1e-9), m = Math.floor(q.magicka + 1e-9);
    if (h <= 0 && m <= 0) continue;
    q.health -= h; q.magicka -= m;
    void askHeal(source, { health: h, magicka: m });
  }
}
/**
 * THE ONE DOOR A HEAL TAKES. Offline the entity is healed here by `health` / `magicka`, never past its maximum, and true
 * answers. Online the server's asker takes the ask (`queued` batches a per-tick source) and the receipt lays the pools:
 * `onServed(rc)` hears the receipt's numbers (the site spends its item or mirrors the gold then), `onRefused(reason)` a
 * refusal with the server's reason. The refused receipt's line is the foes' host's to say (net/goHealRefusal.js, one line
 * a refusal); this door says the general line only for an ask that got no receipt back. Answers false when the server
 * cannot serve it (no asker standing): the caller keeps its item and says the refusal.
 * @param {any} entity @param {number} source
 * @param {{health?: number, magicka?: number, queued?: boolean, itemId?: string, key?: number, count?: number, onServed?: (rc: any) => void, onRefused?: (reason: number) => void}} amount
 */
export function applyHeal(entity, source, { health = 0, magicka = 0, queued = false, itemId = '', key = 0, count = 0, onServed = null, onRefused = null } = {}) {
  if (!entity) return false;
  if (!localHealsRefused()) {
    const before = { health: entity.health ?? 0, magicka: entity.magicka };
    if (health > 0) entity.health = Math.min(Number.isFinite(entity.maxHealth) ? entity.maxHealth : (entity.health ?? 0) + health, (entity.health ?? 0) + health);
    if (magicka > 0 && Number.isFinite(entity.magicka)) entity.magicka = Math.min(Number.isFinite(entity.maxMagicka) ? entity.maxMagicka : entity.magicka + magicka, entity.magicka + magicka);
    onServed?.({ offline: true, health: entity.health, healed: (entity.health ?? 0) - before.health, magicka: entity.magicka, healedMagicka: Number.isFinite(entity.magicka) ? entity.magicka - before.magicka : 0, gold: 0, fatigue: 0, source });
    return true;
  }
  if (_serverHeal === null) return false;
  if (queued) { queueHeal(source, health, magicka); return true; }
  askHealAnswer(source, { itemId, key, count, health, magicka }).then((a) => {
    if (a.served) { onServed?.(a.served); return; }
    if (!a.receipt) _sayRefusal(localHealRefusal());   // no receipt reached the host to word: the ask was lost or never served
    onRefused?.(a.reason);
  });
  return true;
}
/** The line a served heal says: the server's own numbers, as the HUD would say an offline heal's. */
export function healServedLine(rc) {
  const parts = [];
  if (rc?.healed > 0) parts.push(t('net.go.heal.health', '+{n} health', { n: rc.healed }));
  if (rc?.healedMagicka > 0) parts.push(t('net.go.heal.magicka', '+{n} magicka', { n: rc.healedMagicka }));
  if (rc?.fatigue > 0) parts.push(t('net.go.heal.fatigue', '+{n} fatigue', { n: Math.round(rc.fatigue / 64) }));
  if (!parts.length) return null;
  return t('net.go.heal.served', 'You feel better ({parts}).', { parts: parts.join(', ') });
}
/**
 * THE RECEIPT LAYS THE POOLS: the server's numbers the moment they arrive, never this side's guess. The health in whole
 * points when the receipt says it (else the percent of my maximum), the magicka after, the fatigue given to my own
 * pool, the gold the server took mirrored off my purse (`spendGold`), and the line said (`say`).
 * @param {any} me @param {any} rc @param {{spendGold?: (n: number) => void, say?: (line: string) => void, maxFatigueOf?: (e: any) => number}} [hooks]
 */
export function applyHealReceipt(me, rc, { spendGold = null, say = null, maxFatigueOf = (e) => e?.maxFatigue ?? 0 } = {}) {
  if (!me || !rc) return false;
  if (Number.isFinite(rc.health) && me.maxHealth > 0) me.health = Math.max(me.health, Math.min(me.maxHealth, rc.health));
  else if (Number.isFinite(rc.healthPct) && me.maxHealth > 0) me.health = Math.max(me.health, Math.min(me.maxHealth, Math.round(me.maxHealth * rc.healthPct / 100)));
  if (Number.isFinite(rc.magicka) && Number.isFinite(me.maxMagicka)) me.magicka = Math.max(me.magicka ?? 0, Math.min(me.maxMagicka, rc.magicka));
  if (Number.isFinite(rc.fatigue) && rc.fatigue > 0) me.fatigue = Math.min(maxFatigueOf(me), (me.fatigue ?? 0) + rc.fatigue);
  if (Number.isFinite(rc.gold) && rc.gold > 0) spendGold?.(rc.gold);
  const line = healServedLine(rc);
  if (line) say?.(line);
  return true;
}
export const localHealRefusal = () => t('net.go.heal.refused', 'The realm does not heal you that way yet.');
/** Refused now: the line said (once a session for a `kind` that comes by itself, every round or blow), and true. */
export function refuseLocalHeal(kind = null) {
  if (!localHealsRefused()) return false;
  if (kind === null || !_said.has(kind)) { if (kind !== null) _said.add(kind); _sayRefusal(localHealRefusal()); }
  return true;
}

let _healOwed = 0;   // a heal's fraction, carried to the next heal
/** Heal MY entity by `amount` - the fraction carried, never past its maximum, never a body. Answers what it healed. */
export function healMine(entity, amount) {
  if (!entity || !(entity.health > 0) || !(amount > 0)) return 0;
  if (serverHealStands()) { queueHeal(HEAL.POWER, amount, 0); return 0; }   // online the server serves it, in a batch (lane B's tick will own it)
  if (refuseLocalHeal('power')) return 0;
  const exact = amount + _healOwed;
  const whole = Math.floor(exact + 1e-9);
  _healOwed = exact - whole;
  if (whole <= 0) return 0;
  const max = Number.isFinite(entity.maxHealth) ? entity.maxHealth : entity.health + whole;
  const before = entity.health;
  entity.health = Math.min(max, entity.health + whole);
  return entity.health - before;
}

let _manaOwed = 0;   // a magicka gift's fraction, carried to the next
/** SCHOOLS3: give MY entity `amount` magicka - the fraction carried, never past its maximum. LOOT4's (lootPowers.js
 *  gainMana, moved here when the paths' riders and passives needed it too: one home, one carry). */
export function manaMine(entity, amount) {
  if (!entity || !(amount > 0) || !Number.isFinite(entity.magicka)) return;
  if (serverHealStands()) { queueHeal(HEAL.POWER, 0, amount); return; }
  if (refuseLocalHeal('magicka')) return;
  const exact = amount + _manaOwed;
  const whole = Math.floor(exact + 1e-9);
  _manaOwed = exact - whole;
  if (whole > 0) entity.magicka = Math.min(Number.isFinite(entity.maxMagicka) ? entity.maxMagicka : entity.magicka + whole, entity.magicka + whole);
}

/** Tests only: no fraction carried. */
export function _resetPlayerHealForTests() { _healOwed = 0; _manaOwed = 0; _queued.clear(); _flushedAt = 0; _serverHeal = null; _serverRest = null; _restHours = 0; _restFlushedAt = 0; }
