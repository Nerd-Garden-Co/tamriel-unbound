// U39 - THE TAVERN WINDOW: DFU's DaggerfallTavernWindow (MIT,
// Daggerfall Workshop / Hazelnut) on real ARENA2 art. The four-button
// panel every innkeeper puts in front of you: rent a room, talk, eat,
// leave.
//
// THE NATIVE-WINDOW RULE, element by element:
// - the panel is TVRN00I0.IMG (:47), which ships 130x44 - exactly
//   mainPanel.Size (:100). Read with the port's own ImgFile rather
//   than assumed, because I3 learned that lesson on OPTN00I0.
// - mainPanel is HorizontalAlignment.Center + VerticalAlignment.Middle
//   (:96-97), so BaseScreenComponent :1217/:1234 make both alignments
//   ignore the declared `Position = new Vector2(0, 50)` (:99) exactly
//   as they do for the guild popup. The panel sits at
//   ((320-130)/2, (200-44)/2) = (95, 78).
// - the four buttons are panel-CHILD rects (:23-26), all 120 wide and
//   7 tall, stacked on a 9-pixel stride: room (5,5), talk (5,14),
//   food (5,23), exit (5,32). Unlike the guild popup's, the exit
//   button is a full-width row, not a small centred one.
// - the window draws NO TEXT of its own. Every word is in the art.
//
// The LAW is systems/tavern.js's (the rental ladder, the room cost's
// Heart's Day span, the menu prices and their two holiday arms); this
// file owns the panel, the hit rects and the box CHAIN, and it borrows
// U24's ServiceFlowWindow for that chain rather than growing a second
// one - the room flow is field -> YesNo -> message and the food flow
// is picker -> message, which is exactly what that window already is.
//
// THE ORDER-OF-CLOSING QUIRKS, which are the reason the chain is not
// just "open a box":
// - DoFoodAndDrink (:283) calls CloseWindow FIRST and only THEN tests
//   the hunger gate, so "You are not hungry." appears with the tavern
//   panel already gone. Verbatim.
// - ConfirmRenting_OnButtonClick (:212) likewise closes the tavern
//   window before it looks at the button, so declining the price
//   closes the tavern too rather than returning to the panel.
// - the gold test happens at the YES, not at the offer: DFU shows you
//   a price you cannot afford and tells you so only after you agree
//   to it (:214-222).
//
// The three clauses that stood here are all closed (D1):
// - the TALK button routes to TalkManager.TalkToStaticNPC (:263):
//   worldModes.js:"endurance: () =>".."onTalk: () => openStaticNpc(pn, { forceTalk: true })," supplies `onTalk: () => openStaticNpc(pn,
//   { forceTalk: true })`, which this file consumes at :256 and :265.
// - AddPermanentScene (:246) shipped at P1 - systems/tavern.js:"?? room?.mapId, buildingKey"
//   addPermanentScene / :93 removePermanentScene, with this window
//   handing rentRoom its sceneCache at :261. A rented room's CONTENTS
//   survive now, not just the rental.
// - the HOTKEYS: DaggerfallShortcut is indeed a SECOND binding table
//   next to I1's input registry, but it is a text database and not a
//   player keybind file (DaggerfallShortcut.cs:307-326 reads
//   StreamingAssets/Text/DialogShortcuts.txt), and A8 ported it to
//   systems/dialogShortcuts.js. The four bindings (:106, :111, :117,
//   :123) are the table's answers now. The correction the flag hid:
//   its "-- Taverns menu" block (:175-179) puts EXIT on G, not on the
//   E the port had assumed.

