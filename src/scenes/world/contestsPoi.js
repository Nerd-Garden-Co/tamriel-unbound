// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the points of interest's editor, the merchant yards' bench and mending, the port's lighthouses, lamps, people and glows (the world.js split, WORLD-SPLIT section 3).
// makeContestsPoi(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { restoresSoFar } from '../../systems/save/save.js';
import { cursorActive, releaseLook, requestLook, setCursorActive } from '../../player/pointerLock.js';
import { focusStoresStation, forgeOffered, stationColdLine } from '../../ui/professions/profPages.js';
import { stairFeetY, stairRefusal } from '../portHost.js';
import { deductGold, totalGoldAmount } from '../../systems/court.js';
import { groundHit } from '../../player/travelPick.js';
import { setMidScreenText } from '../../ui/midScreenText.js';
import { overlayOpen } from '../../ui/enhanced/enhancedOverlays.js';
import { worldViewportRect } from '../../ui/hud/hudLarge.js';
import { mendWagon, WAGON_UPKEEP_TEXT, wagonWord } from '../../systems/wagon/wagonUpkeep.js';
import { wagonUpkeepRules } from '../../systems/upkeep/upkeepSwitch.js';
import { activeWagonItem } from '../../systems/wagon/wagonKinds.js';
import { TERRAIN_SIZE } from '../../world/terrain/terrainSampler.js';
import { isOnFoot } from '../../systems/transport.js';
import { floorLanding, heldInSolid, openGroundNear } from '../../player/enterExit.js';
import { playerEntity, registerPlayerDamageMod } from '../../characters/playerEntity.js';
import { decodePoiImage } from '../../poi/poiImageDecode.js';
import { createPoiEdit } from '../../poi/poiEdit.js';
import { createPoiEditorHost, createPoiEditorRouter, POI_EDITOR_EVENTS, POI_PICK_REACH } from '../poiEditorHost.js';
import { holdHotbarKeys } from '../../ui/enhanced/enhancedHotbar.js';
import { createPoiEditorPanel } from '../../ui/poi/poiEditorPanel.js';
import { PoiGizmoPass } from '../../render/poiGizmoPass.js';
import { poiMe } from '../../poi/poiService.js';
import { accountRefusalText, serviceBase, storedSession } from '../../net/accountClient.js';
import { appStorage } from '../../systems/appStorage.js';
import { YesNoBoxWindow } from '../../ui/yesNoBox.js';
import { fieldOfView } from '../../ui/viewSettings.js';
import { actionOf, isTextEntryTarget } from '../../ui/input.js';
import { t } from '../../systems/textManager.js';

