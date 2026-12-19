# The launcher's faces - the enhanced skin's own, on disk

The launcher (DA8, `app/launcher/`) is set in the Enhanced skin's faces: **Grenze Gotisch** for the wordmark
and **Barlow Semi Condensed** for everything else (the pixel faces are gone). The game and the site ship the same
faces (`public/fonts/`) and ask nobody for them. The launcher keeps its own copy because it is the window that runs
*before* anything is known about the network - offline, behind a proxy, on the first launch - and because the shell's
own network use stays what DA6 recorded: the update check and nothing else.

The files are byte for byte the ones under `public/fonts/` (checked by `test/tooling/da8_launcher.test.js`):

| file | face | sha256 |
| --- | --- | --- |
| `BarlowSemiCondensed-Regular.ttf` | Barlow Semi Condensed, 400 | `e8c7242f612b13d026e18a94b63b0fd079e91a3faf009d1b6981dbb5f16d1153` |
| `BarlowSemiCondensed-Medium.ttf` | Barlow Semi Condensed, 500 | `4998b693a190b76f2b11315844345a8546c1e2e6a320905507a9eed04edf8b48` |
| `GrenzeGotisch-wght.ttf` | Grenze Gotisch, variable 100-900 | `701b299d8dc002a2b4bea2ff0f1272c0e4081a2835914354804565c410d0c637` |

Both are licensed under the SIL Open Font License 1.1 (`OFL-BarlowSemiCondensed.txt`, `OFL-GrenzeGotisch.txt`). The OFL
permits bundling them with software; they are not sold on their own and keep their names.
