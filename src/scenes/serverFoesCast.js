// @ts-check
// My casts on the Go lane, for scenes/serverFoes.js (its one host): the server judges a cast, so its receipt and my own
// landing word are what a cast did - to its foes, to my magicka, and to the rows a cast on myself laid here.
import { allyCastable } from '../systems/allyCast.js';
import { pickTouchTarget, missileHitsFoe, sphereOverlapsCapsule, sweepFoes, EXPLOSION_RADIUS, MISSILE_SPEED, MISSILE_LIFESPAN_S, MISSILE_COLLIDER_RADIUS } from '../systems/spellcast.js';
import { enemyControllerHeight } from '../characters/enemy/enemyAnchor.js';
import { CAST_REASON } from '../net/goGateway.js';
import { ActionReason } from '../net/goGatewaySchema.js';
import { silencedText } from '../systems/mysticism.js';
import { t, localizedText } from '../systems/textManager.js';
import { feelOf, RECEIPT_REASON } from './serverFoesFeel.js';
import { classicEnchantmentType, ENCHANTMENT_TYPES } from '../systems/enchantments.js';
import { spellMakerWrites } from '../systems/spell/spellMaker.js';
import { spellRecordOfIndex } from '../systems/loot/loot.js';

const SERVER_KINDS = new Set(['regenerate', 'shield', 'elementalResistance', 'spellResistance', 'spellReflection', 'spellAbsorption', 'freeAction']);
const SERVER_STATS = new Set(['strength', 'agility', 'luck', 'speed', 'willpower']);
// the held rows a server outcome reads; every other kind acts on this client alone, as it always did
export const servesOutcome = (a) => SERVER_KINDS.has(a?.kind) || (a?.kind === 'fortifyAttribute' && SERVER_STATS.has(a.stat));
export const FLAG_KEPT_CUT = 0x80;
const SENT_MAX = 64;
const KNOWN_REASONS = new Set([...Object.values(ActionReason), CAST_REASON.SILENCED]);
const FLIGHT_M = MISSILE_SPEED * MISSILE_LIFESPAN_S;

// the server's book is the save's, projected in this order
export const bookSlotOf = (entity, sp) => (Array.isArray(entity?.spells) ? entity.spells.indexOf(sp) : -1);
const LAW_FIELDS = ['type', 'subType', 'durationBase', 'durationMod', 'durationPerLevel', 'chanceBase', 'chanceMod', 'chancePerLevel',
  'magnitudeBaseLow', 'magnitudeBaseHigh', 'magnitudeLevelBase', 'magnitudeLevelHigh', 'magnitudePerLevel'];
const sameLaw = (a, b) => a.element === b.element && a.rangeType === b.rangeType && Array.isArray(a.effects) && a.effects.length === b.effects?.length
  && a.effects.every((e, i) => e?.key == null && LAW_FIELDS.every((f) => e[f] === b.effects[i][f]));
// a renamed or re-iconed stock spell is a copy the save keeps whole for its name, and the partition would judge it as a
// made spell; the server's sheet projection stores a copy of a stock record the Spellmaker's law refuses as that
// record's index, so such a copy is named by its index here and every other copy stays a made spell
function stockCopyIndex(sp) {
  const stock = Number.isInteger(sp.index) && sp.index >= 0 ? spellRecordOfIndex(sp.index) : null;
  return stock && sameLaw(sp, stock) && !spellMakerWrites(stock) ? sp.index + 1 : 0;
}
// a made spell (or a mod's) has no stock index: the server judges it by the Spellmaker's law
export const stdIndexOf = (sp) => (sp?.rri ? 0 : sp?.custom ? stockCopyIndex(sp) : Number.isInteger(sp?.index) && sp.index >= 0 ? sp.index + 1 : 0);
// an item's spell is the stock record its row names, and the server finds the item on my stored save by its uid: an item
// it could not find is refused there, so one with no uid stays this client's cast as before
export const itemIdOf = (item) => (typeof item?.uid === 'string' ? item.uid : '');
// a Cast When Used piece new to the pack is on no stored save yet, and the checkpoint that carries it also mints the uid a
// looted one lacks (item/itemIds.js stampItemIds): its host asks for that checkpoint the frame the piece arrives
const castsWhenUsed = (e) => classicEnchantmentType(e?.type) === ENCHANTMENT_TYPES.CastWhenUsed;
function castItemsIn(items, into) {
  into.clear();
  for (const it of Array.isArray(items) ? items : []) if (Array.isArray(it?.enchantments) && it.enchantments.some(castsWhenUsed)) into.add(it);
  return into;
}
export function castItemWatch(items) {
  let seen = castItemsIn(items(), new Set()), next = new Set();
  return () => {
    const was = seen;
    seen = castItemsIn(items(), next);
    next = was;
    for (const it of seen) if (!was.has(it)) return true;
    return false;
  };
}
// the server reads my book slot by slot off my stored save, in the order save.js writes it: a spell bought, made, renamed
// (a new record), deleted, moved or sorted is a book the server does not hold until a checkpoint carries it; a new array
// of the same spells is the same book
const bookOf = (spells) => (Array.isArray(spells) ? spells : []);
export function bookWatch(spells) {
  let seen = bookOf(spells()).slice();
  return () => {
    const book = bookOf(spells());
    if (book.length === seen.length && book.every((sp, i) => sp === seen[i])) return false;
    seen = book.slice();
    return true;
  };
}

