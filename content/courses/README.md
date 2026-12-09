# content/courses - Raven Wright endurance courses (`tuo-course v1`)

Operator-shipped race courses, one `tuo-course v1` record a file (DIRECTIVE 44, ER-RW). The Raven Wright "Courses"
editor (World tab) writes them here; the game reads them through `src/systems/endurance/shippedCourses.js` into the
same book as the built-in rows of `builtinCourses.js` - one law, two placers, told apart only by `placed_by`
(`"builtin"` here is refused: a file in this folder is read as `"rw"`).

The record is `src/systems/endurance/courseSchema.js`'s and nothing else reads or repairs it: a file this folder holds
that the reader refuses is named in the console and skipped, so a bad row costs one course, never the mode. The whole
endurance mode stays behind the held id `endurance-racing`, so nothing here is live until the owner lifts the hold.

Players never place courses here. This folder is content the operator ships, like `content/trade`.
