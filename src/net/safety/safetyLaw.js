// @ts-check
// SAFE1-SAFE4 (the chat safety plan): THE LAW BOTH ENDS AGREE ON
// - the client that asks, and the account service that decides. A player's block list (SAFE1), the ladder a strike
// climbs and a ban's bounds (SAFE4), and the chat commands that ask for them. A conduct report is the hub's
// (net/hubReportLaw.js): the server takes the chat as its evidence, so no client picks lines any more.
//
// THIS SIDE DECIDES NOTHING ABOUT AUTHORITY, as MOD1's (net/moderation.js): a moderator's /ban here is a request the
// service checks against MODERATOR_HANDLES, and a modified client that skipped every line of this file could do
// nothing a player's could not. Pure, and every side effect is the caller's.
//
// Not a DFU member: Daggerfall Unity has no chat. Ledger A row (ONLINE).
import { t, intlLocale } from '../../systems/textManager.js';
import { _b64url } from '../identityToken.js';

/* ═══ SAFE1 - THE BLOCK LIST ═══════════════════════════════════════════
 * An account's own list of the accounts it no longer hears: their chat lines, their invites, their requests. Kept by
 * the service (so it follows the player to every device) and applied by the client (the relay fans a line to everyone;
 * what one hearer hides is that hearer's business). The blocked account is never told. */

/** The most accounts one account may block. */
export const BLOCKS_MAX = 200;

/* ═══ SAFE4 - STRIKES, THE LADDER AND BANS ═════════════════════════════
 * Every mute and ban is a row in the service's record (mod_actions), and the record is never cleared - MOD1's
 * `muted_by` said who muted a player now; the record says who did what, and when, for good. A strike is a mute or a ban
 * within STRIKE_WINDOW_S; the ladder is the mute the next one earns. A moderator may always choose otherwise; the
 * automatic mutes (SAFE5's reviewer) only ever take the first rung. */

/** The mute each strike earns, minutes: half an hour, then a day, then a week (MOD1's MUTE_MAX_MIN). */
export const LADDER_MIN = Object.freeze([30, 24 * 60, 7 * 24 * 60]);
/** The strikes past which the next answer is a ban, not a mute - a moderator's to give. */
export const LADDER_BAN_AT = LADDER_MIN.length;
/** How long a strike counts, seconds: ninety days. */
export const STRIKE_WINDOW_S = 90 * 24 * 3600;
/** The mute the next strike earns, given the strikes standing. @param {number} strikes */
export const ladderMinutes = (strikes) => LADDER_MIN[Math.max(0, Math.min(LADDER_MIN.length - 1, Math.trunc(Number(strikes) || 0)))];
/** The longest timed ban, days. Past it a ban is for good. */
export const BAN_DAYS_MAX = 365;
/** A ban with no length given, days. */
export const BAN_DAYS_DEFAULT = 30;
/** A ban for good: the last second of 9999, a date no clock reaches. */
export const BAN_FOREVER = 253402300799;
/** When a ban of `days` (0 for good) ends. @param {number} days @param {number} nowS */
export const banUntil = (days, nowS) => (days === 0 ? BAN_FOREVER : nowS + days * 86400);
/** The command's refusal and the service's (accountClient REFUSALS 'bad-days') in one sentence. */
export const banRangeText = () => t('net.safety.banRange', 'A ban is 1 to {max} days, or perm.', { max: BAN_DAYS_MAX });
/** When a mute or a ban ends, as a player reads it: the date in the player's language (the text core's, not the
 *  browser's - AUDIT SAFE CLIENT-13), or "for good". @param {number} s epoch seconds */
export const untilText = (s) => (s >= BAN_FOREVER ? t('net.safety.forGood', 'for good') : t('net.safety.until', 'until {when}', { when: new Date(s * 1000).toLocaleString(intlLocale()) }));
/** AUDIT SAFE CLIENT-2 : A BAN, AS ITS PLAYER IS TOLD IT - banRangeText's way: one sentence with one home,
 *  said by the game when the relay says the account is banned (scenes/chatSafetyHost.js) and by the account card when
 *  the service refuses a sign-in or a recovery for it (accountClient REFUSALS 'banned' - the service's 403 carries the
 *  end and the moderator's reason). @param {number} until epoch seconds @param {unknown} [reason] */
export const bannedText = (until, reason = null) => {
  const why = typeof reason === 'string' ? reason.trim() : '';
  return why ? t('net.safety.bannedWhy', 'This account is banned {until}. Reason: {reason}', { until: untilText(until), reason: why })
    : t('net.safety.bannedAccount', 'This account is banned {until}.', { until: untilText(until) });
};

/** SAFE4: WHICH DOOR AN ORDER GOES TO - 'mute' or 'ban', read off its body, or null. The client never verifies an order
 *  (the room does, with the key); it only needs to carry a pushed one (the hub's `law`) to the arm that reads its kind.
 *  STAFF-PANEL5-CUT-FIX: and 'staffcut', a staff member cut off - carried by the ban's door (the room's `_banFrame`). */
