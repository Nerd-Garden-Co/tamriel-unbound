// @ts-check
// BUNDLE-H (B3-1's two readouts): the SIEGE HUD's capture-volume line and the HELD MAP's march key rows - the volume's
// state word as the referee's clock writes it (the hold's word while pvp is held), the parcels' public overlay as
// `mapOverlay` publishes it (the occupier only once resolved). Readouts over server words; nothing is ticked here.
import { mapOverlay, CAPTURE, OVERLAY } from '../../net/bundle/parcels.js';
import { PVP_HELD_WORD, pvpHeldLine } from '../../net/pvpHold.js';
import { admClamp } from '../../net/bundle/charters.js';
import { tune } from '../../net/bundle/bundleTunables.js';

export const VOLUME_WORDS = Object.freeze({
  open: 'The ground is open', holding: 'Holding', occupying: 'Occupying', taken: 'Taken', attackers_lost: 'The attackers are lost',
  overtime: 'overtime',
});
export const OVERLAY_WORDS = Object.freeze({ peace: 'at peace', declared: 'war declared', contested: 'contested', occupied: 'occupied', resolved: 'resolved' });
export const MARCH_KEY_TITLE = 'Marches';

/** The siege HUD's line for a capture volume: its state, the minutes toward the next mark (hold, then occupation), overtime. */
export function siegeVolumeLine(v, { adm = 1, held = false } = {}) {
  if (held) return pvpHeldLine();
  if (!CAPTURE.includes(v.state)) return '';
  const hold = tune('contests.bundle.parcel.HOLD_MIN') * admClamp(adm);
  const occ = tune('contests.bundle.parcel.OCCUPATION_MIN') * admClamp(adm);
  const mark = v.state === 'holding' ? hold : v.state === 'occupying' ? hold + occ : null;
  const toward = mark == null ? '' : ` ${Math.min(mark, Math.floor(v.progressMin))}/${Math.floor(mark)} min`;
  const over = v.overtimeMin > 0 ? ` (${VOLUME_WORDS.overtime} ${Math.floor(v.overtimeMin)} min)` : '';
  return `${VOLUME_WORDS[v.state]}${toward}${over}`;
}
/** The HUD's state word on the wire: the hold's word stands apart from the five states. */
export const volumeWordShown = (word) => (word === PVP_HELD_WORD ? pvpHeldLine() : VOLUME_WORDS[word] ?? '');

/** The held map's key rows for the marches, one per parcel in the region shown: the overlay swatch is its word. */
export function marchKeyRows(parcels, region = null) {
  return mapOverlay(parcels).filter((r) => region == null || r.region === region).map((r) => ({
    id: r.id, region: r.region, kind: 'march', life: r.life, overlay: r.overlay, swatch: r.overlay,
    label: `${r.id}: ${r.owner ? `${r.owner}'s` : 'unclaimed'}, ${OVERLAY_WORDS[r.overlay] ?? r.overlay}${r.occupier ? ` by ${r.occupier}` : ''}`,
  }));
}
export const marchOverlayOrder = () => [...OVERLAY];
