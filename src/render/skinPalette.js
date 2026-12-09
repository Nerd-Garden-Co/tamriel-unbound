// @ts-check
// MWNPC1 : THE GPU SKIN'S PALETTE, ITS SHAPE IN ONE HOME. The palette is an RGBA32F texture the
// character vertex shader reads with texelFetch (renderer.js CHAR_SKIN_VS), written by formats/morrowind/mwGpuSkin.js
// writeSkinPalette and uploaded by renderer.js updateSkinPalette - three modules that must agree on where entry `e`
// lives, so the numbers are here and each of them imports them.

/**
 * Three texels an entry, 341 entries in a 1023-texel row, under the 1024 width every WebGL2 context takes. Entry `e`
 * sits at texel (3 x (e mod 341), floor(e / 341)).
 */
export const SKIN_PAL_ROW = 341;

/**
 * Every unit to 20 is somebody's (snow 16-20, cloud shadow 15, lane shadows 8 and 13-14, clusters 9-10, air 11-12,
 * billboard surface 6, water 1, 6, 7) and WebGL2 guarantees 32 combined units. It always holds a complete RGBA32F
 * texture (identity entry otherwise), because a sampler is used whether or not its branch runs.
 */
export const SKIN_PALETTE_UNIT = 21;
