// @ts-check
// TUTOR3 (owner 2026-11-23: "Put an NPC in the starting Dungeon for now - we can give it a text-based quest system that
// goes through how to play while the voice gets recorded"): THE GUIDE - one person, Oswin Greyquill, who stands in the
// dungeon every start wakes in and, clicked, says the tutorial questline's lessons in the catalogue's order
// (starts/quests/_TUTOR_TUO.txt: its QBN places him, hears the click and keeps each lesson to one `say`). The script
// holds everything the quest machine can say; what it cannot lives here:
//   - his faction record: a `named` Person is an Individual of FACTION.TXT (Person.cs SetupIndividualNPC), and the
//     port's own individuals are registered the way Roleplay & Realism's are (roleplayRealism/rrQuestLine.js
//     RR_CUSTOM_FACTIONS -> formats/factionFile.js registerCustomFaction) with the Quests-Factions row the script's
//     `named` reads (quest/tables.js addIntoQuestTables);
//   - where he stands: a Place a start, the start's own dungeon - the Bay's Privateer's Hold is DFU's own row, a
//     province's is the start's row (starts/startPlaces.js, loaded here so the rows ride wherever the guide does);
//   - the lessons' order the clicks follow, and the ask-again message past the end;
//   - the VOICE hook convention: every message the guide speaks carries a `-- VOICE: <id> <speaker> <cue>` comment beside
//     its `say`, and a recording is keyed by the message id alone (voiceRecordingPath), so recordings slot in without a
//     word of the text moving.
// Loaded by the quest bridge (scenes/quest/questBridge.js) before any character exists, so the faction rides every fresh
// faction dictionary (faction/factionRep.js addCustomFactions) and the rows every table load.
import { registerCustomFaction, FACTION_TYPES, SOCIAL_GROUPS } from '../../formats/factionFile.js';
import { FACTION_RACES } from '../../formats/mapsFile.js';
import { addIntoQuestTables } from '../quest/tables.js';
import { STARTS, HAND_START_QUEST, TUTORIAL_QUEST } from './starts.js';
import './startPlaces.js';

/** The guide's faction id: past Roleplay & Realism's three (1020-1022), below Immersive Travel's (8642). */
export const GUIDE_FACTION_ID = 1030;

/** THE GUIDE. A Breton long past his travelling years, who looks like he has been shut in the dark a long while: classic's
 *  seated old cripple (TEXTURE.182 record 29, a one-eyed man in rags on the floor) with the portrait FLATS.CFG gives that
 *  flat, so the face in conversation is the man sitting there. He keeps that seated picture (peopleBodies.js
 *  SEATED_PICTURES: a standing body would stand him up) and the street's commoner faction row, never a scholar's robes.
 *  The Hold has one quest spawn marker, so he sits where it is, beside the campfire. `key` is the Quests-Factions row's
 *  name and the script's `named` word (one token: DFU's Lord_Verathon); `speaker` the VOICE lines' word for him. */
export const GUIDE = Object.freeze({
  name: 'Oswin Greyquill',
  key: 'Oswin_Greyquill',
  speaker: 'Oswin',
  symbol: '_guide_',
  factionId: GUIDE_FACTION_ID,
  face: 448,
  flat: Object.freeze({ archive: 182, record: 29 }),
  race: FACTION_RACES.Breton,
  gender: 'male',
});

/** His FACTION.TXT record, in the shape RR_CUSTOM_FACTIONS mints (factionFile.js newFaction fills the rest). */
export const GUIDE_FACTION = Object.freeze({
  id: GUIDE_FACTION_ID, parent: 0, type: FACTION_TYPES.Individual, name: GUIDE.name, summon: -1, region: -1, power: 1,
  face: GUIDE.face, race: GUIDE.race, flat1: (GUIDE.flat.archive << 7) + GUIDE.flat.record, sgroup: SOCIAL_GROUPS.Commoners, ggroup: 0, children: null,
});

/** The Quests-Factions row `Person _guide_ named Oswin_Greyquill` reads (person.js getIndividualFactionID: p3). */
export const GUIDE_FACTIONS_TABLE = Object.freeze([`${GUIDE.key}, 0, -1, ${GUIDE_FACTION_ID}`]);

