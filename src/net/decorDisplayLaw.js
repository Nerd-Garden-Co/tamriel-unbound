// @ts-check
// ═══════════════════════════════════════════════════════════════════
// FUNCTIONAL DISPLAY: A FIXTURE'S SLOTS, THE
// PIECE HUNG IN ONE, TAKEN DOWN TO USE AND PUT BACK.
//
// The owner: "so they can put shields and weapons on the wall of their
// homes or guild complexes ... can be functional decor too as in you
// can take the weapon off the wall to use it and put it back on as
// display." DECOR2c already hangs one's own weapon flat on a wall as its
// pack picture and DECOR2a keeps it the owner's; this law adds the
// FIXTURE between the wall and the piece - a hook, a rack, a shield wall,
// an armour stand, a case (DECOR-A's index names the 58 and their slots)
// - so a piece hangs IN A SLOT, the slot stays outlined when it is
// taken, and the same slot takes it back.
//
// The shapes and bounds BOTH ends read - the account service
// (server-account/src/decorDisplay.js), which keeps an online room's
// mounts so every visitor sees the same wall, and the client, which
// keeps the offline house's in the save. Pure: no clock, no DOM, no
// network, no index - a fixture record is an argument (the index is read
// by systems/decor/decorDisplayIndex.js, a leaf).
//
// A MOUNT is one piece in one slot: the fixture (a placed piece's id),
// the slot number, the item as the game's own numbers (decorItemOf - a
// visitor names and draws it from its own data), whose it is (the
// hanger's, or the guild's in a hall), who hung it and when. The ITEM
// itself is in CUSTODY: offline, the hanger's save (the room's own pool,
// as DECOR2a keeps a stood thing); online, the service's bin, so a
// member who takes it down gets the real thing and the wall empties for
// everyone at once.
// ═══════════════════════════════════════════════════════════════════
import { DECOR_ID_RE, DECOR_MODEL_MAX, decorItemOf, mintDecorId } from './decorLaw.js';
import { CRIMES } from '../systems/crimes.js';   // a leaf: the crime a wrongful take is
import { GUILD_RANK_MASTER, GUILD_RANK_RECRUIT, guildRankOk } from './guild/guildLaw.js';   // the roster's ranks, as HOUSING-DESIGN 7.1 reads them
import { DECOR_DISPLAY_TUNABLES as T } from '../systems/decor/decorDisplayRules.js';

/** The held id the ruleset reads (proposed under the coordinator's held list - DECOR-B-report.md). */
export const DISPLAY_HELD_ID = 'display-decor';
/** The slot kinds a fixture offers and a row asks for (the index's vocabulary). */
export const DISPLAY_SLOT_KINDS = Object.freeze(['weapon', 'shield', 'armour', 'clothing', 'small', 'book', 'any']);
/** The ways a piece is shown (the index's `display`). */
export const DISPLAY_KINDS = Object.freeze(['wall-hook', 'rack', 'stand', 'shelf', 'case', 'floor']);
/** The size bands a slot takes (the catalogue's decorSize bands). */
export const DISPLAY_SIZE_BANDS = Object.freeze(['small', 'medium', 'large']);
/** The three acts the law judges. */
export const DISPLAY_ACTS = Object.freeze(['hang', 'take', 'put']);
/** A mount owned by the hall's guild, not by any one member. */
export const DISPLAY_OWNER_GUILD = 'guild';
/** A holder - `<account>:<character>` (seaContractLaw's shape, the service composes it). */
export const DISPLAY_HOLDER_RE = /^[A-Za-z0-9_-]{1,64}:[A-Za-z0-9_-]{1,64}$/;
/** An item's uid in the bin (systems/item/itemLaw.js ITEM_UID_RE, restated - that module is no leaf). */
export const DISPLAY_UID_RE = /^[0-9a-f]{16}$/;
/** The crime a wrongful take is, under the existing justice (systems/crimes.js). */
export const DISPLAY_THEFT_CRIME = CRIMES.Theft;
/** The service's words. */
export const DISPLAY_STATUS = Object.freeze({
  withheld: 403, 'display-account': 403, 'display-holder': 400, 'display-rid': 400, 'display-fixture': 404, 'display-slot': 400,
  'display-fit': 400, 'display-item': 400, 'display-taken': 409, 'display-cap': 409, 'display-shut': 403, 'display-rank': 403,
  'display-theft': 403, 'display-rule': 400, 'display-busy': 409, 'no-display': 404, 'no-home': 404, 'no-item': 404,
  'display-held': 409, 'display-rate': 429, 'realm-only': 403, 'realm-gold': 409, 'realm-needed': 409, 'not-found': 404,
});

