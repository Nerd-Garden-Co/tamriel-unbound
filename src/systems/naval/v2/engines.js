// @ts-check
// NAVAL-V2 3.5 - THE ENGINES: Tamriel has no gunpowder (NAVAL-DESIGN's lore ruling: UESP Lore:Siege Weapons gives
// ships ballistae, catapults, flaming oil and sea-mages). The ballistic law keeps every GUNS key and number as pinned;
// this table changes WHAT THE ENGINE IS - the words, the projectile's picture, the sound - and adds the one new
// battery, the ship's mage (a flat spell flight, only while a Sea-mage hand stands the quarterdeck).
import { GUNS } from '../navalShips.js';
import { NAVAL_SFX } from '../navalSounds.js';
import { t } from '../../textManager.js';
import { CHOICE_TITLES } from '../navalPlunder.js';
import { ORDER_TEXT, MORALE_LINES } from '../shipCrew.js';
import { CREW_BLURBS } from '../crewLife.js';
import { HULL_LINES } from '../../shipyards.js';
import { UPGRADE_LINES } from '../../fleet.js';

/** The ship's mage as a GUNS-shaped row: no gravity (a spell), one muzzle, a Fireball's fire or a Shock's men. */
export const MAGE_GUN = Object.freeze({ speed: 40, minEl: -5, maxEl: 20, reload: 14, yawSpread: 0.6, pitchSpread: 0.4, radius: 0.3, hull: 10, sail: 8, crew: 2, range: 110, flat: true });
export const MAGE_FIRE_CHANCE = 0.5;
export const MAGE_SHOCK_CREW = 4;
export const MAGE_SIDE = 'mage';
/** The wire's code for the mage battery, after the four SIDE_CODES (navalWire.js) - a protocol minor bump. */
export const MAGE_SIDE_CODE = 4;

/** The DAGGER.SND loose a bolt-thrower borrows (SoundClips.ArrowShoot), and how far down it is pitched. */
export const BOLT_CLIP = 3;
export const BOLT_PITCH = 0.6;

/**
 * Every GUNS key's engine. `projectile` is how the ball draws: `bolt` the ball mesh stretched along its flight, `dart`
 * a smaller bolt, `stone` the ball scaled up and grey, `bar` the chain sprite, `barrel` unchanged, `spell` the fx
 * stream. `sound` the naval key or the classic clip; the onager's stone keeps the boom (ASSET RULE: no new clips).
 */
export const ENGINES = Object.freeze({
  long: Object.freeze({ key: 'long', projectile: 'bolt', scale: Object.freeze([0.3, 0.3, 2.4]), tint: null, sound: Object.freeze({ clip: BOLT_CLIP, pitch: BOLT_PITCH, groan: NAVAL_SFX.runout }),
    get name() { return t('naval.v2.engine.long', 'great ballista'); }, get plural() { return t('naval.v2.engine.long.plural', 'ballistae'); }, get throw() { return t('naval.v2.engine.long.throw', 'a bolt from the waist'); } }),
  swivel: Object.freeze({ key: 'swivel', projectile: 'dart', scale: Object.freeze([0.2, 0.2, 1.4]), tint: null, sound: Object.freeze({ clip: BOLT_CLIP, pitch: BOLT_PITCH * 1.3, groan: null }),
    get name() { return t('naval.v2.engine.swivel', 'scorpion'); }, get plural() { return t('naval.v2.engine.swivel.plural', 'rail scorpions'); }, get throw() { return t('naval.v2.engine.swivel.throw', 'the rail scorpions'); } }),
  heavy: Object.freeze({ key: 'heavy', projectile: 'stone', scale: Object.freeze([1.4, 1.4, 1.4]), tint: Object.freeze([0.55, 0.55, 0.52]), sound: Object.freeze({ key: NAVAL_SFX.cannon, groan: NAVAL_SFX.runout }),
    get name() { return t('naval.v2.engine.heavy', 'onager'); }, get plural() { return t('naval.v2.engine.heavy.plural', 'onagers'); }, get throw() { return t('naval.v2.engine.heavy.throw', 'the great stones over the stem'); } }),
  chain: Object.freeze({ key: 'chain', projectile: 'bar', scale: Object.freeze([1, 1, 1]), tint: null, sound: Object.freeze({ clip: BOLT_CLIP, pitch: BOLT_PITCH * 0.8, groan: NAVAL_SFX.runout }),
    get name() { return t('naval.v2.engine.chain', 'bar-bolt'); }, get plural() { return t('naval.v2.engine.chain.plural', 'bar-bolts'); }, get throw() { return t('naval.v2.engine.chain.throw', 'bar-bolts into her rigging'); } }),
  barrel: Object.freeze({ key: 'barrel', projectile: 'barrel', scale: Object.freeze([1, 1, 1]), tint: null, sound: Object.freeze({ key: NAVAL_SFX.blast, groan: null }),
    get name() { return t('naval.v2.engine.barrel', 'fire barrel'); }, get plural() { return t('naval.v2.engine.barrel.plural', 'fire barrels'); }, get throw() { return t('naval.v2.engine.barrel.throw', 'a barrel of burning pitch'); } }),
  mage: Object.freeze({ key: 'mage', projectile: 'spell', scale: Object.freeze([1, 1, 1]), tint: null, sound: null,
    get name() { return t('naval.v2.engine.mage', "the ship's mage"); }, get plural() { return t('naval.v2.engine.mage.plural', 'sea-mages'); }, get throw() { return t('naval.v2.engine.mage.throw', 'the mage lets fly'); } }),
});
export const ENGINE_KEYS = Object.freeze(Object.keys(ENGINES));

