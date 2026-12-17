// @ts-check
// What a server foe's row says about its picture. The server runs the foe; its row carries the foe's state, health,
// wind-up and casts, and this file turns those words into the one-shot edges and the held arm the shared sprite
// machine (characters/mobile/mobileUnit.js) already plays for every other foe - so a server's rat swings, staggers
// and casts with the same frames a local one does, and nothing here decides a blow, a death or a drop.
import { enemyDisplayName } from '../characters/enemy/enemyBasics.js';
import { CHAMPION_TRAITS } from '../systems/champions.js';
import { foeTitle } from '../systems/foeTitle.js';
import { rbRowOfSite } from '../net/regionBoss/rbRoster.js';
import { t } from '../systems/textManager.js';

/** The row's foe_state words the partition sends (its rows: 2 is the tick a swing landed, 4 the dead). */
export const FOE_STATE = Object.freeze({ IDLE: 0, ALERT: 1, ATTACK: 2, DEAD: 4 });
/** The row's foe_flags bits. */
export const FOE_FLAG = Object.freeze({ ELITE: 1, QUEST: 2, COMPANION: 4, CORPSE: 8, WILD_GIANT: 16, CAMP: 32 });
/** A projectile row's proj_kind. */
export const PROJ_KIND = Object.freeze({ ARROW: 1, SPELL: 2 });

/** The row's foe_gender words: the pool record's pick. */
export const FOE_GENDER = Object.freeze({ UNSAID: 0, MALE: 1, FEMALE: 2 });

/** @typedef {{ type: number, health: number, maxHealth: number, state: number, level: number, seed: number, champion: number, revenant: string, flags: number, home: string, target: string, windupTick: number, castCount: number, castSpell: number, castElement: number, gender: number }} FoeWords */

/** The words of a row, over the words before it: the words a server says once, as the foe enters my interest (its
 *  level, look seed, champion and revenant words, home and full health), are kept when a later row leaves them out.
 *  @param {FoeWords|null} prev @param {any} row @returns {FoeWords} */
export function foeWords(prev, row) {
  const keep = (v, was) => (v ? v : was ?? v);
  return {
    type: row.foeType ?? prev?.type ?? 0,
    health: row.foeHealth ?? 0,
    maxHealth: keep(row.foeMaxHealth, prev?.maxHealth),
    state: row.foeState ?? 0,
    level: keep(row.foeLevel, prev?.level),
    seed: keep(row.foeSeed, prev?.seed),
    champion: keep(row.foeChampion, prev?.champion),
    revenant: keep(row.foeRevenant, prev?.revenant) ?? '',
    flags: keep(row.foeFlags, prev?.flags),
    home: keep(row.foeHome, prev?.home) ?? '',
    target: row.foeTarget ?? '',
    windupTick: row.foeWindupTick ?? 0,
    castCount: row.castCount ?? 0,
    castSpell: row.castSpell ?? 0,
    castElement: row.castElement ?? 0,
    gender: keep(row.foeGender, prev?.gender),
  };
}

/** The sheet a human foe is drawn from: the row's gender, the male sheet while the server says none. */
export const genderOf = (row, basics) => (basics?.affinity !== 'Human' ? 'unspecified' : row?.foeGender === FOE_GENDER.FEMALE ? 'female' : 'male');

export const isDead = (w) => !!w && (w.state === FOE_STATE.DEAD || (w.flags & FOE_FLAG.CORPSE) !== 0);

/** The one-shot edges a new row raises over the words before it, at the server tick this client believes it is.
 *  A wind-up still to land starts the swing HELD (the raised arm stands until it lands - the telegraph); a swing that
 *  lands starts one too, which the sprite machine lets pass while the held swing it ends is still playing, and plays
 *  when the wind-up came too late to be shown; a fall in health staggers a living foe; a new cast plays the cast.
 *  @param {FoeWords|null} prev @param {FoeWords} next @param {number} clientTick */
export function edgesOf(prev, next, clientTick) {
  const windupNew = next.windupTick > 0 && next.windupTick !== (prev?.windupTick ?? 0) && next.windupTick > clientTick;
  const swungBare = next.state === FOE_STATE.ATTACK && prev?.state !== FOE_STATE.ATTACK && !windupNew;
  return {
    striking: !isDead(next) && (windupNew || swungBare),
    hurting: !!prev && !isDead(next) && next.health < prev.health,
    casting: !!prev && !isDead(next) && next.castCount > prev.castCount,
    died: isDead(next) && !isDead(prev),
  };
}

/** The held arm this frame: true while the streamed wind-up is still to land. */
export const holdOf = (w, clientTick) => !!w && w.windupTick > clientTick;

/** The drive the sprite machine takes this frame: the level words from the stream (moving is the server's own mv word
 *  on the drawn pose, the hold is the wind-up still to land) and the edges latched since the last frame, spent once.
 *  @param {{ striking: boolean, hurting: boolean, casting: boolean, ranged: boolean }} latched */
export function driveOf(words, latched, { moving = false, clientTick = 0 } = {}) {
  return {
    moving: !!moving,
    striking: !!latched.striking,
    hold: holdOf(words, clientTick),
    hurting: !!latched.hurting,
    casting: !!latched.casting,
    rangedStriking: !!latched.ranged,
  };
}

/** The entity-shaped record every shared reader of a foe takes (the target bar, the foe's title, the kill listeners),
 *  built from the stream alone: its name its kind's, its health the server's. @param {FoeWords} w @param {string} id */
export function foeEntity(w, id) {
  const trait = w.champion > 0 ? CHAMPION_TRAITS[w.champion - 1] : null;
  // a region boss's body: its home names the roster row, and the row is the size, the title and the ring (rbBody.js)
  const boss = rbRowOfSite(w.home);
  return {
    serverFoe: id,
    mobileType: w.type,
    name: boss ? boss.title : enemyDisplayName(w.type) ?? t('foe.unnamed', 'Foe'),
    ...(boss ? { regionBoss: { region: boss.region, slot: boss.slot, tier: boss.tier, size: boss.size, title: boss.title, level: boss.level, el: boss.el ?? null } } : {}),
    level: w.level,
    health: Math.max(0, w.health),
    maxHealth: Math.max(1, w.maxHealth || w.health),
    eliteFoe: (w.flags & FOE_FLAG.ELITE) !== 0,
    wildGiant: (w.flags & FOE_FLAG.WILD_GIANT) !== 0,
    companion: (w.flags & FOE_FLAG.COMPANION) !== 0,
    ...(trait ? { champion: trait.id } : {}),
    ...(w.revenant ? { revenant: { name: w.revenant } } : {}),
  };
}

/** What the foe is called on every surface: its champion's trait, an elite's word, a revenant's own name. */
export const foeName = (entity) => String(foeTitle(entity, entity?.name ?? t('foe.unnamed', 'Foe')));
