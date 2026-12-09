// MB-F: Vampire Diversity's door - the switch and the three settings off the mod-settings store, and the
// pack's faces (vendor/vampire-diversity/Textures/VampiricFaces-<race>-<sex>-<head>.png) by name.
import { modSetting } from './modSettings.js';
import { VAMPIRE_DIVERSITY_VENDOR, readVampireDiversitySettings, FACE_RACES, FACE_COUNT, vampireFaceName } from './vampireDiversity.js';

export const vampireDiversityOn = (read = (k) => modSetting(VAMPIRE_DIVERSITY_VENDOR, k)) => read('Enabled') === true;
export const vampireDiversitySettings = (read = (k) => modSetting(VAMPIRE_DIVERSITY_VENDOR, k)) => readVampireDiversitySettings(read);
/** Every face the pack ships, by the mod's naming (the folder is the record; the test holds the two equal). */
export const PACK_FACES = Object.freeze(FACE_RACES.flatMap((r) => [false, true].flatMap((f) => Array.from({ length: FACE_COUNT }, (_, h) => vampireFaceName(r, f, h)))));
export const hasPackFace = (name) => PACK_FACES.includes(name);
export const faceUrl = (name) => new URL(`../../vendor/vampire-diversity/Textures/${name}.png`, import.meta.url).href;
