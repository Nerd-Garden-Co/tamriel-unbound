// DECOR-A (DIRECTIVE 46): the curation vocabulary and the verdict rules the index builder applies - what qualifies as
// DISPLAY decor (a shield, a weapon, a banner, a trophy, a painting, a fitting piece of art), what it hangs or stands on,
// and whether it is a FUNCTIONAL piece (DECOR-B's take-down-to-use law) or art alone. Data, no gameplay: the law and the
// Raven Wright palette both read the index this writes (vendor/decor-index/decor-index.json).

export const INDEX_FORMAT = 'tuo-decor-index';
export const INDEX_VERSION = 1;
export const INDEX_DIR = 'vendor/decor-index';
export const INDEX_FILE = `${INDEX_DIR}/decor-index.json`;
export const PALETTE_FILE = `${INDEX_DIR}/rw-palette.json`;
export const PACK = 'decor-index';

/** The one rule (DECOR-PLAN.md): a WORLD look qualifies - a pack picture, a world flat, a model or a mesh; a view
 *  drawn from the player's eye (a first-person sheet, an on-foot body frame, a paperdoll layer) never does. */
export const RULE = 'An asset qualifies as display decor when it has a world look (a pack or world picture, a flat, a model or a mesh) and reads as a fitting piece hung or stood in a home or a guild hall; a first-person sheet, an on-foot body frame, a paperdoll layer, a terrain or UI picture never does. Nothing new is drawn (ASSET RULE).';

export const VOCABULARY = Object.freeze({
  verdict: Object.freeze(['decor', 'not']),
  // pack-picture = the inventory picture the mount law hangs (TEXTURE.233/234 and a pack's own archives); world-flat = the
  // picture the item lies in the world as (DECOR2a); model = an ARCH3D record or a pack's mesh standing in for one;
  // mesh = a NIF / OBJ outside ARCH3D; mw-mesh = the Morrowind record the item map resolves from the player's own build
  look: Object.freeze(['pack-picture', 'world-flat', 'model', 'mesh', 'mw-mesh', 'texture', 'first-person', 'body-frame', 'paperdoll', 'ui', 'terrain', 'none']),
  display: Object.freeze(['wall-hook', 'rack', 'stand', 'shelf', 'case', 'floor', 'none']),
  size: Object.freeze(['small', 'medium', 'large']),
  slot: Object.freeze(['weapon', 'shield', 'armour', 'clothing', 'small', 'book', 'any']),
});
/** The catalogue's size bands over a radius in metres (systems/decor/decorCatalogue.js decorSize). */
export function sizeClass(radiusMetres) {
  if (!(radiusMetres > 0)) return null;
  if (radiusMetres < 0.5) return 'small';
  if (radiusMetres < 1.25) return 'medium';
  return 'large';
}
/** A hung picture's radius: half its longer side. */
export const pictureRadius = (w, h) => Math.max(w, h) / 2;

/** The display a decor item takes, by its ItemGroups name, and whether DECOR-B's take-down law applies (a weapon is
 *  taken off the wall to fight, a book off the shelf to read; a painting is art alone). The mount law today hangs the
 *  Weapons and Armor groups only (net/decorLaw.js decorIsMount); every other group stands as the owner's own thing
 *  (DECOR2a) - the fixture it is filed under here is DECOR-B's to honour. */
