// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - townPlaces (tools/world-carve.mjs, WORLD.JS TIDY 3).
// makeTownPlaces(deps) takes the host names the moved text captured, by name, and gives back the definitions world.js binds where they stood.
// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).
import { walkerRace } from '../../characters/mobile/mobilePerson.js';
import { longitudeLatitudeToMapPixel } from '../../formats/mapsFile.js';
import { transformedAabb } from '../../render/frustum.js';
import { ALL_YARD_KINDS, isYardTown, yardKeeper } from '../../systems/merchantYards.js';
import { PORT_SITE_ORDER, isPortTown, portKeeper, portPlaceName } from '../../systems/portPlaces.js';
import { hasPort } from '../../systems/travel/travelPorts.js';
import { ARENA_BLOCK } from '../../world/arena/arenaCity.js';
import { classicModelIdOf, customModelFor, customModelNeeds, hasCustomModel } from '../../world/customModels.js';
import { flatFieldFor } from '../../world/flatFields.js';
import { layoutLocation } from '../../world/locationLayout.js';
import { MONUMENT_KEEP_M, craftYardSitesOn, placedModelBox, townGroundOf, yardMeasuresOf, yardSitesOn } from '../../world/merchantYards/merchantYardSites.js';
import { portSitesOn, portTownOnSea, seaBearing, seaField, townSeaOf } from '../../world/portSites.js';
import { collectBlockFlats } from '../../world/rmbFlats.js';
import { BODY } from '../../world/windmillMesh.js';
import { windmillsOn } from '../../world/windmills.js';
import { modelFootRects } from '../homeYards.js';
import { palaceIn } from './pixels.js';

