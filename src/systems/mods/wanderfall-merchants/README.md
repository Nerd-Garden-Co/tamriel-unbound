# Road Merchants

Travelling traders on the overland roads: peddlers, full caravans, wandering alchemists and smugglers that move
between towns on the game clock, dwell in a town when they arrive, and can be met on the road once a game day. Each
carries its own gold and its own ware families.

## Where the idea comes from, and what is not taken

WanderFall (Nexus 1416, RedRoryOTheGlen) is an overland travel mode with an encounter roll, powered by Warm Ashes,
which TUO does not carry. No WanderFall asset, encounter table, text or number is used here; the code is TUO's own and
takes only the shape a travel mode implies for trade: if the player walks the roads over game-days, merchants are not
only behind shop doors.

## The law

`roadCaravanLaw.js` is pure state - no DOM, no renderer, no network, no clock of its own. The world's seam is
`scenes/world/roadMerchants.js`, which feeds it the game clock; the order service reads its trader table
(`net/orders/orderInputs.js`).

| Export | What it answers |
|---|---|
| `setRoadMerchantsEnabled(on)` | the gate |
| `seedRoadCaravans(towns, rand)` | one trader per town pair; deterministic for a save |
| `tickRoadCaravans(hours)` | advance the roads; a wrap means "reached town, dwelling" |
| `rollRoadMeets(gameDay, roads, rand)` | once a game day: which traders are in reach |
| `roadCaravans()` / `roadMeets()` | who is on the roads / who you met today |
| `roadHaggle(id)` | the trader kind's haggling multiplier |
| `spendRoadGold(id, amount)` | take gold from a trader's purse |

Kinds and their ware families live in `ROAD_TRADER_KINDS` (peddler, caravan, alchemist, smuggler).
`caravans` is in-memory: a save records nothing of it, so the roads reseed on load.