export const GROUP_RULES = Object.freeze({
  Weapons: { verdict: 'decor', display: ['wall-hook', 'rack'], functional: true, slot: 'weapon', why: 'a weapon hangs flat on a wall as its pack picture (DECOR2c) and comes down to fight' },
  Armor: { verdict: 'decor', display: ['wall-hook', 'stand'], functional: true, slot: 'armour', why: 'armour hangs as its pack picture (ARMOR-MOUNT) or dresses a stand, and comes down to wear' },
  Paintings: { verdict: 'decor', display: ['wall-hook'], functional: false, slot: 'any', why: 'a painting is wall art; the owner\'s own thing under DECOR2a, nothing to take down and use' },
  Books: { verdict: 'decor', display: ['shelf'], functional: true, slot: 'book', why: 'a book on a shelf comes down to read' },
  ReligiousItems: { verdict: 'decor', display: ['stand', 'shelf'], functional: false, slot: 'small', why: 'a relic on a pedestal or a shelf is art alone' },
  Jewellery: { verdict: 'decor', display: ['case', 'stand'], functional: true, slot: 'small', why: 'jewellery in a case comes out to wear' },
  Gems: { verdict: 'decor', display: ['case'], functional: false, slot: 'small', why: 'a gem in a case is art alone' },
  MensClothing: { verdict: 'decor', display: ['stand'], functional: true, slot: 'clothing', why: 'clothing dresses a stand as its world picture and comes off to wear (the paperdoll layer is no world look)' },
  WomensClothing: { verdict: 'decor', display: ['stand'], functional: true, slot: 'clothing', why: 'clothing dresses a stand as its world picture and comes off to wear (the paperdoll layer is no world look)' },
  UselessItems1: { verdict: 'decor', display: ['shelf'], functional: false, slot: 'small', why: 'a jar, a bottle, a sack is a shelf\'s or a floor\'s odds and ends, art alone' },
  UselessItems2: { verdict: 'not', display: [], functional: false, slot: null, why: 'a consumable or a material; it may stand as the owner\'s own thing (DECOR2a) but is no display piece' },
  Furniture: { verdict: 'not', display: [], functional: false, slot: null, why: 'the furnisher\'s piece: DECOR2b stands it as one of the game\'s own models, no display piece' },
  Drugs: { verdict: 'not', display: [], functional: false, slot: null, why: 'a consumable' },
  PlantIngredients1: { verdict: 'not', display: [], functional: false, slot: null, why: 'an ingredient' },
  PlantIngredients2: { verdict: 'not', display: [], functional: false, slot: null, why: 'an ingredient' },
  CreatureIngredients1: { verdict: 'not', display: [], functional: false, slot: null, why: 'an ingredient' },
  CreatureIngredients2: { verdict: 'not', display: [], functional: false, slot: null, why: 'an ingredient' },
  CreatureIngredients3: { verdict: 'not', display: [], functional: false, slot: null, why: 'an ingredient' },
  MiscellaneousIngredients1: { verdict: 'not', display: [], functional: false, slot: null, why: 'an ingredient' },
  MiscellaneousIngredients2: { verdict: 'not', display: [], functional: false, slot: null, why: 'an ingredient' },
  MetalIngredients: { verdict: 'not', display: [], functional: false, slot: null, why: 'an ingredient' },
  Maps: { verdict: 'not', display: [], functional: false, slot: null, why: 'a map is read, never kept (decorItems.js decorStandOf)' },
  Transportation: { verdict: 'not', display: [], functional: false, slot: null, why: 'a vehicle is no thing one carries (DECOR_OWN_NEVER_GROUPS)' },
  Deeds: { verdict: 'not', display: [], functional: false, slot: null, why: 'paper worth a house, kept back (DECOR_OWN_KEPT_BACK)' },
  Currency: { verdict: 'not', display: [], functional: false, slot: null, why: 'coin is a counter (DECOR_OWN_NEVER_GROUPS)' },
  QuestItems: { verdict: 'not', display: [], functional: false, slot: null, why: 'a quest\'s own item is not the player\'s to set down (DECOR_OWN_NEVER_GROUPS)' },
  MiscItems: { verdict: 'not', display: [], functional: false, slot: null, why: 'paper, a counter or a kept-back piece' },
  Unlisted: { verdict: 'not', display: [], functional: false, slot: null, why: 'no ItemGroups row claims the template' },
});

