// @ts-check
// BUNDLE-B3-1 (design bundle spec 04 sections 2.1, 4, 4.1, 4.2, 9.3; 06 PV-012/013; owner Q5 2026-11-29: extend
// Seats): MARCH PARCELS - a Seat KIND "march" over fixed frontier parcels with the AVAILABLE..RECLAIMABLE lifecycle
// and the PEACE..RESOLVED conflict overlay (occupation never moves the charter), the one-owner claim race by CAS
// with the acquisition checks (actor, availability, authorization, escrow, zoning, placement; no building on an
// easement), transfers by consent/sale/treaty/validated conquest/succession recording the prior owner and the
// terms, the CAPTURE VOLUME (majority presence, a contest stops progress, hold then occupation scaled by the ADM,
// overtime, attackers lost when none remain), the 2 h re-contest, the DEFENDER'S WINDOWS chosen in advance and
// changed late, the WAR CHARTER as a Pact kind (Influence Push first, bond, notice, mercenary caps, the 72 h
// organisation cooldown, 1+1 wars a day, no-show forfeits), and the map's conflict overlay. Every capture tick and
// every declaration is a PvP ACT: it stands only while the realm opens `pvp` (`open`). Pure.
import { tune } from './bundleTunables.js';
import { admClamp, charterOf } from './charters.js';
import { PVP_HELD_WORD, pvpOpen } from '../pvpHold.js';

export const marchOn = () => tune('contests.bundle.parcel.MARCH_ON') > 0;
const H_MS = 3_600_000;
const MIN_MS = 60_000;

export const LIFECYCLE = Object.freeze(['available', 'reserved', 'chartered', 'construction', 'active', 'delinquent', 'grace', 'reclaimable']);
export const OVERLAY = Object.freeze(['peace', 'declared', 'contested', 'occupied', 'resolved']);
export const lifeNext = (l) => LIFECYCLE[(LIFECYCLE.indexOf(l) + 1) % LIFECYCLE.length];
/** Where nothing is ever built (2.1): an operator-shipped footprint never carries one of these. */
export const EASEMENTS = Object.freeze(['quest_target', 'spawn_exit', 'ferry', 'city_street', 'road', 'hot_cell', 'near_player']);
export const TRANSFER_KINDS = Object.freeze(['consent', 'sale', 'treaty', 'conquest', 'succession']);
export const REFUSED = Object.freeze({ STALE: 'stale_version', NOT_AVAILABLE: 'not_available', ACTOR: 'actor', AUTH: 'authorization', ESCROW: 'escrow', ZONING: 'zoning', EASEMENT: 'easement', CHARTER: 'charter', KIND: 'kind', OWNER: 'owner', CONQUEST: 'conquest', HELD: PVP_HELD_WORD });

/** @typedef {{ id: string, region: number, kind: 'march', footprint: string, easements: readonly string[], major: boolean, life: string, overlay: string, owner: string|null, occupier: string|null, charter: string|null, version: number, resolvedAt: number|null, priorOwner: string|null, terms: unknown, windows: readonly number[], pendingWindows: { windows: readonly number[], at: number }|null, notice: string|null }} Parcel */
/** A fixed parcel the operator shipped (footprint id, its easements, whether it is a major holding). @returns {Parcel} */
export const newParcel = ({ id, region, footprint, easements = [], major = false }) => ({ id, region, kind: 'march', footprint, easements: Object.freeze([...easements]), major, life: 'available', overlay: 'peace', owner: null, occupier: null, charter: null, version: 0, resolvedAt: null, priorOwner: null, terms: null, windows: Object.freeze([]), pendingWindows: null, notice: null });
const bump = (p) => { p.version += 1; };
/**
 * CLAIM by CAS (PV-012): the version read must still stand, the parcel available, the actor verified and authorized,
 * the escrow/materials in hand, the zoning passed, no easement on the footprint, a valid charter kind; one owner.
 */
