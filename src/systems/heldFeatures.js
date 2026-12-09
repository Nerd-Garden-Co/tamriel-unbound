// @ts-check
// Features held back from the game for now. The code and its tests stay; the game reads each as off everywhere a
// player could reach it. A later patch lifts a hold by taking its id off this list.

/** The held features' ids. */
export const HELD_FEATURES = Object.freeze([
  'dagons-breach',   // a held storyline pack
  'sea-serpent',   // a held encounter
  'patreon-wardrobe',   // held cosmetic marks
  'farming',   // held whole; the id stays so the ruleset's held list reads the same
  'mounted-combat',   // held; the laws and their tests stay, import-free
  'thieving-lockpick',   // held; the laws and their tests stay, import-free
  'start-choice',   // held whole; the id stays so the ruleset's held list reads the same
  'revenant-expansions',   // held whole; the id stays so the ruleset's held list reads the same
  'tamriel-lands',   // held whole; its files stay in the tree unwired, kept unreachable by test/held/u01_unreachable.test.js
  'tamriel-high-rock',   // a section of tamriel-lands: opens only with the parent and this id both off the list
  'tamriel-hammerfell',   // a section of tamriel-lands: opens only with the parent and this id both off the list
  'tamriel-skyrim',   // a section of tamriel-lands: opens only with the parent and this id both off the list
  'tamriel-cyrodiil',   // a section of tamriel-lands: opens only with the parent and this id both off the list
  'tamriel-morrowind',   // a section of tamriel-lands: opens only with the parent and this id both off the list
  'tamriel-black-marsh',   // a section of tamriel-lands: opens only with the parent and this id both off the list
  'tamriel-elsweyr',   // a section of tamriel-lands: opens only with the parent and this id both off the list
  'tamriel-valenwood',   // a section of tamriel-lands: opens only with the parent and this id both off the list
  'tamriel-summerset',   // a section of tamriel-lands: opens only with the parent and this id both off the list
  'tamriel-marches',   // a section of tamriel-lands: opens only with the parent and this id both off the list
  'naval-extras',   // held whole; the id stays so the ruleset's held list reads the same
  'hunters-mark',   // held whole; the id stays so the ruleset's held list reads the same
  'master-art',   // held whole; the id stays so the ruleset's held list reads the same
  'soundscape',   // held whole; the id stays so the ruleset's held list reads the same
  'voice-extras',   // held; the service's own files stay for its end
  'yard-extras',   // held; see the operator's held list
  'appearances',   // held; see the operator's held list
  'summon-repair',   // held; see the operator's held list
  'craft-discovery',   // held; see the operator's held list
  'level-45',   // held; see the operator's held list
  'domains',   // held; see the operator's held list
  'court-deeds',   // held; see the operator's held list
  'legacy-law',   // held; see the operator's held list
  'legacy-choice',   // held; see the operator's held list
  'growth-tab',   // held; see the operator's held list
  'overlord',   // held; see the operator's held list
  'live-events',   // held; see the operator's held list
  'hand-combat',   // held; see the operator's held list
  'dex',   // held; see the operator's held list
  'mod-law',   // held; see the operator's held list
  'party-marks',   // held; see the operator's held list
  'item-leaves',   // held; see the operator's held list
  'nirn-isles',   // held; its nirn-<name> children are sections of it
  'nirn-herne',   // a section of nirn-isles: opens only with the parent and this id both off the list
  'nirn-cespar',   // a section of nirn-isles: opens only with the parent and this id both off the list
  'nirn-the-chain',   // a section of nirn-isles: opens only with the parent and this id both off the list
  'nirn-stros-mkai',   // a section of nirn-isles: opens only with the parent and this id both off the list
  'nirn-thras',   // a section of nirn-isles: opens only with the parent and this id both off the list
  'nirn-kanesh',   // a section of nirn-isles: opens only with the parent and this id both off the list
  'nirn-akos-kasaz',   // a section of nirn-isles: opens only with the parent and this id both off the list
  'nirn-yath',   // a section of nirn-isles: opens only with the parent and this id both off the list
  'nirn-yokuda-lesser',   // a section of nirn-isles: opens only with the parent and this id both off the list
  'nirn-pyandonea-coast',   // a section of nirn-isles: opens only with the parent and this id both off the list
  'naval-v2',   // its switch (naval/v2/switch.js) never reads this list; the id is the ruleset's word
  'ocean-v2',   // held; see the operator's held list
  'endurance-racing',   // held whole; the id stays so the ruleset's held list reads the same
  'order-service',   // held whole; the id stays so the ruleset's held list reads the same
  'cloudflare-backup',   // a switch the build reads, not removed code: net/online.js goLaneUrl
  'peer-foes',   // net/online.js peerFoesOpen reads it; lifted with cloudflare-backup, whose relay keeps the peer law
  // 'sea-trade': a server-ruleset id like pvp, never listed here; the client switch is systems/sea/seaTradeSwitch.js
  // 'sea-war': a server-ruleset id like pvp, never listed here
  // 'long-sky': a server-ruleset id like pvp, never listed here; readers guard with serverHeldKnown() (net/pvpHold.js)
]);

/** the one id the SERVER RULESET decides per environment - never on the list above. */
export const SERVER_HELD_ID = 'pvp';
export const CLOUDFLARE_BACKUP = 'cloudflare-backup';
export const PEER_FOES = 'peer-foes';

let _lifted = false;   // a test's own seam: a held feature's code and tests stay live, so a later patch can lift the hold
/** The server's held lists by the door they came through (the Go hello, the relay welcome, the account read) - null until one has spoken. */
let _server = /** @type {Map<string, string[]>|null} */ (null);

/** Lift every hold for a test's duration; returns the restore. Never called by the game. */
export function liftHeldFeaturesForTest() { const was = _server; _lifted = true; _server = new Map([['test', []]]); return () => { _lifted = false; _server = was; }; }

/** The server ruleset's held list as one door said it (`source`: 'go' | 'relay' | 'account'); null forgets that door. @param {string[]|null} list */
export function setServerHeld(list, source = 'server') {
  if (!Array.isArray(list)) { _server?.delete(source); if (_server && _server.size === 0) _server = null; return; }
  (_server ??= new Map()).set(source, list.filter((id) => typeof id === 'string'));
}

/** Whether any server has said its list yet (false = fail-closed: `pvp` reads as held). */
export const serverHeldKnown = () => _server != null;

/** The server-held ids as this client knows them (every door's union); [] until a door has spoken. */
export const serverHeldList = () => (_server ? [...new Set([..._server.values()].flat())] : []);

/** Whether the feature is held (false under a test's lift). The static list first; then the server's word - and for
 *  `pvp` alone, no word yet IS held (offline play never sees PvP; an old relay never opens it by silence). @param {string} id */
export const isFeatureHeld = (id) => !_lifted && (HELD_FEATURES.includes(id) || (id === SERVER_HELD_ID ? (_server == null || serverHeldList().includes(id)) : serverHeldList().includes(id)));