/** The rows that read other than their group - by template index (Daggerfall's 288, then the packs' and the port's own). */
export const TEMPLATE_RULES = Object.freeze({
  131: { verdict: 'not', display: [], functional: false, slot: null, why: 'ammunition - a weapon never hung (decorLaw DECOR_ARROW_TEMPLATE)' },
  132: { verdict: 'not', display: [], functional: false, slot: null, why: 'the book of the player\'s own spells, kept back (DECOR_OWN_KEPT_BACK)' },
  88: { verdict: 'decor', display: ['wall-hook'], functional: false, slot: 'small', why: 'a quiver hangs on a hook, art alone' },
  89: { verdict: 'decor', display: ['wall-hook'], functional: false, slot: 'small', why: 'a backpack hangs on a hook, art alone' },
  86: { verdict: 'decor', display: ['floor'], functional: false, slot: 'any', why: 'a sack stands on the floor, art alone' },
  87: { verdict: 'decor', display: ['floor'], functional: false, slot: 'any', why: 'a sack stands on the floor, art alone' },
  90: { verdict: 'decor', display: ['floor'], functional: false, slot: 'any', why: 'a chest stands on the floor, art alone (it holds nothing: the owner\'s own thing is no storage)' },
  92: { verdict: 'decor', display: ['floor'], functional: false, slot: 'any', why: 'a chest stands on the floor, art alone (it holds nothing: the owner\'s own thing is no storage)' },
  91: { verdict: 'decor', display: ['floor'], functional: false, slot: 'any', why: 'a wine rack stands on the floor, art alone' },
  247: { verdict: 'decor', display: ['wall-hook'], functional: true, slot: 'small', why: 'a torch in a wall bracket comes down to carry (its light is the catalogue\'s TEXTURE.210 light)' },
  248: { verdict: 'decor', display: ['shelf', 'wall-hook'], functional: true, slot: 'small', why: 'a lantern on a shelf or a hook comes down to carry' },
  253: { verdict: 'decor', display: ['shelf'], functional: true, slot: 'small', why: 'a candle on a shelf comes down to carry (lit as the catalogue lights it)' },
  246: { verdict: 'decor', display: ['shelf', 'floor'], functional: false, slot: 'small', why: 'a candelabra is a lit piece of furniture, art alone' },
  279: { verdict: 'decor', display: ['shelf'], functional: false, slot: 'small', why: 'parchment on a shelf, art alone' },
  250: { verdict: 'decor', display: ['shelf', 'floor'], functional: false, slot: 'small', why: 'a plant is a shelf\'s or a floor\'s greenery, art alone' },
  251: { verdict: 'decor', display: ['shelf', 'floor'], functional: false, slot: 'small', why: 'a plant is a shelf\'s or a floor\'s greenery, art alone' },
  266: { verdict: 'decor', display: ['floor'], functional: false, slot: 'any', why: 'a statue stands on the floor, art alone' },
  272: { verdict: 'decor', display: ['floor'], functional: false, slot: 'any', why: 'an altar stands on the floor, art alone' },
  273: { verdict: 'decor', display: ['floor'], functional: false, slot: 'any', why: 'a font stands on the floor, art alone' },
  270: { verdict: 'decor', display: ['wall-hook', 'stand'], functional: false, slot: 'weapon', why: 'a holy dagger hangs as a relic, art alone (its group is ReligiousItems: decorIsMount never hangs it as a weapon)' },
  274: { verdict: 'decor', display: ['case'], functional: false, slot: 'small', why: 'a soul gem in a case is art alone' },
  254: { verdict: 'not', display: [], functional: false, slot: null, why: 'a quest\'s own item (a telescope not the quest\'s would be shelf art - no such row exists)' },
  255: { verdict: 'not', display: [], functional: false, slot: null, why: 'a quest\'s own item (scales not the quest\'s would be shelf art - no such row exists)' },
  256: { verdict: 'not', display: [], functional: false, slot: null, why: 'a quest\'s own item (a globe not the quest\'s would be shelf art - no such row exists)' },
  // the packs' and the port's own rows (vendor/*/ItemTemplates.json, systems/professions/profTemplates.js)
  513: { group: 'Weapons' }, 514: { group: 'Weapons' },
  515: { group: 'Armor' }, 516: { group: 'Armor' }, 517: { group: 'Armor' }, 518: { group: 'Armor' }, 519: { group: 'Armor' }, 520: { group: 'Armor' },
  521: { group: 'Armor' }, 522: { group: 'Armor' }, 523: { group: 'Armor' }, 524: { group: 'Armor' }, 525: { group: 'Armor' }, 526: { group: 'Armor' },
  901: { verdict: 'decor', display: ['shelf'], functional: true, slot: 'small', why: 'the field alchemy kit on a shelf comes down to brew' },
  530: { verdict: 'decor', display: ['floor'], functional: false, slot: 'any', why: 'camping gear stands on the floor, art alone' },
  539: { verdict: 'decor', display: ['wall-hook', 'shelf'], functional: false, slot: 'small', why: 'a waterskin on a hook, art alone' },
  540: { verdict: 'decor', display: ['wall-hook', 'shelf'], functional: false, slot: 'small', why: 'a skillet on a hook, art alone' },
  9420: { verdict: 'decor', display: ['wall-hook', 'rack'], functional: true, slot: 'weapon', why: 'a fishing rod on the wall comes down to fish (not ItemGroups.Weapons: DECOR-B takes it by template)' },
  9421: { verdict: 'decor', display: ['wall-hook', 'rack'], functional: true, slot: 'weapon', why: 'a fishing rod on the wall comes down to fish (not ItemGroups.Weapons: DECOR-B takes it by template)' },
  1600: { verdict: 'decor', display: ['wall-hook', 'rack'], functional: true, slot: 'weapon', why: 'a tool on the wall comes down to work (not ItemGroups.Weapons: DECOR-B takes it by template)' },
  1601: { verdict: 'decor', display: ['wall-hook', 'rack'], functional: true, slot: 'weapon', why: 'a tool on the wall comes down to work (not ItemGroups.Weapons: DECOR-B takes it by template)' },
  1602: { verdict: 'decor', display: ['wall-hook', 'rack'], functional: true, slot: 'weapon', why: 'a tool on the wall comes down to work (not ItemGroups.Weapons: DECOR-B takes it by template)' },
  1603: { verdict: 'decor', display: ['wall-hook'], functional: true, slot: 'small', why: 'a net on a hook comes down to fish' },
  1606: { verdict: 'decor', display: ['wall-hook', 'rack'], functional: true, slot: 'weapon', why: 'a tool on the wall comes down to work (not ItemGroups.Weapons: DECOR-B takes it by template)' },
  1604: { verdict: 'decor', display: ['floor'], functional: false, slot: 'any', why: 'a wood bundle stands by the hearth, art alone' },
  1607: { verdict: 'decor', display: ['floor', 'shelf'], functional: false, slot: 'small', why: 'a basket stands on the floor, art alone' },
  9001: { verdict: 'decor', display: ['wall-hook'], functional: false, slot: 'small', why: 'a caught fish mounted on the wall - a trophy, art alone' },
  9002: { verdict: 'decor', display: ['wall-hook'], functional: false, slot: 'small', why: 'a caught fish mounted on the wall - a trophy, art alone' },
  9003: { verdict: 'decor', display: ['wall-hook'], functional: false, slot: 'small', why: 'a caught fish mounted on the wall - a trophy, art alone' },
  9004: { verdict: 'decor', display: ['wall-hook'], functional: false, slot: 'small', why: 'a caught fish mounted on the wall - a trophy, art alone' },
  9005: { verdict: 'decor', display: ['wall-hook'], functional: false, slot: 'small', why: 'a caught fish mounted on the wall - a trophy, art alone' },
  9006: { verdict: 'decor', display: ['wall-hook'], functional: false, slot: 'small', why: 'a caught fish mounted on the wall - a trophy, art alone' },
  9007: { verdict: 'decor', display: ['wall-hook'], functional: false, slot: 'small', why: 'a caught fish mounted on the wall - a trophy, art alone' },
  543: { verdict: 'decor', display: ['case'], functional: true, slot: 'small', why: 'a bracelet in a case comes out to wear' },
  544: { verdict: 'decor', display: ['wall-hook'], functional: true, slot: 'small', why: 'a hook and rope on the wall comes down to climb' },
  547: { verdict: 'decor', display: ['case', 'shelf'], functional: false, slot: 'small', why: 'the guild\'s mark in a case, art alone' },
  1770: { verdict: 'decor', display: ['shelf'], functional: true, slot: 'book', why: 'a journal on a shelf comes down to read' },
  1771: { verdict: 'decor', display: ['wall-hook'], functional: true, slot: 'small', why: 'a hook and rope on the wall comes down to climb' },
  1772: { verdict: 'decor', display: ['shelf'], functional: false, slot: 'small', why: 'a mortar on a shelf, art alone' },
  603: { verdict: 'decor', display: ['wall-hook', 'rack'], functional: true, slot: 'weapon', why: 'a knife on the wall comes down to skin (not ItemGroups.Weapons: DECOR-B takes it by template)' },
  678: { verdict: 'decor', display: ['case'], functional: false, slot: 'small', why: 'a gem in a case is art alone' },
  696: { verdict: 'decor', display: ['floor'], functional: false, slot: 'any', why: 'a mason\'s stone piece stands on the floor, art alone (the model it stands as is the mason law\'s, PROF11)' },
  697: { verdict: 'decor', display: ['floor'], functional: false, slot: 'any', why: 'a mason\'s stone piece stands on the floor, art alone (the model it stands as is the mason law\'s, PROF11)' },
  698: { verdict: 'decor', display: ['floor'], functional: false, slot: 'any', why: 'a mason\'s stone piece stands on the floor, art alone (the model it stands as is the mason law\'s, PROF11)' },
  699: { verdict: 'decor', display: ['floor'], functional: false, slot: 'any', why: 'a mason\'s stone piece stands on the floor, art alone (the model it stands as is the mason law\'s, PROF11)' },
});
/** A pack's or the port's own row with no rule of its own: a material, a food, a drug, a tool kept in the pocket. */
export const CUSTOM_DEFAULT = Object.freeze({ verdict: 'not', display: [], functional: false, slot: null, why: 'a pack\'s or the port\'s own consumable, material or pocket piece; no display piece' });

