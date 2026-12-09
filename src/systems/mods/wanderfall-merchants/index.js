// @ts-check
// ROAD-MERCHANTS — THE PATCH'S DOOR. Nothing imports this yet on purpose.
//
// A host that wants road traders takes four calls, in this order:
//
//   1. setRoadMerchantsEnabled(true)
//   2. seedRoadCaravans(worldTowns)              once the world's towns are known
//   3. tickRoadCaravans(hoursThisFrame)          every frame the game clock runs
//   4. rollRoadMeets(gameDay, roadsTrafficShare) once a game day; draw from the answer
//
// One import for the host:
//   import * as roadMerchants from './systems/mods/wanderfall-merchants/index.js';
// See README.md for what is still to be built before this is turned on.
export * from './roadCaravanLaw.js';
