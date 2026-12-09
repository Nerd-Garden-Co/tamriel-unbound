# gameplayValidate - the headless gameplay sweep (BUG-1, 2026-11-29; NOT RUN at hand-back)

The owner deferred browser-driven testing to a faster box on 2026-11-29, so this folder is the HANDOFF: the driver
(`gameplayValidate.mjs`, lint-clean, never executed here) and the matrix below. Run it on the faster box against a vite that
is already up - the driver never starts a server (the shared tree on 5175 reloads on every lane's save; prefer a
vite on 5176 serving a snapshot of the committed HEAD, or your own `npx vite --port 5177` in a checkout of it).

    ARENA2_PATH=<arena2> node tools/gameplayValidate/gameplayValidate.mjs --base http://localhost:5176 --smoke
    ARENA2_PATH=<arena2> node tools/gameplayValidate/gameplayValidate.mjs --base http://localhost:5176            # the full matrix
    ... --scenario walkout --ocean v2 --gpu 0 --keep --out review/

Report: `review/gameplay-validation.{json,md}` - one row per broken invariant with the repro URL, the sample (feet, ground,
pixel, frame) and the console tail. Exit code 1 when any row exists.

## The invariants (every sample, every scenario)
1. never below ground: `state.player.feet[1] >= state.ground(feet).heights[0] - 0.5` (the capsule skin and a step's slack).
   A `null` ground height outdoors is itself a failure (`no-ground-under-feet`): world.js `heightAt` answers -Infinity for a
   pixel not in `built` - the fall-off's mechanism (see the pins in test/scenes/bug1_nolocation_pixel.test.js and
   test/world/streaming_walkout.test.js).
2. no NaN position (`feet` all finite).
3. no uncaught exception (Playwright `pageerror` between samples).
4. no stuck state: with a move key held, the feet move at least 5 cm every 0.5 s, else after `GV_STUCK_S` (8 s) it fails.
5. HUD / menus reachable: the `hud` scenario opens and closes each window through `ui.window` / `ui.close`.

## How the player is driven
The director (`src/dev/director`, `window.__director.call(method, params)`) reads state - `state.player`, `state.ground`,
`state.scene` (pixel, streamIdle, mode), `state.frame`, `oracle.motor` (the collider's rays and the feet's cell) - and turns
the environment (`env.time`, `env.weather`; the season is a boot pin: reload with `season=`). The walker is the real input
path: Playwright `page.keyboard.down('KeyW')` (ShiftLeft run, Space jump) under `&play` (the motor owns the eye; `camera.look`
sets the yaw, `camera.poseAbs` in walk mode respawns the player at a pose). Boot: `&shot&play&director&nomenu&novideo&class=0`
on the owner's URLs, wait `__director.ready` then `session.ready` (director-smoke.mjs's loop, minutes on a cold server).

## The matrix (SMOKE = the subset the `--smoke` flag runs)
| scenario | what | drive | SMOKE |
|---|---|---|---|
| walkout | the owner's fall-off: spawn in Daggerfall / Wayrest / Sentinel, walk out in eight yaws for 60 s, v1 and `&ocean=v2` | KeyW held, camera.look yaw | Daggerfall + Wayrest, yaw 0 and pi, 20 s |
| motor | run, jump x5 on the town pixel; climb a city wall (`climbProbe.mjs` has the pose); swim: `&test=sea&afloat=1` (OCEAN-B's shore row) then KeyW to the beach | ShiftLeft+KeyW, Space | run + jumps |
| environment | hours 6/12/18/23, weathers sunny/cloudy/rain/storm/snow under the walker | env.time, env.weather | all (cheap) |
| hud | inventory, map, spellbook, character, pause opened and closed | ui.window, ui.close | all |
| fast travel (TODO) | the travel map to a seen town and to an unseen one (the fog gate must refuse: `exploredJourney`) - `ui.window map` + the pick | director + click | - |
| town / dungeon / interior / ship (TODO) | enter a tavern door, a dungeon entrance (`tuo-cdp-dungeon.cjs`), leave; board the moored Small Ship at the sea door | key E at the door, `test=sea` | - |
| combat (TODO) | `actor.spawn` a foe at 3 m, melee (click), bow (`actor.equip`), spell (`actor.cast`); the foe's and the player's vitals move | director actor.* | - |
| inventory / loot (TODO) | `actor.give` an item, open inventory, drop it, pick it up (`droppedLootProbe.mjs`) | director + ui | - |
| quest (TODO) | not browser work: `node tools/questOnlineValidate.mjs --limit 5` (QV0) is the headless quest start / turn-in | node | - |
| two-client online (TODO) | two pages on `?online&vsLocalRelay=1&server=<relay stub>` (peers.info), one walks, the other sees the peer move (`state.actors`), relog with `session.reload` keeps the position | two pages | - |
| save / load / relog (TODO) | quicksave (F5), move, quickload (F9): feet return; `session.reload`: the save restores at the same pixel with ground under the feet | keys + director | - |
| pad input (TODO) | the Gamepad API fixture: `tools/padDispatchProbe.mjs` proves the dispatch target; drive KeyW through `ui/gamepadInput.js`'s synthesised keydown (a `navigator.getGamepads` stub with button 12 / axis 1 pressed) | page.evaluate stub | - |

## What else to check on the faster box
- OCEAN-B's `test=sea` boot: `&test=sea` never reached the frame loop under the debug Chrome (black canvas, no `__frame`) -
  the owner's own run reaches it (OCEAN-B-report.md). A boot-order difference of the headless door, or the dev box.
- The stream's promotion lag under `&ocean=v2` on a slow box (OCEAN-SHOWCASE/HANDOFF.md section 6: the `built` count over
  60 s v1 vs v2). After BUG-1's fix every wilderness pixel builds again; a hole that still appears is lag, not a throw.
- A console line `pixel X,Y failed:` (world.js's build pump) is ALWAYS a bug: the pixel it names is a hole for the next
  2+4+8+16+32 s and forever after the fifth retry (streamingWorld.js BUILD_RETRY_MS). Grep the console tail for it first.
