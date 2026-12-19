// @ts-check
// ═══════════════════════════════════════════════════════════════════
// ACC1e — THE ACCOUNT SERVICE, AS THE CLIENT SEES IT.
//
// Nerd-Garden-Co , asked whether to build the account creation screen
// before ACC1d: "Yes, please be detailed".
//
// One home for three things the screen must not each own a copy of:
// WHERE the service is, WHAT its routes are, and WHAT ITS REFUSALS
// MEAN. The screen renders; this decides nothing about pixels and
// everything about the wire.
//
// ═══ PURE, THE SAME WAY identityToken.js IS PURE ═══════════════════
//
// `fetch` and the storage are ARGUMENTS. Nothing here reads
// globalThis, no clock, no DOM. That is not tidiness: it is the only
// reason a node test can drive the whole sign-in ladder without a
// browser, and ACC1a already paid for the lesson that a law verified
// against a stub is a law about the stub. The pins drive this against
// a fetch that answers the REAL service's shapes.
//
// ═══ THE CREDENTIAL GOES IN A HEADER, AND ONLY IN A HEADER ═════════
//
// AUDIT-ACC F13 moved the session secret out of the query string
// because a URL is written into Cloudflare's request logs, into any
// Referer the page emits, and into browser history. The service now
// pins that door shut. This side must not reopen it, so `call` below
// has exactly one way to send a secret - `Authorization: Bearer` - and
// no parameter that could put one anywhere else. A pin holds it.
//
// ═══ THE RECOVERY CODE IS READABLE ONCE, AND THIS FILE NEVER KEEPS IT
//
// `register` and `recover` are the only two answers that carry one -
// RECOVERY-SET: and `newRecoveryCodes`, the profile's new set - and it
// is never written to storage here. The screen shows it and the
// player writes it down; a copy in localStorage would be a copy in the
// one place a stolen device reads first, and it would make "shown
// once" a sentence rather than a fact.
// ═══════════════════════════════════════════════════════════════════

import { HANDLE_RE, PASSWORD_MIN_LEN, PASSWORD_MAX_LEN } from './handleShape.js';
import { builtAccountBase, backupOpen, dialable } from './builtServices.js';   // SELFHOST (2026-11-15): the account service a build was made for
import { loginQueueOf, realmHeldOf } from './loginQueue.js';
import { serverSaidHeld } from './pvpHold.js';   // the account read's `held` - the ruleset's list for a page with no socket yet   // the Go account service's queue body (503 `{queue_position, eta_s, message}`)
import { setServerModRules } from '../systems/modRules.js';   // the account read's `modRules` - the ruleset's G block for a page with no socket yet
import { setServerTunables, rulesetRows } from '../systems/rulesetRows.js';   // the account read's `tunables` - the ruleset's other rows, for a page with no socket yet
import { NAME_MAX } from './wire.js';   // NAME-AS: the wire's bound on a name, in the sentence that says a character's is past it
import { LETTER_SUBJECT_MAX, LETTER_BODY_MAX, LETTER_LINES_MAX, LETTERS_SENT_MAX, LETTERS_PAIR_MAX } from './letterLaw.js';   // MAIL1: the letter's bounds, in the refusals' own sentences
import { muteRangeText } from './moderation.js';   // AUDIT 68 S14-mute-range-text-duplicated: the mute's bound in the refusal's sentence, from its home (L10N4: its reader)
import { HOME_CAP, RENT_ROOMS_MAX, RENT_HELD_MAX, RENT_DAYS_MAX } from './homeLaw.js';   // HOME1: the cap a refusal names; HOME-RENT: and the rooms'
import { DECOR_CAP, DECOR_YARD_CAP, DECOR_YARD_HIGH_WHY } from './decorLaw.js';   // DECOR1: the cap its refusal names; HOME-YARD: a yard's
import { MARKS_MAX, marksBankPerDay, MARKS_MOVE_MAX } from './marksLaw.js';   // MARKS1: the bounds its refusals name
import { NOTES_LIVE_MAX, NOTE_DAYS, NOTICE_DAYS_MAX } from './boardLaw.js';   // NOTICE1: the bounds its refusals name
import { SIGN_WHY, SIEGE_WHY, ROYAL_WHY, FEALTY_WHY, SELLSWORD_FEE_MAX } from './townSeatLaw.js';   // SEAT2a: the rosters' refusals in the board's own words; the fee's bound
import {
  DEEP_UNCONFIRMED_PER_DAY, STORES_MAX, WITHDRAW_MAX, COURT_WRITS_PER_DAY, RESPEC, HIGH_HIDES_PER_DAY,
} from './professionLaw.js';   // PROF1: the bounds its refusals name; PROF7: Hunting's rare hides (CAP-OFF: no day's cap)
import {
  GUILD_FOUND_RENOWN, GUILD_MEMBERS_MAX, GUILD_NAME_MIN, GUILD_NAME_MAX, GUILD_RANK_NAME_MAX, GUILD_MOVE_MAX,
  GUILD_RENAME_GOLD,
} from './guild/guildLaw.js';   // GUILD1: the bounds its refusals name; GUILD2a: a new name's price
import { GUILD_VAULT_SLOTS, GUILD_VAULT_HALL_SLOTS } from './guild/guildVaultLaw.js';   // GUILD2b: the vault's shelf, in its refusal's own sentence
import { MARKET_PRICE_MAX, MARKET_UNITS_MAX, MARKET_LISTINGS_MAX, MARKET_ORDERS_MAX, AUCTION_BID_MAX } from './marketLaw.js';   // PROF5: the bounds its refusals name
import { GUILD_WRITS_MAX, GUILD_STORES_MAX, COMMISSIONS_MAX, COMMISSIONS_FOR_MAX, WRIT_POSTS_MAX, WRIT_OPS_MAX, GUILD_CONTRACTS_MAX, CONTRACT_PAY_MAX, CONTRACT_DEEDS_MAX } from './writLaw.js';   // PROF6: the bounds its refusals name; SILVER-WAYS: a contract's
import { RENOWN_TRACKS_MAX } from './renown.js';   // RENOWN1: the tracks' bound, in its refusal's own sentence (RENOWN-CHAR: back with the tracks)
import { SERPENT_EMBERS } from './serpent/serpentHoardLaw.js';   // AUDIT 625 P4: the embers this build's serpent hoard mints, said with its claim
import { HERALDRY_CHANGE_DRAKES } from './heraldryLaw.js';   // GUILD1d: a change's cost, in its refusal's own sentence
import { t, localizedTable } from '../systems/textManager.js';   // L10N4: the refusals in the player's language, each read when it is said
import { VENDOR_REFUSAL_WORDS } from './vendorLaw.js';   // HOME-VENDOR: a trader's refusals
import { busyRead, busyAnswer, busyWaitMs, retryAfterMs, BUSY_HOLD_MS } from './busyLaw.js';   // BUSY-GATE: the reads that stand back while the service is overloaded
import { ARENA_TEXT } from '../systems/arena/arenaText.js';   // ARENA4b: the arena's refusals, in its own frozen table
import { cardById } from './iliac/iliacCards.js';   // AUDIT CARDS-6 D7: the card a short deck lacks, said by its name
import { jittered } from './backoff.js';   // STORM-SHED: a failed mint's hold, jittered as every book's wait is
import { viaShell } from './shellDoors.js';   // the desktop's game window reaches the service through its shell

/** WHERE THE SERVICE IS. Its own constant beside the relay's
 *  DEFAULT_SERVER (net/online.js), because they are two Workers and
 *  ACC0's whole argument is that they deploy apart - a player pointing
 *  at a test relay has not moved their account. */
export const DEFAULT_ACCOUNT_SERVICE = 'https://tamriel-unbound-accounts.tamrielunbound.workers.dev';
/** The Go box's account service for a build that bakes none: the realm's own domain (tuo-infra env.prod.env
 *  TUO_ENV_ACCOUNT_URL), as net/online.js DEFAULT_GATEWAY. DEFAULT_ACCOUNT_SERVICE above is the Cloudflare backup's
 *  now, dialed only with `cloudflare-backup` lifted. */
export const DEFAULT_ACCOUNT_URL = 'https://tamrielunbound.online';

/** The bounds the SERVICE enforces, restated here for the field caps
 *  alone. `password.js` PASSWORD_MIN/MAX and `guestName.js` HANDLE_RE
 *  are the law; a pin reads both and fails if these drift, because a
 *  field that lets a player type what the service will refuse is a
 *  refusal the player meets after pressing rather than before. The
 *  password's two live in handleShape.js beside the Go service's twin. */
export { PASSWORD_MIN_LEN, PASSWORD_MAX_LEN };
export const HANDLE_MAX_LEN = 24;

/** The storage keys this arc owns. DELIBERATELY NOT the SOC1 pair
 *  (`dagger.online.account` / `dagger.online.accountSecret`), which the
 *  HUB mints and matches. ACC1b settled that the account service cannot
 *  adopt the hub's pair - the hub is the only thing holding both
 *  credentials at once, so the merge belongs there - and two different
 *  credentials under one key is how a player gets signed out of both. */
// UPSTREAM-SPLIT: TUO's own slots - the upstream desktop app writes its session to the 'dagger.account.*' pair in the same Prefs folder
export const SESSION_KEY = 'tuo.account.session';
export const SERVICE_KEY = 'tuo.account.service';
/** The pair TUO wrote before UPSTREAM-SPLIT, and the upstream app still writes: read once to carry a TUO sign-in over, never written. */
export const LEGACY_SESSION_KEY = 'dagger.account.session';
export const LEGACY_SERVICE_KEY = 'dagger.account.service';
export const LEGACY_MIGRATED_KEY = 'tuo.account.migrated';
/** The Go page's own pair from before its doors were these (net/goAccount.js): read so a device signed in there keeps
 *  its sign-in and its base; never written as the session's home. */
export const GO_LEGACY_ACCOUNT_URL_KEY = 'tuo.go.account';
export const GO_LEGACY_SESSION_KEY = 'tuo.go.session';

/**
 * WHAT A REFUSAL MEANS, IN WORDS A PLAYER CAN ACT ON.
 *
 * The service answers a machine word (`handle-taken`, `bad-login`,
 * `password-short`). A screen that renders those has told the player
 * nothing; a screen that invents its own sentences per call site has
 * three of them for the same word by Friday. So the translation lives
 * HERE, once, keyed by exactly the words `server-account/src/` emits.
 *
 * AND `bad-login` IS DELIBERATELY VAGUE, because the service is. It is
 * the same word for a handle nobody holds and a password that is wrong,
 * and the two cost the same time besides - so a sentence here naming
 * which one would hand back the enumeration the service spent a
 * derivation to deny.
 *
 * L10N4: AND IN THE PLAYER'S LANGUAGE. Each sentence is a getter
 * through `t('account.refusal.<word>', English, bounds)`, read at the
 * moment it is said - never at module load, which runs before the boot
 * chooses the language. The machine words stay the keys, and English
 * reads exactly as it did. The seat board's own tables (townSeatLaw.js)
 * - and a trader's (vendorLaw.js), the arena's (arenaText.js) and the
 * yard's height (decorLaw.js) - are read through their own home, entry
 * by entry, as they are said.
 * REFUSALS is the frozen table of getters over these (localizedTable).
 */
