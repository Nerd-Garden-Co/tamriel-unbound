// @ts-check
// RDBLayout.NPCFlatArchives' one home - a LEAF, so the
// decor law (net/decorLaw.js decorIsFigure), which the account service reads as
// the client does, names a person's flat without carrying the dungeon layout's
// whole reader into the Worker. world/rdbLayout.js re-exports both members.

/**
 * RDBLayout.IsNPCFlat: a flat in these archives is a person. AddFlat gives it a StaticNPC and FlatTypes.NPC, which is
 * the only reason it carries a trigger BoxCollider and so the only reason the activation ray can hit it.
 */
export const NPC_FLAT_ARCHIVES = Object.freeze([334, 346, 357, 175, 176, 177, 178, 179, 180, 181, 182, 183, 184]);
const NPC_FLAT_ARCHIVE_SET = new Set(NPC_FLAT_ARCHIVES);
export const isNpcFlat = (archive) => NPC_FLAT_ARCHIVE_SET.has(archive);
