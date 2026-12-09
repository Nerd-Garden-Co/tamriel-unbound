// @ts-check
// The scene an online home's things are kept under, in its owner's save: its own, never the building's.
// A leaf outside net/homeLaw.js, because the relay's law hashes that file and never reads a save's scenes.

/** The home's scene name: the town's unsigned map id and the building's key. */
export const homeSceneName = (mapId, buildingKey) => `OnlineHome [MapID=${Number(mapId) >>> 0}, BuildingKey=${buildingKey}]`;