/** L10N4: another table's sentences, each read from it when it is read here, so a table routed in its own home stays routed. */
const readEach = (table) => Object.fromEntries(Object.keys(table).map((k) => [k, () => table[k]]));
const REFUSAL_WORDS = {
  'handle-shape': () => t('account.refusal.handleShape', 'A username is one word, 3 to {max} characters, starting with a letter, and no spaces.', { max: HANDLE_MAX_LEN }),
  'handle-refused': () => t('account.refusal.handleRefused', 'That username is not allowed. Pick another.'),
  'handle-email': () => t('account.refusal.handleEmail', 'A username is never an email address - everyone you meet reads it. Pick a name.'),   // HANDLE-EMAIL
  'handle-taken': () => t('account.refusal.handleTaken', 'Somebody already has that username.'),
  'password-shape': () => t('account.refusal.passwordShape', 'That password cannot be used.'),
  'password-short': () => t('account.refusal.passwordShort', 'A password is at least {min} characters.', { min: PASSWORD_MIN_LEN }),
  'password-long': () => t('account.refusal.passwordLong', 'A password is at most {max} characters.', { max: PASSWORD_MAX_LEN }),
  'password-breached': () => t('account.refusal.passwordBreached', 'That password has turned up in a data breach, so it is one of the first an attacker tries. Pick a different one.'),
  'already-registered': () => t('account.refusal.alreadyRegistered', 'This account already has a username.'),
  'not-registered': () => t('account.refusal.notRegistered', 'This account has no password yet.'),
  // TERMS1: the two routes that make an account refuse a request that has not ticked the documents they hold
  'terms-unaccepted': () => t('account.refusal.termsUnaccepted', 'Tick both boxes to agree to the Terms of Service and the Privacy Policy.'),
  'terms-stale': () => t('account.refusal.termsStale', 'The Terms of Service or the Privacy Policy has changed. Reload the game (or update the app) to read the current version, then tick the boxes again.'),   // AUDIT PRE-MERGE 0929 T1: a reload brings the desktop app's own bundled copy back - the app is updated
  'legal-reaccept': () => t('account.refusal.legalReaccept', 'The Terms of Service or the Privacy Policy has changed. Read and agree to them again to play online.'),   // a world door's: the account agreed to older versions
  'no-account': () => t('account.refusal.noAccount', 'That account no longer exists.'),
  'bad-login': () => t('account.refusal.badLogin', 'That username and password do not match.'),
  'bad-code': () => t('account.refusal.badCode', 'That username and recovery code do not match.'),
  'codes-moved': () => t('account.refusal.codesMoved', 'Your recovery codes changed while that was asked. Try again.'),   // RECOVERY-SET: two presses raced (accounts.js newRecoveryCodes)
  // POI-1: the POI store's refusals (server-account/src/poi.js) - the editor's, said to a builder or an approver
  'poi-not-builder': () => t('account.refusal.poiNotBuilder', 'Only builders can do that. Ask a developer to add your username to the builders.'),
  'poi-not-approver': () => t('account.refusal.poiNotApprover', 'Only an approver can decide what goes into the world.'),
  'poi-not-author': () => t('account.refusal.poiNotAuthor', 'Only the builder who made that draft can do that.'),
  'poi-sha': () => t('account.refusal.poiSha', 'That upload was not named the way the editor names files. Reload the editor and try again.'),
  'poi-sha-mismatch': () => t('account.refusal.poiShaMismatch', 'That upload arrived damaged. Try again.'),
  'poi-kind': () => t('account.refusal.poiKind', 'That file is not the kind it was sent as.'),
  'poi-bad-mesh': () => t('account.refusal.poiBadMesh', 'That model could not be read. Import it again.'),
  'poi-bad-texture': () => t('account.refusal.poiBadTexture', 'That texture is not a PNG, JPEG or WebP image of at most 4096 pixels a side.'),
  'poi-quota': () => t('account.refusal.poiQuota', 'You have uploaded all you can today. Try again tomorrow.'),
  'poi-doc': () => t('account.refusal.poiDoc', 'This POI has problems to fix first - the editor lists them.'),
  'poi-state': () => t('account.refusal.poiState', 'That revision has changed since you opened it. Refresh and try again.'),
  'poi-not-live': () => t('account.refusal.poiNotLive', 'That POI is not in the world, so it cannot be retired.'),
  'poi-pending': () => t('account.refusal.poiPending', 'A retirement of that POI is already waiting for approval.'),
  // AUDIT POI: the store's newer words - a submission changed under the approver's look (S1), a builder's holdings full
  // (S10: a full shelf had been told a full day's uploads), and an entry taken off the shelf (U13: it had been told the
  // service does not know the request)
  'poi-changed': () => t('account.refusal.poiChanged', 'That submission has changed since you looked at it. Look at it again before you decide.'),
  'poi-drafts-full': () => t('account.refusal.poiDraftsFull', 'You have as many drafts and submissions open as one builder may. Send your drafts, or wait for an approver\'s word on what you sent, before starting another.'),
  'poi-shelf-full': () => t('account.refusal.poiShelfFull', 'Your entries fill the library shelf. Take some you no longer need off it before you keep more.'),
  'poi-shelf-spent': () => t('account.refusal.poiShelfSpent', 'You have put as many entries in the library as one builder may, those taken off included. Ask a developer to make room.'),
  'poi-gone': () => t('account.refusal.poiGone', 'That library entry has been taken off the shelf.'),
  email: () => t('account.refusal.email', 'That does not look like an email address.'),
  rate: () => t('account.refusal.rate', 'Too many attempts. Wait a few minutes and try again.'),
  auth: () => t('account.refusal.auth', 'You have been signed out. Sign in again.'),
  // PRIVATE-REPORT: Go report validation and rate-limit words; the report form's refusals (net/reportLaw.js; the Go
  // account service answers the same words)
  'report-needs-account': () => t('account.refusal.reportNeedsAccount', 'Private reports need a username and a password, so the developers can follow up with you. Give this account one, then send it.'),
  'report-kind': () => t('account.refusal.reportKind', 'Choose what kind of problem this is.'),
  'report-subject': () => t('account.refusal.reportSubject', 'Give the report a short title, 3 to 80 characters.'),
  'report-body': () => t('account.refusal.reportBody', 'Describe the problem in 10 to 3,000 characters: what happens, and the steps that make it happen.'),
  'report-rid': () => t('account.refusal.reportRid', 'That report could not be sent. Try again.'),
  'report-rate': () => t('account.refusal.reportRate', 'You have sent several reports in the last hour. Wait a while, then send this one.'),
  'report-full': () => t('account.refusal.reportFull', 'You have 20 reports the developers have not closed yet. Wait for them to be looked at before you send more.'),
  'no-signing-key': () => t('account.refusal.noSigningKey', 'The account service cannot vouch for accounts right now.'),
  body: () => t('account.refusal.body', 'The account service could not read that request.'),
  method: () => t('account.refusal.method', 'The account service refused that request.'),
  // The two the ROUTER refuses with, before any account is looked at.
  // Found by the pin that walks the service's own source rather than by
  // anybody remembering them: a player meeting a 404 or a cold database
  // deserves a sentence as much as one who mistyped a password.
  'not-found': () => t('account.refusal.notFound', 'The account service does not know that request. The game may need updating.'),
  'no-database': () => t('account.refusal.noDatabase', 'The account service is starting up. Try again in a moment.'),
  queue: () => t('account.refusal.queue', 'Many players are signing in at once - you are in line. Try again in a few seconds.'),   // ADMIT-LINE (server-account/src/admit.js): the sign-in line
  realm_held: () => t('account.refusal.realmHeld', 'This realm is not open yet. Try again later.'),
  withheld: () => t('held.withheld', 'This is not open on this realm yet.'),   // a held feature's act (the ruleset's `pvp`, farming's) - the one line   // a held realm (PTR before it opens) refuses the mint 403
  // ACC2, the cloud saves. Every one of these is a sentence a player
  // can act on, which is the whole rule of this table - "too-large" is
  // not a thing to read and "that save is too big to back up" is.
  'saves-need-account': () => t('account.refusal.savesNeedAccount', 'Cloud saves need a username and a password. Give this account one and your saves can follow you.'),
  'too-many-saves': () => t('account.refusal.tooManySaves', 'Your cloud backup is full. Delete a save there to make room.'),
  'too-large': () => t('account.refusal.tooLarge', 'That save is too big to back up.'),
  'no-slot': () => t('account.refusal.noSlot', 'That save is not in your cloud backup.'),
  'no-data': () => t('account.refusal.noData', 'That backup is incomplete - it was interrupted. Back it up again.'),
  'save-lost': () => t('account.refusal.saveLost', 'The realm could not read this character\'s last save. Ask support - staff can bring back an earlier one.'),
  'no-storage': () => t('account.refusal.noStorage', 'Cloud saves are unavailable right now. Try again later.'),
  // ACC3, the titles. `not-held` is the one a player can actually
  // meet - a title lapses (a developer taken off the list) between the
  // card being drawn and the button being pressed - so it says what
  // happened rather than blaming them. `no-title` is a build that has
  // fallen behind the service's vocabulary, which is a different thing
  // and gets a different sentence.
  'not-held': () => t('account.refusal.notHeld', 'That title is not yours to wear any more.'),
  'no-title': () => t('account.refusal.noTitle', 'The account service does not know that title. The game may need updating.'),
  // WB9g, the Broker's insignia (server-account/src/accounts.js buyInsignia, equipAura)
  'no-glyph': () => t('account.refusal.noGlyph', 'The account service does not know that glyph. The game may need updating.'),   // GLYPH-WEAR
  'no-name-as': () => t('account.refusal.noNameAs', 'The account service does not know that choice of name. The game may need updating.'),   // NAME-AS
  'no-insignia': () => t('account.refusal.noInsignia', 'The Broker does not sell that any more. The game may need updating.'),
  owned: () => t('account.refusal.owned', 'Your account already owns that.'),
  short: () => t('account.refusal.short', 'Your account has too few embers for that.'),   // WB12a; WB13b: the card says the rule; AUDIT WB12d (A4): a rite's ember counts, and is no breach closed
  guest: () => t('account.refusal.guest', 'Insignia need a registered account. Add a username and password first.'),
  // ARENA4, the banners (server-account/src/arena.js arenaTeam)
  'bad-banner': () => t('account.refusal.badBanner', 'The arena knows only the Red Banner and the Blue. The game may need updating.'),
  // AUDIT ARENA-LADDER, a ladder attempt's ticket (arena.js arenaAttempt): a bout that is not the climb's next, and a
  // tier or bout out of the ladder's
  'order': () => t('account.refusal.order', 'That is not your next ladder bout. Open the Arena window to see where you stand.'),
  'bad-bout': () => t('account.refusal.badBout', 'The arena has no such ladder bout. The game may need updating.'),
  'ladder-needs-account': () => t('account.refusal.ladderNeedsAccount', 'The ladder online needs a username and a password. Give this account one and your climb is kept.'),   // AUDIT ARENA-LADDER 2: a guest climbs nothing online
  joined: () => t('account.refusal.joined', 'You already fight under a banner. Quit it at its own recruiter first.'),
  season: () => t('account.refusal.season', 'You quit the other banner this season. You may join it when the next season opens.'),
  // PATREON-LINK, a patron's own Patreon (server-account/src/patreon.js). `signature` is the webhook's, met by Patreon
  // and never a player; it has a sentence because every word the service says does.
  'patreon-closed': () => t('account.refusal.patreonClosed', 'Linking Patreon is not switched on yet.'),
  'patreon-down': () => t('account.refusal.patreonDown', 'Patreon did not answer. Try linking again in a minute.'),
  'patreon-needs-account': () => t('account.refusal.patreonNeedsAccount', 'Linking Patreon needs a username and a password. Give this account one first.'),
  signature: () => t('account.refusal.signature', 'The account service could not check who sent that request.'),
  // MOD1, moderation. A moderator reads these in chat, beside the
  // command they just typed.
  'not-moderator': () => t('account.refusal.notModerator', 'Only moderators can do that.'),
  protected: () => t('account.refusal.protected', 'Moderators cannot be muted.'),
  'no-player': () => t('account.refusal.noPlayer', 'That player could not be found.'),
  // DUEL1: the duelling record - a loss named against oneself (two tabs of one account duelling)
  self: () => t('account.refusal.self', 'A duel against your own account does not count.'),
  'bad-minutes': muteRangeText,
  // MAIL1, letters. The words are the service's (server-account/src/letters.js) and the letter's law's
  // (net/letterLaw.js, which the service returns verbatim); every one says what to do next.
  'mail-needs-account': () => t('account.refusal.mailNeedsAccount', 'Letters need a username and a password. Give this account one and you can send and receive them.'),
  // SERVER-POST, the server's post (server-account/src/post.js): the developers' messages, and the items in them
  'post-needs-account': () => t('account.refusal.postNeedsAccount', 'The mailbox needs a username and a password. Give this account one and the developers can send you post.'),
  'no-post': () => t('account.refusal.noPost', 'That message is not in your mailbox any more.'),
  'post-no-item': () => t('account.refusal.postNoItem', 'That message holds no item to claim.'),
  'post-claimed': () => t('account.refusal.postClaimed', 'That item has already been claimed.'),
  'post-unclaimed': () => t('account.refusal.postUnclaimed', 'Claim the item in that message before you throw it away.'),
  muted: () => t('account.refusal.muted', 'You are muted, so you cannot send letters or pin notes until the mute ends.'),
  'no-reader': () => t('account.refusal.noReader', 'No registered player has that username.'),
  // NAME-AS: a friend's letter goes to their ACCOUNT (server-account/src/letters.js `toAccount`), so a friend with no
  // username yet is told apart from a username nobody has
  'reader-guest': () => t('account.refusal.readerGuest', 'They have no username yet, so they cannot get letters.'),
  'to-self': () => t('account.refusal.toSelf', 'A letter goes to another player.'),
  'inbox-full': () => t('account.refusal.inboxFull', 'Their letterbox is full. They have to throw letters away before another fits.'),
  'no-letter': () => t('account.refusal.noLetter', 'That letter is not in your letterbox any more.'),
  'mail-rate': () => t('account.refusal.mailRate', 'You have sent a lot of letters. At most {perHour} an hour, and {perPlayer} to one player.', { perHour: LETTERS_SENT_MAX, perPlayer: LETTERS_PAIR_MAX }),
  'no-subject': () => t('account.refusal.noSubject', 'A letter needs a subject.'),
  'subject-long': () => t('account.refusal.subjectLong', 'A subject is at most {max} characters.', { max: LETTER_SUBJECT_MAX }),
  'no-body': () => t('account.refusal.noBody', 'A letter needs some words.'),
  'body-long': () => t('account.refusal.bodyLong', 'A letter is at most {max} characters.', { max: LETTER_BODY_MAX }),
  'body-lines': () => t('account.refusal.bodyLines', 'A letter is at most {max} lines.', { max: LETTER_LINES_MAX }),
  // RENOWN1, Renown. Each is a build or a device the service does not believe, never a player's mistake:
  // the words say what happened, since there is nothing to retype. (RENOWN-CHAR: all three are this service's again.)
  'renown-character': () => t('account.refusal.renownCharacter', 'The account service could not tell which character earned that.'),
  'renown-xp': () => t('account.refusal.renownXp', 'The account service refused that experience report.'),
  'renown-full': () => t('account.refusal.renownFull', 'This account already has Renown for {max} characters, the most it keeps.', { max: RENOWN_TRACKS_MAX }),
  // HOME1, the online homes (server-account/src/homes.js). A player meets these at a front door, beside the price.
  'homes-need-account': () => t('account.refusal.homesNeedAccount', 'Owning a home needs a username and a password. Give this account one and you can buy one.'),
  'home-taken': () => t('account.refusal.homeTaken', 'Somebody else owns this home now.'),
  'no-deed': () => t('account.refusal.noDeed', 'Your house\'s deed is not in your saved game yet. It will be kept for you once the game has saved.'),   // FIELD BUGS KNIGHT-HOUSE: the hold reads the deed off the realm record
  'home-update': () => t('account.refusal.homeUpdate', 'This game is out of date. Reload it to buy a home.'),   // WD3 (AUDIT WD3 B2): a build from before the town mods
  'home-towns': () => t('account.refusal.homeTowns', 'The towns could not be loaded as the other players here see them. Reload the game to buy a home.'),   // WD3 (AUDIT WD3 B1): a town mod's pack did not load
  'home-layout': () => t('account.refusal.homeLayout', 'The town records here are still being read. Try again in a moment.'),   // WD3: the town is built again as the room's (scenes/world.js hearHomeLayouts)
  'home-cap': () => t('account.refusal.homeCap', 'A character can own at most {max} homes. Sell one to buy another.', { max: HOME_CAP }),
  'home-rate': () => t('account.refusal.homeRate', 'You have bought and sold a lot of homes this hour. Try again later.'),
  'no-home': () => t('account.refusal.noHome', 'That home is not yours any more.'),
  'not-heir': () => t('account.refusal.notHeir', 'Only a living character of the same line as its fallen owner can take up that home.'),   // PERMADEATH-HOUSES: server-account/src/homes.js inheritHome
  'bad-home': () => t('account.refusal.badHome', 'The account service could not tell which building that is.'),
  'home-character': () => t('account.refusal.homeCharacter', 'The account service could not tell which character this is for.'),
  'bad-entry': () => t('account.refusal.badEntry', 'The account service does not know that setting. The game may need updating.'),
  'no-session': () => t('account.refusal.noSession', 'You are not signed in to an account.'),
  // HOME-RENT: a home's rooms, rented (server-account/src/rent.js) - met at a door, or in the owner's decorator
  'rent-taken': () => t('account.refusal.rentTaken', 'Somebody else is renting that room now.'),
  'rent-held': () => t('account.refusal.rentHeld', 'You already rent {max} rooms. Let one run out before you rent another.', { max: RENT_HELD_MAX }),
  'rent-rooms': () => t('account.refusal.rentRooms', 'A home can offer at most {max} rooms to rent.', { max: RENT_ROOMS_MAX }),
  'rent-none': () => t('account.refusal.rentNone', 'There is no rent waiting to be collected.'),
  'rent-own': () => t('account.refusal.rentOwn', 'You cannot rent a room in your own home.'),
  'rent-price': () => t('account.refusal.rentPrice', 'The owner has changed the price of that room. Look again.'),
  'rent-rate': () => t('account.refusal.rentRate', 'You have changed a great deal about rooms this hour. Try again later.'),
  'rent-long': () => t('account.refusal.rentLong', 'A room can be rented at most {max} days ahead.', { max: RENT_DAYS_MAX }),
  'no-rent-room': () => t('account.refusal.noRentRoom', 'That room is not offered to rent any more.'),
  'bad-room': () => t('account.refusal.badRoom', 'The account service could not read that room.'),
  'home-tenants': () => t('account.refusal.homeTenants', 'Somebody is renting a room in your home. It cannot be sold or deleted until their days run out.'),
  'home-rent-due': () => t('account.refusal.homeRentDue', 'Rent is waiting to be collected at your home. Collect it first.'),
  // ARENA4b: a home the arena displaced (homes.js arenaMoveHome), and a house of its block an old build would buy
  'home-arena': () => ARENA_TEXT.homeMove.arena,
  'home-unmoved': () => ARENA_TEXT.homeMove.unmoved,
  'home-changed': () => ARENA_TEXT.homeMove.changed,
  // HOME-VOTE: a town's word on a player's house (server-account/src/homeVotes.js) - met at its door
  'vote-own': () => t('account.refusal.voteOwn', 'You cannot vote on your own home, or on the hall of your own guild.'),
  'vote-rate': () => t('account.refusal.voteRate', 'You have voted on a great many homes this hour. Try again later.'),
  'vote-young': () => t('account.refusal.voteYoung', 'An account must have had its username and password for a week to vote on homes.'),   // AUDIT HOME-VOTE A1: HOME_VOTE_AGE_S (II A7: a week REGISTERED - a guest played a year is no older for it)
  'bad-vote': () => t('account.refusal.badVote', 'The account service could not read that vote. The game may need updating.'),
  // HOME-LOOK: an online home's outside (server-account/src/homes.js setHomeLook)
  'bad-look': () => t('account.refusal.badLook', 'The account service could not read that look. The game may need updating.'),
  // DECOR1: an online home's decor (server-account/src/decor.js)
  'decor-cap': () => t('account.refusal.decorCap', 'A home holds at most {max} pieces. Remove one to place another.', { max: DECOR_CAP }),
  'yard-cap': () => t('account.refusal.yardCap', 'A yard holds at most {max} pieces. Remove one to place another.', { max: DECOR_YARD_CAP }),   // HOME-YARD
  'yard-high': () => DECOR_YARD_HIGH_WHY,   // YARD-HEIGHT (AUDIT Y3): the decorator's own sentence
  'decor-taken': () => t('account.refusal.decorTaken', 'Another piece already stands under that name. Place it again.'),
  'decor-rate': () => t('account.refusal.decorRate', 'You have placed and moved a great deal this hour. Try again later.'),
  'no-decor': () => t('account.refusal.noDecor', 'That piece is not in your home any more.'),
  'bad-decor': () => t('account.refusal.badDecor', 'The account service could not read that piece.'),
  'decor-figure': () => t('account.refusal.decorFigure', 'That person was set back to their own size from another game. Look at the room again.'),   // AUDIT HOME-VOTE II C2: a stale copy of a figure grown before DECOR-FIGURE
  // GUILD1: the guilds (server-account/src/guilds.js)
  'guilds-need-account': () => t('account.refusal.guildsNeedAccount', 'Guilds need a username and a password. Give this account one and you can found or join one.'),
  'guild-character': () => t('account.refusal.guildCharacter', 'The account service could not tell which character that is.'),
  'bad-guild': () => t('account.refusal.badGuild', 'A guild\'s name is {min} to {max} letters, digits, spaces, apostrophes or hyphens, and its tag 2 to 4 capitals or digits.', { min: GUILD_NAME_MIN, max: GUILD_NAME_MAX }),
  'guild-rate': () => t('account.refusal.guildRate', 'You have changed a great deal in your guild this hour. Try again later.'),
  'guild-renown': () => t('account.refusal.guildRenown', 'Founding a guild takes Renown {renown}.', { renown: GUILD_FOUND_RENOWN }),
  'guild-already': () => t('account.refusal.guildAlready', 'This character already belongs to a guild.'),
  'guild-name-taken': () => t('account.refusal.guildNameTaken', 'Another guild already bears that name.'),
  'guild-tag-taken': () => t('account.refusal.guildTagTaken', 'Another guild already bears that tag.'),
  'no-guild': () => t('account.refusal.noGuild', 'This character belongs to no guild.'),
  'guild-rank': () => t('account.refusal.guildRank', 'Your rank in the guild cannot do that.'),
  'guild-full': () => t('account.refusal.guildFull', 'The guild already holds {max} members.', { max: GUILD_MEMBERS_MAX }),
  'no-invite': () => t('account.refusal.noInvite', 'That invitation is no longer open.'),
  'guild-master-leaves': () => t('account.refusal.guildMasterLeaves', 'Hand the guild on to another member before you leave it.'),
  'guild-treasury': () => t('account.refusal.guildTreasury', 'Take the gold out of the treasury first.'),
  'realm-market-open': () => t('account.refusal.realmMarketOpen', 'This character still has business on the market - a listing, an auction, a bid, a buy order, a commission, or goods on the way or waiting to be collected. Settle it first.'),   // PROF-DELETE   // AUDIT 28 M3: the Marks go to the guildmaster with the guild
  'no-member': () => t('account.refusal.noMember', 'That member is no longer in the guild.'),
  'bad-ranks': () => t('account.refusal.badRanks', 'Each rank needs a name of its own, 1 to {max} letters, digits, spaces, apostrophes or hyphens.', { max: GUILD_RANK_NAME_MAX }),
  'bad-gold': () => t('account.refusal.badGold', 'Gold goes in or out 1 to {max} at a time.', { max: GUILD_MOVE_MAX }),
  'guild-treasury-full': () => t('account.refusal.guildTreasuryFull', 'The treasury can hold no more.'),
  'guild-treasury-short': () => t('account.refusal.guildTreasuryShort', 'The treasury does not hold that much.'),
  // AUDIT REALM L1-F3: a realm withdrawal takes from what realm records paid in alone (guilds.js `realm_gold`). GUILD-LETTER
  // (FIELD BUGS): the words say that rule. They named only "before the realm" - but the old lane's deposits
  // made since are held the same - and never said what a realm character may still take out
  'guild-treasury-old': () => t('account.refusal.guildTreasuryOld', 'A realm character takes out only the gold realm characters put in, and not that much of theirs is left. The rest came in before the realm or from a character outside it - it stays in the treasury.'),
  // WB5b: a gate's kill receipt carried to the service. net/gate/gateClaims.js says nothing of these to the player - it keeps
  // what they do not settle and lets go of what they do - but a word the service can say is a word with a sentence.
  'no-gate-key': () => t('account.refusal.noGateKey', 'The account service cannot check a gate\'s receipt right now. It is kept and tried again.'),
  receipt: () => t('account.refusal.receipt', 'That gate\'s receipt was not signed by the gate, or it has run out.'),
  'not-yours': () => t('account.refusal.notYours', 'That gate\'s receipt names another account.'),
  'no-such-boss': () => t('account.refusal.noSuchBoss', 'The account service knows no terror of the region by that name.'),
  // INT8: DUEL1's loser's own report, retired - a duel's result is the relay's receipt now
  retired: () => t('account.refusal.retired', 'That is no longer how a duel is recorded - the duel\'s referee records it.'),
  // INT9: a death in the open zone's drop (server-account/src/wild.js) - the fallen's own tab has the first half minute
  grace: () => t('account.refusal.grace', 'The fallen still has a moment to settle their own fall. It is tried again shortly.'),
  nonce: () => t('account.refusal.nonce', 'That fall could not be read. Try again.'),
  room: () => t('account.refusal.room', 'That fall named no place its remains could lie. Try again.'),
  // PVP-ESCROW (FIELD BUGS the two-phase handoff - server-account/src/wild.js wildCollect, wildReclaim,
  // wildEscrows): the world host's collect and reclaim say nothing of these to the player - it keeps what they do not
  // settle and lets go of what they do - but a word the service can say is a word with a sentence (ACC1e)
  'no-escrow': () => t('account.refusal.noEscrow', 'That piece is not held for this character.'),
  'escrow-moved': () => t('account.refusal.escrowMoved', 'That piece moved meanwhile. It is looked at again.'),
  'escrow-collected': () => t('account.refusal.escrowCollected', 'That piece has already been collected.'),
  'escrow-returned': () => t('account.refusal.escrowReturned', 'That piece has already gone back to the one who fell.'),
  'escrow-late': () => t('account.refusal.escrowLate', 'That piece was collected too late - it goes back to the one who fell.'),
  'escrow-wait': () => t('account.refusal.escrowWait', 'That piece is still held for its killer. It comes back to you shortly.'),
  // MARKS1: Marks, the server's currency (server-account/src/marks.js)
  'marks-need-account': () => t('account.refusal.marksNeedAccount', 'Silver is kept by registered accounts. Add a username to hold it.'),
  'marks-closed': () => t('account.refusal.marksClosed', 'The counting-houses are not striking silver yet.'),
  'marks-rid': () => t('account.refusal.marksRid', 'That request could not be read. Try again.'),
  'bad-marks': () => t('account.refusal.badMarks', 'Silver moves 1 to {max, number} at a time, and the Bank buys at most {perDay} a day.', { max: MARKS_MOVE_MAX, perDay: marksBankPerDay(rulesetRows()) }),
  'marks-short': () => t('account.refusal.marksShort', 'You do not hold that much silver.'),
  'marks-bank-cap': () => t('account.refusal.marksBankCap', 'The Bank buys at most {perDay} silver from you a day.', { perDay: marksBankPerDay(rulesetRows()) }),
  'marks-full': () => t('account.refusal.marksFull', 'An account holds at most {max, number} silver.', { max: MARKS_MAX }),
  'guild-marks-short': () => t('account.refusal.guildMarksShort', 'The treasury does not hold that much silver.'),
  'guild-marks-full': () => t('account.refusal.guildMarksFull', 'A guild\'s treasury holds at most {max, number} silver.', { max: MARKS_MAX }),
  'marks-rate': () => t('account.refusal.marksRate', 'You have moved a great deal of silver this hour. Try again later.'),
  'bad-find': () => t('account.refusal.badFind', 'That find could not be read.'),   // SILVER-FINDS: a loot find of no kind the service knows
  'marks-young': () => t('account.refusal.marksYoung', 'Silver turns up in finds and gathering once your account is a week old.'),   // AUDIT 625 S1: the witnesses' own age
  'not-developer': () => t('account.refusal.notDeveloper', 'Only a developer may do that.'),   // MARKS1's report, NOTICE1's notices, CUSTOMS-PASS's grant
  // SEAT1a: the seats' registry (server-account/src/townSeats.js)
  'seats-need-account': () => t('account.refusal.seatsNeedAccount', 'The seats are witnessed by registered accounts. Add a username to witness one.'),
  'seats-closed': () => t('account.refusal.seatsClosed', 'The seats are not open yet.'),
  'seats-settling': () => t('account.refusal.seatsSettling', 'The week is turning at the seats. Try again in a moment.'),   // SEAT-LEASE: another request settles the Turning
  'bad-seat': () => t('account.refusal.badSeat', 'That seat could not be read.'),
  'seats-rate': () => t('account.refusal.seatsRate', 'You have reported a great many seats this hour. Try again later.'),
  'seat-struck': () => t('account.refusal.seatStruck', 'That seat was struck from the registry.'),
  // SEAT1b: influence (server-account/src/seatInfluence.js)
  'seat-unconfirmed': () => t('account.refusal.seatUnconfirmed', 'That seat is not confirmed yet. Seats are confirmed once enough players have seen them.'),
  'seat-reckoning': () => t('account.refusal.seatReckoning', 'Pledges are locked until the Turning, Sundas (Sunday) 18:00 UTC.'),
  'seat-pledges-full': () => t('account.refusal.seatPledgesFull', 'Your guild has pledged in five regions this week. Take one pledge down first.'),
  'seat-no-pledge': () => t('account.refusal.seatNoPledge', 'Your guild is not pledged to that seat this week.'),
  'seat-tribute-cap': () => t('account.refusal.seatTributeCap', 'Tribute is at most a fifth of your guild\'s week at a seat. Earn more influence there first.'),
  'bad-tribute': () => t('account.refusal.badTribute', 'Tribute is paid in multiples of 10 silver.'),
  'bad-watch': () => t('account.refusal.badWatch', 'Those watch receipts could not be read.'),
  // SEAT1c: the Charters
  'seat-not-held': () => t('account.refusal.seatNotHeld', 'Your guild does not hold that Charter.'),
  'seat-held-here': () => t('account.refusal.seatHeldHere', 'Your guild holds a Charter in this region, and is pledged to it.'),
  // SEAT1d: the holder's levers
  'bad-tithe': () => t('account.refusal.badTithe', 'A Tithe is a whole percent, at most the seat\'s cap: 10% at a palace and 15% at a crown, a point more for each tier of its Market Hall.'),   // AUDIT SEATS-3 C6: the Market Hall raises the cap (fortLaw.js marketHallTitheCap)
  'tithe-this-week': () => t('account.refusal.titheThisWeek', 'The Tithe has been set this week already. It may change again after the Turning.'),
  'bad-edict': () => t('account.refusal.badEdict', 'There is no such Edict.'),
  'edict-twice': () => t('account.refusal.edictTwice', 'That Edict rules this week, and only Market Day may be proclaimed two weeks running.'),
  'edict-tier': () => t('account.refusal.edictTier', 'Only a crown may proclaim that Edict.'),
  'seat-no-edict': () => t('account.refusal.seatNoEdict', 'No Edict is proclaimed for next week.'),
  'bad-bounty': () => t('account.refusal.badBounty', 'A Bounty sets aside at least 20 silver, and at most 100,000.'),
  'bad-orc-camp': () => t('account.refusal.badOrcCamp', 'That camp is not one the Orc Raids count.'),   // SEASON1 part two
  // SEAT2a: the battles' week - the window, the rosters, the Sellswords (the board's own words: townSeatLaw.js SIGN_WHY)
  'bad-window': () => t('account.refusal.badWindow', 'A window is a day from Middas to Loredas (Wednesday to Saturday) and a start from 16:00 to 02:00 UTC.'),
  'bad-fee': () => t('account.refusal.badFee', 'A Sellsword\'s fee is a whole amount of silver, at most {max, number}.', { max: SELLSWORD_FEE_MAX }),
  'bad-handle': () => t('account.refusal.badHandle', 'Name the account by its username.'),
  'no-such-account': () => t('account.refusal.noSuchAccount', 'There is no account by that name.'),
  'hire-none': () => t('account.refusal.hireNone', 'That Sellsword has no contract to withdraw.'),
  'hire-twice': () => t('account.refusal.hireTwice', 'That account has a contract here already.'),
  ...readEach(SIGN_WHY),
  ...readEach(SIEGE_WHY),   // SEAT2a part three: the pass and the Honours
  ...readEach(ROYAL_WHY),   // CROWN1 part two: the Royal Tourney's pass and bouts
  ...readEach(FEALTY_WHY),   // CROWN2: fealty and Pacts
  ...readEach(VENDOR_REFUSAL_WORDS),   // HOME-VENDOR
  // NOTICE1: the Notice Board (server-account/src/board.js)
  'board-need-account': () => t('account.refusal.boardNeedAccount', 'Notes are pinned by registered accounts. Add a username to pin one.'),
  'board-closed': () => t('account.refusal.boardClosed', 'The notice board is not open yet.'),
  'bad-board': () => t('account.refusal.badBoard', 'That board could not be read.'),
  'board-rid': () => t('account.refusal.boardRid', 'That request could not be read. Try again.'),
  'bad-note-days': () => t('account.refusal.badNoteDays', 'A note stands for {list} or {last} days.', { list: NOTE_DAYS.slice(0, -1).join(', '), last: NOTE_DAYS[NOTE_DAYS.length - 1] }),
  'bad-note-button': () => t('account.refusal.badNoteButton', 'That note cannot carry that button.'),
  'bad-notice-days': () => t('account.refusal.badNoticeDays', 'A notice stands for 1 to {max} days.', { max: NOTICE_DAYS_MAX }),
  'notes-full': () => t('account.refusal.notesFull', 'You have {max} notes up already. Take one down first.', { max: NOTES_LIVE_MAX }),
  'note-no-guild': () => t('account.refusal.noteNoGuild', 'Your character is in no guild to recruit for.'),
  'no-note': () => t('account.refusal.noNote', 'That note is no longer on the board.'),
  'no-notice': () => t('account.refusal.noNotice', 'That notice is no longer on the board.'),
  'own-note': () => t('account.refusal.ownNote', 'That note is your own.'),
  'bad-act': () => t('account.refusal.badAct', 'That could not be done.'),
  'board-rate': () => t('account.refusal.boardRate', 'You have pinned a great many notes this hour. Try again later.'),
  'board-ops-rate': () => t('account.refusal.boardOpsRate', 'You have done a great deal at the boards this hour. Try again later.'),   // AUDIT 28 N14: a take-down's and a report's
  // PROF1: the professions (server-account/src/professions.js)
  'prof-need-account': () => t('account.refusal.profNeedAccount', 'The Stores are kept for registered accounts. Add a username to gather.'),
  'prof-closed': () => t('account.refusal.profClosed', 'The guilds of the trades are not open yet.'),
  'prof-character': () => t('account.refusal.profCharacter', 'This character could not be named to the counting-houses.'),
  'prof-rid': () => t('account.refusal.profRid', 'That request could not be read. Try again.'),
  'bad-node': () => t('account.refusal.badNode', 'There is nothing here to gather.'),
  'prof-kind': () => t('account.refusal.profKind', 'There is nothing here to gather.'),
  'prof-pixel': () => t('account.refusal.profPixel', 'The land here is known otherwise to the counting-houses.'),
  'prof-day': () => t('account.refusal.profDay', 'The day that gathering belonged to has ended.'),
  'prof-late': () => t('account.refusal.profLate', 'That gathering reached the counting-houses too late to count.'),
  'prof-night': () => t('account.refusal.profNight', 'You need daylight to gather effectively!'),   // ANY-HOUR: the service says it no more - kept for one not yet redeployed
  'prof-rank': () => t('account.refusal.profRank', 'Your craft is not yet skilled enough for that.'),
  // CAP-OFF : the day's cap's four - this one, `prof-account-cap`, `prof-hunt-cap` and `prof-fish-cap` - the
  // service says no more; kept, without the numbers it no longer holds, for one not yet redeployed
  'prof-cap': () => t('account.refusal.profCap', 'You have gathered all a day allows.'),
  // AUDIT 29
  'prof-account-cap': () => t('account.refusal.profAccountCap', 'Your account has gathered all a day allows in this craft, across your characters.'),
  'prof-deep-cap': () => t('account.refusal.profDeepCap', 'Dungeons nobody has vouched for give you {max} veins a day.', { max: DEEP_UNCONFIRMED_PER_DAY }),
  'prof-spec-stale': () => t('account.refusal.profSpecStale', 'Your specialization changed elsewhere. Look again before you choose.'),
  'prof-spec-taken': () => t('account.refusal.profSpecTaken', 'A specialization was chosen there already. Look again.'),
  'stores-full': () => t('account.refusal.storesFull', 'Your Stores hold {max, number} of that already.', { max: STORES_MAX }),
  'stores-short': () => t('account.refusal.storesShort', 'Your Stores do not hold that many.'),
  // BAG1: what is carried - the service's count of it at its bound, or a pack and bag holding fewer than a deposit asks
  'carried-full': () => t('account.refusal.carriedFull', 'You carry {max, number} of that already - put some in your Stores first.', { max: STORES_MAX }),
  'carried-short': () => t('account.refusal.carriedShort', 'You do not carry that many that you gathered or took from your Stores.'),
  'bad-held': () => t('account.refusal.badHeld', 'Your pack could not be counted - try again.'),
  'materials-short': () => t('account.refusal.materialsShort', 'You do not have that many - in your Stores, your Materials Bag and your pack together.'),
  'deposit-kept': () => t('account.refusal.depositKept', 'Your materials are on their way into your Stores - the counting-house has not answered yet. Try again in a moment.'),   // AUDIT BAG1 B8
  'deposit-busy': () => t('account.refusal.depositBusy', 'Your last put-in is still being counted. Try again in a moment.'),   // AUDIT2 BAG1 K12: one deposit at a time
  'deposit-unsaved': () => t('account.refusal.depositUnsaved', 'Your game could not be saved just now, so nothing went into your Stores. Try again in a moment.'),   // AUDIT2 BAG1 H2: the take saved before the ask
  'deposit-unsent': () => t('account.refusal.depositUnsent', 'That put-in was never sent - its materials are still with you.'),   // AUDIT2 BAG1 K7: a kept deposit whose take the save never saw (askDeposit)
  'bad-deposit-order': () => t('account.refusal.badDepositOrder', 'That cannot be put in the Stores that way.'),
  'node-taken': () => t('account.refusal.nodeTaken', 'You have already gathered here today.'),
  'bad-material': () => t('account.refusal.badMaterial', 'The Stores do not keep that.'),
  'bad-recipe': () => t('account.refusal.badRecipe', 'The forge knows no such work.'),   // PROF2
  // CRAFT-C2b: the C2 craft's and the stations' refusals (server-account/src/craft.js) - the fill's words are the craft
  // window's own (ui/professions/craftWords.js, the same rows), the service-only ones (a station none stands at, a bad
  // place, a pattern asked by its word, a key no grade law spells) said here alone
  'fill-shape': () => t('account.refusal.fillShape', 'The fill could not be read - each slot names a material and its units.'),
  'fill-family': () => t('account.refusal.fillFamily', 'That work takes no fill - it is made as its recipe says.'),
  'fill-slot': () => t('account.refusal.fillSlot', 'That pattern has no such slot.'),
  'fill-key': () => t('account.refusal.fillKey', 'That material is not one the Stores keep.'),
  'fill-missing': () => t('prof.craft.refusal.fillMissing', 'Every slot of the pattern needs a material in it.'),
  'fill-kind': () => t('prof.craft.refusal.fillKind', 'That material does not go in that slot.'),
  'fill-count': () => t('prof.craft.refusal.fillCount', 'The pattern asks more units of that slot than you put in.'),
  'fill-short': () => t('prof.craft.refusal.fillShort', 'Your Stores do not hold what the fill asks.'),
  'recipe-hidden': () => t('prof.craft.refusal.recipeHidden', 'That pattern is not known to you yet - its schematic must be found.'),
  // CRAFT-C5: the recipe books' refusals (server-account/src/craft.js bookBind/bookUse/bookCopy) - the page's words are the
  // craft window's (ui/professions/craftWords.js, the same rows), the service-only ones said here alone
  'book-tier': () => t('account.refusal.bookTier', 'No recipe book of that kind is bound.'),
  // CRAFT-C4: the sink's refusals (server-account/src/craft.js repairPiece / salvagePiece over net/craft/repair.js, salvage.js)
  'repair-not': () => t('account.refusal.repairNot', 'That cannot be repaired at a station - it is nothing a pattern makes, or it never wears.'),
  'repair-magic': () => t('account.refusal.repairMagic', 'A magic item\'s condition is its charges - no smith mends it.'),
  'repair-undamaged': () => t('account.refusal.repairUndamaged', 'That piece wants no mending.'),
  'repair-spent': () => t('account.refusal.repairSpent', 'That piece is worn past mending - salvage is all that is left of it.'),
  'repair-station': () => t('account.refusal.repairStation', 'A piece of that rung is mended at a station of its rung, not here.'),
  'repair-rank': () => t('account.refusal.repairRank', 'Your rank is under what mending that pattern asks.'),
  'repair-short': () => t('account.refusal.repairShort', 'Your Stores do not hold the units the repair asks of the piece\'s own make.'),
  'repair-stale': () => t('account.refusal.repairStale', 'The counting-house holds that piece at another condition than you sent - look at it again.'),
  'salvage-not': () => t('account.refusal.salvageNot', 'Nothing a pattern makes is in that - there is nothing to salvage.'),
  'salvage-gone': () => t('account.refusal.salvageGone', 'That piece was salvaged already.'),
  'book-full': () => t('prof.craft.refusal.bookFull', 'That book has no page left - bind a bigger one, or copy into another.'),
  'book-bind-short': () => t('prof.craft.refusal.bookBindShort', 'Binding a book takes paper and leather your Stores do not hold.'),
  'book-paper-short': () => t('prof.craft.refusal.bookPaperShort', 'Copying that recipe takes more paper than your Stores hold.'),
  'page-shape': () => t('account.refusal.pageShape', 'That page could not be read.'),
  'page-pattern': () => t('prof.craft.refusal.pagePattern', 'That recipe names a pattern no bench knows any more.'),
  'page-slot': () => t('account.refusal.pageSlot', 'That recipe fills a slot its pattern has not.'),
  'page-missing': () => t('prof.craft.refusal.pageMissing', 'That recipe leaves a slot of its pattern empty - it cannot be followed.'),
  'page-kind': () => t('account.refusal.pageKind', 'That recipe puts a material in a slot that does not take it.'),
  'page-dup': () => t('prof.craft.refusal.pageDup', 'That recipe is in the book already.'),
  'page-made': () => t('prof.craft.refusal.pageMade', 'Only a finished piece can be saved as a recipe.'),
  'station-tier': () => t('account.refusal.stationTier', 'No station of that kind can be built or worked at.'),
  'station-none': () => t('account.refusal.stationNone', 'No station stands under that name.'),
  'station-where': () => t('account.refusal.stationWhere', 'That place could not be named to the counting-houses.'),
  'station-not-spent': () => t('account.refusal.stationNotSpent', 'That station has uses left - it needs no rebuilding yet.'),
  'station-spent': () => t('prof.craft.refusal.stationSpent', 'That station is worn out - rebuild it first.'),
  'station-depth': () => t('prof.craft.refusal.stationDepth', "A Master's Workshop is built by a maker of 250 pieces in the pattern."),
  'station-build-short': () => t('prof.craft.refusal.stationBuildShort', 'The build asks units at a grade your Stores do not hold.'),
  'station-fee': () => t('prof.craft.refusal.stationFee', 'That fee is more than a station of that tier may ask.'),
  'station-owner': () => t('prof.craft.refusal.stationOwner', 'Only the owner sets the fee or rebuilds the station.'),
  'prof-no-pack-form': () => t('account.refusal.profNoPackForm', 'That stays in the Stores - it never goes to the pack.'),   // PROF3: the smith's stock; now a siege work and (AUDIT PROF12 E1) Arcane Essence
  // PROF3: one craft at a time; AUDIT PROF-541 R2-C2: one latch for every craft and brew (profBook.js _craftBusy) - the
  // anvil's word named the wrong work at the fire, the loom and the cauldron, so the words name none
  'prof-busy': () => t('account.refusal.profBusy', 'Your hands are busy with another craft.'),
  'prof-later': () => t('account.refusal.profLater', 'That is made when the sieges come.'),   // PROF4: the Ram Kit (PROF0 25)
  // PROF7: Hunting's day - the account's, every character's together (PROF0 6)
  'prof-hunt-cap': () => t('account.refusal.profHuntCap', 'Your account has taken all the hides a day allows, across your characters.'),   // CAP-OFF: kept for one not yet redeployed
  'prof-fish-cap': () => t('account.refusal.profFishCap', 'Your account has hauled all the nets a day allows, across your characters. The water rests until midnight UTC.'),   // PROF8; CAP-OFF: kept, as above
  'prof-hunt-high': () => t('account.refusal.profHuntHigh', 'Your account has taken all the rare hides a day allows ({max}, across your characters).', { max: HIGH_HIDES_PER_DAY }),
  'prof-foe': () => t('account.refusal.profFoe', 'No knife takes a hide from that body.'),
  'prof-dye': () => t('account.refusal.profDye', 'That cannot be dyed so.'),
  'prof-sculptor': () => t('account.refusal.profSculptor', 'Only a Sculptor carves stone decor - a Building choice at 100 (Masonry\'s).'),   // PROF11; CRAFT3: the craft's
  'prof-lapidary': () => t('account.refusal.profLapidary', 'Only a Lapidary sets a Siege-cracked Gem as a piece\'s gem - a Smithing choice at 100 (Jewelcrafting\'s).'),   // PROF10; CRAFT3
  // PROF12: the alchemy station's and the enchanter's refusals
  'prof-transmuter': () => t('account.refusal.profTransmuter', 'Only a Transmuter turns one metal into the next - a Provisioning choice at 100 (Alchemy\'s).'),   // CRAFT3
  'bad-brew': () => t('account.refusal.badBrew', 'That cauldron makes no such potion.'),
  'bad-piece': () => t('account.refusal.badPiece', 'That is no crafted piece.'),
  'prof-no-piece': () => t('account.refusal.profNoPiece', 'The counting-house knows no such crafted piece - only a piece a crafter made online can be disenchanted.'),
  'prof-not-yours': () => t('account.refusal.profNotYours', 'That piece is not yours to disenchant.'),
  'prof-piece-busy': () => t('account.refusal.profPieceBusy', 'That piece is listed on the market, on its way to you, or set down in a home - it cannot be disenchanted now.'),
  'prof-piece-gone': () => t('account.refusal.profPieceGone', 'Your character\'s record does not hold that piece loose in the pack - it cannot be disenchanted.'),   // AUDIT PROF-541 B2
  'maker-held': () => t('account.refusal.makerHeld', 'The maker of this piece is under review, so it cannot be tempered, mended, salvaged or disenchanted until the hold lifts.'),
  // CRAFT4: the temper's and the Reforge with Essence's refusals
  'prof-temper': () => t('account.refusal.profTemper', 'No temper takes that piece - a smith tempers weapons and metal armor, a tailor leather and cloth.'),
  'prof-temper-top': () => t('account.refusal.profTemperTop', 'That piece has no step left to temper - Keen is the most a temper reaches, and a Flawless piece stays its maker\'s.'),
  'prof-temper-stale': () => t('account.refusal.profTemperStale', 'That piece is not the quality it was - read your Stores again.'),
  'prof-reforge': () => t('account.refusal.profReforge', 'Arcane Essence reforges a Magic or Rare piece\'s line - never a Legendary\'s, an Aetheric\'s or an artifact\'s.'),
  'prof-no-essence': () => t('account.refusal.profNoEssence', 'That piece carries too little enchantment to give any Arcane Essence.'),
  'bad-qty': () => t('account.refusal.badQty', 'Take 1 to {max} at a time.', { max: WITHDRAW_MAX }),
  'bad-pixels': () => t('account.refusal.badPixels', 'That land could not be read.'),
  'bad-region': () => t('account.refusal.badRegion', 'That region could not be read.'),
  'no-writ': () => t('account.refusal.noWrit', 'That writ is no longer posted.'),
  'writ-taken': () => t('account.refusal.writTaken', 'Another has already filled that writ.'),
  'writ-expired': () => t('account.refusal.writExpired', 'That writ has run out.'),
  'writ-cap': () => t('account.refusal.writCap', 'You have filled {max} writs today - the most a day allows.', { max: COURT_WRITS_PER_DAY }),   // CHAP2a: the Court's and the halls' one allowance
  'prof-spec': () => t('account.refusal.profSpec', 'That specialization is not one this craft offers.'),
  'prof-respec-pending': () => t('account.refusal.profRespecPending', 'A change of specialization is already on its way ({days} days).', { days: RESPEC.days }),
  'prof-rate': () => t('account.refusal.profRate', 'You have done a great deal at your crafts this hour. Try again later.'),
  // PROF5: the market (server-account/src/market.js)
  'market-closed': () => t('account.refusal.marketClosed', 'The market is not open yet.'),
  'bad-price': () => t('account.refusal.badPrice', 'A price is 1 to {max, number} silver.', { max: MARKET_PRICE_MAX }),
  'bad-units': () => t('account.refusal.badUnits', 'A number of units is 1 to {max, number} at a time.', { max: MARKET_UNITS_MAX }),   // AUDIT 31 L6: a listing's, an order's, a writ's, a guild Stores move's
  'bad-provenance': () => t('account.refusal.badProvenance', 'Only a crafted piece, with its maker\'s record, lists on the market.'),
  'bad-wear': () => t('account.refusal.badWear', 'That piece could not be weighed for the market.'),
  'bad-listing': () => t('account.refusal.badListing', 'That listing could not be read.'),
  'bad-order': () => t('account.refusal.badOrder', 'That order could not be read.'),
  'bad-delivery': () => t('account.refusal.badDelivery', 'That delivery could not be read.'),
  'market-rate': () => t('account.refusal.marketRate', 'You have done a great deal at the market this hour. Try again later.'),
  'market-gone': () => t('account.refusal.marketGone', 'That is no longer on the market.'),
  'market-own': () => t('account.refusal.marketOwn', 'That is your own. Cancel it from My listings instead.'),
  'market-short': () => t('account.refusal.marketShort', 'There are not that many left.'),
  'market-no-road': () => t('account.refusal.marketNoRoad', 'The couriers do not know the road there yet.'),
  'market-price-moved': () => t('account.refusal.marketPriceMoved', 'The market has moved since you looked. Look again.'),
  'market-seller-full': () => t('account.refusal.marketSellerFull', 'The seller cannot hold any more silver just now.'),
  'market-listings-max': () => t('account.refusal.marketListingsMax', 'You have as many listings up as this board allows ({max}, more in a town with a Market Hall). Cancel one first.', { max: MARKET_LISTINGS_MAX }),   // AUDIT SEATS-3 D2: a Market Hall's town lists more
  'market-orders-max': () => t('account.refusal.marketOrdersMax', 'You have {max} buy orders up already. Withdraw one first.', { max: MARKET_ORDERS_MAX }),
  // MARKET-KEEP: the piece stays with its holder - said so, and where it may still go
  'market-not-yours': () => t('account.refusal.marketNotYours', 'That piece\'s maker\'s record names another owner, so only they can sell it at the counting-house. It stays in your pack - a piece from your pack sells for gold.'),
  'market-listed': () => t('account.refusal.marketListed', 'That piece is on the market already.'),
  'market-order-full': () => t('account.refusal.marketOrderFull', 'The buyer\'s Stores cannot hold that many more.'),
  'market-elsewhere': () => t('account.refusal.marketElsewhere', 'That order is filled at the boards of its own region.'),
  'market-courier-dear': () => t('account.refusal.marketCourierDear', 'The courier to that order\'s region would cost all it pays. Fill it nearer, or fill more at once.'),   // GLOBAL-MARKET
  'market-taxed-out': () => t('account.refusal.marketTaxedOut', 'Filled alone, that would pay you nothing once the tax is taken. Fill more at once.'),   // MARKET-AUDIT S2
  'market-other-character': () => t('account.refusal.marketOtherCharacter', 'That is on its way to another of your characters.'),
  'market-on-road': () => t('account.refusal.marketOnRoad', 'The courier has not arrived yet.'),
  // AUDIT 30
  'market-not-listable': () => t('account.refusal.marketNotListable', 'That is not sold on the market - arrows go in a quiver, not on a board.'),
  'market-uncollected': () => t('account.refusal.marketUncollected', 'That piece is still on its way to you. Collect it first.'),
  'market-standing': () => t('account.refusal.marketStanding', 'That piece stands in a home. Take it up first.'),
  'market-unyielded': () => t('account.refusal.marketUnyielded', 'Nothing yields that yet, so no one could fill an order for it.'),
  'market-busy': () => t('account.refusal.marketBusy', 'The counting-house is still settling your last business.'),
  // GOLD-MARKET: gold is a realm character's, and what gold bought stays gold's (Professions-Arc 10.8)
  'market-gold-realm': () => t('account.refusal.marketGoldRealm', 'Gold changes hands on the market only between characters of the online realm.'),
  'market-currency': () => t('account.refusal.marketCurrency', 'That listing is priced in the other currency. Look again.'),
  'market-gold-goods': () => t('account.refusal.marketGoldGoods', 'What you bought with gold, or made of goods the counting-house never handed out, goes to your pack or back on the market for gold - never for silver, to a station, a craft or a writ.'),   // AUDIT BAG-CRAFT A1: a piece of loose goods is walled to gold
  // AUDIT PROF-541 R2-S3 (Nerd-Garden-Co: B7's wider wall kept, its word made plain): a piece made of goods a counter sold for silver is silver's
  'market-drakes-goods': () => t('account.refusal.marketDrakesGoods', 'Goods bought with silver, and pieces made with them, sell only for silver. What you gathered, or made of your own or gold-bought goods, sells for gold.'),
  'market-gold-none': () => t('account.refusal.marketGoldNone', 'Your sales hold no gold for you just now.'),
  'market-gold-full': () => t('account.refusal.marketGoldFull', 'The seller cannot hold any more gold from the market just now.'),
  // MARKET-ANY: a piece from the pack
  'market-not-good': () => t('account.refusal.marketNotGood', 'That piece cannot be sold on the market.'),
  'market-good-gone': () => t('account.refusal.marketGoodGone', 'The realm does not hold that piece where your pack had it. Nothing was listed.'),
  'market-piece-route': () => t('account.refusal.marketPieceRoute', 'That piece\'s maker\'s record is yours: list it as a crafted piece.'),
  'market-goods-gold': () => t('account.refusal.marketGoodsGold', 'A piece from your pack sells for gold alone.'),
  // WRIT-WALL (FIELD BUGS): it sent the reader to withdraw it - and withdrawn it stays gold's, which no writ,
  // station or guild Stores takes from the pack either (bagLaw.js carriedUsable, carriedWorkable)
  'stores-gold': () => t('account.refusal.storesGold', 'What you bought with gold is not used there, in your Stores or out of them: it goes to your pack or back on the market for gold.'),
  // PROF5b: the auctions
  // CRAFT-C1: the top work grade's word is Flawless now (recipeLaw QUALITY_NAMES); the refusal CODE is the wire's and does not move
  'auction-not-masterwork': () => t('account.refusal.auctionNotMasterwork', 'Only a Flawless piece is sold at auction. List it at a price instead.'),
  'auction-low': () => t('account.refusal.auctionLow', 'Another bid came first. The next bid is higher now.'),
  'auction-leading': () => t('account.refusal.auctionLeading', 'Your bid already leads.'),
  'auction-bid-standing': () => t('account.refusal.auctionBidStanding', 'A bid stands on it, so it cannot be taken back now.'),
  // AUDIT 31
  'auction-moved': () => t('account.refusal.auctionMoved', 'Another bid landed as yours was weighed. The auction has been read again - bid again if you still would.'),
  'bad-bid': () => t('account.refusal.badBid', 'A bid is 1 to {max, number} silver.', { max: AUCTION_BID_MAX }),
  'market-no-record': () => t('account.refusal.marketNoRecord', 'The counting-house has no record of that piece, so it cannot be sold or handed over.'),
  'piece-kept': () => t('account.refusal.pieceKept', 'The counting-house is still settling another business with that piece. It answers that first.'),
  'other-character': () => t('account.refusal.otherCharacter', 'That was begun by another of your characters. It settles when they next open the board.'),
  'piece-held': () => t('account.refusal.pieceHeld', 'That piece cannot leave your pack now - take it off, or unlock it, first.'),   // AUDIT 31 H8
  // PROF6: guild writs, commissions and the guild Stores
  'writs-closed': () => t('account.refusal.writsClosed', 'Guild writs and commissions are not open to this account.'),
  'writ-pay': () => t('account.refusal.writPay', 'A guild writ pays at most half again the material\'s worth a unit.'),
  'writ-budget': () => t('account.refusal.writBudget', 'That is past the Officers\' writ budget for this week. The Guildmaster sets it on the Guild tab.'),
  'writ-gone': () => t('account.refusal.writGone', 'That writ is no longer posted.'),
  'writ-elsewhere': () => t('account.refusal.writElsewhere', 'That writ is delivered at the boards of the region that posted it.'),
  'commissions-off': () => t('account.refusal.commissionsOff', 'Commissions open in a later update.'),
  'writ-short': () => t('account.refusal.writShort', 'That writ wants fewer than that now.'),
  'writ-moved': () => t('account.refusal.writMoved', 'Another delivered first. The writ has been read again.'),
  // SEAT2b: a seat writ and a fortification project
  'seat-not-pledged': () => t('account.refusal.seatNotPledged', 'Your guild neither holds that seat nor is pledged to it this week.'),
  'bad-work': () => t('account.refusal.badWork', 'There is no such work.'),
  'fort-not-here': () => t('account.refusal.fortNotHere', 'That work cannot be raised at this seat.'),
  'fort-building': () => t('account.refusal.fortBuilding', 'That work is being raised already.'),
  'fort-max': () => t('account.refusal.fortMax', 'That work stands at its last tier.'),
  'seat-treasury': () => t('account.refusal.seatTreasury', 'The guild\'s treasury does not hold the silver that project asks.'),
  'bad-rid': () => t('account.refusal.badRid', 'That request was malformed. Try again.'),
  'event-rid': () => t('account.refusal.eventRid', 'That request was malformed. Try again.'),
  'house-rid': () => t('account.refusal.houseRid', 'That request was malformed. Try again.'),
  'plot-rid': () => t('account.refusal.plotRid', 'That request was malformed. Try again.'),
  'bad-request': () => t('account.refusal.badRequest', 'That request could not be read. Try again.'),
  'bad-poles': () => t('account.refusal.badPoles', 'That count of lamp-posts could not be read.'),
  'house-short': () => t('account.refusal.houseShort', 'You do not hold the gold that building asks.'),
  'realm-cutover': () => t('account.refusal.realmCutover', 'That part of the realm is not open yet.'),
  'prof-cutover': () => t('account.refusal.profCutover', 'That part of the realm is not open yet.'),
  'seats-cutover': () => t('account.refusal.seatsCutover', 'That part of the realm is not open yet.'),
  'orders-cutover': () => t('account.refusal.ordersCutover', 'That part of the realm is not open yet.'),
  'endurance-cutover': () => t('account.refusal.enduranceCutover', 'That part of the realm is not open yet.'),
  'sea-cutover': () => t('account.refusal.seaCutover', 'The realm does not keep the sea guild books yet.'),
  'ql-cutover': () => t('account.refusal.qlCutover', 'The realm does not pay that grant yet.'),
  'writ-rate': () => t('account.refusal.writRate', 'You have done as much with writs and commissions as an hour allows ({posts} posted, {acts} other acts). Try again later.', { posts: WRIT_POSTS_MAX, acts: WRIT_OPS_MAX }),
  'writ-busy': () => t('account.refusal.writBusy', 'The counting-house is still settling your last writ.'),
  'guild-writs-max': () => t('account.refusal.guildWritsMax', 'A guild may have {max} writs posted at once.', { max: GUILD_WRITS_MAX }),
  'guild-stores-full': () => t('account.refusal.guildStoresFull', 'The guild Stores hold at most {max, number} of a material.', { max: GUILD_STORES_MAX }),
  'guild-stores-short': () => t('account.refusal.guildStoresShort', 'The guild Stores do not hold that many.'),
  'guild-stores': () => t('account.refusal.guildStores', 'Empty the guild Stores first.'),
  'guild-writs': () => t('account.refusal.guildWrits', 'Withdraw the guild\'s writs first.'),
  'guild-writ-escrow': () => t('account.refusal.guildWritEscrow', 'A withdrawn writ\'s or contract\'s pay is still waiting to go back to the silver treasury, which is full. Take silver out of the treasury first.'),   // AUDIT 31 A15; SILVER-WAYS: or a contract's
  // PROF2b: a Motherlode's strike
  'motherlode-closed': () => t('account.refusal.motherlodeClosed', 'The Motherlode is not standing now - it has not broken ground yet, or it has gone.'),
  'motherlode-watch': () => t('account.refusal.motherlodeWatch', 'The Watch did not see you on the Motherlode\'s ground. Stand on it a moment and strike again.'),
  'motherlode-found': () => t('account.refusal.motherlodeFound', 'You have found your Motherlode today. Another breaks ground tomorrow.'),
  'motherlode-full': () => t('account.refusal.motherlodeFull', 'Its twenty miners have struck it. The Motherlode is spent.'),
  // SILVER-WAYS: guild contracts
  'guild-contracts': () => t('account.refusal.guildContracts', 'Withdraw the guild\'s contracts first.'),
  'guild-contracts-max': () => t('account.refusal.guildContractsMax', 'A guild may have {max} contracts posted at once.', { max: GUILD_CONTRACTS_MAX }),
  'contract-kind': () => t('account.refusal.contractKind', 'A guild contract pays for towns defended.'),
  'contract-pay': () => t('account.refusal.contractPay', 'A contract pays 1 to {max} silver a defender.', { max: CONTRACT_PAY_MAX }),
  'contract-deeds': () => t('account.refusal.contractDeeds', 'A contract pays 1 to {max} defenders.', { max: CONTRACT_DEEDS_MAX }),
  'contract-gone': () => t('account.refusal.contractGone', 'That contract is no longer posted.'),
  'no-contract': () => t('account.refusal.noContract', 'There is no such contract.'),
  // GUILD1d (Seats-Arc 8): the guild hall and the heraldry (server-account/src/halls.js)
  'guild-hall-have': () => t('account.refusal.guildHallHave', 'Your guild already has a hall. Sell it first to buy another.'),
  'guild-hall-none': () => t('account.refusal.guildHallNone', 'Your guild has no hall.'),
  'guild-hall-moved': () => t('account.refusal.guildHallMoved', 'The hall changed while you were selling it - a piece placed or moved, or the guild handed on. Look again.'),
  'guild-hall': () => t('account.refusal.guildHall', 'Sell the guild\'s hall first.'),
  'guild-seat': () => t('account.refusal.guildSeat', 'Give up the guild\'s Charters first, at each seat\'s Notice Board.'),   // SEAT1c
  'guild-battle': () => t('account.refusal.guildBattle', 'The guild is named in a siege or a Tourney this week. It cannot go until the battle is over.'),   // SEAT1c
  'guild-patron': () => t('account.refusal.guildPatron', 'The guild has bid for a chapter\'s patronage. It cannot go until the Season opens and the bid is decided.'),   // AUDIT CHAP5 E4
  'hall-item': () => t('account.refusal.hallItem', 'A guild hall holds furniture from the catalog alone - your own things stay yours.'),
  'hall-yard': () => t('account.refusal.hallYard', 'A palace\'s grounds cannot be furnished - only its Charter Room.'),   // GUILD-YARD: a guild hall's yard is its keepers'; a palace's grounds stand none
  'bad-heraldry': () => t('account.refusal.badHeraldry', 'Choose arms the law allows - a field and a border of different colors (Ash only as the border), one device that stands out from the field, and a divided field\'s second color unlike the first and the border.'),   // AUDIT2 GUILD2 G5: GUILD2c's divisions and device colour
  // GUILD2a: a new name for a price (server-account/src/guilds.js renameGuild)
  'guild-rename-same': () => t('account.refusal.guildRenameSame', 'That is already the guild\'s name and tag.'),
  'guild-name-word': () => t('account.refusal.guildNameWord', 'A guild\'s name and tag may not carry a word the realm keeps out of names.'),
  'guild-rank-word': () => t('account.refusal.guildRankWord', 'A rank\'s name may not carry a word the realm keeps out of names.'),   // TEXT-F1
  'guild-rename-soon': () => t('account.refusal.guildRenameSoon', 'The guild took a new name too lately. It may take another a fortnight after the last.'),
  'guild-rename-siege': () => t('account.refusal.guildRenameSiege', 'The guild is named in a siege or a Tourney this week. It cannot take a new name until the battle is over.'),
  'guild-rename-gold': () => t('account.refusal.guildRenameGold', 'A new name costs {cost, number} gold from the treasury - gold realm characters put in - and the treasury does not hold that much of it.', { cost: GUILD_RENAME_GOLD }),
  'guild-rename-moved': () => t('account.refusal.guildRenameMoved', 'The guild changed while it was being renamed - the treasury moved, or the guild was handed on. Nothing was paid. Look again.'),
  // GUILD2b: the vault (server-account/src/guildVault.js)
  'guild-vault-rank': () => t('account.refusal.guildVaultRank', 'The guildmaster has not given you that at the guild\'s vault.'),
  'guild-vault-limit': () => t('account.refusal.guildVaultLimit', 'You have taken as many pieces from the vault today as the guildmaster allows. Try again tomorrow.'),
  'guild-vault-full': () => t('account.refusal.guildVaultFull', 'The guild\'s vault is full - {slots} pieces, and {hallSlots} more with a guild hall.', { slots: GUILD_VAULT_SLOTS, hallSlots: GUILD_VAULT_HALL_SLOTS }),
  'guild-vault-empty': () => t('account.refusal.guildVaultEmpty', 'That piece is no longer in the vault.'),
  'guild-vault-moved': () => t('account.refusal.guildVaultMoved', 'The vault or your pack changed while you were using it. Nothing moved. Look again.'),
  'guild-vault': () => t('account.refusal.guildVault', 'Empty the guild\'s vault first.'),
  'vault-goods': () => t('account.refusal.vaultGoods', 'That piece cannot go in the vault - your pack no longer holds it, or it is one that stays with its owner (a quest item, a summoned thing, the Materials Bag).'),
  'bad-vault-item': () => t('account.refusal.badVaultItem', 'The account service could not read that piece.'),
  'bad-vault-count': () => t('account.refusal.badVaultCount', 'That is more than the stack holds.'),
  'bad-vault-slot': () => t('account.refusal.badVaultSlot', 'The account service could not tell which piece that is.'),
  'bad-vault-grant': () => t('account.refusal.badVaultGrant', 'The account service could not read that grant.'),
  'heraldry-same': () => t('account.refusal.heraldrySame', 'That is already your guild\'s heraldry.'),
  'heraldry-moved': () => t('account.refusal.heraldryMoved', 'The guild\'s heraldry changed meanwhile. Look again.'),
  'heraldry-drakes': () => t('account.refusal.heraldryDrakes', 'Changing the heraldry costs {cost} silver from the guild\'s silver treasury, and it holds less.', { cost: HERALDRY_CHANGE_DRAKES }),
  'writ-own-guild': () => t('account.refusal.writOwnGuild', 'Your guild\'s Officers and Guildmaster take its Stores out, so they do not deliver to its writs.'),   // AUDIT 31 S6
  'guild-stores-mine': () => t('account.refusal.guildStoresMine', 'A member takes out only what they put in of their own. The Officers and the Guildmaster take the rest.'),   // AUDIT 31 R1
  'bad-budget': () => t('account.refusal.badBudget', 'A writ budget is 0 to {max, number} silver.', { max: MARKS_MAX }),
  'bad-quality': () => t('account.refusal.badQuality', 'Ask a quality from Botched to Flawless - or none, for a piece that takes none.'),
  'bad-pay': () => t('account.refusal.badPay', 'A commission pays 1 to {max, number} silver.', { max: MARKET_PRICE_MAX }),
  'commission-recipe': () => t('account.refusal.commissionRecipe', 'Only a piece the market lists may be commissioned - never arrows or siege works.'),
  'commission-crafter': () => t('account.refusal.commissionCrafter', 'There is no crafter by that name.'),
  'commission-self': () => t('account.refusal.commissionSelf', 'You cannot commission yourself.'),
  'commissions-max': () => t('account.refusal.commissionsMax', 'You may have {max} commissions posted at once.', { max: COMMISSIONS_MAX }),
  'commissions-crafter-max': () => t('account.refusal.commissionsCrafterMax', 'That crafter has {max} commissions waiting already - the most one crafter may be sent.', { max: COMMISSIONS_FOR_MAX }),
  'commission-unyielded': () => t('account.refusal.commissionUnyielded', 'Nothing yields what that piece is made of yet, so no one could make it.'),   // AUDIT 31 L2
  'commission-elsewhere': () => t('account.refusal.commissionElsewhere', 'That commission is filled at the boards of its own region.'),   // AUDIT 31 L6
  'commission-not-yours': () => t('account.refusal.commissionNotYours', 'That commission names another crafter.'),
  'commission-piece': () => t('account.refusal.commissionPiece', 'That piece is not what the commission asks.'),
  'commission-not-made': () => t('account.refusal.commissionNotMade', 'A commission is filled with a piece of your own make.'),
  'commission-worn': () => t('account.refusal.commissionWorn', 'A commission is new work: that piece is worn.'),
  // HOME-CROSSED (FIELD BUGS): a home customs carried in - RESTORE's words for a crossed deed
  // (systems/online/onlineHomes.js HOME_CROSSED_LINES, pinned equal), and a realm act asked while the last is still out
  'home-crossed': () => t('account.refusal.homeCrossed', 'That came into the realm through customs. The bank of the Empire does not buy it back. It stays your home.'),
  busy: () => t('account.refusal.busy', 'Your last dealing with the realm is still being settled. Try again in a moment.'),
  server: () => t('account.refusal.server', 'The account service had a problem. Try again.'),
  offline: () => t('account.refusal.offline', 'Could not reach the account service. Check your connection.'),
  maintenance: () => t('account.refusal.maintenance', 'The account service is being looked after for a minute. Try again shortly.'),   // RESTORE: the history restore's minute
  // REALM P1: the realm's characters (server-account/src/realm.js) - an online character's save, held by the service.
  'too-many-characters': () => t('account.refusal.tooManyCharacters', 'You have as many online characters as an account may hold. Delete one to make room.'),
  'characters-over-cap': () => t('account.refusal.charactersOverCap', 'This character stands past the number of online characters an account may hold. Delete one, or wait for the cap to rise.'),   // ACCOUNT-1: a join past a lowered cap (net/realm/characterCaps.js)
  'no-realm-character': () => t('account.refusal.noRealmCharacter', 'That online character is not on this account.'),
  lease: () => t('account.refusal.lease', 'This character is being played somewhere else now - another tab or device took it.'),
  seq: () => t('account.refusal.seq', 'This character was saved from somewhere else in the meantime. Rejoin to carry on.'),
  // CUSTOMS-CARRY : the census is every trace the realm has from before it began (migration 0022) - said as
  // what counts, since "played online" read false to a player who had and never killed there
  // CUSTOMS-PASS : and the one way past it, a developer's pass - named for the case it exists for, a character
  // played online on an older version of the game after the realm opened (which the relay admitted until REALM-DOOR)
  // CUSTOMS-ELSEWHERE (FIELD BUGS): counted, but on the account it went online with
  'customs-other-account': () => t('account.refusal.customsOtherAccount', 'The realm knows this character from another account - the one you played it online with. Sign in with that account to bring it in.'),
  'customs-never-online': () => t('account.refusal.customsNeverOnline', 'The realm has no record of this character from before it opened - no Renown, online home, guild place, raid or cloud backup - so it cannot come in. Make a new online character instead. If you played it online on an older version of the game after the realm opened, ask the developers on the Discord.'),
  'customs-already': () => t('account.refusal.customsAlready', 'That character has already been brought into the realm.'),
  // AUDIT REALM2 S1: a first save the realm reads - a new character's, or customs' own
  'realm-birth': () => t('account.refusal.realmBirth', 'The realm takes a new character only as character creation makes one. Delete it and make it again.'),
  'name-refused': () => t('account.refusal.nameRefused', 'That character name is not allowed. Choose another.'),
  'customs-allowance': () => t('account.refusal.customsAllowance', 'That character carries more gold than customs lets in. Bring it online again.'),
  'customs-cards': () => t('account.refusal.customsCards', 'That character carries more cards than customs lets in. Bring it online again.'),   // CARDS9: the cards' customs
  'ranked-needs-account': () => t('account.refusal.rankedNeedsAccount', 'Ranked games need a registered account.'),   // CARDS10: a ranked seat's deck order (server-account/src/iliac.js)
  'bad-deck': () => t('account.refusal.badDeck', 'The table will not take that deck.'),
  'deck-short': () => t('account.refusal.deckShort', 'Your realm character does not hold every card of that deck.'),
  // LEGACY7: Project Legacy online (server-account/src/legacy.js) - a fallen character's tombstone, and a member's birth
  dead: () => t('account.refusal.dead', 'That character has fallen for good. Their house carries on - play one of its living members.'),
  'no-lineage': () => t('account.refusal.noLineage', 'The realm does not hold that family yet. Save once, then try again.'),
  'lineage-person': () => t('account.refusal.lineagePerson', 'That member of the family cannot take up the line - they have died, retired, wed into it, or are still a child.'),
  'lineage-played': () => t('account.refusal.lineagePlayed', 'That member of the family already has a character in the realm.'),
  'lineage-model': () => t('account.refusal.lineageModel', 'A family keeps the way of death it was founded with.'),
  'too-many-lineages': () => t('account.refusal.tooManyLineages', 'You have as many families as an account may hold online.'),
  'lineage-stale': () => t('account.refusal.lineageStale', 'Your family was changed on another device. This one takes those changes in and saves again.'),
  'wed-no-line': () => t('account.refusal.wedNoLine', 'Only a character of a house (Project Legacy) can be wed in the realm.'),
  'wed-already': () => t('account.refusal.wedAlready', 'You are wed already.'),
  'wed-partner': () => t('account.refusal.wedPartner', 'They cannot be wed now - they are wed already, of no house, or no longer the one who stood with you.'),   // AUDIT LEGACY III O1
  'lineage-law': () => t('account.refusal.lineageLaw', 'The realm refused that copy of your family record because it breaks the family\'s rules. The realm keeps its own copy.'),   // INT18 (server-account/src/legacy.js putLineage)
  'lineage-too-large': () => t('account.refusal.lineageTooLarge', 'Your family\'s record has grown past what the realm keeps for one family.'),   // AUDIT LEGACY III O2/P1
  'wed-spent': () => t('account.refusal.wedSpent', 'That wedding was not yours to answer.'),
  // REZ-BLOODLINE AUDIT R1 (server-account/src/legacy.js realmRaise): a party's Resurrect the realm will not take back
  'not-dead': () => t('account.refusal.notDead', 'The realm holds no death of that character to take back.'),
  'raise-late': () => t('account.refusal.raiseLate', 'Too late - that death stands for good now.'),
  'raise-no-line': () => t('account.refusal.raiseNoLine', 'Only a character of a house (Project Legacy) is held for a Resurrect.'),
  // AUDIT REALM2 S2: the online acts that cost gold are a realm character's
  'realm-only': () => t('account.refusal.realmOnly', 'Only an online character of the realm can do that.'),
  // REALM P2.1: a trade's sid another pair settled (server-account/src/realmTrade.js)
  'trade-spent': () => t('account.refusal.tradeSpent', 'That trade has already ended - nothing was traded.'),
  // REALM P2.2: an act that moves a realm character's gold on its record (server-account/src/realm.js)
  'realm-needed': () => t('account.refusal.realmNeeded', 'This online character must be playing in the realm to do that. Rejoin and try again.'),
  'realm-gold': () => t('account.refusal.realmGold', 'The realm holds less gold for this character than that costs.'),
  // MARKET-AUDIT (P6): a realm act's own words (systems/realmSaves.js realmGoldAct), as the market's tab and the stall read
  // them - said "The account service had a problem" (realmRefusalText says the realm door's own)
  'held': () => t('account.refusal.held', 'A trade or a purchase is being settled - try again in a moment.'),
  'left': () => t('account.refusal.left', 'You left the realm.'),
  'unknown': () => t('account.refusal.unknown', 'The realm did not answer. Join again - the realm holds how it ended.'),
  // CUSTOMS-PASS: the developer's route (server-account/src/realm.js grantCustomsPass), said by tools/customsPass.mjs - its
  // `not-developer` is MARKS1's one word above (MERGE 2: both sides wrote it; the one refusal says both routes)
  ambiguous: () => t('account.refusal.ambiguous', 'More than one account goes by that name - name the account by its id instead.'),
  // CHAP1: the Roll (server-account/src/npcRoll.js) - said only where a player would read one; the tracker keeps
  // the save's standing quietly while the Roll is shut (net/npcRollTracker.js)
  'chapters-closed': () => t('account.refusal.chaptersClosed', 'The guilds do not keep your standing on the realm yet.'),
  'roll-seed': () => t('account.refusal.rollSeed', 'Your standing with the guilds could not be read. The game may need updating.'),
  'roll-claim': () => t('account.refusal.rollClaim', 'Your standing with the guilds could not be sent. The game may need updating.'),
  'roll-unseeded': () => t('account.refusal.rollUnseeded', 'The realm has not read your standing with the guilds yet. It will try again.'),
  'roll-busy': () => t('account.refusal.rollBusy', 'Your standing with the guilds was being written. It will try again.'),
  // CHAP2a: a town's guild halls, witnessed (server-account/src/npcHalls.js) - asked quietly, said only if ever shown
  'halls-need-account': () => t('account.refusal.hallsNeedAccount', 'Only a registered account can vouch for a town\'s guild halls.'),
  'bad-hall': () => t('account.refusal.badHall', 'That town\'s guild halls could not be read. The game may need updating.'),
  'halls-rate': () => t('account.refusal.hallsRate', 'You have vouched for enough towns this hour.'),
  // AUDIT CHAP2: the claims' hour; a town a developer struck
  'roll-rate': () => t('account.refusal.rollRate', 'Your standing with the guilds has been sent often this hour. It will be sent again later.'),
  'hall-struck': () => t('account.refusal.hallStruck', 'That town\'s guild halls were struck from the record.'),
  // CHAP4d: a chapter's Focus - set by its Master alone, to a family its guild's own
  'not-master': () => t('account.refusal.notMaster', 'Only the chapter\'s Master sets its Focus.'),
  'no-focus': () => t('account.refusal.noFocus', 'The guild asks for no such thing.'),
  // CHAP6b: a backing in a chapter's Season - its Schism's side, its Succession's candidate
  'no-event': () => t('account.refusal.noEvent', 'The chapter has nothing this Season to back.'),
  'no-side': () => t('account.refusal.noSide', 'There is no such side to back.'),
  closed: () => t('account.refusal.closed', 'That has already been decided.'),
  'not-member': () => t('account.refusal.notMember', 'Only an active member of the guild may back its chapter.'),
  // CHAP7a: a guild's bid for a chapter's patronage - for the Season after this one, the guildmaster's, more than it stood at
  'no-season': () => t('account.refusal.noSeason', 'No Season is counted yet, so there is no patronage to bid for.'),
  'no-chapter': () => t('account.refusal.noChapter', 'There is no chapter there whose patronage a guild may bid for.'),
  'patron-low': () => t('account.refusal.patronLow', 'A bid for a patronage is at least 1,000 silver, and more than your guild bid before.'),
  // CARDS6: a gold card table's stake and its cash-out (server-account/src/cards.js)
  'cards-realm': () => t('account.refusal.cardsRealm', 'Only an online character of the realm can play a card table for gold.'),
  'cards-closed': () => t('account.refusal.cardsClosed', 'The realm is not holding stakes for card tables right now. Try again later.'),
  'cards-stake-paid': () => t('account.refusal.cardsStakePaid', 'That stake has already been settled.'),
  'bad-table': () => t('account.refusal.badTable', 'The account service could not read that card table.'),
  'bad-stakes': () => t('account.refusal.badStakes', 'That table does not play at those stakes.'),
  'bad-buy-in': () => t('account.refusal.badBuyIn', 'A buy-in at that table must be between 20 and 100 big blinds.'),
  'cards-stake-failed': () => t('account.refusal.cardsStakeFailed', 'The stake could not be held. Try again.'),
  'cards-receipt': () => t('account.refusal.cardsReceipt', 'The table\'s cash-out could not be read.'),
  'cards-not-yours': () => t('account.refusal.cardsNotYours', 'That cash-out belongs to another account.'),
  'cards-no-stake': () => t('account.refusal.cardsNoStake', 'The realm holds no stake for that cash-out.'),
  'cards-other-character': () => t('account.refusal.cardsOtherCharacter', 'That cash-out belongs to another of your characters - it is paid to the one that staked it.'),
  'cards-cashout-failed': () => t('account.refusal.cardsCashoutFailed', 'The cash-out could not be paid. Try again.'),
  'cards-held': () => t('account.refusal.cardsHeld', 'This character has gold staked at a card table. Collect it before the character is deleted.'),
  // INT3/INT4: the judge's own (server-account/src/realm.js holdRefusal,
  // prepareRealmRecord)
  'trade-held': () => t('account.refusal.tradeHeld', 'This character\'s trading is frozen. The notice shown when it froze says why, and until when.'),   // AUDIT AUTO-HOLD: no review comes - a hold lifts on its own, or with the piece
  'record-unjudged': () => t('account.refusal.recordUnjudged', 'The realm has not read this character\'s latest save yet. Play a moment and try again.'),
  'piece-dupe': () => t('account.refusal.pieceDupe', 'Copies of that piece were found in the realm. It cannot be traded, sold or stored for others.'),
  'piece-claimed': () => t('account.refusal.pieceClaimed', 'Another character in the realm shows that piece too. Wait a few minutes while the realm settles whose it is.'),
  'piece-legacy': () => t('account.refusal.pieceLegacy', 'That came into the realm from a classic save through customs. It stays yours, and the realm does not trade it.'),
  'service-moved': () => t('account.refusal.serviceMoved', 'The realm moved that character\'s record since its last clean save, so it cannot be rolled back to it.'),   // INT6: staff's
  'no-clean': () => t('account.refusal.noClean', 'That character has no save the realm judged clean to roll back to.'),   // INT6: the review's rollback (tools/realmReview.mjs)
  // FIRM1: the Firmament's own (server-account/src/firmament.js)
  'firm-closed': () => t('account.refusal.firmClosed', 'The Firmament is closed to you for now.'),
  'firm-character': () => t('account.refusal.firmCharacter', 'This character could not be named to the Firmament.'),
  'firm-rid': () => t('account.refusal.firmRid', 'That request could not be read. Try again.'),
  'firm-key': () => t('account.refusal.firmKey', 'One of those stars is unknown.'),
  'firm-start': () => t('account.refusal.firmStart', 'Choose a birthsign first.'),
  'firm-path': () => t('account.refusal.firmPath', 'A star has no path back to your birthsign.'),
  'firm-points': () => t('account.refusal.firmPoints', 'You lack the points for that.'),
  'firm-keystone': () => t('account.refusal.firmKeystone', 'A Lodestar opens only after enough stars of its own sign.'),
  'firm-rate': () => t('account.refusal.firmRate', 'Too many changes this hour. Try again later.'),
  'firm-stale': () => t('account.refusal.firmStale', 'Your stars were changed elsewhere. Look again.'),
  'sky-moved': () => t('account.refusal.skyMoved', 'The Firmament on this server is not the one this game was built with. Update the game to change your stars.'),
  'firm-respec-empty': () => t('account.refusal.firmRespecEmpty', 'Nothing is learned yet.'),
  'repair-no-faction': () => t('account.refusal.repairNoFaction', 'That character\'s record holds no such faction, so nothing was repaired.'),   // SUMMON-REPAIR: the review's repair (tools/realmReview.mjs)
  'repair-not-set': () => t('account.refusal.repairNotSet', 'That faction does not carry that flag on this character, so nothing was repaired - is it the right character?'),   // SUMMON-REPAIR: a repair aimed at the wrong character mends nothing
  'crew-bad': () => t('account.refusal.crewBad', 'That crew sign is not one the realm can read.'),
  'crew-day': () => t('account.refusal.crewDay', 'That day is not one a crew signs on.'),
  'crew-taken': () => t('account.refusal.crewTaken', 'Another player holds that crew sign.'),
  'crew-many': () => t('account.refusal.crewMany', 'You have signed on with as many crews as one day allows.'),
  'subs': () => t('account.refusal.subs', 'That list of stand-ins is not one the realm can take.'),
  'source': () => t('account.refusal.source', 'That is not a place a find can come from.'),
  'capped': () => t('account.refusal.capped', 'You hold as many cakes as the festival allows.'),
  'rid': () => t('account.refusal.rid', 'That sale is not one the realm can read.'),
  'ware': () => t('account.refusal.ware', 'That is not a ware the festival sells.'),
  'cakes': () => t('account.refusal.cakes', 'The cakes are not there to take.'),
  'home': () => t('account.refusal.home', 'That is not a home of yours to set a bowl in.'),
  'set': () => t('account.refusal.set', 'A bowl already stands there.'),
  'item': () => t('account.refusal.item', 'You carry no bowl to set.'),
  'none': () => t('account.refusal.none', 'There is nothing there to answer.'),
  'full': () => t('account.refusal.full', 'That offering stands full already.'),
  'own': () => t('account.refusal.own', 'That offering is your own.'),
  'guild': () => t('account.refusal.guild', 'That guild is not one the realm keeps.'),
  'guild-xp': () => t('account.refusal.guildXp', 'That guild report carries no experience to add.'),
  'progress-seat': () => t('account.refusal.progressSeat', 'That character is not the one seated in this realm.'),
  'ql-closed': () => t('account.refusal.qlClosed', 'The questlines are shut for now.'),
  'ql-body': () => t('account.refusal.qlBody', 'That questline claim is not one the realm can read.'),
  'db-error': () => t('account.refusal.dbError', 'The realm could not reach its own record. Try again.'),
  'seat-none-here': () => t('account.refusal.seatNoneHere', 'No seat of yours stands in that region this week.'),
  'staff-admin': () => t('account.refusal.staffAdmin', 'That act needs an administrator.'),
  'staff-self': () => t('account.refusal.staffSelf', 'You cannot do that to yourself.'),
  'insure-held': () => t('account.refusal.insureHeld', 'One of those pieces is held and cannot be insured.'),  // ACC1e (GATE-6J, 2026-11-30): the 192 refusal words the wave-5/6 services had minted with no sentence here - each said from its
  // own refusal site (server-account/src: castles, craftWrits, decorAccess/Batch/Display, eg/egEconomy, endurance, eventGrounds,
  // homeTransfer, housing, hunts, lostSpoils, marches, masterWork, modRules, orders, reports, safety, sanctions, sea*, staff*, townEcon, yardCells)
  'castle-none': () => t('account.refusal.castleNone', 'No castle stands in that region.'),
  'castle-not-held': () => t('account.refusal.castleNotHeld', 'Your guild does not hold the crown of that region, so it cannot buy its castle.'),
  'castle-taken': () => t('account.refusal.castleTaken', 'That region\'s castle is already a guild\'s.'),
  'castle-not-yours': () => t('account.refusal.castleNotYours', 'That castle is not your guild\'s.'),
  'craft-writ-filled': () => t('account.refusal.craftWritFilled', 'That craft writ has already been filled.'),
  'craft-pieces': () => t('account.refusal.craftPieces', 'The pieces offered do not match the writ - as many as it asks, each its own.'),
  'craft-writ-cap': () => t('account.refusal.craftWritCap', 'You have taken as many craft writs today as the guild allows. Come back tomorrow.'),
  'decor-busy': () => t('account.refusal.decorBusy', 'That home\'s decor is being changed by another hand. Try again in a moment.'),
  'decor-shut': () => t('account.refusal.decorShut', 'Your rank in the guild does not open its decor.'),
  'bad-item': () => t('account.refusal.badItem', 'That is no piece the realm recognizes.'),
  'no-item': () => t('account.refusal.noItem', 'That piece is not in your hands.'),
  'decor-held': () => t('account.refusal.decorHeld', 'That piece is held by the realm\'s law and cannot be placed.'),
  'seat-batch': () => t('account.refusal.seatBatch', 'A seat\'s hall is not changed in a batch - one piece at a time there.'),
  'decor-rev': () => t('account.refusal.decorRev', 'The decor\'s revision does not read as a number.'),
  'decor-ops': () => t('account.refusal.decorOps', 'Too many pieces moved at once. Place fewer in one go.'),
  'decor-txn': () => t('account.refusal.decorTxn', 'That batch belongs to another home or another hand.'),
  'decor-holds': () => t('account.refusal.decorHolds', 'A held piece is in that batch, so none of it moved.'),
  'display-account': () => t('account.refusal.displayAccount', 'Displaying a piece needs a linked account.'),
  'display-holder': () => t('account.refusal.displayHolder', 'That character cannot hang a display.'),
  'display-rid': () => t('account.refusal.displayRid', 'That display request does not read.'),
  'display-item': () => t('account.refusal.displayItem', 'That is no piece a display can hold.'),
  'display-fixture': () => t('account.refusal.displayFixture', 'There is no fixture there to hang it on.'),
  'display-rate': () => t('account.refusal.displayRate', 'The displays have been changed too often this hour. Rest a while.'),
  'display-taken': () => t('account.refusal.displayTaken', 'Another piece hangs there already.'),
  'no-display': () => t('account.refusal.noDisplay', 'Nothing hangs there.'),
  'display-theft': () => t('account.refusal.displayTheft', 'Taking that piece down would be theft - it is not yours to take.'),
  'display-held': () => t('account.refusal.displayHeld', 'That piece is held by the realm\'s law and stays where it hangs.'),
  'display-shut': () => t('account.refusal.displayShut', 'Your rank does not set the display\'s rules.'),
  'display-rule': () => t('account.refusal.displayRule', 'That is no rule a display knows.'),
  'bits': () => t('account.refusal.bits', 'That many keys cannot be staked on a first breach.'),
  'rq': () => t('account.refusal.rq', 'That breach request does not read.'),
  'start': () => t('account.refusal.start', 'That is no starting depth for a breach.'),
  'wager': () => t('account.refusal.wager', 'The wager does not read - a rehearsal stakes nothing.'),
  'spent': () => t('account.refusal.spent', 'That breach key has already been spent.'),
  'unproven': () => t('account.refusal.unproven', 'You have not yet proven yourself at the gate - a rehearsal first.'),
  'live': () => t('account.refusal.live', 'A breach of yours is already under way.'),
  'rehearsed': () => t('account.refusal.rehearsed', 'A rehearsal is not a breach - its keys buy nothing.'),
  'breach': () => t('account.refusal.breach', 'That is no breach the realm knows.'),
  'tier': () => t('account.refusal.tier', 'That is no find tier the breach keeps.'),
  'piece': () => t('account.refusal.piece', 'That is no piece of the panoply.'),
  'fenced': () => t('account.refusal.fenced', 'That piece was fenced - it cannot be bought back.'),
  'bought': () => t('account.refusal.bought', 'You already hold a piece of the panoply.'),
  'endurance-account': () => t('account.refusal.enduranceAccount', 'Entering a race needs a linked account.'),
  'endurance-character': () => t('account.refusal.enduranceCharacter', 'That character cannot enter a race.'),
  'endurance-rid': () => t('account.refusal.enduranceRid', 'That race request does not read.'),
  'endurance-context': () => t('account.refusal.enduranceContext', 'That is no race the realm is running.'),
  'endurance-short': () => t('account.refusal.enduranceShort', 'Your record holds no horse to race.'),
  'endurance-reading-failed': () => t('account.refusal.enduranceReadingFailed', 'The race\'s reading did not take. Try again.'),
  'endurance-foal': () => t('account.refusal.enduranceFoal', 'That foal\'s name cannot be carried - plain letters, digits and spaces only.'),
  'endurance-spec': () => t('account.refusal.enduranceSpec', 'That is no racing speciality the stud book knows.'),
  'event-account': () => t('account.refusal.eventAccount', 'Booking an event needs a linked account.'),
  'event-holder': () => t('account.refusal.eventHolder', 'That character cannot book an event.'),
  'event-town': () => t('account.refusal.eventTown', 'No event ground stands in that town.'),
  'home-holds': () => t('account.refusal.homeHolds', 'Your home holds a piece the realm\'s law has held - the transfer waits.'),
  'bad-offer': () => t('account.refusal.badOffer', 'That offer does not read - a price within bounds, and whether the decor and the pieces stay.'),
  'home-deed': () => t('account.refusal.homeDeed', 'That home is deeded and cannot be offered.'),
  'offer-open': () => t('account.refusal.offerOpen', 'An offer on that home already stands.'),
  'offer-closed': () => t('account.refusal.offerClosed', 'That offer is no longer open.'),
  'offer-stale': () => t('account.refusal.offerStale', 'That home changed since the offer was made. Read it again.'),
  'house-act-failed': () => t('account.refusal.houseActFailed', 'The housing act did not take. Try again.'),
  'house-camp': () => t('account.refusal.houseCamp', 'A camp is pitched, not built: it has no coffer, no rooms and no servant.'),
  'house-rooms': () => t('account.refusal.houseRooms', 'That house plan is not one the realm can read.'),
  'housing-materials': () => t('account.refusal.housingMaterials', 'You lack the materials.'),
  'housing-no-piece': () => t('account.refusal.housingNoPiece', 'There is no such piece here.'),
  'servant-act': () => t('account.refusal.servantAct', 'The servant does not know that task.'),
  'house-town': () => t('account.refusal.houseTown', 'No plots are laid out in that town.'),
  'plot-guild': () => t('account.refusal.plotGuild', 'Taking a plot as a guild needs a guild.'),
  'plot-owner': () => t('account.refusal.plotOwner', 'That plot belongs to another guild.'),
  'house-guild': () => t('account.refusal.houseGuild', 'Building as a guild needs a guild.'),
  'place-pos': () => t('account.refusal.placePos', 'That place on the plot does not read.'),
  'house-owner': () => t('account.refusal.houseOwner', 'That house is another guild\'s.'),
  'house-list': () => t('account.refusal.houseList', 'That house cannot be listed at that level.'),
  'lease-offer': () => t('account.refusal.leaseOffer', 'No lease is offered there.'),
  'lease-state': () => t('account.refusal.leaseState', 'That lease is already taken.'),
  'house-collect-failed': () => t('account.refusal.houseCollectFailed', 'The collection did not take. Try again.'),
  'hunt-need-account': () => t('account.refusal.huntNeedAccount', 'Taking a hunt needs a linked account.'),
  'hunt-character': () => t('account.refusal.huntCharacter', 'That character cannot take a hunt.'),
  'hunt-rate': () => t('account.refusal.huntRate', 'Too many hunts asked this hour. Rest a while.'),
  'hunt-id': () => t('account.refusal.huntId', 'That is no hunt the board offers.'),
  'hunt-tier': () => t('account.refusal.huntTier', 'That hunt is beyond your level.'),
  'hunt-rung': () => t('account.refusal.huntRung', 'That mark waits for a hunter of a higher rung.'),
  'lost-pieces': () => t('account.refusal.lostPieces', 'No kill of yours left those pieces.'),
  'lost-item': () => t('account.refusal.lostItem', 'One of those pieces is not what the kill left.'),
  'lost-no-kill': () => t('account.refusal.lostNoKill', 'No kill of yours was seen.'),
  'lost-spent': () => t('account.refusal.lostSpent', 'Too long has passed since that kill - the pieces are gone.'),
  'lost-full': () => t('account.refusal.lostFull', 'Too many lost pieces are waiting on you already.'),
  'march-act-failed': () => t('account.refusal.marchActFailed', 'The march\'s act did not take. Try again.'),
  'plot-offer': () => t('account.refusal.plotOffer', 'That plot was not offered to your guild.'),
  'plot-state': () => t('account.refusal.plotState', 'That plot\'s dispute is closed.'),
  'march-collect-failed': () => t('account.refusal.marchCollectFailed', 'The march\'s collection did not take. Try again.'),
  'event-ground': () => t('account.refusal.eventGround', 'That is no event ground the realm keeps.'),
  'event-guild': () => t('account.refusal.eventGuild', 'Booking as a guild needs a guild.'),
  'event-booker': () => t('account.refusal.eventBooker', 'That event was booked by another.'),
  'event-state': () => t('account.refusal.eventState', 'That event is not standing booked.'),
  'prof-master': () => t('account.refusal.profMaster', 'That master-work asks a recipe you do not know.'),
  'prof-master-lines': () => t('account.refusal.profMasterLines', 'That master-work\'s lines are not yours.'),
  'prof-master-day': () => t('account.refusal.profMasterDay', 'One master-work a day - yours is done.'),
  'mod-rules-key': () => t('account.refusal.modRulesKey', 'That is no ruleset key the realm declares.'),
  'mod-rules-value': () => t('account.refusal.modRulesValue', 'That value is outside the key\'s range.'),
  'mod-rules-note': () => t('account.refusal.modRulesNote', 'That note is too long.'),
  'order-account': () => t('account.refusal.orderAccount', 'Placing an order needs a linked account.'),
  'order-holder': () => t('account.refusal.orderHolder', 'That character cannot hold an order.'),
  'order-rid': () => t('account.refusal.orderRid', 'That order request does not read.'),
  'order-failed': () => t('account.refusal.orderFailed', 'The order did not take. Try again.'),
  'order-piece': () => t('account.refusal.orderPiece', 'That piece\'s provenance does not read.'),
  'order-recipe': () => t('account.refusal.orderRecipe', 'That is no recipe an order can ask for.'),
  'order-buyer': () => t('account.refusal.orderBuyer', 'That order is neither yours to buy nor yours to craft.'),
  'order-state': () => t('account.refusal.orderState', 'That order\'s dispute is closed.'),
  'not-report-reader': () => t('account.refusal.notReportReader', 'Reading reports is the staff\'s.'),
  'no-report': () => t('account.refusal.noReport', 'No such report.'),
  'report-state': () => t('account.refusal.reportState', 'That is no state a report takes.'),
  'block-self': () => t('account.refusal.blockSelf', 'You cannot block yourself.'),
  'blocks-full': () => t('account.refusal.blocksFull', 'Your block list is full.'),
  'conduct-stale': () => t('account.refusal.conductStale', 'The conduct terms have changed. Read and accept them again.'),
  'report-self': () => t('account.refusal.reportSelf', 'You cannot report yourself.'),
  'report-closed': () => t('account.refusal.reportClosed', 'That report is closed.'),
  'report-unwitnessed': () => t('account.refusal.reportUnwitnessed', 'The realm saw nothing of that between you.'),
  'no-case': () => t('account.refusal.noCase', 'No such case.'),
  'bad-click': () => t('account.refusal.badClick', 'That click does not read.'),
  'case-closed': () => t('account.refusal.caseClosed', 'That case is closed.'),
  'banned': () => t('account.refusal.banned', 'This account is banned.'),
  'bad-days': () => t('account.refusal.badDays', 'That is no number of days a ban can run.'),
  'admin-sanction': () => t('account.refusal.adminSanction', 'An administrator set that sanction - only one can lift it.'),
  'not-banned': () => t('account.refusal.notBanned', 'That account is not banned.'),
  'sea-account': () => t('account.refusal.seaAccount', 'Sea trade needs a linked account.'),
  'sea-holder': () => t('account.refusal.seaHolder', 'That character cannot hold a sea contract.'),
  'sea-rid': () => t('account.refusal.seaRid', 'That sea request does not read.'),
  'sea-short': () => t('account.refusal.seaShort', 'Your record holds no ship for that.'),
  'sea-post-failed': () => t('account.refusal.seaPostFailed', 'The posting did not take. Try again.'),
  'sea-accept-failed': () => t('account.refusal.seaAcceptFailed', 'The acceptance did not take. Try again.'),
  'sea-convoy': () => t('account.refusal.seaConvoy', 'That is no convoy the sea book knows.'),
  'sea-state': () => t('account.refusal.seaState', 'That contract cannot move to that state.'),
  'sea-collect-failed': () => t('account.refusal.seaCollectFailed', 'The collection did not take. Try again.'),
  'sea-guild': () => t('account.refusal.seaGuild', 'The sea book is a guild member\'s.'),
  'sea-ports': () => t('account.refusal.seaPorts', 'That is no port the sea book sails to.'),
  'sea-good': () => t('account.refusal.seaGood', 'That is no good the sea book trades.'),
  'sea-put-failed': () => t('account.refusal.seaPutFailed', 'The warehouse did not take it. Try again.'),
  'sea-take-failed': () => t('account.refusal.seaTakeFailed', 'The warehouse did not give it up. Try again.'),
  'sea-warehouse-short': () => t('account.refusal.seaWarehouseShort', 'The warehouse holds too little of that good.'),
  'sea-deliver-failed': () => t('account.refusal.seaDeliverFailed', 'The delivery did not take. Try again.'),
  'sea-expired': () => t('account.refusal.seaExpired', 'That contract\'s time to accept has passed.'),
  'sea-policy-failed': () => t('account.refusal.seaPolicyFailed', 'The policy did not take. Try again.'),
  'sea-bounty-realm': () => t('account.refusal.seaBountyRealm', 'Posting a bounty needs a realm character.'),
  'sea-bounty-gold': () => t('account.refusal.seaBountyGold', 'That is no gold a bounty can carry.'),
  'sea-bounty-target': () => t('account.refusal.seaBountyTarget', 'That target does not read.'),
  'sea-bounty-not-wanted': () => t('account.refusal.seaBountyNotWanted', 'No one of that name is wanted at sea.'),
  'sea-bounty-self': () => t('account.refusal.seaBountySelf', 'You cannot post a bounty on your own head.'),
  'sea-bounty-failed': () => t('account.refusal.seaBountyFailed', 'The bounty did not take. Try again.'),
  'sea-rank': () => t('account.refusal.seaRank', 'That is the guildmaster\'s to set.'),
  'sea-cut': () => t('account.refusal.seaCut', 'That is no cut the guild can take.'),
  'sea-underwriter': () => t('account.refusal.seaUnderwriter', 'The underwriter does not read.'),
  'sea-legs-short': () => t('account.refusal.seaLegsShort', 'The protection\'s legs are not all sailed.'),
  'sea-war-offer': () => t('account.refusal.seaWarOffer', 'An offer of another kind already stands in that war.'),
  'sea-lane': () => t('account.refusal.seaLane', 'That is no sea lane the war knows.'),
  'sea-capture': () => t('account.refusal.seaCapture', 'That is no captain to capture - name another\'s ship.'),
  'sea-ransom-failed': () => t('account.refusal.seaRansomFailed', 'The ransom did not take. Try again.'),
  'sea-prize-moved': () => t('account.refusal.seaPrizeMoved', 'That prize has moved since - nothing was taken.'),
  'sea-prize-realm': () => t('account.refusal.seaPrizeRealm', 'Claiming a prize needs a realm character.'),
  'staff-login': () => t('account.refusal.staffLogin', 'The staff login was refused.'),
  'staff-keys-full': () => t('account.refusal.staffKeysFull', 'You hold as many staff keys as allowed.'),
  'staff-session': () => t('account.refusal.staffSession', 'That staff session is not known.'),
  'no-key': () => t('account.refusal.noKey', 'No such staff key.'),
  'staff-already': () => t('account.refusal.staffAlready', 'That account is already staff.'),
  'staff-suspended': () => t('account.refusal.staffSuspended', 'That staff member is suspended - an owner lifts it.'),
  'staff-banned': () => t('account.refusal.staffBanned', 'A banned account cannot be made staff.'),
  'staff-config': () => t('account.refusal.staffConfig', 'That role is held by the configuration, not the panel.'),
  'no-staff': () => t('account.refusal.noStaff', 'No such staff member.'),
  'census-no-tally': () => t('account.refusal.censusNoTally', 'Silver is not tallied here - the ledger is its trail.'),   // GATE-7J: SILVER's word (the metal), not the old coin's
  'no-piece': () => t('account.refusal.noPiece', 'No such piece in the census.'),
  'settings-bad': () => t('account.refusal.settingsBad', 'Those settings do not read.'),
  'note-text': () => t('account.refusal.noteText', 'The note needs words.'),
  'event-live': () => t('account.refusal.eventLive', 'No live event to end.'),
  'event-gone': () => t('account.refusal.eventGone', 'That event is no longer live.'),
  'event-relay': () => t('account.refusal.eventRelay', 'The relay did not take the event.'),
  'frozen': () => t('account.refusal.frozen', 'This account is frozen.'),
  'freeze-moved': () => t('account.refusal.freezeMoved', 'That freeze changed under you. Read it again.'),
  'bad-text': () => t('account.refusal.badText', 'The message needs words.'),
  'no-thread': () => t('account.refusal.noThread', 'No open thread to answer.'),
  'staff-item-template': () => t('account.refusal.staffItemTemplate', 'That is no item template the realm knows.'),
  'staff-item-enchant': () => t('account.refusal.staffItemEnchant', 'Too many enchantments asked for one piece.'),
  'staff-session-lapsed': () => t('account.refusal.staffSessionLapsed', 'The staff session has lapsed. Sign in again.'),
  'staff-message-long': () => t('account.refusal.staffMessageLong', 'That message is too long.'),
  'staff-message-rate': () => t('account.refusal.staffMessageRate', 'Too many messages sent this hour.'),
  'flag-failed': () => t('account.refusal.flagFailed', 'The flag did not take. Try again.'),
  'no-handle': () => t('account.refusal.noHandle', 'That account has no handle.'),
  'staff-reason': () => t('account.refusal.staffReason', 'A reason is needed.'),
  'staff-note': () => t('account.refusal.staffNote', 'A note is needed.'),
  'staff-trail': () => t('account.refusal.staffTrail', 'That piece\'s trail is contested - the act is refused.'),
  'staff-evidence': () => t('account.refusal.staffEvidence', 'No such evidence.'),
  'staff-evidence-gone': () => t('account.refusal.staffEvidenceGone', 'That evidence is no longer kept.'),
  'staff-item-unlawful': () => t('account.refusal.staffItemUnlawful', 'That piece breaks the item law and cannot be given.'),
  'no-dupes': () => t('account.refusal.noDupes', 'No duplicates were found to act on.'),
  'towns-need-account': () => t('account.refusal.townsNeedAccount', 'Witnessing a town needs a linked account.'),
  'bad-town': () => t('account.refusal.badTown', 'That is no town the realm knows.'),
  'towns-rate': () => t('account.refusal.townsRate', 'Too many towns witnessed this hour.'),
  'town-unwalked': () => t('account.refusal.townUnwalked', 'You have not walked that town - the witness does not hold.'),
  'bad-cells': () => t('account.refusal.badCells', 'Those yard cells do not read.'),
};
export const REFUSALS = /** @type {Readonly<Record<string, string>>} */ (localizedTable(REFUSAL_WORDS));

