# Vorbis setup headers for FSB5 (vgmstream's table; libvorbis's codebooks)

Thirteen Vorbis setup headers (Vorbis I, section 4.2.4: the packet of type 5
that carries a stream's codebooks, floors, residues, mappings and modes),
each named for its CRC32. They are carried for one job: turning a Unity
audio clip back into an Ogg file (`tools/lib/fsb5Vorbis.mjs`, CSA-A).

Unity stores an imported clip as an FMOD sound bank (FSB5). FMOD keeps the
Vorbis audio packets whole but drops the stream's headers, and in place of
the setup header - several KB of codebooks - it writes only that header's
CRC32 (the sample's VORBISDATA chunk), because FMOD's encoder only ever
emits a small family of them. A decoder has to be handed the header whose
CRC32 the bank names. The first two are what Come Sail Away's played clips name; the three
below them (M2-6, 2026-11-29) are what Fishing Framework's four clips name;
the seven under those (MB-L3b, 2026-11-29) are what The Penwick Papers' ten
un-remuxed clips name (Creak1, MaleOi and WindNoise name M2-6's three).

| file | CRC32 | bytes | the clips that name it |
|---|---|---|---|
| `setup_d6e0bbd4.bin` | `0xd6e0bbd4` | 3,771 | SmallShipAmbience (mono, 32 kHz), ShipExteriorAmbience2 (mono, 44.1 kHz) |
| `setup_8d00698d.bin` | `0x8d00698d` | 4,020 | Oars_In, Oars_Sweep, Oars_Out (mono, 22.05 kHz) |
| `setup_bec759ec.bin` | `0xbec759ec` | 3,832 | Fishing Framework's RodCast (stereo, 44.1 kHz) - M2-6 |
| `setup_20591e7a.bin` | `0x20591e7a` | 4,225 | Fishing Framework's Tug (stereo, 44.1 kHz) and Dash (stereo, 48 kHz) - M2-6 |
| `setup_be82e3b1.bin` | `0xbe82e3b1` | 3,683 | Fishing Framework's Reel (stereo, 44.1 kHz) - M2-6 |
| `setup_7c8d7518.bin` | `0x7c8d7518` | 3,832 | The Penwick Papers' ReanimateWarp (stereo, 44.1 kHz) - MB-L3b |
| `setup_dddcadec.bin` | `0xdddcadec` | 3,460 | The Penwick Papers' LockpickFail (mono, 44.1 kHz) - MB-L3b |
| `setup_d8220d13.bin` | `0xd8220d13` | 3,077 | The Penwick Papers' FemaleBreath (mono, 44.1 kHz) - MB-L3b |
| `setup_d7913109.bin` | `0xd7913109` | 3,768 | The Penwick Papers' WarpIn (stereo, 22.05 kHz) - MB-L3b |
| `setup_f20a3571.bin` | `0xf20a3571` | 3,077 | The Penwick Papers' MaleBreath (mono, 44.1 kHz) - MB-L3b |
| `setup_08474b3b.bin` | `0x08474b3b` | 3,006 | The Penwick Papers' FemaleLaugh (mono, 44.1 kHz) - MB-L3b |
| `setup_90021eee.bin` | `0x90021eee` | 4,140 | The Penwick Papers' Creak2 (stereo, 44.1 kHz) - MB-L3b |
| `setup_a68da568.bin` | `0xa68da568` | 4,140 | Rosy's Resources' Organ (stereo, 48 kHz) - M2-13 |
| `setup_6d39bf3e.bin` | `0x6d39bf3e` | 3,908 | Free Rein's 44 stereo clips (32 kHz, and Horse Mount 2 / Dismount 2 at 44.1 kHz): the walk and sprint hooves, the snorts, mounts, dismounts, rear-ups and Horse Paw - M2-8b (Come Sail Away's unplayed oars_cut_1/2 name it too) |
| `setup_6a5436bf.bin` | `0x6a5436bf` | 3,528 | Free Rein's horse_exterior_whinny_01/02/03/05 (mono, 22.05 kHz) - M2-8b |
| `setup_b720b682.bin` | `0xb720b682` | 3,077 | Free Rein's horse_exterior_whinny_04 (mono, 44.1 kHz) - M2-8b |
| `setup_3747f5e3.bin` | `0x3747f5e3` | 3,460 | Free Rein's horse_snort_1 and horse_snort_5 (mono, 48 kHz) - M2-8b |
| `setup_782ee3ee.bin` | `0x782ee3ee` | 3,189 | Free Rein's horse_snort_2 (mono, 48 kHz) - M2-8b |
| `setup_aee2590e.bin` | `0xaee2590e` | 3,077 | Free Rein's horse_snort_3, horse_whinny-1 and horse_whinny-2 (mono, 48 kHz) - M2-8b |
| `setup_2ba1a444.bin` | `0x2ba1a444` | 3,460 | Free Rein's horse_snort_4 (mono, 48 kHz) - M2-8b |
| `setup_84d3ac87.bin` | `0x84d3ac87` | 3,189 | Free Rein's horse_whinny (mono, 48 kHz) - M2-8b |

The mod ships three clips it never plays (All_Together, which names
`0x8d00698d`, and oars_cut_1 and oars_cut_2, stereo 44.1 kHz, which name
`0x6d39bf3e`); the port carries none of them. `0x6d39bf3e` is here since
M2-8b all the same, because Free Rein's hooves name it; Free Rein's seven
camel clips name `0x8d00698d`, the oars' header.

## Where they come from

- **vgmstream's table.** All of them are entries of vgmstream's
  `src/coding/libs/vorbis_codebooks_fsb.h` (master, read 2026-09-27),
  byte for byte - the table's own note says its packets were extracted
  from FMOD by python-fsb5. vgmstream's licence travels with them:
  `COPYING.vgmstream`, verbatim.
- **libvorbis's own output.** `0xd6e0bbd4` is what the reference encoder
  writes: libvorbisenc 1.3.7, `vorbis_encode_init_vbr`, emits it for a
  mono stream at 44.1 kHz and quality 0.56 (and at 32 kHz and 0.55) -
  regenerated and compared on 2026-09-26. `0x8d00698d` (mono, 22.05 kHz)
  comes out of no quality libvorbisenc 1.3.7 offers, which is why the
  table is the source. libvorbis's
  licence (the Xiph.org Foundation's BSD-3-Clause, from the Debian
  package's copyright file) travels with them too: `COPYING.libvorbis`.

Nothing here is Daggerfall's or Come Sail Away's: a setup header is the
encoder's tables, the same for every stream encoded at that mode.
`test/tooling/csa_audio.test.js` holds each file to its CRC32 and parses it to
its mode table.
