// @ts-check
// OURS, CLEAN ROOM. Nothing of the Nexus mod's code is read or ported; what is shared with it is the IDEA a flat
// pack needs - "this classic billboard, in this place, draws that picture instead" - and the four packs that ride
// this layer (Lively Cities, Elves & Beastfolk, Free Rein, and whatever comes next) only ever ship DATA through it.
// The rule file is the port's own shape, so a pack converted from a mod's own table carries its facts in our words
// and the conversion happens once, in the pack's extractor, never at runtime.
//
// A RULE IS A CONDITION AND A SWAP. The condition names the classic flat (archive + record) and any of the places
// the port can ask about - region, climate, building type, faction, building quality, season, hour of the day,
// weather. Every condition left out is "anywhere": a rule with none but its flat replaces that flat everywhere.
// The swap names the picture that draws instead, whether the billboard keeps the classic record's size or takes the
// replacement's own, and which talk portrait the person wears.
//
// THE READER REFUSES BY NAME. A rule the shape cannot hold is dropped with its reason and the rest of the file
// stands, because a pack is data a modder wrote and one bad row must not take a town's worth of good ones with it.
const FORMAT = 'tuo-flat-rules';
/** A portrait number at or above this is the ENCODED flat whose face file the pack ships (`<archive><record:3>`,
 *  the `TFAC00I0.RCI_1300001-0.png` the resource packs name); below it, a classic CommonFaces record. The split
 *  lives here and in the extractors that write a pack, never in the matcher. */
export const CUSTOM_PORTRAIT_MIN = 1000000;
export const SIZES = Object.freeze(['classic', 'exact']);
const ANY = null;

const int = (v) => (Number.isInteger(v) ? v : null);
const nonNegative = (v) => (Number.isInteger(v) && v >= 0 ? v : null);
/** A condition list: absent, null, empty or the wildcard `-1` all read as "anywhere" (the packs' own tables write
 *  one of those four and mean the same by each). */
function list(v) {
  if (v == null) return ANY;
  const a = (Array.isArray(v) ? v : [v]).map(int).filter((n) => n != null);
  if (!a.length || a.includes(-1)) return ANY;
  return Object.freeze([...new Set(a)].sort((x, y) => x - y));
}
/** An inclusive `[min, max]` band; a half given stands alone, a reversed pair is refused by the caller. */
function band(v) {
  if (v == null) return ANY;
  const a = Array.isArray(v) ? v : [v, v];
  const lo = int(a[0]), hi = int(a[1]);
  if (lo == null && hi == null) return ANY;
  return Object.freeze([lo ?? -Infinity, hi ?? Infinity]);
}
const pair = (v) => (Array.isArray(v) && nonNegative(v[0]) != null && nonNegative(v[1]) != null ? Object.freeze([v[0], v[1]]) : null);

/**
 * One raw rule normalised, or `{ refused }` with the reason. `flat` is the classic billboard the rule answers for;
 * `then.flat` the one that draws. A rule whose two flats are equal is still a rule - the packs use it to hang a
 * portrait or a size on a record they do not repaint (every one of Lively Cities' seven rows is that shape).
 */
export function readFlatRule(raw, { pack = '', index = 0 } = {}) {
  const at = `${pack || 'rules'}[${index}]`;
  const from = pair(raw?.flat);
  if (!from) return { refused: `${at}: "flat" must be [archive, record], two numbers 0 or above` };
  const then = raw?.then ?? {};
  const to = pair(then.flat) ?? from;
  const size = then.size == null ? 'classic' : then.size;
  if (!SIZES.includes(size)) return { refused: `${at}: "then.size" must be one of ${SIZES.join(', ')}` };
  const when = raw?.when ?? {};
  const quality = band(when.quality);
  if (quality && quality[0] > quality[1]) return { refused: `${at}: "when.quality" is [${quality[0]}, ${quality[1]}], which holds nothing` };
  const hours = band(when.hours);
  if (hours && (hours[0] < 0 || hours[1] > 24)) return { refused: `${at}: "when.hours" must sit inside [0, 24]` };
  const portrait = nonNegative(then.portrait);
  const portraitFlat = pair(then.portraitFlat);
  return {
    rule: Object.freeze({
      id: typeof raw?.id === 'string' && raw.id ? raw.id : `${pack || 'rule'}.${from[0]}_${from[1]}#${index}`,
      pack,
      flat: from,
      when: Object.freeze({
        regions: list(when.regions), climates: list(when.climates), buildings: list(when.buildings),
        factions: list(when.factions), seasons: list(when.seasons), weather: list(when.weather),
        quality, hours,
      }),
      then: Object.freeze({ flat: to, size, portrait, portraitFlat }),
    }),
  };
}

/**
 * A pack's whole rule file. Answers the rules in the order the file writes them and every refusal, so a loader can
 * say what it dropped and still stand the rest.
 */
export function readFlatRulePack(json, { pack = '' } = {}) {
  if (json?.format !== FORMAT) return { pack, rules: [], refused: [`${pack || 'file'}: "format" must be "${FORMAT}"`] };
  const name = typeof json.pack === 'string' && json.pack ? json.pack : pack;
  const rules = [];
  const refused = [];
  (Array.isArray(json.rules) ? json.rules : []).forEach((raw, index) => {
    const r = readFlatRule(raw, { pack: name, index });
    if (r.rule) rules.push(r.rule); else refused.push(r.refused);
  });
  return { pack: name, version: typeof json.version === 'string' ? json.version : '', rules: Object.freeze(rules), refused: Object.freeze(refused) };
}
export const FLAT_RULES_FORMAT = FORMAT;
