// The UI's OWN preferences - which settings category was open, which
// groups are unfolded, the player's Text Size choice, and WHICH SKIN
// the game wears (systems/uiSkin.js owns that decision; this owns the
// bytes).
//
// These are deliberately NOT in the settings store. That store is
// DFU's SettingsManager and it holds exactly 171 keys; a 172nd would
// break the parity pin (settings.test.js asserts ALL_KEYS.length ===
// 171) and would put a port-invented preference into a file whose
// whole point is that it is DFU's. Separate shelf, separate key.
const STORAGE_KEY = 'dagger.ui.v1';
/** the shelf's own revision, so a shelf written before the fix
 *  can be told from one written after it. */
const SHELF_STAMP = '_rev';
/** rev 2 is the shelf written since the hotbar became the default - see loadPrefs. */
const SHELF_REV = 2;

import { appStorage } from './appStorage.js';   // the storage seam
import { onlineForcedPref, rulesetPref, rulesetPrefsForTest } from './online/onlineLane.js';   // the online lane's forcing and the ruleset's rules, read before the shelf
import { FEATURE_PREF_DEFAULTS } from './features.js';   // the port's own switches, declared once on their rows
import { VISIBILITY_GROUPS, VISIBILITY_DEFAULTS, VISIBILITY_PREF_KEYS } from '../net/profileLaw.js';   // the character page's visibility, the law's defaults
import { isStoredTier } from './survival/difficulty.js';   // what the survival key may hold (an import-free leaf)
import { isStoredHorseCare, HORSE_CARE_OLD_ON, HORSE_CARE_OLD_ON_TIER, isStoredWagonUpkeep, WAGON_UPKEEP_OLD_ON, WAGON_UPKEEP_OLD_ON_TIER } from './upkeep/upkeepTiers.js';   // HORSE-TIERS / WAGON-TIERS: what the two upkeep keys may hold (a leaf too)

