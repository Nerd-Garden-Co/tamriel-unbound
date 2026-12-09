// @ts-check
// Ported under the MIT licence, Copyright (c) 2026 Nerd-Garden-Co.
// WHAT EACH GUILD OFFERS AT ITS HALL, AND HOW ITS REPUTATION IS EARNED.
//
// THE ADVENTURERS GUILD (Phase 1) is the Companies' home: the Company window (founding, members, treasury, vault,
// halls, seats) is opened at its desk and no longer from the Social panel, and the town's work board (the Court's
// writs, the chapters' and the Companies' contracts) from its notice desk. Its reputation is earned by quests done
// well, anywhere: QUEST_REP each.
//
// THE BARDS' COLLEGE (Phase 2a): a member performs once a day at each tavern, from its innkeeper (ui/
// bardPerformanceWindow.js): gold for every note struck, more at a higher rank, and the College's reputation for a
// good night.
//
// THE CARTOGRAPHERS' SOCIETY (Phase 2b): sells maps that reveal a place of the region not yet found (any visitor; a
// member pays less by rank), and buys a member's survey notes - the places found since the last notes sold.
//
// THE MERCHANTS' LEAGUE, HUNTERS' LODGE, APOTHECARIES' AND ARTISANS' (Phases 3 and 4, adapted to TUO): each hall's desk
// opens the town's own boards on its tab (TUO keeps every board's tabs in every town); their regard is earned by a Court
// writ filled, a bounty paid (a Lodge member is paid more by rank), a potion brewed and a piece crafted.
//
// The halls are online only (tuoGuilds.js), so all of this is too. The host hands in its doors (`doors`); every
// door may be missing, and the option it would need is then left out.

import { addGoldPieces, goldPiecesOf } from '../inventory.js';
import { changeReputation } from '../faction/factionRep.js';
import { tuoGuildOfKey } from './tuoGuilds.js';
import { tuoMembershipOf, performedOn, notePerformed, surveyedCount, noteSurveyed } from './tuoMembership.js';
import { discoveredLocationCount } from '../discovery.js';
import { t } from '../textManager.js';

/** The Adventurers Guild's reputation for a quest done well. */
export const QUEST_REP = 2;
/** A performance: gold a note struck, and the rank's share more for each rank. */
export const BARD_NOTE_GOLD = 12;
export const BARD_BASE_GOLD = 16;
/** TUO-GUILDS (2026-11-04, the owner: "payout should be given based on ammount of notes and be higher than the start of
 *  today for longer songs"): a performance is paid by the notes struck - each perfect one BARD_STRUCK_GOLD, a good one
 *  BARD_GOOD_SHARE of it - over BARD_NIGHT_GOLD for the night, so a whole long song pays far past the old ceiling (88). */
export const BARD_NIGHT_GOLD = 24;
export const BARD_STRUCK_GOLD = 0.5;
export const BARD_GOOD_SHARE = 0.6;
export const BARD_RANK_SHARE = 0.15;
/** A map's price, and the share off it for each rank a member holds. */
export const MAP_PRICE = 200;
export const MAP_RANK_OFF = 0.08;
/** A place's survey notes, and the rank's share more for each rank; the College's reputation is one for every
 *  SURVEY_REP_EVERY places sold, up to SURVEY_REP_MAX at a time. */
export const SURVEY_GOLD = 40;
export const SURVEY_RANK_SHARE = 0.1;
export const SURVEY_REP_EVERY = 3;
export const SURVEY_REP_MAX = 5;

const factionOf = (/** @type {string} */ key) => tuoGuildOfKey(key)?.factionId ?? 0;
const gainRep = (/** @type {any} */ entity, /** @type {string} */ key, /** @type {number} */ n) => {
  if (n > 0 && entity?.factionRep) changeReputation(entity.factionRep, factionOf(key), n);
};