/** The engine of a GUNS key (the barrel's for a kind the table lacks - every unknown kind floats). */
export const engineOf = (gunKey) => ENGINES[gunKey] ?? ENGINES.barrel;
/** The GUNS row a battery fires - the five as they stand, the mage's its own. */
export const gunRowOf = (gunKey) => (gunKey === MAGE_SIDE ? MAGE_GUN : GUNS[gunKey] ?? null);
/** The sound key or classic clip a volley of `gunKey` plays under v2 (`on` false: the naval boom as today). */
export function volleySound(gunKey, on, far = false) {
  if (!on) return { key: far ? NAVAL_SFX.cannonFar : NAVAL_SFX.cannon };
  const e = engineOf(gunKey);
  if (!e.sound) return null;
  if (e.sound.key) return { key: far && e.sound.key === NAVAL_SFX.cannon ? NAVAL_SFX.cannonFar : e.sound.key };
  return { clip: e.sound.clip, pitch: e.sound.pitch, groan: e.sound.groan };
}

/** The words that said "powder" - each a locale row, read behind the switch (`on` false: the pinned v1 word). */
export const ENGINE_WORDS = Object.freeze({
  choicePowder: (on) => (on ? t('naval.v2.words.choicePowder', 'Bolts and stones') : CHOICE_TITLES.powder),
  orderGuns: (on) => (on ? t('naval.v2.words.orderGuns', 'Man the engines') : ORDER_TEXT.guns.label),
  orderGunsSaid: (on) => (on ? t('naval.v2.words.orderGunsSaid', 'Engines manned, Captain!') : ORDER_TEXT.guns.said),
  moraleGuns: (on) => (on ? [t('naval.v2.words.moraleGuns.0', 'Engines manned!'), t('naval.v2.words.moraleGuns.1', 'Bolts racked!'), t('naval.v2.words.moraleGuns.2', 'Stone in the sling!'), t('naval.v2.words.moraleGuns.3', 'Waiting on your word, Captain!')]
    : [...MORALE_LINES.guns]),
  blurbPowder: (on) => (on ? t('naval.v2.words.blurbPowder', 'Bolts, more bolts!') : CREW_BLURBS.battle[BLURB_POWDER_AT]),
  hullLineGalleon: (on) => (on ? t('naval.v2.words.hullLineGalleon', 'A galleon - two decks, her ballistae stand at ten ports, a crew to work her and a cabin for her captain.') : HULL_LINES[2]),
  hudPowder: (on) => (on ? t('naval.v2.words.hudPowder', 'Bolts') : 'Powder'),
  yardBarrels: (on) => (on ? t('naval.v2.words.yardBarrels', 'Fire barrels') : 'Barrels'),
  refitGuns: (on) => (on ? t('naval.v2.words.refitGuns', 'Engines') : UPGRADE_LINES[3].label),
  refitGunsWhat: (on) => (on ? t('naval.v2.words.refitGunsWhat', 'The weight of her bolts and stones') : UPGRADE_LINES[3].what),
  gunnerPost: (on) => (on ? t('naval.v2.words.gunnerPost', 'Master of Engines') : 'Gunner'),
});
/** crewLife.js CREW_BLURBS.battle's "Powder, more powder!" row. */
export const BLURB_POWDER_AT = 6;
