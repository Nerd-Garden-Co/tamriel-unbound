// @ts-check
// THE ORDER WINDOW on a shop - the mod's RepairOrderWindow / TailorOrderWindow flow as
// the game's own windows (ChoiceWindow = DaggerfallListPickerWindow, InputMessageBox = the pay asked, a parchment box =
// OfferOrderPopupBox): my orders here (pick up a ready one), place an order (a group, a piece, a quality, the materials,
// the pay, the quote, the thanks), and online the open orders a crafter may claim. Every answer is the book's (orderBook.js).
import { ChoiceWindow } from '../talkWindow.js';
import { InputMessageBoxWindow } from '../inputMessageBox.js';
import { ORDER_TEXT } from '../../net/orders/orderText.js';
import { orderGroupsFor, orderRecipesInGroup, orderShopOf, inputsOf } from '../../net/orders/orderShops.js';
import { ORDER_STATE } from '../../net/orders/orderLaw.js';
import { takesQuality, QUALITY_NAMES } from '../../net/recipeLaw.js';
import { t } from '../../systems/textManager.js';

const PAGE = 8;
const DIGITS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8'];
/**
 * A list of rows paged eight at a time, N for the next page, Escape back.
 * @param {string[]} lines @param {any[]} rows
 * @param {{ page?: number, onPick: (row: any) => void, onBack?: ((page: number) => void)|null, label?: (row: any) => string }} o
 */
export function pagedChoice(lines, rows, { page = 0, onPick, onBack = null, label = (r) => String(r) }) {
  const slice = rows.slice(page * PAGE, page * PAGE + PAGE);
  const options = slice.map((r, i) => ({ code: DIGITS[i], label: `${i + 1} - ${label(r)}`, action: () => onPick(r) }));
  if (rows.length > (page + 1) * PAGE) options.push({ code: 'KeyN', label: t('orders.window.next', 'N - more'), action: () => onBack?.(page + 1) });
  options.push({ code: 'Escape', label: t('orders.window.back', 'Esc - back'), action: () => onBack?.(-1) });
  return new ChoiceWindow({ lines, options });
}

/**
 * @param {{ book: any, shop: { key: string, type: number, quality: number }, mount: (win: any) => void, say?: (text: string) => void }} o
 */
