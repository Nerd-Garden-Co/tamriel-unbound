// @ts-check
// Come Sail Away 2.1.3: the ports the deed knows. 2.1 asked each location's own byte
// (Exterior.ExteriorData.PortTownAndUnknown); 2.1.3 carries its own table - ComeSailAway.portLocationIds, 417 map ids
// baked into the assembly's .cctor - and IsNearPort asks `HasPort(summary)` over it: `Array.Exists(portLocationIds,
// id => id == MaskMapId(mapId))`, the id masked to its low twenty bits. The table is vendored as data
// (vendor/come-sail-away/Tables/portLocationIds.json, read off the DLL with tools/ilFieldData.py) and read here as the
// assembly reads it. It is Travel Options' port list number for number (systems/travel/travelPorts.js
// PORT_LOCATION_IDS: 417 ids, 378 once masked, every MAPS.BSA location flagged PortTownAndUnknown among them and
// Hazelnut's 35 more), which is why the host's csaIsPortTown (scenes/world.js), which already asks hasPortFor first,
// answers 2.1.3's question for every pixel.

/** Where the vendored table is served (a pin reads it off the disk). */
export const CSA_PORT_IDS_URL = new URL('../../../vendor/come-sail-away/Tables/portLocationIds.json', import.meta.url).href;

/** MaskMapId(int): the low twenty bits - DFU's own map-id convention (mapId & 0xFFFFF). */
export const maskMapId = (mapId) => (mapId | 0) & 0x000FFFFF;

/**
 * HasPort(int mapId) over a table: Array.Exists on the masked id. The MapSummary and RegionMapTable overloads reach
 * this one through `.ID` / `.MapId`; a missing id (a pixel with no location) is no port.
 * @param {ArrayLike<number> | Set<number>} table the ids as the assembly holds them (unmasked; the compare masks both sides)
 * @param {number | null | undefined} mapId
 */
export function hasPortIn(table, mapId) {
  if (mapId == null || !Number.isFinite(mapId)) return false;
  const want = maskMapId(mapId);
  if (table instanceof Set) return table.has(want);
  for (let i = 0; i < table.length; i++) if (maskMapId(table[i]) === want) return true;
  return false;
}

/** The table's masked set, built once: what the host keeps beside its hasPortFor. */
export const portSetOf = (ids) => new Set(Array.from(ids, maskMapId));

/**
 * The vendored table, fetched: `{ ids, count, mask }` as the file carries it, or null when the file will not load
 * (said once) - the host then keeps its own port answer, which is the same list.
 * @param {typeof fetch} [fetchFn]
 */
export async function loadPortIds(fetchFn = globalThis.fetch, url = CSA_PORT_IDS_URL, log = console) {
  try {
    const r = await fetchFn(url);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const t = await r.json();
    if (!Array.isArray(t?.ids) || t.ids.length !== t.count) throw new Error('not the port table');
    return t;
  } catch (e) {
    log.warn?.(`Come Sail Away: the port table did not load (${e?.message ?? e}) - the host's own ports stand`);
    return null;
  }
}
