// @ts-check
// PVP HOLD - the world's seam: the one-line guards scenes/world.js reads at each PvP surface's door. Every
// answer here is the law's (net/pvpHold.js); nothing is decided in this file.
import { pvpOpen, pvpHeldWhy } from '../../net/pvpHold.js';

/** `duelCan`'s first word: the hold's, before alive/outdoors/online are asked. */
export const duelHeldWhy = () => pvpHeldWhy();
/** The Inspect card's Challenge row: hidden (no row) while held. */
export const challengeRowHidden = () => !pvpOpen();
/** The Wild's zone word and its fights: none while held - the zone runs its PvE-only arm. */
export const wildPvpOpen = () => pvpOpen();
/** The Seat tab's doors into a battle or a tourney, and their sessions' relay gate. */
export const battlesOpen = () => pvpOpen();