export function orderKindOf(order) {
  const body = typeof order === 'string' ? order.split('.')[1] : null;
  const raw = body ? _b64url.decode(body) : null;
  if (!raw) return null;
  try { const o = JSON.parse(new TextDecoder().decode(raw))?.o; return o === 'mute' || o === 'ban' || o === 'staffcut' ? o : null; } catch { return null; }
}

/* ═══ THE COMMANDS ═════════════════════════════════════════════════════ */

/** The commands this file reads - the host asks before the chat parser (net/chatCommands.js HOST_COMMANDS). AUDIT SAFE
 *  DOC-4: and a moderator's look at the reports - /cases, /case <name>, /dismiss <name> - and their list, /modhelp. */
export const SAFETY_COMMANDS = Object.freeze(['block', 'unblock', 'blocked', 'conduct', 'rules', 'ban', 'unban', 'strikes', 'cases', 'case', 'dismiss', 'modhelp']);
const USAGE = Object.freeze({
  block: () => t('net.safety.usageBlock', 'Usage: /block <name> - hides their messages. /unblock <name> undoes it; /blocked lists them.'),
  unblock: () => t('net.safety.usageUnblock', 'Usage: /unblock <name>.'),
  ban: () => t('net.safety.usageBan', 'Usage: /ban <name> [days|perm][: reason], or /unban <name>.'),
  unban: () => t('net.safety.usageUnban', 'Usage: /unban <name>.'),
  strikes: () => t('net.safety.usageStrikes', 'Usage: /strikes <name>.'),
  case: () => t('net.safety.usageCase', 'Usage: /case <name> - the open case on that player.'),
  dismiss: () => t('net.safety.usageDismiss', 'Usage: /dismiss <name> - closes their open case with no action.'),
});
/** AUDIT SAFE DOC-4 : THE MODERATORS' OWN LINES - /modhelp. MOD1's /mute and /unmute (net/moderation.js), this
 *  file's /ban, /unban and /strikes, and the reports' queue read in the game: the service answers each for a moderator
 *  alone (MODERATOR_HANDLES), so a player who asks reads what they could not do. */
export const modHelpLines = () => [
  t('net.safety.modHelpHead', 'Moderators\' commands:'),
  t('net.safety.modHelpMute', '/mute <name> [minutes], /unmute <name> - stop a player chatting for a while, or allow it again'),
  t('net.safety.modHelpBan', '/ban <name> [days|perm][: reason], /unban <name> - ban an account (the reason is shown to them), or lift it'),
  t('net.safety.modHelpStrikes', '/strikes <name> - their strikes, the next penalty, any current mute or ban, and their recent history'),
  t('net.safety.modHelpCases', '/cases - the open reports, the most credible first'),
  t('net.safety.modHelpCase', '/case <name> - one case: its lines (theirs marked >), reasons, notes and the reviewer\'s verdict (its line marked !)'),
  t('net.safety.modHelpDismiss', '/dismiss <name> - close a case with no action; an automatic mute it caused is lifted'),
];
const COMMAND_RE = new RegExp(`^/(${SAFETY_COMMANDS.join('|')})(?:\\s+([\\s\\S]*))?$`, 'i');

/**
 * Read a line as a safety command, or null if it is not one. `{ op, name?, reason?, days? }`, or `{ error }` for
 * a command typed wrong - said, never sent as chat. A NAME MAY HAVE A SPACE IN IT (a guest's always does), so a ban's
 * length is the LAST word, and only when that word is one; everything before it is the name.
 *
 * AUDIT SAFE DOC-13 + SERVICE-10 : AND WHAT FOLLOWS THE FIRST COLON IS THE MODERATOR'S OWN WORDS - a ban's reason
 * (`/ban <name> [days|perm]: <reason>`, which the banned player is shown). A name with a colon in it is banned from a
 * line's own menu. `/report` is the chat's own command (net/chatCommands.js), never this file's.
 * @param {string} text
 */
export function parseSafetyCommand(text) {
  const m = COMMAND_RE.exec(String(text ?? '').trim());
  if (!m) return null;
  const op = m[1].toLowerCase();
  const whole = (m[2] ?? '').trim();
  if (op === 'blocked' || op === 'conduct' || op === 'rules' || op === 'cases' || op === 'modhelp') return { op: op === 'rules' ? 'conduct' : op };
  // AUDIT SAFE DOC-13 + SERVICE-10: the words after the first colon - a ban's reason - never the name
  const colon = op === 'ban' ? whole.indexOf(':') : -1;
  const rest = colon >= 0 ? whole.slice(0, colon).trim() : whole;
  const words = colon >= 0 ? whole.slice(colon + 1).replace(/\s+/g, ' ').trim() : '';
  if (!rest) return { error: USAGE[/** @type {keyof typeof USAGE} */ (op)]() };
  if (op === 'ban') {
    const tail = /^(.*\S)\s+(\d+|perm|forever)$/i.exec(rest);
    const counted = !!tail && /^\d+$/.test(tail[2]);
    const days = !tail ? BAN_DAYS_DEFAULT : counted ? Number(tail[2]) : 0;
    if (counted && (!Number.isSafeInteger(days) || days < 1 || days > BAN_DAYS_MAX)) return { error: banRangeText() };
    return { op, name: tail ? tail[1] : rest, days, ...(words ? { reason: words } : {}) };
  }
  return { op, name: rest };
}