/** The sentence for a refusal, never `undefined` and never the raw
 *  machine word: a word this table has not met is still a refusal, and
 *  a player staring at `handle-frobnicated` has been told nothing. */
export const accountRefusalText = (error) => REFUSALS[error] ?? REFUSALS.server;

/** NAME-AS : WHY MY CHARACTER'S NAME STOOD ASIDE, in words - a sentence for each reason the mint can give
 *  (server-account/src/accounts.js wornNameRefusal, and wornNameOf's `taken`). The filter's names the word it caught where
 *  the mint says one (nameWhyText - NAME-F: a refusal names it, so a player whose real name was caught can say so). */
export const NAME_WHY_TEXT = Object.freeze({
  email: 'it reads as an email address, and an address is never shown to other players',
  long: `it is longer than ${NAME_MAX} characters`,
  letters: 'it uses characters an online name cannot carry - plain letters, digits, spaces and punctuation only',
  refused: 'the name filter refuses it',
  taken: 'it is another player\'s username',
});
/** NAME-AS: the line the chat says ONCE (scenes/world.js adoptIssued) when a mint signed my account's name where my
 *  character's was to be shown - or null where it did not. `who` is the minter's answer (accountTokenMinter's `onIssued`): its `name`
 *  is the one the room reads, which is the account's wherever a reason is given - that is what the reason is for. */