const int = (v, lo, hi) => Number.isSafeInteger(v) && v >= lo && v <= hi;
const round = (v, places) => { const k = 10 ** places; return Math.round(v * k) / k; };

/**
 * A FIXTURE as the index describes it (vendor/decor-index/decor-index.json `fixtures[]`), projected: its id, model,
 * display kind, slots `[{ kind, count, fit }]` and whether a held piece is drawn (`visible` - a cabinet's are not).
 * `total` is the slot count. Or null for a record the law refuses (a kind, count or fit past the vocabulary).
 */
export function displayFixtureOf(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const { id, model, display, slots, visible = true } = raw;
  if (typeof id !== 'string' || !/^fixture\.\d{1,6}$/.test(id)) return null;
  if (!int(model, 1, DECOR_MODEL_MAX) || !DISPLAY_KINDS.includes(display) || !Array.isArray(slots) || !slots.length) return null;
  if (typeof visible !== 'boolean') return null;
  const out = [];
  let total = 0;
  for (const s of slots) {
    if (!s || !DISPLAY_SLOT_KINDS.includes(s.kind) || !int(s.count, 1, T['housing.display.slots_max'])) return null;
    if (!Array.isArray(s.fit) || !s.fit.length || !s.fit.every((b) => DISPLAY_SIZE_BANDS.includes(b))) return null;
    const fit = [...new Set(s.fit)].sort((a, b) => DISPLAY_SIZE_BANDS.indexOf(a) - DISPLAY_SIZE_BANDS.indexOf(b));
    out.push({ kind: s.kind, count: s.count, fit });
    total += s.count;
  }
  if (total > T['housing.display.slots_max']) return null;
  return { id, model, display, slots: out, visible, total };
}

/** The fixture's slots laid out one by one - `[{ n, kind, fit }]`, numbered in the index's order. */
export function displaySlotList(fixture) {
  const out = [];
  for (const s of fixture?.slots ?? []) for (let i = 0; i < s.count; i++) out.push({ n: out.length, kind: s.kind, fit: s.fit });
  return out;
}

/** The slot `n` of a fixture, or null past its count. */
export const displaySlotAt = (fixture, n) => displaySlotList(fixture)[n] ?? null;

/** A slot kind and the row kinds it takes besides its own: a hanging's `shield` slot takes the index's shields, which
 *  read `armour` there (ItemGroups.Armor - DECOR-A's rows for the Buckler, the Round, Kite and Tower Shield), as the
 *  wall-hook takes every piece of armour (ARMOR-MOUNT). */
export const DISPLAY_SLOT_ALSO = Object.freeze({ shield: Object.freeze(['armour']) });

/**
 * WHETHER A SLOT TAKES A ROW - the index row's own `slot` kind and `size.class`: the kinds agree (`any` on either side
 * takes every kind; DISPLAY_SLOT_ALSO's pairs agree), and the size is one the slot fits. A row the index could not
 * measure fits a slot that takes the middle band (the commonest - a measured oddity is a validator warning there, not
 * a refusal here).
 */
export function displaySlotTakes(slot, row) {
  if (!slot || !row || !DISPLAY_SLOT_KINDS.includes(row.slot)) return false;
  const agree = slot.kind === 'any' || row.slot === 'any' || slot.kind === row.slot || (DISPLAY_SLOT_ALSO[slot.kind] ?? []).includes(row.slot);
  if (!agree) return false;
  const band = DISPLAY_SIZE_BANDS.includes(row.size) ? row.size : 'medium';
  return slot.fit.includes(band);
}

/**
 * A MOUNT - one piece in one slot - projected, or null: `id` (the client mints it, as a piece's), `fixture` the placed
 * fixture piece's id, `n` the slot, `item` the game's own numbers for which item it is (decorItemOf), `owner` whose it
 * is (`guild`, or the hanger's holder), `by` who hung it, `at` when (the service's clock, seconds), `uid` the item's uid
 * while it is in the service's bin (null in the save's custody).
 */
