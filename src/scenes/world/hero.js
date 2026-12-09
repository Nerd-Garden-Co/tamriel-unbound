// WORLD-HOIST: pure helpers hoisted verbatim out of src/scenes/world.js's bootWorld - hero (tools/world-hoist.mjs, WORLD.JS TIDY 2).
// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).
import { playerEntity } from '../../characters/playerEntity.js';
import { liveVampirism } from '../../systems/racialLive.js';
import { loadSlot, mostRecentRestorable } from '../../systems/save/saveSlots.js';
import { SKILLS, skillValue } from '../../systems/skills.js';
import { liveStat } from '../../systems/statMods.js';
import { survivalHudChips } from '../../systems/survival/status.js';
import { survivalOn, survivalRules } from '../../systems/survival/switch.js';
import { ownMinutes } from '../../systems/worldTick.js';

  /**
   * F12/pause is the current character's QuickSave slot (QuickLoad's own law, Load(PlayerEntity.Name,
   * quickSaveName)); the boot load arm passes mostRecent, the start window's displayMostRecentChar shape, because the
   * interim entity has no name to key by.
   */
  /**
   * A picked save's snapshot (a slot by its key, else the most recent restorable one) in one home, so the boot's
   * early arms build (above `status('loading data')`) read exactly what the door's restore below reads. Null when
   * there is none.
   */
  function pickedSaveSnap({ key = null, mostRecent = false } = {}) {
    return key != null ? loadSlot(key) : mostRecent ? (mostRecentRestorable()?.snap ?? null) : null;
  }

  /** the needs the HUD shows red (hunger, thirst, sleep, temperature at a danger level), by text - none with
   *  survival off or before the character exists. */
  const needsDangerNow = () => (survivalOn() && playerEntity.chargenDone
    ? survivalHudChips(playerEntity, Math.floor(ownMinutes()), { vampire: !!liveVampirism(playerEntity), endurance: liveStat(playerEntity, 'endurance'), rules: survivalRules() })
      .filter((c) => c.level === 'danger' && ['hunger', 'thirst', 'sleep', 'temp'].includes(c.key)).map((c) => c.text)
    : []);

  const wildStealth = () => skillValue(playerEntity, SKILLS.Stealth);

export { pickedSaveSnap, needsDangerNow, wildStealth };
