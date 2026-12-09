// @ts-check
// M2-8: what a matched rule DOES to the billboard - the only half the hosts read.
//
// THE PICTURE is the rule's `then.flat`; a rule that names the flat it matched repaints nothing and is there for
// the portrait or the size alone.
//
// THE SIZE is `classic` or `exact`. Classic keeps the size the CLASSIC record draws at, so a replacement that is a
// different number of pixels still fills the space the block author left for it - the quiet default, and what a
// swap between two classic records always does. Exact lets the drawn record's own scaled size stand, which is what
// a pack means when it ships a taller person for a shorter one. Neither touches the xml scale registry
// (world/billboardXml.js), which applies after either and belongs to the picture, not to the rule.
//
// THE PORTRAIT is the face the person wears when a player talks to them. A pack either names a classic CommonFaces
// record or ships its own face beside the flat, and those are told apart once, in rules.js' CUSTOM_PORTRAIT_MIN.
import { CUSTOM_PORTRAIT_MIN } from './rules.js';

/** The file name a shipped face is read under - the resource packs' own (`TFAC00I0.RCI_1300001-0`). */
export const CUSTOM_PORTRAIT_FILE = 'TFAC00I0.RCI';
export const encodePortraitFlat = (archive, record) => archive * 1000 + record;

/**
 * The swap a rule makes, as the hosts want it. Answers null for no rule, so a caller can keep its own flat object
 * untouched in the common case.
 * @returns {{archive:number, record:number, exact:boolean, portrait:?object, rule:string}|null}
 */
export function flatSwapOf(rule) {
  if (!rule) return null;
  const [archive, record] = rule.then.flat;
  return Object.freeze({ archive, record, exact: rule.then.size === 'exact', portrait: portraitOf(rule), rule: rule.id });
}

/**
 * The portrait a rule hangs on the person, or null. A rule may name the record outright (`then.portrait`) or the
 * FLAT whose face file the pack ships (`then.portraitFlat`); a `portrait` at or above CUSTOM_PORTRAIT_MIN is the
 * encoded form of the second, which is how the mods' own tables write it.
 * @returns {{faces:'common'|'pack', record:number, file:?string}|null}
 */
export function portraitOf(rule) {
  const t = rule?.then;
  if (!t) return null;
  if (t.portraitFlat) return packPortrait(encodePortraitFlat(t.portraitFlat[0], t.portraitFlat[1]));
  if (t.portrait == null) return null;
  return t.portrait >= CUSTOM_PORTRAIT_MIN ? packPortrait(t.portrait) : Object.freeze({ faces: 'common', record: t.portrait, file: null });
}
const packPortrait = (code) => Object.freeze({ faces: 'pack', record: code, file: `${CUSTOM_PORTRAIT_FILE}_${code}-0` });

/**
 * The drawn flat for a collected one: the swap applied, or the flat's own pair. Hosts that only need the picture call
 * this; those that also talk to the person read `flatSwapOf` for the portrait.
 */
export function drawnReplacedFlat(flat, rule) {
  const s = flatSwapOf(rule);
  return s ? [s.archive, s.record] : [flat.archive, flat.record];
}

/**
 * The size a swapped billboard draws at: the replacement's own when the rule says `exact`, the classic record's
 * otherwise. The host hands both sizes in because it owns the texture reader; this is only the choice.
 */
export const replacedSize = (swap, classicSize, replacementSize) => (swap?.exact ? replacementSize ?? classicSize : classicSize);