export function claimParcel(p, { by, expectVersion, charter, verifiedActor = true, authorized = true, escrowOk = true, zoningOk = true }) {
  if (expectVersion !== p.version) return { ok: false, refused: REFUSED.STALE };
  if (p.life !== 'available') return { ok: false, refused: REFUSED.NOT_AVAILABLE };
  if (!verifiedActor || !by) return { ok: false, refused: REFUSED.ACTOR };
  if (!authorized) return { ok: false, refused: REFUSED.AUTH };
  if (!escrowOk) return { ok: false, refused: REFUSED.ESCROW };
  if (!zoningOk) return { ok: false, refused: REFUSED.ZONING };
  if (p.easements.some((e) => EASEMENTS.includes(e))) return { ok: false, refused: REFUSED.EASEMENT };
  if (!charterOf(charter)) return { ok: false, refused: REFUSED.CHARTER };
  p.owner = by;
  p.charter = charter;
  p.life = 'reserved';
  p.notice = null;
  bump(p);
  return { ok: true, version: p.version };
}
/** The lifecycle walks forward one step at a time (reserved -> chartered -> construction -> active); the upkeep ring is upkeepTick's. */
export function advanceLife(p, to) {
  if (lifeNext(p.life) !== to || !['chartered', 'construction', 'active'].includes(to)) return false;
  p.life = to;
  bump(p);
  return true;
}
/**
 * UPKEEP: an active parcel paid stays active; unpaid it walks delinquent -> grace -> reclaimable with a VISIBLE notice
 * at each step (never a silent overnight deletion); reclaimable -> available frees it and records the prior owner.
 */
export function upkeepTick(p, { paid, state }) {
  if (!['active', 'delinquent', 'grace', 'reclaimable'].includes(p.life)) return p.life;
  if (paid) { p.life = 'active'; p.notice = null; bump(p); return p.life; }
  if (state === 'reclaimable' && p.life === 'reclaimable') {
    p.priorOwner = p.owner; p.owner = null; p.occupier = null; p.charter = null; p.life = 'available'; p.overlay = 'peace'; p.notice = 'reclaimed';
    bump(p);
    return p.life;
  }
  if (LIFECYCLE.includes(state) && state !== p.life) { p.life = state; p.notice = state; bump(p); }
  return p.life;
}
/** OCCUPATION is military control: the overlay moves, the charter never does (4.2). */
export function occupyParcel(p, by) { p.occupier = by; p.overlay = 'occupied'; bump(p); }
/** The overlay ring: peace -> declared -> contested -> occupied -> resolved -> peace. */
export function overlayStep(p, to, nowMs) {
  const i = OVERLAY.indexOf(p.overlay);
  const j = OVERLAY.indexOf(to);
  if (j < 0 || !(j === (i + 1) % OVERLAY.length)) return false;
  p.overlay = to;
  if (to === 'resolved') p.resolvedAt = nowMs;
  if (to === 'peace') p.occupier = null;
  bump(p);
  return true;
}
/** RE-CONTEST (9.3): no declaration on the same asset within RECONTEST_H of its resolution. */
export const mayDeclare = (p, nowMs) => p.resolvedAt == null || nowMs - p.resolvedAt >= tune('contests.bundle.parcel.RECONTEST_H') * H_MS;
/**
 * TRANSFER of the charter: consent/sale/succession by the owner's word, treaty by both, conquest only when the overlay
 * is resolved with the occupier the taker (a validated conquest, never occupation alone); the prior owner and the
 * terms are recorded and the server commits one owner.
 */
export function transferCharter(p, { kind, to, by, terms = null, jurisdictionOk = true }) {
  if (!TRANSFER_KINDS.includes(kind) || !to || !p.owner) return { ok: false, refused: REFUSED.KIND };
  if (kind === 'conquest') {
    if (!(p.overlay === 'resolved' && p.occupier === to && jurisdictionOk)) return { ok: false, refused: REFUSED.CONQUEST };
  } else if (by !== p.owner) return { ok: false, refused: REFUSED.OWNER };
  p.priorOwner = p.owner;
  p.owner = to;
  p.terms = { kind, terms };
  bump(p);
  return { ok: true, prior: p.priorOwner };
}