/** Which Daggerfall template a world picture names - the 207 arms flats are named after the items that lie as them. */
export const ARMS_ARCHIVE = 207;
/** The pack-picture archives the mount law hangs: the male and female weapon sheets. */
export const WEAPON_PICTURE_ARCHIVES = Object.freeze([233, 234]);
export const ARTIFACT_PICTURE_ARCHIVES = Object.freeze([432, 433]);

/** The display FIXTURES among Daggerfall's own models - what DECOR-B hangs slots on. A shelf holds small things; a
 *  pedestal one piece; the knight's armour is the armour stand; a cabinet or a wardrobe holds a thing out of sight. */
export const FIXTURE_MODELS = Object.freeze([
  { model: 74226, name: 'Armour stand (the knight\'s armour)', display: 'stand', slots: [{ kind: 'armour', count: 7, fit: ['small', 'medium'] }], visible: true, note: 'BLOCKS.BSA tag AMR; a full suit - cuirass, helm, greaves, boots, gauntlets, two pauldrons' },
  { model: 74082, name: 'Pedestal, wood and marble', display: 'stand', slots: [{ kind: 'small', count: 1, fit: ['small'] }], visible: true, note: 'tag TRP' },
  { model: 74086, name: 'Pedestal, marble', display: 'stand', slots: [{ kind: 'small', count: 1, fit: ['small'] }], visible: true, note: 'tag TSP' },
  { model: 74091, name: 'Pedestal, stone', display: 'stand', slots: [{ kind: 'small', count: 1, fit: ['small'] }], visible: true, note: 'tag HT3' },
  { model: 74237, name: 'Pedestal, wooden', display: 'stand', slots: [{ kind: 'small', count: 1, fit: ['small'] }], visible: true, note: 'tag PED' },
  { model: 74800, name: 'Hanging, large', display: 'wall-hook', slots: [{ kind: 'shield', count: 1, fit: ['small', 'medium'] }], visible: true, note: 'tag LRG; a banner backing a shield' },
  { model: 74804, name: 'Hanging, large', display: 'wall-hook', slots: [{ kind: 'shield', count: 1, fit: ['small', 'medium'] }], visible: true, note: 'tag LRG' },
  { model: 74806, name: 'Hanging, large', display: 'wall-hook', slots: [{ kind: 'shield', count: 1, fit: ['small', 'medium'] }], visible: true, note: 'tag LRG' },
  { model: 75800, name: 'Hanging, small', display: 'wall-hook', slots: [{ kind: 'shield', count: 1, fit: ['small'] }], visible: true, note: 'tag SRG' },
]);
/** The furniture families' fixtures by the tree's own tables: the shop shelves (shopStock.js) and the house containers
 *  World Tooltips names (worldTooltips.js) - a cabinet holds a thing out of sight, a crate or a chest is storage, not a fixture. */
