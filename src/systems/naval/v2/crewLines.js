// @ts-check
// NAVAL-V2 6.5 - THE LINE BANKS: per job, per race, per event - keys with their en rows, drawn by the same seeded
// picker crewLife.js uses. The two "powder" blurbs move to engine words (engines.js ENGINE_WORDS). Off: empty banks
// (crewLife's own lines stand). No line names the Butcher of the Bay (3E 429 - not yet).
import { t } from '../../textManager.js';

export const JOB_LINES = Object.freeze({
  Navigator: Object.freeze([
    Object.freeze({ key: 'naval.v2.lines.navigator.0', get text() { return t('naval.v2.lines.navigator.0', 'Wind will back by the next bell, mark me.'); } }),
    Object.freeze({ key: 'naval.v2.lines.navigator.1', get text() { return t('naval.v2.lines.navigator.1', 'Keep her a point off - there is a shoal there the chart does not show.'); } }),
    Object.freeze({ key: 'naval.v2.lines.navigator.2', get text() { return t('naval.v2.lines.navigator.2', 'Hunding sailed these waters by the stars alone.'); } }),
  ]),
  Surgeon: Object.freeze([
    Object.freeze({ key: 'naval.v2.lines.surgeon.0', get text() { return t('naval.v2.lines.surgeon.0', 'Two hurt, none lost. Bring them below.'); } }),
    Object.freeze({ key: 'naval.v2.lines.surgeon.1', get text() { return t('naval.v2.lines.surgeon.1', 'Hold still. The bolt is out.'); } }),
    Object.freeze({ key: 'naval.v2.lines.surgeon.2', get text() { return t('naval.v2.lines.surgeon.2', 'A clean deck is a healthy deck, Captain.'); } }),
  ]),
  Seamage: Object.freeze([
    Object.freeze({ key: 'naval.v2.lines.seamage.0', get text() { return t('naval.v2.lines.seamage.0', 'Kynareth\'s breath is with us today.'); } }),
    Object.freeze({ key: 'naval.v2.lines.seamage.1', get text() { return t('naval.v2.lines.seamage.1', 'The Psijics broke an armada with one storm. I can manage a breeze.'); } }),
    Object.freeze({ key: 'naval.v2.lines.seamage.2', get text() { return t('naval.v2.lines.seamage.2', 'Tava carried the Yokudans across this sea. She will carry us.'); } }),
  ]),
  Quartermaster: Object.freeze([
    Object.freeze({ key: 'naval.v2.lines.quartermaster.0', get text() { return t('naval.v2.lines.quartermaster.0', 'The shares are counted, Captain. Every man knows his.'); } }),
    Object.freeze({ key: 'naval.v2.lines.quartermaster.1', get text() { return t('naval.v2.lines.quartermaster.1', 'Stow it tight - we are not leaving a cask behind.'); } }),
    Object.freeze({ key: 'naval.v2.lines.quartermaster.2', get text() { return t('naval.v2.lines.quartermaster.2', 'The book says we are owed. The office will hear of it.'); } }),
  ]),
  Gunner: Object.freeze([
    Object.freeze({ key: 'naval.v2.lines.gunner.0', get text() { return t('naval.v2.lines.gunner.0', 'Bolts racked, Captain.'); } }),
    Object.freeze({ key: 'naval.v2.lines.gunner.1', get text() { return t('naval.v2.lines.gunner.1', 'The onager wants a heavier stone.'); } }),
    Object.freeze({ key: 'naval.v2.lines.gunner.2', get text() { return t('naval.v2.lines.gunner.2', 'Give me the beam and I will give you her mast.'); } }),
  ]),
  Lookout: Object.freeze([
    Object.freeze({ key: 'naval.v2.lines.lookout.0', get text() { return t('naval.v2.lines.lookout.0', 'Sail ho!'); } }),
    Object.freeze({ key: 'naval.v2.lines.lookout.1', get text() { return t('naval.v2.lines.lookout.1', 'Nothing on the water but gulls.'); } }),
    Object.freeze({ key: 'naval.v2.lines.lookout.2', get text() { return t('naval.v2.lines.lookout.2', 'Fog coming down off the bay.'); } }),
  ]),
});
export const RACE_LINES = Object.freeze({
  Redguard: Object.freeze([
    Object.freeze({ key: 'naval.v2.lines.redguard.0', get text() { return t('naval.v2.lines.redguard.0', 'By Tava, a fair wind!'); } }),
    Object.freeze({ key: 'naval.v2.lines.redguard.1', get text() { return t('naval.v2.lines.redguard.1', 'Onsi\'s blade guard us.'); } }),
    Object.freeze({ key: 'naval.v2.lines.redguard.2', get text() { return t('naval.v2.lines.redguard.2', 'Hunding\'s fleet knew no fear, and nor do I.'); } }),
  ]),
  Breton: Object.freeze([
    Object.freeze({ key: 'naval.v2.lines.breton.0', get text() { return t('naval.v2.lines.breton.0', 'Kynareth keep us.'); } }),
    Object.freeze({ key: 'naval.v2.lines.breton.1', get text() { return t('naval.v2.lines.breton.1', 'Mara watch over the ones ashore.'); } }),
    Object.freeze({ key: 'naval.v2.lines.breton.2', get text() { return t('naval.v2.lines.breton.2', 'The Masconian Way, my grandfather called it.'); } }),
  ]),
  Nord: Object.freeze([
    Object.freeze({ key: 'naval.v2.lines.nord.0', get text() { return t('naval.v2.lines.nord.0', 'Kyne sends the wind; I only haul the line.'); } }),
    Object.freeze({ key: 'naval.v2.lines.nord.1', get text() { return t('naval.v2.lines.nord.1', 'The Sea of Ghosts is colder than this.'); } }),
    Object.freeze({ key: 'naval.v2.lines.nord.2', get text() { return t('naval.v2.lines.nord.2', 'A longship would have had us there by now.'); } }),
  ]),
  Khajiit: Object.freeze([
    Object.freeze({ key: 'naval.v2.lines.khajiit.0', get text() { return t('naval.v2.lines.khajiit.0', 'This one has sailed from Senchal and back.'); } }),
    Object.freeze({ key: 'naval.v2.lines.khajiit.1', get text() { return t('naval.v2.lines.khajiit.1', 'The Renrijra would pay well for that cargo.'); } }),
    Object.freeze({ key: 'naval.v2.lines.khajiit.2', get text() { return t('naval.v2.lines.khajiit.2', 'Moon-sugar keeps a sailor warm.'); } }),
  ]),
  Argonian: Object.freeze([
    Object.freeze({ key: 'naval.v2.lines.argonian.0', get text() { return t('naval.v2.lines.argonian.0', 'Topal Bay has worse currents than these.'); } }),
    Object.freeze({ key: 'naval.v2.lines.argonian.1', get text() { return t('naval.v2.lines.argonian.1', 'Red Bramman sailed from here, they say.'); } }),
    Object.freeze({ key: 'naval.v2.lines.argonian.2', get text() { return t('naval.v2.lines.argonian.2', 'The water is a friend. The sailors are not always.'); } }),
  ]),
  Dunmer: Object.freeze([
    Object.freeze({ key: 'naval.v2.lines.dunmer.0', get text() { return t('naval.v2.lines.dunmer.0', 'A junk would ride this swell better.'); } }),
    Object.freeze({ key: 'naval.v2.lines.dunmer.1', get text() { return t('naval.v2.lines.dunmer.1', 'The Three guard the faithful at sea.'); } }),
    Object.freeze({ key: 'naval.v2.lines.dunmer.2', get text() { return t('naval.v2.lines.dunmer.2', 'Vvardenfell is far. Good.'); } }),
  ]),
  WoodElf: Object.freeze([
    Object.freeze({ key: 'naval.v2.lines.woodelf.0', get text() { return t('naval.v2.lines.woodelf.0', 'The sea is no forest, but it sings.'); } }),
    Object.freeze({ key: 'naval.v2.lines.woodelf.1', get text() { return t('naval.v2.lines.woodelf.1', 'Y\'ffre keep the mast standing.'); } }),
    Object.freeze({ key: 'naval.v2.lines.woodelf.2', get text() { return t('naval.v2.lines.woodelf.2', 'I would rather climb a tree than a shroud.'); } }),
  ]),
  Orc: Object.freeze([
    Object.freeze({ key: 'naval.v2.lines.orc.0', get text() { return t('naval.v2.lines.orc.0', 'Malacath laughs at drowning men.'); } }),
    Object.freeze({ key: 'naval.v2.lines.orc.1', get text() { return t('naval.v2.lines.orc.1', 'Give me the rail and a foe to meet there.'); } }),
    Object.freeze({ key: 'naval.v2.lines.orc.2', get text() { return t('naval.v2.lines.orc.2', 'A stronghold floats. Who knew.'); } }),
  ]),
});
export const EVENT_LINES = Object.freeze({
  bluffs: Object.freeze([
    Object.freeze({ key: 'naval.v2.lines.bluffs.0', get text() { return t('naval.v2.lines.bluffs.0', 'I stood on a deck at the Bluffs when the Nightblades came over the rail.'); } }),
    Object.freeze({ key: 'naval.v2.lines.bluffs.1', get text() { return t('naval.v2.lines.bluffs.1', 'Bridwell won the Bluffs by boarding, not by throwing stones.'); } }),
  ]),
  balfiera: Object.freeze([
    Object.freeze({ key: 'naval.v2.lines.balfiera.0', get text() { return t('naval.v2.lines.balfiera.0', 'Balfiera\'s pirates have a haven under the Direnni tower, mark me.'); } }),
    Object.freeze({ key: 'naval.v2.lines.balfiera.1', get text() { return t('naval.v2.lines.balfiera.1', 'Betony is raided every season from Balfiera.'); } }),
  ]),
  restlessLeague: Object.freeze([
    Object.freeze({ key: 'naval.v2.lines.restlessLeague.0', get text() { return t('naval.v2.lines.restlessLeague.0', 'The Restless League never forgave the Empire for Stros M\'Kai.'); } }),
  ]),
});
/** A line off a draw from a bank (empty: null). */
export function lineOf(lines, r, on = true) {
  if (!on || !lines?.length) return null;
  return lines[Math.floor(r() * lines.length) % lines.length].text;
}
/** A hand's line: his job's bank first, his race's a third of the time, an event's a tenth. */
export function handLine(hand, r, on = true) {
  if (!on) return null;
  const x = r();
  if (x < 0.1) { const ev = Object.values(EVENT_LINES); return lineOf(ev[Math.floor(r() * ev.length) % ev.length], r, on); }
  if (x < 0.4 && RACE_LINES[hand?.race]) return lineOf(RACE_LINES[hand.race], r, on);
  return lineOf(JOB_LINES[hand?.role] ?? null, r, on) ?? lineOf(RACE_LINES[hand?.race] ?? null, r, on);
}