export const PREF_DEFAULTS = Object.freeze({
  // the enhanced HUD's scale. It lives HERE and not in DFU's
  // settings, and two pins said so before I listened: the settings
  // defaults are BAKED from DFU's vendored ini and nothing hand-edits
  // them, and the tier map's own law is that every key in it "is a
  // real DFU setting". This one is not - DFU has no HUD of this shape
  // to scale - so it belongs in the port's own prefs, beside the other
  // things only this port has.
  hudScale: 1,
  // L10N1b (Nerd-Garden-Co: "a proper localization/translation integration"): the language the game's text is shown
  // in - a systems/localeCatalog.js tag, 'en' the port's own. Read at boot (scenes/localeData.js initLocale; ?lang=
  // overrides it for one visit). `languageOffered`: the front door has offered the browser's own language once and
  // the player answered, so it asks no more.
  language: 'en',
  languageOffered: false,
  // the
  // held map's interface scale - 'auto' (the screen's height over 1080) or a number (ui/map/mapScale.js).
  mapScale: 'auto',
  // the character sheet's Standing page lists every organization's standing, not only the player's memberships
  // (systems/faction/factionStanding.js). STANDING-ON (Nerd-Garden-Co: "should be on by default"): on - the shelf writes no
  // default, so a player who never pressed the row moves with it, and one who pressed it off keeps their Off.
  standingAll: true,
  // HUD-MOVE (Nerd-Garden-Co: "make chat, hp mana stamina bar segment and all the element moveable and add a reset UI
  // and lock UI in the settings (lock should be on by default)"): the Enhanced Plus HUD's own layout. `hudLocked` is the
  // lock (on: nothing moves, the HUD is pointer-transparent as ever); `hudLayout` is { id: { x, y } }, each piece's
  // nudge in screen pixels from where the sheet stands it (ui/hud/hudLayout.js). null is every piece where the sheet puts it.
  hudLocked: true,
  hudLayout: null,
  // OWNER CORRECTION (line, 2026-11-29): the emptied display slot's outline is the player's to DIM (systems/decor/outlineAlpha.js);
  // null follows the ruleset's housing.display.outline_alpha, which stays the ceiling nobody brightens past.
  decorOutlineAlpha: null,
  // off, the three bars move as
  // one piece; on, each moves on its own.
  hudBarsSplit: false,
  // while moving a piece, its edges and centre catch on the other pieces' and the screen's
  hudSnap: true,
  // the target bar's
  // face - 'bar' is the plain track under the compass, 'blade' the
  // twin-bladed picture whose fill recedes toward its hub. The port's own,
  // like hudScale: DFU draws no enemy health at all.
  foeBarStyle: 'bar',
  // ENHANCED IS THE DEFAULT (Nerd-Garden-Co). Read it through
  // uiSkin.js rather than here - that module resolves the ?skin
  // override on top of this and is the one place the vocabulary lives.
  skin: 'enhanced',
  // the UI pack worn over the CLASSIC skin - 'none' or a systems/uiPack.js UI_PACKS id
  // (GrimoireUI). Read it through uiPack.js activeUiPack, which answers the URL and the skin on top of it.
  uiPack: 'none',
  // Enhanced Plus - the refreshed dress over the enhanced skin (systems/uiSkin.js isEnhancedPlus).
  // `enhancedPlus`, the switch between it and plain Enhanced (PLUS-DEFAULT turned it on), is
  // RETIRED - plain Enhanced is gone and Plus is simply the enhanced skin. A stored value is read by nothing.
  // Enhanced Plus's colours - a ui/enhanced/enhancedFrame.js PLUS_THEMES id; 'slate' is the kit as it ships.
  plusTheme: 'slate',  plusCursor: true,   // the gauntlet cursor - off gives the system pointer back
  plusItemHover: true,   // the inventory's hover card - off keeps the right-click menu, drops the card
  // THE TUO GRIMOIRE DRESS over the enhanced skin ('none' or 'grimoire' - ui/grimoireDress.js), and
  // its card's two choices: the page the windows are written on ('cream' | 'scroll') and what the front door and the
  // full screens stand on ('desk' | 'map'), and the vitals' vials upright in the corner or lying in a row ('upright' |
  // 'row'). While the dress is worn `plusTheme` stays the player's, unworn.
  plusDress: 'none', grimoirePages: 'cream', grimoireBackdrop: 'desk', grimoireVitals: 'upright', grimoireSpellbook: 'book',
  grimoireDial: 'classic',   // the Tab dial's doors - Daggerfall's own art ('classic') or the pack's paintings ('pack')
  // the face the enhanced skin's words are written in ('game' | 'sans' | 'mono' | 'dyslexic' |
  // 'system', ui/textFont.js) and the installed font 'system' names.
  textFont: 'game', textFontSystem: '',
  // the language channel this player chose ('' none, else a net/wire.js CHAT_LANGS code - /lang).
  // each channel's lines in its own colour (World white, Region green, Guild purple, Local grey ...). PING1:
  // a line naming me with an @ chimes.
  chatLang: '', chatChannelColours: true, chatPingSound: true,
  // the Trade and LFG channels this player joined (/join, /leave) - off until they choose one,
  // so a player who never does sees no new tab.
  chatTrade: false, chatLfg: false,
  packPhoneDoll: false,   // the pack's body on a phone - hidden until the header's Body shows it
  // PADPLUS1: the Plus controller - the crossbar ('auto' while a pad is connected, 'on', 'off'), run as a toggle on
  // the Run button, and the version of the one-time layout move already made (ui/plus/plusPad.js)
  plusCrossbar: 'auto', plusToggleRun: true, plusPadLayout: 0,
  // PADPLUS10: the d-pad's tap and hold per direction (null = the defaults, ui/plus/plusPad.js PLUS_DPAD_DEFAULTS) and the
  // two sticks' sensitivity multipliers - the Controller bindings window writes them
  plusDpad: null, plusStickLeft: 1, plusStickRight: 1,
  // the controller cursor's assisted feel (systems/padCursor.js) - its curve, ramp, boost and the pull to
  // a control; off is DFU's linear cursor, on both skins
  padCursorAssist: true,
  // CTRL-B: the pad's glyph family ('auto' reads the id; 'xbox' / 'ps' / 'deck' / 'switch' force one - a DualSense under
  // Steam Input or DS4Windows reports as an Xbox pad), rumble (off until a device test says otherwise) and the look
  // stick's response curve exponent over the post-deadzone throw (1 is DFU's linear look)
  padFamily: 'auto', padRumble: false, padLookCurve: 1,
  // TECH-FX: how much a weapon technique moves the screen - its camera
  // springs, its shake and the hands' dip (combat/technique/techniqueFx.js techniqueMotion); 0 moves nothing on the screen (its
  // burst and its sound stay). GATHER-FEEL II: and a gathering tool's landed blow (systems/gatherBlow.js gatherBlowFeel)
  techniqueMotion: 1,
  // PEERMENU1: the player menu's two binds, keyboard and controller, each { code, hold } (null = the defaults: hold E,
  // hold A - systems/peerMenuBind.js). Online only.
  peerMenuKey: null, peerMenuPad: null,
  // the Online door's two fields - the name over the
  // player's head and the relay to join (net/online.js DEFAULT_SERVER when empty).
  onlineServer: '',
  // the chat put
  // away, across sessions. A player who hid it wants it hidden next
  // launch too - the panel is still built and still counting unread,
  // so bringing it back finds the room where they left it.
  chatHidden: false,
  // the chat
  // box's width and its list's height in CSS pixels, as the player dragged them - null is the sheet's own default
  // (min(440px, 100vw - 28px) wide, min(220px, 34vh) of list). The text's scale follows the width (ui/chatPanel.js).
  chatWidth: null,
  chatListHeight: null,
  // THE PHONE IN HAND, TUNED (Nerd-Garden-Co: "enhance the mobile
  // element... camera movement, character movement and a more phone
  // built feel"). The touch layer's own knobs - DFU has no touch input
  // (Ledger A, TI1) so none of these is a DFU setting and none may go
  // in the baked catalog. Read at the point of use by ui/touch/touch.js; set
  // from the Enhanced pane's Touch card, which mounts only where the
  // device reports touch.
  touchLookSensitivity: 1,   // a multiplier on the mouse sensitivity the drag already rides (0.25..4)
  touchAnalogStick: true,    // the stick's throw is the speed (InputManager's joystick arm) - off is TI1's 8-way digital
  touchStickAnchor: 'float', // 'float': the stick is born under the finger; 'fixed': it lives bottom-left and the finger's offset is the throw
  touchGyroLook: false,      // fine aim from the phone's rotation, on top of the drag - opt-in (iOS asks permission)
  touchGyroSensitivity: 1,   // 1 = a degree of phone is a degree of camera
  touchHaptics: true,        // a short vibration on a button, an armed swipe and a lock
  touchFullscreen: true,     // the first touch asks for fullscreen and a landscape lock where the browser allows it
  // the corner's three slots, from the corner in (ui/touch/touchButtons.js) - TI1's two, and
  // TOUCH-HOLD's Interact ( part four: the professions' E, which a phone never had)
  touchButton1: 'Jump',
  touchButton2: 'ReadyWeapon',
  touchButton3: 'Interact',
  // whether a player OUTSIDE my party may cast the stranger's list of spells on me (Heal,
  // Regenerate, Cure, Fortify, Shield, resistances, Jumping, Water Breathing - systems/allyCast.js). On: a player's ask.
  acceptStrangerSpells: true,
  restWithParty: true,   // off - I rest alone, and the party rests without me
  // PROF1: GENTLE ACTS - an accessibility choice, the port's own: every
  // profession's act completes at a plain result, with no clean bonus and no bruise. Set on the Professions page.
  gentleActs: false,
  showToTravellers: true,   // off - the region's travellers do not see where I am (my party always does)
  // `mwArms` (MWA1's arms switch) is retired - the attached Morrowind files are the switch, and
  // Remove data the off (combat/weapon/weaponRig.js autoBuildArms, ui/enhanced/enhancedMenu.js morrowindCard). A stored value is
  // read by nothing.
  // (per-request): a peer without a Morrowind body is drawn as their class's animated sprite by default
  // (net/remotePlayers.js classMobileType/_syncMobilePeer) - the same billboard a hostile Warrior/Mage/etc. already
  // is, puppeted by their pose instead of AI. Off returns to the flat paperdoll every peer used to be drawn as.
  // Defaults ON: this needs no attached data and no build step, so there is nothing to opt INTO the way Morrowind
  // assets are - only a look a player might prefer to opt OUT of.
  // Morrowind assets are the player's opt-in: off until switched on, and off reads and draws nothing of Morrowind.
  morrowindAssets: false,
  peerClassSprites: true,
  peerAttackSounds: true,   // other players' swing sounds - on by default
  peerFootsteps: true,   // other players' footstep sounds - on by default
  // how many other players an
  // Oblivion Gate's court draws at once - the nearest, the party always (net/gate/gateCrowd.js GATE_CROWD_TIERS; 0 everyone,
  // the default - Nerd-Garden-Co: "The default other setting should be everyone"). Its GATE_CROWD_DEFAULT, pinned equal by
  // test/systems/gatecrowd.test.js and not imported: the shelf is on the boot path, and the import made net/gate/gateCrowd.js the
  // entry's 69th file, past BOOT2's ceiling (test/render/boot2.test.js)
  gateCrowd: 0,
  // how far
  // out, in metres on the ground, other players are drawn - my party and the one I duel always (net/peer/peerRange.js
  // PEER_RANGE_TIERS; 0 everyone the relay sends). The default 300, past a player's shot (200 m); its PEER_RANGE_DEFAULT, pinned
  // equal by test/systems/peerrange.test.js and not imported, for GATE-CROWD's reason above
  peerRange: 300,
  // how far out, in metres on the ground, other players' yards are
  // drawn - one's own always (scenes/homeYards.js YARD_RANGE_TIERS; 0 none). The default 300, the distance every yard was
  // drawn at before; its YARD_RANGE_DEFAULT, pinned equal by test/scenes/yardrange.test.js and not imported, for GATE-CROWD's reason
  yardRange: 300,
  nightCrickets: true,   // the night crickets loop (SoundClips.AmbientCrickets) - on by default; off silences it
  distantHowl: true,     // the distant howl (SoundClips.AmbientDistantHowl) - on by default; off silences it
  // `mwSheathing` (Weapon Sheathing on the third-person body) is
  // declared on its Features row (systems/features.js), RF4's law - it
  // arrives through FEATURE_PREF_DEFAULTS below.
  // FPS1 (a player via Nerd-Garden-Co: "we need an ingame fps counter").
  // The overlay in ui/fpsCounter.js: frames a second and the frame's
  // milliseconds, worst frame of the second beside it. ?fps forces it
  // on for a probe; this is the player's own switch on the Enhanced
  // pane. Off by default - a number over the game is a diagnostic.
  showFps: false,
  showNowPlaying: true,   // NOWPLAYING: the song sounding, small, bottom-left - on by default (the player asked for it); the switch hides it
  showFpsDetail: false,   // the full console (mean/worst, script line, GPU, canvas size) - off by default, same as showFps
  // the
  // tutorial's popups (on unless turned off, from the menu's Tutorials tab) and the pages read - ids of
  // systems/tutorialCatalogue.js, in its order; null is none read. The player's, not the character's
  // (systems/tutorials.js says why).
  tutorialPopups: true,
  tutorialsSeen: null,
  // the newest patch notes read (MAJOR.MINOR.PATCH), so the title screen's card shows once after an update; null is a first run
  notesSeen: null,
  // UXB1-A (the UX backlog: '"Skip Start Video" in the options. Watching it once is great, having to skip
  // it every time is tedious. Disabled by default, of course.'): open straight onto the menu - no INTRO2 film at the
  // front door, and on the classic skin no ANIM0001 splash before the title (main.js). ?nointro and ?novideo do the
  // same for one visit. Off by default: the film is how the game introduces itself.
  skipStartVideo: false,
  // the PrintScreen key's download - on, the PNG is saved as KB1 always saved it; off, the shot is
  // kept in the gallery alone (ui/screenshot.js). The Screenshots pane's own switch, so it is no Features row.
  shotDownload: true,
  // the Web MIDI output the music plays on, by its name - '' is
  // none, the game's own synth (systems/midiOut.js). A device, not a taste, so it is no Features row.
  midiOut: '',
  // what the Features home's All off moved, tile id ->
  // the segment it had, so Restore can put it back - across launches. null is nothing to restore.
  featuresRestore: null,
  proceduralSky: true,   // LEGACY: read only by the migration in loadPrefs
  // THE PORT'S OWN
  // FEATURE SWITCHES ARE DECLARED ONCE, ON THEIR ROWS. The Features
  // registry (systems/features.js) is the one declaration of an
  // enhanced switch - its default (`initial`) and the online lane's
  // answer (`online`) ride the row beside its title and note - and
  // this shelf takes the defaults from it: enhancedEnvironments,
  // enhancedAI, enhancedCombatVisuals, enhancedWater, landViewDistance,
  // grassDensity, cloudQuality, lootRarity. The prose each carried here
  // (RA1/EE1, the AI, ECV1, WATER1, LV1, PERF1, LR1) is the row's note
  // now. Adding a switch is one row; nothing here.
  ...FEATURE_PREF_DEFAULTS,
  // who sees each group of the character page - the local mirror of the server's row (net/profileLaw.js)
  ...Object.fromEntries(VISIBILITY_GROUPS.map((g) => [VISIBILITY_PREF_KEYS[g], VISIBILITY_DEFAULTS[g]])),
  textScale: 0,        // 0 = normal, 1 = large (buys a whole scale step)
  // the player's voice choices, the whole set under one key (voice/voiceSettings.js VOICE_DEFAULTS projects it) - null is every choice its default: opt-in off, push-to-talk on. The port's own: DFU has no voice.
  voice: null,
  category: 'game',
  open: {},            // "video:stored" -> true
});

