// Tempered Interiors 0.81 - Textures.cs + TexturesExtension off the IL: the mod's nineteen pictures by the enum that
// names them, the DREAM test that decides whether they are drawn halved, and the texture the laws hand a material.
export const TEMPERED_VENDOR = 'tempered-interiors';
/** TemperedInteriors.Textures, in the enum's order (0..18). */
export const TEMPERED_TEXTURES = Object.freeze([
  'BedEndHi', 'BedEndLow', 'BedSideHi', 'BedSideLow', 'BedTopHi', 'BedTopLow',
  'WardrobeFrontHi', 'WardrobeFrontEdgeHi', 'WardrobeSideEdgeHi', 'WardrobeSideHi',
  'DoorHi', 'CarpetLow', 'CarpetEdgeLow1', 'CarpetEdgeLow2', 'TapestryLow',
  'Cord', 'Chain', 'Stain', 'FoodBit',
]);
export const TEX = Object.freeze(Object.fromEntries(TEMPERED_TEXTURES.map((n, i) => [n, i])));
// The port's own archive for the mod's pictures (the LAMP_ARCHIVE / DET_PICTURE_ARCHIVE idiom): record = enum index.
export const TEMPERED_ARCHIVE = 11700;
export const temperedTextureFile = (i) => `vendor/${TEMPERED_VENDOR}/Textures/${TEMPERED_TEXTURES[i]}.png`;

/** TemperedInteriorsMod::Start [IL_0337]: ModManager.GetMod("DREAM - TEXTURES") != null. */
export const DREAM_TEXTURES_TITLE = 'DREAM - TEXTURES';
export const usingHiResTextures = (attached) => (attached ?? []).some((m) => String(m?.title ?? '').trim().toUpperCase() === DREAM_TEXTURES_TITLE);

/**
 * Utility::GetStashedTexture [IL_2204 / IL_226c]: the picture a swap paints - one of the mod's own (by enum index) or a
 * classic archive record - halved (ScaleTextureDown, IL_24ec) when `lowRes`, which is "DREAM - TEXTURES is not
 * attached". The port never writes a halved picture: `halve` is the draw's to honour through the next mip level.
 */
export const modTexture = (i, lowRes = false) => Object.freeze({ archive: TEMPERED_ARCHIVE, record: i, halve: !!lowRes });
export const classicTexture = (archive, record, lowRes = false) => Object.freeze({ archive, record, halve: !!lowRes });
