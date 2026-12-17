// OVERLORD : the 19th
// player career - a war-mage elite of the Imperial Battlemage College.
// Tuned from the classic Battlemage record (HP 10 -> 16, attributes +10,
// advancement 1.00): the AndyFall CLASS02 "Overlord" cheat block (200 HP,
// 99s, all-immune) is deliberately NOT used for a player class; it stays
// an enemy concept. One line of classic 74-byte CLASS*.CFG data.
import { t } from '../systems/textManager.js';
export const OVERLORD_CFG_HEX = '00000000000800000000000000008019161d1f1a191e181b17211c204f7665726c6f7264000000000000000000000000000000001000000001003c00460041003c00370032003c003c00';
export const OVERLORD_BIO = "Overlord: the war-mage elite of the Imperial Battlemage College. A veteran of a hundred sieges, the Overlord fights in the vanguard, spells blade-bright and armor unbowed. Where the Battlemage studies, the Overlord has fought - and it shows.";
/** The biography as the class box draws it, in the player's language. */
export const overlordBio = () => t('chargen.overlord.bio', OVERLORD_BIO);
