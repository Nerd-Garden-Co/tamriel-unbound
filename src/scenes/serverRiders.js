// @ts-check
// My riders on the Go lane, for scenes/serverFoes.js (its one host). A disease, a poison, a paralysis, a drain or a damage
// over time a server foe laid on me is the server's: its rows stand in my own activeEffects, marked `srv`, so the save
// carries them, and a cure this client makes is told to the server, which would otherwise keep draining.
import { DISEASE_DATA, isDiseasePermanent, contractedMessageRecord, fatigueDamage } from '../systems/diseases.js';
import { POISONS } from '../systems/poisons.js';
import { STAT_KEYS_ORDER, clampFatigue } from '../systems/statMods.js';
import { MOBILE_TYPES } from '../characters/mobile/mobileTypes.js';
import { ownMinutes, MINUTES_PER_DAY } from '../systems/worldTick.js';
import { localizedText } from '../systems/textManager.js';
import { surfacePlayer, setDeathListener } from '../characters/playerEntity.js';
import { CAST_REASON, CURE_KIND, CURE_SOURCE, ACTION_RETRY_BASE_MS, ACTION_RETRY_MAX_MS, ACTION_MAX_ATTEMPTS } from '../net/goGateway.js';
import { RECEIPT_REASON } from './serverFoesFeel.js';
import { curedBy } from '../systems/cureSource.js';

export const CURE_BIT = Object.freeze({
  disease: CURE_KIND.DISEASE, poison: CURE_KIND.POISON, paralyze: CURE_KIND.PARALYZE,
  drainAttribute: CURE_KIND.DRAIN, transferAttribute: CURE_KIND.DRAIN,
  continuousDamage: CURE_KIND.CONTINUOUS, continuousDamageFatigue: CURE_KIND.CONTINUOUS, continuousDamageSpellPoints: CURE_KIND.CONTINUOUS,
});
// the fields a daemon's rider row carries: nothing else of a row reaches my entity (a caster, an item pin, an end)
const ROW_FIELDS = ['roundsRemaining', 'disease', 'incubationOver', 'daysOfSymptomsLeft', 'poison', 'state', 'minutesToStart',
  'minutesRemaining', 'positiveStatsRemoved', 'stat', 'magnitude', 'casterLevel', 'casterDamageScale', 'element', 'flag', 'saveScaled', 'school'];
const POISON_IDS = new Set(Object.values(POISONS).filter((v) => v >= 0));
const POISON_STATES = new Set(['waiting', 'active', 'complete']);
const DRAINERS = new Set([MOBILE_TYPES.Nymph, MOBILE_TYPES.Lamia]);
const isPara = (a) => a?.kind === 'paralyze' && !a.ended;
const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const paralyzedText = () => localizedText('youAreParalyzed', 'You are paralyzed.');
let _deathKeys = 0;

// a row my own ticks could not run (an unknown table index, a missing clock) is dropped, never laid on me
export function riderRow(r, nowMinutes = ownMinutes()) {
  if (!r || typeof r !== 'object' || Array.isArray(r) || typeof r.kind !== 'string' || !Object.hasOwn(CURE_BIT, r.kind) || r.ended) return null;
  const a = { kind: r.kind };
  for (const k of ROW_FIELDS) if (r[k] !== undefined) a[k] = r[k];
  const mods = r.statMods && typeof r.statMods === 'object' && !Array.isArray(r.statMods) ? r.statMods : {};
  if (r.kind === 'disease' || r.kind === 'poison') {
    if (!Object.values(mods).every(finite)) return null;
    a.statMods = { ...mods };
  }
  if (r.kind === 'disease') {
    if (!Number.isInteger(a.disease) || !DISEASE_DATA[a.disease]) return null;
    // lastDay is the daemon's cell clock; my ticks count days on my own
    a.lastDay = Math.floor(nowMinutes / MINUTES_PER_DAY);
  } else if (r.kind === 'poison') {
    if (!POISON_IDS.has(a.poison) || !POISON_STATES.has(a.state)) return null;
    a.lastMinute = Math.floor(nowMinutes);
  } else if (r.kind === 'drainAttribute' || r.kind === 'transferAttribute') {
    if (!STAT_KEYS_ORDER.includes(a.stat) || !finite(a.magnitude)) return null;
  } else {
    if (!finite(a.roundsRemaining)) return null;
    if (r.kind !== 'paralyze') {
      if (!r.effect || typeof r.effect !== 'object' || !finite(r.effect.type) || !finite(r.effect.subType)) return null;
      a.effect = { ...r.effect };
    }
  }
  // the tick keeps a row with no rounds only while it says permanent, and a row with rounds must still run out
  if (r.kind !== 'paralyze' && !r.kind.startsWith('continuous')) a.permanent = true;
  a.srv = true;
  return a;
}

