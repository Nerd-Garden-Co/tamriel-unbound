# DPS2 — destructible player-built, the build system (later expansion)

The build law behind a home-yard build mode: `decorBuild` (validate + price + cap + ops), `decorPlacement` (the ghost),
and `createDecorPlacement` (the controller). Imports the DPS1 placement/price law from `src/net/decorLaw.js`.

Wired-to-test only: the production placement flow (`src/scenes/decor/decorTool.js` + `src/systems/decor/decorPlacer.js`) is the
DECOR1e/DECOR2 feature and does not import this pack. Import `index.js` to bring the build law up.
