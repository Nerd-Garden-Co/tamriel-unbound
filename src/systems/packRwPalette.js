// MB-W: the Raven Wright palettes of the plain packs - a world pack's location and building records as
// the entries the RW World lane opens and edits, an Img pack's pictures as the entries the doll draws. Pure over a
// folder listing; `vendor/<pack>/rw-palette.json` is each written out (tools/mbwRwPalette.mjs, test-pinned equal).
/** The palette file's format, every pack's (tempered-interiors' kits.js names the same). */
export const RW_PALETTE_FORMAT = 'tuo-rw-palette';

const LOCATION_NEW = /^locationnew-([a-z0-9]+)-(\d+)\.json$/;
const BUILDING = /^(.+?\.RMB)-(\d+)-building(\d+)\.json$/;
const IMG = /^([A-Za-z0-9_]+)\.IMG\.png$/i;

/**
 * A world pack's entries: `locationnew-<name>-<region>.json` as `location` kits (the reader's name, region, ids, map
 * pixel, grid and dungeon from `summaries[file]`), `<BLOCK>.RMB-<index>-building<n>.json` as `building` kits.
 * @param {string} vendor @param {string} version @param {string[]} files @param {Record<string, any>} summaries
 */
export function worldPackPalette(vendor, version, files, summaries = {}) {
  const kits = [];
  for (const f of [...files].sort()) {
    const s = summaries[f] ?? {};
    let m;
    if ((m = LOCATION_NEW.exec(f))) {
      kits.push({
        id: `${vendor}.${m[1]}`, kind: 'location', title: s.name ? `${s.name} (${s.regionName ?? `region ${m[2]}`})` : f,
        law: 'worldDataReplacement.js getDFRegionAdditionalLocationData (a new location appended to its region)',
        assets: [`vendor/${vendor}/WorldData/${f}`], target: `region ${m[2]}: a new location${s.pixel ? ` at map pixel ${s.pixel[0]},${s.pixel[1]}` : ''}`,
        settings: {}, record: { mapId: s.mapId ?? null, locationId: s.locationId ?? null, locationType: s.locationType ?? null, dungeonType: s.dungeonType ?? null, grid: s.grid ?? null, buildings: s.buildings ?? null, dungeonBlocks: s.dungeonBlocks ?? null },
      });
    } else if ((m = BUILDING.exec(f))) {
      kits.push({
        id: `${vendor}.${m[1].slice(0, -4).toLowerCase()}-${m[2]}-building${m[3]}`, kind: 'building', title: `${m[1]} record ${m[3]} (BLOCKS.BSA ${m[2]})`,
        law: 'worldDataReplacement.js getBuildingReplacementData (ReplaceRmbBlockBuildingData: the record\'s two halves and its building data)',
        assets: [`vendor/${vendor}/WorldData/${f}`], target: `block ${m[1]} at BLOCKS.BSA index ${m[2]}, record ${m[3]}`,
        settings: {}, record: { factionId: s.factionId ?? null, buildingType: s.buildingType ?? null, quality: s.quality ?? null, interiorModels: s.interiorModels ?? null },
      });
    }
  }
  return {
    format: RW_PALETTE_FORMAT, pack: vendor, version, law: 'src/scenes/modWorldData.js (the loose WorldData arm) - the RW World lane opens and edits the files themselves',
    record: { placed_by: 'rw', kit: '<id>', edit: 'the RW World lane opens the asset file; a saved edit is the file (pack kind world)' },
    kits,
  };
}

/** An Img pack's entries: every `<NAME>.IMG.png` as an `img` kit the doll (or any screen asking that name) draws. */
export function imgPackPalette(vendor, version, files, what = (name) => `IMG ${name}`) {
  const kits = [];
  for (const f of [...files].sort()) {
    const m = IMG.exec(f);
    if (!m) continue;
    const name = `${m[1].toUpperCase()}.IMG`;
    kits.push({ id: `${vendor}.${m[1].toLowerCase()}`, kind: 'img', title: what(name), law: 'packImg.js packImgImage (the Img arm: the whole picture by name, behind the pack\'s switch)', assets: [`vendor/${vendor}/Textures/Img/${f}`], target: `the IMG picture ${name}`, settings: {} });
  }
  return {
    format: RW_PALETTE_FORMAT, pack: vendor, version, law: 'src/systems/packImg.js packImgImage',
    record: { placed_by: 'rw', kit: '<id>', note: 'a screen picture, not a placed thing: the pack switched on draws it wherever the name is asked' },
    kits,
  };
}
