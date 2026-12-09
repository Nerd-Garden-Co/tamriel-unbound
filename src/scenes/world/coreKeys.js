// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - the key ladder, the mouse's two buttons and the finger's and the pad's hooks (the world.js split, WORLD-SPLIT section 3).
// makeCoreKeys(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
import { challengeKey, revenantChallengeAnswer, revenantChallengePending } from '../../systems/revenant/revenantChallenge.js';
import { releaseLook, requestLook, setCursorActive } from '../../player/pointerLock.js';
import { statusReadoutTakesAction } from '../../systems/statusReadout.js';
import { helmPadGesture, helmPadPrompts } from '../../ui/enhanced/enhancedHelm.js';
import { plaqueActionSelection, quickLootArm } from '../../systems/quickLoot.js';
import { DeathScreen } from '../../ui/deathScreen.js';
import { MODE_ACTIONS } from '../../player/interactionMode.js';
import { inventoryDoorReady } from '../../ui/inventoryDoor.js';
import { worldViewportRect } from '../../ui/hud/hudLarge.js';
import { ndcFromScreen } from '../../player/tapRay.js';
import { glassLookScale, nextGlassZoom } from '../../ui/spyglassView.js';
import { navalPadPrompts } from '../../ui/naval/navalHud.js';
import { lookInvert, lookScale } from '../../ui/lookSettings.js';
import { actionsOf, bindings, isSwingButton, isTextEntryTarget, mouseCode, noteKeyDown, noteKeyUp, POLLED_ACTIONS, QUICKSLOT_ACTIONS, routeAction, swallowBrowserKey } from '../../ui/input.js';
import { codeMeans } from '../../systems/inputActions.js';
import { hudShortcutKey, retroToggleKey } from '../../ui/hud/hudShortcuts.js';
import { pauseDoorReady } from '../../ui/pauseDoor.js';
import { csaCall } from './sailing.js';
import { navalPadCodes } from './sailingKeys.js';
import { glassDpad } from './keys.js';
import { playerFloating, profListUp } from './padHooks.js';