export function openOrderWindow({ book, shop, mount, say = () => {} }) {
  const row = orderShopOf(shop.type);
  if (!row || !book?.on?.()) { say(ORDER_TEXT.refusal('order-shop')); return false; }
  const main = async () => {
    await book.refresh(shop);
    const mine = book.mine(shop);
    const options = [];
    for (const o of mine.slice(0, 4)) {
      const done = o.state === ORDER_STATE.ready || o.state === ORDER_STATE.delivered;
      options.push({ code: DIGITS[options.length], label: `${options.length + 1} - ${done ? ORDER_TEXT.button(shop.type, true) : ORDER_TEXT.state(o.state)}: ${o.pattern}`, action: () => { if (done) void collect(o); else { say(book.waitLine(o)); void main(); } } });
    }
    options.push({ code: 'KeyO', label: `O - ${ORDER_TEXT.button(shop.type, false)}`, action: () => void groups() });
    if (book.online()) options.push({ code: 'KeyC', label: t('orders.window.claims', 'C - orders to take ({n})', { n: book.open(shop).length }), action: () => void claims(0) });
    options.push({ code: 'Escape', label: t('orders.window.leave', 'Esc - leave'), action: () => {} });
    mount(new ChoiceWindow({ lines: [t('orders.window.title', 'The order book')], options }));
  };
  const collect = async (o) => { const r = await book.collect(o.id); if (r?.ok) say(ORDER_TEXT.state('collected')); await main(); };
  const groups = async (page = 0) => {
    const gs = orderGroupsFor(shop.type, shop.quality);
    if (!gs.length) { say(ORDER_TEXT.capacity()); return main(); }
    mount(pagedChoice([t('orders.window.what', 'What would you have made?')], gs, { page, label: (g) => ORDER_TEXT.groups(g), onPick: (g) => void pieces(g, 0), onBack: (p) => (p < 0 ? main() : groups(p)) }));
  };
  const pieces = async (group, page = 0) => {
    const rs = orderRecipesInGroup(shop.type, shop.quality, group);
    if (!rs.length) { say(ORDER_TEXT.capacity()); return groups(); }
    mount(pagedChoice([ORDER_TEXT.groups(group)], rs, { page, label: (r) => r.name, onPick: (r) => void quality(r), onBack: (p) => (p < 0 ? groups() : pieces(group, p)) }));
  };
  const quality = async (r) => {
    if (!takesQuality(r)) return materials(r, null);
    const qs = [1, 2, 3];
    mount(pagedChoice([t('orders.window.quality', 'How fine a {name}?', { name: r.name })], qs, { label: (q) => QUALITY_NAMES[q], onPick: (q) => void materials(r, q), onBack: () => pieces(group0(r), 0) }));
  };
  const group0 = (r) => orderGroupsFor(shop.type, shop.quality).find((g) => orderRecipesInGroup(shop.type, shop.quality, g).some((x) => x.id === r.id)) ?? '';
  const materials = async (r, q) => {
    const held = inputsOf(r).every((i) => (book.stores?.(i.key) ?? 0) >= i.n);
    if (!held) return pay(r, q, false);
    mount(new ChoiceWindow({
      lines: [t('orders.window.materials', 'Will you supply the materials? ({list})', { list: inputsOf(r).map((i) => `${i.n} ${i.key}`).join(', ') })],
      options: [
        { code: 'KeyY', label: t('orders.window.yes', 'Y - yes, from my Stores'), action: () => void pay(r, q, true) },
        { code: 'KeyN', label: t('orders.window.no', 'N - no, the shop buys them'), action: () => void pay(r, q, false) },
        { code: 'Escape', label: t('orders.window.back', 'Esc - back'), action: () => void quality(r) },
      ],
    }));
  };
  const pay = async (r, q, supplied) => {
    const quote = book.quote(shop, r.id, supplied);
    if (!quote) return main();
    if (!book.online()) return confirm(r, q, supplied, quote.fee, quote);
    mount(new InputMessageBoxWindow({
      lines: [t('orders.window.pay', 'What will you pay a crafter? (the smith asks {fee} after a week)', { fee: quote.fee })], label: t('orders.window.payLabel', 'Gold:'), numeric: true, value: String(quote.fee),
      onSubmit: (v) => void confirm(r, q, supplied, Math.max(1, Number.parseInt(v, 10) || 0), quote), onCancel: () => void main(),
    }));
  };
  const confirm = async (r, q, supplied, gold, quote) => {
    const fallback = quote.able;
    const escrow = fallback ? Math.max(gold, quote.fee) : gold;
    mount(new ChoiceWindow({
      lines: quote.able ? ORDER_TEXT.quote(r.name, quote.days, escrow) : [t('orders.window.humanOnly', 'No smith here can make a {name}; a crafter may take it for {gold} gold.', { name: r.name, gold }), '', t('orders.quote.sound', 'Sound good?')],
      options: [
        { code: 'KeyY', label: t('orders.window.yes.short', 'Y - yes'), action: () => void place(r, q, supplied, gold, fallback) },
        { code: 'KeyN', label: t('orders.window.no.short', 'N - no'), action: () => void main() },
      ],
    }));
  };
  const place = async (r, q, supplied, gold, fallback) => {
    const res = await book.post(shop, { recipe: r.id, quality: q, pay: gold, supplied, fallback });
    if (res?.ok) say(ORDER_TEXT.thanks(res.order?.npc_days ?? 1));
    await main();
  };
  const claims = async (page = 0) => {
    const rs = book.open(shop);
    mount(pagedChoice([t('orders.window.claimsTitle', 'Orders on the board')], rs, { page, label: (o) => `${o.pattern}${o.quality != null ? ` (${QUALITY_NAMES[o.quality]}+)` : ''} - ${o.pay} gold`, onPick: (o) => void claim(o), onBack: (p) => (p < 0 ? main() : claims(p)) }));
  };
  const claim = async (o) => { const r = await book.claim(o.id); if (r?.ok) say(ORDER_TEXT.state('claimed')); await main(); };
  void main();
  return true;
}