// ── the capture volume (4.1; 9.3) ──
export const CAPTURE = Object.freeze(['open', 'holding', 'occupying', 'taken', 'attackers_lost']);
/** @typedef {{ state: string, progressMin: number, deadlineMin: number, overtimeMin: number }} Volume */
/** @returns {Volume} */
export const newVolume = (deadlineMin) => ({ state: 'open', progressMin: 0, deadlineMin, overtimeMin: 0 });
/**
 * A TICK: majority eligible presence advances; a contest stops progress; at the deadline a contested volume runs
 * overtime up to OVERTIME_MAX_MIN; attackers lose with none left (or no majority past the deadline); hold
 * HOLD_MIN then occupation OCCUPATION_MIN, both scaled by the ADM; never a final hit. A PvP act: held -> nothing moves.
 */
export function tickVolume(v, { attackers, defenders, nowMin, dtMin, adm = 1, open = pvpOpen() }) {
  if (!open) return PVP_HELD_WORD;
  if (v.state === 'taken' || v.state === 'attackers_lost') return v.state;
  const contested = attackers > 0 && defenders > 0 && attackers <= defenders;
  const majority = attackers > defenders;
  if (nowMin >= v.deadlineMin) {
    if (attackers === 0 || (!contested && !majority)) { v.state = 'attackers_lost'; return v.state; }
    if (contested) {
      v.overtimeMin += dtMin;
      if (v.overtimeMin >= tune('contests.bundle.parcel.OVERTIME_MAX_MIN')) { v.state = 'attackers_lost'; return v.state; }
      return v.state;
    }
  }
  if (contested || !majority) return v.state;
  v.progressMin += dtMin;
  const hold = tune('contests.bundle.parcel.HOLD_MIN') * admClamp(adm);
  const occ = tune('contests.bundle.parcel.OCCUPATION_MIN') * admClamp(adm);
  v.state = v.progressMin >= hold + occ ? 'taken' : v.progressMin >= hold ? 'occupying' : 'holding';
  return v.state;
}

// ── the defender's windows (4.1; 9.1) ──
/** The holder names its weekly windows (hour-of-week starts, each WINDOW_H long) in advance; a change lands WINDOW_CHANGE_DELAY_H later; a major holding keeps at least WINDOWS_PER_WEEK. */
export function setWindows(p, windows, nowMs) {
  const w = [...new Set(windows.filter((h) => Number.isSafeInteger(h) && h >= 0 && h < 168))].sort((a, b) => a - b);
  if (p.major && w.length < tune('contests.bundle.parcel.WINDOWS_PER_WEEK')) return false;
  p.pendingWindows = { windows: Object.freeze(w), at: nowMs + tune('contests.bundle.parcel.WINDOW_CHANGE_DELAY_H') * H_MS };
  bump(p);
  return true;
}
/** The windows in force at `nowMs` (a pending change lands once its delay has run). */
export function windowsAt(p, nowMs) {
  if (p.pendingWindows && nowMs >= p.pendingWindows.at) { p.windows = p.pendingWindows.windows; p.pendingWindows = null; bump(p); }
  return p.windows;
}
/** The window's length under the ADM (18 h / ADM, the EVE reference; 1 h floor); a window is open when the hour-of-week falls inside one. */
export const windowLenH = (adm) => Math.max(1, 18 / admClamp(adm));
export function windowOpen(p, nowMs, adm = 1) {
  const how = Math.floor((nowMs % (168 * H_MS)) / H_MS);
  return windowsAt(p, nowMs).some((h) => ((how - h + 168) % 168) < windowLenH(adm));
}

// ── the war charter (4; 9.3): a Pact kind ──
export const WAR_CHARTER_KIND = 'war_charter';
export const OPERATIONS = Object.freeze(['skirmish', 'raid', 'sabotage', 'assault', 'siege']);
/** @typedef {{ issuer: string, target: string, objective: string, roster: readonly string[], nonCharter: number, casusBelli: string, hq: string, bond: number, startAt: number, deadlineAt: number, influencePushWonAt: number|null, orgChangedAt: number|null, warsToday: { offensive: number, defensive: number }, targetProtectedCivilian?: boolean }} WarDraft */
/**
 * DECLARE: a Pact row of kind war_charter when every rule holds - the target not a protected civilian, the bond
 * posted, the notice inside NOTICE_MIN_H..NOTICE_MAX_H, the Influence Push won inside the last day for a major
 * holding, the mercenaries under MERC_ATTACKER of the roster, the organisation older than ORG_COOLDOWN_H, under
 * WARS_PER_DAY_OFFENSIVE today, and the re-contest clear. A PvP act: held -> the hold's word.
 */
