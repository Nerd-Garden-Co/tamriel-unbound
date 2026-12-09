// @ts-check
// The group travel wire: five frames ride as one word on the foes frame, which the relay carries as it is.
// A word is state, said again on every full frame while it stands, so a lost frame loses nothing; an older client drops the field.
import { validPeerId, MAX_SEATS } from '../systems/wagon/wagonSeats.js';
import { MAP_PIXELS_X, MAP_PIXELS_Y } from './wire.js';
import { TG_KIND } from './travelGroup.js';

export const TG_FRAMES = Object.freeze(['invite', 'seat', 'plan', 'go', 'arrive']);
/** The most invites one word carries - a wagon's seats. */
export const TG_INVITES_MAX = MAX_SEATS;
/** The most answers one word carries - a party's seats less the leader (wire.js PARTY_MAX 8). */
export const TG_ANSWERS_MAX = 7;
const ms = (v) => Number.isSafeInteger(v) && v > 0;
const pixel = (x, y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && x < MAP_PIXELS_X && y >= 0 && y < MAP_PIXELS_Y;
const kind = (k) => k === TG_KIND.wagon || k === TG_KIND.party;

/** travel.plan as the word carries it: `{ k, id, x, y, o, min, fare?, n? }`. */
export function validPlanWord(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = /** @type {any} */ (raw);
  if (!kind(r.k) || !ms(r.id) || !pixel(r.x, r.y) || !Number.isInteger(r.o) || r.o < 0 || r.o > 7) return null;
  if (!Number.isSafeInteger(r.min) || r.min < 0) return null;
  const out = { k: r.k, id: r.id, x: r.x, y: r.y, o: r.o, min: r.min, fare: Number.isSafeInteger(r.fare) && r.fare >= 0 ? r.fare : 0, n: typeof r.n === 'string' ? r.n.slice(0, 40) : '' };
  return out;
}

/** travel.go: `{ id, at, lead }` - the plan set out at `at` (the sayer's shared clock), the riders given `lead` ms. */
export function validGoWord(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = /** @type {any} */ (raw);
  if (!ms(r.id) || !ms(r.at) || !Number.isSafeInteger(r.lead) || r.lead < 0 || r.lead > 60_000) return null;
  return { id: r.id, at: r.at, lead: r.lead };
}

/** travel.arrive: `{ id, x, y }` - the sayer stands at the far end of plan `id`. */
export function validArriveWord(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = /** @type {any} */ (raw);
  if (!ms(r.id) || !pixel(r.x, r.y)) return null;
  return { id: r.id, x: r.x, y: r.y };
}

/**
 * THE LEADER'S WORD (an owner's or a party leader's), `tg` on their foes frame:
 *   inv: [[rider, at], ...]   travel.invite - the invites standing (a wagon owner's)
 *   plan: {...}               travel.plan   - the journey as chosen, for everyone it carries
 *   go: {...}                 travel.go     - set out
 *   arr: {...}                travel.arrive - landed
 * THE TRAVELLER'S WORD, `tg` on theirs:
 *   ac: [owner, at]           travel.seat accept - the invite named is taken
 *   rd: [leader, id, v]       travel.seat ready  - the plan named is answered; v 1 visited the place, 0 not
 *   lv: owner                 travel.seat leave  - down from the wagon (the seat word `wr` drops with it)
 * Each field alone through the door; a field that is not one is dropped, the rest stand. Null for nothing.
 */
export function validTravelGroupWord(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = /** @type {any} */ (raw);
  /** @type {any} */ const out = {};
  if (Array.isArray(r.inv)) {
    const seen = new Set(), inv = [];
    for (const e of r.inv.slice(0, TG_INVITES_MAX)) if (Array.isArray(e) && e.length === 2 && validPeerId(e[0]) && ms(e[1]) && !seen.has(e[0])) { seen.add(e[0]); inv.push([e[0], e[1]]); }
    if (inv.length) out.inv = inv;
  }
  const plan = validPlanWord(r.plan); if (plan) out.plan = plan;
  const go = validGoWord(r.go); if (go) out.go = go;
  const arr = validArriveWord(r.arr); if (arr) out.arr = arr;
  if (Array.isArray(r.ac) && r.ac.length === 2 && validPeerId(r.ac[0]) && ms(r.ac[1])) out.ac = [r.ac[0], r.ac[1]];
  if (Array.isArray(r.rd) && r.rd.length === 3 && validPeerId(r.rd[0]) && ms(r.rd[1]) && (r.rd[2] === 0 || r.rd[2] === 1)) out.rd = [r.rd[0], r.rd[1], r.rd[2]];
  if (validPeerId(r.lv)) out.lv = r.lv;
  return Object.keys(out).length ? out : null;
}

/** The word as the frame carries it: the fields that stand, or null when none do (the field is then omitted, which
 *  leaves a reader's last word standing - a traveller's clear is an explicit empty word `{}` said once). */
export function travelGroupWordOf({ invites = null, plan = null, go = null, arrive = null, accept = null, ready = null, leave = null } = {}) {
  /** @type {any} */ const out = {};
  if (invites?.length) out.inv = invites;
  if (plan) out.plan = plan;
  if (go) out.go = go;
  if (arrive) out.arr = arrive;
  if (accept) out.ac = accept;
  if (ready) out.rd = ready;
  if (leave) out.lv = leave;
  return Object.keys(out).length ? out : null;
}

/** One key for a word, so a changed word asks for a frame and an unchanged one does not. */
export const travelGroupWordKey = (w) => JSON.stringify(w ?? null);
