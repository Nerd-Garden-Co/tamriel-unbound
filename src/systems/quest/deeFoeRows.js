// QAE-2: Quests-Foes rows for the six Daggerfall Enemy Expansion creatures Jay_H's Chronicle of the Great Knight
// names in its third chapter (JH_CGK3a, JH_CGK3b), laid as a mod lays its own rows (quest/tables.js
// addIntoQuestTables). The ids are the parked bestiary's (vendor/daggerfall-enemy-expansion/MonsterBase.mdb.csv,
// the name's space an underscore as the Foes table spells them; the `dex` feature, heldFeatures.js). A row lets the
// chapter PARSE - the foes stay held, so the pack's switch stays off (vendor/chronicle-great-knight/pack.json) until
// dex is unparked and the creatures can stand.
import { addIntoQuestTables } from './tables.js';

export const DEE_FOE_ROWS = Object.freeze(['266, Skeletal_Soldier', '271, Blood_Spider', '277, Ghoul', '279, Land_Dreugh', '280, Mountain_Lion', '287, Dire_Ghoul']);

addIntoQuestTables({ foes: DEE_FOE_ROWS.map((line) => ({ line, unlessKey: line.split(',')[1].trim() })) });