let _prefs = null;
const storage = () => appStorage();   // localStorage in a browser, the shell's file store in the app

export function loadPrefs() {
  _prefs = { ...PREF_DEFAULTS, open: {} };
  try {
    const raw = storage()?.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (p && typeof p === 'object') {
        _prefs = { ...PREF_DEFAULTS, ...p, open: { ...(p.open ?? {}) } };
        // The loot ladder and the Enhanced AI, the two keys an old shelf could hold at a stale default, are the
        // ruleset's now, so getPref never reads the shelf for either and nothing here adopts one.
        // THE HOTBAR BECAME THE
        // DEFAULT on `quickbarStyle`, and a shelf written before it stored nothing there - 'quickbar' was the default
        // and this shelf writes no default. A player who turned the quick slots Off stored `quickslots: false` alone,
        // and the new default would put a bar up over that answer; a shelf older than rev 2 holding it keeps the
        // diamond's style, and so stays Off. Diamond was the old default and left no trace: it moves to the hotbar
        // with everyone who never chose.
        if ((p[SHELF_STAMP] ?? 0) < 2 && p.quickbarStyle === undefined && p.quickslots === false) _prefs.quickbarStyle = 'quickbar';
        // THE GRASS IS FULL BY DEFAULT AGAIN
        // (features.js 'grass', grassDensity 0 to 1), and AUDIT MEADOW1's adoption that stood here - an unstamped
        // shelf's `grassDensity: 1` moved to its Off - went with the Off: that Full is the default again. Nothing stored
        // moves back. The shelf writes no default, so a stored Off, Half or Quarter was pressed while Full was the
        // default, and stands; an Off pressed (or re-saved) while Off was the default was the default then, so the shelf
        // dropped it, and that player is on Full with everyone else.
        // a shelf written before Enhanced Environments existed
        // carries only the old sky answer. It becomes the new key's,
        // ONCE - only when the new key is absent - so a player who has
        // since chosen explicitly is never overwritten.
        if (p.enhancedEnvironments === undefined && p.proceduralSky !== undefined) {
          _prefs.enhancedEnvironments = !!p.proceduralSky;
        }
        // THE SURVIVAL SWITCH BECAME THREE TIERS
        // ON THE SAME KEY (survival/difficulty.js SURVIVAL_STORED). Off is
        // stored as the old switch's own `false`, so a shelf written before
        // needs nothing - and it can only hold `false`, since `true` was
        // the default and PREF1's shelf writes no default: a player who
        // turned the arc off stays Off, and one who never touched it
        // stored nothing and moves with the default (Casual then, as Nerd-Garden-Co
        // asked; Boons since BOONS-DEFAULT). AUDIT SURV-TIERS: anything else
        // on the key (a hand-edited `true`, a corrupted value) names no
        // tier and is dropped HERE, so
        // the Features bar - which matches a stored value by its string -
        // and the laws read the one default rather than two answers.
        // a fourth tier, Boons, stored by name -
        // isStoredTier reads the table, so it is kept like the others.
        if (p.survival !== undefined && !isStoredTier(p.survival)) _prefs.survival = PREF_DEFAULTS.survival;
        // HORSE-TIERS (Nerd-Garden-Co: "Allow turn off. Rework this system to be more in line with how we handle
        // climates and calories boons."): HORSE CARE BECAME THREE TIERS ON THE SAME KEY (upkeepTiers.js
        // HORSE_CARE_STORED), SURV-TIERS' way. Off is stored as the old switch's own `false`, so a player who turned
        // horse care off is on Off with nothing converted. The old default, On, was never stored, so a player
        // who never touched the switch stored nothing and plays the new default - Boons, BOONS-DEFAULT's reading. An On
        // written to the shelf all the same chose the system as it stood, and lands on Hard (HORSE_CARE_OLD_ON); any
        // other value names no tier and is dropped here, as the survival key's is, so the bar and the laws agree.
        if (p.horseCare !== undefined && !isStoredHorseCare(p.horseCare)) _prefs.horseCare = p.horseCare === HORSE_CARE_OLD_ON ? HORSE_CARE_OLD_ON_TIER : PREF_DEFAULTS.horseCare;
        // WAGON UPKEEP THE SAME WAY, on its own key - a stored Off
        // (the old switch's `false`) stays Off, nothing stored plays the new default (Boons), an On written to the
        // shelf lands on Hard (WAGON_UPKEEP_OLD_ON), and any other value is dropped here.
        if (p.wagonUpkeep !== undefined && !isStoredWagonUpkeep(p.wagonUpkeep)) _prefs.wagonUpkeep = p.wagonUpkeep === WAGON_UPKEEP_OLD_ON ? WAGON_UPKEEP_OLD_ON_TIER : PREF_DEFAULTS.wagonUpkeep;
      }
    }
  } catch (e) {
    console.warn('[uiPrefs] stored screen preferences unreadable; using defaults', e);
  }
  return _prefs;
}
/** THE SHELF CARRIES THE PLAYER'S
 *  CHOICES, NOT A SNAPSHOT OF THE DEFAULTS.
 *
 *  It used to write `_prefs` whole - and `_prefs` is
 *  `{ ...PREF_DEFAULTS, ...stored }`, so the FIRST `setPref` of any key
 *  materialised EVERY default into storage. From that moment a stored
 *  value was indistinguishable from a deliberate answer, and a default
 *  the port later changed could never reach a player who had once
 *  touched any setting at all. LR5 is where that bit: the loot ladder's
 *  default went true, and every existing player - Nerd-Garden-Co included - would
 *  have gone on reading the `lootRarity: false` their shelf had written
 *  FOR them, and reported the switch as not working.
 *
 *  So a key whose value equals the default is DROPPED rather than
 *  written. Reading is unchanged (`getPref` already answers
 *  `_prefs[k] ?? PREF_DEFAULTS[k]`, and a stored `false` still beats a
 *  `true` default - `??` falls through on null/undefined alone), so
 *  this moves no behaviour today; it stops the shelf lying about what
 *  the player asked for, which is what makes every FUTURE default
 *  change land. `open` is the player's own map and is always written. */
