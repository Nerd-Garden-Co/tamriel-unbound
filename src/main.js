// tools/screenshot.mjs waits on window.__shotReady, which ?shot raises at a fixed vantage.

import { crashText, onWindowError } from './ui/crashText.js';   // the crash line, pinned in its own module
import { Renderer } from './render/renderer.js';
import { retroFrameConfig } from './systems/retroMode.js';   // the settings are read here, not in render/
import { renderScaleSetting } from './systems/renderScale.js';   // the renderer's render-scale source, read the same way as retro
import { windowEmissionRGB } from './render/windowEmission.js';
// The hosts load behind dynamic imports, not as static ones: a static import pulls the host's whole graph in before boot() runs.
// Measured, that static graph was 54 chunks (1,349 KB gzipped) that had to arrive before the entry finished evaluating.
// Each door is a dynamic import at the moment of use, keeping the same name and call shape so the route pins read as before.
// The hosts have no import-time side effects, so evaluating them later changes only when, not what.
// A pin on the regex alone would pass the day something else on the entry imported a host, so test/scenes/boot1.test.js walks the graph.
const bootExterior = (...a) => import('./scenes/exterior.js').then((m) => m.bootExterior(...a));
const bootInterior = (...a) => import('./scenes/interior.js').then((m) => m.bootInterior(...a));
const bootDungeon = (...a) => import('./scenes/dungeon.js').then((m) => m.bootDungeon(...a));
const bootWorld = (...a) => import('./scenes/world.js').then(() => import('./systems/online/onlineChannel.js')).then((gate) => gate.refuseChannellessOnline(a[2]) ?? import('./scenes/world.js').then((m) => m.bootWorld(...a)));   // a build with no release channel never boots online: refused between the host's load and its boot, before the realm is asked

import { ensureArena2, getBytes, getStoredBytes } from './scenes/dataSource.js';
import { installCursor } from './ui/cursor.js';
import { mountFpsCounter } from './ui/fpsCounter.js';   // the counter, over every host
import { installFramePacer } from './systems/frameCap.js';   // the desktop app's lifted wait, paced by the cap
import { setScreenshotCanvas } from './ui/screenshot.js';   // the PrintScreen action's canvas; the hosts route the key itself
import { getPref } from './systems/uiPrefs.js';   // the counter's switch
import { publishBootParams, BOOT_DOOR_KEYS, refuseReleaseDevDoors } from './systems/online/onlineLane.js';   // the boot's params are the URL, or the online lane reads nothing
// The deployed site is redeployed several times a day and every deploy
// renames chunks, so a page held open across one is holding a map of a
// build that is gone. Recoverable, and the law of that is its own file.
import { staleChunkAction, RELOAD_KEY, STALE_CHUNK_TEXT } from './systems/staleChunk.js';
import { loseGlContext, onPageGone, releaseGlContexts } from './render/glRelease.js';   // a leaf, so the entry's reach is unchanged