export function declareWar(d, { nowMs, major, parcelResolvedAt = null, open = pvpOpen() }) {
  if (!open) return { ok: false, refused: PVP_HELD_WORD };
  if (d.targetProtectedCivilian) return { ok: false, refused: 'protected_civilian' };
  if (!(d.bond > 0)) return { ok: false, refused: 'bond' };
  const notice = (d.startAt - nowMs) / H_MS;
  if (notice < tune('contests.bundle.parcel.NOTICE_MIN_H') || notice > tune('contests.bundle.parcel.NOTICE_MAX_H')) return { ok: false, refused: 'notice' };
  if (major && !(d.influencePushWonAt != null && nowMs - d.influencePushWonAt <= 24 * H_MS && nowMs - d.influencePushWonAt >= tune('contests.bundle.parcel.INFLUENCE_PUSH_MIN') * MIN_MS)) return { ok: false, refused: 'influence_push' };
  if (d.nonCharter > Math.floor(d.roster.length * tune('contests.bundle.parcel.MERC_ATTACKER'))) return { ok: false, refused: 'mercenaries' };
  if (d.orgChangedAt != null && nowMs - d.orgChangedAt < tune('contests.bundle.parcel.ORG_COOLDOWN_H') * H_MS) return { ok: false, refused: 'org_cooldown' };
  if (d.warsToday.offensive >= tune('contests.bundle.parcel.WARS_PER_DAY_OFFENSIVE')) return { ok: false, refused: 'wars_per_day' };
  if (parcelResolvedAt != null && nowMs - parcelResolvedAt < tune('contests.bundle.parcel.RECONTEST_H') * H_MS) return { ok: false, refused: 'recontest' };
  return { ok: true, pact: { kind: WAR_CHARTER_KIND, issuer: d.issuer, target: d.target, objective: d.objective, hq: d.hq, bond: d.bond, startAt: d.startAt, deadlineAt: d.deadlineAt, casusBelli: d.casusBelli, roster: [...d.roster], version: 1, state: 'declared' } };
}
/** The defender's mercenary cap: MERC_DEFENDER of its roster may be non-charter. */
export const defenderMercOk = (roster, nonCharter) => nonCharter <= Math.floor(roster * tune('contests.bundle.parcel.MERC_DEFENDER'));
/** NO-SHOW at the mobilization deadline: BOND_FORFEIT_SHARE of the bond forfeited, a defensive victory resolved. */
export function noShow(pact, { attackersPresent, nowMs }) {
  if (pact.state !== 'declared' || nowMs < pact.startAt || attackersPresent > 0) return null;
  pact.state = 'attacker_no_show';
  return { forfeited: Math.floor(pact.bond * tune('contests.bundle.parcel.BOND_FORFEIT_SHARE')), outcome: 'defender_won' };
}
/** The Influence Push (4; 9.3): INFLUENCE_PUSH_MIN of open-world objectives; won when the aggressor's score leads at the end. */
export const influencePushWon = ({ startedAt, nowMs, aggressorScore, defenderScore }) => nowMs - startedAt >= tune('contests.bundle.parcel.INFLUENCE_PUSH_MIN') * MIN_MS && aggressorScore > defenderScore;

/** The held map's conflict overlay: public claims, the overlay word, the occupier only once resolved (delayed military information). @param {readonly Parcel[]} parcels */
export const mapOverlay = (parcels) => parcels.map((p) => ({ id: p.id, region: p.region, life: p.life, overlay: p.overlay, owner: p.owner, charter: p.charter, occupier: p.overlay === 'resolved' || p.overlay === 'peace' ? p.occupier : null }));