export const CONTAINER_FIXTURES = Object.freeze({
  Shelf: { display: 'shelf', slots: [{ kind: 'small', count: 6, fit: ['small'] }, { kind: 'book', count: 6, fit: ['small'] }], visible: true },
  Cabinets: { display: 'case', slots: [{ kind: 'any', count: 4, fit: ['small'] }], visible: false },
  Wardrobe: { display: 'case', slots: [{ kind: 'clothing', count: 4, fit: ['small', 'medium'] }], visible: false },
  Dresser: { display: 'case', slots: [{ kind: 'small', count: 4, fit: ['small'] }], visible: false },
  Cupboard: { display: 'case', slots: [{ kind: 'small', count: 4, fit: ['small'] }], visible: false },
});
export const SHOP_SHELF_FIXTURE = Object.freeze({ display: 'shelf', slots: [{ kind: 'small', count: 8, fit: ['small'] }, { kind: 'book', count: 8, fit: ['small'] }], visible: true });

/** Daggerfall's free-standing dungeon pieces (decorCatalogue.js DECOR_FREE_STANDING) read as display art - or not. */
export const FREE_STANDING_RULES = Object.freeze({
  74224: { verdict: 'decor', display: ['wall-hook', 'stand'], why: 'a sword (tag SWD) - wall art alone, no item of the owner\'s behind it', slot: 'weapon' },
  74227: { verdict: 'decor', display: ['wall-hook', 'stand'], why: 'a sword (tag SWD) - wall art alone, no item of the owner\'s behind it', slot: 'weapon' },
  74225: { verdict: 'decor', display: ['wall-hook', 'stand'], why: 'an axe (tag AXE) - wall art alone', slot: 'weapon' },
  74228: { verdict: 'decor', display: ['wall-hook', 'stand'], why: 'a crossbow (tag BW2) - wall art alone', slot: 'weapon' },
  74221: { verdict: 'not', display: [], why: 'the great crossbow (tag BOW) is a siege engine, 14 m across as ARCH3D measures it - a dungeon piece, never a hall\'s', slot: null },
  74226: { verdict: 'decor', display: ['stand'], why: 'the knight\'s armour (tag AMR) - the armour stand fixture, art alone until DECOR-B dresses it', slot: 'armour' },
  74800: { verdict: 'decor', display: ['wall-hook'], why: 'a large hanging (tag LRG) - a banner, wall art alone', slot: 'any' },
  74804: { verdict: 'decor', display: ['wall-hook'], why: 'a large hanging (tag LRG) - a banner, wall art alone', slot: 'any' },
  74806: { verdict: 'decor', display: ['wall-hook'], why: 'a large hanging (tag LRG) - a banner, wall art alone', slot: 'any' },
  75800: { verdict: 'decor', display: ['wall-hook'], why: 'a small hanging (tag SRG) - a banner, wall art alone', slot: 'any' },
  62323: { verdict: 'decor', display: ['floor'], why: 'a statue (tag ST0-ST3) stands on the floor, art alone', slot: 'any' },
  62324: { verdict: 'decor', display: ['floor'], why: 'a statue (tag ST0-ST3) stands on the floor, art alone', slot: 'any' },
  62325: { verdict: 'decor', display: ['floor'], why: 'a statue (tag ST0-ST3) stands on the floor, art alone', slot: 'any' },
  62326: { verdict: 'decor', display: ['floor'], why: 'a statue (tag ST0-ST3) stands on the floor, art alone', slot: 'any' },
  62327: { verdict: 'decor', display: ['floor'], why: 'a statue (tag ST0-ST3) stands on the floor, art alone', slot: 'any' },
  62328: { verdict: 'decor', display: ['floor'], why: 'a statue (tag ST0-ST3) stands on the floor, art alone', slot: 'any' },
  62329: { verdict: 'decor', display: ['floor'], why: 'a statue (tag ST0-ST3) stands on the floor, art alone', slot: 'any' },
  62330: { verdict: 'decor', display: ['floor'], why: 'a statue (tag ST0-ST3) stands on the floor, art alone', slot: 'any' },
  74082: { verdict: 'decor', display: ['floor'], why: 'a pedestal (tag TRP) - the stand fixture', slot: 'small' },
  74086: { verdict: 'decor', display: ['floor'], why: 'a pedestal (tag TSP) - the stand fixture', slot: 'small' },
  74091: { verdict: 'decor', display: ['floor'], why: 'a pedestal (tag HT3) - the stand fixture', slot: 'small' },
  74237: { verdict: 'decor', display: ['floor'], why: 'a pedestal (tag PED) - the stand fixture', slot: 'small' },
  74229: { verdict: 'decor', display: ['floor'], why: 'the arcane cage (tag ARC) - a floor piece, art alone', slot: 'any' },
  60512: { verdict: 'not', display: [], why: 'a boulder (tag ST1/ST9) - the cave\'s own rock', slot: null },
  60520: { verdict: 'not', display: [], why: 'a boulder (tag ST1/ST9) - the cave\'s own rock', slot: null },
  62317: { verdict: 'not', display: [], why: 'the marble arch (tag XA2) - architecture', slot: null },
  62318: { verdict: 'not', display: [], why: 'a wooden beam (tag BM0/BM1) - architecture', slot: null },
  62319: { verdict: 'not', display: [], why: 'a wooden beam (tag BM0/BM1) - architecture', slot: null },
  62321: { verdict: 'not', display: [], why: 'a wooden beam (tag BM0/BM1) - architecture', slot: null },
  74009: { verdict: 'not', display: [], why: 'a marble column (tag CLM) - architecture', slot: null },
  74201: { verdict: 'not', display: [], why: 'a marble column (tag CLM) - architecture', slot: null },
  74069: { verdict: 'not', display: [], why: 'the stone casket (tag CAS) - a tomb\'s, no home\'s', slot: null },
  74071: { verdict: 'not', display: [], why: 'a marble coffin (tag BCH/BCX/LID) - a tomb\'s, no home\'s', slot: null },
  74072: { verdict: 'not', display: [], why: 'a marble coffin (tag BCH/BCX/LID) - a tomb\'s, no home\'s', slot: null },
  74073: { verdict: 'not', display: [], why: 'a marble coffin (tag BCH/BCX/LID) - a tomb\'s, no home\'s', slot: null },
  74094: { verdict: 'not', display: [], why: 'the domed pavilion (tag MAN) - architecture', slot: null },
  99800: { verdict: 'not', display: [], why: 'an arrow lying where Daggerfall left it (tag ARW) - the archers\' shot', slot: null },
});

