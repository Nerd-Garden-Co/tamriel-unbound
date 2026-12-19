// @ts-check
// WHO HURT ME. My health on the Go lane is the server's: it falls on my own row, and the blow or the magic round that
// took it comes as a landing on its own frame. This watch pairs each fall with its word, and when none comes it names
// the next best thing - the foe row that hunts me (drawn or not), or "no row" with how far the server's row of me
// stands from my feet - so a hurt is never silent. The owner's rule: no more hidden enemies.
import { foeName } from './serverFoesState.js';
import { t } from '../systems/textManager.js';
import { DISEASE_NAMES } from '../systems/diseases.js';
import { poisonName } from '../systems/penwick/herbalism.js';
import { recentHurtCause, hurtCauseLine } from '../systems/hurtCause.js';

/** A landing explains a fall this close to it (the row and the landing ride the same tick; the order on the wire is the daemon's). */
export const HURT_RECENT_MS = 1500;
/** A fall is judged this long after it: its landing may still be on the way. */
export const HURT_GRACE_MS = 250;
/** One "strikes at you" line per foe per window: a swing a second would flood the chat. */
export const HIT_SAY_MS = 3000;
/** A fall this soon after my row was stood again (a travel, a door, a respawn, a restore) is the stand's own word
 *  on my pools, not a hurt: the row is born at the book's percent and the sheet's word follows it. */
export const HURT_RESTAND_MS = 1500;
/** A server drop with no landing and no hunter is laid to a client-side cause (a fall, the cold, the water) this recent: the save that carries it reaches the router later. */
export const HURT_CAUSE_MS = 60000;
/** The round's rows as the daemon kept them (the kinds whose rounds took health), each named in the player's words:
 *  a disease or a poison by the ones my own sheet carries (the disease and poison tables), a damaging spell as one,
 *  anything else as an effect - never the engine's kind word. */
export const effectsName = (kept, effects = []) => (kept?.length ? kept.map((k) => effectName(k, effects)).join(', ') : t('hurt.effect.carried', 'An effect you carry'));
function effectName(kind, effects) {
  const k = String(kind ?? '').toLowerCase();
  const live = (kindOf) => (effects ?? []).filter((a) => a && a.kind === kindOf && !a.ended);
  if (k === 'disease') { const mine = live('disease').map((a) => DISEASE_NAMES[a.disease]).filter(Boolean); return mine.length ? mine.join(', ') : t('hurt.effect.disease', 'A disease'); }
  if (k === 'poison') { const mine = live('poison').filter((a) => Number.isFinite(a.poison)).map((a) => poisonName(a.poison)); return mine.length ? mine.join(', ') : t('hurt.effect.poison', 'A poison'); }
  if (k === 'continuousdamage') return t('hurt.effect.continuousDamage', 'A damaging spell');
  return t('hurt.effect.other', 'An effect you carry');
}

