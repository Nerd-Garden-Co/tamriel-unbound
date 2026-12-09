// THE QUEST PACK LOADER (Q4-v) - the vendored DFU quest pack
// (vendor/dfu-quests: 265 quest sources + the tables, MIT,
// provenance-pinned README) into the browser. Vite's raw glob turns
// each .txt into a lazy chunk; loadQuestPack() preloads them ALL once
// so the machine's data seams stay synchronous (the C# shape - DFU
// reads files off disk on demand; the port fronts one await).
//
// import.meta.glob is a Vite compile-time macro - node
// tests never import this module (they feed the bridge fs-backed
// seams). The tables ALSO land in the quest system's module registry
// (loadQuestTables) - the parser's static tables and the pack's list
// tables load from one place.

import { loadQuestTables } from '../../systems/quest/tables.js';
import { registerQuestList, SHIPPED_QUEST_LISTS } from '../../systems/quest/questLists.js';   // a pack's lists, registered from its folder
import { packQuestEntries } from '../../systems/vendorPacks.js';
import { packsOn, OFF_SWITCHED } from '../../systems/packSwitches.js';   // the packs on are the resolver's (excludes / requires); behind the adult env
import { PACK_VENDORS, VENDOR_PACKS, modSetting as packModSetting, isModHeld as packModHeld } from '../../systems/modSettings.js';
import { installStorylineFolder, groupStorylineFiles } from '../../systems/questlines/qlRegistry.js';   // the storyline folders
import { QUESTLINES_PREF } from '../../systems/questlines/qlLaw.js';
import { getPref } from '../../systems/uiPrefs.js';
import { modSettingIfDeclared, isModHeld } from '../../systems/modSettings.js';
import { getBool } from '../../systems/settings/settings.js';   // MB-0: the adult packs' nudity gate
import { applyForageFix } from '../../systems/foraging/foragingLaw.js';   // Foraging's quest and list patches, applied as they are read
import { applyQuestPatches, headerKeyed } from '../../systems/quest/questPatches.js';   // QUEST-PATCH WIRED (2026-11-14): the DFU quests' own patches (START1's _BRISIEN waking, SHAM-TRAIL, DUEL-TOWN) were never applied at runtime

const tableFiles = import.meta.glob('../../../vendor/dfu-quests/Tables/*.txt', { query: '?raw', import: 'default' });
const questFiles = import.meta.glob('../../../vendor/dfu-quests/Quests/*.txt', { query: '?raw', import: 'default' });
// RR3: a vendored mod's Quests/ folder - its QuestList-<name>.txt lands
// with the tables (the registered list's seam) and its quest sources
// with the pack's (GetQuest checks the mod's folder the same way).
// WA1: Warm Ashes - Ships' too - its list and its four loose quests
// (the manifest's LooseQuestsList: DFU's GetQuest finds a loaded mod's
// quest by name, AnyModContainsQuest; the source seam here is that).
const modQuestFiles = {
  ...import.meta.glob('../../../vendor/roleplay-realism/Quests/*.txt', { query: '?raw', import: 'default' }),
  ...import.meta.glob('../../../vendor/warm-ashes-ships/Quests/*.txt', { query: '?raw', import: 'default' }),
  // FORAGE1: Foraging's list and its 22 quests, verbatim - FORAGE-FIX's patches applied as they are read (below)
  ...import.meta.glob('../../../vendor/foraging/Quests/*.txt', { query: '?raw', import: 'default' }),
  // the port's own starts' scripts (systems/starts/starts.js) - the tutorial questline _TUTOR_TUO among them,
  // started for every new character (questBridge.js GAME_START_QUESTS); the node twin reads the same folder
  // (test/qlSources.mjs QUEST_DIRS 'starts')
  ...import.meta.glob('../../systems/starts/quests/*.txt', { query: '?raw', import: 'default' }),
  // the questlines' own steps (systems/questlines/qlLines.js, 39 scripts) - never loaded before, so
  // no line's step could start; the node twin reads the same folder (test/qlSources.mjs QUEST_DIRS 'questlines')
  ...import.meta.glob('../../systems/questlines/quests/*.txt', { query: '?raw', import: 'default' }),
};
// THE STORYLINE FOLDERS - a drop-in line is one folder, `line.json` and its steps' scripts
// (systems/questlines/qlStoryline.js), globbed here with no code line per line: the shipped tree's
// systems/questlines/quests/<line>/ and every vendored pack's Questlines/<line>/. A pack's folders load behind the
// Features row `questlines` (the player's switch offline, forced on online) and the pack's own vendor switch where one is
// declared (modSettings.js; a vendor with none is operator-shipped content, on); the shipped folders always. The
// registry (qlRegistry.js) decides the duplicate rule and refuses a folder with any problem, whole.
const storylineFiles = {
  ...import.meta.glob('../../systems/questlines/quests/*/*.txt', { query: '?raw', import: 'default' }),
  ...import.meta.glob('../../systems/questlines/quests/*/line.json', { query: '?raw', import: 'default' }),
  ...import.meta.glob('../../../vendor/*/Questlines/*/*.txt', { query: '?raw', import: 'default' }),
  ...import.meta.glob('../../../vendor/*/Questlines/*/line.json', { query: '?raw', import: 'default' }),
};
const storylinePackOn = (vendor) => vendor == null || (!!getPref(QUESTLINES_PREF) && !isModHeld(vendor) && modSettingIfDeclared(vendor, 'Enabled') !== false);

const stripBom = (s) => s.replace(/^﻿/, '');
const baseName = (path) => path.split('/').pop().replace(/\.txt$/, '');

let _pack = null;

