// @ts-check
/// <reference types="vite/client" />
// MB-G: the packs' guilds at boot - every `vendor/<pack>/Factions/*.json` of a pack standing on, read
// once and installed, and each pack's sign on the model door behind the same switch. The mods' own `InitMod` runs
// at mod load; the port runs it here, where the other pack doors install (systems/worldTick.js).
//
// BROWSER-ONLY glob, as every pack door's is (packTextures.js): a node test hands `files` in itself.

import { packFactionFiles } from '../packFactions.js';
import { installPackGuild } from './packGuildInstall.js';
import { installPackSigns } from '../../world/packSignStandIns.js';
import { PACK_VENDORS, modSetting, isModHeld } from '../modSettings.js';

const IN_BROWSER = typeof window !== 'undefined' && !!import.meta.env;
const FACTION_FILES = IN_BROWSER ? import.meta.glob('../../../vendor/*/Factions/*.json', { import: 'default' }) : {};

const packOn = (/** @type {string} */ vendor) => !isModHeld(vendor) && modSetting(vendor, 'Enabled') === true;

let _installed = 0;
/**
 * One call per boot. Answers how many guilds stood; a pack whose row the reader refuses is said once and passed by,
 * never thrown - the mods throw there, and a throw at boot is a dead client.
 */
export async function installPackGuilds({ vendors = PACK_VENDORS, files = FACTION_FILES, on = packOn } = {}) {
  const want = vendors.filter((v) => on(v));
  for (const f of packFactionFiles(want, files)) {
    const { guild, problems } = installPackGuild(await f.load());
    if (guild) _installed++;
    for (const p of problems) console.warn(`[packGuilds] vendor/${f.vendor}/Factions/${f.file}.json: ${p}`);
  }
  installPackSigns(on);
  return _installed;
}
export const packGuildsInstalled = () => _installed;
