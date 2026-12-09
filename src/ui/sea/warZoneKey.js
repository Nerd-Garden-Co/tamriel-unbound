// @ts-check
// SEA-H3 (GUILD-SEA-PLAN 4.2; GUILD-SEA-D's queued key group): THE HELD MAP'S "WAR ZONES" KEY GROUP over the war book's
// zoneKeyRows - a label and a line per row naming the war's two guilds and the lane it is fought on; nothing (null) with
// no row, so the key shows no group while the war is held. Pure; ui/heldMap.js draws it where the host hands
// `warZones()`, and the Rust held map draws the same lines (tuo-ui-game heldmap/war_zones.rs).
import { t } from '../../systems/textManager.js';

/** One row of warZoneKeyRows as the key letters it. */
export const warZoneKeyLine = (r) => t('sea.war.keyLine', '{attacker} against {defender} - lane {lane}', { attacker: r?.attacker ?? '', defender: r?.defender ?? '', lane: r?.lane ?? '' });

/** The group: `{ label, lines }`, or null with no row. */
export function warZoneKeyGroup(rows) {
  if (!Array.isArray(rows) || !rows.length) return null;
  return { label: t('sea.war.keyGroup', 'War zones'), lines: rows.map(warZoneKeyLine) };
}
