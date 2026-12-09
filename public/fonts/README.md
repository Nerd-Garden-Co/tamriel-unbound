# Fonts shipped with the game

The skin's faces are served from here, so the game, the site and the desktop
app draw them without a request to a third party. `fonts.css` declares every
face; the game links it at run time, the site and prototype pages link it by
`/fonts/fonts.css`. Each family folder carries its `OFL.txt` (SIL Open Font
License 1.1) and `METADATA.pb` as the upstream repository has them. The files
are Google Fonts' own TTFs, unchanged; the four variable fonts are renamed to
drop the brackets from their upstream names.

Source: https://github.com/google/fonts at commit
`659809eda7ec80537c26fcc286990c183a71dab0`, directory `ofl/<family>/`.

| file | upstream name | face | designer | sha256 |
| --- | --- | --- | --- | --- |
| `cormorant/Cormorant-wght.ttf` | `Cormorant[wght].ttf` | Cormorant 300-700 | Christian Thalmann | `8f12cb21f05b61649192eaff13eeeb1b5619bc524feeae672fb916974259a076` |
| `cormorant/Cormorant-Italic-wght.ttf` | `Cormorant-Italic[wght].ttf` | Cormorant Italic 300-700 | Christian Thalmann | `2c4e1c43fa126b51a84160815b9264af442c6c531d13bfd3c1723703cd489dd2` |
| `barlowsemicondensed/BarlowSemiCondensed-Light.ttf` | same | Barlow Semi Condensed 300 | Jeremy Tribby | `cc4a1ad3d68ec017a79b098228e76c722ed92e5e791978467c76437186f22a03` |
| `barlowsemicondensed/BarlowSemiCondensed-Regular.ttf` | same | Barlow Semi Condensed 400 | Jeremy Tribby | `e8c7242f612b13d026e18a94b63b0fd079e91a3faf009d1b6981dbb5f16d1153` |
| `barlowsemicondensed/BarlowSemiCondensed-Medium.ttf` | same | Barlow Semi Condensed 500 | Jeremy Tribby | `4998b693a190b76f2b11315844345a8546c1e2e6a320905507a9eed04edf8b48` |
| `barlowsemicondensed/BarlowSemiCondensed-SemiBold.ttf` | same | Barlow Semi Condensed 600 | Jeremy Tribby | `bd299f4bc5b44d30be8d42e9bad3a5df7d66af1cd55d0ed72a8b8916360a1424` |
| `grenzegotisch/GrenzeGotisch-wght.ttf` | `GrenzeGotisch[wght].ttf` | Grenze Gotisch 100-900 | Omnibus-Type | `701b299d8dc002a2b4bea2ff0f1272c0e4081a2835914354804565c410d0c637` |
| `jacquard12/Jacquard12-Regular.ttf` | same | Jacquard 12 400 | Sarah Cadigan-Fried | `b1560583565a37f3d3a25cf2572df3efd2d773ecdcbb459dcd7ea0398cb840d1` |
| `pixelifysans/PixelifySans-wght.ttf` | `PixelifySans[wght].ttf` | Pixelify Sans 400-700 | Stefie Justprince | `9ba86cd010a4de309d263ceff8e8044092c9db7efda869620cb9ff1c4389e8a5` |

| licence and metadata file | sha256 |
| --- | --- |
| `cormorant/OFL.txt` | `60700d351cac4650c51f3f9db318d2a420f8b45052dba2715eb5fec41f0f6956` |
| `cormorant/METADATA.pb` | `1825f0c2e3357980d6c13dc18343641da9d1c1368562a03c0e43293101bf8b78` |
| `barlowsemicondensed/OFL.txt` | `186d750eb496a4c17a76385f82be6aea2ac1cf2de074a811d63786cf374ea73f` |
| `barlowsemicondensed/METADATA.pb` | `1d2580ba6377cab430f691abcb4dff0a2c6c1751cb16a9fac9b4b57ad0f9ce99` |
| `grenzegotisch/OFL.txt` | `bca29af2c3c9e142d11f523f414902ab8fb9ab8ffa3c34c63b6b72aa4e7d6acc` |
| `grenzegotisch/METADATA.pb` | `a3e6e7ab3125f30b1436cb99fd54ebc2e2b6378ea72d1bdfe24e92cdf77f1dd9` |
| `jacquard12/OFL.txt` | `dea0ea45c7835a51c20d24b9ef2ac03f5beec858995f5eda085540f1f7c713b7` |
| `jacquard12/METADATA.pb` | `249b7cf1afa335609a2d18fb37e5e8fbf88314b627db9da4c6f7b6114f67f05e` |
| `pixelifysans/OFL.txt` | `b66ba46f511a851ab09998b5a5a9fdbb102545a3864cb993095e1745996873a7` |
| `pixelifysans/METADATA.pb` | `3c90c017ca57583741414d1d92f581b37ff10f0093b3aa5ebe37f04fa923b3a7` |

`opendyslexic/` is the player-chosen reading face and has its own licence file.
The launcher keeps its own copies of Jacquard 12 and Pixelify Sans under
`app/launcher/fonts/`, because it runs on an origin of its own.