export function makeTownPlaces({ archAabb, blocks, dfMeshSize, maps, openSea }) {
  /**
   * Whether a town stands the port's places (systems/portPlaces.js isPortTown): a port by its own data (Travel
   * Options' hand-written harbours, travelPorts.js hasPort, or Daggerfall's PortTownAndUnknown byte) that the open
   * sea bears on (world/portSites.js portTownOnSea: the open sea within SEA_RING, the ring its bearing is read off;
   * the data alone stood a shipyard and a lighthouse at the middle of 36 region capitals, beside a pond in Ilessan
   * Hills' blocks). Never a seat's members' harbour (hasPortFor's word is one guild's, and every client stands the
   * same shipyard), and never csaIsPortTown, declared below the stream.
   */
  const portOnSea = (dfLocation) => portTownOnSea(dfLocation, hasPort, openSea);

  const _yardMemo = new Map();   // mapId -> { sig, sites, ports }, the latest few towns

  const _yardBoxes = new Map();   // a registered model's local box, by id

  /** + SHIPYARDS: A TOWN'S PLACES - its yards placed on its ground as they always were (townGroundOf, then
   *  yardSitesOn - yardSitesOf's own two steps; the joinery last, on what the port left - craftYardSitesOn),
   *  and a port town's shipyard and lighthouse on what they left (portSitesOn
   *  off the sea: the town's own shoreline cells, else the sea's bearing off the map pixels round it - seaPixel), each
   *  keyed by the town and its kind, with its keepers (systems/portPlaces.js portKeeper - the shipyard's crewmaster beside
   *  its shipmaster), its name and the town's people. One memo a town, keyed by its measures and whether it is a port;
   *  one call a build (AUDIT SHIPYARDS L3-3: the yards' and the port's each asked it whole). */
  function townPlacesFor(dfLocation, lefaySpot, people, loc = null) {
    try {
      const yl = loc && windmillsOn() ? loc : layoutLocation(dfLocation, maps, blocks, { enhanced: true, windmills: true });
      const measures = {
        ...yardMeasuresOf(yl, {
          boxOf: (id, at) => placedModelBox(id, at, {
            custom: (cid) => (hasCustomModel(cid) && !customModelNeeds(cid).length ? customModelFor(cid)?.positions ?? null : null),
            classic: (cid) => dfMeshSize(classicModelIdOf(cid)),
            cache: _yardBoxes,
          }),
          fieldOf: (id) => flatFieldFor(id),
          millBox: (at) => { const box = transformedAabb(archAabb('millBody', BODY.positions), at); return [box[0], box[2], box[3], box[5]]; },
          flatsOf: (b) => collectBlockFlats(b.dfBlock, 0),
          closedBlock: (b) => b.blockName === ARENA_BLOCK || palaceIn(b),
        }),
        keep: lefaySpot ? [[lefaySpot.x, lefaySpot.z, MONUMENT_KEEP_M]] : [],
      };
      const mapId = (dfLocation.mapTableData?.mapId ?? 0) >>> 0, regionIndex = dfLocation.regionIndex ?? 0, race = walkerRace(people, dfLocation.regionIndex);
      const yardTown = isYardTown(dfLocation), port = isPortTown(dfLocation, portOnSea(dfLocation));
      const sig = `${JSON.stringify(measures)}|${yardTown ? 'yards' : ''}|${port ? 'port' : ''}`;
      let memo = _yardMemo.get(mapId);
      if (!memo || memo.sig !== sig) {
        const g = townGroundOf(yl, measures);
        const sites = g && yardTown ? yardSitesOn(g) : [];
        let ports = [];
        if (g && port) {
          const lp = longitudeLatitudeToMapPixel(dfLocation.mapTableData.longitude, dfLocation.mapTableData.latitude);
          const bearing = seaBearing(lp.x, lp.y, openSea);   // AUDIT SHIPYARDS U2: and the town's own water against it is no sea; nor a lake the map draws
          ports = portSitesOn(g, seaField(g.width, g.height, townSeaOf(yl, bearing), bearing));
        }
        if (g && yardTown) sites.push(...craftYardSitesOn(g));   // the joinery on what the yards and the port left - none of theirs moves
        memo = { sig, sites, ports };
        _yardMemo.delete(mapId);
        _yardMemo.set(mapId, memo);
        while (_yardMemo.size > 8) _yardMemo.delete(_yardMemo.keys().next().value);
        if (yardTown && memo.sites.length < ALL_YARD_KINDS.length) console.log(`[yards] ${dfLocation.name}: no room for ${ALL_YARD_KINDS.filter((k) => !memo.sites.some((t) => t.kind === k)).join(' or ')}`);
        if (port && memo.ports.length < PORT_SITE_ORDER.length) console.log(`[port] ${dfLocation.name}: no room for its ${PORT_SITE_ORDER.filter((k) => !memo.ports.some((t) => t.kind === k)).join(' or its ')}`);
      }
      const shipmaster = portKeeper(mapId, 'shipyard', regionIndex), crewmaster = portKeeper(mapId, 'crewhall', regionIndex), lightkeeper = portKeeper(mapId, 'lighthouse', regionIndex);
      return {
        yards: memo.sites.map((t) => ({ ...t, key: `${mapId}:${t.kind}`, mapId, regionIndex, race, keeper: yardKeeper(mapId, t.kind, regionIndex) })),
        ports: memo.ports.map((t) => {
          const keeper = t.kind === 'lighthouse' ? lightkeeper : shipmaster;
          return {
            ...t, key: `${mapId}:${t.kind}`, mapId, regionIndex, race, townName: dfLocation.name, keeper,
            name: portPlaceName(t.kind, { keeperName: keeper.name, townName: dfLocation.name }),
            ...(t.kind === 'shipyard' ? { crewmaster, crewName: portPlaceName('crewhall', { keeperName: crewmaster.name }) } : {}),
          };
        }),
      };
    } catch (e) { console.warn('[yards] the town\'s yards would not place', e?.message ?? e); return { yards: [], ports: [] }; }
  }

  /** each model's ground seen from above (homeYards.js modelFootRects), in its own frame - measured once. */
  const modelFeet = new Map();

  const modelFeetOf = (id, cpu) => {
    let rs = modelFeet.get(id);
    if (!rs) modelFeet.set(id, rs = modelFootRects(cpu.positions, cpu.indices));
    return rs;
  };
  return { portOnSea, _yardMemo, _yardBoxes, townPlacesFor, modelFeet, modelFeetOf };
}
