// @ts-check
// THE GIVERS' OFFERS - a storyline whose manifest carries `{ kind: 'giver', at }` is offered at that
// giver's door IN PLACE OF DFU's draw: the Mages Guild hall's Get Quest (`magery`), a temple's (`temple`), someone with
// work in a tavern (`tavern`). The offer is the line's own words (its lead, its giver naming the title); Yes takes the
// line (its first step starts, qlLineRunner.js take), No moves to the next line open at that door, and past the last
// DFU's own pick runs as before - so a pack's `offers` row is the one thing that puts a line in a giver's mouth, and
// taking it out of the manifest takes it out of the door with nothing else changed.
import { GUILD_GROUPS } from '../../formats/factionFile.js';
import { t } from '../textManager.js';

/** The giver's post of a guild door (qlStoryline.js GIVER_PLACES): every other guild's Get Quest is DFU's alone. */
export const GIVER_POST_OF_GUILD = Object.freeze({ [GUILD_GROUPS.MagesGuild]: 'magery', [GUILD_GROUPS.HolyOrder]: 'temple' });

/** @param {number | null | undefined} guildGroup @returns {string | null} */
export const giverPostOfGuild = (guildGroup) => GIVER_POST_OF_GUILD[/** @type {number} */ (guildGroup)] ?? null;

/** The giver's post of the social door (TalkManager's "work" answer): only a tavern's floor is a giver's. */
export const giverPostOfPlace = (place) => (place === 'tavern' ? 'tavern' : null);

/** The offer's rows: the lead, then the giver naming the title. */
export function giverOfferRows(line) {
  return [line.lead(), '', t('ql.offer.ask', '{giver} offers "{title}". Take it?', { giver: line.giver(), title: line.title() })];
}

/** The taken box's rows. */
export const giverTakenRows = (line) => [t('ql.offer.taken', '"{title}" begins.', { title: line.title() })];

/**
 * The step at a giver's door: the first line open there as an offer-flow step the bridge boxes (`kind: 'lineOffer'`,
 * Yes/No); Yes takes it (`lineTaken` with the started quest), No the next line, then `fallback()` - DFU's own step.
 * A post that is no giver's, or a door with no line, is the fallback at once.
 * @param {any} runner qlLineRunner.js's @param {string | null} post @param {{ fallback: () => any }} doors
 */
export function giverOfferStep(runner, post, { fallback }) {
  if (post == null) return fallback();
  const offers = runner.offersAt(post);
  const at = (i) => {
    if (i >= offers.length) return fallback();
    const { line } = offers[i];
    return {
      kind: 'lineOffer', line: line.id, rows: giverOfferRows(line),
      respond: (yes) => {
        if (!yes) return at(i + 1);
        const quest = runner.take(line.id);
        return quest ? { kind: 'lineTaken', line: line.id, rows: giverTakenRows(line), quest } : { kind: 'close' };
      },
    };
  };
  return at(0);
}