export function displayMountOf(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const { id, fixture, n, item, owner, by, at = 0, uid = null } = raw;
  if (typeof id !== 'string' || !DECOR_ID_RE.test(id)) return null;
  if (typeof fixture !== 'string' || !DECOR_ID_RE.test(fixture)) return null;
  if (!int(n, 0, T['housing.display.slots_max'] - 1)) return null;
  const own = decorItemOf(item);
  if (!own) return null;
  if (owner !== DISPLAY_OWNER_GUILD && (typeof owner !== 'string' || !DISPLAY_HOLDER_RE.test(owner))) return null;
  if (typeof by !== 'string' || !DISPLAY_HOLDER_RE.test(by)) return null;
  if (!int(at, 0, Number.MAX_SAFE_INTEGER)) return null;
  if (uid !== null && (typeof uid !== 'string' || !DISPLAY_UID_RE.test(uid))) return null;
  return { id, fixture, n, item: own, owner, by, at, uid };
}

/** A fresh mount id - a piece's own shape. */
export const mintDisplayId = (rand = Math.random) => mintDecorId(rand);

/** The order a room's mounts are kept in: by fixture, then slot. */
const byPlace = (a, b) => (a.fixture < b.fixture ? -1 : a.fixture > b.fixture ? 1 : a.n - b.n);

/**
 * A ROOM'S MOUNTS as the law takes them: every one a mount, no id twice, no slot twice, at most the cap - or null (a
 * list is refused whole, never half kept, as the room's taken-out list is).
 */
export function displayRoomOf(raw) {
  if (!Array.isArray(raw) || raw.length > T['housing.display.mounts_max']) return null;
  const ids = new Set();
  const slots = new Set();
  const out = [];
  for (const r of raw) {
    const m = displayMountOf(r);
    if (!m || ids.has(m.id) || slots.has(`${m.fixture}:${m.n}`)) return null;
    ids.add(m.id);
    slots.add(`${m.fixture}:${m.n}`);
    out.push(m);
  }
  return out.sort(byPlace);
}

/** The mount in a fixture's slot, or null. */
export const displayMountIn = (mounts, fixture, n) => (mounts ?? []).find((m) => m.fixture === fixture && m.n === n) ?? null;
/** A fixture's free slot numbers, given its record and the room's mounts. */
export const displayFreeSlots = (fixture, fixtureId, mounts) => displaySlotList(fixture).filter((s) => !displayMountIn(mounts, fixtureId, s.n)).map((s) => s.n);

/**
 * HANG - the pure reducer: the mount into the room's list, or a refusal in one word: `display-slot` (no such slot),
 * `display-fit` (the slot takes no such row), `display-taken` (the slot holds one), `display-cap` (the room's
 * list is full - a bound, not a lockdown: HOUSING-DESIGN 6.1 counts a fixture as one lockdown and a piece in a slot as
 * nothing more). `row` is the index
 * row of the item (`{ slot, size }`), null when the index knows no row for it (refused: nothing hangs that the index
 * never called decor).
 */
export function displayRoomHang(mounts, mount, fixture, row) {
  const list = mounts ?? [];
  const slot = displaySlotAt(fixture, mount.n);
  if (!slot) return { error: 'display-slot' };
  if (!row || !displaySlotTakes(slot, row)) return { error: 'display-fit' };
  if (displayMountIn(list, mount.fixture, mount.n)) return { error: 'display-taken' };
  if (list.some((m) => m.id === mount.id)) return { error: 'display-taken' };
  if (list.length >= T['housing.display.mounts_max']) return { error: 'display-cap' };
  return { ok: true, mounts: [...list, mount].sort(byPlace) };
}

/** TAKE - the pure reducer: the mount out of the list, answered with it, or `no-display`. */
export function displayRoomTake(mounts, id) {
  const list = mounts ?? [];
  const mount = list.find((m) => m.id === id) ?? null;
  if (!mount) return { error: 'no-display' };
  return { ok: true, mount, mounts: list.filter((m) => m.id !== id) };
}

/**
 * THE EMPTIED SLOT'S OUTLINE - what stays when a piece is taken, so it is easy to put back: the slot and its kind, at
 * the faint alpha the rule names. The host draws it at displaySlotFrame; the law only names it.
 */
export function displayOutlineOf(fixture, fixtureId, n) {
  const slot = displaySlotAt(fixture, n);
  return slot ? { fixture: fixtureId, n, kind: slot.kind, alpha: T['housing.display.outline_alpha'] } : null;
}

