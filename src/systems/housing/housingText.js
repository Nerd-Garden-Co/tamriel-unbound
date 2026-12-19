// @ts-check
// the housing words - stages, states, roles, levels, kinds, notices and refusals, every key
// literal for the extractor.
import { t } from '../textManager.js';

// A refusal word shown in the fallback line, cut to its letters, digits and hyphens and at most 40 - readable, not secret.
const refusalCode = (why) => String(why ?? '').replace(/[^a-zA-Z0-9-]/g, '').slice(0, 40);

export const HOUSING_TEXT = Object.freeze({
  collected: (gold) => t('housing.collect.paid', '{gold} gold that was owed to you is back in your purse.', { gold }),
  collectRefusal: (why) => {
    const inRealm = t('housing.collect.realm', 'Your gold is paid out in the realm: join it with this character and visit an inn again.');
    return ({
      withheld: t('held.withheld', 'This is not open on this realm yet.'), 'house-account': t('housing.refuse.account', 'Registered accounts alone may hold a house.'),
      'realm-needed': inRealm, 'no-realm-character': inRealm, 'no-storage': inRealm, lease: inRealm,
      'house-state': t('housing.collect.moved', 'Your purse changed as it was counted; the clerk will count it again.'),
    })[why] ?? t('housing.collect.later', 'The clerk cannot pay out just now; what is owed to you keeps.');
  },
  kind: (k) => ({ townhouse: t('housing.kind.townhouse', 'Townhouse'), shop: t('housing.kind.shop', 'Shop'), workshop: t('housing.kind.workshop', 'Workshop'), hall: t('housing.kind.hall', 'Guild hall'), cottage: t('housing.kind.cottage', 'Cottage'), homestead: t('housing.kind.homestead', 'Homestead'), farm: t('housing.kind.farm', 'Farm'), cabin: t('housing.kind.cabin', 'Cabin'), camp: t('housing.kind.camp', 'Camp'), tower: t('housing.kind.tower', 'Tower'), keep: t('housing.kind.keep', 'Keep'), cabin_ship: t('housing.kind.cabinShip', 'Ship\'s cabin') })[k] ?? k,
  cls: (c) => ({ small: t('housing.class.small', 'Small'), medium: t('housing.class.medium', 'Medium'), large: t('housing.class.large', 'Large'), hall: t('housing.class.hall', 'Hall'), keep: t('housing.class.keep', 'Keep') })[c] ?? c,
  tenure: (x) => ({ deed: t('housing.tenure.deed', 'Deed'), plot: t('housing.tenure.plot', 'Plot'), freehold: t('housing.tenure.freehold', 'Freehold'), lease: t('housing.tenure.lease', 'Lease'), camp: t('housing.tenure.camp', 'Camp') })[x] ?? x,
  stage: (s) => ({ like_new: t('housing.stage.likeNew', 'Like new'), slightly_worn: t('housing.stage.slightlyWorn', 'Slightly worn'), somewhat_worn: t('housing.stage.somewhatWorn', 'Somewhat worn'), fairly_worn: t('housing.stage.fairlyWorn', 'Fairly worn'), greatly_worn: t('housing.stage.greatlyWorn', 'Greatly worn'), collapsing: t('housing.stage.collapsing', 'In danger of collapsing'), released: t('housing.stage.released', 'Released') })[s] ?? s,
  state: (s) => ({ active: t('housing.state.active', 'Kept'), delinquent: t('housing.state.delinquent', 'Upkeep owed'), grace: t('housing.state.grace', 'Notice to quit'), falling: t('housing.state.falling', 'Falling'), released: t('housing.state.released', 'Released'), salvage: t('housing.state.salvage', 'Fallen - salvage'), gone: t('housing.state.gone', 'Gone') })[s] ?? s,
  role: (r) => ({ owner: t('housing.role.owner', 'Owner'), coowner: t('housing.role.coowner', 'Co-owner'), guild: t('housing.role.guild', 'Guild'), friend: t('housing.role.friend', 'Friend'), party: t('housing.role.party', 'Party'), tenant: t('housing.role.tenant', 'Tenant'), banned: t('housing.role.banned', 'Banned'), anyone: t('housing.role.anyone', 'Visitor') })[r] ?? r,
  level: (l) => ({ private: t('housing.level.private', 'Private'), coowners: t('housing.level.coowners', 'Co-owners'), friends: t('housing.level.friends', 'Friends'), guild: t('housing.level.guild', 'Guild'), party: t('housing.level.party', 'Party'), public: t('housing.level.public', 'Public') })[l] ?? l,
  comfort: (c) => ({ green: t('housing.comfort.green', 'Well kept'), amber: t('housing.comfort.amber', 'Upkeep runs low'), red: t('housing.comfort.red', 'Upkeep owed') })[c] ?? c,
  notice: (n, o = {}) => ({
    slightly_worn: t('housing.notice.slightlyWorn', 'Your house at {place} is slightly worn: visit it, or lose it in {days} days.', { place: o.place ?? '', days: o.days ?? 28 }),
    somewhat_worn: t('housing.notice.somewhatWorn', 'Your house at {place} is somewhat worn: its rooms to let are closed; {days} days until it is released.', { place: o.place ?? '', days: o.days ?? 21 }),
    fairly_worn: t('housing.notice.fairlyWorn', 'Your house at {place} is fairly worn: the yard is taken down; {days} days until it is released.', { place: o.place ?? '', days: o.days ?? 14 }),
    greatly_worn: t('housing.notice.greatlyWorn', 'Your house at {place} is greatly worn: its stations are shut; {days} days until it is released.', { place: o.place ?? '', days: o.days ?? 7 }),
    collapsing: t('housing.notice.collapsing', 'Your house at {place} is in danger of collapsing: a day at most until it is released.', { place: o.place ?? '' }),
    released: t('housing.notice.released', 'Your house at {place} has been released; everything in it has gone back to its owners.', { place: o.place ?? '' }),
    delinquent: t('housing.notice.delinquent', 'The upkeep on your {kind} at {place} is owed.', { kind: o.kind ?? '', place: o.place ?? '' }),
    grace: t('housing.notice.grace', 'Your {kind} at {place} stands under notice: pay its upkeep or it falls.', { kind: o.kind ?? '', place: o.place ?? '' }),
    falling: t('housing.notice.falling', 'Your {kind} at {place} is falling: a day until it is gone.', { kind: o.kind ?? '', place: o.place ?? '' }),
    camp_gone: t('housing.notice.campGone', 'Your camp has been struck.'),
    lapsed: t('housing.notice.lapsed', 'Your lease has lapsed; your things have gone back to your pack.'),
    short: t('housing.notice.short', 'Your lease could not be renewed: the bank is short.'),
  })[n] ?? '',
  refusal: (why) => ({
    'place-account': t('housing.refuse.account', 'Registered accounts alone may hold a house.'), 'place-held': t('housing.refuse.held', 'A held character may hold nothing.'), 'place-kind': t('housing.refuse.kind', 'No such building.'),
    'place-class': t('housing.refuse.class', 'No shell of that size is that kind.'), 'place-tenure': t('housing.refuse.tenure', 'That kind is not placed in the open.'), 'place-guild': t('housing.refuse.guild', 'A guild alone raises that, through its officers.'),
    'place-deed': t('housing.refuse.deed', 'You hold no deed of that kind.'), 'place-wilderness': t('housing.refuse.wilderness', 'This ground is not open country.'), 'place-water': t('housing.refuse.water', 'Not on the water.'),
    'place-core': t('housing.refuse.core', 'The march keeps its heart clear.'), 'place-cityPx': t('housing.refuse.city', 'Too near a city.'), 'place-sitePx': t('housing.refuse.site', 'Too near a settlement or a dungeon.'),
    'place-road': t('housing.refuse.road', 'Too near the road.'), 'place-struct': t('housing.refuse.struct', 'Too near another house.'), 'place-keep': t('housing.refuse.keep', 'Too near a keep.'),
    'place-site': t('housing.refuse.ground', 'This ground is spoken for.'), 'place-rise': t('housing.refuse.rise', 'The ground is too steep.'), 'place-shore': t('housing.refuse.shore', 'The shore is too wet to build on.'),
    'place-pixelFull': t('housing.refuse.pixelFull', 'This country holds as many houses as it will.'), 'place-pixelKeeps': t('housing.refuse.pixelKeeps', 'A keep stands here already.'), 'place-towers': t('housing.refuse.towers', 'You hold your tower already.'),
    'place-keeps': t('housing.refuse.keeps', 'Your guild holds its keep already.'), 'place-lockout': t('housing.refuse.lockout', 'The placing tool is locked for an hour after so many refusals.'), 'place-perDay': t('housing.refuse.perDay', 'Enough placing for one day.'),
    'place-replaceHold': t('housing.refuse.replaceHold', 'The last owner may place here again first.'), 'place-collapseHold': t('housing.refuse.collapseHold', 'The ground is still settling where a house fell.'),
    'place-nudge-late': t('housing.refuse.nudgeLate', 'The minutes to nudge it have passed.'), 'place-nudge-far': t('housing.refuse.nudgeFar', 'A nudge is a few steps, not a move.'), 'place-pos': t('housing.refuse.pos', 'Name a place.'),
    'house-cap': t('housing.refuse.cap', 'You hold as many houses as the realm allows.'), 'house-cap-lease': t('housing.refuse.capLease', 'You hold a lease already.'), 'house-cap-camp': t('housing.refuse.capCamp', 'You have a camp pitched already.'),
    'house-cap-tower': t('housing.refuse.capTower', 'You hold your tower already.'), 'house-cap-keep': t('housing.refuse.capKeep', 'Your guild holds its keep already.'), 'house-cap-compound': t('housing.refuse.capCompound', 'The guild compound is as large as the realm allows.'),
    'house-owner': t('housing.refuse.owner', 'That house is not yours to deal with.'), 'house-state': t('housing.refuse.state', 'The house is not open to that.'), 'house-days': t('housing.refuse.days', 'Name whole days.'), 'house-prepay': t('housing.refuse.prepay', 'The coffer is as full as the realm takes.'),
    'house-camp': t('housing.refuse.camp', 'A camp has no coffer.'), 'house-kind': t('housing.refuse.kind', 'No such building.'), 'house-class': t('housing.refuse.class', 'No shell of that size is that kind.'), 'house-expansions-full': t('housing.refuse.expansions', 'The house is expanded as far as it goes.'),
    'house-banned': t('housing.refuse.banned', 'You are not welcome here.'), 'house-deny': t('housing.refuse.deny', 'That is shut to you.'), 'house-shut': t('housing.refuse.shut', 'That is shut to you.'), 'house-rank': t('housing.refuse.rank', 'Your guild rank does not reach that far.'),
    'house-role': t('housing.refuse.role', 'That is the owner\'s to do.'), 'house-act': t('housing.refuse.act', 'No such act.'), 'house-guests': t('housing.refuse.guests', 'Building waits until your guests have left.'), 'house-keys-off': t('housing.refuse.keysOff', 'Keys are not issued on this realm.'),
    'house-keys-full': t('housing.refuse.keysFull', 'Every key is out.'), 'house-list': t('housing.refuse.list', 'Name someone.'), 'house-listed': t('housing.refuse.listed', 'They are on the list already.'), 'house-list-full': t('housing.refuse.listFull', 'The list is full.'), 'house-self': t('housing.refuse.self', 'You are the owner.'),
    'decor-lockdowns-full': t('housing.refuse.lockdowns', 'The house holds as many pieces as its size allows.'), 'decor-secures-full': t('housing.refuse.secures', 'The house holds as many chests as its size allows.'),
    'lease-kind': t('housing.refuse.leaseKind', 'No such lease.'), 'lease-room': t('housing.refuse.leaseRoom', 'No such room.'), 'lease-term': t('housing.refuse.leaseTerm', 'A lease runs a week to three months.'), 'lease-price': t('housing.refuse.leasePrice', 'That price is outside the bounds.'),
    'lease-account': t('housing.refuse.account', 'Registered accounts alone may hold a house.'), 'lease-tenant': t('housing.refuse.leaseTenant', 'Name a tenant.'), 'lease-self': t('housing.refuse.leaseSelf', 'You cannot lease from yourself.'),
    'lease-short': t('housing.refuse.leaseShort', 'Not enough gold in the bank for the term.'), 'lease-state': t('housing.refuse.leaseState', 'The lease is not open to that.'), 'lease-party': t('housing.refuse.leaseParty', 'That lease is not yours.'), 'lease-clock': t('housing.refuse.clock', 'The clock is wrong.'), 'house-clock': t('housing.refuse.clock', 'The clock is wrong.'),
    'inn-off': t('housing.refuse.innOff', 'The innkeeper is letting no beds just now.'), 'inn-bed': t('housing.refuse.innBed', 'That bed is not one the innkeeper lets.'), 'inn-bed-let': t('housing.refuse.innBedLet', 'That bed is let.'),
    'inn-town': t('housing.refuse.innTown', 'You hold a bed in this town already.'), 'inn-seed': t('housing.refuse.innSeed', 'The innkeeper does not know this room as you describe it.'), 'inn-layout': t('housing.refuse.innLayout', 'This town has been laid out anew; that bed is not the one you leased.'),
    'inn-starter': t('housing.refuse.innStarter', 'Your starter weeks were taken by another of your characters; take the bed at its price.'),
    // the inn night and bed-lease refusals the house answers: each a plain reason, never the generic clerk line
    'inn-night': t('housing.refuse.innNight', 'The innkeeper holds no room of yours here tonight.'), 'seq': t('housing.refuse.seq', 'The realm\'s record of you moved while the clerk was writing; try again in a moment.'),
    'house-rid': t('housing.refuse.rid', 'The clerk lost the number of your request; ask again.'), 'lease-rid': t('housing.refuse.rid', 'The clerk lost the number of your request; ask again.'),
    'house-holder': t('housing.refuse.holder', 'The clerk does not know that character.'), 'lease-holder': t('housing.refuse.holder', 'The clerk does not know that character.'),
    'not-found': t('housing.refuse.notFound', 'The clerk finds no such record.'), 'house-town': t('housing.refuse.town', 'The clerk has no such town on the roll.'),
    'house-short': t('housing.refuse.houseShort', 'The house runs short of gold for that.'), 'house-guild': t('housing.refuse.houseGuild', 'That is the guild\'s to do.'),
    'lease-offer': t('housing.refuse.leaseOffer', 'The clerk has no such offer standing.'), 'guild-treasury-short': t('housing.refuse.treasuryShort', 'The guild\'s treasury runs short.'),
    'realm-gold': t('housing.refuse.realmGold', 'Not enough gold on the record.'), 'housing-off': t('housing.refuse.housingOff', 'Housing is closed on this realm.'),
    'plot-full': t('housing.refuse.plotFull', 'You hold as many plots as the stead allows.'), 'plot-short': t('housing.refuse.plotShort', 'Not enough gold on the record for the bond.'),
    withheld: t('held.withheld', 'This is not open on this realm yet.'),
  })[why] ?? t('housing.refuse.other', 'The town clerk will not have it ({code}).', { code: refusalCode(why) }),
});
