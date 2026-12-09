// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the sigil broker - its stock and its sale, the insignia adopted, bought and worn (the world.js split, WORLD-SPLIT section 3).
// makeContestsSigil(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { createBrokerOverlay } from '../../ui/brokerDoor.js';
import { brokerBought, brokerDay, brokerStock, insigniaSale, lockedStonesIn, makeBrokerSale, spendableStonesIn, stoneCount, stonesText } from '../../systems/sigil/sigilBroker.js';
import { cannotCarryText, planTake } from '../../systems/item/itemTransfer.js';
import { audio } from '../../systems/audio.js';
import { playerEntity, surfacePlayer } from '../../characters/playerEntity.js';
import { SOUND } from '../../systems/soundClips.js';
import { adoptIdentity as adoptSessionIdentity, buyInsignia, equipTitle, readAccount, accountRefusalText } from '../../net/accountClient.js';
import { INSIGNIA, insigniaRefusal } from '../../net/insignia.js';
import { itemLongName } from '../../systems/item/itemInfo.js';
import { appStorage } from '../../systems/appStorage.js';
import { TITLE_TEXT } from '../../ui/playerBadge.js';
import { insigniaIo } from './realmIo.js';

export function makeContestsSigil(cx) {
  const { _mode, saveSoon, townTalk } = cx;

  /**
   * The sigil broker (scenes/sigilBrokerPool.js): caged at the faithful's circle from the omen to midnight, and free
   * once every one of them fell (scenes/riteHost.js isCleared), online alone as the gate is: her body, her cage, her
   * post, her box and her name, and the press that opens her window (ui/brokerDoor.js). The stock is the UTC day's of
   * the shared clock (systems/sigil/sigilBroker.js), minted once a day and read by the window; the sale is the law's,
   * made on the pack (the unlocked stones out, a fresh mint of the piece in, the offer marked) behind the pack's own
   * carry gate (itemTransfer.js planTake), and it clinks as every concluded deal does (nativeTrade.js).
   */
  const _brokerNow = () => Date.now() + cx._sharedOffsetMs;

  let _brokerStock = null;
  const brokerStockNow = () => {
    const day = brokerDay(_brokerNow());
    if (_brokerStock?.day !== day) _brokerStock = { day, offers: brokerStock(day) };
    return _brokerStock.offers;
  };
  const brokerBuy = (offer) => {
    if (!cx.sigilBroker?.stands() || _mode() !== 'exterior') return { ok: false, reason: 'gone' };   // a window left open as midnight took her sells nothing, nor one on her cage - nor one carried off the street (AUDIT SET W2)
    playerEntity.items = playerEntity.items || [];
    const sale = makeBrokerSale(offer, {
      items: playerEntity.items, day: brokerDay(_brokerNow()),
      canCarry: (item, rest) => planTake(item, { bag: rest, entity: playerEntity, dryRun: true }).ok,
    });
    if (!sale.ok) return sale.reason === 'heavy' ? { ...sale, text: cannotCarryText() } : sale;
    audio.playOneShot(SOUND.GoldPieces, 1);
    surfacePlayer();
    return sale;
  };
  /** (Nerd-Garden-Co: "Add a brand new title to the broker and a new addition (the aura) ... These items should be
   *  expensive and sought after"): THE BROKER'S INSIGNIA (net/insignia.js) - the Gatebreaker title,
   *  bought once for Sigil Stones and kept by the ACCOUNT. What the account owns and wears is the service's (asked each
   *  time her window opens - `insigniaLoad`); a sale is two halves, the service's (it records it, the account's closed
   *  gates paying - server-account/src/accounts.js buyInsignia) and the pack's (its stones held before the service is
   *  asked, and given back unless it holds the sale - systems/sigil/sigilBroker.js insigniaSale); wearing
   *  one is the account card's own door (equipTitle), and my own name shows it at once - the room sees it from the
   *  next hello the token signs. */
  let _insignia = { loaded: false, busy: false, held: [], title: null };
  const insigniaAdopt = (w) => { if (w && typeof w === 'object') _insignia = { ..._insignia, loaded: true, held: Array.isArray(w.insignia) ? w.insignia : _insignia.held, title: w.title ?? null }; };
  async function insigniaLoad() {
    const io = insigniaIo();
    if (!io) { _insignia = { ..._insignia, loaded: true, held: [], title: null }; return; }
    try { const r = await readAccount(io); if (r.ok) insigniaAdopt(r.data?.wardrobe); } catch { /* the rows say they cannot tell */ }
  }
  /** The rows the window draws: each offer, its word, whether the account owns and wears it. */
  const insigniaRows = () => INSIGNIA.map((o) => ({
    ...o, name: TITLE_TEXT[o.key] ?? o.key,
    owned: _insignia.held.includes(o.id), worn: _insignia.title === o.key,
  }));
  /** My own badge, at once, off the service's answer to a wear - before the next mint says it: the session's own door
   *  (the title my own lines wear) and the stored session's, through their own readers, never a word the vocabulary
   *  does not hold. */
  const insigniaSelf = (answer, secret) => {
    cx.online?.adoptIdentity?.({ title: _insignia.title, glyphs: cx.online.glyphs, level: cx.online.lv });
    adoptSessionIdentity(appStorage(), { glyphs: answer?.glyphs, glyphsOff: answer?.glyphsOff, secret });   // less the ones taken off
  };
  async function insigniaBuy(offer) {
    if (_insignia.busy) return { ok: false, text: 'The Broker is busy.' };   // WB13b
    const io = insigniaIo();
    const why = insigniaRefusal(offer, { held: _insignia.held, stones: stoneCount(spendableStonesIn(playerEntity.items ?? [])), online: !!io && !!cx.online });
    if (why === 'owned') return { ok: false, text: 'Your account already owns that.' };
    if (why === 'offline') return { ok: false, text: 'Sign in and go online to buy insignia.' };
    if (why === 'stones') return { ok: false, text: `You need ${stonesText(offer.price)}.` };
    if (why) return { ok: false, text: 'The Broker will not sell that.' };
    _insignia.busy = true;
    try {
      playerEntity.items = playerEntity.items || [];
      // AUDIT WB9 (insignia F1, F2): the pack's price held FIRST and given back unless the service holds the sale (a lost
      // answer asked after), and a held sale saved at once - PROF-SAVE's door (systems/sigil/sigilBroker.js insigniaSale)
      const r = await insigniaSale(offer, {
        items: playerEntity.items, buy: (id) => buyInsignia(io, id), save: () => saveSoon.changed(),
        held: async (id) => { const a = await readAccount(io); const w = a.ok ? a.data?.wardrobe : null; return Array.isArray(w?.insignia) && w.insignia.includes(id) ? w : null; },
      });
      if (!r.ok) return { ok: false, text: r.error === 'stones' ? `You need ${stonesText(offer.price)}.` : r.error === 'short' ? accountRefusalText('short') : accountRefusalText(r.error) };
      insigniaAdopt(r.data);
      audio.playOneShot(SOUND.GoldPieces, 1);
      surfacePlayer();
      const name = insigniaRows().find((x) => x.id === offer.id)?.name ?? offer.key;
      return { ok: true, text: `Bought: ${name}, for ${stonesText(offer.price)}.` };   // BROKER_SOLD's own - the button turns to Wear
    } catch { return { ok: false, text: accountRefusalText('offline') }; } finally { _insignia.busy = false; }
  }

  async function insigniaWear(offer) {
    if (_insignia.busy) return { ok: false, text: 'The Broker is busy.' };
    const io = insigniaIo();
    if (!io) return { ok: false, text: 'Sign in to wear insignia.' };
    const row = insigniaRows().find((x) => x.id === offer.id);
    if (!row?.owned) return { ok: false, text: 'Your account does not own that.' };
    _insignia.busy = true;
    try {
      const want = row.worn ? null : row.key;
      const r = await equipTitle(io, want);
      if (!r.ok) return { ok: false, text: accountRefusalText(r.error) };
      insigniaAdopt(r.data);
      insigniaSelf(r.data, io.secret);
      return { ok: true, text: want ? `Wearing ${row.name}.` : `${row.name} taken off.` };
    } catch { return { ok: false, text: accountRefusalText('offline') }; } finally { _insignia.busy = false; }
  }
  const openBroker = () => {
    const win = createBrokerOverlay({
      stock: brokerStockNow, day: () => brokerDay(_brokerNow()), now: _brokerNow,
      items: () => spendableStonesIn(playerEntity.items ?? []), locked: () => stoneCount(lockedStonesIn(playerEntity.items ?? [])),   // SS1: a locked stack counts whole
      bought: () => brokerBought(brokerDay(_brokerNow())), buy: brokerBuy,
      wearer: playerEntity, nameOf: (item) => itemLongName(item),
      insignia: insigniaRows, insigniaLoad, buyInsignia: insigniaBuy, wearInsignia: insigniaWear, insigniaBusy: () => _insignia.busy,   // WB9g
    });
    if (win) townTalk.showOverlay(win);
  };

  return { _brokerNow, openBroker };
}
