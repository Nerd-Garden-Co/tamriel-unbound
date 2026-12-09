// @ts-check
// REALM P0.5 (Nerd-Garden-Co: "eliminate duping", "a periodic online autosave"):
// THE CHARACTER IS SAVED AS IT PLAYS ONLINE, not only as it leaves.
//
// Until phase 1 moves an online character's truth to the account service, its save is this browser's, and the exit
// save (ONLINE-AUTOSAVE1, scenes/world.js `beforeunload`) is skipped where it matters most: a tab another took the seat
// from, a death screen, a crash, a killed browser. A second tab that loads the save from before a trade holds the goods
// the first tab traded away - a dupe (rollback vector 1). So online:
//   - every ONLINE_CHECKPOINT_MS of real time the character is saved, quietly, to every slot the exit save writes;
//   - a trade's goods leaving the pack, coming back or arriving are saved at once, so the giver's loss is on disk
//     before the frame that hands the goods over is sent.
// Refused where the exit save is (a tab out of the seat; the death screen, where exitAutosaveNames answers no slot) and
// while a duel is in play (its borrowed health and spells are not the character's). Offline nothing changes.
//
// AND A PROFESSIONS ACT THAT CHANGES THE SAVE IS SAVED AT ONCE, as a trade is. A withdrawal from the Stores, a craft's
// pieces and its fee, a smelt's fee, a market piece bought, collected, listed, put back or settled away, and the Bank's
// Marks sold for gold all change the character's save on the service's answer; they waited for the two-minute
// checkpoint or the exit save, and a crash between lost what the service had already moved (the Stores spent, the Marks
// paid). `createSaveSoon` gathers every change of one task into ONE checkpoint on the next (MERGE 2 open question 2).

/** Real milliseconds between two periodic checkpoints. */
export const ONLINE_CHECKPOINT_MS = 120_000;

/**
 * Whether a checkpoint may be written now.
 *
 * AUDIT LIVED1b S1 (F2, K2): and not while a RaiseTime waits for its walk (`walkWaiting`, worldTick.js ownWalkWaiting).
 * Online a sentence, the fortnight, a cure's minute, TrainPc's hours and the dungeon rest's calendar move the
 * character's clock barely, and the next unpaused tick walks the span (Lived-Time); a window stands between, and the
 * checkpoint wrote the moved clock under it - the load then re-anchored every marker to it and the span was never
 * walked (a sentence's spells never ran out, its 112-day drift never paid; a dungeon rest's loan reminders lost). DFU
 * can save only once Update has caught up. The last checkpoint stands; the next is written when the walk has been.
 * @param {{ online?: boolean, spawned?: boolean, seatOut?: boolean, duel?: boolean, walkWaiting?: boolean }} at
 */
export function checkpointAllowed({ online = false, spawned = false, seatOut = false, duel = false, walkWaiting = false } = {}) {
  return !!online && !!spawned && !seatOut && !duel && !walkWaiting;
}

// on performance.now()'s clock, the one the hosts stamp their checkpoints with: any checkpoint written after an ask answers it
let askedAt = -Infinity;

/** The least time from a checkpoint to the next an ask makes due: a weapon swapped every frame saves once a second at
 *  most, well inside the account service's per-account request budget (backend internal/auth/rate.go AccountMax, 240 a
 *  minute) that the realm's every other door shares. */
export const ONLINE_ASK_FLOOR_MS = 1_000;

/** On the Go lane the server's foes judge my blows, and refuse a loose with no bow, by the sheet of my last landed
 *  checkpoint: a weapon taken in hand cannot wait two minutes for the periodic one. A refused checkpoint (a duel, a walk
 *  waiting) leaves the ask due. */
export function askCheckpoint(at = performance.now()) { askedAt = Math.max(askedAt, at); }

/** Whether a checkpoint is due - the periodic one, or one asked since the last once the floor has passed - `nowMs` and
 *  `lastMs` on one clock. */
export const checkpointDue = (/** @type {number} */ nowMs, /** @type {number} */ lastMs) => Number.isFinite(nowMs) && (nowMs - lastMs >= ONLINE_CHECKPOINT_MS || (askedAt > lastMs && nowMs - lastMs >= ONLINE_ASK_FLOOR_MS));

/**
 * A trade pack (systems/tradePack.js) whose every change of the pack is checkpointed: `take` (the goods out, before the
 * commit frame is queued - net/tradeSession.js _maybeCommit), `restore` (the goods back) and `give` (the peer's goods
 * in). The rest of the pack passes through.
 * @param {any} pack @param {(why: string) => unknown} checkpoint
 */
export function checkpointedTradePack(pack, checkpoint) {
  return {
    ...pack,
    take(/** @type {any} */ entries, /** @type {number} */ gold) {
      const handle = pack.take(entries, gold);
      if (handle) checkpoint('trade');
      return handle;
    },
    restore(/** @type {any} */ handle) { pack.restore(handle); checkpoint('trade'); },
    give(/** @type {any} */ received, /** @type {number} */ gold) { pack.give(received, gold); checkpoint('trade'); },
  };
}

/**
 * A CHANGE OF THE SAVE, CHECKPOINTED SOON - `changed` asks for one checkpoint, run on the next task
 * (`schedule`), so a settle that mints ten pieces, or a craft and its fee, is ONE save; a `changed()` asked while one is
 * scheduled joins it. The checkpoint is handed in by `ready(save)` once the host has built it - a change made before
 * (a kept act settled as the page boots) is saved then. The save itself is the host's `onlineCheckpoint`, refused where
 * the periodic one is; the next periodic checkpoint writes what a refused one did not.
 * @param {(run: () => void) => unknown} [schedule] the next task (setTimeout 0; a pin's own queue)
 */
export function createSaveSoon(schedule = (run) => setTimeout(run, 0)) {
  let due = false;
  let queued = false;
  /** @type {null | (() => unknown)} */
  let save = null;
  const run = () => {
    queued = false;
    if (!save) return;   // no checkpoint yet: the change waits for `ready`
    due = false;
    save();
  };
  const ask = () => { if (!queued) { queued = true; schedule(run); } };
  return {
    changed() { due = true; ask(); },
    ready(/** @type {() => unknown} */ fn) { save = fn; if (due) ask(); },
    get due() { return due; },
  };
}