/** A performance's pay, for `hits` notes struck at `rank` (-1 for none). */
export const bardPay = (/** @type {number} */ hits, /** @type {number} */ rank) =>
  Math.round((BARD_BASE_GOLD + BARD_NOTE_GOLD * hits) * (1 + BARD_RANK_SHARE * Math.max(0, rank)));
/** what a performance pays by its struck notes (`perfect`, `good`) and the bard's rank. */
export const bardSongPay = (/** @type {number} */ perfect, /** @type {number} */ good, /** @type {number} */ rank) =>
  Math.round((BARD_NIGHT_GOLD + BARD_STRUCK_GOLD * (Math.max(0, perfect | 0) + BARD_GOOD_SHARE * Math.max(0, good | 0))) * (1 + BARD_RANK_SHARE * Math.max(0, rank)));
/** A performance's reputation: one for a good night, two for a perfect one. */
export const bardRep = (/** @type {number} */ hits, /** @type {number} */ notes) => (hits >= notes ? 2 : hits >= Math.ceil(notes * 0.66) ? 1 : 0);
/** A map's price for a visitor (`rank` -1) or a member. */
export const mapPrice = (/** @type {number} */ rank) => Math.round(MAP_PRICE * (1 - MAP_RANK_OFF * Math.max(0, rank)));
/** What `n` places' survey notes pay a member of `rank`. */
export const surveyPay = (/** @type {number} */ n, /** @type {number} */ rank) => Math.round(n * SURVEY_GOLD * (1 + SURVEY_RANK_SHARE * Math.max(0, rank)));

/** A quest ended (the quest machine's tombstone): one done well raises the Adventurers Guild's regard. Online only - the
 *  faction is registered there alone, and changeReputation does nothing for a faction the dictionary lacks. */
export function tuoQuestEnded(/** @type {any} */ quest, /** @type {any} */ entity) {
  if (quest?.questSuccess) gainRep(entity, 'adventurers', QUEST_REP);
}

/**
 * The services a hall offers: the option rows for openTuoHall (tuoHall.js). `doors`:
 * `entity`, `openCompany()` the Company window, `revealLocation()` (the host's: a
 * place of the region not yet found, `{ shown }`, or null).
 * `openBoard(focus)` this town's Notice Board opened on a tab (`{ tab, hall }`), `openBounties()`
 * the town's bounty notices.
 * @param {{ entity: any, openCompany?: (() => boolean) | null, openBoard?: ((focus: any) => boolean) | null, openBounties?: (() => boolean) | null,
 *   revealLocation?: (() => { shown: string } | null) | null }} doors
 */
