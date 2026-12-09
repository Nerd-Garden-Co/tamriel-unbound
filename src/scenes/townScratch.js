// The town loop's scratch for both outdoor hosts. The `?perf=cpu` line showed `people` swinging 1.14 to 7.36 ms a
// frame against a steady `sim` of 2-3: it was minting garbage (thirteen objects per person per frame) and meeting the
// collector. Every seat is written through rather than replaced.
// A module, not twenty lines in each host, because the two hosts are the most heavily cited files in the port and a
// block inserted in the middle moves every line number below it.
// It is a thunk because the scratch is built near the top of a scene while the pools are declared hundreds of lines
// below, so handing the function over directly reads a `const` in its temporal dead zone and throws before
// initialization when the scene runs (lint, the build and the suite pass on that; test/tree/tdz.test.js catches it).
import { personWantsToStop } from '../characters/mobile/mobilePerson.js';

/**
 * @param {{ areEnemiesNearby: (pool:any) => boolean, foes: () => any }} deps
 */
export function createTownScratch({ areEnemiesNearby, foes }) {
  // where the camera is, in the pixel being walked - rewritten per
  // pixel, read by `update` and by the stop question, kept by neither
  const local = [0, 0, 0];
  // personWantsToStop's argument and its `enemiesNearby` closure, both
  // of which were minted per person per frame for a predicate that
  // reads them once
  const opts = {
    playerStandingStill: false, distanceToPlayer: Infinity, sheathed: false,
    invisible: false, inBeastForm: false,
    enemiesNearby: () => areEnemiesNearby(foes()),
  };
  // the {person, pos} rows the activation ray walks
  const seats = [];
  return {
    local,
    opts,
    /** The host fills the four terms that do not vary by person. They
     *  are written EVERY frame and not once at construction: a sheathed
     *  weapon or a beast form that changes has to be seen at once. */
    gate(playerStandingStill, sheathed, invisible, inBeastForm) {
      opts.playerStandingStill = playerStandingStill;
      opts.sheathed = sheathed;
      opts.invisible = invisible;
      opts.inBeastForm = inBeastForm;   // MobilePersonMotor.cs:222,224 - PlayerEntity.IsInBeastForm (PlayerEntity.cs:193)
    },
    /** The per-person callback `TownPopulation.update` calls. */
    stops(person) {
      // sqrt of the two squares rather than Math.hypot: hypot is
      // written to survive overflow at the extremes of the float range
      // and charges for it on every call, and these are two world
      // coordinates a few hundred units apart.
      const dx = person.pos[0] - local[0], dz = person.pos[2] - local[2];
      opts.distanceToPlayer = Math.sqrt(dx * dx + dz * dz);
      return personWantsToStop(opts);
    },
    /** Row `i` of the activation list, minted once and refilled. */
    seat(i) { return seats[i] ??= { person: null, pos: null }; },
  };
}

/**
 * The texture-cache probe's key, memoised on the three numbers it is made of (it was a template string per person per
 * frame). The whole win is a cache hit, so this must answer byte-for-byte the key the uploader wrote: one differing
 * by a separator would miss and re-upload every frame, slower than what it replaced and invisible.
 */
export function createPersonTextureKeys() {
  const keys = new Map();
  return (archive, record, frame) => {
    const k = (archive * 4096 + record) * 1024 + frame;
    let v = keys.get(k);
    if (v === undefined) { v = `${archive}_${record}#${frame}`; keys.set(k, v); }
    return v;
  };
}
