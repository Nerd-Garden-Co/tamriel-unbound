// Dungeon Traps - the scene glue over the pure law (src/systems/dungeon/traps) and its host (host.js
// createTrapsHost). dungeonContext.js mounts it at every dungeon's entrance (mount.js), lays on the first frame inside,
// frames it from drawFoes (the one frame function both dungeon hosts call) and clears it on exit; the fixtures stand in
// the dungeon's dynamic draws (fixtureDraw.js) and a made level mounts nothing.
export { trapSurvey } from './survey.js';
export { colliderTrapProbe } from './colliderProbe.js';
export { trapWorld, livingRow, teleportAway } from './scene.js';
export { applyTrapFrame } from './apply.js';
export { mountDungeonTraps, trapDoors, livingRows, trapRules, madeLevel, setTrapDoor, TRAP_PREFERENCES, TRAPS_VENDOR } from './mount.js';
export { createTrapFixtures, pictureProbe } from './fixtureDraw.js';
export { trapFixture, kindClasses, partShown, FLOOR, WALL, BILLBOARD } from './fixtures.js';
export { trapInFront, handSpot, disarmSkillOf, landPress, trapMissiles, landShots, PRESS_TUNABLES } from './hands.js';
