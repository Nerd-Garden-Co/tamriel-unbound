// A player never loads a pack of their own: a release build draws and plays what it ships. A pack a browser stored
// while the packs card stood is never read there, and every door that would store one stays shut. A dev build keeps
// them, so a pack can be tried before it is vendored.
import { releaseBuild } from './online/onlineLane.js';

export const playerPacksRead = (release = releaseBuild()) => !release;