export function nameWhyText(who) {
  const why = who?.nameWhy;
  if (typeof why !== 'string' || !why) return null;
  const reason = why === 'refused' && typeof who.nameWord === 'string' && who.nameWord ? `the name filter reads it as "${who.nameWord}"` : (NAME_WHY_TEXT[why] ?? 'it cannot be used online');
  return `Your character's name cannot be shown online: ${reason}. Others see you as ${who.name}.`;
}

/** Is this a handle the service will accept the SHAPE of? Asked of the
 *  service's own regex rather than a second copy, so the field and the
 *  far end cannot disagree. The service still has the last word - it
 *  also runs the name filter and the UNIQUE index. */
export const handleShapeOk = (handle) => typeof handle === 'string' && HANDLE_RE.test(handle);

/**
 * ONE DOOR TO THE SERVICE.
 *
 * @param {object} io
 * @param {(url: string, init: object) => Promise<any>} io.fetch  the fetch to use
 * @param {string} [io.base]  the service's origin
 * @param {string|null} [io.secret]  the session secret, if there is one
 * @param {boolean} [io.keepalive]  AUDIT RENOWN1 GAME-8: finish the call after the page is gone (the pagehide report)
 * @param {string} path  a `/v1/...` route
 * @param {object|null} [body]  POST body, or null for a GET
 * @returns {Promise<{ok: boolean, data?: any, error?: string, status?: number, unknown?: boolean}>}
 */