/**
 * @param {{ session: any, playerEntity?: any, foes: Map<string, any>, say?: (line: string) => void,
 *   struck?: (F: any, r: any) => void, collider?: any, held?: any, ask?: () => void, exterior?: () => boolean }} deps
 */
export function createServerCasts({ session, playerEntity = null, foes, say = () => {}, struck = () => {}, collider = null, held = null, ask = () => {}, exterior = () => true }) {
  /** @type {any[]} */
  const sent = [];
  let hello = session?._goHello ?? null;
  /** @type {{n: number, spell: number, cut: boolean, kept: Set<string>}|null} */
  let heard = null;
  let heardN = 0;
  // the casts the server has not answered yet: while one flies, a row's pool word is older than my spend and waits
  let pending = 0;
  const capMagicka = (m) => Math.max(0, Math.min(Number.isFinite(playerEntity?.maxMagicka) ? playerEntity.maxMagicka : m, m));
  /** The server's word on my spell points (a receipt's, my own row's): the bar follows it both ways, the daemon
   *  regenerates and spends the pool and nothing here may hold it higher or lower than the server does. */
  function followMagicka(m) {
    if (!Number.isFinite(m) || m < 0 || !playerEntity || !Number.isFinite(playerEntity.magicka)) return;
    playerEntity.magicka = capMagicka(m);
  }
  // indoors the server's row is a parked ghost and my casts are local: its pool means nothing there
  if (session && typeof session === 'object') session.onOwnMagicka = (m) => { if (pending === 0 && exterior()) followMagicka(m); };

  const mine = (id) => !!id && (id === session?._ownEntity || id === session?.id);
  function marks() {
    const out = [];
    for (const F of foes.values()) if (!F.dead && !F.gone && F.drawn && F.feet) out.push({ F, dead: false, ai: { feet: F.feet, height: enemyControllerHeight(F.idleH, F.basics?.behaviour) } });
    return out;
  }
  function clear(eye, c, d) {
    const col = typeof collider === 'function' ? collider() : collider;
    if (!col?.raycast || !(d > 0)) return true;
    const hit = col.raycast(eye, [(c[0] - eye[0]) / d, (c[1] - eye[1]) / d, (c[2] - eye[2]) / d], d);
    return !Number.isFinite(hit) || hit >= d - 1e-3;
  }
  const touchFoe = (eye, dir) => (eye && dir ? pickTouchTarget(eye, dir, marks(), (c = null, d = 0) => clear(eye, c, d))?.F ?? null : null);
  // a bolt the server meets inside its rewind window is settled at once, and its receipt names no foe
  function lineFoe(eye, dir) {
    if (!eye || !dir) return null;
    const l = Math.hypot(dir[0], dir[1], dir[2]) || 1, u = [dir[0] / l, dir[1] / l, dir[2] / l];
    let best = null, bestT = Infinity;
    for (const m of marks()) {
      const [x, y, z] = m.ai.feet;
      const along = (x - eye[0]) * u[0] + (y + m.ai.height / 2 - eye[1]) * u[1] + (z - eye[2]) * u[2];
      if (!(along > 0) || along > FLIGHT_M || along >= bestT) continue;
      const p = [eye[0] + u[0] * along, eye[1] + u[1] * along, eye[2] + u[2] * along];
      if (!sphereOverlapsCapsule(p, MISSILE_COLLIDER_RADIUS, m.ai.feet, m.ai.height) || !clear(eye, p, along)) continue;
      best = m.F; bestT = along;
    }
    return best;
  }
  // a kill the death word names later is credited by the blow that reached the foe last
  function reached(c, eye) {
    if (c.range === 1) return [c.F];
    if (c.range === 2) return c.line ? [c.line] : [];
    const at = c.range === 3 ? eye : c.line ? [c.line.feet[0], c.line.feet[1] + enemyControllerHeight(c.line.idleH, c.line.basics?.behaviour) / 2, c.line.feet[2]] : null;
    return at ? sweepFoes(at, EXPLOSION_RADIUS, marks()).map((m) => m.F) : [];
  }

  // the pool as hostMagic left it after the price; a refusal's refund counts from it
  const charged = (token) => ({ cost: token?.cost > 0 ? token.cost : 0, post: Number.isFinite(playerEntity?.magicka) ? playerEntity.magicka : 0 });

  // `probe` asks a touch's pick alone, before the engine spends anything; a gift's bolt never stops on a server foe here
  // because the server decides what a gift does to its foes
  function cast(sp, eye = null, dir = null, token = null, { probe = false, item = null, mate = null } = {}) {
    syncHello();
    if (!sp || typeof session?.sendCastIntent !== 'function') return false;
    const range = sp.rangeType | 0;
    const itemId = item ? itemIdOf(item) : '';
    if (item && !(itemId && stdIndexOf(sp))) return false;
    const slot = item ? 0 : bookSlotOf(playerEntity, sp);
    if (probe) return range === 1 && slot >= 0 && !!touchFoe(eye, dir);
    if (slot < 0) return false;
    if (mate != null) return !item && give(sp, slot, mate, token);
    const F = range === 1 ? touchFoe(eye, dir) : null;
    if (range === 1 && !F) return false;
    const c = { range, item: !!itemId, gift: allyCastable(sp), F, line: range === 2 || range === 4 ? lineFoe(eye, dir) : null,
      bundles: [...(token?.bundles ?? [])], healed: token?.healed > 0 ? token.healed : 0, owed: token?.owed > 0 ? token.owed : 0, applied: false, refused: false, heardN, cured: 0, std: stdIndexOf(sp), landed: false, ...charged(token) };
    if (range === 0 || c.gift) c.cured = held?.take() ?? 0;
    if (!c.gift) for (const f of reached(c, eye)) f.blowKind = 'spell';
    if (c.bundles.length || c.healed || c.owed) { sent.push(c); if (sent.length > SENT_MAX) sent.shift(); }
    const view = range === 0 ? null : session._pose;
    const args = [slot, stdIndexOf(sp), Number.isFinite(view?.yaw) ? view.yaw : 0, Number.isFinite(view?.pitch) ? view.pitch : 0, F?.id ?? ''];
    if (itemId) args.push(itemId);
    pending++;
    Promise.resolve(session.sendCastIntent(...args))
      .then((r) => settle(c, r), () => settle(c, null));
    const flies = range === 2 || range === 4;
    return { meets: (pos) => flies && !c.gift && !c.refused && marks().some((m) => missileHitsFoe(pos, m)), get refused() { return c.refused; } };
  }

  // an aimed or touched gift at a party mate: the relay gave it on their screen, the server lands it on their row
  function give(sp, slot, mate, token) {
    const id = session?.peerCharId?.(mate) ?? null;
    if (!id || !allyCastable(sp)) return false;
    const c = { range: sp.rangeType | 0, gift: true, mate: true, F: null, line: null, bundles: [], healed: 0, applied: false, refused: false, heardN, cured: 0, ...charged(token) };
    pending++;
    Promise.resolve(session.sendCastIntent(slot, stdIndexOf(sp), 0, 0, id)).then((r) => settle(c, r), () => settle(c, null));
    return { meets: () => false, get refused() { return c.refused; } };
  }

  function settle(c, r) {
    pending = Math.max(0, pending - 1);
    const status = r?.status, reason = (r?.reason ?? 0) | 0;
    c.applied = status === 'APPLIED';
    c.refused = !c.applied;
    held?.receipt(r);
    held?.castDone(c.cured, c.applied);
    if (status === 'REJECTED' && reason === CAST_REASON.NO_SPELL && !c.item) ask();   // the book the server judged by is older than mine (a change made off this host's frames, or a save refused since): the save that carries mine goes now
    const m = r?.magicka;
    if (status === 'REJECTED') refund(c, reason, m);
    // the receipt's pool is the server's after this spend: down to it always; up to it once no later cast flies, unless
    // the realm did not serve the cast (WITHHELD, an old daemon's reason 0): then the local cast stands as it was charged
    const served = status !== 'REJECTED' || (reason !== 0 && reason !== RECEIPT_REASON.WITHHELD);
    if (Number.isFinite(m) && m >= 0 && playerEntity && (playerEntity.magicka > m || (served && pending === 0))) followMagicka(m);
    const word = wordFor(c, status, reason, r);
    if (word) say(word);
    const at = sent.indexOf(c);
    if (at >= 0) {
      if (status === 'REJECTED' && reason !== 0 && reason !== RECEIPT_REASON.WITHHELD) { sent.splice(at, 1); undo(c); }
      else if (!c.applied && c.owed) { sent.splice(at, 1); owe(c); }   // the server never judged it: a heal held for its word is mine again
      else if (!c.applied) sent.splice(at, 1);   // withheld, an old daemon's refusal, no answer: the local cast stands as before
      else if (heard && heard.n > c.heardN) prune(heard);   // my landing word came first
    }
    const F = c.F ?? c.line;
    if (F && c.applied && !c.gift && !(r.foeHp < 0)) struck(F, r);
  }
  // a refusal is answered before the server spends: the price comes back (never above the pool held before it) and a self-cast's
  // heal and rows end with it, since a refund alone is a free heal; WITHHELD and an old daemon's reason 0 keep both.
  // A pool clamped at 0 shows what it took only through the receipt's pool
  function refund(c, reason, pool) {
    if (!playerEntity || !(c.cost > 0) || reason === RECEIPT_REASON.WITHHELD) return;
    if (reason === 0 && (c.range === 0 || c.gift)) return;
    const spent = c.post > 0 || (Number.isFinite(pool) && pool >= 0) ? c.cost : 0;
    const now = Number.isFinite(playerEntity.magicka) ? playerEntity.magicka : 0;
    playerEntity.magicka = Math.max(now, Math.min(now + spent, c.post + spent));
  }
  function wordFor(c, status, reason, r) {
    if (status !== 'REJECTED') return null;
    if (reason === CAST_REASON.SILENCED) return silencedText();   // a foe's Silence held on me: DFU's own line, the one the local gate says
    if (c.mate && reason !== CAST_REASON.NO_MAGICKA) return null;   // the gift already landed on the mate's screen
    if (reason === CAST_REASON.NO_MAGICKA) return localizedText('youDontHaveTheSpellPoints', "You don't have the spell points.");
    if (reason === CAST_REASON.NO_SPELL && c.item) return t('net.go.foe.noItem', 'The realm does not know that item yet.');   // every item's refusal is NO_SPELL: most often a piece my last checkpoint did not carry
    if (reason === CAST_REASON.NO_SPELL) return c.range === 0 ? null : t('net.go.foe.noSpell', 'The realm does not know that spell yet.');   // a self-cast's is silent: the book reaches the server with the next checkpoint
    if (reason > 0 && !KNOWN_REASONS.has(reason)) return t('net.go.foe.castRefused', 'The realm refused that cast.');   // a word this client has no line for: one generic line, never silence
    if (c.range === 0 || c.gift || reason === RECEIPT_REASON.WITHHELD) return null;
    return feelOf(r).word;
  }

  function end(pick) {
    const list = playerEntity?.activeEffects;
    if (!Array.isArray(list)) return;
    const left = list.filter((a) => !(servesOutcome(a) && pick(a)));
    if (left.length !== list.length) playerEntity.activeEffects = left;   // removal is the port's End(): an effect's work is read from the list
  }
  function owe(c) {
    if (playerEntity?.health > 0) playerEntity.health = Math.min(playerEntity.maxHealth ?? Infinity, playerEntity.health + c.owed);
  }
  function undo(c) {
    const ids = new Set(c.bundles);
    end((a) => ids.has(a.bundleId));
    if (c.healed > 0 && playerEntity?.health > 0) playerEntity.health = Math.max(1, playerEntity.health - c.healed);
  }
  // a landing is one cast's word: the older applied cast of its spell that has not landed yet (casts land in the order they were sent)
  function prune(h) {
    const mine = sent.filter((c) => c.applied && c.std === h.spell);
    const c = mine.find((x) => !x.landed) ?? mine[mine.length - 1];
    if (!c) return;
    c.landed = true;
    if (h.cut) return;
    const ids = new Set(c.bundles);
    if (ids.size) end((a) => ids.has(a.bundleId) && !h.kept.has(a.kind));
  }
  function tidy() {
    const live = new Set((playerEntity?.activeEffects ?? []).map((a) => a.bundleId));
    for (let i = sent.length - 1; i >= 0; i--) if (sent[i].applied && !sent[i].bundles.some((id) => live.has(id))) sent.splice(i, 1);
  }

  // a party mate's gift landing on me is via 1 too, from them: my health follows my row and nothing of mine is pruned
  function selfLanded(l) {
    syncHello();
    if (!l || !mine(l.from)) return;
    heard = { n: ++heardN, spell: l.spell | 0, cut: !!(l.flags & FLAG_KEPT_CUT), kept: new Set(l.kept ?? []) };
    prune(heard);
    tidy();
  }
  // a new Go session's held list starts empty; a partition restore keeps it (onRestored never reaches here)
  function syncHello() {
    const h = session?._goHello ?? null;
    if (!h || h === hello) return;
    const was = hello;
    hello = h;
    if (!was) return;
    const ids = new Set(sent.flatMap((c) => c.bundles));
    sent.length = 0; heard = null;
    if (ids.size) end((a) => ids.has(a.bundleId));
  }

  return { cast, selfLanded, sync: syncHello };
}
