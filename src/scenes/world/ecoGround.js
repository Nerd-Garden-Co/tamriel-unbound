// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - ecoGround (tools/world-carve.mjs, WORLD.JS TIDY 3).
// makeEcoGround(deps) takes the host names the moved text captured, by name, and gives back the definitions world.js binds where they stood.
// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).
import { grassRecordsOf, tileMeanColour } from '../../render/labGrass.js';
import { dfmodGroundLayers } from '../../systems/dfmodTextures.js';
import { carryPuddleMask, markPuddleWater } from '../../world/puddleMask.js';

export function makeEcoGround({ getTexture, grassRecords, groundDrawnMeans, groundMeanColour, groundPuddles, labGrass, renderer }) {
  /** ECOTONE1: a border pixel's neighbours for its ground's draw (renderer.drawTerrain's `eco`) - their sets as the
   *  renderer holds them now. Null for a pixel with none, and while any of them is missing (the pixel's hold keeps them,
   *  so only a set dropped under a rebuild): the ground draws its own set alone then, as before the blend. */
  const ecoDraw = (p) => {
    const e = p.eco;
    if (!e) return null;
    for (let k = 0; k < 3; k++) {
      const a = e.archives[k];
      e.tex[k] = a == null ? null : renderer.tileArrays.get(a) ?? null;
      if (a != null && !e.tex[k]) return null;
    }
    return e;
  };

  /** R9: A GROUND ARCHIVE'S TILE SET, ready for a pixel's draw and its grass - held by the pixel's place (`hold`, its
   *  PLACE-LRU door), uploaded once (a texture mod's set first), the ground-sharpness tier on every cached set, and the
   *  grass's three tables learned. The pixel's own archive, and ECOTONE1's neighbours' at a climate border (the sets
   *  the ground's border samples - render/ecotoneGlsl.js). Moved here whole from the build, so both ask one home. */
  const loadGroundSet = async (groundArchive, hold) => {
    hold.tileArray(groundArchive); const groundTex = await getTexture(groundArchive);   // FIELD BUGS held BEFORE the cache is asked, so no sweep in the await frees what this pixel will draw
    if (!renderer.tileArrays.has(groundArchive)) {
      // the tile set a texture mod or pack dresses the archive with (TextureReader.GetTerrainTextureArray) first
      const modLayers = await dfmodGroundLayers(groundArchive, groundTex);
      const classic = [];
      for (let r = 0; r < groundTex.recordCount; r++) {
        classic.push(groundTex.getColor32(groundTex.getDFBitmap(r, 0), 0));
      }
      // a mod's tile set takes its puddles' shapes from the classic records (carryPuddleMask)
      const layers = modLayers ? carryPuddleMask(modLayers, markPuddleWater(classic)) : classic;
      renderer.uploadTileArray(groundArchive, modLayers ? layers : markPuddleWater(layers));   // a puddle record's water in its layer's alpha
      // AUDIT GRASS-LIT2 B2: the grass's colours off THESE layers - the ones drawn - and not a second ask of the mod
      // door, whose cache a mod indexed mid-session empties (another decode, maybe another mod's tiles than these)
      if (labGrass) groundDrawnMeans.set(groundArchive, modLayers ? modLayers.map(tileMeanColour) : null);
    }
    renderer.applyGroundSharpness();   // GRAIN AUDIT 1: the ground-sharpness tier lands on THIS load, on every cached archive - the cache outlives the scene
    // GR1: which of this archive's records are GRASS, from its own texels -
    // roads excluded by record, and a winter archive has no green base so
    // it yields none. AUDIT 49 F3: learned whenever MISSING, not only on a
    // tile-cache miss - the tile array cache lives on the renderer and
    // outlives this scene, so an archive the exterior host had uploaded
    // came back here cached, skipped the block above, and grew no grass.
    // GRASS-LIT2: the tile set that is DRAWN - an attached texture mod's (GROUND1, the cached promise the upload above
    // asked) - is what the grass's colour is taken off; asked BEFORE the three below are learned, so all three land in
    // one step and no pixel places a field against records whose colours are still on their way
    // AUDIT GRASS-LIT2 B2: the means taken at the upload above when it ran in this scene; asked of the door only for a
    // tile array an earlier scene uploaded (the renderer's cache outlives the scene)
    const drawnMeans = grassRecords.has(groundArchive) ? null
      : groundDrawnMeans.has(groundArchive) ? groundDrawnMeans.get(groundArchive)
      : (await dfmodGroundLayers(groundArchive, groundTex))?.map(tileMeanColour) ?? null;
    if (!grassRecords.has(groundArchive)) {
      const layers = [];
      for (let r = 0; r < groundTex.recordCount; r++) layers.push(groundTex.getColor32(groundTex.getDFBitmap(r, 0), 0));
      grassRecords.set(groundArchive, grassRecordsOf(layers));
      groundPuddles.set(groundArchive, markPuddleWater(layers));   // the blades ask the mask the pass draws by
      // each record's MEAN colour, for the grass root that stands on
      // it - averaged once, rather than sampled per blade. AUDIT 68 S17:
      // learned here, beside grassRecords (the tile cache outlives the
      // scene), and off the color32's texels - it read the object's length.
      // GRASS-LIT2: off the mod's tile where one dresses the archive - the
      // ground a blade stands in is the one drawn. Which records are grass
      // stays the classic file's question: a record means the same tile
      // under any picture of it.
      groundMeanColour.set(groundArchive, drawnMeans ?? layers.map(tileMeanColour));
    }
  };
  return { ecoDraw, loadGroundSet };
}