export function createHurtWatch({ session, foes, say = (_line) => {}, now = () => performance.now(), stats = /** @type {Record<string, any>} */ ({}), ownRowGap = () => null, playerEntity = null }) {
  let last = null;        // the last landing on me: { at, kind: 'blow' | 'effects', from, name, kept, damage }
  let lastPct = null;
  let fall = null;
  let explained = null;   // what the last judged fall was laid to: 'landing' | 'attacker' | 'unknown' | 'restand'
  let restoodAt = -Infinity;
  let unseenSaidAt = -Infinity;
  let localSeen = null;   // my own bar's percent as the last frame left it, before any server word since
  stats.hiddenHurts ??= 0;
  stats.localCatchups ??= 0;
  const localPct = () => (playerEntity && playerEntity.maxHealth > 0 && Number.isFinite(playerEntity.health) ? Math.floor((Math.max(0, playerEntity.health) * 100) / playerEntity.maxHealth) : null);

  function blow(l, F) {
    last = { at: now(), kind: 'blow', from: l.from, name: F ? foeName(F.entity) : null, damage: l.damage };
  }
  function effects(l) {
    last = { at: now(), kind: 'effects', from: l.from, kept: l.kept ?? [], damage: l.damage };
    if (l.damage > 0) say(t('hurt.effect.takes', '{who} takes {damage} from you', { who: effectsName(l.kept, playerEntity?.activeEffects), damage: l.damage }));
  }
  /** A foe's swing at me, said by name even when its picture is not on screen. */
  function struck(F) {
    const at = now();
    if (at - (F.hitSaidAt ?? -Infinity) < HIT_SAY_MS) return;
    F.hitSaidAt = at;
    const d = distOf(F);
    say(F.drawn ? t('hurt.strikes', '{who} strikes at you', { who: foeName(F.entity) })
      : d != null ? t('hurt.strikes.unseenAt', '{who} strikes at you from {m} m, unseen', { who: foeName(F.entity), m: d })
        : t('hurt.strikes.unseen', '{who} strikes at you, unseen', { who: foeName(F.entity) }));
  }
  function distOf(F) {
    const me = session?.serverPose, r = F.row;
    return me && Number.isFinite(r?.x) ? +Math.hypot(r.x - me.x, (r.y ?? 0) - me.y, r.z - me.z).toFixed(1) : null;
  }
  function hunters() {
    const own = session?._ownEntity;
    return own ? [...foes.values()].filter((F) => !F.dead && F.words?.target === own) : [];
  }
  /** Each frame: a fall of my own row's percent, judged once its landing had time to arrive. */
  function frame() {
    const pct = session?.ownHealthPct;
    if (!Number.isFinite(pct)) return;
    const prev = lastPct, at = now(), localBefore = localSeen;
    lastPct = pct;
    localSeen = localPct();
    if (prev !== null && pct < prev) fall = { at, prev, pct, local: localBefore };
    if (!fall || at - fall.at < HURT_GRACE_MS) return;
    const f = fall;
    fall = null;
    if (f.at - restoodAt < HURT_RESTAND_MS) { explained = 'restand'; return; }
    if (last && last.at >= f.at - HURT_RECENT_MS) { explained = 'landing'; return; }
    // my bar already stood this low before the server's word: a fall, a climb or a need this client hurt and saved, now echoed - no foe
    if (f.local !== null && f.local <= f.pct + 1) { explained = 'local'; stats.localCatchups++; return; }
    const h = hunters();
    const gap = ownRowGap();
    stats.hiddenHurts++;
    // one line per hunter (or per unplaced hurt) a window: a foe landing every tick once said it every tick
    if (h.length) {
      const F = h[0];
      explained = 'attacker';
      if (at - (F.hurtSaidAt ?? -Infinity) < HIT_SAY_MS) return;
      F.hurtSaidAt = at;
      say(F.drawn ? t('hurt.hurts', '{who} hurts you', { who: foeName(F.entity) })
        : t('hurt.hurts.unseen', '{who} hurts you from where you cannot see it ({m} m)', { who: foeName(F.entity), m: distOf(F) ?? '?' }));
      return;
    }
    const cause = recentHurtCause(HURT_CAUSE_MS, at);
    if (cause) {   // the echo of a hurt this client dealt and named: say its cause, never "unseen"
      explained = 'cause';
      stats.hiddenHurts--;
      if (at - unseenSaidAt < HIT_SAY_MS) return;
      unseenSaidAt = at;
      say(hurtCauseLine(cause.kind, cause.amount));
      return;
    }
    explained = 'unknown';
    if (at - unseenSaidAt < HIT_SAY_MS) return;
    unseenSaidAt = at;
    say(t('hurt.unseen', "Something unseen hurts you (no foe row; the server's row of you is {m} m from your feet)", { m: gap ?? '?' }));
  }
  /** My row was stood again: the next fall of its percent is the stand's, not a blow's. */
  function restood() { restoodAt = now(); }
  return { blow, effects, struck, frame, hunters, restood, last: () => last, explained: () => explained };
}