async function boot() {
  installFramePacer();   // FPS-VSYNC: first, before any loop asks for a frame - a no-op but in the app with the wait lifted
  const params = new URLSearchParams(location.search);   // a release build's doors go here, before any host or URL reader asks, and the drop is published so every reader agrees
  if (refuseReleaseDevDoors(params).length) publishBootParams(params);
  installCursor();   // DFU's own arrow on the classic skin, from the first frame; it needs no game data
  const canvas = document.getElementById('c');
  const renderer = new Renderer(canvas);
  onPageGone(() => { pageGoing = true; loseGlContext(renderer.gl); });   // the game's own context, let go as the page goes
  import('./render/portraitRenderer.js').then(({ setPortraitRenderer }) => setPortraitRenderer(renderer)).catch(() => {});   // the faces' renderer, for the menu's wells that hold none (behind a door to keep the entry's graph small)
  if (globalThis.daggerShell) import('./ui/vulkanBackdrop.js').then((m) => m.guardBackdrops(document, renderer.gpuName, globalThis.daggerShell)).catch((err) => console.warn('[vulkan] the backdrop guard could not load:', err?.message ?? err));   // the app on ANGLE's Vulkan draws backdrop blurs upside down, so the page drops them before any window opens; a tab never loads the guard
  renderer.setRetroSource(retroFrameConfig);   // DFU's retro mode, asked once per world frame, so the settings screen's change lands on the next
  renderer.setRenderScaleSource(renderScaleSetting);   // the world's share of the window's pixels - asked once per world frame, and retro wins
  // The chosen language's tables are patched in first, because every door below draws text.
  // ?lang= is for one visit, else the player's choice; a failure leaves English standing.
  // It is awaited before any other door runs, so none of them draws English by accident.
  await import('./scenes/localeData.js').then(({ initLocale }) => initLocale(params)).catch((err) => console.error('[text] the language module could not load; English stands:', err?.message ?? err));
  // the names pack's bank is read once here, since nameHelper's session read is synchronous
  await import('./systems/packNames.js').then(({ preloadPackNameBank }) => preloadPackNameBank()).catch(() => {});
  // The shipped content/trade tables installed once, after the locale - a refused table is warned, never repaired
  import('./systems/sea/tradeContent.js').then(({ installShippedTradeTables }) => installShippedTradeTables()).catch(() => {});
  setScreenshotCanvas(canvas);   // once, beside the counter; the hosts' routeAction arm shoots it, and a window's F8 stays the window's
  // The keybinding carry's report is told on the HUD once a scene can speak.
  // It loads off the entry's static graph: the notice door reaches the box's whole import ring.
  // The input readers load with the first scene anyway; the sink delivers whichever of it and the registry comes first (ui/input.js).
  Promise.all([import('./ui/input.js'), import('./systems/controlsConfig.js'), import('./systems/notify.js')])
    .then(([input, cfg, notify]) => input.setKeybindNoticeSink((report) => { for (const line of cfg.keybindCarryNotes(report)) notify.hudTextWhenShown(line, 12); }))
    .catch((err) => console.warn('[keybinds] the carry notice could not load:', err?.message ?? err));
  // The desktop shell's "an update is ready" notice loads through the same door, off the entry's static graph.
  // A tab has no shell, so it loads neither.
  if (typeof globalThis.daggerShell?.onUpdateReady === 'function') {
    Promise.all([import('./systems/shellUpdates.js'), import('./systems/notify.js')])
      .then(([updates, notify]) => updates.listenForShellUpdates(globalThis.daggerShell, (text) => notify.hudTextWhenShown(text, 12)))
      .catch((err) => console.warn('[update] the update notice could not load:', err?.message ?? err));
  }
  mountFpsCounter({ enabled: () => params.has('fps') || !!getPref('showFps'), detailed: () => params.has('fpsdebug') || !!getPref('showFpsDetail'), stats: () => renderer.stats, info: () => renderer.frameInfo });   // FPS1: over every host, on the pref or the probe door; PERF3: with the renderer's counts; PERF-SCALE: and its GPU and frame size; FPS-SIMPLE: detailed is its own switch, for dev use or tuning a PC
  // The song sounding, bottom-left: loaded behind a door so music.js stays off the entry's static graph; the player's own switch decides.
  import('./ui/nowPlaying.js').then(({ mountNowPlaying }) => mountNowPlaying({ enabled: () => getPref('showNowPlaying') !== false })).catch((err) => console.warn('[nowplaying] the label could not load:', err?.message ?? err));
  // A null step is the boot done and restores the bare name, so the window
  // the window does not say "loading the saved game" for the rest of the session.
  const status = (msg) => {
    if (msg == null) { document.title = 'Tamriel Unbound'; return; }
    document.title = `Tamriel Unbound - ${msg}`;
  };
  // The readers load user-supplied ARENA2 at runtime, so the data gate asks for the folder once and persists it.
  // ensureData is idempotent and a function, because the enhanced front door runs before it and needs no game data.
  // A player who only changes a setting or checks a save is never asked for a folder, which on a phone is a zip upload.
  let _data = null;
  const ensureData = () => (_data ??= (async () => {
    await ensureArena2();
  })());
  // M-EXT: ?music opens the replacement-music pick. It goes through
  // ensureData() FIRST and not around it: the picker needs the same
  // IndexedDB the ingest opens, and dropping a player who has never
  // chosen a game folder straight into a music picker would be asking
  // for the second thing before the first. Idempotent, so a path that
  // gates again below costs nothing.
  if (params.has('music') || params.has('textures')) {
    await ensureData();
    const ds = await import('./scenes/dataSource.js');
    // Both, when both are asked for - they are separate packs and a
    // player setting up for the first time wants one trip, not two.
    if (params.has('music')) await ds.pickMusicFolder();
    if (params.has('textures')) await ds.pickTextureFolder();
  }
  renderer.setWindowEmission(windowEmissionRGB(params.get('window') || 'day'));
  if (params.has('interior')) { await ensureData(); return bootInterior(canvas, renderer, params, status); }
  if (params.has('dungeon')) { await ensureData(); return bootDungeon(canvas, renderer, params, status); }
  if (params.has('world')) { await ensureData(); return bootWorld(canvas, renderer, params, status); }
  if (params.has('exterior') || params.has('region') || params.has('loc')) { await ensureData(); return bootExterior(canvas, renderer, params, status); }
  // The bare URL is the main menu, which hands off to the classic start. Dev scenes stay one param away (?exterior, ?world).
  // ?shot bypasses the menu: the probes in tools/ drive a fixed vantage, and a menu in front of it would block them.
  if (params.has('shot') || params.has('nomenu')) { await ensureData(); return bootDungeon(canvas, renderer, params, status); }

  // ── THE FRONT DOOR ─────────────────────────────────────────────
  // Under the classic skin the rail folds its three game doors into BEGIN, which runs the classic start with the data gate in front.
  // The title and splash read ARENA2, so they run after the folder pick rather than before this door.
  // The ?begin / ?skin=classic URL door into the classic start menu is gone (owner, 2026-12-18: only the enhanced front door); the menu's own BEGIN still runs the classic start.
  let choice;
  {
    // The menu decides these keys, so it must not read a stale set off a URL a previous session published.
    // Otherwise the Mods pane would show the online lock, and uiSkin the online skin, to a player who has not chosen yet.
    // The keys are cleared off both copies here; every door below sets or deletes each one.
    for (const k of BOOT_DOOR_KEYS) params.delete(k);
    // Keep ?fly and ?shot from riding through the front door into normal play.
    params.delete('fly');
    params.delete('shot');
    publishBootParams(params);
    const { runCinematicFrontDoor } = await import('./ui/intro/introScreen.js');
    const menuModule = import('./ui/enhanced/enhancedMenu.js');
    // The film's own button is the first paint, so its small module is awaited ALONE: the menu's ten-megabyte graph downloads beside it
    // and is awaited only when the film reveals it, and the world host's warm-up (Play finds its chunks in the cache) waits for the menu's.
    menuModule.then(() => import('./scenes/world.js')).catch(() => {});   // not awaited: a rejected warm-up must not surface as an unhandled error
    // The intro, the menu and its windows answer a controller (d-pad moves, A presses, B backs out) until a game is chosen.
    // Then the scene's own pad layer takes over.
    // The stick drives the game's own cursor here, because the door's loop is a leaf the desktop launcher serves alone.
    const [{ attachMenuPad }, { padDoorCursorLaw }, { GAUNTLET_POINT }] = await Promise.all([
      import('./ui/menu/menuPad.js'), import('./systems/padCursor.js'), import('./ui/plus/plusCursor.js'),
    ]);
    const detachMenuPad = attachMenuPad({ cursor: { law: padDoorCursorLaw, art: GAUNTLET_POINT } });
    // The controller keyboard works over every text field from the door on.
    import('./ui/padKeyboard.js').then((m) => m.attachPadKeyboard?.()).catch(() => {});
    // The door's presses sound as the game's do: the click bank is read through this file's data gate (the player's stored copy only - the live server hosts none, so asking it was a 404).
    // The reader is handed in, so ui/uiClickSound.js names no data module. Not awaited; a missing bank boots nothing.
    import('./ui/uiClickSound.js').then((m) => m.wakeUiClickSound(getStoredBytes)).catch(() => {});
  // The cinematic and menu share one music session: opening the menu ducks the track, and choosing a game closes it.
    status('introduction');
    const freeze = import.meta.env.DEV && params.has('introat') ? Number(params.get('introat')) : null;
    choice = await runCinematicFrontDoor(() => {
      status('main menu');
      return menuModule.then(({ runEnhancedMenu }) => runEnhancedMenu());
    }, {
      // The player's own Skip start video keeps the menu's music, as the film's own Skip intro button does.
      skip: params.has('nointro') || !!getPref('skipStartVideo'),
      menuMusic: !params.has('nointro') && !!getPref('skipStartVideo'),
      debug: import.meta.env.DEV && params.has('introdebug'),
      freezeAt: freeze !== null && Number.isFinite(freeze) ? Math.max(0, freeze) : null,
    }).finally(detachMenuPad);   // the choice is made, and the door's pad stops before the scene's starts
  }
  if (choice !== 'begin') {
    await ensureData();
    // Set on load and deleted on anything else: a URL that already carries ?load would make New Game restore the save.
    if (choice === 'continue' || choice === 'load' || choice === 'online') params.set('load', '1');   // Online brings the most recent save in
    else params.delete('load');
    // The world host joins the relay on this flag (world.js), set here and deleted on every other door.
    // A first cut wired it into the classic start window, which never answers 'online', so PLAY ONLINE booted with no relay.
    if (choice === 'online' || choice === 'online-new') params.set('online', '1');   // and a character born online
    else params.delete('online');
    // The Load and Online panes pick a slot; the boot's load arm reads the key (world.js).
    const { takePickedSaveKey, takePickedRealmId } = await import('./ui/enhanced/enhancedMenu.js');
    const picked = takePickedSaveKey();
    if (choice === 'load' && picked != null) params.set('loadkey', String(picked));   // Never online - a local slot is not the realm's
    else params.delete('loadkey');
    // The online door's character belongs to the realm, so its id rides the boot, which joins it and reads its save from the service.
    // A character born online boots the online lane with no save; the realm makes it (world.js realmBirth).
    const realmId = choice === 'online' ? takePickedRealmId() : null;
    if (realmId) params.set('realm', realmId);
    else params.delete('realm');
    if (choice === 'online-new') params.set('realmnew', '1');
    else params.delete('realmnew');
    // A waiting house's member is born online through the world host's own birth door (`legacyborn`).
    const { takePickedLegacyBirth } = await import('./ui/enhanced/enhancedMenu.js');
    const legacyBirth = choice === 'online-new' ? takePickedLegacyBirth() : null;
    if (legacyBirth) {
      params.set('legacyborn', String(legacyBirth.personId));
      params.set('region', legacyBirth.region);
      params.set('loc', legacyBirth.loc);
    } else { params.delete('legacyborn'); params.delete('region'); params.delete('loc'); }
    // The Test Room door: the world host seeds the character and the armory off the testRoom home the pane showed.
    if (typeof choice === 'string' && choice.startsWith('test:')) params.set('test', choice.slice(5));
    else params.delete('test');
    // The ride spawns outdoors, like a dev boot, so it keeps the named start instead of the classic path.
    // The sea battle is a spawn outdoors too, per the room's own list (testStartsOutdoors).
    const { testStartsOutdoors } = await import('./systems/testRoom.js');
    if (testStartsOutdoors(params.get('test'))) params.delete('classic');
    else params.set('classic', '1');
    // A member born from the Online page's waiting house is born at their seat (`region`/`loc`), not at the classic start cell.
    // Birth searches drop `classic` (places.js birthSearch), so the start cell never stands them in Privateer's Hold.
    if (legacyBirth) params.delete('classic');
    // NGC-N3: THE DECIDED PARAMS ARE THE URL before the world boots.
    // `online` above was set on this in-memory copy alone, and the
    // online lane (systems/online/onlineLane.js isOnlinePage - the read under
    // uiSkin, getPref and modSetting) reads location.search: it never
    // saw a Play Online session, so the skin stayed the player's
    // stored choice and a Classic player had no chat.
    publishBootParams(params);
    return bootWorld(canvas, renderer, params, status);
  }
  // FD1: BEGIN - the classic start sequence, data first.
  await ensureData();
  // The splash plays before the menu: ANIM0001.VID reveals the menu when it ends, so it sits ahead of runMenu.
  // ?novideo is the enableVideos setting; ?shot and ?nomenu return above, so no probe in tools/ reaches this.
  // A video that will not load costs the splash, not the game: the same law as the title screen and the native windows.
  // The player's Skip start video turns enableVideos off for the start splash alone.
  if (!params.has('novideo') && !getPref('skipStartVideo')) {
    try {
      const { playVideo } = await import('./ui/videoPlayer.js');
      const { ensureAudio } = await import('./scenes/shared.js');
      status('splash');
      // The player resolves its AudioContext at construction, so boot audio must exist before the splash plays.
      // The context still starts only on a gesture; a first-run folder pick is itself one.
      // Not awaited: audio.ensure creates the context in its synchronous prefix, which is all the splash needs.
      // Awaiting the whole call parked the splash on black while the archives read in.
      ensureAudio(getBytes);
      await playVideo(canvas, renderer, await getBytes('ANIM0001.VID'));
    } catch (e) {
      console.warn('[boot] ANIM0001.VID unavailable - skipping the splash:', e?.message ?? e);
    }
  }
  const { runMenu } = await import('./scenes/menu.js');
  const action = await runMenu(canvas, renderer, status);
  // Load Game rides the dungeon host's own quickLoad, so there is no second copy of a working path.
  // Set on load and deleted on anything else: a `load` that was only ever set would make New Game restore the save.
  if (action === 'load') params.set('load', '1');
  else params.delete('load');
  params.delete('online');   // the classic start window has no Online door, so a stale flag must not ride in
  // The slot the start menu's save window picked, if any; the boot's load arm reads it.
  const { takePickedLoadKey } = await import('./scenes/menu.js');
  const pickedKey = takePickedLoadKey();
  if (action === 'load' && pickedKey != null) params.set('loadkey', String(pickedKey));
  else params.delete('loadkey');
  // A picked classic save boots the world's import arm; a stale ?classicload must not survive a non-classicload action.
  if (action === 'classicload') params.set('classicload', '1');
  else params.delete('classicload');
  // The classic start is the world, not the standalone dungeon scene, which has no exit path back to Tamriel.
  params.set('classic', '1');
  publishBootParams(params);   // the URL is what every location.search reader boots from
  return bootWorld(canvas, renderer, params, status);
}