import { drawText } from './text.js';   // TUO-GUILDS: the house's rows under the panel
import { loadImg, nativeMetrics, drawImg } from './native/nativePanel.js';
import { drawMenuBackdrop } from './chargenArt.js';
import { ServiceFlowWindow, macroRows } from './guildServiceWindows.js';
import { goldAmount, totalGoldAmount, deductGold } from '../systems/court.js';
import { serverHealStands } from '../systems/playerHeal.js';   // online a priced heal is the server's: the window deducts nothing itself
import { dayOfYearFromMinutes } from '../systems/gameDate.js';
import { raceDisplayName, honorificOf } from '../systems/talk/talkSession.js';
import { audio } from '../systems/audio.js';   // F145: the ButtonClick roster
import { SOUND } from '../systems/soundClips.js';
import { firstHotkey } from '../systems/dialogShortcuts.js';   // A8: the DaggerfallShortcut table
import { survivalOn, survivalRules } from '../systems/survival/switch.js';   // SURV5: the mod's menu stands in for DFU's while the arc is on; SURV-TIERS: the tier prices the drink
import { tavernMenu, tavernEat, tavernDrink, tavernOrder, tavernWater, tavernRefresh, blackout, blackoutWaking, TAVERN_MENU_TEXT, drinkHealKey } from '../systems/survival/tavernMenu.js';   // INN-WATER: tavernWater, the fountain's law at the bar; AUDIT C&C I6: tavernRefresh, the drink's fatigue and magicka; I4: blackoutWaking, the line under the sky
import { survivalOf } from '../systems/survival/needs.js';
import { t, getLocalizedLocationName } from '../systems/textManager.js';
import { HOUSING_TEXT } from '../systems/housing/housingText.js';
import { stiffen, REST_KIND } from '../systems/survival/rest.js';
import {
  TOO_MANY_DAYS_ID, OFFER_PRICE_ID, NOT_ENOUGH_GOLD_ID,
  HOW_MANY_DAYS_ID, HOW_MANY_ADDITIONAL_DAYS_ID,
  roomFreeForKnightText, roomFreeHeartsDayText, youAreNotHungryText,   // L10N3d: the lines in the player's language
  tavernMenuLabels, removeExpiredRooms, findRentedRoom, roomRemainingHours,
  rentalDecision, rentRoom, seatNight, canEat, eatOrDrink,
} from '../systems/tavern.js';

/** mainPanel.Size (:100) - and the size TVRN00I0.IMG actually ships. */
export const TAVERN_PANEL_W = 130, TAVERN_PANEL_H = 44;
/** Center/Middle on the 320x200 native panel (:96-97). */
export const TAVERN_PANEL_X = Math.round((320 - TAVERN_PANEL_W) / 2);   // 95
export const TAVERN_PANEL_Y = Math.round((200 - TAVERN_PANEL_H) / 2);   // 78

/** #region UI Rects (:23-26), panel-relative. */
export const TAVERN_RECTS = Object.freeze({
  room: [5, 5, 120, 7],
  talk: [5, 14, 120, 7],
  food: [5, 23, 120, 7],
  exit: [5, 32, 120, 7],
});

/** D1: the window's DaggerfallShortcut.Buttons in ctor ADD order
 *  (:103-124) - the order Panel.ProcessHotkeySequences asks them in.
 *  DialogShortcuts.txt:175-179 binds R / T / F / G. */
export const TAVERN_BUTTONS = Object.freeze([
  'TavernRoom', 'TavernTalk', 'TavernFood', 'TavernExit',
]);

/** TextBox.Numeric, MaxCharacters 3, Text "1" (:166-168). Three
 *  characters is not an accident: the ceiling is 350 days, so the
 *  field cannot even be typed past four digits. */
export const DAYS_FIELD = Object.freeze({ numeric: true, maxCharacters: 3, initial: '1' });

let _art = null;
export async function preloadTavernArt(deps) {
  if (_art) return;
  try {
    _art = await loadImg(deps, 'TVRN00I0.IMG');
  } catch { console.warn('[tavern] TVRN00I0 unavailable; the tavern popup stays text'); }
}
export const tavernArtLoaded = () => !!_art;

const inRect = ([rx, ry, rw, rh], x, y) => x >= rx + TAVERN_PANEL_X && y >= ry + TAVERN_PANEL_Y
  && x < rx + TAVERN_PANEL_X + rw && y < ry + TAVERN_PANEL_Y + rh;

/** A plain string as one centred row - the chain's own idiom. */
const line = (text) => [{ text, center: true }];
/** OL3's row under the offer, online. LIVED1: the room runs on the character's own clock - resting in it spends its
 *  days and time away does not - so the row says it in their time and in play (worldTick.js ownTimeLeftText).
 *  AUDIT LIVED1b U8: "logging off" - a tab left hidden still runs the character's clock (Audit-Lived1's For Nerd-Garden-Co 5),
 *  so "time away" promised what only a logout keeps; the note measures what the old one did on the parchment. */
export const OWN_TIME_ROOM = 'The room is yours for';
export const OWN_TIME_ROOM_NOTE = ' - a rest spends it, logging off does not.';

