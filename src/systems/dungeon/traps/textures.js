// Dungeon Traps 1.2.1 (GoatBoy-11) - the pack's pictures and sounds by the names the mod loads them under: the
// mimic's three sprite archives (Mimic.cs: 2848 standard, 2851 low, 2852 HD; records 0-4 move, 5-9 bite, 10-14 hurt,
// 15-19 idle, 20 corpse) with the xml scale that keeps each set the same size on screen, and its three cries.
export const PACK_DIR = 'vendor/dungeon-traps';
export const MIMIC_ARCHIVE = 2848, MIMIC_LOW_ARCHIVE = 2851, MIMIC_HD_ARCHIVE = 2852;
export const MIMIC_IDLE_RECORD = 15, MIMIC_CORPSE_RECORD = 20;
export const MIMIC_RECORDS = 21;
/** Frames per record, as the bundle carries them (records 5-9 bite and 10-14 hurt have five, 15-19 idle four, 20 one). */
export const FRAMES_OF_RECORD = Object.freeze([4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 2, 2, 2, 2, 2, 4, 4, 4, 4, 4, 1]);
export const MIMIC_SOUNDS = Object.freeze({ main: 2848, hurt: 2849, death: 2850 });

const folderOf = (archive) => (archive === MIMIC_LOW_ARCHIVE ? 'Textures/Low' : archive === MIMIC_HD_ARCHIVE ? 'Textures/HD' : 'Textures');
/** `vendor/dungeon-traps/Textures[/Low|/HD]/<archive>_<record>-<frame>.png`. */
export const spriteFile = (archive, record, frame = 0) => `${PACK_DIR}/${folderOf(archive)}/${archive}_${record}-${frame}.png`;
/** The record's xml beside its first frame (Low and HD carry one; the standard archive needs none). */
export const spriteXml = (archive, record) => (archive === MIMIC_ARCHIVE ? null : `${PACK_DIR}/${folderOf(archive)}/${archive}_${record}-0.xml`);
/** The xml's scale: low pixels are 4/3 as big, HD a quarter (Mimic.TextureScale). */
export const archiveScale = (archive) => (archive === MIMIC_LOW_ARCHIVE ? 4 / 3 : archive === MIMIC_HD_ARCHIVE ? 0.25 : 1);
export const soundFile = (id) => `${PACK_DIR}/Sound/${id}.ogg`;

/** Mimic.TextureArchive for the MimicTextures setting (0 low, 1 standard, 2 HD). */
export const mimicArchive = (mimicTextures) => (mimicTextures === 0 ? MIMIC_LOW_ARCHIVE : mimicTextures === 2 ? MIMIC_HD_ARCHIVE : MIMIC_ARCHIVE);

/** Every picture of an archive, record by record, frame by frame. */
export function archiveFiles(archive) {
  const files = [];
  for (let r = 0; r < MIMIC_RECORDS; r++) for (let f = 0; f < FRAMES_OF_RECORD[r]; f++) files.push(spriteFile(archive, r, f));
  return files;
}