/** Load every table + quest source once; answers the bridge's data
 *  seams. Safe to call repeatedly - one shared load. */
export async function loadQuestPack() {
  if (_pack) return _pack;
  _pack = (async () => {
    const tables = new Map();
    await Promise.all(Object.entries(tableFiles).map(async ([path, load]) => {
      tables.set(baseName(path), stripBom(await load()));
    }));
    const quests = new Map();
    await Promise.all(Object.entries(questFiles).map(async ([path, load]) => {
      const name = baseName(path);
      const text = stripBom(await load());
      // QUEST-PATCH WIRED (2026-11-14): systems/quest/questPatches.js's table (START1's _BRISIEN, SHAM-TRAIL, DUEL-TOWN)
      // had no caller, so the classic start still said the cave's waking (`say 1025`) on an outdoor start and the
      // journal told the wreck. The same warn-and-ship law as FORAGE-FIX below: a patch that no longer finds its line
      // loads the author's text as shipped.
      let patched = text;
      try { patched = applyQuestPatches(name, text); } catch (e) { console.warn(`[questData] ${e.message} - loaded as shipped`); }
      quests.set(name, headerKeyed(name, patched).split(/\r?\n/));   // the header is the key a receiver looks the copy up by
    }));
    await Promise.all(Object.entries(modQuestFiles).map(async ([path, load]) => {
      const name = baseName(path);
      const text = stripBom(await load());
      // FORAGE-FIX: Foraging's quest and list patches (Q7-Q9, Q13) over the author's
      // own text - never an edit of it. A patch that no longer finds its line is a changed file: it warns and the
      // author's text loads as shipped, so one mod's patch can never take the whole pack (and the scene) down with it.
      let patched = text;
      if (path.includes('/vendor/foraging/')) {
        try { patched = applyForageFix(name, text); } catch (e) { console.warn(`[questData] ${e.message} - loaded as shipped`); }
      }
      // the starts' own scripts take the port's patches by name as DFU's do (the starting
      // set's step in _STARTIB / _STARTHD) - the same warn-and-ship law; the node twin reads them the same (qlSources.mjs)
      if (path.includes('/systems/starts/quests/')) {
        try { patched = applyQuestPatches(name, text); } catch (e) { console.warn(`[questData] ${e.message} - loaded as shipped`); }
      }
      if (name.startsWith('QuestList-')) tables.set(name, patched);
      else quests.set(name, headerKeyed(name, patched).split(/\r?\n/));
    }));
    // the storyline folders, in the loader's order (vendor, then line, by name - the duplicate rule's "earlier")
    for (const folder of groupStorylineFiles(Object.entries(storylineFiles))) {
      if (!storylinePackOn(folder.vendor)) continue;
      const files = {};
      await Promise.all(Object.entries(folder.files).map(async ([name, load]) => { files[name] = stripBom(await load()); }));
      const r = installStorylineFolder(files, { source: folder.source, taken: (q) => quests.has(q) });
      for (const [name, text] of Object.entries(r.scripts)) quests.set(name, text.split(/\r?\n/));
    }
    // a vendor pack's Quests/ folder - its lists registered behind the pack's own switch, its
    // quests beside DFU's; only the vendors pack.json declared (a hand-globbed vendor above is never read twice).
    // MB-Q4 (MODS-PLAN 4.8): the packs on are the resolver's - `switch.excludes` keeps the earlier name of an exclusive pair
    // (Rebalanced Vanilla Quests and Unleveled Quests both ship QuestList-Classic) and `switch.requires` closes over the set;
    // the adult gate (packsOn's env) is the adult packs' lane to thread. A pack off by a link is warned once.
    // the adult packs read behind ChildGuard/PlayerNudity as DFU's X-flagged lists do; the room's say
    // (`online` / `roomAdult`) has no word on the client yet - a server row - so offline's gate stands alone
    const resolved = packsOn(VENDOR_PACKS, (v) => !packModHeld(v) && packModSetting(v, 'Enabled') === true, { nudity: getBool('ChildGuard', 'PlayerNudity') });
    for (const o of resolved.off) if (o.reason !== OFF_SWITCHED) console.warn(`[questData] vendor/${o.name} off: ${o.reason}`);
    const packOn = (v) => resolved.on.includes(v);
    await Promise.all(packQuestEntries(PACK_VENDORS).map(async (e) => {
      const text = stripBom(await e.load());
      // a shipped list's name is a REPLACEMENT - it stands only while its pack is on and is never registered as a
      // third list; a pack's own list registers behind the pack's switch as before
      if (e.list && SHIPPED_QUEST_LISTS.includes(e.list)) { if (packOn(e.vendor)) tables.set(e.name, text); }
      else if (e.list) { tables.set(e.name, text); registerQuestList(e.list, () => packOn(e.vendor)); }
      else if (packOn(e.vendor)) {
        // a pack's same-named quest replaces DFU's, so the port's own patches apply to it by name as to DFU's text
        // (the main-quest edition carries _BRISIEN) - the same warn-and-ship law
        let patched = text;
        try { patched = applyQuestPatches(e.name, text); } catch (err) { console.warn(`[questData] ${err.message} - loaded as shipped`); }
        quests.set(e.name, headerKeyed(e.name, patched).split(/\r?\n/));
      }
    }));
    loadQuestTables(Object.fromEntries(tables));
    return {
      /** QuestList-<name>.txt (the QuestListsManager's dep). */
      readListTable: (name) => tables.get(`QuestList-${name}`) ?? null,
      /** Quest source lines by name (the machine + lists dep). */
      getQuestSourceLines: (name) => quests.get(name) ?? null,
      questCount: quests.size,
    };
  })();
  return _pack;
}