export function tuoHallServices(doors) {
  return (/** @type {string} */ key, /** @type {{ member: { rank: number } | null, again: (note?: string) => void }} */ { member, again }) => {
    const rank = member ? member.rank : -1;
    const out = [];
    if (key === 'adventurers') {
      if (doors.openCompany) out.push({ code: 'KeyC', label: t('tuoguild.adv.company', 'C - Company affairs'), action: () => { doors.openCompany?.(); } });
      if (doors.openBoard) out.push({ code: 'KeyW', label: t('tuoguild.adv.work', 'W - Work and contracts'), action: () => { doors.openBoard?.({ tab: 'work', hall: key }); } });
    }
    if (key === 'cartographers') {
      const price = mapPrice(rank);
      if (doors.revealLocation) {
        out.push({ code: 'KeyB', label: t('tuoguild.carto.buy', 'B - Buy a map ({price} gold)', { price }), action: () => {
          if (goldPiecesOf(doors.entity) < price) { again(t('tuoguild.carto.poor', 'You cannot afford a map.')); return; }
          const found = doors.revealLocation?.();
          if (!found) { again(t('tuoguild.carto.none', 'We have no map of this region that you do not already know.')); return; }
          addGoldPieces(doors.entity, -price);
          again(t('tuoguild.carto.bought', 'The map shows the way to {place}.', { place: found.shown }));
        } });
      }
      if (member) {
        const n = Math.max(0, discoveredLocationCount() - surveyedCount());
        out.push({ code: 'KeyS', label: t('tuoguild.carto.sell', 'S - Sell survey notes ({n} new places)', { n }), action: () => {
          if (!n) { again(t('tuoguild.carto.nothing', 'You have found no new places since your last notes.')); return; }
          const gold = surveyPay(n, rank);
          addGoldPieces(doors.entity, gold);
          gainRep(doors.entity, key, Math.min(SURVEY_REP_MAX, Math.floor(n / SURVEY_REP_EVERY)));
          noteSurveyed(discoveredLocationCount());
          again(t('tuoguild.carto.sold', 'The Society pays {gold} gold for your notes on {n} places.', { gold, n }));
        } });
      }
    }
    if (key === 'merchants' && doors.openBoard) {
      out.push({ code: 'KeyM', label: t('tuoguild.merch.market', 'M - Market'), action: () => { doors.openBoard?.({ tab: 'market', hall: key }); } });
      out.push({ code: 'KeyT', label: t('tuoguild.merch.traders', 'T - Traders'), action: () => { doors.openBoard?.({ tab: 'vendors', hall: key }); } });
      out.push({ code: 'KeyW', label: t('tuoguild.merch.deliveries', 'W - Court writs'), action: () => { doors.openBoard?.({ tab: 'work', hall: key }); } });
    }
    if (key === 'hunters' && doors.openBounties) {
      out.push({ code: 'KeyB', label: t('tuoguild.hunt.bounties', 'B - Bounties'), action: () => { doors.openBounties?.(); } });
    }
    if (key === 'apothecaries') {   // TUO: the apothecary counter is the market's, and brewing earns the guild's regard
      if (doors.openBoard) out.push({ code: 'KeyB', label: t('tuoguild.apoth.counter', 'B - The apothecary counter'), action: () => { doors.openBoard?.({ tab: 'market', hall: key }); } });
      out.push({ code: 'KeyH', label: t('tuoguild.apoth.how', 'H - How to earn our regard'), action: () => { again(t('tuoguild.apoth.howText', 'Brew at any alchemy station. Every potion you make is noted here.')); } });
    }
    if (key === 'artisans') {   // TUO: commissions are the Work tab's, and every piece crafted earns the guild's regard
      if (doors.openBoard) out.push({ code: 'KeyW', label: t('tuoguild.art.writs', 'W - Commissions'), action: () => { doors.openBoard?.({ tab: 'work', hall: key }); } });
      out.push({ code: 'KeyH', label: t('tuoguild.art.how', 'H - How to earn our regard'), action: () => { again(t('tuoguild.art.howText', 'Craft at any forge or bench. Every piece you make is noted here.')); } });
    }
    if (key === 'bards') {
      out.push({ code: 'KeyP', label: t('tuoguild.bards.how', 'P - How to perform'), action: () => {
        again(member
          ? t('tuoguild.bards.howMember', 'Speak to any innkeeper and ask to play. Each tavern will have you once a day.')
          : t('tuoguild.bards.howVisitor', 'Join us, and any innkeeper will let you play for the house.'));
      } });
    }
    return out;
  };
}

/**
 * THE INNKEEPER'S HOUSE ROWS, which join the tavern window's own (Rent a room, Talk, Food and drink): a Bards' College
 * member may play for the house; online (`tavern`, scenes/tavernSocial.js) anyone may buy a round for the house and tip a
 * bard playing near; and a festival may be hosted (`festival`). One menu: the window carries the rows beside Daggerfall's
 * own, and runs `action()` once it has closed itself (a performance and a prompt open their own windows). Answers [] when
 * there is nothing to offer. `where` names the tavern (`${town}:${building}`), `day` the game's day, `perform(onDone)` the
 * performance window, `say` the chat line. Called again at each repaint, so a price or a bard coming near is current.
 * @param {{ entity: any, where: string, day: number, perform: (onDone: (hits: number, song?: { perfect: number, good: number, total: number } | null) => string[], hooks?: { keepAlive: () => void, onCancel: () => void }) => void, notes: number,
 *   tavern?: any, say?: (s: string) => void }} o
 * @returns {Array<{ code: string, label: string, action: () => void }>}
 */
