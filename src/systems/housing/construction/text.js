// @ts-check
// the construction law's words - every refusal the build loop answers, keyed for the extractor.
import { t } from '../../textManager.js';

export const HOUSING_REFUSALS = Object.freeze({
  'housing-off': () => t('housing.refuse.off', 'Building is not open here.'),
  'housing-placer': () => t('housing.refuse.placer', 'Nobody is placing that.'),
  'housing-no-verdict': () => t('housing.refuse.noVerdict', 'This house has no word on who may build.'),
  'housing-guests': () => t('housing.build.refuse.guests', 'You cannot build while a guest is inside.'),
  'housing-no-hotspot': () => t('housing.refuse.noHotspot', 'There is no place to build that here.'),
  'housing-hotspot-taken': () => t('housing.refuse.taken', 'Something already stands there.'),
  'housing-no-piece': () => t('housing.refuse.noPiece', 'Nothing was chosen to build.'),
  'housing-family': () => t('housing.refuse.family', 'That piece does not go in this space.'),
  'housing-rank': () => t('housing.build.refuse.rank', 'Your building skill is not high enough for that.'),
  'housing-gold': () => t('housing.refuse.gold', 'You cannot afford that.'),
  'housing-materials': () => t('housing.refuse.materials', 'You lack the materials.'),
  'housing-free-piece': () => t('housing.refuse.freePiece', 'That piece was placed freely; take it down from the decorator.'),
});
export const housingRefusal = (why) => (HOUSING_REFUSALS[why] ?? (() => t('housing.build.refuse.other', 'You cannot build that.')))();
export const FAMILY_NAMES = Object.freeze({
  bed: () => t('housing.family.bed', 'Bed'), storage: () => t('housing.family.storage', 'Storage'), shelf: () => t('housing.family.shelf', 'Shelves'),
  furniture: () => t('housing.family.furniture', 'Table or seat'), light: () => t('housing.family.light', 'Light'), boxes: () => t('housing.family.boxes', 'Boxes and bottles'),
  books: () => t('housing.family.books', 'Books'), clothing: () => t('housing.family.clothing', 'Clothing'), misc: () => t('housing.family.misc', 'Odds and ends'),
  arms: () => t('housing.family.arms', 'Arms'), treasure: () => t('housing.family.treasure', 'Treasure'), decor: () => t('housing.family.decor', 'Decoration'),
  display: () => t('housing.family.display', 'Display'), 'rosy-small': () => t('housing.family.rosySmall', 'Small piece'),
  'rosy-medium': () => t('housing.family.rosyMedium', 'Furnishing'), 'rosy-large': () => t('housing.family.rosyLarge', 'Large furnishing'), 'rosy-flat': () => t('housing.family.rosyFlat', 'Set table or shelf'),
});
export const familyName = (family) => (FAMILY_NAMES[family] ?? (() => family))();