/** sessionStorage throws OUTRIGHT in some privacy modes rather than
 *  answering null, and a storage failure must never become the boot
 *  failure - so every touch is shielded the way settings.js and
 *  inputActions.js shield theirs. No memory means NO free reload,
 *  which is the safe way to be wrong: a page that cannot remember it
 *  already tried is a page that would reload forever. */
const reloadTried = () => {
  try { return !!globalThis.sessionStorage?.getItem(RELOAD_KEY); } catch { return true; }
};
const rememberReload = () => {
  try { globalThis.sessionStorage.setItem(RELOAD_KEY, '1'); return true; } catch { return false; }
};

// With no document there is nothing to boot: the chain starts from a resolved promise, so the body runs under node.
(typeof document === 'undefined' ? Promise.resolve() : boot()).then(() => {
  // A boot that WORKED gives the next one its reload back. Without
  // this the flag outlives the problem: a player who recovers once
  // would face the dead page on the next deploy with the retry
  // already spent.
  try { globalThis.sessionStorage?.removeItem(RELOAD_KEY); } catch { /* nothing to forget */ }
}).catch((e) => {
  // The build moved while the page was open; the current one is one fetch away, so this is recoverable.
  const act = staleChunkAction(e, { reloaded: reloadTried() });
  if (act === 'reload' && rememberReload()) {
    console.warn('[boot] a chunk of this build is gone - reloading onto the current one', e);
    location.reload();
    return;
  }
  document.body.textContent = act === 'rethrow' ? `boot failed: ${e.message}` : STALE_CHUNK_TEXT;
  console.error(e);
  // A data-seam failure (missing file in the stored set - the
  // partial-ingest brick) gets a recovery path: wipe + re-pick.
  if (/re-pick|not in the stored/i.test(e.message)) {
    const b = document.createElement('button');
    b.textContent = 'clear stored data and pick again';
    b.style.cssText = 'display:block;margin:16px;padding:12px;font:14px monospace;-webkit-font-smoothing:antialiased;letter-spacing:normal;';
    b.onclick = async () => {
      const { clearStoredData } = await import('./scenes/dataSource.js');
      try { await clearStoredData(); } catch { /* wipe best-effort */ }
      location.reload();
    };
    document.body.appendChild(b);
  }
});

