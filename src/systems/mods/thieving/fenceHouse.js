// @ts-check
// TH2 (fence) — THE FENCE'S HOUSE (Option A): the Thieves Guild's house; its keeper is the fence. The building is a
// House2 (the TG/DB block) carrying the guild's faction. Pure, no clock/DOM/network — the scene and both ends import it.

import { BUILDING_TYPES } from '../../../world/buildingNames.js';
import { THIEVES_GUILD_FACTION_ID } from '../../crimeGuilds.js';

/** Whether a building is the fence's house — the Thieves Guild's, so its counter keeper is the fence. */
export function fenceHouseOf({ buildingType = 0, factionId = 0 } = {}) {
  return buildingType === BUILDING_TYPES.House2 && factionId === THIEVES_GUILD_FACTION_ID;
}
