// @ts-check
// MOD PAGE M4 (backend-go/docs/MOD-PAGE-DESIGN.md §9, S32/S39): THE STAFF GLYPH FOLLOWS THE DESIGNATED MOD CHARACTER.
// The Go hello's CharacterFacts.staff_glyph is the live role name when the character I play is its account's designated
// mod character, and empty for every other character - a moderator's other characters play as players. Every staff
// right this client reads (the shield, /tp and the staff teleport, /dm, the staff bar) is read from that one field, never
// from the account token's glyph list. The freezes ride the same hello: `frozen` holds the motor and the chat, `trade_frozen`
// refuses every trade act, each with one word. Pure: the same answers for the same hello, replayed by the Rust twin from
// test/fixtures/staff_glyph.json.
import { t } from '../systems/textManager.js';

/** The five roles, lowest first (MOD-PAGE-DESIGN §5). */
export const STAFF_ROLES = /** @type {ReadonlyArray<string>} */ (Object.freeze(['support', 'moderator', 'gm', 'secadmin', 'platformadmin']));
/** A role's rank, -1 for no glyph or a word the page does not know. */
export const roleRank = (glyph) => STAFF_ROLES.indexOf(String(glyph ?? '').toLowerCase());
export const isStaffGlyph = (glyph) => roleRank(glyph) >= 0;
/** /dm: a Moderator's (the RBAC row "message on screen"). */
export const mayDm = (glyph) => roleRank(glyph) >= roleRank('moderator');
/** /tp and the staff teleport: a GM's (the RBAC row "teleport"). */
export const mayTeleport = (glyph) => roleRank(glyph) >= roleRank('gm');
/** The badge glyphs the shield is drawn from (ui/playerBadge.js GLYPHS): the blue shield for Support and Moderators, the
 *  Dungeon Master's for a GM, the developer's for SecAdmin and PlatformAdmin. Also what net/staffCommands.js isStaff reads,
 *  so a Moderator's shield opens no staff command (STAFF1) and a GM's does. */
export const staffBadges = (glyph) => {
  const r = roleRank(glyph);
  if (r < 0) return [];
  if (r >= roleRank('secadmin')) return ['dev'];
  if (r >= roleRank('gm')) return ['dm'];
  return ['mod'];
};
/** A freeze binds while it has no end (until 0: until unfrozen) or its end is still ahead. */
export const freezeActive = (f, nowS) => !!f && (Number(f.until ?? 0) === 0 || Number(f.until) > nowS);
/** The seconds a freeze still has: a freeze without an end is held FREEZE_NO_END_S, a lapsed or absent one 0. */
export const FREEZE_NO_END_S = 1e9;
export const freezeSeconds = (f, nowS) => (!freezeActive(f, nowS) ? 0 : Number(f.until ?? 0) === 0 ? FREEZE_NO_END_S : Math.max(1, Math.ceil(Number(f.until) - nowS)));
/** Every gate at once, from the hello's facts, at nowS (unix seconds). */
export const gatesOf = (hello, nowS = Date.now() / 1000) => {
  const staffGlyph = String(hello?.staffGlyph ?? '');
  const staff = isStaffGlyph(staffGlyph);
  return Object.freeze({
    staffGlyph, staff, staffBar: staff, tp: mayTeleport(staffGlyph), teleport: mayTeleport(staffGlyph), dm: mayDm(staffGlyph),
    badges: staffBadges(staffGlyph), frozen: freezeActive(hello?.frozen, nowS), tradeFrozen: freezeActive(hello?.tradeFrozen, nowS),
    frozenSeconds: freezeSeconds(hello?.frozen, nowS), frozenReason: String(hello?.frozen?.reason ?? ''),
  });
};
export const frozenPlayText = (reason) => t('net.freeze.play', 'Staff froze your play{reason}. You can look around and talk to staff in the Staff tab.', { reason: reason ? `: ${reason}` : '' });
export const tradeFrozenText = () => t('net.freeze.trade', 'Staff froze your trading.');
