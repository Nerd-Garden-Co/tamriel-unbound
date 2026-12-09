// M2-2: Horrible Hordes' door - the switch and the difficulty off the ruleset rows
// (horribleHordes.js's tune: G) at the dungeon's entrance (the mod reads GetSettings once at Init; a changed row takes
// the next dungeon).
import { readHordeSettings, hordeAdjust, hordeNpcPositions, collectHordes, tune, HORRIBLE_HORDES_VENDOR } from './horribleHordes.js';
import { isModHeld } from '../modSettings.js';

export const horribleHordesOn = (read = tune) => !isModHeld(HORRIBLE_HORDES_VENDOR) && read('hordes.enabled') === 1;
export const hordeSettings = (read = tune) => readHordeSettings((k) => read(`hordes.${k}`));
/** The dungeon host's one call: the extra records for a layout's enemy list, or [] with the pack off. */
export function dungeonHordes(records, flats, { playerLevel, luck, rand, read = tune }) {
  if (!horribleHordesOn(read)) return [];
  const adjust = hordeAdjust(hordeSettings(read).hordeAdjustment, playerLevel);
  return collectHordes(records, { adjust, npcPositions: hordeNpcPositions(flats), luck, rand, dex: false });
}
