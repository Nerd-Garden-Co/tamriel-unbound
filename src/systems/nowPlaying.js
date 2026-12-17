// NOWPLAYING 
// playing and have it update when it changes when alt music is on etc"): WHAT IS SOUNDING, AS ONE LINE. Pure, so the overlay
// (ui/nowPlaying.js) and its test share one rule. A MIDI.BSA record has no title of its own - only an archive name like
// GDAY___D.HMI - so a built-in song reads as that name tidied, never as an invented title; a replacement pack's track reads as
// the file the player supplied, which IS the name they gave it. The menu's themes are not MusicService songs, so they report here.

let _menu = null;

/** The menu/chargen background theme sounding (or null): `{ title, tag }`. Set by whoever starts it, cleared when it is let go. */
export const setMenuTrack = (track) => { _menu = track && track.title ? { title: String(track.title), tag: track.tag ? String(track.tag) : '' } : null; };
export const menuTrack = () => _menu;

/** The menu theme's own line: the V2 live synth or the original recording (Mp3Theme) - the two engines the V2 switch picks between. */
export const menuTrackOf = (theme) => ({ title: 'Tamriel Unbound theme', tag: theme && theme._v2 === false ? 'recording' : 'V2' });

/** `GDAY___D.HMI` -> `Gday D`; `02.HMI` -> `Track 02`; a pack track (`pack:<vendor>:<folder>/<Title>.ogg`) -> its file's bare title. */
export function songTitle(name) {
  const raw = String(name ?? '').trim();
  if (raw.startsWith('pack:')) return fileTitle(raw);
  const base = raw.replace(/\.HMI$/i, '').replace(/[_\s]+/g, ' ').trim();
  if (!base) return '';
  if (/^\d+(fm)?$/i.test(base)) return `Track ${base.toUpperCase()}`;
  return base.toLowerCase().replace(/(^|\s)([a-z])/g, (m, a, b) => a + b.toUpperCase());
}

/** A pack's file -> its name without folder or extension: `packs/Dawn Over Privateer's.mp3` -> `Dawn Over Privateer's`. */
export function fileTitle(fileName) {
  const base = String(fileName ?? '').slice(String(fileName ?? '').lastIndexOf('/') + 1);
  const dot = base.lastIndexOf('.');
  return (dot > 0 ? base.slice(0, dot) : base).trim();
}

/**
 * The line to show, or '' when nothing sounds.
 * @param {{ current: ?string, playing: boolean }} music the MusicService's own reads
 * @param {{ replacementFile?: (name: string) => ?string, menu?: ?{title: string, tag: string} }} [o]
 */
export function nowPlayingText(music, { replacementFile = () => null, menu = _menu } = {}) {
  if (music?.playing && music.current) {
    const pack = replacementFile(music.current);
    return pack ? `${fileTitle(pack)} (alt)` : songTitle(music.current);
  }
  if (menu) return menu.tag ? `${menu.title} (${menu.tag})` : menu.title;
  return '';
}