/**
 * WHERE SLOT `n` SITS ON ITS FIXTURE - an offset `[x, y, z]` and a turn `[yaw, pitch, spin]` in the FIXTURE'S OWN
 * frame (the host composes it with the fixture piece's placement, decorMountFrame for a hanging on a wall), metres,
 * off the fixture's radius: a hook's, a rack's and a shield wall's slots in a row across the width; a stand's stacked
 * top to bottom (the knight's armour: helm first); a shelf's and a case's in a grid; a floor's in a ring. Every piece
 * stands DECOR-B's lift out of the fixture, as a mount stands off its wall. Deterministic, so every client hangs the
 * same wall. Null past the slots.
 */
export function displaySlotFrame(fixture, n, radius) {
  const slots = displaySlotList(fixture);
  if (!slots[n] || !(radius > 0)) return null;
  const total = slots.length;
  const spread = T['housing.display.slot_spread'];
  const lift = T['housing.display.slot_lift'];
  const width = 2 * radius * spread;
  let offset;
  let rot = [0, 0, 0];
  switch (fixture.display) {
    case 'wall-hook':
    case 'rack':
      offset = [total === 1 ? 0 : (n / (total - 1) - 0.5) * width, 0, lift];
      break;
    case 'stand':
      offset = [0, 2 * radius * (1 - (n + 0.5) / total), lift];
      break;
    case 'shelf':
    case 'case': {
      const cols = Math.max(1, Math.ceil(Math.sqrt(total)));
      const rows = Math.ceil(total / cols);
      const c = n % cols;
      const r = Math.floor(n / cols);
      offset = [cols === 1 ? 0 : (c / (cols - 1) - 0.5) * width, 2 * radius * (1 - (r + 0.5) / rows), lift];
      break;
    }
    default: {   // floor: a ring
      const a = (n / total) * Math.PI * 2;
      offset = [Math.sin(a) * radius * spread, 0, Math.cos(a) * radius * spread];
      rot = [round((a * 180) / Math.PI, 1), 0, 0];
    }
  }
  return { offset: offset.map((v) => round(v, 3)), rot };
}

/** The access ladder HOUSING-DESIGN.md 7.1 names - the host or the service resolves the actor's role (HOUSE-BAY's
 *  accessLaw when it lands; until then the home's own facts: its owner, the guild roster, decorAccess's friends), the
 *  law judges by it. `guild` is a member of the house's guild at the roster's rank; `tenant` is a co-owner of their
 *  own room alone (the host says `tenant` inside it). */
export const DISPLAY_ROLES = Object.freeze(['owner', 'co-owner', 'guild', 'friend', 'party', 'tenant', 'banned', 'anyone']);

/** A GUILD HOUSE'S RULE - the rank at most (0 = master) each act asks of a member - projected over the defaults
 *  (`housing.guild.build_rank` to hang, as to build; `housing.display.{take,put}_rank` to take and put), or null. */
export function displayRulesOf(raw) {
  const d = { hang: T['housing.guild.build_rank'], take: T['housing.display.take_rank'], put: T['housing.display.put_rank'] };
  if (raw === null || raw === undefined) return d;
  if (typeof raw !== 'object') return null;
  const out = { ...d };
  for (const act of DISPLAY_ACTS) {
    if (raw[act] === undefined) continue;
    if (!guildRankOk(raw[act])) return null;
    out[act] = raw[act];
  }
  return out;
}

/**
 * WHO MAY - the one judgement both ends make, HOUSING-DESIGN 7.1's ladder read with the guild's ranks (10, 16).
 * `act` hang / take / put; `role` the actor's on the ladder; `rank` their rank on the roster when the role is `guild`
 * (never the request's); `rules` the house's (displayRulesOf); `mount` the mount a take or put concerns (its `owner`);
 * `by` the actor's holder.
 *   owner, co-owner, tenant (in their room): everything.
 *   guild: hang at the build rank at most; the guild's piece down or back at the take / put rank at most; their OWN
 *   piece always (the rule's `own_take`); past the rank `display-rank`.
 *   friend: their OWN pieces alone - hung, taken, put; another's refused `display-shut`, and a take so refused
 *   carries `unfriend: true` (7.3: the friend role is lost at once; the host or the service drops it and the log says).
 *   party, anyone, banned: nothing (`display-shut`).
 * @param {{ act?: string, role?: string, rank?: number|null, rules?: any, mount?: any, by?: string|null }} [ask]
 */
