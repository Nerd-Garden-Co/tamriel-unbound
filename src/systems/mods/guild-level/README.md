# GLEVEL — a guild's own level

The guild-level law: a 20-level quadratic curve, the blended economy/gather/war perk table, the Control-Cost tax and
the idle fall, and the XP-report reducers. The client imports `index.js` for the perk bonus and the level cap; the
service (`server-account`) holds the bounds and derives the level (the RENOWN1 pattern), so a client value is never
trusted.