// The leased beds' rows, one home for both skins' words: each row shows what the housing service answered, never a
// verdict of its own.
export const INN_LEASE_CODE = 'KeyL';
// the map pixel as the service reads it off a map id, so the way named is the way to the town it counted
const townPixel = (mapId) => { const p = (Number(mapId) >>> 0) & 0xfffff; return [p % 1000, Math.floor(p / 1000)]; };
const WAYS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
export function innWayOf(fromMapId, toMapId) {
  const [x0, y0] = townPixel(fromMapId), [x1, y1] = townPixel(toMapId);
  const a = Math.atan2(x1 - x0, -(y1 - y0));
  return WAYS[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
}
const innWayText = (way) => ({
  north: t('housing.inn.way.north', 'north'), northeast: t('housing.inn.way.northeast', 'northeast'), east: t('housing.inn.way.east', 'east'), southeast: t('housing.inn.way.southeast', 'southeast'),
  south: t('housing.inn.way.south', 'south'), southwest: t('housing.inn.way.southwest', 'southwest'), west: t('housing.inn.way.west', 'west'), northwest: t('housing.inn.way.northwest', 'northwest'),
})[way] ?? way;
export function innLeaseRow(door) {
  const inn = door?.board?.() ?? null;
  if (!inn?.on || !inn.beds?.length) return null;
  return { code: INN_LEASE_CODE, label: t('housing.inn.row', 'L - Lease a bed'), inn: true };
}
// Why the counter shows no lease row: the board open but the tavern too small to let one, or the board shut. A board
// the counter has not read yet, and a guest or offline counter (no board at all), says nothing here - there is no
// truthful line to show, and the counter is the one place that must never invent one.
export function innNoBedLine(inn, beds = inn?.beds ?? []) {
  if (!inn) return null;
  if (!inn.on) return t('housing.inn.closed', 'The innkeeper is letting no beds just now.');
  if (!beds?.length) return t('housing.inn.tooSmall', 'This inn is too small to lease a bed; its last bed is kept for travelers by the night.');
  return null;
}
export function innBedRows(inn) {
  return (inn?.beds ?? []).map((b) => {
    const n = b.room + 1;
    if (b.mine) return { bed: b.room, state: 'yours', mine: b.mine, label: t('housing.inn.bedYours', 'Bed {n} - yours', { n }) };
    if (b.let) return { bed: b.room, state: 'let', mine: null, label: t('housing.inn.bedLet', 'Bed {n} - let', { n }) };
    return { bed: b.room, state: 'free', mine: null, label: t('housing.inn.bedFree', 'Bed {n} - free, {price} gold a week', { n, price: inn.price }) };
  });
}
export function innFullLines(inn, mapId) {
  const near = inn?.nearest ?? null;
  if (!near) return [t('housing.inn.full', 'Every bed here is let.'), t('housing.inn.noneNear', 'The innkeeper knows of no bed free nearby.')];
  const town = getLocalizedLocationName(near.map_id, null);
  return [t('housing.inn.full', 'Every bed here is let.'), town
    ? t('housing.inn.nearest', 'There is a bed free at {town}.', { town })
    : t('housing.inn.nearestWay', 'There is a bed free in a town to the {way}.', { way: innWayText(innWayOf(mapId, near.map_id)) })];
}
export const innOfferLines = (row, inn) => [
  inn.starter_weeks > 0
    ? t('housing.inn.offerStarter', 'Lease bed {n}? Your first {weeks} weeks are on the house; after that it is {price} gold a week.', { n: row.bed + 1, weeks: inn.starter_weeks, price: inn.price })
    : t('housing.inn.offer', 'Lease bed {n} for {days} days at {price} gold?', { n: row.bed + 1, days: inn.term_days, price: inn.price }),
  t('housing.inn.offerTerms', 'It renews from your bank. Sleep in it now and then, or the house lets it again.'),
];
export function innYoursLines(mine, nowS) {
  const days = Math.max(0, Math.ceil(((mine?.state === 'notice' ? mine?.ends_s ?? mine?.until_s : mine?.until_s) - nowS) / 86400)) || 0;
  return [mine?.state === 'notice'
    ? t('housing.inn.yoursNotice', 'This bed is yours until your notice runs out in {days} days.', { days })
    : t('housing.inn.yours', 'This bed is yours. Its term runs {days} more days and renews from your bank.', { days })];
}
export function innTakeLines(r, row) {
  if (r?.ok) {
    const taken = t('housing.inn.taken', 'Bed {n} is yours. Its chest is beside it.', { n: row.bed + 1 });
    const weeks = r.lease?.paid === 0 ? r.lease?.starter_weeks ?? 0 : 0;
    return weeks > 0 ? [taken, t('housing.inn.takenStarter', 'Your first {weeks} weeks are on the house.', { weeks })] : [taken];
  }
  if (['offline', 'server', 'no-session'].includes(r?.error)) return [t('housing.inn.offline', 'The innkeeper cannot reach the town clerk just now.')];
  if (r?.error === 'realm-needed') return [t('housing.inn.realmOnly', 'Only a realm character may lease a bed.')];
  return [HOUSING_TEXT.refusal(r?.error ?? 'house-act')];
}
export const innWaitText = () => t('housing.inn.wait', 'The innkeeper is asking the clerk about the beds.');
export const innLetBeds = (hooks) => hooks?.inn?.()?.letBeds?.() ?? [];

// Online the house rents the night's room (tavernDoor.js rentNight), so two guests never share a bed. A room the save
// rented before the house kept nights stays the save's to its end, and offline there is no door: both rent as DFU does.
export function nightDoorOf(hooks, room) {
  const door = hooks?.inn?.() ?? null;
  return door?.rentNight && (!room || typeof room.serverNight === 'string') ? door : null;
}
// the house cannot hold this guest's night at all (switched off, a guest account, no realm character): DFU's rent
const LOCAL_NIGHT_WORDS = new Set(['withheld', 'house-account', 'house-holder', 'realm-needed', 'no-session', 'no-door']);
export function nightOutcome(r) {
  if (r?.ok && r.night) return { kind: 'seated', night: r.night, free: r.free === true };
  const w = r?.error ?? 'server';
  if (LOCAL_NIGHT_WORDS.has(w)) return { kind: 'local' };
  if (w === 'inn-night-price') return { kind: 'price' };
  if (w === 'lease-short' || w === 'realm-gold') return { kind: 'gold' };
  if (w === 'inn-night-days') return { kind: 'tooMany' };
  if (w === 'inn-night-full') return { kind: 'say', text: t('housing.inn.nightFull', 'Every bed here is taken tonight - let to other guests or held back by the house. Try another inn.') };
  if (w === 'offline' || w === 'server') return { kind: 'say', text: t('housing.inn.offline', 'The innkeeper cannot reach the town clerk just now.') };
  return { kind: 'say', text: HOUSING_TEXT.refusal(w) };
}
export function seatNightHere(h, room, days, night) {
  h.entity.rentedRooms = h.entity.rentedRooms ?? [];
  return seatNight(h.entity.rentedRooms, {
    room, days, nowMinutes: h.now(), mapId: h.mapId(), buildingKey: h.buildingKey(), name: h.buildingName?.() ?? '', night,
    sceneCache: h.sceneCache?.() ?? null,
  });
}

/**
 * hooks:
 *   entity            the player (gold, health, the rooms and the clock live on it)
 *   rows(textId)      -> [{text,center}]   the host's TEXT.RSC reader
 *   now()             -> classic minutes (the ONE clock offline; LIVED1:
 *                        the character's own online - the room, the
 *                        meal's stamp, the needs)
 *   mapId(), buildingKey(), buildingName(), quality(), bedCount()
 *   freeRooms()       -> KnightlyOrder.FreeTavernRooms
 *   skills()          -> { mercantile, personality } for CalculateTradePrice
 *   heal(amount)      the host's SetHealth (clamped by the entity's law)
 *   onTalk(), onClose()
 *   rolls()           the bed-marker roll
 *   ownTimeOf(minutes) -> LIVED1 (OL3's row): the time left until a
 *                        minute on the character's own clock, as words,
 *                        or null offline - the offer says how long the
 *                        room is theirs; a host that answers nothing
 *                        offers as DFU does
 *   worldNow()        -> LIVED1: the WORLD's clock, for the calendar
 *                        (Heart's Day, a meal's holiday) and the
 *                        kitchen's hours; defaults to now(), the one
 *                        clock offline. AUDIT C&C: and the survival
 *                        menu's free drinks (I8) and the blackout's
 *                        dawn (I4), read where the sky stands
 *   regionIndex()     -> AUDIT C&C I8: PlayerGPS.CurrentRegionIndex,
 *                        the survival menu's first key (regionMenuDay)
 *                        - handed as climateIndex() is; none (-1) is
 *                        the climate's to key
 *   inn()             -> the inn's door online (tavernDoor.js createInnBedDoor), or none offline
 */
export class TavernWindow {
  constructor(hooks) {
    this.hooks = hooks;
    this.done = false;
    this.isChoiceWindow = true;   // raw codes through the overlay seam
    this.flow = null;             // the box chain, when one is up
    const door = hooks.inn?.();
    if (door && !door.board()) door.read();   // a board the room's entry could not read is asked again at the counter
  }

  _close() { this.done = true; this.hooks.onClose?.(); }

  /** TUO-GUILDS: the host's house rows now - [] where it has none (an unmodified host, offline, no guild). */
  _houseRows() {
    let rows = [];
    try { rows = this.hooks.house?.() ?? []; } catch { rows = []; }
    const door = this.hooks.inn?.();
    const inn = innLeaseRow(door);
    if (inn) return [...rows, { ...inn, stays: true, action: () => this._inn() }];
    const noBed = innNoBedLine(door?.board?.() ?? null);
    return noBed ? [...rows, { label: noBed }] : rows;
  }

  // the board stays in this window's own chain, so every ending lands back on the panel as the room's chain does
  _inn() {
    const door = this.hooks.inn?.();
    const inn = door?.board?.() ?? null;
    if (!inn) { door?.read?.(); this._chain([{ rows: line(innWaitText()) }]); return; }
    const rows = innBedRows(inn);
    if (inn.full && !rows.some((r) => r.state === 'yours')) { this._chain([{ rows: innFullLines(inn, this.hooks.mapId?.() ?? 0).flatMap(line) }]); return; }
    this._chain([{ picker: rows.map((r) => r.label), onPick: (i) => this._innPick(door, inn, rows[i]), onCancel: () => null }]);
  }

  _innPick(door, inn, row) {
    if (!row) return null;
    if (row.state === 'yours') return [{ rows: innYoursLines(row.mine, door.nowS()).flatMap(line) }];
    if (row.state === 'let') return [{ rows: line(HOUSING_TEXT.refusal('inn-bed-let')) }];
    return [{
      rows: innOfferLines(row, inn).flatMap(line), buttons: 'YesNo',
      onYes: () => {
        door.take(row.bed).then((r) => {
          const lines = innTakeLines(r, row);
          if (this.done) door.say?.(lines.join(' ')); else this._chain([{ rows: lines.flatMap(line) }]);
        });
        return [{ rows: line(innWaitText()) }];
      },
      onNo: () => null,
    }];
  }

  /** TavernMacroDataSource (:369-386): Amount() is the trade price and
   *  RoomHoursLeft() is GetRemainingHours on THIS inn's room. Both go
   *  through the shared expander so the tavern's TEXT.RSC reads the
   *  same way every other service window's does. */
  _rows(id, { amount = null, room = null, now = 0 } = {}) {
    return macroRows(this.hooks.rows, id, {
      amount,
      roomHours: room ? roomRemainingHours(room, now) : null,
      gold: goldAmount(this.hooks.entity),
      playerName: this.hooks.entity?.name ?? '',
      race: raceDisplayName(this.hooks.entity?.race),
      honorific: honorificOf(this.hooks.entity?.gender),
    });
  }

  /** Every chain the two buttons raise runs in ONE ServiceFlowWindow.
   *  AUDIT 26 F143: only FOOD closes the tavern with its chain -
   *  DoFoodAndDrink calls CloseWindow FIRST (:286). The ROOM button
   *  never does: its input box closes ITSELF before the handler runs
   *  (DaggerfallInputMessageBox.cs:298-304), invalid input and the
   *  350-day refusal just return (:176-178, :188-191), and
   *  ConfirmRenting's CloseWindow (:212) pops the just-pushed price
   *  box - UserInterfaceWindow.CloseWindow pops the stack's TOP
   *  (:127-132) - so every ending of the rental chain lands back on
   *  the four-button panel. The old header claimed both buttons
   *  close-before-chain, and every rental ending tore the tavern down. */
  _chain(boxes, { closesTavern = false } = {}) {
    if (!boxes?.length) { this.flow = null; if (closesTavern) this._close(); return; }
    this.flow = new ServiceFlowWindow(boxes, {
      onClose: () => { this.flow = null; if (closesTavern) this._close(); },
    });
  }

  /** RoomButton_OnMouseClick (:153-171). The expiry sweep runs FIRST,
   *  so a room that ran out reads as a fresh rental (a different
   *  prompt: 5102 "how many days" rather than 5100 "how many
   *  additional days") instead of silently extending nothing. */
  _room() {
    const h = this.hooks;
    const now = h.now();
    h.entity.rentedRooms = removeExpiredRooms(h.entity.rentedRooms ?? [], now, h.sceneCache?.());
    const room = findRentedRoom(h.entity.rentedRooms, h.mapId(), h.buildingKey());
    this._chain([{
      // 5100 quotes the hours left (%dwr); 5102 has no room to quote.
      rows: this._rows(room ? HOW_MANY_ADDITIONAL_DAYS_ID : HOW_MANY_DAYS_ID, { room, now }),
      field: DAYS_FIELD,
      onInput: (text) => this._decide(text, room, now),
    }]);
  }

  /** InputMessageBox_OnGotUserInput (:173-208), through the law. */
  _decide(text, room, now, free = !!this.hooks.freeRooms?.()) {
    const h = this.hooks;
    // The day of year comes off ONE counter for every holiday here -
    // DFU reads one WorldTime, and two calendars is how a room's Heart's
    // Day and a meal's holiday end up disagreeing. LIVED1: that one is
    // the WORLD's (worldNow; now() offline), the room's own time the
    // character's.
    const d = rentalDecision(text, {
      room, nowMinutes: now, date: { dayOfYear: dayOfYearFromMinutes(h.worldNow?.() ?? now) },
      quality: h.quality?.() ?? 0, free, skills: h.skills?.(),
    });
    if (d.kind === 'ignore') return null;          // int.TryParse: nothing at all
    if (d.kind === 'tooMany') return [{ rows: this._rows(TOO_MANY_DAYS_ID, { room, now }) }];
    if (d.kind === 'free') {
      if (nightDoorOf(h, room)) return this._night(room, d, now, true);
      this._rent(room, d.days);
      return [{ rows: line(roomFreeForKnightText()) }];
    }
    // The Heart's Day free room is a box DFU pops from INSIDE
    // CalculateRoomCost (:1871), i.e. BEFORE the price offer - so the
    // player sees it and is then still asked to confirm a 0-gold room.
    const offer = {
      rows: [...this._rows(OFFER_PRICE_ID, { amount: d.price, room, now }), ...this._ownTimeRows(room, d.days, now)],
      buttons: 'YesNo',
      onYes: () => this._confirm(room, d),
      onNo: () => null,      // the chain empties, which closes the tavern (:212)
    };
    return d.heartsDay ? [{ rows: line(roomFreeHeartsDayText()) }, offer] : [offer];
  }

  /** OL3's row under the offer: RentRoom's own expiry (a renewal EXTENDS
   *  the standing expiry, a fresh rental runs from now, tavern.js
   *  rentRoom) through the host's ownTimeOf - LIVED1: said in the
   *  character's own time and in play; no rows when the host answers
   *  nothing (offline). AUDIT LIVED1 N (U2): TWO rows, split at the
   *  play's bracket - the box lays its rows out unwrapped, and the one
   *  row (a renewal's "... 2 days 20 hours of your time (5h 43m of
   *  play) - resting spends it ...") ran 550 native px, off both edges
   *  of the screen. */
  _ownTimeRows(room, days, now) {
    const expiry = (room ? room.expiryMinutes : now) + 24 * 60 * days;
    const t = this.hooks.ownTimeOf?.(expiry);
    if (!t) return [];
    const c = t.indexOf(' (');
    if (c < 0) return [{ text: `${OWN_TIME_ROOM} ${t}${OWN_TIME_ROOM_NOTE}`, center: true }];
    return [{ text: `${OWN_TIME_ROOM} ${t.slice(0, c)}`, center: true }, { text: `${t.slice(c + 1)}${OWN_TIME_ROOM_NOTE}`, center: true }];
  }

  /** ConfirmRenting_OnButtonClick's Yes arm (:213-223). */
  _confirm(room, d) {
    const h = this.hooks;
    // AUDIT 26 F103: both tavern gates read GetGoldAmount - coins plus
    // letters (DaggerfallTavernWindow.cs:218, :324); the payment
    // spends letters through deductGold either way.
    if (totalGoldAmount(h.entity) < d.price) return [{ rows: this._rows(NOT_ENOUGH_GOLD_ID, { amount: d.price }) }];
    if (nightDoorOf(h, room)) return this._night(room, d, h.now(), false);
    deductGold(h.entity, d.price);
    this._rent(room, d.days);
    return null;
  }

  // the house's answer lands back in this window's chain; a window closed meanwhile still seats a night the house sold
  _night(room, d, now, free) {
    const h = this.hooks;
    nightDoorOf(h, room).rentNight({ days: d.days, home: free, max: free ? 0 : null, cost: free ? 0 : d.price }).then((r) => {
      const o = nightOutcome(r);
      let boxes = null;
      if (o.kind === 'seated') {
        seatNightHere(h, room, d.days, o.night);
        boxes = free && o.free ? [{ rows: line(roomFreeForKnightText()) }] : null;
      } else if (o.kind === 'local') {
        if (!free) deductGold(h.entity, d.price);
        this._rent(room, d.days);
        boxes = free ? [{ rows: line(roomFreeForKnightText()) }] : null;
      } else if (o.kind === 'price') boxes = this._decide(String(d.days), room, now, false);
      else if (o.kind === 'gold') boxes = [{ rows: this._rows(NOT_ENOUGH_GOLD_ID, { amount: d.price }) }];
      else if (o.kind === 'tooMany') boxes = [{ rows: this._rows(TOO_MANY_DAYS_ID, { room, now }) }];
      else boxes = [{ rows: line(o.text) }];
      if (!this.done) this._chain(boxes);
    });
    return [{ rows: line(innWaitText()) }];
  }

  _rent(room, days) {
    const h = this.hooks;
    h.entity.rentedRooms = h.entity.rentedRooms ?? [];
    rentRoom(h.entity.rentedRooms, {
      room, days, nowMinutes: h.now(),
      mapId: h.mapId(), buildingKey: h.buildingKey(),
      name: h.buildingName?.() ?? '', bedCount: h.bedCount?.() ?? 1, leasedBeds: innLetBeds(h),
      rolls: h.rolls ?? Math.random,
      sceneCache: h.sceneCache?.() ?? null,   // P1: the room's interior is HELD while rented
    });
  }

  /** DoFoodAndDrink (:283-300) - note the window is already closing. */
  /** SURV5: Climates & Calories' regional menu in the one picker - the
   *  food (breakfast in the morning), a header, the drinks - through
   *  survival/tavernMenu.js. A meal or a drink takes its minutes off the
   *  host's clock; a blackout takes the night and leaves a rough morning. */
  _survivalFood() {
    const h = this.hooks;
    const now = h.now();
    // AUDIT C&C I8: the region keys the menu first (regionMenuDay), and the world's calendar pours the holidays' drinks
    const menu = tavernMenu({ climateIndex: h.climateIndex(), regionIndex: h.regionIndex?.() ?? -1, quality: h.quality?.() ?? 5, minutes: h.worldNow?.() ?? now, hour: Math.trunc((((h.worldNow?.() ?? now) % 1440) + 1440) % 1440 / 60) });   // LIVED1: the kitchen keeps the sky's hours
    // AUDIT SURV C/D: before six the kitchen refuses in the mod's two words and the drinks still pour (the picker
    // follows the refusal); the Drinks divider is not a door out - a header pick keeps the picker up
    const box = {
      picker: menu.rows.map((r) => r.text),
      onPick: (i) => {
        const row = menu.rows[i];
        if (!row || row.kind === 'header') return [box];
        audio.playOneShot(SOUND.ButtonClick, 1);
        const s = survivalOf(h.entity, now);
        const endurance = h.endurance?.() ?? 50;
        const rules = survivalRules();
        if (totalGoldAmount(h.entity) < row.price) return [{ rows: this._rows(NOT_ENOUGH_GOLD_ID) }];
        // SURV-TIERS: the tier refuses before the coin changes hands - the drink that would take the night, the meal that would go to waste
        const order = tavernOrder(s, now, row, { endurance, rules, items: h.entity.items });   // INN-WATER: the pack, for the skins the water asks after
        if (!order.ok) return [{ rows: line(order.text) }];
        // a fortifying drink online is the server's: it prices the row off the stored purse and gives its alcohol in
        // magicka and fatigue (heal_drink.go), the receipt's gold mirrored; every other row is paid here as before
        const served = row.kind === 'drink' && row.strength > 0 && serverHealStands();
        if (!served) deductGold(h.entity, row.price);
        // a served drink's thirst and drunkenness are taken back when the server refuses it: the cup was never poured
        const before = { thirst: s.thirst, drunk: s.drunk, ate: h.entity.lastTimePlayerAteOrDrankAtTavern };
        // INN-WATER: the water row is the fountain's law (a skin filled at the bar), paid as every row is paid
        const r = row.kind === 'food' ? tavernEat(s, now, row.worth) : row.kind === 'water' ? tavernWater(h.entity, now) : tavernDrink(s, row.strength, { endurance, rules });
        h.advanceMinutes?.(r.minutes);
        h.entity.lastTimePlayerAteOrDrankAtTavern = now;
        const onRefused = (reason) => { s.thirst = before.thirst; s.drunk = before.drunk; h.entity.lastTimePlayerAteOrDrankAtTavern = before.ate; };   // the refusal's line is the host's, said as the receipt came
        tavernRefresh(h.entity, r, served ? { key: drinkHealKey(menu.tier, menu.key, row.index), served, onRefused } : {});   // AUDIT C&C I6: the drink's fatigue and magicka, after its quarter hour
        let b = null;
        if (r.blackout) {
          // AUDIT C&C I4: the night runs to the SKY's six from where it stands after the drink - offline the one clock,
          // online the world's, which the character's own minutes never move (LIVED1) - and the waking says dawn only
          // under a dawn sky
          b = blackout(s, h.worldNow?.() ?? now + r.minutes, { endurance });
          stiffen(h.entity, now + r.minutes + b.minutes, REST_KIND.Rough, rules);   // the night on the boards is a rough one (SURV4), at the tier's price
          h.advanceMinutes?.(b.minutes);
          b.text = blackoutWaking(h.worldNow?.() ?? now + r.minutes + b.minutes);
        }
        return [{ rows: b ? [...line(r.text), ...line(b.text)] : line(r.text) }];   // AUDIT SURV-TIERS (the third pass): and the waking
      },
      onCancel: () => null,
    };
    this._chain(menu.closed ? [{ rows: line(menu.closedText) }, box] : [box], { closesTavern: true });
  }

  _food() {
    const h = this.hooks;
    if (survivalOn() && typeof h.climateIndex === 'function') { this._survivalFood(); return; }   // SURV5
    const now = h.now();
    if (!canEat(h.entity.lastTimePlayerAteOrDrankAtTavern, now)) {
      this._chain([{ rows: line(youAreNotHungryText()) }], { closesTavern: true });   // F143: food closes (:286)
      return;
    }
    this._chain([{
      picker: tavernMenuLabels(),   // ESSENTIALS-HALF: online, the row's gold is the half it costs; L10N3d: the language's lines
      onPick: (i) => {
        audio.playOneShot(SOUND.ButtonClick, 1);   // F145: FoodAndDrink_OnItemPicked (:307)
        const r = eatOrDrink(i, { gold: totalGoldAmount(h.entity), gameMinutes: h.worldNow?.() ?? now });   // F103: GetGoldAmount (:324); LIVED1: the meal's holiday is the world's calendar
        if (r.kind === 'ignore') return null;
        if (r.kind === 'poor') return [{ rows: this._rows(NOT_ENOUGH_GOLD_ID) }];
        if (r.kind === 'refused') return [{ rows: line(r.text) }];
        if (r.spend && !serverHealStands()) deductGold(h.entity, r.spend);   // online the server prices the row off the stored purse (heal_meal.go) and the receipt's gold is mirrored
        h.heal?.(r.heal, i);
        h.entity.lastTimePlayerAteOrDrankAtTavern = now;
        return null;             // DFU shows nothing at all on a meal
      },
      onCancel: () => null,
    }], { closesTavern: true });   // F143: DoFoodAndDrink's CloseWindow-first (:286)
  }

  input(code, e = null) {
    if (this.flow) { this.flow.input(code, e); return; }
    // Escape/Enter are the port host's close keys, not DFU buttons.
    if (code === 'Escape' || code === 'Enter') { this._close(); return; }
    // D1: the four Hotkeys, from the table, in DFU's button ADD order.
    // TUO-GUILDS: the house's rows (a performance, a festival) answer their keys beside the four, with the same click
    const row = this._houseRows().find((r) => r.code === code);
    const hit = row ? null : firstHotkey(TAVERN_BUTTONS, code, e);
    if (!row && hit === null) return;
    // F145 on the KEYBOARD side: Talk/Food/Exit play ButtonClick in
    // their OnKeyboardEvent KeyDown arm, and Room - the one button
    // with no OnKeyboardEvent handler - reaches its OnMouseClick
    // through the faked click (Button.cs:85-90), sound included.
    audio.playOneShot(SOUND.ButtonClick, 1);
    if (row) { if (!row.stays) this._close(); row.action(); return; }
    switch (hit) {
      case 'TavernRoom': this._room(); return;
      case 'TavernTalk': this.hooks.onTalk?.(); this._close(); return;
      case 'TavernFood': this._food(); return;
      default: this._close();   // TavernExit
    }
  }

  click(vx, vy) {
    if (this.flow) return this.flow.click(vx, vy);
    // F145: PlayOneShot(SoundClips.ButtonClick) heads all four handlers
    // (Exit :135, Room :155, Talk :264, Food :339).
    if (inRect(TAVERN_RECTS.room, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._room(); return true; }
    if (inRect(TAVERN_RECTS.talk, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this.hooks.onTalk?.(); this._close(); return true; }
    if (inRect(TAVERN_RECTS.food, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._food(); return true; }
    if (inRect(TAVERN_RECTS.exit, vx, vy)) { audio.playOneShot(SOUND.ButtonClick, 1); this._close(); return true; }
    return false;
  }

  draw(renderer, canvas, font) {
    if (!_art) { this._close(); return; }
    const m = nativeMetrics(canvas);
    // AUDIT 19 F2: DaggerfallBaseWindow's parentPanel is opaque BLACK.
    drawMenuBackdrop(renderer, canvas);
    // Both buttons close the tavern before their chain runs, so the
    // panel is NOT drawn under a live box - DFU's CloseWindow has
    // already taken it off the stack.
    if (this.flow) { this.flow.draw(renderer, canvas, font); return; }
    drawImg(renderer, _art, m, TAVERN_PANEL_X, TAVERN_PANEL_Y);
    // TUO-GUILDS: the house's rows, listed under the panel with their keys
    let ty = m.oy + (TAVERN_PANEL_Y + TAVERN_PANEL_H + 8) * m.s;
    for (const r of this._houseRows()) { drawText(renderer, font, r.label, m.ox + TAVERN_PANEL_X * m.s, ty, m.s, [0.86, 0.82, 0.68, 1]); ty += 9 * m.s; }
  }
}