export function makeCoreKeys(cx) {
  const { canvas, csaHelmHold, csaHelmPress, csaOn, csaRuntime, gamePaused, hudCtx, keys, latch, lockOn, lookFilter, magic, modeNow, navalRelease, player, pointerSurfaces, spyglass, townTalk, travelControlUI, walkMode, weaponRig, yards } = cx;

  const surfaceOpen = (name) => { pointerSurfaces.add(name); setCursorActive(false); releaseLook(); };
  const surfaceClose = (name) => { pointerSurfaces.delete(name); if (!pointerSurfaces.size && !gamePaused()) { if (cx.travelView?.active) setCursorActive(true); else requestLook(canvas); } };   // AUDIT TV B5: a chat closed over the travel view hands the cursor back to the view, never the lock

  const keydown = (e) => {
    if (cx.peerMenuReader && !isTextEntryTarget(e.target)) cx.peerMenuReader.down(e.code, e.repeat);   // hears the key, never eats it (a tap of E still interacts)
    // QUICKLOAD WORKS FROM UNDER THE DEATH SCREEN - its
    // own "F11 load" hint, and the one arm ui/input.js's routeKey lets
    // through its overlay gate (the dungeon and interior hosts). This
    // host runs its own ladder, and its QuickLoad arm stood BELOW the
    // townTalk rung that consumes every key under an overlay, so on
    // every death above ground the hint was a lie. A typed field's key
    // is still the field's. Read off the code alone: the ring is
    // filled below the overlay gate (G3), and a key under a window
    // joins none - so no combo, as DFU's Update returns before PollInput.
    // AUDIT RETRO1 C1: but Shift-F11 - the retro toggle's chord on this key - is no load.
    // DUPE-LOAD : and only from under the death screen (`loadsUnder`) - FIX-E's arm read any window, so F11
    // under the pack restored the save while the window still held what it had dropped, and its close minted a pile of
    // it beside the restored pack. Any other window keeps F11, as it keeps every key.
    if (townTalk.overlayActive && townTalk.overlay?.loadsUnder === true && !isTextEntryTarget(e.target) && (cx.modes?.mode ?? 'exterior') === 'exterior' && codeMeans(bindings(), e.code, 'QuickLoad') && !retroToggleKey(e, keys)) {   // its key, shared or not
      e.preventDefault();
      if (e.repeat) return;   // AUDIT DISC28 UI-7: one press, one load (or one respawn) - a held F11 under a window repeats nothing
      // F11 on the death screen used to always quickload, putting the player back at their last save, mobs included.
      // Online, respawn is the answer to "get me back in", so it takes over from quickload here exactly as Enter and
      // the timer already do.
      if (townTalk.overlay instanceof DeathScreen && cx._deathWasOnline) townTalk.overlay.input('confirm');   // AUDIT CONTRIB A4: through the sequence's own reset, as Enter - the view handed back and the fall stopped, not a respawn under a screen still tilting at the sky
      else hudCtx.quickLoad();
      return;
    }
    if (e.code === 'Escape') cx.backButtonHeld = true;
    if (townTalk.keydown(e, keys)) return;
    // U8a: F5 opens the classic character sheet (the dungeon's key,
    // host rule); preventDefault stops the browser reload.
    // AUDIT 17e F41: preventDefault must run for F5 in EVERY mode -
    // the mode gate skipped the handler AND its preventDefault, so
    // pressing F5 inside a building reloaded the page and destroyed
    // the session. Swallowing the browser reload is not conditional on
    // this ladder having a destination, which is why it runs above it.
    // FS1: the arc this used to defer to is U43, and U43 shipped -
    // worldModes' interior arm routes the whole ui/input.js table over
    // interiorKeyCtx, so F5/F6/L/N/R open the same windows through a
    // shop door as outside it (test/systems/modalkeys.test.js red-proofs the
    // one gate that still stands, a typed name over the bindings).
    swallowBrowserKey(e);   // U47: F5/F6/F11 - one list, in ui/input.js
    // A TYPED FIELD'S KEY JOINS NO RING AND TAKES NO RUNG - dungeon.js's KB1 gate, which this host never
    // had. A field outside every overlay (the social panel's letter) sent its letters down this ladder: W walked,
    // space jumped, F shut the panel. The panel stops its own now; this is the host's half, for any field it did not.
    if (isTextEntryTarget(e.target)) return;
    // ROAD-G G3 - THE RING IS FILLED BEFORE THE LADDER. InputManager
    // .PollInput (:1795-1809) rebuilds `heldKeys` every frame whatever
    // the dispatch does - `foreach (KeyCode k in KeyCodeList) if
    // (GetPollKey(k)) AddHeldKey(heldKeys, k)` runs before
    // GameManager.Update reads a single Action. This add used to sit at
    // the BOTTOM of the ladder, so every key that DISPATCHED (F5, R, M,
    // V, Escape) returned above it and never entered the Set at all.
    // That was invisible while nothing read the ring; it is not now,
    // because the Set IS the ring ModifierOnlyHeld SCANS (:1632-1639,
    // through ui/input.js's latch) and a key missing from it is a key
    // that cannot disqualify a modifier at all. It stays BELOW
    // the overlay gate: DFU's own Update returns before PollInput while
    // a pausing window is up (:487-503), so a key typed into a window
    // joins no ring there either.
    // TO1: THE TRAVEL PANEL OWNS THREE KEYS while it is up - M for the map, C for the camp, and the TravelExit binding
    // to leave (TravelControlUI.cs:128-147) - and H over it opens the mod's help (:1335-1338; AUDIT-TO1 H1: DisplayHelpInfo
    // is `DaggerfallUI.MessageBox(HelpText.Split('\n'))`, :1005-1014, a boxed line per row). It is NOT in the overlay
    // slot, so nothing above has swallowed them, and it takes them before the world's own M does - the mod's own order,
    // its window being the top one while a journey runs.
    // KB1: AND IT TAKES THEM BEFORE THE RING. In DFU the panel is a pushed window, so a key it answers never reaches
    // PollInput (:487-503); here the arm sat below the ring's fill, so the C that made camp was also a Crouch press
    // on the next frame and the H that opened the help was also SwitchHand's release - one key, two actions.
    if (travelControlUI?.isShowing && !townTalk.overlayActive && (cx.modes?.mode ?? 'exterior') === 'exterior') {
      if (travelControlUI.input(e.code, e)) { e.preventDefault(); return; }
      if (e.code === 'KeyH' && cx.travelOptions) { e.preventDefault(); townTalk.showBox(cx.travelOptions.helpText().split('\n')); return; }
    }
    // AUDIT KB1 (the hosts lens' second finding): A KEY THE MODE'S WINDOW TAKES JOINS NO RING EITHER. townTalk answers
    // for its own slot; with the interior or dungeon window up it declines (`otherOverlayActive`), and the key fell
    // through to here - so the E that closed a shop's window was on the next frame's down ring, `pressed(...,
    // 'Interact')` fired on a slot now empty, and the shopkeeper's window opened again. This listener runs BEFORE the
    // mode machine's (registered at createWorldModes, after it), so the window is still up here. DFU's PollInput never
    // runs under a pausing window (InputManager.cs:487-503).
    if (!cx.modes?.overlayHeld) {
      keys.add(e.code);
      noteKeyDown(latch.edge, e.code, e.repeat);   // MWCROUCH: the press event, buffered for the frame that reads it
    }
    // (f3/input) - THE COMBO ARM'S MISSING ARGUMENT.
    // actionOf resolves a COMBO code only when it is handed the host's
    // held-keys Set (ui/input.js:"and the whole of DFU's"), and no host passed one - so
    // GetUnaryKey's combo branch (InputManager.cs:1666-1712) was live
    // for the POLLED actions, which read through held(), and dead for
    // every DISPATCHED one. A player who bound Inventory to Shift+I in
    // the controls window got the Status box instead and could never
    // open the inventory. The Set is the ring filled just above, this
    // press included, and actionOf reads it through the held-first
    // LATCH (G3/GR); it carries the suppression half too (:1681-1685,
    // "space is jump, LeftShift+Space opens inventory: ignore it").
    // (the UX backlog: "So you wont add multiple key bindings even when asked?"): A SHARED KEY DOES
    // ALL IT WAS GIVEN. A key a player put on more than one action (inputActions.js shareBinding - the Controls pages'
    // "use for both") answers each of them, owner first, and the ladder - `worldKeyAction` below, word for word, each `return`
    // now the press being used - runs once per action. A key with none runs it once with null: the HUD's own shortcuts are
    // keys, not actions, and they answer on the first pass alone, so a shared F10 cannot flip the large HUD twice.
    const acts = retroToggleKey(e, keys) ? [] : actionsOf(e, keys);   // I2: the registry owns the code -> action read; AUDIT RETRO1 G3: Shift-F11 is the HUD's (below), never QuickLoad's - routeKey's hosts take it first too
    // AUDIT UXB1 F1: ...until a WINDOW comes up - a pausing one (bindCursorToggle's own predicate) or a pointer surface
    // (the chat, the friends panel, the F-menu: they pause nothing, and take keys). The keys are its from there: a key
    // shared by two windows' doors opens the first, not both stacked, and nothing after a door is done behind it.
    if (!cx._worldKeysLive) return;   // KEY-BOOT: the ladder's arms read bindings the boot has not reached yet
    { const _cid = challengeKey(e, revenantChallengePending()); if (_cid) { e.preventDefault(); revenantChallengeAnswer(_cid); return; } }   // a revenant's lines answered by their keys, before the ladder (the fate keys' shape)
    const windowUp = () => gamePaused() || (cx.modes?.modalWindowUp?.() ?? false) || pointerSurfaces.size > 0;
    const upBefore = windowUp();
    const pass = acts.length ? acts : [null];
    let spent = false;
    for (let i = 0; i < pass.length; i++) {
      if (worldKeyAction(pass[i], i === 0)) spent = true;
      if (!upBefore && windowUp()) break;
    }
    if (spent) return;
    if (e.code === 'AltLeft') e.preventDefault();
    // DFU parity: mouselook is the resting state - any gameplay
    // keypress re-engages a dropped lock (no click-to-look mode).
    if (!gamePaused() && !pointerSurfaces.size && document.pointerLockElement !== canvas) requestLook(canvas);   // AUDIT SOC B6: never under an open chat, friends panel or F-menu - a key there is the surface's, and a relock under it is a dead panel
    function worldKeyAction(act, first) {
      // The readout yields here too. This host runs its own key ladder rather than routeKey's, so its Escape arm (and
      // its quickslot and window arms) never reach ui/input.js's routeAction, where the one copy of this law lives.
      // Same call, same answer: an action that wants the slot closes the readout first, and Escape is spent by the
      // close.
      if (statusReadoutTakesAction(act)) { e.preventDefault(); return true; }
      // AUDIT SOC B4/D1: F ON A BODY WORKS INSIDE TOO. The social door sat under the exterior gate below, and the
      // interior and dungeon modes' own contexts (scenes/worldModes.js interiorKeyCtx, dungeonCtx) carry no
      // `socialInteract`, so in a tavern or a dungeon - where two players meet as often as in a street - F did nothing
      // at all. It answers here, above the mode gate and under the same overlay and window gates the F-menu opens by
      // (socialMenuCanOpen): the door itself says false on a page with no account, and the ladder falls through.
      if (!townTalk.overlayActive && !cx.travelView?.active && act === 'SocialInteract' && cx.socialMenuCanOpen() && cx.socialInteract()) { e.preventDefault(); return true; }   // AUDIT OW5 V2: nor F on a body in front of the hidden head
      // PROF1/PROF2: Escape ends a gathering act, nothing lost - above the mode gate, so a dungeon vein's act ends as a
      // patch's does (the dungeon's own key context would open its pause); the pause waits for the next press
      if (!townTalk.overlayActive && act === 'Escape' && cx.gatherHost?.cancel()) { e.preventDefault(); e.profActEnded = true; return true; }   // AUDIT 29 D1: marked, so the mode machine's own listener does not pause on it
      // QUICK-LOOT B4: THE TWO KEYS, HERE FOR SOC5's OWN REASON. This
      // sits above the mode gate beside SocialInteract and the
      // quickslots, so it answers in a street, a shop and a dungeon
      // alike - the modal modes run under this host's listener, and a
      // fourth gate invented for loot would be the thing that arm was
      // written to stop. `quickLootArm` refuses unless something is
      // HIGHLIGHTED, so with no list under the crosshair the ladder falls
      // through and P and J are whatever else wants them.
      //
      // It arms a mode and fires the host's own one-frame activate
      // (`_tapArmed`, the same latch the touch tap uses), because the key
      // is known here and only the FRAME has the ray, the pick and the
      // pools that own the container.
      if (!townTalk.overlayActive && !cx.travelView?.active && cx.socialMenuCanOpen() && quickLootArm(act)) { cx._tapArmed = 2; e.preventDefault(); return true; }   // AUDIT OW5 V2: nor the loot keys' activation
      // THE SAME PLACE, FOR THE SAME REASON. A quickslot is worth more in a
      // dungeon than it is on a road, so these three answered above the mode gate
      // too - under the same overlay and pause gates (socialMenuCanOpen is
      // `not paused and no window over the HUD`, which is exactly the door a
      // gameplay key takes here) rather than a fourth gate invented for them.
      // (QS7 below RETIRED that placement: the modal ctxs answer these keys
      // themselves now, so the quickslot is still live in a dungeon and in a
      // tavern - through ONE ladder instead of two.)
      // EXCEPT THE THREE THAT HOLD. QuickUse1, QuickUse2 and QuickSpell are
      // POLLED_ACTIONS now (ui/input.js): a tap performs the slot and a hold
      // cycles it, and only the frame can tell those apart - so this ladder must
      // decline them here exactly as routeKey's own `POLLED_ACTIONS.has(act)`
      // arm does, or the down edge would drink the potion the hold was about to
      // choose. This is WEAPON-VIS2's lesson at a second door.
      // (Nerd-Garden-Co: "if you go into a tavern with a lit torch, pressing 4
      // does not actually make it go out, it just goes thru the 'douse' and
      // 'ignite' motions"). AND THE MODE GATE IS BACK ON THIS ARM, because what
      // it was written to reach now answers for itself. QS2 put the quickslots
      // ABOVE the gate when the modal contexts carried no quickslot doors at
      // all; QS4 gave `interiorKeyCtx` and `dungeonCtx` the whole set, and
      // worldModes' own ladder (U43's one dispatch) routes the same ui/input.js
      // table over them. Two ladders, both live on the same window, both
      // reaching the ONE handheld-torches mod - so a single Digit4 in a tavern
      // pressed `toggleLightPress` TWICE: douse, then ignite, net nothing, with
      // both clips played. That is WEAPON-VIS2's double-fire exactly, at a third
      // door, and the fix is the same one: whoever owns the mode owns the key.
      // (The SocialInteract arm above stays ungated - AUDIT SOC B4/D1's whole
      // finding is that the modal contexts carry NO socialInteract, so there is
      // no second answer to collide with.)
      if (!townTalk.overlayActive && (cx.modes?.mode ?? 'exterior') === 'exterior' && QUICKSLOT_ACTIONS.has(act) && !POLLED_ACTIONS.has(act) && cx.socialMenuCanOpen()) { if (!e.repeat && routeAction(act, hudCtx)) { e.preventDefault(); return true; } if (e.repeat) { e.preventDefault(); return true; } }   // NGC-R2: the press edge alone - a held key's auto-repeat is nothing (ui/input.js routeKey has the law)
      // U45 - THE ONE DOOR PER DESTINATION: this ladder and the large
      // HUD's eleven panels open the same windows, so they read the same
      // object. It is the same law U43 applied to the interior arm, one
      // host over. QuickLoad keeps its own arm below because it is the
      // one action that works with a window UP (the death screen's F11).
      // the travel view from play, for a player who bound the key (it ships unbound - the map's Overworld door is
      // the way in). AUDIT DEEP X-2: and the way out - the same key again (the design notes' "Escape, the same key"), and up
      // again from a view already on its way down. AUDIT DEEP2 A8: above the mode gate - indoors the key is answered
      // (the view's own refusal, said on the notice line), not silent. AUDIT DEEP2 A5: an auto-repeat is nothing - a
      // held key flipped the view up and down thirty times a second.
      if (!townTalk.overlayActive && act === 'TravelView') { if (e.repeat) return true; cx.travelViewKey(); return true; }
      if (!townTalk.overlayActive && (cx.modes?.mode ?? 'exterior') === 'exterior') {
        // AUDIT DISC28 UI-7: THE PRESS EDGE FOR EVERY ARM OF THIS LADDER, as routeKey's own routeKeyAction has it (a
        // repeat of an action is swallowed before any door). AUDIT KB1 put this ladder's guard at the TAIL, below the
        // arms written inline above it, so a held F9 still quicksaved on every repeat (the tail's own note says it
        // cannot), a held Q recast, and a key whose window closed on its press (F5's page) opened it again on the
        // next repeat. DFU dispatches every one of these on an action's edge, which a held key never fires twice.
        // The polled actions (movement, the held quickslots) are the frame's.
        if (e.repeat && act && !POLLED_ACTIONS.has(act)) { e.preventDefault(); return true; }
        // (Nerd-Garden-Co: "tab isn't working in-game"): THE BELL NOBODY
        // RANG. PX15 hung toggleDial on hudCtx and trusted routeKey's
        // Tab arm to ring it - but THIS host never calls routeKey; like
        // exterior it runs its own ladder, and only exterior got the
        // inline arm. So the world's rose was wired and unreachable -
        // the drawn-door-that-opens-nothing bug, inverted. The arm now
        // lives here, behind the same overlay/mode gate as every
        // sibling door; preventDefault only when the dial answers, so
        // classic Tab keeps its default.
        // TO1's travel panel keys are taken ABOVE the ring now (KB1) - see the arm at the ring's fill.
        if (act === 'QuickDial' && hudCtx.toggleDial()) { e.preventDefault(); return true; }   // KB1: the registry's QuickDial, not a literal Tab
        // AUDIT 64 F36/F37 - THE HUD'S OWN SHORTCUTS (DaggerfallHUD.cs
        // :308-318). This host runs its own ladder and never calls
        // routeKey, which is where the other two hosts take these keys,
        // so the arm lives here too or F10/Shift-F10 would work in a
        // dungeon and not in the street - the FOUR HOSTS trap. It stays
        // INSIDE the mode gate: an interior or dungeon mode is mounted
        // by scenes/worldModes.js, whose own routeKey call already
        // answers these keys, and two live arms would flip the setting
        // twice per press and cancel out.
        if (first && hudShortcutKey(e, keys)) { e.preventDefault(); return true; }
        if (act === 'CharacterSheet') { hudCtx.toggleCharSheet(); return true; }
        // LogBook (L) and NoteBook (N) are two of GameManager's own dispatch chain (:541-548) that the port bound and
        // then read nowhere, while ui/quest/questJournal.js sat built with all four of its pages. The interior and
        // dungeon hosts answer them too.
        if (act === 'LogBook') { e.preventDefault(); hudCtx.toggleLogbook(); return true; }
        if (act === 'NoteBook') { e.preventDefault(); hudCtx.toggleNotebook(); return true; }
        // U8d: F6 opens the classic inventory (DFU's default Inventory
        // binding; same host rule as F5).
        if (act === 'Inventory' && inventoryDoorReady()) { hudCtx.toggleInventory(); return true; }
        // M2/I2: the CastSpell action opens the spellbook
        // (GameManager.cs:550-553); the cast is the attack click.
        if (act === 'CastSpell') { e.preventDefault(); hudCtx.toggleSpellbook(); return true; }
        // FIX-F: Q readies the last spell cast, E drops the readied one
        // (EntityEffectManager.cs:257-270) - bound since I1, read by nothing.
        if (act === 'RecastSpell') { e.preventDefault(); magic.recastSpell(); return true; }
        if (act === 'AbortSpell') { e.preventDefault(); magic.abortReadySpell(); return true; }
        // V5: Rest, the last dead binding above ground. It was routed in
        // the DUNGEON's chain and nowhere else, so KeyR outdoors did
        // nothing at all - and with it comes CanRest's town half: the
        // camping refusal, the Vagrancy charge and the watch.
        // S40: the key is R (InputManager.cs:997, SetupDefaults) and
        // GameManager's dispatch (GameManager.cs:534-537) carries no
        // scene gate at all; this ladder's gate is the U43 flag still
        // standing over these lines. ROAD-H H5: a byte-identical SECOND
        // arm stood fourteen lines below, unreachable behind this one,
        // and was deleted - this is the arm that fires.
        if (act === 'Rest') { e.preventDefault(); hudCtx.toggleRest(); return true; }
        // P-slice: the classic quicksave bindings (F9 save, F11 load -
        // InputManager.SetupDefaults), above ground at last.
        if (act === 'QuickSave') { e.preventDefault(); hudCtx.quickSave(); return true; }
        // F-slice: the travel map (V - InputManager.SetupDefaults:1028).
        if (act === 'TravelMap') { hudCtx.openTravelMap(); return true; }
        // The exterior automap (Actions.AutoMap outdoors, DaggerfallUI.cs:633-650, the town-map half of the
        // dispatch), through the registry so M is rebindable like every other action rather than a second hardcoded
        // literal.
        if (act === 'AutoMap') { hudCtx.toggleAutomap(); return true; }
        // Escape with no overlay opens the pause screen; it closes itself on the same key. Which screen is
        // ui/pauseDoor.js's decision (the classic OPTN00I0 panel, or the enhanced menu in pause mode), and
        // pauseDoorReady is that fork's own gate, since only one of the two needs art before it can draw a word.
        if (act === 'Escape' && e.repeat) return true;   // AUDIT DEEP2 A5: a held Escape (past the view's fall) toggled the pause on every repeat
        if (act === 'Escape' && pauseDoorReady()) { hudCtx.togglePause(); return true; }
        // the travel view from play, for a player who bound the key (it ships unbound - the map's Overworld door is
        // the way in). AUDIT DEEP X-2: and the way out - the same key again (the design notes' "Escape, the same key"), and up
        // again from a view already on its way down.
        // AUDIT-MACK F1: THE FALL-THROUGH - see the long note at the
        // same place in `scenes/exterior.js`. `ui/input.js`'s
        // `routeAction` dispatches ten actions onto ctx doors; this
        // ladder had arms for five of them, and `Transport`, `Status`,
        // `UseMagicItem` and the two mode cycles were reachable only by
        // CLICKING the large HUD panel. Nerd-Garden-Co reported the one he uses.
        // The tail is the table now, so a door on `hudCtx` is reachable
        // by its own action the moment it exists.
        //
        // NGC-L1: AND IT IS THE TAIL. AUDIT-MACK wrote it ABOVE the
        // Escape arm just above, so `routeAction` claimed Escape first
        // and that arm became unreachable - which is how NGC-L1's crash
        // reached a player: the table's Escape case hands the door its
        // options, the arm above hands it none, and only the table's
        // route was live. A tail that is not last is not a tail; it is an
        // arm that silently outranks every arm below it. `test/ngck_bugs`
        // gates the position now, not just the presence.
        // this ladder never calls routeKey (the comment
        // above the Escape arm says so directly), so routeKey's own
        // `POLLED_ACTIONS.has(act)` decline (ui/input.js:"if (POLLED_ACTIONS.has(act)) return") never
        // touched this door. hudCtx carries toggleSheath (AUDIT 58, for
        // the large HUD's sheath panel), so 'ReadyWeapon' - Z - reached
        // routeAction from BOTH here AND the frame's own poll below
        // (MWCROUCH's `pressed(latch.edge, keys, 'ReadyWeapon')`, the
        // `zNowW && !zPrevW` latch at the time) on every single press: drawn, then
        // sheathed straight back, net nothing, every time. A player
        // could equip a weapon, see it confirmed in the inventory, hear
        // a sheathe click on every press, and never once see it on
        // screen - `toggleSheathCalls` climbing by exactly 2 a press
        // is what actually caught it, not a guess. The
        // same exclusion routeKey already uses closes this door too.
        if (POLLED_ACTIONS.has(act)) { /* the frame's poll owns it */ }
        else if (e.repeat) { e.preventDefault(); return true; }   // AUDIT KB1: the press edge alone - routeKey's law (ui/input.js), so a held F8/F9 is one shot, one save
        else if (routeAction(act, hudCtx)) { e.preventDefault(); return true; }
      }
      if (act === 'QuickLoad' && (cx.modes?.mode ?? 'exterior') === 'exterior') {
        e.preventDefault();
        hudCtx.quickLoad();
        return true;
      }
      return false;
    }
  };

  // U41: `!townTalk.overlayActive` is the dungeon host's own gate
  // (dungeon.js:"latches this host used", "a right-click on a window is the window's...
  // never a swing"), which these two hosts never got. It matters now
  // that the travel map makes RMB a ROUTINE gesture - its zoom - and
  // an ungated one fires a readied spell or looses an arrow at the
  // world behind the map.
  // the button goes into the held-keys set too. InputManager
  // polls Mouse0/1/2 through the same GetKey dictionary as the keyboard
  // (:995/:1010/:1017), and this Set was keydown-fed only - so AutoRun
  // (Mouse2, the wheel) and the drawn bow's ActivateCenterObject
  // un-draw (Mouse0) could never read true. mouseCode owns the
  // Unity/DOM middle-button crossover; the RELEASE is unconditional.
  const mousedown = (e) => { if (isSwingButton(e.button)) cx.rightHeld = true; const mc = mouseCode(e.button); if (mc) { keys.add(mc); noteKeyDown(latch.edge, mc); } if (isSwingButton(e.button) && !townTalk.overlayActive && walkMode && modeNow() === 'exterior') { if (cx.gatherHost?.acting()) return; if (magic.interceptAttack(true)) return; if (cx.naval?.attackInput(true)) return; weaponRig.attackInput(0, 0, true); } };

  const mouseup = (e) => { if (isSwingButton(e.button)) cx.rightHeld = false; const mc = mouseCode(e.button); if (mc) { keys.delete(mc); noteKeyUp(latch.edge, mc); } if (isSwingButton(e.button) && walkMode && modeNow() === 'exterior') weaponRig.attackInput(0, 0, false); if (isSwingButton(e.button)) navalRelease(); };

  const inputHooks = {   // GP1: one hooks object for the finger AND the pad   // mobile: stick synthesizes WASD; the right half is classified (TI1)
    look: (dx, dy) => {
      lookFilter.add(dx * lookScale() * glassLookScale(spyglass.lens), -dy * lookScale() * lookInvert() * glassLookScale(spyglass.lens));   // AUDIT 28 W7: through the look filter (HANDEDNESS, mat4's law) - SPYGLASS: slowed by the glass
    },
    // TI1: the swipe is the RMB drag - the mousemove arm above, on a
    // finger: the exterior rig here, the modal rig through worldModes
    // indoors, the M2 cast gate in front of both.
    attack: (dx, dy, held, o = null) => {
      cx.gatherHost?.strike(held, o?.repeat === true);   // ACT-TOUCH: mid-act the press is the act's strike (below it is refused for the act, street and modal); PAD-PULSE: never a held stroke's repeat
      if (!walkMode) { cx.swipeHeld = false; return; }
      if (modeNow() === 'exterior') {
        if (yards?.flying()) { cx.swipeHeld = false; return; }   // (AUDIT): a swipe under the yard's decorator turns the eye, never swings
        cx.swipeHeld = held;
        if (held && cx.gatherHost?.acting()) return;   // PROF1: an act's tap is the act's
        if (held && magic.interceptAttack(true)) return;   // M2: an armed cast eats the swing
        if (held && cx.naval?.attackInput(true)) return;   // NAV-H: at a helm with guns the hold lays them (the layers hold it plainly - `aimHold`)...
        if (!held) navalRelease();   // ...and its lift fires them; the rig's release below runs regardless
        weaponRig.attackInput(dx, dy, held);
      } else {
        cx.swipeHeld = false;
        cx.modes?.attackInput?.(dx, dy, held);
      }
    },
    // The tap is a one-frame press of the activate action along the finger's ray; the activate gate fires it on the
    // release. A finger in the docked bar's strip is no world tap at all.
    tap: (x, y, opts = null) => {
      if (cx.modes?.decorFlying?.() || yards?.flying()) return;   // DECOR1e: under the decorator's flight a tap is no press - the bar's Place places; HOME-YARD (AUDIT): the yard's too
      if (!ndcFromScreen(x, y, canvas.clientWidth, canvas.clientHeight, worldViewportRect(canvas.clientWidth, canvas.clientHeight))) return;
      if (cx.gatherHost?.acting() && !opts?.lockOnly) { cx.gatherHost.strike(true); cx.gatherHost.strike(false); return; }   // ACT-TOUCH: mid-act a tap is the act's strike - the click's, which ACT-CLICK made one (the activation it armed did nothing mid-act); STICK-TAP (AUDIT part four): never the stick's lock-only tap (TS1: a thumb re-placed on the stick is the lock pick and nothing below it), nor a tap off the world's view (the docked bar's strip, which the line above throws away)
      cx._tapPoint = [x, y]; cx._tapArmed = 2;   // AUDIT 62 F8: the arm IS the press - see _tapArmed at the gate below
      cx._tapLockOnly = !!opts?.lockOnly;   // TS1: touch.js's stick-half tap (TI1b) - the lock pick and nothing below it
    },
    locked: () => lockOn.locked,
    // The dial button is drawn only where Tab actually opens the rose. openPixelDial refuses off the enhanced skin
    // (ui/pixelDial.js), so on the classic skin the diamond was a drawn door that opens nothing, the lie touch.js's
    // own doc block names. The skin cannot change without a reload (both switches end in location.replace), so this
    // boot-time read is exact.
    dial: true,
    enhanced: true,   // FONT1: the layer's text in the pixel face under the enhanced skin
    cycleMode: () => townTalk.nextMode(),   // T3-touch: the phone's F1-F4
    socialInteract: () => cx.socialInteract(),   // AUDIT SOC C9: the phone's F - the host's own door (a card over the body in front, else the friends panel; false with no account, and the layer's button then does nothing)
    overlayActive: () => townTalk.overlayActive || !!cx.travelView?.active || !!cx.modes?.overlayHeld,   // AUDIT DEEP2 A2: under the view the pad is a cursor (its pick, orbit and zoom) - never the world's look, activation or swing. FIELD BUGS 29h (TOUCH-HELD): and a window on a building's or a dungeon's own stack is a window - the castle guard's terms box had no nav row, so no abc, no keyboard and no Return on a phone (the standalone dungeon host's hook always read its stack)
    // (FIELD BUGS): a d-pad choice whose action is on no key - the Overworld ships unbound
    // the four mode actions ship unbound too - the pad's NextMode lands here, at the host's ChangeInteractionMode
    padAction: (act) => {
      if (MODE_ACTIONS[act]) return townTalk.pickMode(MODE_ACTIONS[act]);
      if (act === 'Spyglass') { cx.glassDoorPress = true; return true; }   // AUDIT CAPTAIN'S SEA S2: the glass's own door - never K, the road's follow too
      if (act === 'ChatOpen') return !!cx.chatPanel?.open?.();   // the chord's Menu - the panel's own door (its key opens it on a trusted Enter alone)
      if (act !== 'TravelView' || townTalk.overlayActive) return false;
      cx.travelViewKey();
      return true;
    },
    // AUDIT CAPTAIN'S SEA S3: the glass under a pad - up, the look stick's click turns its magnification
    glass: { up: () => spyglass.up, zoom: () => { if (spyglass.up) spyglass.zoom = nextGlassZoom(spyglass.zoom); } },
    aboard: () => !!cx.naval?.aboard?.(),
    aimHold: () => !!cx.naval?.atGuns,   // NAV-H: at a helm with guns the attack is the broadside's aim - the pad and the finger HOLD it (no gesture strokes) and look on under it
    // CSA-L: the pad's helm d-pad (ui/gamepadInput.js HELM_DPAD) - at the helm on Enhanced Plus, the helm panel's presses
    helm: {
      up: () => !!(csaRuntime?.isSailing() && csaOn()),
      gesture: (dir, kind) => { let r = false; csaCall(() => { r = helmPadGesture(dir, kind, csaRuntime?.helmPanelState() ?? null, { press: csaHelmPress, hold: csaHelmHold }); }); return r; },
      prompts: () => { let r = null; csaCall(() => { r = helmPadPrompts(csaRuntime?.helmPanelState() ?? null, { glass: glassDpad() }); }); return r && cx.naval?.atGuns ? [...r, ...navalPadPrompts(cx.naval.hudModel(), navalPadCodes())] : r; },   // AUDIT NAV1: and the guns' own rows - AUDIT CAPTAIN'S SEA S3: a d-pad press the player gave the glass is the glass's here too
    },
    stickRuns: () => !csaRuntime?.isSailing(),   // AUDIT PRE-MERGE 0928 U3: at Come Sail Away's helm Run + a side key is the oars' strafe - the stick's throw runs nowhere there, so a full push turns the boat
    // AUDIT 62 F7: the finger's pause gate - the same predicate the
    // mouse arms carry (the mousemove look needs the pointer lock a
    // window frees, the RMB swing tests `!townTalk.overlayActive`).
    paused: () => gamePaused(),
    cardTable: () => !!cx.modes?.cardSeated?.(),   // CARDS-TOUCH: seated at a card table, the finger is the table's (ui/touch/touch.js)
    cardHeld: () => !!cx.modes?.cardPressHeld?.(),   // AUDIT CARDS-6 E1: a finger the cards took is never the stick (ui/touch/touch.js)
    board: { up: () => !!cx.modes?.gambitBoardUp?.() },   // AUDIT KG II C4: at a King's Gambit battle the pad's d-pad is the board's cursor (ui/gamepadInput.js)
    floating: () => playerFloating(player),   // afloat, the pad's Jump/Crouch are FloatUp/FloatDown (ui/gamepadInput.js FLOAT_ARM)
    node: { up: () => profListUp(plaqueActionSelection(), (k) => cx.gatherHost?.hoverName?.(k) ?? null) },   // at a listed node the d-pad steps its rows (NODE_DPAD -> ActChoice)
    riding: () => !!player.riding,   // in the saddle the chord's HorseMount is SaddlePanel (SYSTEMS_RIDING)
  };

  return { keydown, mousedown, mouseup, inputHooks, surfaceOpen, surfaceClose };
}