/** SCALE4g (Nerd-Garden-Co: "really future proof our archetecture"): THE
 *  PAGE'S D1 BOOKMARK - the newest position in the account database any answer to this session has said it saw. Sent
 *  back on every call (`x-d1-bookmark`), so a read route the service answers off a read replica answers no older than
 *  everything this tab has seen and written there. It belongs to the session secret it was earned under: a sign-in, a
 *  new guest or another account starts with none (the service then starts at the primary), so a session made a moment
 *  ago is never looked for on a replica that has not heard of it yet. Kept in memory only - a new page starts fresh. */
export const D1_BOOKMARK_RE = /^[0-9A-Za-z][0-9A-Za-z-]{0,159}$/;
/** AUDIT SCALE II A-2/A-6/C-7 (the audit of SCALE4d-SCALE5d; Nerd-Garden-Co: "Lets do an audit on everything. Ensure
 *  perfection"): THE SERVICE'S BOOKMARK READS - the routes it answers on a D1 session started from the bookmark a call
 *  carries, by route and method (server-account/src/service.js REPLICA_ROUTES, which a pin holds this equal to). Only
 *  these carry the page's bookmark, and only their answers move it.
 *  EVERY OTHER CALL FORGETS IT, before it is sent and again when it is answered: a bookmark is a position the tab has SEEN,
 *  and no write route answers one - so a write left the bookmark behind it, and the next read, started from there, could
 *  be served by a replica that had not heard the write. A Sigil Broker sale whose answer was lost asked the account view
 *  whether it had landed, off a replica from before it, read "no", and handed the Sigil Stones back while the service
 *  kept the sale. With the bookmark forgotten, the read after a write starts at the primary (the service's own law for
 *  a call that carries none) - and an answer to a read sent BEFORE a forget is never kept after it (`_d1Era`), since it
 *  may have been served before the write landed. The mint is among the reads: it starts at the primary whatever it
 *  carries (service.js PRIMARY_FIRST_ROUTES, A-1), so its answer is a position no older than the tab's last write.
 *  AND A CALL THAT COULD NOT BE MADE FORGETS IT (`offline`), and so does a read answered with none (C-7): a service rolled
 *  back to before SCALE4g (acct111) says no bookmark, and its preflight refuses the header - kept, every call after it
 *  failed `offline` until the page was reloaded. */
export const D1_BOOKMARK_READS = new Map([
  ['/v1/auth/token', 'POST'],
  ['/v1/heartbeat', 'POST'],
  ['/v1/account', 'GET'],
  ['/v1/realm', 'GET'],
  ['/v1/prof/state', 'POST'],
  ['/v1/prof/motherlodes', 'POST'],
  // DISPLAY-REPLICA (; server-account/src/service.js REPLICA_ROUTES): and the display reads
  ['/v1/homes/town', 'POST'],
  ['/v1/homes/mine', 'POST'],
  ['/v1/homes/rooms', 'POST'],
  ['/v1/homes/decor', 'POST'],
  ['/v1/prof/pixels', 'POST'],
  ['/v1/market/vendors', 'POST'],
  ['/v1/marks/balance', 'POST'],
  ['/v1/guilds/invites', 'POST'],
  ['/v1/realm/lineages', 'POST'],
  ['/v1/realm/unions', 'POST'],
  ['/v1/saves', 'GET'],
  ['/v1/arena/board', 'POST'],
]);
let _d1Mark = { secret: null, mark: null };
/** AUDIT SCALE II A-2: how many times the page's bookmark has been forgotten - a read's answer is kept only under the
 *  era it was sent in. */
