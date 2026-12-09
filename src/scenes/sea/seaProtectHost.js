// @ts-check
// SEA-H2 (GUILD-SEA-C's hosts; GUILD-SEA-PLAN 3, 11.2): THE PROTECTION HOST - the protection book stood on the world's
// seams, composed BESIDE A's convoy host and B3's trade book and never over them: the deed receipts the naval host's
// law reckons (an AI pirate ended by my hand - the claimant's word until the relay signs them, S74), the rooms my socket
// stood in (a patrol's evidence, the same word), a knightly order's hired ship stood out through NAVAL-H's summon seam
// once at the quay, the legs my convoy sailed counted at every arrival, and the EVIDENCE DOOR: every claim the book makes
// carries what the host kept, so the book (net/sea/seaProtectionBook.js) is never edited. Off, every answer is nothing.
//
// deps = the book's (client (the raw seaProtectClient door), on, holder, guild, rid, nowS, port, worth, hold, gold, wars,
//        say) + { convoy() -> my roster | null, summon(rec) -> an escort's id | null (naval.summonEscort), room() -> the
//        hub room my socket is in | null, laneRooms(lane) -> the lane's cell rooms (S74's map; [] until it lands),
//        lanes() -> the lane keys at this port, day() }
import { createSeaProtectionBook, SEA_PROTECT_ROW } from '../../net/sea/seaProtectionBook.js';
import { deedReceiptOf, DEED_KINDS_ENDED } from '../../net/sea/seaEscortReceipts.js';
import { orderOf, PROTECTION_KIND, seaProtectionLegsDone } from '../../net/sea/seaProtectionLaw.js';
import { SEA_STATE } from '../../net/sea/seaContractLaw.js';
import { SEA_PROTECT_TUNABLES as T } from '../../net/sea/seaProtectTunables.js';
import { hashKey } from '../../net/wire.js';
import { HULL } from '../../systems/naval/navalShips.js';
import { t } from '../../systems/textManager.js';

/** The naval host's act -> the receipt's kind (captainLedger DEED_STANDING's three). */
export const DEED_OF_ACT = Object.freeze({ sink: 'sunk', board: 'taken', repel: 'repelled' });
/** An order's ship is the navy class of this hull (navalV2Host escortSpec stands `navy` of `rec.hull`: the Navy Cutter). */
export const ORDER_ESCORT_HULL = HULL.SmallShip;
export const SEA_PROTECT_HOST_TEXT = Object.freeze({
  orderStands: (order) => t('sea.protect.orderStands', '{order}\'s ship stands out to escort your convoy - hoist a signal from the helm.', { order }),
});