/** The source-level verdicts for the vendored packs and public art whose files are categorically no display art - a
 *  row each, so nothing walked is passed over in silence. A pack absent here with pictures is walked file by file. */
export const SOURCE_RULES = Object.freeze({
  'vendor/shield-widget': { look: 'first-person', why: 'first-person shield sheets, drawn from the player\'s eye at the bottom of the screen; a shield still hangs through its item picture or mesh' },
  'vendor/weapon-widget': { look: 'first-person', why: 'first-person weapon sheets (173 in the bundle, vendored when M2-3 lands them) - drawn from the player\'s eye' },
  'vendor/layered-armor': { look: 'body-frame', why: 'the on-foot body\'s worn-armour frames (Layered Gearing); the armour hangs by its pack picture, not by its body layer' },
  'vendor/eye-of-the-beholder': { look: 'body-frame', why: 'the on-foot body frames' },
  'vendor/class-skins': { look: 'body-frame', why: 'class body frames' },
  'vendor/khajiit-suit-paperdoll': { look: 'paperdoll', why: 'paperdoll pictures' },
  'vendor/vampire-diversity': { look: 'body-frame', why: 'vampire faces and body frames' },
  'vendor/reanimated-animals': { look: 'body-frame', why: 'animal frames (TEXTURE.201) - a creature, no display piece' },
  'vendor/handheld-torches': { look: 'first-person', why: 'first-person torch sheets' },
  'vendor/dynamic-skies': { look: 'terrain', why: 'sky, star and cloud pictures' },
  'vendor/seasons-iliac-bay': { look: 'terrain', why: 'seasonal nature flats - the climate\'s own, the catalogue\'s Trees and plants' },
  'vendor/det': { look: 'texture', why: 'texture replacements over the classic archives, no piece of their own' },
  'vendor/dungeon-traps': { look: 'texture', why: 'trap textures built from the dungeon\'s own floor and wall; the traps are MB-L2\'s palette' },
  'vendor/tempered-interiors': { look: 'texture', why: 'texture swaps over existing furniture (the bed, the wardrobe, the carpet, the tapestry) - the hanging is the catalogue\'s, the cloth is a kit' },
  'vendor/blood-n-dirt': { look: 'texture', why: 'a decal mask' },
  'vendor/horse-cart-and-cargo': { look: 'world-flat', why: 'cart and cargo flats - a vehicle (DECOR_OWN_NEVER_GROUPS Transportation)' },
  'vendor/detailed-ships': { look: 'world-flat', why: 'ship flats (DET archives 1210/1230) - the town mods\' furnishings (decorMods.js), not display art' },
  'vendor/killer-instincts': { look: 'ui', why: 'HUD pictures' },
  'vendor/penwick-papers': { look: 'ui', why: 'HUD and item pictures; the pack\'s items are indexed by template (1770-1772)' },
  'vendor/first-person-lighting': { look: 'first-person', why: 'the first-person flare and tint pictures; the flare item (1773) is a consumable' },
  'vendor/fishing-framework': { look: 'pack-picture', why: 'the rods\' and bait\'s item pictures (archive 56791) - indexed by template (9420-9422)' },
  'vendor/foraging': { look: 'pack-picture', why: 'the tools\' item pictures (archives 11600-11606) - indexed by template (1600-1611)' },
  'vendor/field-alchemical-kit': { look: 'pack-picture', why: 'the kit\'s item picture (archive 901) - indexed by template' },
  'vendor/climates-calories': { look: 'pack-picture', why: 'item pictures (archives 538/539 and classic records) - indexed by template (530-540)' },
  'vendor/paints-and-dyes': { look: 'pack-picture', why: 'paint and dye item pictures - consumables (555/556)' },
  'vendor/skulduggery': { look: 'pack-picture', why: 'item pictures (archives 543-547) - indexed by template' },
  'vendor/thieves-guild-pimps-and-pushers-items': { look: 'pack-picture', why: 'drug item pictures (archives 1560-1567) - consumables' },
  'vendor/iliac-puddle-no-more': { look: 'pack-picture', why: 'the fish pictures over TEXTURE.216 records 41-47 - indexed by template (9001-9007, trophies)' },
  'vendor/trespasser': { look: 'pack-picture', why: 'the thieves\' tools picture - a pocket tool (1340)' },
  'vendor/windfall': { look: 'ui', why: 'window pictures' },
  'vendor/tail-of-argonia': { look: 'ui', why: 'window pictures' },
  'vendor/travel-options': { look: 'ui', why: 'window pictures' },
  'vendor/red-lantern-guild': { look: 'ui', why: 'guild window pictures' },
  'vendor/bards-and-balladeers': { look: 'ui', why: 'window pictures' },
  'vendor/climbing-overhaul': { look: 'ui', why: 'the climb meter' },
  'vendor/come-sail-away': { look: 'texture', why: 'ship textures; its two items (1320/1321) are parts and a deed' },
  'vendor/daggerfall-arena': { look: 'model', why: 'the arena\'s own architecture (ARENA-3), no display piece' },
  'vendor/low-poly-trees': { look: 'model', why: 'trees - the climate\'s nature' },
  'vendor/windmills-kamer': { look: 'model', why: 'the mill - its sails turn; no street piece (decorCatalogue isStreetPiece)' },
  'vendor/vorbis-fsb-setups': { look: 'none', why: 'sound setups' },
  'vendor/world-of-daggerfall': { look: 'model', why: 'location prefabs - the World lane\'s, placed as locations not pieces' },
  'vendor/physical-items': { look: 'none', why: 'no art of its own: the world draws each dropped item\'s own picture' },
  'public/art/grimoire-ui': { look: 'ui', why: 'the Grimoire UI\'s panels, fonts and buttons' },
  'public/art/dfu-icons': { look: 'ui', why: 'cursor icons' },
  'public/art/dfu-cursor': { look: 'ui', why: 'the cursor' },
  'public/art/vanilla-enhanced': { look: 'terrain', why: 'ground tiles' },
  'public/art/sands-of-the-alikr': { look: 'terrain', why: 'desert ground tiles' },
  'public/art/snowfall': { look: 'terrain', why: 'winter ground tiles' },
  'public/art/roleplay-realism': { look: 'ui', why: 'the mod\'s buttons and its TEXTURE.197 flats (a well\'s bucket, a ladder) - no display piece' },
  'public/art': { look: 'ui', why: 'the climb hands, the held map and the Grimoire desk - UI pictures' },
});

