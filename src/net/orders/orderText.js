// @ts-check
// the order service's words - the mod's own lines where it had them, every key literal
// for the extractor.
import { t } from '../../systems/textManager.js';
import { BUILDING_TYPES } from '../../world/buildingNames.js';

export const ORDER_TEXT = Object.freeze({
  /** GetButtonLabel: ORDER WEAPON / ORDER ARMOR / ORDER ITEM, or PICK UP ORDER when this shop holds a ready one. */
  button: (buildingType, ready = false) => (ready ? t('orders.button.pickUp', 'Pick up order')
    : buildingType === BUILDING_TYPES.WeaponSmith ? t('orders.button.weapon', 'Order weapon')
      : buildingType === BUILDING_TYPES.Armorer ? t('orders.button.armor', 'Order armor') : t('orders.button.item', 'Order item')),
  state: (s) => ({
    posted: t('orders.state.posted', 'On the board'), claimed: t('orders.state.claimed', 'Taken by a crafter'), delivered: t('orders.state.delivered', 'Delivered - collect it'),
    npc_pending: t('orders.state.npcPending', 'The smith is buying the materials'), npc_making: t('orders.state.npcMaking', 'The smith is making it'), ready: t('orders.state.ready', 'Ready - collect it'),
    collected: t('orders.state.collected', 'Collected'), cancelled: t('orders.state.cancelled', 'Canceled'), expired: t('orders.state.expired', 'Lapsed'), disputed: t('orders.state.disputed', 'Disputed'),
  })[s] ?? s,
  /** OfferOrderPopupBox's five lines. */
  quote: (name, days, cost) => [
    t('orders.quote.ask', 'You want me to make you a {name} eh?', { name }),
    t('orders.quote.days', 'That will take me about {days} days to complete', { days }),
    t('orders.quote.cost', 'and cost you {cost} gold. Payment in advance of course.', { cost }),
    '',
    t('orders.quote.sound', 'Sound good?'),
  ],
  /** StartOrder's thanks. */
  thanks: (days) => (days <= 1 ? t('orders.thanks.tomorrow', 'Thank you. Come back tomorrow.') : t('orders.thanks.days', 'Thank you. Come back in {days} days.', { days })),
  /** OrderButton's wait. */
  wait: (name, days) => (days <= 0 ? t('orders.wait.today', 'Your {name} should be ready later today.', { name })
    : days === 1 ? t('orders.wait.tomorrow', 'Your {name} should be ready tomorrow.', { name }) : t('orders.wait.days', 'Your {name} should be ready in {days} days.', { name, days })),
  boardWait: (name) => t('orders.wait.board', 'Your {name} is on the board for a crafter to take.', { name }),
  capacity: () => t('orders.refuse.capacity', "Sorry, I don't have the capacity to take new orders."),
  afford: () => t('orders.refuse.afford', 'Come back when you can afford my services.'),
  notFound: () => t('orders.refuse.notFound', 'Hm, I can not seem to find your order.'),
  what: () => t('orders.refuse.what', 'What are you talking about?'),
  groups: (g) => ({ 'Short Blades': t('orders.group.shortBlades', 'Short Blades'), 'Long Blades': t('orders.group.longBlades', 'Long Blades'), Axes: t('orders.group.axes', 'Axes'), 'Blunt Weapons': t('orders.group.blunt', 'Blunt Weapons'), 'Missile Weapons': t('orders.group.missile', 'Missile Weapons'),
    chest: t('orders.slot.chest', 'Chest'), legs: t('orders.slot.legs', 'Legs'), feet: t('orders.slot.feet', 'Feet'), cloaks: t('orders.slot.cloaks', 'Cloaks') })[g] ?? g,
  refusal: (why) => ({
    'order-account': t('orders.refuse.account', 'Registered accounts alone may place orders.'), 'order-held': t('orders.refuse.held', 'A held character may order nothing.'),
    'order-holder': t('orders.refuse.holder', 'No character named.'), 'order-shop': t('orders.refuse.shop', 'This shop takes no orders.'), 'order-recipe': t('orders.refuse.recipe', 'No such piece is made.'),
    'order-shop-family': t('orders.refuse.family', 'This shop makes nothing of that kind.'), 'order-quality': t('orders.refuse.quality', 'That piece takes no such quality.'),
    'order-pay': t('orders.refuse.pay', 'Name a price in gold.'), 'order-clock': t('orders.refuse.clock', 'The clock is wrong.'), 'order-posts-full': t('orders.refuse.postsFull', 'You have as many orders out as the board allows.'),
    'order-shop-full': t('orders.refuse.capacity', "Sorry, I don't have the capacity to take new orders."), 'order-stores': t('orders.refuse.stores', 'Your Stores do not hold the materials.'),
    'order-state': t('orders.refuse.state', 'The order does not stand for that.'), 'order-own': t('orders.refuse.own', 'You cannot take your own order.'), 'order-rank': t('orders.refuse.rank', 'You cannot make that yet.'),
    'order-claims-full': t('orders.refuse.claimsFull', 'You hold as many claims as the board allows.'), 'order-barred': t('orders.refuse.barred', 'The board will not have you back yet.'),
    'order-crafter': t('orders.refuse.crafter', 'That claim is not yours.'), 'order-piece': t('orders.refuse.piece', 'That piece does not answer the order.'), 'order-buyer': t('orders.refuse.buyer', 'That order is not yours.'),
    'order-short': t('orders.refuse.afford', 'Come back when you can afford my services.'), 'order-rid': t('orders.refuse.rid', 'A bad request.'), 'not-found': t('orders.refuse.notFound', 'Hm, I can not seem to find your order.'),
    withheld: t('held.withheld', 'This is not open on this realm yet.'), 'no-session': t('orders.refuse.session', 'You are not signed in.'), offline: t('orders.refuse.offline', 'The board could not be reached.'),
  })[why] ?? t('orders.refuse.other', 'The keeper will not have it.'),
});