let _d1Era = 0;
/** D1's own shape - fixed-width hex positions first - orders by its first 26 characters; another shape is taken as newest. */
const D1_POSITION_RE = /^[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{8}-/;
const newerMark = (/** @type {string} */ a, /** @type {string} */ b) => !(D1_POSITION_RE.test(a) && D1_POSITION_RE.test(b)) || a.slice(0, 26) >= b.slice(0, 26);
/** The bookmark to send with a call under `secret` - null for none, or for another session's. */
export function d1BookmarkFor(/** @type {string|null} */ secret) { return secret && _d1Mark.secret === secret ? _d1Mark.mark : null; }
/** An answer under `secret` said `mark`: kept if it is the session's first or no older than the one kept. */
export function noteD1Bookmark(/** @type {string|null} */ secret, /** @type {unknown} */ mark) {
  if (!secret || typeof mark !== 'string' || !D1_BOOKMARK_RE.test(mark)) return;
  if (_d1Mark.secret !== secret || !_d1Mark.mark || newerMark(mark, _d1Mark.mark)) _d1Mark = { secret, mark };
}
/** Forget the page's bookmark: the next read starts at the primary, and no read already on the wire keeps its answer's
 *  (AUDIT SCALE II A-2). Every door that writes to the service outside `call` asks it before and after its write
 *  (systems/realmSaves.js realmAsk, systems/cloudSaves.js ask). */
export function forgetD1Bookmark() { _d1Mark = { secret: null, mark: null }; _d1Era += 1; }

/** BUSY-GATE (net/busyLaw.js): the page's word from the service on its load - the overload answers in a row (`n`) and
 *  the moment the reads may be asked again (`until`, ms). One for the page: the database is one, whichever book asked. */
let _busy = { n: 0, until: 0 };
/** BUSY-GATE: the page's busy word let go (a test's fresh page). */
export function _resetBusyForTests() { _busy = { n: 0, until: 0 }; }
/** BUSY-GATE: the moment the reads may be asked again (ms; 0 when the service has said nothing). */
export const busyUntil = () => _busy.until;
const holdFor = (/** @type {number} */ ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** QUEST-HOME: the page's ears for a home that moved (onHomeOrders). */
const _homeOrderEars = new Set();
/**
 * FIELD BUGS QUEST-HOME (Nerd-Garden-Co: "Close both"): THE PAGE'S EAR FOR A HOME THAT MOVED. An answer of
 * the service's that says a home was bought, held or given up carries its signed orders (`homeOrders`,
 * server-account/src/index.js homeOrdersOf) - and each is handed to every ear here, whichever book made the act (a
 * door's claim, a bank's deed sold, a guild's hall, an arena move, a character deleted), to be carried to the hub, whose
 * fan reaches every page online (scenes/world.js). One door, so no act can forget to say it. Answers the ear's removal.
 * @param {(order: string) => void} ear
 */
export function onHomeOrders(ear) { _homeOrderEars.add(ear); return () => { _homeOrderEars.delete(ear); }; }
/** QUEST-HOME: an answer's home orders handed to every ear - an ear's fault is never the call's. */
function heardHomeOrders(/** @type {any} */ data) {
  if (!Array.isArray(data?.homeOrders)) return;
  for (const order of data.homeOrders) {
    if (typeof order !== 'string' || !order) continue;
    for (const ear of [..._homeOrderEars]) { try { ear(order); } catch { /* an ear's fault is never the call's */ } }
  }
}

export async function call({ fetch, base = accountBase(), secret = null, keepalive = false, now = Date.now, rand = Math.random, hold = holdFor }, path, body = null) {
  const headers = { accept: 'application/json' };
  if (body) headers['content-type'] = 'application/json';
  // THE ONE PLACE A CREDENTIAL IS SENT. There is no `?secret=` branch
  // to reach and no argument that could add one - AUDIT-ACC F13 shut
  // that door on the service and this side does not get to reopen it.
  if (secret) headers.authorization = `Bearer ${secret}`;
  const method = body ? 'POST' : 'GET';
  // BUSY-GATE: WHILE THE SERVICE SAYS IT IS OVERLOADED, ITS READS ARE NOT ASKED. A held read is answered as the service
  // itself answers one then - `server`, 503, which every book asks again on its own schedule - without the request, and
  // never at once (BUSY_HOLD_MS). Only the reads busyLaw.js names: a write, a sign-in or an act always goes.
  if (busyRead(path, method) && now() < _busy.until) {
    await hold(BUSY_HOLD_MS);
    return { ok: false, error: 'server', status: 503, busy: true };
  }
  // AUDIT SCALE II A-2: a bookmark read carries the page's bookmark; any other call forgets it, now and once answered
  const read = D1_BOOKMARK_READS.get(path) === method;
  if (!read) forgetD1Bookmark();
  const era = _d1Era;
  const mark = d1BookmarkFor(secret);   // SCALE4g: the session's newest D1 position, for a read a replica serves
  if (mark) headers['x-d1-bookmark'] = mark;

  let res;
  try {
    res = await fetch(`${base}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      // AUDIT RENOWN1 GAME-8: a call made as the page goes (the Renown report on pagehide) asks the browser to finish
      // it after the page is gone - through this one door, so the credential still rides the header and nowhere else
      ...(keepalive ? { keepalive: true } : {}),
    });
  } catch {
    // A NETWORK FAILURE IS A REFUSAL, NOT A THROW. ONCRASH1's law on
    // this side too: a throw out of a button handler ends more than the
    // button. Every arm of this function returns the same shape.
    forgetD1Bookmark();   // AUDIT SCALE II A-6: a call that could not be made - a preflight refusing the header among them
    return { ok: false, error: 'offline' };
  }

  // SCALE4g: a read's answer says its session's newest position. AUDIT SCALE II: kept only in the era it was sent in (A-2);
  // a read answered with none lets the page's go (C-7); any other call forgets it again, now that it is answered (A-2)
  let said = null;
  try { said = res.headers?.get?.('x-d1-bookmark') ?? null; } catch { said = null; }   // a fake answer with no headers says none
  if (!read) forgetD1Bookmark();
  else if (era === _d1Era) {
    if (said == null) { if (_d1Mark.secret === secret) forgetD1Bookmark(); } else noteD1Bookmark(secret, said);
  }
  let data = null, parsed = false;
  try { data = await res.json(); parsed = true; } catch { data = null; }

  if (!res.ok) {
    // BUSY-GATE: the service says it is overloaded - its reads stand back, the wait doubling with each such answer in a
    // row, never shorter than the answer's own Retry-After
    if (busyAnswer(res.status, typeof data?.error === 'string' ? data.error : 'server')) {
      let after = null;
      try { after = res.headers?.get?.('retry-after') ?? null; } catch { after = null; }
      const n = _busy.n + 1;
      _busy = { n, until: Math.max(_busy.until, now() + Math.max(busyWaitMs(n, rand()), retryAfterMs(after))) };
    }
    // The service says `{ error: '<word>' }`. A proxy, a 502 or an
    // HTML error page says nothing we can read, and `server` is the
    // honest answer for that rather than a guess at which word it meant.
    const queue = res.status === 503 ? loginQueueOf(data) : null;   // a maintenance window's answer is a place in line, read as ADMIT-LINE's `queue`
    const held = realmHeldOf(res.status, data);   // a held realm's word rides the refusal (`message`)
    return { ok: false, error: typeof data?.error === 'string' ? data.error : queue ? 'queue' : 'server',
      ...(queue ? { queue, ...(queue.position != null ? { position: queue.position } : {}), ...(queue.etaS != null ? { wait: Math.round(queue.etaS * 1000) } : {}) } : {}),
      ...(held ? { message: held.message } : {}), ...(typeof data?.why === 'string' ? { why: data.why } : {}), ...(Number.isSafeInteger(data?.seq) ? { seq: data.seq } : {}), ...(Number.isSafeInteger(data?.at) ? { at: data.at } : {}), ...(typeof data?.card === 'string' ? { card: data.card } : {}), ...(Array.isArray(data?.short) ? { short: data.short } : {}), ...(typeof data?.slot === 'string' ? { slot: data.slot } : {}),   // CRAFT-C2b: a fill's shortfall and the slot refused   // AUDIT WB A5: and the rung, where the service names one; REALM P2.2: and a realm record's sequence; AUDIT2 GUILD2 S7: and when a refused act may come again; AUDIT CARDS-6 D7: and the card a short deck lacks
      ...(Number.isSafeInteger(data?.position) ? { position: data.position } : {}), ...(Number.isSafeInteger(data?.wait) ? { wait: data.wait } : {}),   // AUDIT SCALE II L4a: the sign-in line's place and its wait (ADMIT-LINE's `queue`)
      ...(Array.isArray(data?.keeps) ? { keeps: data.keeps.filter((k) => typeof k === 'string').slice(0, 16) } : {}),   // GUILD3c: and everything that holds a guild that would go
      status: res.status };
  }
  // MARKET-AUDIT (P1): every JSON route answers a body, so a 2xx whose body never came (the door's wait ended mid-body, a
  // dropped connection) is no word on the act - `offline`, as a request that never left: an act is kept and asked again
  // with its own id (the service's `repeat` answers one that landed), a read shows the last good view. As `ok` with no
  // data it let a kept purchase go unminted and cached a blank market for a minute. A 204 says it has nothing to say.
  if (!parsed && res.status !== 204) { forgetD1Bookmark(); return { ok: false, error: 'offline', unknown: true, status: res.status }; }   // AUDIT SCALE II A-6: `offline`, as one never made
  _busy = { n: 0, until: _busy.until };   // BUSY-GATE: an answer starts the count again; a hold already running runs out
  heardHomeOrders(data);   // QUEST-HOME: a home bought, held or given up, said to every page online
  if (path === '/v1/account' && method === 'GET') serverSaidHeld(data?.held, 'account');   // the ruleset's held list rides the account read
  if (path === '/v1/account' && method === 'GET') setServerModRules(data?.modRules ?? null, 'account');   // the ruleset's mod block rides the account read beside `held`; absent = this door's word withdrawn
  if (path === '/v1/account' && method === 'GET') setServerTunables(data?.tunables ?? null, 'account');   // absent (an older service) = this door's word withdrawn, so no stale row outlives it
  return { ok: true, data, status: res.status };
}

// ── THE LADDER, ROUTE BY ROUTE ──────────────────────────────────────
//
// Each one is the thinnest possible wrapper: the route's name, its
// body's shape, and nothing else. They exist so the screen never spells
// a path, because a path spelled at a call site is a path that outlives
// a rename.

/** TERMS1: the two fields a request that makes an account carries - the
 *  Terms of Service and Privacy Policy versions its player ticked
 *  (net/legalLaw.js ACCEPTED) - or none, which the service refuses. */
const legalFields = (accepted) => (accepted ? { terms: accepted.terms, privacy: accepted.privacy } : {});

/** A guest row and the session that owns it. `{ id, name, kind,
 *  sessionId, secret }`. TERMS1: the service opens no row for a player
 *  who has not ticked the documents, so `accepted` rides the request. */
export const openGuest = (io, label = null, accepted = null) => call(io, '/v1/auth/guest', { label, ...legalFields(accepted) });

/** Fill in a handle and a password on the guest row THIS SESSION
 *  already owns - an upgrade in place, never a new account. Answers
 *  `{ recoveryCodes, handle }` - RECOVERY-SET: this build asks for the
 *  set (`set: true`; a service before acct131 answers `{ recoveryCode }`
 *  and ignores the ask) - and they are readable exactly once.
 *  TERMS1: with the versions ticked on the form that names it. */
export const register = (io, handle, password, accepted = null) =>
  call(io, '/v1/auth/register', { handle, password, ...legalFields(accepted), set: true });

/** `{ id, name, kind, sessionId, secret }` for a new device. */
export const login = (io, handle, password, label = null) => call(io, '/v1/auth/login', { handle, password, label });

/** Spend a recovery code: a new password, and every device signed out
 *  including this one. RECOVERY-SET: this build asks for the set
 *  (`set: true`); the answer's `codesLeft` counts the set's others, and a
 *  single code, or the last, answers a fresh set (`recoveryCodes`). */
export const recover = (io, handle, code, password) => call(io, '/v1/auth/recover', { handle, code, password, set: true });

/** `{ account, devices }`. A GET, so the secret rides the header and
 *  there is no body at all. */
export const readAccount = (io) => call(io, '/v1/account');

/** The old password is required even from inside a live session, so a
 *  stolen device cannot lock its owner out. Signs out every OTHER
 *  device; this one stays. */
export const changePassword = (io, oldPassword, password) =>
  call(io, '/v1/account/password', { oldPassword, password });

/** RECOVERY-SET: a NEW set of recovery codes, behind the password and
 *  one current code (AUDIT RECOVERY-SET A1) - `{ recoveryCodes,
 *  codesLeft }`, readable exactly once, the old set dead with it. */
export const newRecoveryCodes = (io, password, code) => call(io, '/v1/account/recovery-codes', { password, code });

/** Completely optional, and `null` takes it off again. */
export const setEmail = (io, email) => call(io, '/v1/account/email', { email: email || null });

/** THIS device by default. `all` is a separate, explicit act. */
export const logout = (io, all = false) => call(io, '/v1/auth/logout', { all });

/** ACC3c: WEAR ONE OF THE TITLES THIS ACCOUNT HOLDS, or none.
 *  Nerd-Garden-Co: "tap the account icon to equip 1 feature along with signing
 *  out." `null` takes it off and is always allowed.
 *
 *  THIS SIDE DOES NOT GET TO SAY WHAT IS HELD. It asks; the service
 *  derives the grant and refuses `not-held`. A client that decided for
 *  itself would be a client that can wear anything, which is the hole
 *  ACC1g shut one field over. `{ ok, titles, title, glyphs }`. */
export const equipTitle = (io, title) => call(io, '/v1/account/title', { title: title ?? null });
/** GLYPH-WEAR (Nerd-Garden-Co: "players can also equip/unequip their glyphs"): show one glyph (`on` true) or hide it -
 *  the wardrobe after the write (`glyphs` still all that is true, `glyphsOff` the ones taken off). The service refuses
 *  `not-held` for a glyph that is not true of this account. */
export const equipGlyph = (io, glyph, on) => call(io, '/v1/account/glyph', { glyph, on: !!on });
/** NAME-AS (Nerd-Garden-Co: "toggle to use their account name or character name for ingame use"): which name the room
 *  reads - 'account' or 'character' (server-account/src/accounts.js NAME_AS) - `{ ok, nameAs }`, the choice the row now
 *  holds. It asks; the service keeps it, and every later mint signs it (a character's name where it can be worn). */
export const chooseNameAs = (io, as) => call(io, '/v1/account/name', { as });
/** WB9g: buy a piece of the Broker's insignia (net/insignia.js INSIGNIA) for this account - the wardrobe after the sale and
 *  the `purse` its closed gates can still pay, or a refusal (`owned`, `short` with `purse` and `price`, `guest`). */
export const buyInsignia = (io, item) => call(io, '/v1/account/insignia', { item });
/** PATREON-LINK: take this account's Patreon off it - `{ ok, titles, title, glyphs, insignia, patreon }`,
 *  the wardrobe after it and the card's Patreon row. Linking has no call here: the account read carries the link, and
 *  the player follows it in a browser (server-account/src/patreon.js says why). */
export const unlinkPatreon = (io) => call(io, '/v1/patreon/unlink', {});

/** ACC4: ONE BEAT OF TIME PLAYED. It carries no number - the service
 *  credits the gap by its own clock (net/playClock.js says why), and
 *  answers the running total. `{ playedS }`. */
export const beatPlay = (io) => call(io, '/v1/account/played', {});

/** MOD1: MUTE AN ACCOUNT for `minutes` (0 lifts it). The service
 *  decides whether this player may; the answer carries an `order` the
 *  service signed, which the caller carries to every room it holds so
 *  the mute lands now rather than on the target's next reconnect.
 *  `{ ok, target, name, until, order }`. */
export const muteAccount = (io, target, minutes) => call(io, '/v1/mod/mute', { target, minutes });

/** ACC1d: A SIGNED WORD THE RELAY CAN CHECK, for one connection.
 *  `{ token, name, kind, expiresAt }`. The service signs the name it
 *  holds - this side does not get to say what goes in it, which is the
 *  whole point of the seam. A service with no signing pair answers
 *  `no-signing-key` rather than minting something the relay refuses. */
export const mintIdentity = (io, character = null) => call(io, '/v1/auth/token', character ? { character, guild: true } : {});   // RENOWN1: naming the character brought online signs its Renown in; AUDIT MERGE-PLUS A6: and this build knows the guild's channel, so it asks for the guild

// ── THE SESSION ON THIS DEVICE ──────────────────────────────────────

/**
 * Read the stored session. Storage is an ARGUMENT (systems/appStorage
 * in the app, a Map in a test) and every read is guarded: appStorage
 * can throw in a private window, and a sign-in screen that throws
 * while deciding whether to show itself is a menu that will not open.
 */
export function storedSession(storage) {
  try {
    const raw = storage?.getItem?.(SESSION_KEY) ?? migrateLegacyIdentity(storage);
    if (!raw) return null;
    const v = JSON.parse(raw);
    // A SHAPE, NOT A TRUTH. This says the value is one we wrote, not
    // that the service still honours it - only a call can say that, and
    // `auth` is what it says when the answer is no.
    return typeof v?.secret === 'string' && v.secret ? v : null;
  } catch { return null; }
}

// UPSTREAM-SPLIT: a service host that is TUO's own - the realm, its Cloudflare backup, the build's, or this machine
const TUO_HOST_RE = /(^|\.)tamrielunbound\.(online|com)$|(^|\.)tamrielunbound\.workers\.dev$|^tamriel-unbound-[a-z0-9-]*\.[a-z0-9-]+\.workers\.dev$/;
const hostOf = (/** @type {unknown} */ u) => { try { return new URL(String(u)).host.toLowerCase(); } catch { return null; } };
/** @param {unknown} url */
export function tuoServiceUrl(url) {
  const h = hostOf(url);
  if (!h) return false;
  if (LOOPBACK_HOST_RE.test(h) || TUO_HOST_RE.test(h.replace(/:\d+$/, ''))) return true;
  const built = hostOf(builtAccountBase()) ?? hostOf(DEFAULT_ACCOUNT_URL);
  return h === built || h === hostOf(DEFAULT_ACCOUNT_SERVICE);
}
/**
 * UPSTREAM-SPLIT: CARRY A TUO SIGN-IN OVER FROM THE SHARED SLOT, ONCE. The desktop shells of TUO and the upstream game
 * share one Prefs folder (<appData>/Daggerfall JavaScript), so the old 'dagger.account.session' may be either app's.
 * A stored service naming another host is upstream's: left untouched, never read. One naming TUO is MOVED. None
 * stored (the usual case - both apps' default service) is COPIED and the old slot left for upstream: if it was
 * upstream's, TUO's first call answers `auth` and forgetSession drops only TUO's copy. The raw session string or null.
 * @param {any} storage
 */
export function migrateLegacyIdentity(storage) {
  try {
    if (!storage?.getItem || storage.getItem(LEGACY_MIGRATED_KEY)) return null;
    const raw = storage.getItem(LEGACY_SESSION_KEY);
    const svc = storage.getItem(LEGACY_SERVICE_KEY);
    if (raw == null && svc == null) return null;   // nothing under the old pair: nothing written
    const mark = () => { try { storage.setItem?.(LEGACY_MIGRATED_KEY, '1'); } catch { /* a storage that keeps nothing re-reads next time */ } };
    if (typeof svc === 'string' && svc && !tuoServiceUrl(svc)) { mark(); return null; }   // upstream's sign-in: not ours to read
    let v = null;
    try { v = raw ? JSON.parse(raw) : null; } catch { v = null; }
    const ours = typeof svc === 'string' && svc !== '';
    if (ours && storage.getItem(SERVICE_KEY) == null) storage.setItem?.(SERVICE_KEY, svc);
    if (typeof v?.secret === 'string' && v.secret && storage.getItem(SESSION_KEY) == null) storage.setItem?.(SESSION_KEY, raw);
    if (ours) { storage.removeItem?.(LEGACY_SESSION_KEY); storage.removeItem?.(LEGACY_SERVICE_KEY); }   // provably TUO's: moved
    mark();
    return typeof v?.secret === 'string' && v.secret ? raw : null;
  } catch { return null; }
}

/** Keep the session this device signed in with. The RECOVERY CODES ARE
 *  NEVER PART OF THIS - `register`, `recover` and `newRecoveryCodes`
 *  hand them back and they are the screen's to show and the player's to
 *  write down. */
export function keepSession(storage, { id, name, kind, sessionId, secret, glyphs, nameAsAt }) {
  try {
    storage?.setItem?.(SESSION_KEY, JSON.stringify({ id, name, kind, sessionId, secret, glyphs, nameAsAt }));   // `glyphs` when the service has stated them (adoptIdentity) - JSON leaves it out otherwise; NAME-AS: `nameAsAt` likewise
    return true;
  } catch { return false; }
}

/**
 * ═══ NAME-ADOPT: THE CLIENT LEARNS WHO IT IS FROM THE SERVICE ══════
 *
 * Nerd-Garden-Co , the first hour the arc was live: "The top right
 * corner button doesnt update with name" and "Ingame your name shows
 * for other people but you still see your character name in the chat
 * menu".
 *
 * ONE CAUSE, TWO SYMPTOMS. The service ISSUES a name - the handle, or
 * the guest name - and the relay takes it out of the token for
 * everybody ELSE. But this device never took it in for ITSELF: the
 * stored session kept whatever name it was written with (a guest's,
 * when a guest registers - `register` answers the handle and not a
 * session), and the online session was built from the CHARACTER'S
 * name. So everybody in the room read `Nerd-Garden-Co` and the one person
 * who did not was Nerd-Garden-Co.
 *
 * THE LAW: the issued identity is the service's answer, and this
 * device adopts it wherever the service states it - `/v1/account` and
 * every `/v1/auth/token`. This is the one door that writes it back.
 *
 * IT NEVER CREATES A SESSION and never touches the secret or the id:
 * it corrects the name and kind of a session that already exists, so
 * an answer arriving after a sign-out cannot resurrect one.
 *
 * AND THE GLYPHS, when the answer states them - what is TRUE of this account (a token's `glyphs`, a wardrobe's). The
 * relay reads a player's glyphs off the signature for everybody else; this device keeps the service's last word for
 * its own player (systems/ownGlyphs.js), so it is there offline too. Strings only, a bounded list; a list that did not change is not
 * written.
 *
 * AUDIT B4 : AND ONLY INTO THE SESSION THAT ASKED. `secret` is
 * the credential the answer was asked with; a session signed out and
 * another signed in while it was in flight is not the one it describes -
 * adopted, one account's name and glyphs landed on another's device.
 *
 * GLYPH-WEAR : LESS THE GLYPHS TAKEN OFF (`glyphsOff`), when the answer states them - what dresses my own
 * player on my own screen is what the room is shown.
 *
 * NAME-AS : `name` HERE IS THE ACCOUNT'S. The stored session is the account's picture (the profile mark reads
 * its name as the account's), and since NAME-AS the room may read a character's name instead - so the minter hands this
 * door the answer's `accountName` and the live sessions its `name` (accountTokenMinter, below). And `nameAsAt`: the
 * moment the service took a choice of name made on this device (ui/accountFlow.js chooseName), stamped and never
 * guessed - the world host says hello again when it moves (scenes/world.js nameAsFrame), so the room reads the new name
 * now. Only ever forward: an older stamp is no news.
 *
 * @param {any} storage
 * @param {{ name?: string, kind?: string, glyphs?: string[], glyphsOff?: string[], nameAsAt?: number, secret?: string }} [who]
 */
export function adoptIdentity(storage, { name, kind, glyphs, glyphsOff, nameAsAt, secret } = {}) {
  const was = storedSession(storage);
  if (!was) return false;
  if (typeof secret === 'string' && was.secret !== secret) return false;
  const next = { ...was };
  if (typeof name === 'string' && name) next.name = name;
  if (kind === 'guest' || kind === 'linked') next.kind = kind;
  const off = Array.isArray(glyphsOff) ? glyphsOff : [];   // GLYPH-WEAR
  if (Array.isArray(glyphs)) next.glyphs = glyphs.filter((g) => typeof g === 'string' && g.length <= 24 && !off.includes(g)).slice(0, 16);
  if (Number.isSafeInteger(nameAsAt) && nameAsAt > 0 && !(Number.isSafeInteger(was.nameAsAt) && was.nameAsAt >= nameAsAt)) next.nameAsAt = nameAsAt;   // NAME-AS: forward only
  const sameGlyphs = (next.glyphs ?? []).join('+') === (was.glyphs ?? []).join('+');
  if (next.name === was.name && next.kind === was.kind && sameGlyphs && next.nameAsAt === was.nameAsAt) return false;   // nothing to write, and a write is a storage event every open tab hears
  return keepSession(storage, next);
}

/** Forget it. Called on a deliberate sign-out AND whenever the service
 *  answers `auth`, because a secret the far end has stopped honouring
 *  is not a session - keeping it would make every later call fail the
 *  same way with nothing on screen explaining why. */
export function forgetSession(storage) {
  try { storage?.removeItem?.(SESSION_KEY); storage?.removeItem?.(GO_LEGACY_SESSION_KEY); return true; } catch { return false; }   // the Go page's old key too, or goSession() would send the dead secret once more
}

/** SCALE2 (the scaling audit): how long a minted token is handed to OTHER rooms before a fresh one is
 *  minted. A relay room spends a token once - in THAT room (server/src/index.js `_spent`, one set a room) - so the one
 *  token may open the cell, its halos, the hub and the region channel of one connect. A minute covers a connect's
 *  burst (and a deploy's reconnect wave) and keeps what the token signs - the level, the title, the guild - no older
 *  than that in any room it opens; the token itself lives MAX_TTL_S (five minutes). */
export const TOKEN_REUSE_MS = 60_000;

/** STORM-SHED ( evening, the account service overloaded a second time - "D1 DB is overloaded"; decorations
 *  missing): A FAILED MINT HOLDS THE PAGE'S NEXT ONE OFF. A room whose hello the relay refused for want of a token asks
 *  again within BACKOFF_MAX_MS (net/online.js) - right for a busy room, ruinous for a busy service: every room of every
 *  tab (the cell, its halos, the hub, the region channel) minted afresh every few seconds while the service failed, and
 *  a mint is a dozen statements. A reconnect wave at 20:10 was 3,658 mints in five minutes where 470 is the pace, most of
 *  them failed, and the failures asking again held the database down. So a failure holds the next mint off MINT_COOL_MS,
 *  doubling with each failure in a row to MINT_COOL_MAX_MS, jittered (net/backoff.js) - a room asking meanwhile is
 *  answered null at once with the failure's word - and a token lets it go. */
export const MINT_COOL_MS = 2_000;
export const MINT_COOL_MAX_MS = 60_000;

/** AUDIT SCALE II L4a (; Nerd-Garden-Co: "Lets do an audit on everything. Ensure perfection"): A PLACE IN THE SIGN-IN LINE
 *  IS NOT A FAILURE. ADMIT-LINE answers a mint it holds back 503 `queue` with the place and the wait before asking again
 *  (server-account/src/admit.js), and the minter read it as any failure: MINT_COOL_MS doubling to MINT_COOL_MAX_MS. A
 *  player whose turn came mid-cool waited up to a minute past it, and a cool doubled past ADMIT_KEEP_MS lost the place
 *  for good. So a `queue` holds the next mint for the line's own wait - within the line's own bounds, ADMIT_WAIT_MIN_MS
 *  and ADMIT_WAIT_MAX_MS (a pin holds these two equal to them: the client never imports the service), never shorter
 *  than told (asked sooner, the line answers the same place), and stretched by at most MINT_LINE_JITTER of itself so a
 *  wave told one wait does not ask again in one instant. It does not double and is no failure in a row; every other
 *  failure keeps STORM-SHED's law. */
export const MINT_LINE_WAIT_MIN_MS = 1_000;
export const MINT_LINE_WAIT_MAX_MS = 30_000;
export const MINT_LINE_JITTER = 0.1;
/** The hold a `queue` answer telling `wait` puts on the next mint, ms. `rand` is Math.random's shape. */
export const lineHoldMs = (/** @type {unknown} */ wait, rand = Math.random) => {
  const told = Math.min(MINT_LINE_WAIT_MAX_MS, Math.max(MINT_LINE_WAIT_MIN_MS, typeof wait === 'number' && Number.isFinite(wait) ? wait : MINT_LINE_WAIT_MIN_MS));
  return Math.min(MINT_LINE_WAIT_MAX_MS, Math.round(told * (1 + MINT_LINE_JITTER * rand())));
};

/**
 * ACC1d: ONE TOKEN FOR ONE RELAY CONNECTION - NEVER TWICE INTO ONE ROOM.
 *
 * This is what `OnlineSession({ mintToken })` (net/online.js) calls on
 * every socket open, with the ROOM it opens, and its answer is the
 * hello's `tok`. The relay spends a token once IN A ROOM (the design notes
 * D4): a token held over and sent twice into one room is the exact frame
 * the relay refuses, and a player who reconnected would be refused their
 * own name - so a room this token has opened never gets it again.
 * STORM-SHED: OPENED BY A HELLO, NEVER BY THE MINT - the session says so
 * (`minter.opened(room, token)`) as its hello carries the token. A mint
 * slower than the session's TOKEN_WAIT_MS sent its room's hello without
 * one, yet the token was marked as that room's: the room's retry minted
 * again, slower again under the load, and each client minted hundreds an
 * hour while the database queued.
 *
 * SCALE2: AND ONE MINT A CONNECT, NOT ONE A SOCKET. Every socket minted
 * its own - the cell, up to three halos, the hub and the region channel,
 * three to six at once, each ~8 D1 statements and a signature - and a
 * relay deploy reconnects every player in the same second: the storm
 * that is what breaks first at five hundred players (the design notes
 * 11-Multiplayer/Scale-Arc.md). A token is now handed to every OTHER
 * room asked within TOKEN_REUSE_MS of its mint, under the same session
 * and character; sockets opening together share the one mint in flight.
 * A call that names no room is minted fresh, as before.
 *
 * IT ANSWERS `null` FOR EVERY REASON A PLAYER MIGHT HAVE NO TOKEN - no
 * session on this device, a service that is down, a rate limit, a secret
 * the service has stopped honouring. Never a throw.
 *
 * (This paragraph used to end "ACC1d D1 admits an unverified hello
 * exactly as every build before this slice did", which ACC1g made false:
 * the relay REFUSES a tokenless hello now. What a null costs today is
 * the connection - the player is told to sign in - and that is the
 * wall working, not the minter failing.)
 *
 * NAME-ADOPT: THE ANSWER CARRIES WHO THIS DEVICE IS, and it used to be
 * thrown away - the token kept, and `name`, `kind`, `title` and
 * `glyphs` dropped on the floor beside it. That is half of why a
 * player saw their character's name while everybody else saw their
 * handle. So every successful mint ADOPTS the issued identity into the
 * stored session, and hands it to `onIssued` for the live sessions.
 * The return stays the token alone: the session's contract with this
 * function is a string, and a pin holds it.
 *
 * NAME-AS: AND THE TWO NAMES ARE TWO NOW. The answer's `name` is the
 * token's - the name the ROOM reads, my character's where I chose it -
 * and `accountName` the account's own: the store keeps the account's (the
 * profile mark is the account's picture), the host is handed the room's.
 *
 * RENOWN1: `character` answers the id of the character being brought
 * online (systems/characterId.js), read at EACH mint - the service signs
 * that character's Renown into the token, and `who.level`
 * carries it back - RENOWN4: and `who.xp` the track's total, which the
 * answer carries beside the token and never in it. GUILD1c: and
 * `who.guild` the character's guild's tag, signed into the token beside
 * the level. A getter that answers nothing mints as before.
 *
 * SCALE2: the minter says WHY it answered null (`minter.lastWhy`: 'no-session', or the service's refusal word -
 * 'auth', 'rate', 'server', 'offline'...; null after a token), so a session can tell "sign in" from "try again".
 *
 * STORM-SHED: a mint that failed holds the next one off (MINT_COOL_MS, doubling to MINT_COOL_MAX_MS, jittered) - every
 * room asking meanwhile answered null at once with the failure's word, and `minter.coolMs()` how long it still holds, so
 * a session's next hello waits for it (net/online.js). A token lets it go; another sign-in is never held by this one's.
 * AUDIT SCALE II L4a: a place in the sign-in line (`queue`) holds it the line's own wait instead (lineHoldMs), and is
 * no failure in a row.
 *
 * @param {object} io
 * @param {(url: string, init: object) => Promise<any>} io.fetch
 * @param {any} io.storage  appStorage() in the app, a Map in a test
 * @param {((who: {name: string, kind: string, title: string|null, glyphs: string[], level: number|null, xp: number|null, guild?: string|null, accountName?: string, nameAs?: string, nameWhy?: string, nameWord?: string}) => void)|null} [io.onIssued]
 * @param {(() => string|null)|null} [io.character]
 * @param {(() => number)} [io.now]
 * @param {(() => number)} [io.rand]  Math.random's shape - the cooldown's jitter
 * SCALE5a: a hello the relay refused BEFORE it read the token (a busy room's hello gate - the close's reason says so, wire.js
 * BUSY_TOKEN_UNREAD) did not spend it there: the session says so (`minter.unopened(room, token)`), and that room may be
 * handed the token again within TOKEN_REUSE_MS - the retry mints nothing. A relay deploy's reconnect wave was a mint a
 * player and another a busy refusal; it is a mint a player.
 *
 * DOOR-TOKEN (FIELD BUGS the Discord: "Partied players popping in and out randomly after leaving tombs at
 * graveyard ... also partied players inside tombs are invisible for a time"): A TOKEN MINTED AHEAD OF THE DOOR. A place
 * change opens a new room, and its socket asked for its token only as it opened - a mint on the wire (seconds, for a
 * player: TOKEN-WAIT) between the door and the hello, the player invisible to the party on both sides of it. The host
 * says a place change is coming and when the next room's socket will ask (`minter.ahead(room, withinMs)` -
 * scenes/doorTokenHost.js, each door its own margin), and a mint goes then only when the token held could not open that
 * room by then: none held, spent there, or its reuse minute out within `withinMs`. AUDIT (A2): the margin was
 * one 20 s (TOKEN_AHEAD_MS) at every door, though the next socket asks within a frame or a build: a door with the held
 * token 40-60 s old minted though that token would still have opened the room - twice the mints at a 40-55 s door gap.
 * `minter.holds(room)` says whether a room would be handed one now, nothing on the wire.
 *
 * @returns {((room?: string|null) => Promise<string|null>) & { lastWhy: string|null, coolMs: () => number, opened: (room: string|null, token: string) => void, unopened: (room: string|null, token: string) => void, ahead: (room?: string|null, withinMs?: number) => boolean, holds: (room: string|null) => boolean }}
 */
export function accountTokenMinter({ fetch, storage, onIssued = null, character = null, now = () => Date.now(), rand = Math.random }) {
  /** @type {{ token: string, secret: string, character: string|null, at: number, rooms: Set<string> } | null} */
  let held = null;
  /** @type {Promise<string|null> | null} */
  let minting = null;
  /** STORM-SHED: the mints held off after a failure - one sign-in's (its secret), until `until` on now()'s clock, the
   *  failures in a row counted and the last one's word kept to answer with. */
  let cool = { secret: /** @type {string|null} */ (null), fails: 0, until: -Infinity, why: /** @type {string|null} */ (null) };
  const reuse = (/** @type {string|null} */ room, /** @type {string} */ secret, /** @type {string|null} */ named) => {
    if (!held || room == null || held.rooms.has(room) || held.secret !== secret || held.character !== named) return null;
    if (!(now() - held.at < TOKEN_REUSE_MS)) return null;
    return held.token;
  };
  /** The character the next mint names (RENOWN1) - read at each ask; a seam that throws costs the level, never the hello. */
  const namedNow = () => {
    let named = null;
    try { named = character?.() ?? null; } catch { named = null; }
    return typeof named === 'string' && named ? named : null;
  };
  /** One mint on the wire for this sign-in, shared by every room asking while it flies (`minting`), its answer held or
   *  its failure's hold set (STORM-SHED) - the one door the minter and DOOR-TOKEN's `ahead` both mint through. */
  const start = (/** @type {any} */ session, /** @type {string|null} */ named) => {
    const p = mintFresh(session, named).then((token) => {
      if (token) {
        held = { token, secret: session.secret, character: named, at: now(), rooms: new Set() };   // STORM-SHED: opened by a hello (`opened`), never by the mint
        cool = { secret: null, fails: 0, until: -Infinity, why: null };
      } else if (minter.lastWhy === 'queue') {
        // AUDIT SCALE II L4a: the line's own wait, its failures in a row left where they stood
        cool = { secret: session.secret, fails: cool.secret === session.secret ? cool.fails : 0, until: now() + lineHoldMs(lineWait, rand), why: 'queue' };
      } else {
        const fails = cool.secret === session.secret ? cool.fails + 1 : 1;
        cool = { secret: session.secret, fails, until: now() + jittered(Math.min(MINT_COOL_MAX_MS, MINT_COOL_MS * 2 ** (fails - 1)), rand), why: minter.lastWhy };
      }
      return token;
    });
    minting = p;
    const done = () => { if (minting === p) minting = null; };
    p.then(done, done);
    return p;
  };
  const minter = Object.assign(async (/** @type {string|null} */ room = null) => {
    const session = storedSession(storage);
    if (!session) { minter.lastWhy = 'no-session'; console.warn('[account] no identity token: no sign-in stored on this device'); return null; }   // TOKEN-WAIT
    const named = namedNow();
    const again = reuse(room, session.secret, named);
    if (again) { minter.lastWhy = null; return again; }
    // a mint already on the wire (the sockets of one connect open together): its token, if this room has not had it
    if (minting) {
      await minting.catch(() => null);
      const shared = reuse(room, session.secret, named);
      if (shared) { minter.lastWhy = null; return shared; }
    }
    // STORM-SHED: a failure's hold, while it runs, answers every room at once with its word - nothing on the wire
    if (cool.secret === session.secret && now() < cool.until) { minter.lastWhy = cool.why; return null; }
    return start(session, named);
  }, {
    lastWhy: /** @type {string|null} */ (null),
    /** the login queue's word when the last mint was held back by it (`position`, `etaS`, `message`), else null. */
    lastQueue: /** @type {{position: number|null, etaS: number|null, message: string}|null} */ (null),
    /** STORM-SHED: a hello carried `token` into `room` (net/online.js) - the relay spends it there, so that room is minted
     *  afresh from now on. Until a hello carries it, the room may be handed it again: a token that came after the
     *  session's wait opened nothing, and marking it spent at the mint made that room's every retry mint again. */
    opened: (/** @type {string|null} */ room, /** @type {string} */ token) => {
      if (held && room != null && held.token === token) held.rooms.add(room);
    },
    /** SCALE5a: the relay refused the hello that carried `token` into `room` before reading it (wire.js
     *  BUSY_TOKEN_UNREAD) - unspent there, so the room may be handed it again. Only the token this minter holds: an
     *  older one is past its reuse already. */
    unopened: (/** @type {string|null} */ room, /** @type {string} */ token) => {
      if (held && room != null && held.token === token) held.rooms.delete(room);
    },
    /** STORM-SHED: how long this sign-in's next mint is still held off, ms (0 for none). */
    coolMs: () => {
      const session = storedSession(storage);
      return session && cool.secret === session.secret ? Math.max(0, cool.until - now()) : 0;
    },
    /** DOOR-TOKEN: a place change is coming, into `room` when the host knows it (null: a room no token has opened yet),
     *  its socket asking within `withinMs` - a mint goes NOW when the token held could not open it by then, so the socket
     *  finds one held. Never a second mint while one flies, never through a failure's hold (STORM-SHED), never without a
     *  sign-in. True when a mint went. */
    ahead: (/** @type {string|null} */ room = null, withinMs = 0) => {
      const session = storedSession(storage);
      if (!session || minting) return false;
      if (cool.secret === session.secret && now() < cool.until) return false;
      const named = namedNow();
      const by = now() + Math.max(0, Number(withinMs) || 0);   // AUDIT A2: when its socket asks - the door's own margin
      const opens = !!held && held.secret === session.secret && held.character === named && by - held.at < TOKEN_REUSE_MS && !(room != null && held.rooms.has(room));
      if (opens) return false;
      start(session, named);
      return true;
    },
    /** DOOR-TOKEN: does this minter hold a token `room` would be handed now, nothing on the wire (the reuse law) - a
     *  session whose hello went without one asks again the moment it does (net/online.js). */
    holds: (/** @type {string|null} */ room) => {
      const session = storedSession(storage);
      return !!session && reuse(room, session.secret, namedNow()) != null;
    },
  });

  /** AUDIT SCALE II L4a: the wait the sign-in line told the last mint it held back. */
  let lineWait = /** @type {unknown} */ (null);
  /** One mint on the wire - the identity adopted, or null with `lastWhy` said. */
  async function mintFresh(/** @type {any} */ session, /** @type {string|null} */ named) {
    const answer = await mintIdentity({ fetch, base: serviceBase(storage), secret: session.secret }, named);
    lineWait = answer.ok ? null : /** @type {any} */ (answer).wait;
    // the queue's own word kept for the session's panel (net/online.js `onQueue`); null once a token comes
    minter.lastQueue = !answer.ok && answer.error === 'queue' ? (/** @type {any} */ (answer).queue ?? { position: Number.isSafeInteger(/** @type {any} */ (answer).position) ? /** @type {any} */ (answer).position : null, etaS: Number.isSafeInteger(/** @type {any} */ (answer).wait) ? /** @type {any} */ (answer).wait / 1000 : null, message: 'queue' }) : null;
    if (answer.ok) {
      const token = typeof answer.data?.token === 'string' ? answer.data.token : null;
      if (token) {
        const who = { name: answer.data.name, kind: answer.data.kind, title: answer.data.title ?? null, ts: Array.isArray(answer.data.ts) ? answer.data.ts : null, glyphs: Array.isArray(answer.data.glyphs) ? answer.data.glyphs : [], level: Number.isSafeInteger(answer.data.level) ? answer.data.level : null,   // SEAT1c: `ts` a seat title's claim
          xp: Number.isSafeInteger(answer.data.xp) && answer.data.xp >= 0 ? answer.data.xp : null,   // RENOWN4: the track's total, for the page's own bar - none from a service before acct13
          // GUILD1c: the tag my character's guild wears (null for none) - absent from a service before acct13, which says nothing
          ...('guild' in answer.data ? { guild: typeof answer.data.guild === 'string' ? answer.data.guild : null } : {}),
          // GLYPH-WEAR: the glyphs my own name leaves out - `glyphs` stays all that is true (the staff rights read it)
          ...(Array.isArray(answer.data.glyphsOff) ? { glyphsOff: answer.data.glyphsOff } : {}),   // absent for none
          // SEASON1 part two: a Season's banner ribbon under my own name (null for none) - absent from a service before acct58
          ...('ribbon' in answer.data ? { ribbon: Array.isArray(answer.data.ribbon) ? answer.data.ribbon : null } : {}),
          // LEGACY7: the house my realm character wears (null for none) - absent from a service before acct87
          ...('house' in answer.data ? { house: answer.data.house && typeof answer.data.house === 'object' ? answer.data.house : null } : {}),
          // NAME-AS: `name` above is the ROOM's - my character's unless I chose my account's - and these say the account's own,
          // the choice, and why the character's name stood aside (`nameWhy`, `nameWord`); each absent from a service
          // before acct122, whose `name` was the account's
          ...(typeof answer.data.accountName === 'string' && answer.data.accountName ? { accountName: answer.data.accountName } : {}),
          ...(answer.data.nameAs === 'account' || answer.data.nameAs === 'character' ? { nameAs: answer.data.nameAs } : {}),
          ...(typeof answer.data.nameWhy === 'string' && answer.data.nameWhy ? { nameWhy: answer.data.nameWhy, ...(typeof answer.data.nameWord === 'string' ? { nameWord: answer.data.nameWord } : {}) } : {}) };
        // AUDIT B4: into the session that asked. NAME-AS: the stored session is the ACCOUNT's picture (the profile mark's
        // name), so it keeps the account's name - the room's, which may be my character's, goes to the live sessions
        adoptIdentity(storage, { ...who, name: who.accountName ?? who.name, secret: session.secret });
        // A THROW HERE IS THE HOST'S AND IS NOT THE PLAYER'S. The token
        // is good and the connection is the thing that matters; a
        // display seam that breaks must not cost the hello its word.
        try { onIssued?.(who); } catch { /* the token still goes */ }
      }
      minter.lastWhy = token ? null : 'refused';
      return token;
    }
    // A SECRET THE SERVICE HAS STOPPED HONOURING IS NOT A SESSION, and
    // `forgetSession`'s own note says why keeping one is worse than
    // dropping it. ONLY `auth`: every other refusal is the service
    // having a bad minute, and signing a player out over a 503 or a
    // rate limit would make an outage permanent.
    if (answer.error === 'auth') forgetSession(storage);
    minter.lastWhy = answer.error ?? 'refused';
    // FIELD BUGS 29h (TOKEN-WAIT): the refusal said where a player can read it - without a token the relay refuses the
    // hello as "sign in to play online", which is all the World line can show, whatever the service's own answer was
    console.warn(`[account] no identity token: ${answer.error ?? 'refused'}${answer.status ? ` (${answer.status})` : ''}`);
    return null;
  }
  return minter;
}

/**
 * ACC4: THE BEAT, bound to this device's stored session - /v1/account/played's own door. SCALE4c: the world host knocks
 * through the tab's heartbeat now (net/heartbeat.js, /v1/heartbeat's `beat` part, credited by the same creditPlay); this
 * stands for the route, which stands for the doors that ask it alone (AUDIT SCALE B8: this said the world host hands it
 * to `startPlayClock`).
 *
 * A DEVICE WITH NO SESSION DOES NOT KNOCK, and the session is read at
 * EACH beat rather than captured: a player who signs in mid-sitting
 * starts counting at the next beat, and one who signs out stops.
 *
 * AN `auth` ANSWER IS LEFT ALONE HERE. Forgetting a dead session is the
 * minter's and the card's job, each of which can say so to the player;
 * a background counter signing somebody out with nothing on screen to
 * explain it would be a sign-out out of nowhere.
 */
export function accountPlayBeat({ fetch, storage }) {
  return async () => {
    const session = storedSession(storage);
    if (!session) return null;
    return beatPlay({ fetch, base: serviceBase(storage), secret: session.secret });
  };
}

/** INT8: a duel's result, the relay's signed receipt (net/duel/duelReceipt.js
 *  `d1`) carried by either of its fighters - `{ recorded, wins, losses }`
 *  (or `{ recorded: false, why }`). DUEL1's loser's own report retired. */
export const claimDuelReceipt = (io, receipt) => call(io, '/v1/duel/claim', { receipt });
/** DUEL1: any account's duelling record, `{ id, wins, losses }`. */
export const readDuelRecord = (io, id) => call(io, '/v1/duel/record', { id });

/**
 * DUEL1: THE DUELLING RECORD'S TWO CALLS, bound to this device's stored
 * session (read at each call, as the beat reads it). With no session
 * there is no account to claim with or to ask as: `{ ok: false, error:
 * 'no-session' }`, never a knock. INT8: a bout's receipt claimed, never
 * a loss reported.
 */
export function accountDuels({ fetch, storage }) {
  const io = () => { const s = storedSession(storage); return s ? { fetch, base: serviceBase(storage), secret: s.secret } : null; };
  return {
    claim: async (receipt) => { const i = io(); return i ? claimDuelReceipt(i, receipt) : { ok: false, error: 'no-session' }; },
    record: async (id) => { const i = io(); return i ? readDuelRecord(i, id) : { ok: false, error: 'no-session' }; },
  };
}

/** INT9: A DEATH IN THE OPEN ZONE'S DROP, taken off the realm record by the service (server-account/src/wild.js) - `body`
 *  `{ receipt, realm, room }` (the fallen's, its record's `at`), `{ receipt, room }` (the killer's, after the grace) or
 *  `{ n, realm, room }` (a death to a foe: the tab's nonce) - `room` where the remains will lie (AUDIT INT9: the order names
 *  it). Answers `{ r, order, items, kept, took, gold, wi, burnt?, realm? }`. */
export const wildFallAsk = (io, body) => call(io, '/v1/wild/fall', body);
/** NGC (the two-phase handoff - server-account/src/wild.js): the killer's collect of its piece in escrow
 *  (`{ receipt, realm }` - the room's `g1`, the killer's record's `at`), the fallen's taking it back (`{ r, realm }`), and
 *  the fallen character's pieces still held (`{ character }`). */
export const wildCollectAsk = (io, body) => call(io, '/v1/wild/collect', body);
export const wildReclaimAsk = (io, body) => call(io, '/v1/wild/reclaim', body);
export const wildEscrowsAsk = (io, body) => call(io, '/v1/wild/escrows', body);
/** INT9: the zone's calls, bound to this device's stored session (the duels' way). */
export function accountWild({ fetch, storage }) {
  const io = () => { const s = storedSession(storage); return s ? { fetch, base: serviceBase(storage), secret: s.secret } : null; };
  const on = (/** @type {(io: any, body: any) => Promise<any>} */ ask) => async (/** @type {any} */ body) => { const i = io(); return i ? ask(i, body) : { ok: false, error: 'no-session' }; };
  return { fall: on(wildFallAsk), collect: on(wildCollectAsk), reclaim: on(wildReclaimAsk), escrows: on(wildEscrowsAsk) };
}

/** WB5b: the kill receipt the relay signed for this account, carried to
 *  the service - `{ recorded, closed }`, or `{ recorded: false, why }`
 *  (`claimed`, `guest`). */
export const claimGateReceipt = (io, receipt, extra = null) => call(io, '/v1/gate/claim', { receipt, ...(extra ?? {}) });   // SEAT1b: `extra` the kill's `region` and the claiming `character`

/**
 * WB5b: THE GATES' ONE CALL, bound to this device's stored session (read
 * at each call, as the duels' are). With no session there is no account
 * to claim for: `{ ok: false, error: 'no-session' }`, never a knock - and
 * net/gate/gateClaims.js keeps the receipt for when there is one.
 */
export function accountGates({ fetch, storage }) {
  const io = () => { const s = storedSession(storage); return s ? { fetch, base: serviceBase(storage), secret: s.secret } : null; };
  return {
    claim: async (receipt, extra = null) => { const i = io(); return i ? claimGateReceipt(i, receipt, extra) : { ok: false, error: 'no-session' }; },
    /** AUDIT WB A9: the signed-in account's id - the receipts this device may offer are its alone. */
    me: () => storedSession(storage)?.id ?? null,
  };
}

/** RAID4: a town raid's receipt the relay signed for this account, carried to the service with the character that
 *  fought it - `{ recorded, defended, renown, order }`, or `{ recorded: false, why }` (`claimed`, `guest`, `day-full`). */
export const claimRaidReceipt = (io, receipt, character, name = null, cid = null) => call(io, '/v1/raid/claim', { receipt, character, name, ...(cid ? { cid } : {}) });   // AUDIT RAID R4: `cid` this device's claim of it - the thanks' key

/**
 * RAID4: THE TOWNS' ONE CALL, bound to this device's stored session (the gates' own shape). With no session there is
 * no account to claim for: `{ ok: false, error: 'no-session' }`, never a knock - and net/raid/raidClaims.js keeps the
 * receipt for when there is one.
 */
export function accountRaids({ fetch, storage }) {
  const io = () => { const s = storedSession(storage); return s ? { fetch, base: serviceBase(storage), secret: s.secret } : null; };
  return {
    claim: async (receipt, character, name = null, cid = null) => { const i = io(); return i ? claimRaidReceipt(i, receipt, character, name, cid) : { ok: false, error: 'no-session' }; },
    /** The signed-in account's id - the receipts this device may offer are its alone (AUDIT WB A9's law). */
    me: () => storedSession(storage)?.id ?? null,
  };
}

/** SERPENT1: a sea serpent's receipt the relay signed for this account, carried to the service with the character that
 *  fought it and this device's claim id (the hoard's key) - `{ recorded, slain, renown, spoils, order }` (SERPENT5: and
 *  `title`, `aura`, `titleNew`, `auraNew` - the Old Coil's grants on its first write, acct135), or
 *  `{ recorded: false, why }` (`claimed`, `guest`). */
// AUDIT 625 P4: and the embers this build's hoard mints (systems/serpent/serpentSpoils.js serpentEmbers) - the row counts what the
// claim says, so a build from before them, saying none, is counted none
export const claimSerpentReceipt = (io, receipt, character, name = null, cid = null) => call(io, '/v1/serpent/claim', { receipt, character, name, ...(cid ? { cid } : {}), stones: SERPENT_EMBERS });

/**
 * SERPENT1: THE SERPENTS' ONE CALL, bound to this device's stored session (the raids' own shape). With no session there
 * is no account to claim for: `{ ok: false, error: 'no-session' }`, never a knock - and net/serpent/serpentClaims.js keeps the
 * receipt for when there is one.
 */
export function accountSerpents({ fetch, storage }) {
  const io = () => { const s = storedSession(storage); return s ? { fetch, base: serviceBase(storage), secret: s.secret } : null; };
  return {
    claim: async (receipt, character, name = null, cid = null) => { const i = io(); return i ? claimSerpentReceipt(i, receipt, character, name, cid) : { ok: false, error: 'no-session' }; },
    me: () => storedSession(storage)?.id ?? null,
  };
}

/** REGION BOSSES B2: a region boss's receipt the relay signed for this account, carried to the service with the character
 *  that fought it - `{ recorded, slain, region, slot, renown, spoils, title, titleNew, bane, baneNew }`, or `{ recorded: false, why }`. */
export const claimRegionBossReceipt = (io, receipt, character, name = null) => call(io, '/v1/region-boss/claim', { receipt, character, name });
/** REGION BOSSES B2: the region bosses' one call, bound to this device's stored session (the serpents' shape). */
export function accountRegionBosses({ fetch, storage }) {
  const io = () => { const s = storedSession(storage); return s ? { fetch, base: serviceBase(storage), secret: s.secret } : null; };
  return {
    claim: async (receipt, character, name = null) => { const i = io(); return i ? claimRegionBossReceipt(i, receipt, character, name) : { ok: false, error: 'no-session' }; },
    me: () => storedSession(storage)?.id ?? null,
  };
}

/** SD9b: a Brass Remnant's receipt the relay signed for this account, carried to the service - `{ recorded, slot, title,
 *  aura, broken }`, or `{ recorded: false, why }` (`claimed`, `guest`). */
export const claimSdReceipt = (io, receipt) => call(io, '/v1/sd/claim', { receipt });

/**
 * SD9b: THE HOURS' ONE CALL, bound to this device's stored session (the gates' own shape). With no session there is no
 * account to claim for: `{ ok: false, error: 'no-session' }`, never a knock - and net/superDungeon/sdClaims.js keeps the receipt for
 * when there is one.
 */
export function accountSds({ fetch, storage }) {
  const io = () => { const s = storedSession(storage); return s ? { fetch, base: serviceBase(storage), secret: s.secret } : null; };
  return {
    claim: async (receipt) => { const i = io(); return i ? claimSdReceipt(i, receipt) : { ok: false, error: 'no-session' }; },
    /** The signed-in account's id - the receipts this device may offer are its alone (AUDIT WB A9's law). */
    me: () => storedSession(storage)?.id ?? null,
  };
}

/** LAMP-KEEPER II : THE LAMP'S TITLE (server-account/src/lamp.js) through the one door - `claim(poles)` the lamp-posts
 *  walked so far (LAMPS1, systems/lampPoles.js: a counted claim - the service keeps the count and lays the title at 500),
 *  `{ ok, data: { poles?, granted, why? } }`; no session is `no-session`, never a throw. */
export function accountLamp({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    // AUDIT FIVE-ASKS D3: a secret the service stopped honouring is not a session (forgetSession's law)
    claim: async (poles = 0) => { const r = await post('/v1/lamp/claim', { poles: Math.max(0, poles | 0) }); if (r?.error === 'auth') forgetSession(storage); return r; },
    account: () => storedSession(storage)?.id ?? null,   // AUDIT FIVE-ASKS D2: whose the lamp's answer is
  };
}

/**
 * ARENA4: THE ARENA (server-account/src/arena.js) through the one door - a bout's receipt the relay signed, carried here
 * by an account it names (`claim`); the boards, counted from the rows (`board` - the season's ratings, the climb, the
 * banners, the Hall of Champions, and this account's own); a banner joined or quit (`team` - 'red', 'blue' or null).
 * Every answer is `call`'s shape, waited for ACCOUNT_ACT_WAIT_MS at most; no session is `no-session`, never a throw.
 * `me()` the signed-in account's id - the receipts this device may offer are its alone (AUDIT WB A9's law).
 */
export function accountArena({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    // ARENA4b: and the character that fought it (its `name` for the track) - a won bout's Renown is that character's
    claim: (receipt, character = null, name = null) => post('/v1/arena/claim', { receipt, ...(character ? { character } : {}), ...(name ? { name } : {}) }),
    board: () => post('/v1/arena/board', {}),
    team: (banner) => post('/v1/arena/team', { banner: banner ?? null }),
    // AUDIT ARENA-LADDER: an attempt at the account's next ladder bout - its ticket, which the relay opens the bout for
    attempt: (tier, bout, room) => post('/v1/arena/attempt', { tier, bout, room }),   // AUDIT ARENA-LADDER 2: for the room it is fought in
    me: () => storedSession(storage)?.id ?? null,
  };
}

/** RENOWN1: what one of this account's characters earned online - `{ character, xp, level, credited, rose, order }`. */
export const reportRenownXp = (io, character, xp, name = null, rid = null, region = null) => call(io, '/v1/renown/xp', { character, xp, name, ...(rid ? { rid } : {}), ...(region != null ? { region } : {}) });   // AUDIT RENOWN1 DATA-4: `rid` the report's own id; SEAT1b: `region` where it was earned

/**
 * RENOWN1: THE RENOWN'S REPORT, bound to this device's stored
 * session (read at each call, as the beat reads it). With no session
 * there is no account to earn for: `{ ok: false, error: 'no-session' }`,
 * never a knock.
 */
export function accountRenown({ fetch, storage }) {
  const report = async (character, xp, name = null, rid = null, keepalive = false, region = null) => {
    const s = storedSession(storage);
    return s ? reportRenownXp({ fetch, base: serviceBase(storage), secret: s.secret, keepalive }, character, xp, name, rid, region) : { ok: false, error: 'no-session' };
  };
  return {
    report: (character, xp, name = null, rid = null, region = null) => report(character, xp, name, rid, false, region),
    /** AUDIT RENOWN1 GAME-8: the same report as the page goes - `keepalive`, so the browser finishes it after the page. */
    leave: (character, xp, name = null, rid = null, region = null) => report(character, xp, name, rid, true, region),
  };
}

/** A POST through `call` on this device's stored session - `no-session` when there is none, never a throw. The homes'
 *  and the decor's doors (HOME1, DECOR1) both speak through it. */
function sessionPost({ fetch, storage }) {
  // AUDIT 625 S4: `as` - an act asked for ONE account (a find owed to it) goes under that account's session or not at
  // all: the session is read once, and its account checked and its secret sent off that one reading, so another tab's
  // sign-in can never send it under the account signed in since (`no-session`, and the act waits for its own)
  return async (path, body, as = null) => {
    const s = storedSession(storage);
    return s && (as == null || s.id === as) ? call({ fetch, base: serviceBase(storage), secret: s.secret }, path, body) : { ok: false, error: 'no-session' };
  };
}

/**
 * HOME1: THE ONLINE HOMES (server-account/src/homes.js) through the one door - a town's homes, the caller's own, and
 * the three that change one. Every answer is `call`'s shape; no session is `no-session`, never a throw.
 */
export function accountHomes({ fetch, storage }) {
  const post = sessionPost({ fetch, storage });
  return {
    town: (mapId, character = null) => post('/v1/homes/town', { mapId, ...(character ? { character } : {}) }),   // HOME-RENT: the playing character's own tenancies
    mine: () => post('/v1/homes/mine', {}),
    claim: ({ mapId, buildingKey, region, character, price, realm = null, layout = null }) => post('/v1/homes/claim', { mapId, buildingKey, region, character, price, ...(realm ? { realm } : {}), layout: layout || null }),   // REALM P2.2b: a realm character's record pays; WD3: the layout the town stands in, always said (null: Daggerfall's - AUDIT WD3 B2)
    layouts: () => post('/v1/homes/layouts', {}),   // WD3: every town holding a home, and the layout it keeps
    release: (mapId, buildingKey, realm = null) => post('/v1/homes/release', { mapId, buildingKey, ...(realm ? { realm } : {}) }),
    entry: (mapId, buildingKey, entry) => post('/v1/homes/entry', { mapId, buildingKey, entry }),
    // HOME-RENT: a home's rooms (server-account/src/rent.js) - read at its door, offered and withdrawn by its owner, rented
    // by another player's realm character on its record, and the rent collected by the owner on theirs
    rooms: (mapId, buildingKey, character = null) => post('/v1/homes/rooms', { mapId, buildingKey, ...(character ? { character } : {}) }),   // the character: whose tenancy is `yours`
    offerRoom: ({ mapId, buildingKey, character, room, anchor, price }) => post('/v1/homes/rooms/offer', { mapId, buildingKey, character, room, anchor, price }),
    withdrawRoom: ({ mapId, buildingKey, character, room }) => post('/v1/homes/rooms/withdraw', { mapId, buildingKey, character, room }),
    rentRoom: ({ mapId, buildingKey, character, room, days, price, realm = null }) => post('/v1/homes/rooms/rent', { mapId, buildingKey, character, room, days, price, ...(realm ? { realm } : {}) }),
    collectRent: ({ mapId, buildingKey, character, realm = null }) => post('/v1/homes/rooms/collect', { mapId, buildingKey, character, ...(realm ? { realm } : {}) }),
    // HOME-LOOK: how a home looks outside, painted by its owner (null: the town's own)
    look: ({ mapId, buildingKey, character, look = null }) => post('/v1/homes/look', { mapId, buildingKey, character, look }),
    // HOME-VOTE: this account's word on another's home - up (1), down (-1), or taken back (0)
    vote: ({ mapId, buildingKey, vote, owner }) => post('/v1/homes/vote', { mapId, buildingKey, vote, owner }),   // AUDIT HOME-VOTE II A4: the owner the door read
    // ARENA4b: a home the arena displaced, moved to the house this client picked (its record named when the pieces' refund
    // comes onto it); the moves this character has not read; and one read
    arenaMove: ({ mapId, from, to, character, realm = null }) => post('/v1/homes/arena-move', { mapId, from, to, character, ...(realm ? { realm } : {}) }),
    arenaMoves: (character) => post('/v1/homes/arena-moves', { character }),
    arenaSeen: (mapId, from) => post('/v1/homes/arena-seen', { mapId, from }),
    // FIELD BUGS KNIGHT-HOUSE: the building a deed the realm gave names (a Knightly Order's house), held off the
    // character's record from anyone else's claim; and that hold given up as the deed sells at the bank
    deed: ({ mapId, buildingKey, region, character, layout = null }) => post('/v1/homes/deed', { mapId, buildingKey, region, character, layout: layout || null }),
    releaseDeed: (mapId, buildingKey) => post('/v1/homes/release', { mapId, buildingKey, deed: true }),
    // PERMADEATH-HOUSES: a fallen member's home (`from`, their tombstoned realm character) taken up by the living realm
    // character of their line who carries it on (`character`) - server-account/src/homes.js inheritHome
    inherit: ({ mapId, buildingKey, character, from }) => post('/v1/homes/inherit', { mapId, buildingKey, character, from }),
  };
}

/** AUDIT DECOR-SHELL 2: how long an online home's list is waited for before it is given up. */
export const DECOR_LIST_WAIT_MS = 10_000;

/**
 * DECOR1: AN ONLINE HOME'S DECOR (server-account/src/decor.js) through the one door - the pieces standing in a home,
 * and the three writes, one piece each, that change them. Every answer is `call`'s shape; no session is `no-session`,
 * never a throw. AUDIT DECOR-SHELL 2: the list is waited for `listWaitMs` at most - a request that stalled held the
 * room's decorator shut for the whole visit (the host opens it on the list's answer); given up, it is aborted and
 * answered 'offline', as a request that never reached the service is, and the host asks again.
 */
export function accountDecor({ fetch, storage, listWaitMs = DECOR_LIST_WAIT_MS }) {
  const post = sessionPost({ fetch, storage });
  const waited = waitedPost({ fetch, storage }, listWaitMs);
  return {
    list: (mapId, buildingKey, seat = false) => waited('/v1/homes/decor', { mapId, buildingKey, ...(seat ? { seat: true } : {}) }),   // SEAT-HALL: a palace's Charter Room
    place: ({ mapId, buildingKey, character, piece, realm = null, yard = false, seat = false }) => post('/v1/homes/decor/place', { mapId, buildingKey, character, piece, ...(realm ? { realm } : {}), ...(yard ? { yard: true } : {}), ...(seat ? { seat: true } : {}) }),   // REALM P2.2b: and its gold on the record; HOME-YARD: outside
    yards: (mapId) => waited('/v1/homes/yards', { mapId }),   // HOME-YARD: every yard of a town
    move: ({ mapId, buildingKey, character, id, place, realm = null, seat = false }) => post('/v1/homes/decor/move', { mapId, buildingKey, character, id, place, ...(realm ? { realm } : {}), ...(seat ? { seat: true } : {}) }),
    remove: ({ mapId, buildingKey, character, id, realm = null, seat = false }) => post('/v1/homes/decor/remove', { mapId, buildingKey, character, id, ...(realm ? { realm } : {}), ...(seat ? { seat: true } : {}) }),
    // BASE-HIDE: the room's own furniture taken out - the whole list, written by the owner
    hidden: ({ mapId, buildingKey, character, keys }) => post('/v1/homes/decor/hidden', { mapId, buildingKey, character, keys }),
  };
}

/**
 * GUILD1: THE GUILDS (server-account/src/guilds.js) through the one door - the character's guild, the account's
 * invitations, and every change to one. Every answer is `call`'s shape; no session is `no-session`, never a throw.
 */
export function accountGuilds({ fetch, storage }) {
  const post = sessionPost({ fetch, storage });
  return {
    mine: (character) => post('/v1/guilds/mine', { character }),
    invites: () => post('/v1/guilds/invites', {}),
    found: ({ character, name, tag, realm = null, region = null }) => post('/v1/guilds/found', { character, name, tag, ...(realm ? { realm, region } : {}) }),   // REALM P2.2: a realm character's record pays
    invite: (character, handle) => post('/v1/guilds/invite', { character, handle }),
    answer: ({ character, guild, accept }) => post('/v1/guilds/answer', { character, guild, accept }),
    leave: (character) => post('/v1/guilds/leave', { character }),
    remove: (character, member) => post('/v1/guilds/remove', { character, member }),
    rank: (character, member, rank) => post('/v1/guilds/rank', { character, member, rank }),
    ranks: (character, ranks) => post('/v1/guilds/ranks', { character, ranks }),
    deposit: (character, gold, realm = null, region = null) => post('/v1/guilds/deposit', { character, gold, ...(realm ? { realm, region } : {}) }),   // REALM P2.2
    // GUILD-LETTER (FIELD BUGS): `letter`, the record takes it as a letter of credit - the pack cannot carry it
    withdraw: (character, gold, realm = null, letter = false) => post('/v1/guilds/withdraw', { character, gold, ...(realm ? { realm, letter: letter === true } : {}) }),
    handOver: (character, member) => post('/v1/guilds/handover', { character, member }),
    disband: (character) => post('/v1/guilds/disband', { character }),
    // GUILD1d (Seats-Arc 8): the hall bought and sold from the treasury, who may walk in, and the heraldry (`rid`: a change
    // after the first burns Drakes, and a change asked twice is one line)
    // AUDIT PRE-MERGE 1003 WD1: a hall is a home - the layout its town stands in, always said (null: Daggerfall's), as a claim
    hallBuy: ({ character, mapId, buildingKey, region, price, layout = null }) => post('/v1/guilds/hall/buy', { character, mapId, buildingKey, region, price, layout: layout || null }),
    hallSell: (character) => post('/v1/guilds/hall/sell', { character }),
    hallEntry: (character, entry) => post('/v1/guilds/hall/entry', { character, entry }),
    heraldry: (character, heraldry, rid = null) => post('/v1/guilds/heraldry', { character, heraldry, ...(rid ? { rid } : {}) }),
    // GUILD2: a new name for a price; the vault - read, a piece put in and taken
    // out on the realm record where it stands (`realm`), the guildmaster's grants
    rename: (character, name, tag) => post('/v1/guilds/rename', { character, ...(name ? { name } : {}), ...(tag ? { tag } : {}) }),
    vault: (character) => post('/v1/guilds/vault', { character }),
    vaultPut: ({ character, realm, pick, item, count }) => post('/v1/guilds/vault/put', { character, realm, pick, item, count }),
    vaultTake: ({ character, realm, slot, count = null, at = null }) => post('/v1/guilds/vault/take', { character, realm, slot, ...(count == null ? {} : { count }), ...(at == null ? {} : { at }) }),
    vaultGrant: (character, member, level, limit = null) => post('/v1/guilds/vault/grant', { character, member, level, limit }),   // AUDIT2 GUILD2 S6: none named - the law's ten
  };
}

/** AUDIT 28 M6 / N6: how long one Marks or Notice Board request is waited for before it is given up as `offline` - a
 *  line that stayed open with nothing coming back held the Bank's counting box (and a board's read) until the browser
 *  gave up, minutes a try. Given up, the act is asked again with the SAME request id, or kept. */
export const ACCOUNT_ACT_WAIT_MS = 15_000;
/** A session POST that gives up after `ms` (AbortSignal.timeout - an abort is `call`'s `offline`). */
function waitedPost({ fetch, storage }, ms) {
  const wait = () => (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(ms) : undefined);
  return sessionPost({ fetch: (url, init) => fetch(url, { ...init, signal: wait() }), storage });
}

/**
 * MARKS1: MARKS (server-account/src/marks.js) through the one door - the balance, the Bank's exchange (Marks for gold,
 * never the other way), a guild's Marks treasury, the developers' report and (SILVER-FINDS) a loot find. Every act
 * carries its own request id, so an answer lost and asked again is answered again, never charged twice. Every answer is
 * `call`'s shape; each is waited for ACCOUNT_ACT_WAIT_MS at most. `account()` is the account this device is signed in as (AUDIT 28 M2: a kept sale is
 * asked again only under the account that made it).
 */
export function accountMarks({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    account: () => storedSession(storage)?.id ?? null,
    balance: () => post('/v1/marks/balance', {}),
    exchange: (marks, rid) => post('/v1/marks/exchange', { marks, rid }),
    guildDeposit: (character, marks, rid) => post('/v1/marks/guild/deposit', { character, marks, rid }),
    guildWithdraw: (character, marks, rid) => post('/v1/marks/guild/withdraw', { character, marks, rid }),
    report: () => post('/v1/marks/report', {}),
    find: (kind, rid, account = null) => post('/v1/marks/find', { kind, rid }, account),   // SILVER-FINDS: a loot find the device rolled - AUDIT 625 S4: under the account it was found by
  };
}

/**
 * CHAP1: THE ROLL (server-account/src/npcRoll.js) through the one door - a realm character's standing with Daggerfall's
 * guilds read (and seeded, the first time), and what moved claimed, each under the playing tab's lease. Every answer is
 * `call`'s shape; each is waited for ACCOUNT_ACT_WAIT_MS at most.
 */
export function accountRoll({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  // AUDIT CHAP C1/T1: no claim as the page goes - the realm session gives its lease up first and the service clears it,
  // so one never landed; what was not claimed rides the save to the next page (net/npcRollTracker.js)
  return {
    read: (character, lease, seed = null) => post('/v1/chapters/roll', { character, lease, ...(seed ? { seed } : {}) }),
    claim: (character, lease, rid, deltas, members) => post('/v1/chapters/claim', { character, lease, rid, deltas, members }),
    /** CHAP2a: the town this client stands in, its guild halls read off its own buildings (npcHallBook.js) */
    witness: (hall) => post('/v1/chapters/witness', { hall }),
    /** AUDIT CHAP2 E1: a developer's - a region's towns and the audit list, and a false town struck */
    halls: (region) => post('/v1/chapters/halls', { region }),
    strike: (key) => post('/v1/chapters/strike', { key }),
    /** CHAP3b: the chapter sheet - every chapter's Strength and band (the halls' prices read it, CHAP3c) */
    list: () => post('/v1/chapters/list', {}),
    /** CHAP4d: a chapter's Master names its Focus this week; and a region's Chronicle of its chapters' seats */
    focus: (character, faction, region, focus) => post('/v1/chapters/focus', { character, faction, region, focus }),
    history: (region) => post('/v1/chapters/history', { region }),
    /** CHAP6b: a member backs a side of its chapter's Schism, or names a candidate of its Succession (CHAP6c's board) */
    back: (character, faction, region, side) => post('/v1/chapters/back', { character, faction, region, side }),
    /** CHAP7a: a guild's guildmaster bids its treasury's silver for a chapter's patronage in the Season after (CHAP7b's board) */
    patron: (character, faction, region, marks, rid) => post('/v1/chapters/patron', { character, faction, region, marks, rid }),
  };
}

/**
 * NOTICE1: THE NOTICE BOARD (server-account/src/board.js) through the one door - a town's board read, a note pinned
 * (with its own request id, so a pin asked again is the note it made), taken down and reported; a moderator's remove
 * and restore; a developer's notice. Every answer is `call`'s shape.
 */
export function accountBoard({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);   // AUDIT 28 N6: a read or a pin that hangs is given up, never wedged
  return {
    read: (map) => post('/v1/board/read', { map }),
    pin: ({ map, subject, body, days, button = null, character = null }, rid) => post('/v1/board/pin', { map, subject, body, days, button, character, rid }),
    takeDown: (id) => post('/v1/board/take-down', { id }),
    report: (id) => post('/v1/board/report', { id }),
    modRemove: (id) => post('/v1/board/mod/remove', { id }),
    modRestore: (id) => post('/v1/board/mod/restore', { id }),
    notice: ({ subject, body, days }, rid) => post('/v1/board/notice', { subject, body, days, rid }),
    noticeRemove: (id) => post('/v1/board/notice/remove', { id }),
    // GUILD1e: the guild's own board - its members', named by the character (server-account/src/guildBoard.js)
    guildRead: (character) => post('/v1/guilds/board', { character }),
    guildPin: ({ character, subject, body, days }, rid) => post('/v1/guilds/board/pin', { character, subject, body, days, rid }),
    guildTakeDown: (character, id) => post('/v1/guilds/board/take-down', { character, id }),
  };
}

/** SEAT1a: THE SEATS' REGISTRY (server-account/src/townSeats.js) through the one door - the seats the witnesses confirmed,
 *  a seat this client stands in reported, and a developer's strike (VOID: and a moderator's void of a battle). Each waited
 *  for ACCOUNT_ACT_WAIT_MS at most. */
export function accountSeats({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    /** SEAT1b: the account this device is signed in as - the Watch's receipts it may claim are its alone. */
    me: () => storedSession(storage)?.id ?? null,
    list: () => post('/v1/seats/list', {}),
    witness: (seat) => post('/v1/seats/witness', { seat }),
    strike: (key) => post('/v1/seats/strike', { key }),
    voidSiege: (key) => post('/v1/seats/siege/void', { key }),   // VOID (Seats-Arc 18): a moderator's `/siege void <key>`
    // SEAT1b: influence - the standings at a seat (with the reader's own guild), a pledge set or taken down, the Watch's
    // receipts claimed, Tribute paid under its own request id
    standings: (key, character) => post('/v1/seats/standings', { key, character }),
    records: (key) => post('/v1/seats/records', { key }),   // SEASON1 part three: a seat's Hall of Records
    pledge: (character, key, region = null) => post('/v1/seats/pledge', { character, key, ...(region != null ? { region } : {}) }),
    watch: (character, receipts) => post('/v1/seats/watch', { character, receipts }),
    tribute: (character, key, marks, rid) => post('/v1/seats/tribute', { character, key, marks, rid }),
    relinquish: (character, key) => post('/v1/seats/relinquish', { character, key }),   // SEAT1c
    // SEAT1d: the holder's levers at its board - the Tithe, the coming week's Edict (null takes it back); a Bounty's camp
    tithe: (character, key, pct) => post('/v1/seats/tithe', { character, key, pct }),
    edict: (character, key, edict, setAside = 0) => post('/v1/seats/edict', { character, key, edict, ...(edict === 'bounty' ? { setAside } : {}) }),
    bounty: (character, site, region) => post('/v1/seats/bounty', { character, site, region }),
    // SEAT2a: the battles' week - the holder's window; a side signed and unsigned; a Sellsword hired and withdrawn
    window: (character, key, day, hour) => post('/v1/seats/window', { character, key, day, hour }),
    sign: (character, key) => post('/v1/seats/siege/sign', { character, key }),
    unsign: (key) => post('/v1/seats/siege/unsign', { key }),
    hire: (character, key, handle, fee = 0) => post('/v1/seats/siege/hire', { character, key, handle, fee }),
    withdrawHire: (character, key, handle) => post('/v1/seats/siege/withdraw', { character, key, handle }),
    // SEAT2a part three: a battle's pass (the field this game derived from the town); a fighter's receipt claimed
    pass: (key, field) => post('/v1/seats/siege/pass', { key, ...(field ? { field } : {}) }),
    claimSiege: (receipt, character) => post('/v1/seats/siege/claim', { receipt, character }),
    // CROWN1 part two: a Royal Tourney's pass (a contender's ring, or a spectator's); a bout's receipt claimed
    royalPass: (key, field, watch) => post('/v1/seats/royal/pass', { key, ...(field ? { field } : {}), ...(watch ? { watch: true } : {}) }),
    claimRoyal: (receipt) => post('/v1/seats/royal/claim', { receipt }),
    // CROWN2: fealty offered (`as` 'vassal' or 'liege'), accepted, broken or withdrawn; a Pact offered or signed, broken
    // SEAT2b: a seat's works read; a project begun (`port`: DFU names the town a port - a Harbour's ask)
    forts: (key) => post('/v1/seats/forts', { key }),
    fortFund: (character, key, work, rid, port = false) => post('/v1/seats/fort/fund', { character, key, work, rid, ...(port ? { port: true } : {}) }),
    fealty: (character, tag, as) => post('/v1/seats/fealty', { character, tag, as }),
    fealtyAccept: (character, tag) => post('/v1/seats/fealty/accept', { character, tag }),
    fealtyBreak: (character, tag) => post('/v1/seats/fealty/break', { character, ...(tag ? { tag } : {}) }),
    pact: (character, tag) => post('/v1/seats/pact', { character, tag }),
    pactBreak: (character, tag) => post('/v1/seats/pact/break', { character, tag }),
    // SEASON1 part two: an Orc Raid's camp cleared
    orcCamp: (character, site, region) => post('/v1/seats/orc-camp', { character, site, region }),
  };
}

/**
 * PROF1: THE PROFESSIONS (server-account/src/professions.js) through the one door - a character's state, its streamed
 * pixels' states, a harvest, a specialisation, a withdrawal to the pack, a region's Court writs and a delivery. Every
 * act carries its own request id, so an answer lost and asked again is answered again, never credited twice. Every
 * answer is `call`'s shape; each is waited for ACCOUNT_ACT_WAIT_MS at most. `account()` - the account this device is
 * signed in as (a kept act is asked again only under the account that made it).
 */
/** CRAFT-C2b: the word a craft body carries to ask the C2 route (net/craft/acts.js CRAFT_ASK_V says it for the law's side -
 *  one literal each end, pinned equal by test; the client does not import the act bodies for a word). */
export const CRAFT_ASK_V = 'c2';
export function accountProf({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);   // every ask given up after the wait, never wedged (AUDIT 28 M6's law)
  return {
    account: () => storedSession(storage)?.id ?? null,
    state: (character) => post('/v1/prof/state', { character }),
    pixels: (character, pixels, dungeons = []) => post('/v1/prof/pixels', { character, pixels, dungeons }),   // PROF2: the dungeon stood in
    harvest: (req) => post('/v1/prof/harvest', req),
    spec: (character, profession, rank, spec, from, rid) => post('/v1/prof/spec', { character, profession, rank, spec, from, rid }),   // AUDIT 29 A15: `from`, the choice the client saw standing
    // BAG1: `carry` - the units counted as carried, into the bag or the pack - with what the client holds of it (`held`)
    // AUDIT BAG1 B2: and `seen`, the count as the client last heard it - the service cuts to `held` only against its own
    withdraw: (character, material, qty, rid, carry = null) => post('/v1/stores/withdraw', { character, material, qty, rid, ...(carry ? { carry: true, held: carry.held, ...(carry.seen == null ? {} : { seen: carry.seen }) } : {}) }),
    deposit: (character, material, qty, held, order, rid, seen = null) => post('/v1/stores/deposit', { character, material, qty, held, order, rid, ...(seen == null ? {} : { seen }) }),   // BAG1: carried units into the Stores
    smelt: (character, recipe, count, rid, clean = false) => post('/v1/prof/smelt', { character, recipe, count, rid, ...(clean === true ? { clean: true } : {}) }),   // PROF2: the forge; PROF11: the mason's bench, `clean` the chisel's report
    craft: (character, recipe, clean, name, rid, heartwood = false, dye = null, seat = null, cracked = false) => post('/v1/prof/craft', { character, recipe, clean, name, rid, heartwood, ...(dye == null ? {} : { dye }), ...(seat == null ? {} : { seat }), ...(cracked === true ? { cracked: true } : {}) }),
    // CRAFT-C2b (S32): THE C2 CRAFT under the word `v` - a pattern id with its fill of graded keys (or a legacy id, its default
    // fill), the station record it stands at (a built one's id, or `hand` / `hearth`), the machine's claim (`precision` a unit
    // or the heat state, `finish` the word), the maker's name and the town's seat; the service re-derives the assembly and rolls
    // the work (server-account/src/craft.js craftWithFill). Answers the decision with the pieces, `{ ok: false, cold }`,
    // `{ ok: false, burned, lost, slag }` or a refusal with its `short` / `slot`.
    craftFill: (character, { recipe, fill = null, station = null, precision = null, finish = null, name = null, seat = null, rid }) =>
      post('/v1/prof/craft', { v: CRAFT_ASK_V, character, recipe, rid, ...(fill == null ? {} : { fill }), ...(station == null ? {} : { station }), ...(precision == null ? {} : { precision }), ...(finish == null ? {} : { finish }), ...(name == null ? {} : { name }), ...(seat == null ? {} : { seat }) }),
    // CRAFT-C2b: the stations - what stands at `where` (or this account's, `mine`), one built of the Stores' graded units at a fee
    // and a place, a spent one rebuilt by its owner, a use taken (the fee to the owner's escrow), the owner's fee set, the escrow read
    stations: {
      list: (character, where = null, mine = false) => post('/v1/stations/list', { character, ...(where == null ? {} : { where }), ...(mine === true ? { mine: true } : {}) }),
      build: (character, station, fee, where, rid) => post('/v1/stations/build', { character, station, fee, rid, ...(where == null ? {} : { where }) }),
      rebuild: (character, sid, rid) => post('/v1/stations/rebuild', { character, sid, rid }),
      use: (character, sid, rid) => post('/v1/stations/use', { character, sid, rid }),
      fee: (character, sid, fee, rid) => post('/v1/stations/fee', { character, sid, fee, rid }),
      ledger: (character) => post('/v1/stations/ledger', { character }),
    },
    // CRAFT-C5 (CRAFTING-DESIGN.md "Recipe books"): the books - one bound at the bench of paper and leather (the client mints the
    // item off the answer), a page re-used (the service re-fills from the Stores and runs the C2 craft: craft.js bookUse, the
    // answer craftFill's with `page` and `substituted`), a page copied into another book at the pattern's paper (the client
    // writes the page off the answer). The page rides whole: the service keeps none - the book in hand is the proof
    books: {
      bind: (character, tier, rid) => post('/v1/books/bind', { character, tier, rid }),
      use: (character, { page, station = null, precision = null, finish = null, name = null, seat = null, rid }) =>
        post('/v1/books/use', { character, page, rid, ...(station == null ? {} : { station }), ...(precision == null ? {} : { precision }), ...(finish == null ? {} : { finish }), ...(name == null ? {} : { name }), ...(seat == null ? {} : { seat }) }),
      copy: (character, page, rid) => post('/v1/books/copy', { character, page, rid }),
    },   // SEAT2b part two: `seat` the held town the station stands in   // PROF3: the anvil - `clean` the act's report, `name` the maker's mark; PROF4: the workbench, `heartwood` for a plank; PROF7: the loom, a garment's `dye`; PROF10: the jeweller's bench, `cracked` a Lapidary's Siege-cracked Gem for the gem
    stock: (character, material, qty, rid) => post('/v1/prof/stock', { character, material, qty, rid }),   // PROF3: the smith's stock
    brew: (character, potion, keys, rid, seat = null, clean = false) => post('/v1/prof/brew', { character, potion, keys, rid, ...(seat == null ? {} : { seat }), ...(clean === true ? { clean: true } : {}) }),   // PROF12: the alchemy station's brew - `keys` the cauldron as the Stores hold it, `seat` the held town it stands in
    temper: (character, recipe, quality, provenance, rid) => post('/v1/prof/temper', { character, recipe, quality, rid, ...(provenance ? { provenance } : {}) }),   // CRAFT4: a piece a quality step better
    reforge: (character, tier, rid) => post('/v1/prof/reforge', { character, tier, rid }),   // CRAFT4: an Enchanter's Reforge for Arcane Essence - the seed its line is rolled with
    disenchant: (character, provenance, rid, realm = null) => post('/v1/prof/disenchant', { character, provenance, rid, ...(realm ? { realm } : {}) }),   // PROF12: a crafted piece into Arcane Essence; AUDIT PROF-541 B2: a realm character's record where it stands
    // CRAFT-C4 (CRAFTING-DESIGN.md 6, S52): the sink - a station repair (the piece's fields ride; a crafter's by provenance too)
    // mended to the maximum the SERVICE computes, one grade-below unit of the hit slot charged; a salvage, the piece gone and
    // its slots' units credited to the Stores (a fixed-tier record's prestige essence beside them)
    repair: (character, item, rid, station = null, provenance = null) => post('/v1/prof/repair', { character, item, rid, ...(station == null ? {} : { station }), ...(provenance == null ? {} : { provenance }) }),
    salvage: (character, item, rid, provenance = null) => post('/v1/prof/salvage', { character, item, rid, ...(provenance == null ? {} : { provenance }) }),
    writs: (character, region) => post('/v1/writs/list', { character, region }),
    deliver: (character, id, rid) => post('/v1/writs/deliver', { character, id, rid }),
    motherlodes: (character) => post('/v1/prof/motherlodes', { character }),   // PROF2b: today's three (a strike rides `harvest`)
  };
}

/** FOG OF WAR: THE EXPLORED MAP'S DOOR (server-account: an `explored` module the service does not carry yet - the
 *  S-rows in review/PROGRAM-2026-11-23/L4-6-report.md) - a character's seen pixels read, this device's unioned in (the
 *  service answers the union), and a region's first full explore claimed for its Renown (`rid` the ask's own id, so an
 *  answer lost and asked again is paid once). Every answer is `call`'s shape; each waited ACCOUNT_ACT_WAIT_MS at most. */
export function accountExplored({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    account: () => storedSession(storage)?.id ?? null,
    state: (character) => post('/v1/explored/state', { character }),
    union: (character, visited, revealed) => post('/v1/explored/union', { character, visited, revealed }),
    complete: (character, region, rid) => post('/v1/explored/complete', { character, region, rid }),
  };
}

/** FIRM1: THE FIRMAMENT'S DOOR (server-account/src/firmament.js) - a character's tree and purses read, and the whole tree
 *  it wants asked under its own id. Every answer is `call`'s shape; each is waited for ACCOUNT_ACT_WAIT_MS at most. */
export function accountFirmament({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    account: () => storedSession(storage)?.id ?? null,
    state: (character) => post('/v1/firmament/state', { character }),
    set: (character, tree, rid) => post('/v1/firmament/set', { character, tree, rid }),
    respec: (character, rid, realm = null, region = null) => post('/v1/firmament/respec', { character, rid, ...(realm ? { realm } : {}), ...(Number.isSafeInteger(region) ? { region } : {}) }),   // the whole sky back for gold
  };
}

/** PROF5: the market's door (server-account/src/market.js) - the Market tab's views and every act, each with the
 *  board's region and the hubs this client derived (the courier's road, witnessed - PROF0 26). */
export function accountMarket({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    account: () => storedSession(storage)?.id ?? null,
    read: (req) => post('/v1/market/read', req),
    list: (req) => post('/v1/market/list', req),
    buy: (req) => post('/v1/market/buy', req),
    cancel: (character, listing, rid) => post('/v1/market/cancel', { character, listing, rid }),
    order: (req) => post('/v1/market/order', req),
    fill: (req) => post('/v1/market/fill', req),
    unorder: (order, rid) => post('/v1/market/unorder', { order, rid }),
    // MARKET-ANY: a piece from a pack goes into the record - where it stands (`realm`) with it
    // HOME-VENDOR: a home's trader's stock, and the region's traders
    vendor: (vendor) => post('/v1/market/vendor', { vendor }),
    vendors: (region, character = null) => post('/v1/market/vendors', { region, ...(character ? { character } : {}) }),   // HOME-VENDOR: each house's door, for this character
    myVendors: (character) => post('/v1/market/myvendors', { character }),
    collect: (character, delivery, rid, realm = null) => post('/v1/market/collect', { character, delivery, rid, ...(realm ? { realm } : {}) }),
    report: (listing) => post('/v1/market/report', { listing }),
    remove: (listing) => post('/v1/market/remove', { listing }),
    // PROF5b: an auction posted (a Masterwork at its opening bid), and a bid on one
    auction: (req) => post('/v1/market/auction', req),
    bid: (req) => post('/v1/market/bid', req),
    // GOLD-MARKET: a realm character's gold its sales hold, collected into its record (`{ character, realm, region }`)
    gold: (req) => post('/v1/market/gold', req),
  };
}

/** CARDS6: a card table's stakes' door (server-account/src/cards.js) - a realm character's buy-in held against the
 *  service's order, and the relay's cash-out receipt paid back into its record. */
export function accountCards({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    stake: (req) => post('/v1/cards/stake', req),
    cashout: (req) => post('/v1/cards/cashout', req),
  };
}

/** CARDS10: ILIAC HAND'S DOOR (server-account/src/iliac.js) - a ranked seat's deck vouched for (`deck`: `{ character,
 *  realm, deck }` - the service's order the relay seats it ranked on), a ranked game's receipt the relay signed, carried
 *  here by an account it names (`claim`), and the season board (`board`). Every answer is `call`'s shape. */
export function accountIliac({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    deck: (req) => post('/v1/cards/deck', req),
    claim: (receipt) => post('/v1/iliac/claim', { receipt }),
    board: () => post('/v1/iliac/board', {}),
    me: () => storedSession(storage)?.id ?? null,
    guest: () => storedSession(storage)?.kind === 'guest',   // AUDIT CARDS-6 E14: a guest's account plays no ranked game (iliac.js deckOrderOf)
  };
}

/** KG6: THE KING'S GAMBIT'S SEASON - its rated results carried to the
 *  service (server-account/src/gambit.js claimGambit) and its board read (gambitBoardOf). */
export function accountGambit({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    claim: (receipt) => post('/v1/gambit/claim', { receipt }),
    board: () => post('/v1/gambit/board', {}),
    me: () => storedSession(storage)?.id ?? null,
  };
}

/** AUDIT CARDS-6 D8/E14: ILIAC HAND'S REFUSALS, IN ITS OWN WORDS. The deck order's and the claim's words are shared with
 *  other doors - the gold tables' (`cards-realm`, `cards-closed`), a backup's (`no-data`), the gate's (`receipt`,
 *  `not-yours`) - whose sentences in REFUSALS name a card table for gold, its stakes, a backup and a gate's receipt; and
 *  the vouch said "The realm could not vouch for that deck." over every one of them, a guest's and the service's without
 *  its key alike. A word not here is REFUSALS' own (iliacRefusalText). */
export const ILIAC_REFUSALS = Object.freeze({
  // L10N4: REFUSALS' own words read when said, never copied at load (they are the player's language's)
  get 'ranked-needs-account'() { return REFUSALS['ranked-needs-account']; },
  'cards-realm': 'Ranked games are a realm character\'s - its cards are the ones the realm keeps.',
  'cards-closed': 'The realm is not vouching for decks right now. Try again later.',
  get 'bad-deck'() { return REFUSALS['bad-deck']; },
  get 'deck-short'() { return REFUSALS['deck-short']; },
  'no-data': 'The realm could not read this character\'s record. Save, then try again.',
  receipt: 'That game\'s result was not signed by the table, or it has run out.',
  'not-yours': 'That game\'s result names another account.',
  offline: 'The realm is not answering - try again.',
  busy: 'The realm is settling something else - try again in a moment.',
});
/** The sentence for an Iliac Hand refusal - `deck-short` with the card it lacks, by name (D7: the service names it). */
export function iliacRefusalText(error, card = null) {
  const said = ILIAC_REFUSALS[error] ?? accountRefusalText(error);
  if (error !== 'deck-short' || typeof card !== 'string' || !card) return said;
  return `${said.replace(/\.$/, '')} (${cardById(card)?.name ?? card}).`;
}

/** PROF6: the writs' door beside the Court's (server-account/src/writs.js) - a guild writ posted, supplied, withdrawn,
 *  the Officers' budget; a commission posted, fulfilled, cancelled, declined; the guild Stores read and moved. */
export function accountWrits({ fetch, storage, waitMs = ACCOUNT_ACT_WAIT_MS }) {
  const post = waitedPost({ fetch, storage }, waitMs);
  return {
    account: () => storedSession(storage)?.id ?? null,
    post: (req) => post('/v1/writs/post', req),
    supply: (req) => post('/v1/writs/supply', req),
    withdraw: (req) => post('/v1/writs/withdraw', req),
    budget: (req) => post('/v1/writs/budget', req),
    commission: (req) => post('/v1/writs/commission', req),
    fulfil: (req) => post('/v1/writs/fulfil', req),
    cancel: (commission, rid) => post('/v1/writs/cancel', { commission, rid }),
    decline: (commission, rid) => post('/v1/writs/decline', { commission, rid }),
    stores: (character) => post('/v1/stores/guild', { character }),
    deposit: (req) => post('/v1/stores/guild-deposit', req),
    withdrawStores: (req) => post('/v1/stores/guild-withdraw', req),
    contract: (req) => post('/v1/writs/contract', req),   // SILVER-WAYS: a guild contract posted, and withdrawn
    withdrawContract: (req) => post('/v1/writs/contract-withdraw', req),
  };
}

/** The service this device talks to. Overridable the same way the
 *  relay is, so a test deployment can be pointed at without a build. */
export function serviceBase(storage) { return accountBase(storage); }

// plain http only on this machine (a dev stack): anywhere else the bearer would cross the network in the clear
export const LOOPBACK_HOST_RE = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
const STORED_BASE_RE = new RegExp(`^(https://\\S+|http://${LOOPBACK_HOST_RE.source.slice(1, -1)}(/\\S*)?)$`);
/** @param {string} v */
export const storedBaseOk = (v) => STORED_BASE_RE.test(v);
const storedBaseOf = (/** @type {any} */ storage, /** @type {string} */ key) => {
  try { const v = storage?.getItem?.(key); return typeof v === 'string' && STORED_BASE_RE.test(v) ? dialable(v.replace(/\/+$/, '')) : null; } catch { return null; }
};

/** Every `/v1/*` call - these doors and the Go page's - goes to one service: the device's own, the build's, the box's.
 *  @param {any} [storage] */
export function accountBase(storage = null) {
  if (storage) migrateLegacyIdentity(storage);   // UPSTREAM-SPLIT: a TUO service stored under the old key is carried over first
  return viaShell(storedBaseOf(storage, SERVICE_KEY) ?? storedBaseOf(storage, GO_LEGACY_ACCOUNT_URL_KEY)
    ?? (builtAccountBase() || (backupOpen() ? DEFAULT_ACCOUNT_SERVICE : DEFAULT_ACCOUNT_URL)));
}
