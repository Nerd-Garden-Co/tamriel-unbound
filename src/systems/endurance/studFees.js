// @ts-check
// ER-3 (design "Stud fees and coverings"): a stallion owner sets a fee and a booking calendar; the mare travels, or the
// stallion under contract; a covering is a contract with a witness; the registry escrows the fee until the foal is
// registered. The season's covers are ER-2's count (gestation.js reads the same number); this law judges the booking.
import { tune } from './specTunables.js';
import { escrowOpen } from './registries.js';

/** The fee as set, inside the bounds. */
export const feeOk = (gold) => Number.isInteger(gold) && gold >= tune('endurance.stud.FEE_MIN_GOLD') && gold <= tune('endurance.stud.FEE_MAX_GOLD');

/**
 * A booking: the fee inside the bounds, the stallion with a cover left this season, the day inside the window, the
 * mare not already booked to him that day. Bookings are the server's rows; `calendar` is the stallion's open ones.
 * @param {{ fee: number, coversThisSeason: number }} stallion @param {readonly { day: number, mare: string }[]} calendar
 * @param {{ mare: string, day: number, today: number }} b
 */
export function bookingOk(stallion, calendar, b) {
  if (!feeOk(stallion.fee)) return { ok: false, why: 'fee' };
  if (stallion.coversThisSeason + calendar.length >= tune('endurance.stud.COVERS_PER_SEASON')) return { ok: false, why: 'season-full' };
  if (!(b.day >= b.today && b.day <= b.today + tune('endurance.stud.BOOKING_DAYS'))) return { ok: false, why: 'window' };
  if (calendar.some((c) => c.day === b.day && c.mare === b.mare)) return { ok: false, why: 'booked' };
  return { ok: true, why: null };
}

/**
 * The covering contract: both horses present (no covering at a distance), WITNESSES witnesses, the fee escrowed.
 * Whoever travelled is recorded - a stallion under contract is a convoy worth guarding.
 * @param {{ id: string, stallion: string, mare: string, fee: number, witnesses?: readonly string[], present?: boolean, travelled?: 'mare'|'stallion', where?: string|null, at: number }} c
 */
export function coveringContract(c) {
  if (c.present === false) return { ok: false, why: 'not-present', contract: null };
  if ((c.witnesses?.length ?? 0) < tune('endurance.stud.WITNESSES')) return { ok: false, why: 'witness', contract: null };
  if (!feeOk(c.fee)) return { ok: false, why: 'fee', contract: null };
  return {
    ok: true, why: null,
    contract: Object.freeze({ id: c.id, stallion: c.stallion, mare: c.mare, fee: c.fee, witnesses: Object.freeze([...(c.witnesses ?? [])]), travelled: c.travelled ?? 'mare', where: c.where ?? null, at: c.at, escrow: escrowOpen(c.fee), state: 'covered' }),
  };
}