// Crash observability: an uncaught exception in the frame loop kills
// requestAnimationFrame silently - on the deployed site that reads as
// "the game crashed" with no signal. Surface the stack on screen so
// playtest reports pinpoint the throw. Returns the report's element.
function crashOverlay(msg) {
  const prior = document.getElementById('crash');
  if (prior) {
    // A SECOND crash used to be dropped on the floor. The frame loop
    // is dead after the first, but a later rejection is often the one
    // that names the cause - keep a count and the newest text.
    prior._count = (prior._count ?? 1) + 1;
    prior.textContent = `CRASH (${prior._count})\n${msg}`;
    return prior;
  }
  const el = document.createElement('pre');
  el.id = 'crash';
  el.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;max-height:45%;overflow:auto;background:#300;color:#f88;font:12px monospace;-webkit-font-smoothing:antialiased;letter-spacing:normal;padding:8px;border:1px solid #f66;z-index:20;white-space:pre-wrap;pointer-events:none';   // Click-through: the report sits over the canvas and must not eat the clicks that relock the pointer.
  el.textContent = `CRASH\n${msg}`;
  document.body.appendChild(el);
  return el;
}

// Every GL context the page holds is let go as the page goes, not when a collector reaches its canvas: on Firefox the context lives in the GPU process.
// Not for a page kept for the back-forward cache (`persisted`), which world.js's pagehide still serves.
let pageGoing = false;
addEventListener('pagehide', (e) => { if (!e.persisted) releaseGlContexts(); });

addEventListener('error', (e) => onWindowError(e, crashOverlay));
addEventListener('unhandledrejection', (e) => crashOverlay(`unhandled rejection\n${crashText(e.reason)}`));

// A lost WebGL context is the mobile black screen: the page lives and nothing throws, so it must surface as a signal.
document.getElementById('c')?.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  if (pageGoing) return;   // Let go on purpose as the page goes - no "context lost" over a closing tab
  const el = crashOverlay('graphics context lost (usually memory pressure on phones)\n\ntap here to reload');
  // The report takes taps, so the promised tap reaches it rather than the dead canvas.
  // It is set by onclick, so a second loss does not stack a second listener.
  el.style.pointerEvents = 'auto';
  el.onclick = () => location.reload();
});