export function savePrefs() {
  try { storage()?.setItem(STORAGE_KEY, JSON.stringify(overridesOf(_prefs ?? PREF_DEFAULTS))); return true; }
  catch (e) { console.warn('[uiPrefs] screen preferences could not be saved', e); return false; }
}
/** The shelf's real overrides: every key whose value differs from the
 *  default, plus `open` and the stamp. Pure; pinned in test/systems/pref1_shelf.test.js. */
export function overridesOf(prefs) {
  const out = {};
  for (const [k, v] of Object.entries(prefs ?? {})) {
    if (k === 'open') continue;
    if (Object.hasOwn(PREF_DEFAULTS, k) && v === PREF_DEFAULTS[k]) continue;   // the default is not a choice
    out[k] = v;
  }
  out.open = { ...(prefs?.open ?? {}) };
  out[SHELF_STAMP] = SHELF_REV;
  return out;
}
export function getPref(k) {
  const forced = onlineForcedPref(k);   // online is the enhanced lane, whole - a forced switch reads forced and the shelf is not written
  if (forced !== undefined) return forced;
  const ruled = rulesetPref(k);   // a rule of the game: the ruleset's row online, the server's default offline - a saved choice is never read
  if (ruled !== undefined) return ruled;
  if (_prefs === null) loadPrefs();
  return _prefs[k] ?? PREF_DEFAULTS[k];
}
export function setPref(k, v) { if (_prefs === null) loadPrefs(); _prefs[k] = v; return savePrefs(); }   // the store's word comes back - a refused write is the caller's to carry another way
export function isOpen(catId, group) { return !!getPref('open')[`${catId}:${group}`]; }
export function setOpen(catId, group, open) {
  if (_prefs === null) loadPrefs();
  _prefs.open = { ..._prefs.open, [`${catId}:${group}`]: !!open };
  savePrefs();
}
export function resetPrefs() { _prefs = { ...PREF_DEFAULTS, open: {} }; savePrefs(); }
export function _resetForTests() { _prefs = null; rulesetPrefsForTest(null); }