// a row that ran its own course leaves with nothing left, so only a cure leaves with more; a drain never runs out
export function unitsLeft(a) {
  switch (a?.kind) {
    case 'disease': return a.ended ? 0 : isDiseasePermanent(DISEASE_DATA[a.disease]) ? Infinity : (a.daysOfSymptomsLeft ?? 0);
    case 'poison':
      if (a.ended) return 0;
      if (a.state === 'complete') return Object.values(a.statMods ?? {}).some((v) => v < 0) ? Infinity : 0;
      return (a.minutesRemaining ?? 0) + (a.state === 'waiting' ? (a.minutesToStart ?? 0) : 0);
    case 'drainAttribute': case 'transferAttribute': return Infinity;
    default: return a?.roundsRemaining ?? 0;
  }
}

const keyOf = (a) => `${a.kind}:${a.disease ?? a.poison ?? a.stat ?? ''}`;

/**
 * @param {{ session: any, playerEntity?: any, say?: (line: string) => void, now?: () => number,
 *   rscText?: ((id: number) => string|null)|null, drainFatigue?: ((n: number) => void)|null }} deps
 */
export function createServerRiders({ session, playerEntity = null, say = () => {}, now = () => performance.now(), rscText = null, drainFatigue = null }) {
  const stats = { held: 0, stale: 0, dropped: 0, cures: 0, lost: 0 };
  let destroyed = false, dead = false, paraSaid = false;
  /** @type {bigint|null} */
  let seq = null;
  let hello = session?._goHello ?? null;
  /** @type {any[]|null} */
  let lastRows = null;
  /** @type {any[]} */
  let watched = [];
  let castHeld = 0, hidden = 0;
  /** @type {Map<number, number>} */
  const pending = new Map();
  /** @type {{source: number, kinds: number}|null} */
  let flying = null;
  /** @type {Map<number, number>} */
  const castSrc = new Map();
  let retryAt = -Infinity, tries = 0;

  const list = () => (Array.isArray(playerEntity?.activeEffects) ? playerEntity.activeEffects : []);
  // the kinds a cure of mine is ending on the server now: asked, in flight, or riding a cast of mine
  function curing() {
    let k = castHeld | (flying?.kinds ?? 0);
    for (const v of pending.values()) k |= v;
    return k;
  }
  const srvLive = () => list().filter((a) => a.srv && !a.ended);

  function syncHello() {
    const h = session?._goHello ?? null;
    if (!h || h === hello) return;
    hello = h;
    seq = null;
  }

  // the kinds my client ended or took away since the last look, by the door each left by, the rows that ran out alone never among them
  function look() {
    /** @type {Map<number, number>} */
    const by = new Map();
    const live = list();
    if (dead || !(playerEntity?.health > 0)) {
      if (playerEntity?.health > 0) dead = false;
      watched = srvLive();
      return by;
    }
    for (const a of watched) {
      if (live.includes(a) && !a.ended) continue;
      if (live.some((b) => b !== a && b.srv && !b.ended && keyOf(b) === keyOf(a))) continue;
      if (unitsLeft(a) >= 2) { const s = curedBy(a); by.set(s, (by.get(s) ?? 0) | CURE_BIT[a.kind]); }
    }
    watched = srvLive();
    return by;
  }
  const kindsOf = (by) => { let k = 0; for (const v of by.values()) k |= v; return k; };
  function tell(by) { for (const [source, kinds] of by) cure(kinds, source); }

  function mirror(rows, quiet = 0) {
    if (!playerEntity) return;
    const before = list().filter((a) => !a.ended);
    const mine = [], off = curing();
    hidden = 0;
    for (const r of rows) {
      const a = riderRow(r);
      if (!a) { stats.dropped++; continue; }
      if (CURE_BIT[a.kind] & off) hidden |= CURE_BIT[a.kind];
      else mine.push(a);
    }
    const diseases = new Set(mine.filter((a) => a.kind === 'disease').map((a) => a.disease));
    const poisons = new Set(mine.filter((a) => a.kind === 'poison').map((a) => a.poison));
    // DFU never holds one disease or one poison twice: a local copy of the server's gives way to it
    const doubled = (a) => !a.infection && ((a.kind === 'disease' && diseases.has(a.disease)) || (a.kind === 'poison' && poisons.has(a.poison)));
    playerEntity.activeEffects = [...list().filter((a) => !a.srv && !doubled(a)), ...mine];
    const hush = off | quiet;
    if (mine.some(isPara)) {
      if (!before.some(isPara) && !(hush & CURE_KIND.PARALYZE)) say(paralyzedText());
      paraSaid = true;
    } else paraSaid = false;
    for (const a of mine) {
      if (a.kind !== 'disease' || (hush & CURE_KIND.DISEASE) || before.some((b) => b.kind === 'disease' && b.disease === a.disease)) continue;
      const line = rscText?.(contractedMessageRecord(a.disease));
      if (typeof line === 'string' && line) say(line);
    }
    watched = mine.slice();
    surfacePlayer();
  }

  function held(m) {
    if (destroyed || !m || !Array.isArray(m.rows) || typeof m.seq !== 'bigint') return;
    syncHello();
    if (seq !== null && !(m.seq > seq)) { stats.stale++; return; }
    seq = m.seq;
    stats.held++;
    tell(look());
    lastRows = m.rows;
    mirror(m.rows);
  }

  // a cure's kinds stay off my rows while the server hears it, so an older word cannot bring them back meanwhile
  function settled(kinds) {
    const freed = kinds & ~curing();
    if ((hidden & freed) && lastRows && !destroyed) { tell(look()); mirror(lastRows, freed); }
  }

  // the server never lets a client's word end a paralysis (its refusals and its pace stand on it), so the one the last word
  // laid stays on me and is never told; a served Cure Paralyzation or Free Action cast ends it by the server's own word
  function holdParalysis() {
    if (!playerEntity || !lastRows) return;
    const rows = lastRows.map((r) => riderRow(r)).filter((a) => a?.kind === 'paralyze');
    if (!rows.length) return;
    playerEntity.activeEffects = [...list().filter((a) => !(a.srv && a.kind === 'paralyze')), ...rows];
    watched = srvLive();
    paraSaid = true;
    surfacePlayer();
  }

  function cure(kinds, source = CURE_SOURCE.OTHER) {
    if (kinds & CURE_KIND.PARALYZE && !destroyed) holdParalysis();
    kinds &= ~CURE_KIND.PARALYZE;
    if (!kinds || destroyed) return;
    pending.set(source, (pending.get(source) ?? 0) | kinds);
    pump();
  }

  function pump() {
    if (flying || !pending.size || destroyed || now() < retryAt || typeof session?.sendCure !== 'function') return;
    const first = pending.entries().next();
    if (first.done) return;
    const [source, kinds] = first.value;
    pending.delete(source);
    flying = { source, kinds };
    Promise.resolve(session.sendCure(kinds, source)).then((r) => done(r), () => done(null));
  }

  function done(r) {
    const f = flying;
    flying = null;
    if (!f) return;
    const status = r?.status;
    if (status === 'APPLIED') { tries = 0; stats.cures++; settled(f.kinds); }
    else if ((status === 'UNKNOWN' || (status === 'REJECTED' && r.reason === RECEIPT_REASON.RATE_LIMITED)) && ++tries < ACTION_MAX_ATTEMPTS) {
      pending.set(f.source, (pending.get(f.source) ?? 0) | f.kinds);
      retryAt = now() + Math.min(ACTION_RETRY_MAX_MS, ACTION_RETRY_BASE_MS * 2 ** (tries - 1));
    } else { tries = 0; stats.lost++; settled(f.kinds); }   // the server keeps its rows, and its word brings them back here
    pump();
  }

  // a cast of mine the server judges may have cured me: the server's own arm ends those rows unless it refuses the cast
  function take() {
    const by = look();
    const kinds = kindsOf(by);
    castHeld |= kinds;
    for (const [source, k] of by) castSrc.set(source, (castSrc.get(source) ?? 0) | k);
    return kinds;
  }
  function castDone(kinds, applied) {
    if (!kinds) return;
    castHeld &= ~kinds;
    const told = new Map();
    for (const [source, k] of castSrc) {
      const part = k & kinds;
      if (!part) continue;
      told.set(source, part);
      if (k & ~kinds) castSrc.set(source, k & ~kinds); else castSrc.delete(source);
    }
    if (applied) settled(kinds);
    else {
      tell(told);
      const rest = kinds & ~kindsOf(told);
      if (rest) cure(rest);
    }
  }

  // the partition refuses a swing, a loose and a cast alike while it holds me paralysed: DFU's line, once a paralysis
  function receipt(r) {
    if (r?.status === 'REJECTED' && r.reason === CAST_REASON.PARALYZED) {
      if (!paraSaid) say(paralyzedText());
      paraSaid = true;
    } else if (r?.status === 'APPLIED') paraSaid = false;
  }

  // fatigue is mine to hold (the server's mint starts full each blow), so the nymph's and the lamia's drain lands here
  function blow(l, F) {
    if (!playerEntity || !(l?.damage > 0) || !DRAINERS.has(F?.row?.foeType)) return;
    fatigueDamage(playerEntity, l.damage, { drainFatigue: (n) => {
      if (drainFatigue) drainFatigue(n);
      else playerEntity.fatigue = clampFatigue(playerEntity, (playerEntity.fatigue ?? 0) - n);
    } });
    surfacePlayer();
  }

  function frame() {
    if (destroyed) return;
    syncHello();
    tell(look());
    pump();
  }

  watched = srvLive();
  const deathKey = `serverRiders:${++_deathKeys}`;
  setDeathListener(deathKey, () => { dead = true; });
  const chained = session?.onHeld ?? null;
  const listener = (m) => { chained?.(m); held(m); };
  if (session) session.onHeld = listener;

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    setDeathListener(deathKey, null);
    if (session && session.onHeld === listener) session.onHeld = chained;
  }

  return { held, frame, receipt, blow, take, castDone, cure, destroy, stats };
}