export function makeContestsPoi(cx) {
  const { CITY_LIGHT_COLOR_F32, _mode, _teleportToPixel, buildTravelMapWindow, built, cam, canvas, climbFeel, collider, csaRuntime, gamePaused, hccRuntimeOn, hudCtx, keys, latch, livingTravelEnemies, lookFilter, navalRender, offerStreetPerson, player, pointerSurfaces, renderer, state, surfaceAt, townTalk, tvSeaY, upkeep, walkMode } = cx;

  /** POI-3: THE EDITOR'S DOOR - the store asked who this account is, and only a
   *  builder's editor is made (the store asks the role again at every write: this is the door's courtesy, not its lock). */
  function startPoiEditor() {
    const io = () => { const s = storedSession(appStorage()); return s ? { fetch: (u, i) => fetch(u, i), base: serviceBase(appStorage()), secret: s.secret } : null; };
    const first = io();
    if (!first) { townTalk.say(accountRefusalText('no-session')); return; }
    poiMe(first).then((r) => {
      if (!r.ok) { townTalk.say(accountRefusalText(r.error)); return; }
      if (!r.data.builder) { townTalk.say(accountRefusalText('poi-not-builder')); return; }
      mountPoiEditor(r.data, io);
    }, (e) => console.warn('[poi] the editor\'s door', e?.message ?? e));
  }
  /** THE EDITOR MADE - its documents, its eye and handles over this host's frame, its panel, its lines. The body
   *  stands where the builder left it while the editor is open: the motor held (frameMotor), no blow lands on it (the
   *  damage fold), the eye the world's own `cam` so the streamer and the floating origin follow it as they follow the dev
   *  fly-cam. Leaving: back to the body (fetched by a teleport if its pixel went while the eye was away), or stood on
   *  what is under the eye. */
  function mountPoiEditor(me, io) {
    const edit = createPoiEdit();
    const S = TERRAIN_SIZE;
    /** A scene point as its map pixel and the spot in that pixel's frame (streamingWorld.js pixelTranslation, inverted). */
    const sceneToPixel = (p) => {
      const t0 = state.pixelTranslation(0, 0, [0, 0, 0]);
      const px = Math.floor((p[0] - t0[0]) / S), py = Math.ceil((t0[2] - p[2]) / S);
      return { px, py, x: p[0] - (t0[0] + px * S), z: p[2] - (t0[2] - py * S) };
    };
    let panel = null;
    let openedAt = restoresSoFar();   // AUDIT POI E14: the loads made when the editor last opened (save.js restoresSoFar: every load passes its one door)
    const editor = createPoiEditorHost({
      edit, feed: cx.poiFeed, host: cx.poiHost,
      view: () => (cx._lastProj && cx._lastView ? { proj: cx._lastProj, view: cx._lastView, eye: cam.pos, fovY: fieldOfView() + climbFeel.fovRad(), w: canvas.clientWidth, h: canvas.clientHeight, rect: worldViewportRect(canvas.clientWidth, canvas.clientHeight), canvasRect: canvas.getBoundingClientRect() } : null),
      translation: (px, py, out) => state.pixelTranslation(px, py, out),
      sceneToPixel,
      // the ground under a ray, or a model standing on it, whichever is nearer (a part placed on a roof stands on the roof)
      groundHit: (o, d) => {
        const g = groundHit(o, d, surfaceAt);
        const m = collider.raycastHit(o, d, Math.min(g.dist, POI_PICK_REACH));
        return m && m.dist < g.dist ? { point: [o[0] + d[0] * m.dist, o[1] + d[1] * m.dist, o[2] + d[2] * m.dist], dist: m.dist } : g;
      },
      surfaceAt: (x, z) => surfaceAt(x, z),
      onChange: () => panel?.refresh(),
      pass: new PoiGizmoPass(renderer.gl),
      actionOf: (e) => actionOf(e, keys),   // the eye flies by the registry's actions - the builder's own bindings
      viewport: () => renderer.worldViewportPx,   // AUDIT POI E18: the lines' pixels the world pass's own (the strip above a docked large HUD)
      // The world gone from under it: a mode changed (a building or a dungeon entered by any door: the editor's
      // listener ate every key in it, the motor held on the way back out) or a game loaded. The editor leaves, its
      // eye and body where the change put them.
      gone: () => _mode() !== 'exterior' || restoresSoFar() !== openedAt,
      onGone: () => exit('away'),
    });
    registerPlayerDamageMod('poi-editor', (_e, dmg) => (editor.active() ? 0 : dmg));   // the body left standing takes no blow
    let from = null, cursorWas = false, hotbarKeysBack = null;
    // the editor's input (scenes/poiEditorHost.js createPoiEditorRouter): the window's events in their capture phase, and a
    // key typed at the panel's own controls (AUDIT POI E2) on the panel's root
    const route = createPoiEditorRouter({ editor, canvas, cam, acts: () => panel.acts, owns: (target) => panel.owns(target), overlayUp: () => townTalk.overlayActive, textEntry: isTextEntryTarget, win: window });
    const onEvent = route.onEvent;
    /** AUDIT POI E3: the world's held keys and its key edges let go - a key held as the editor opened stayed held after it
     *  closed (the editor ate its keyup, and only the world's own keyup empties the set): the body walked on its own. */
    const worldKeysUp = () => { keys.clear(); for (const ring of Object.values(latch.edge)) ring.clear(); };
    function enter() {
      if (editor.active()) return;
      // AUDIT POI E12: on foot alone - a bench sets the eye on itself every frame after the editor's, a saddle's rig draws
      // over the view, and a helm is a ship's
      if (_mode() !== 'exterior' || cx.travelView?.active || !isOnFoot(player.transportMode) || !!csaRuntime?.isSailing?.()) { townTalk.say(t('poi.editor.outdoorsOnly', 'The POI editor opens outdoors, on foot.')); return; }
      from = { yaw: cam.yaw, pitch: cam.pitch };
      openedAt = restoresSoFar();
      cursorWas = cursorActive(); setCursorActive(true); releaseLook();
      hotbarKeysBack = holdHotbarKeys();   // AUDIT POI E1: the bar's digits are not the body's while the editor is open
      worldKeysUp();
      for (const ty of POI_EDITOR_EVENTS) window.addEventListener(ty, onEvent, { capture: true, passive: false });
      editor.enter(); panel.setOn(true);
    }
    /** Leaving: 'back' to the body, 'here' onto the ground under the eye, 'away' as the world changed under it (a mode, a
     *  load - the eye and the body are where that put them). */
    function exit(how) {
      if (!editor.active()) return;
      let landing = null;
      if (how === 'here' && walkMode) {
        // stood on what is under the eye - the ground, a roof, a POI's own floor
        const below = surfaceAt(cam.pos[0], cam.pos[2]);
        // AUDIT POI E13: over ground not yet built, refused - the landing reached 15 m, found no floor and stood the body in
        // the air at the eye (the editor's guard against blows already down: the fall hurt)
        if (!Number.isFinite(below)) { panel.say(t('poi.editor.hereNoGround', 'The ground under the eye is not built yet. Fly over the world, or exit to where you stood.'), 'bad'); return; }
        landing = floorLanding(collider, [cam.pos[0], cam.pos[1], cam.pos[2]], Math.max(10, cam.pos[1] - below + 5), 0);
        // ...and the teleport's own check (UNSTUCK-OUT): a floor inside a rock is no place to stand - the nearest open ground
        if (heldInSolid(collider, landing)) landing = openGroundNear(collider, landing[0], landing[2], { dry: (floor) => floor >= tvSeaY() }) ?? landing;
      }
      for (const ty of POI_EDITOR_EVENTS) window.removeEventListener(ty, onEvent, { capture: true });
      editor.exit(); panel.setOn(false);
      hotbarKeysBack?.(); hotbarKeysBack = null;
      worldKeysUp();   // AUDIT POI E3: the keys held under the editor are not the world's on the way out
      if (landing) {
        player.spawn(landing[0], landing[1], landing[2]); cx.playerSpawned = true;
      } else if (from && how !== 'away') {
        cam.yaw = from.yaw; cam.pitch = from.pitch;
        const at = sceneToPixel(player.pos);
        // the body's pixel went while the eye was away: fetched back by the one door that rebuilds a place
        if (walkMode && !built.has(`${at.px},${at.py}`)) _teleportToPixel(at.px, at.py, [at.x, player.pos[1] + 1, at.z], { grounded: true })   /* ohTeleportToWorld's way: the pixel's own spot, the frame's height, landed on what is under it */.catch((e2) => console.warn('[poi] back to the body', e2?.message ?? e2));
      }
      if (walkMode && how !== 'away') cam.pos = player.eyeAt();
      setCursorActive(cursorWas);
      if (!cursorWas && !gamePaused() && !pointerSurfaces.size && !(cx.modes?.modalWindowUp?.() ?? false) && !overlayOpen()) requestLook(canvas);
    }
    function jump() {
      // the map, armed: the body taken to the square picked (the one door that rebuilds a place far off), the eye above it
      const win = buildTravelMapWindow({
        onTeleport: (pick) => {
          const p = pick?.pixel;
          if (!p) return;
          _teleportToPixel(p.x, p.y, null, { grounded: true }).then(() => { cam.pos = [player.pos[0], player.pos[1] + 40, player.pos[2]]; cam.pitch = -0.6; }, (e2) => console.warn('[poi] the jump', e2?.message ?? e2));
        },
      });
      win?.activateTeleportationTravel();
      if (win) townTalk.showOverlay(win);
    }
    /** the eye to a POI's place (the approver's look) - the body taken there by the same door as the map's jump,
     *  the eye south of the place and above it, looking north and down at it. */
    function goTo(place) {
      if (!place) return;
      _teleportToPixel(place.px, place.py, [place.x, player.pos[1] + 1, place.z], { grounded: true }).then(() => { cam.pos = [player.pos[0], player.pos[1] + 25, player.pos[2] - 35]; cam.yaw = 0; cam.pitch = -0.6; }, (e2) => console.warn('[poi] going there', e2?.message ?? e2));
    }
    panel = createPoiEditorPanel({ edit, editor, feed: cx.poiFeed, io, me, onExit: exit, onEnter: enter, onJump: jump, decodeImage: decodePoiImage, goTo });
    for (const ty of ['keydown', 'keyup']) panel.root.addEventListener(ty, route.onPanelKey);   // AUDIT POI E2: a key at the panel's controls
    editor.wantsOpen = (id) => { panel.open(id).catch((e2) => console.warn('[poi] opening it', e2?.message ?? e2)); };   // AUDIT POI E15: a live POI clicked in the world is opened for editing (its own open draft, else its live revision), as the outliner opens it
    document.body.append(panel.root);
    cx.poiEditor = editor;
    cx.poiEditorLeave = exit;
    enter();
  }

  /** CARP-YARD: THE JOINERY'S WORKBENCH PRESSED - the Stores page, landed on
   *  the workbench's section, as a home's workbench opens it (worldModes useDecorStation: the page's own gate,
   *  forgeOffered); where the page is not (offline, the switch shut) the bench says so, as a home's does. Answers true
   *  (the press handled). */
  function openYardBench() {
    if (!forgeOffered()) { townTalk.say(stationColdLine('workbench')); return true; }   // L10N4: the bench's cold line, read in the player's language
    focusStoresStation('workbench');
    hudCtx.togglePause({ at: 'stores' });
    return true;
  }
  /** THE WAGON YARD'S MEND - the wagon driven made whole for the wright's
   *  price (systems/wagon/wagonUpkeep.js mendPrice), MEND_FETCH more when it is not drawn up at the yard (Horse Cart and
   *  Cargo's wagon standing out of the counter's reach - the reach its load is taken at, horseCart.js
   *  canAccessWagonInventory): a wright goes out to it, so a wagon broken down far off is never stranded. Asked, then
   *  paid. Answers true (the press handled). */
  function mendAtYard() {
    if (!wagonUpkeepRules()) { setMidScreenText('The wright has no work for you.'); return true; }   // Off, DFU's plain wagon - nothing to mend; Boons and Hard mend alike
    const w = activeWagonItem(playerEntity.items ?? []);
    if (!w) { townTalk.say(WAGON_UPKEEP_TEXT.noWagon); return true; }
    const rt = hccRuntimeOn();
    const away = !!rt?.physicalPersistenceEnabled && !rt.canAccessWagonInventory?.()?.allowed;
    const price = upkeep.mendPrice(away);
    if (!price) { townTalk.say(WAGON_UPKEEP_TEXT.whole(wagonWord(w))); return true; }
    const rows = [`Mend your ${wagonWord(w)} for ${price} gold?`, ...(away ? ['It is not here - the wright goes out to where it stands.'] : [])];
    townTalk.showOverlay(new YesNoBoxWindow({ rows, onYes: () => {
      if (totalGoldAmount(playerEntity) < price) { townTalk.say(WAGON_UPKEEP_TEXT.poor(price)); return; }
      deductGold(playerEntity, price);
      mendWagon(w);
      cx._hccDirty = true;
      townTalk.say(WAGON_UPKEEP_TEXT.mended(wagonWord(w), price));
    } }));
    return true;
  }

  /**
   * The lighthouse's stair: the lightkeeper lets me up, with my feet set on the gallery's floor facing the sea, or
   * coming down at the tower's foot facing the town (`at`, scenes/portHost.js), as a boarding places a body (the sea
   * fight's `placePlayer`). Up on foot alone and never with a foe about; down always (a gallery is never a trap),
   * onto the drawn ground at the door where it stands higher than the tower's middle (a slope). Answers true, or the
   * refusal's words.
   */
  function climbLighthouse(way, at) {
    const walking = walkMode && cx.playerSpawned && _mode() === 'exterior' && !!at?.feet;
    const no = stairRefusal(way, { walking, onFoot: walking && isOnFoot(player.transportMode), sailing: walking && !!csaRuntime?.isSailing?.(), foes: walking && way === 'up' && !!livingTravelEnemies() });
    if (no) return no;
    player.spawn(at.feet[0], stairFeetY(way, at.feet[1], way === 'down' ? surfaceAt(at.feet[0], at.feet[2]) : NaN), at.feet[2]);
    cam.yaw = at.yaw; cam.pitch = 0; lookFilter.settle();
    cam.pos = player.eyeAt();
    return true;
  }
  // The port's per-frame work lives in the host's own functions, never inline in `frame` and never a closure made
  // each frame: the frame's bytecode stays under three quarters of V8's ceiling (test/scenes/perfv8.test.js; a loop,
  // a try or a spread inline added registers past r123, where every operand goes wide). Each is called once a frame
  // where its statement stood.
  /** The pool stood where its towns are built (the frame's, and a load's at once). */
  function portFrame() { try { cx.portHost?.frame(); } catch (e) { console.warn('[port] the port', e?.message ?? e); } }
  /** The lighthouses' lamps and the shipyards' office lanterns into the frame's scene lights, in the town lanterns' colour
   *  - beside the quays', never the player's extras: the pool's own records, refilled in place (PERF-LIGHTS' law, AUDIT
   *  SHIPYARDS L4-2). @param {any[]} out */
  function portLightsInto(out) { if (cx.portHost) for (const l of cx.portHost.lights()) { l.color = CITY_LIGHT_COLOR_F32; out.push(l); } }
  /** The port's people offered their Morrowind bodies (`eye` the frame's, `dt` its step). */
  function portBodies(eye, dt) { if (cx.portHost && _mode() === 'exterior') cx.portHost.offerBodies(offerStreetPerson, eye, (cx.stillMode || townTalk.overlayActive) ? 0 : dt); }
  /** The port's people on the flats' axis. @param {any[]} out */
  function portBatchesInto(out) { if (cx.portHost && _mode() === 'exterior') for (const b of cx.portHost.batches()) out.push(b); }
  /** The lamps' glow and their turning beams, added light in the sea fight's particle pass (its lamps' own law). */
  function portGlows() {
    if (!cx.portHost || _mode() !== 'exterior') return;
    const glows = cx.portHost.glows(cam.pos);
    if (glows.length) navalRender.draw({ particles: glows });
  }

  return { startPoiEditor, openYardBench, mendAtYard, climbLighthouse, portFrame, portLightsInto, portBodies, portBatchesInto, portGlows };
}
