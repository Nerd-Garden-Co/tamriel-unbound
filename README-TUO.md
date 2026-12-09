# Alpha: a short adventure through Tamriel Unbound

Run `npm ci`, then `npm run dev`. Use a keyboard and mouse. For the online-authority alpha, run `backend-go` with a world seed and a PostgreSQL-backed lease (see its README).

The game is in alpha. It does not read or include Daggerfall data. To install assets, use your own lawful copy of Daggerfall and point the client at its `ARENA2` folder. That folder is personal runtime input: it is never copied into this repo or the public game site.

## The invitation: The Ledger of Roads

A courier rides from Sentinel with a sealed ledger. Three old friends have scattered its pages after a storm: one waits at the quiet roadside wayhouse; one carries a page in a locked chest beneath the town gate; one last page is held by a creature in the low fields. Find each page, bring the ledger together, and return it to the keeper at the city gate. The road is short. The world is not.

**For the first browser build:** this is an authored quest outline, not yet an implemented quest. It describes the milestone that follows the current backend alpha, not a working game path. Exact named places, characters, doors, pages and rewards must be checked against what this version of the game can load.

## What is playable now

The current local build has the core game loop, with Go-backed character onboarding and authoritative world interactions in a separate alpha path. Its foes notice and chase, strike at close range, stop at a leash and go home. The doors, foes and loot are server-authoritative in that path. The build still has the normal client's Daggerfall content requirement: you provide it yourself.

The online Go alpha is a separate entry path from the legacy Cloudflare client. Its sign-in/character page is a development page, not yet part of the game's normal menu. The world seed is minimal; foe behaviour is in need of real playtesting and tuning.

## A note on names and marks

Tamriel Unbound is an independent project. It is not made, approved or endorsed by Bethesda Softworks or ZeniMax. The Elder Scrolls and Daggerfall are trademarks and/or registered trademarks of their respective owners. No original game's art, audio, code or ARENA2 data is distributed here.