export function createSeaProtectHost(deps) {
  const on = () => !!deps.on?.();
  const nowS = () => Math.floor(deps.nowS?.() ?? 0);
  const holder = () => deps.holder?.() ?? null;
  /** @type {any[]} */ const receipts = [];
  /** @type {{ room: string, enterS: number, leaveS?: number }[]} */ const presence = [];
  /** @type {Map<string, string>} */ const summoned = new Map();
  /** @type {Map<string, number>} */ const legs = new Map();
  const keep = (list, n) => { while (list.length > n) list.shift(); };
  const receiptsFor = (who) => receipts.filter((r) => r.by === who);
  const rowsOf = () => { const b = book.book(); return b ? [...(b.contracts ?? []), ...(b.held ?? []), ...(b.writs ?? []), ...(b.offers ?? [])] : []; };
  const contractOf = (id) => rowsOf().find((c) => c.id === id) ?? null;
  const bountyOf = (id) => { const b = book.book(); return b ? [...(b.bounties ?? []), ...(b.bountiesHere ?? [])].find((x) => x.id === id) ?? null : null; };
  /** The receipt of a named pirate's END in my name, the newest - a bounty's claim. */
  const receiptOfEnd = (seed) => receiptsFor(holder()).filter((r) => r.ship === seed && DEED_KINDS_ENDED.includes(r.kind)).at(-1) ?? null;
  const presenceRows = () => presence.map((p) => ({ room: p.room, enterS: p.enterS, ...(p.leaveS != null ? { leaveS: p.leaveS } : {}) }));

  // THE EVIDENCE DOOR: the book's door with the host's word folded into the claims the service judges on evidence
  const client = deps.client;
  const door = {
    ...client,
    list: (req) => client.list({ ...req, lanes: deps.lanes?.() ?? [], day: deps.day?.() ?? null }),
    patrolClaim: (req) => client.patrolClaim({ ...req, presence: presenceRows(), laneRooms: deps.laneRooms?.(contractOf(req.contract)?.terms?.lane ?? '') ?? [], receipts: receiptsFor(holder()) }),
  };
  const book = createSeaProtectionBook({ ...deps, client: door });
  const mineToProtect = (c) => c.kind === PROTECTION_KIND && (c.poster_id === holder() || (deps.guild?.()?.id != null && c.poster_id === deps.guild().id)) && (c.state === SEA_STATE.accepted || c.state === SEA_STATE.underway);

  /** The naval host's law reckoning an AI pirate's end by my hand (chargePlayer's `cap.receipt`): kept as the receipt the relay will sign. */
  function receipt(ev) {
    if (!on() || !ev || ev.faction !== 'pirate') return null;
    const kind = DEED_OF_ACT[ev.act];
    const r = kind ? deedReceiptOf({ kind, ship: String(ev.seed ?? ''), by: holder(), at: nowS() }) : null;
    if (!r) return null;
    receipts.push(r);
    keep(receipts, T['seaProtect.host.receiptsKept']);
    return r;
  }
  /** The hub room my socket stands in (polled each frame): the open row closed, the next opened. */
  function room(key) {
    const open = presence.at(-1);
    if (open && open.leaveS == null && open.room === key) return;
    if (open && open.leaveS == null) open.leaveS = nowS();
    if (typeof key === 'string' && key) { presence.push({ room: key, enterS: nowS() }); keep(presence, T['seaProtect.host.presenceKept']); }
  }
  /** A knightly order's ship hired at the post stood out once, at the quay, for my convoy's protection. */
  function summonOrders() {
    if (!deps.port?.() || !deps.summon) return;
    const convoy = deps.convoy?.()?.id ?? null;
    for (const c of rowsOf()) {
      if (!mineToProtect(c) || c.holder_kind !== 'ai' || !c.terms?.order || summoned.has(c.id) || (c.convoy_id && convoy && c.convoy_id !== convoy)) continue;
      const order = orderOf(c.terms.order);
      if (!order) continue;
      const id = deps.summon({ uid: hashKey(c.id), hull: ORDER_ESCORT_HULL, variant: 0, name: order.name, crown: order.crown, order: order.key, contract: c.id });
      if (!id) continue;
      summoned.set(c.id, id);
      deps.say?.(SEA_PROTECT_HOST_TEXT.orderStands(order.name));
    }
  }
  /** My convoy's arrival, read after the land host's: a leg sailed on every protection I posted; the legs done, the claim. */
  function arrived() {
    if (!on()) return;
    for (const c of rowsOf()) {
      if (!mineToProtect(c)) continue;
      const n = (legs.get(c.id) ?? 0) + 1;
      legs.set(c.id, n);
      if (seaProtectionLegsDone(c, n)) book.doneProtection(c.id, n, receiptsFor(c.holder_kind === 'guild' ? c.captain ?? c.holder_id : c.holder_id));
    }
  }
  function frame() {
    if (!on()) return;
    if (deps.room) room(deps.room() ?? null);
    summonOrders();
  }
  /** The book's rows with the host's evidence under every press the law judges on it. */
  function rows() {
    const r = book.rows();
    if (!r) return null;
    const press = (row, id, extra = {}) => {
      if (row === SEA_PROTECT_ROW.claimBounty) return r.press(row, id, { receipt: receiptOfEnd(bountyOf(id)?.pirate_seed ?? ''), ...extra });
      if (row === SEA_PROTECT_ROW.doneProtection) { const c = contractOf(id); return r.press(row, id, { arrivals: legs.get(id) ?? 0, receipts: receiptsFor(c?.captain ?? c?.holder_id ?? ''), ...extra }); }
      return r.press(row, id, extra);
    };
    return { ...r, press };
  }
  const escortBonus = (contractId) => book.escortBonus(contractId, receiptsFor(holder()));

  return {
    on, book, receipt, room, arrived, frame, rows, escortBonus,
    refresh: () => book.refresh(), record: () => book.record(), version: () => book.version(),
    receipts: () => receipts.map((r) => ({ ...r })), presence: presenceRows, summoned: () => [...summoned], legsOf: (id) => legs.get(id) ?? 0,
    clear() { book.clear(); receipts.length = 0; presence.length = 0; summoned.clear(); legs.clear(); },
  };
}