registerCustomFaction(GUIDE_FACTION_ID, GUIDE_FACTION);
addIntoQuestTables({ factions: [...GUIDE_FACTIONS_TABLE] });

/** The Bay's start dungeon, DFU's own Quests-Places row (_STARTIB's `_hold_`). */
export const BAY_START_SITE = 'PirateerHold1';

/**
 * WHERE HE STANDS: one stand a start that wakes in a dungeon (the eight of the picker's page, starts.js STARTS), each
 * naming the script's symbols for it - the Place (`permanent <site>`), the variable `pc at <place> set <at>` sets while
 * the player stands there, and the task that places him once (`when <at> and not _placed_`). A character born at no
 * start (HAND_START_QUEST, the commission in hand) wakes in no dungeon and has no stand: guideStandOf answers null.
 * @type {ReadonlyArray<Readonly<{ key: string, quest: string, site: string, place: string, at: string, stand: string }>>}
 */
export const GUIDE_STANDS = Object.freeze(STARTS.map((s) => {
  const k = s.key.toLowerCase();
  return Object.freeze({ key: s.key, quest: s.quest, site: s.site ?? BAY_START_SITE, place: `_${k}_`, at: `_at${k}_`, stand: `_g${k}_` });
}));

/** The stand of a start's quest, or null (HAND_START_QUEST, or no start). */
export const guideStandOf = (questName) => {
  const n = String(questName ?? '').toUpperCase();
  return GUIDE_STANDS.find((g) => g.quest.toUpperCase() === n) ?? null;
};

/** The starts the guide answers for, by quest name: every start's quest but the one in hand. */
export const GUIDE_START_QUESTS = Object.freeze(GUIDE_STANDS.map((g) => g.quest));
if (GUIDE_START_QUESTS.includes(HAND_START_QUEST)) throw new Error('tutorGuide: the commission in hand wakes in no dungeon');

/** THE LESSONS, in the catalogue's order - the questline's popups (its journal steps 1010-1019 are read, not said).
 *  A click says the first of these not yet said; the doors and clocks say each where it applies; neither twice. */
export const GUIDE_LESSONS = Object.freeze([
  1020, 1021, 1022, 1023, 1024,
  1030, 1031, 1032, 1033, 1034, 1035, 1036,
  1040, 1041, 1042, 1043, 1044, 1045, 1046, 1047,
  1048, 1049, 1050, 1051,
  1060, 1061, 1062, 1063,
  1070, 1071, 1072,
  1080,
]);
/** Past the last lesson a click asks again: he offers the list (the journal and the book) and says so each time. */
export const GUIDE_ASK_AGAIN = 1081;
/** Every message the guide speaks - every one carries a VOICE hook. */
export const GUIDE_MESSAGES = Object.freeze([...GUIDE_LESSONS, GUIDE_ASK_AGAIN]);

/** THE VOICE HOOK: a QBN comment line beside the `say` of every message the guide speaks (the parser skips comments,
 *  quest/parser.js, so the line costs the machine nothing): `-- VOICE: <message id> <speaker> <cue>`. The id is the
 *  message's own - stable, the key a recording is filed under; the cue is a word or two for the booth. */
export const VOICE_HOOK_RE = /^\s*-- VOICE: (?<id>\d{4}) (?<speaker>[A-Za-z]+) (?<cue>[a-z0-9]+(?:-[a-z0-9]+)*)\s*$/;

/** The VOICE hooks a script's lines carry, in order: `{ id, speaker, cue, line }` (line: 0-based index). */
export function voiceHooksOf(lines) {
  const out = [];
  for (const [i, l] of (lines ?? []).entries()) {
    const m = VOICE_HOOK_RE.exec(l);
    if (m?.groups) out.push({ id: Number(m.groups.id), speaker: m.groups.speaker, cue: m.groups.cue, line: i });
  }
  return out;
}

/** Where a recording of a message is filed, by the message id alone: `voice/<quest>/<id>.ogg`. The voice lane drops
 *  files here; nothing in the script moves. */
export const voiceRecordingPath = (questName = TUTORIAL_QUEST, messageId = 0) => `voice/${String(questName)}/${Number(messageId)}.ogg`;