/** The sources the index cannot walk yet - the packs other lanes have not landed; the builder keeps a pending row for
 *  each so a re-run after they land finds its place. (GATE-6J, 2026-11-30: M2-3's two Tome of Battle packs landed and the
 *  index walks them under vendor/ - their pending rows left.) */
export const PENDING_SOURCES = Object.freeze([
  { id: 'pending/rosys-resources', title: 'Rosy\'s Resources (M2-13)', verdict: 'pending', look: 'model', why: '147 PNG, 24 DAE, 2 FBX, 71 prefabs of furniture and props - every piece gets its verdict row when M2-13 vendors it; expected display art among them (its prefabs are the DIEP furniture pieces the plan makes player decor)' },
  { id: 'pending/weapon-widget-textures', title: 'Weapon Widget 1.6.5 sheets (M2-3)', verdict: 'not', look: 'first-person', why: '173 first-person sheets, not vendored today (the clone carries the manifest and settings) - not decor by the plan\'s rule' },
]);

/** The names a diverse-weapons file carries beside its record: the material suffixes (and the bare file = iron / the
 *  template's own). */
export const MATERIAL_SUFFIX_RE = /_([A-Z][a-z]+)\.png$/;
export const WEAPON_MATERIAL_NAMES = Object.freeze(['Iron', 'Steel', 'Silver', 'Elven', 'Dwarven', 'Mithril', 'Adamantium', 'Ebony', 'Orcish', 'Daedric']);
export const ARMOR_MATERIAL_NAMES = Object.freeze(['Leather', 'Chain', 'Iron', 'Steel', 'Silver', 'Elven', 'Dwarven', 'Mithril', 'Adamantium', 'Ebony', 'Orcish', 'Daedric']);

/** The palette an entry's display maps to: what a placed instance may attach to, and the RW kind. */
export const DISPLAY_ATTACH = Object.freeze({ 'wall-hook': ['wall'], rack: ['floor', 'wall'], stand: ['floor'], shelf: ['floor', 'wall'], case: ['floor'], floor: ['floor'] });