export function tuoTavernRows({ entity, where, day, perform, notes, tavern = null, say = () => {} }) {
  const m = tuoMembershipOf('bards');
  const social = tavern?.on?.() ? tavern : null;   // TUO: no tavern-social host yet, so this stays null
  const later = (/** @type {() => void} */ fn) => () => { Promise.resolve().then(fn).catch(() => {}); };
  /** @type {Array<{ code: string, label: string, action: () => void }>} */
  const rows = [];
  if (m) {
    if (performedOn(where) === day) {
      rows.push({ code: 'KeyP', label: t('tuoguild.bards.playedRow', 'P - Played here today'), action: later(() => say(t('tuoguild.bards.played', 'You have already played here today. Come back tomorrow.'))) });
    } else {
      rows.push({ code: 'KeyP', label: t('tuoguild.bards.perform', 'P - Perform'), action: later(() => {
        social?.startPlaying?.();
        perform((hits, song = null) => {
          notePerformed(where, day);
          const crowd = social?.stopPlaying?.() ?? { share: 1, lines: [] };   // the bards beside me, the crowd
          const gold = Math.round((song ? bardSongPay(song.perfect, song.good, m.rank) : bardPay(hits, m.rank)) * crowd.share);   // by the notes struck
          const rep = bardRep(hits, notes);
          addGoldPieces(entity, gold);
          gainRep(entity, 'bards', rep);
          return [
            song ? t('tuoguild.bards.resultSong', 'You struck {hits} of {notes} notes.', { hits: song.perfect + song.good, notes: song.total }) : t('tuoguild.bards.result', 'You struck {hits} of {notes} notes.', { hits, notes }),
            ...crowd.lines,
            t('tuoguild.bards.paid', 'The house pays you {gold} gold.', { gold }),
            ...(rep ? [t('tuoguild.bards.rep', 'Word of your playing reaches the College.')] : []),
          ];
        }, { keepAlive: () => social?.startPlaying?.(), onCancel: () => { social?.stopPlaying?.(); } });
      }) });
    }
  }
  return rows;
}

// ─── Phases 3 and 4: the work the halls take in ─────────────────────────────────────────────────────────────────

/** TUO: what each crafting hall hears of - a brew at an alchemy station the Apothecaries', a smithed piece the Artisans'. */
export const CRAFT_HOMES = Object.freeze({ brew: 'apothecaries', craft: 'artisans' });

/** The Hunters' Lodge's share more on a bounty's gold for each rank a member holds, and its reputation for a bounty paid. */
export const LODGE_RANK_SHARE = 0.1;
export const BOUNTY_REP = 2;
/** The Merchants' League's reputation for a Court writ filled; the crafting halls' for a brew or a piece made. */
export const COURT_WRIT_REP = 1;
export const CRAFT_REP = 1;

/** A bounty's gold as it is paid: more for a member of the Lodge, by rank. */
export function lodgeBountyGold(/** @type {number} */ gold) {
  const m = tuoMembershipOf('hunters');
  return m ? Math.round(gold * (1 + LODGE_RANK_SHARE * m.rank)) : gold;
}
/** A bounty paid: the Lodge's regard. */
export const lodgeBountyPaid = (/** @type {any} */ entity) => gainRep(entity, 'hunters', BOUNTY_REP);
/** A Court writ filled: the Merchants' League's regard. */
export const courtWritFilled = (/** @type {any} */ entity) => gainRep(entity, 'merchants', COURT_WRIT_REP);
/** A brew or a crafted piece done (`kind` a CRAFT_HOMES key): its hall's regard. */
export function craftDone(/** @type {any} */ entity, /** @type {string} */ kind) {
  const home = /** @type {Record<string, string>} */ (CRAFT_HOMES)[kind];
  if (home) gainRep(entity, home, CRAFT_REP);
}