export function displayMay({ act, role = 'anyone', rank = null, rules = null, mount = null, by = null } = {}) {
  if (!DISPLAY_ACTS.includes(act) || !DISPLAY_ROLES.includes(role)) return { error: 'display-rule' };
  if (role === 'owner' || role === 'co-owner' || role === 'tenant') return { ok: true };
  const own = !!mount && mount.owner !== DISPLAY_OWNER_GUILD && mount.owner === by;
  if (role === 'guild') {
    if (!guildRankOk(rank)) return { error: 'display-shut' };
    const r = displayRulesOf(rules);
    if (!r) return { error: 'display-rule' };
    if ((act === 'take' || act === 'put') && own && T['housing.display.own_take'] === 1) return { ok: true };
    return rank <= r[act] ? { ok: true } : { error: 'display-rank' };
  }
  if (role === 'friend') {
    if (act === 'hang' || (own && T['housing.display.own_take'] === 1)) return { ok: true };
    return act === 'take' && T['housing.friend_theft_unfriend'] === 1 ? { error: 'display-shut', unfriend: true } : { error: 'display-shut' };
  }
  return { error: 'display-shut' };
}

/** Whether an actor may SET a guild house's rule - an owner (a hall's master), or a member at the build rank at most. */
export const displayMaySetRules = (role, rank = null) => role === 'owner' || (role === 'guild' && guildRankOk(rank) && rank <= T['housing.guild.build_rank']);

/**
 * THEFT - the owner: "taking a piece that is not yours where you have no right is theft under the existing
 * justice/crime systems" (HOUSING-DESIGN 7.3). A take the law refused to someone with NO STANDING in the house - the
 * public, the owner's party, a banned player - is the crime; a member past their rank, or a friend past their own
 * things, is refused and nothing more (the house's own justice: the log, the unfriending). Answers the crime id, or
 * null. The offline host asks `displayTheftOffline()` first.
 * @param {{ may?: { ok?: boolean, error?: string }|null, role?: string }} [ask]
 */
export function displayTakeIsTheft({ may, role = 'anyone' } = {}) {
  if (!may || may.ok) return null;
  return role === 'party' || role === 'anyone' || role === 'banned' ? DISPLAY_THEFT_CRIME : null;
}
/** Whether the offline host marks a wrongful take as the crime (the rule's switch). */
export const displayTheftOffline = () => T['housing.display.theft_offline'] === 1;

/** Whether online custody is the service's bin (the rule's switch); offline it is always the save's. */
export const displayCustodyOf = ({ online = false } = {}) => (online && T['housing.display.bin_online'] === 1 ? 'bin' : 'pool');

/**
 * A LOG ROW - every take-down and return (and hang) in a hall, as the service keeps it: when, the act, who, the mount,
 * the slot and the item's numbers, whose it was. Projected, or null.
 */
export function displayLogOf(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const { at, act, by, mount, fixture, n, item, owner } = raw;
  if (!int(at, 0, Number.MAX_SAFE_INTEGER) || !DISPLAY_ACTS.includes(act)) return null;
  if (typeof by !== 'string' || !DISPLAY_HOLDER_RE.test(by)) return null;
  if (typeof mount !== 'string' || !DECOR_ID_RE.test(mount) || typeof fixture !== 'string' || !DECOR_ID_RE.test(fixture)) return null;
  if (!int(n, 0, T['housing.display.slots_max'] - 1)) return null;
  const own = decorItemOf(item);
  if (!own) return null;
  if (owner !== DISPLAY_OWNER_GUILD && (typeof owner !== 'string' || !DISPLAY_HOLDER_RE.test(owner))) return null;
  return { at, act, by, mount, fixture, n, item: own, owner };
}

/** The log kept: the newest first, at most the rule's count. */
export function displayLogKeep(list, row) {
  const out = [row, ...(list ?? [])];
  return out.length > T['housing.display.log_keep'] ? out.slice(0, T['housing.display.log_keep']) : out;
}

/**
 * OWNERSHIP CHANGES - a sale, an eviction, a plot lost: every mount goes back to its owner, as the existing "Back to
 * pack" rule returns a stood thing. Groups a room's mounts by owner: `[[owner, [mounts]]]`, the guild's under
 * `guild` (the treasury's vault is the host's to choose - the law names whose).
 */
export function displayReturnOf(mounts) {
  const by = new Map();
  for (const m of mounts ?? []) {
    const list = by.get(m.owner) ?? [];
    list.push(m);
    by.set(m.owner, list);
  }
  return [...by.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}

/** The lowest rank word the roster knows - for a rule's bound in words. */
export const DISPLAY_RANK_BOUNDS = Object.freeze({ master: GUILD_RANK_MASTER, recruit: GUILD_RANK_RECRUIT });
