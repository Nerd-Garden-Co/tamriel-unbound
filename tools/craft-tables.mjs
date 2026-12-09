// CRAFT-C2 (CRAFTING-DESIGN.md 8): write src/net/craft/tables/craft_recipes.json - CRAFT_RECIPES, one row per pattern,
// derived from recipeLaw RECIPES + recipeMedAlchemy by src/net/craft/recipeTable.js. The test holds the file to the
// derivation, so this is run when a recipe changes and the file is committed beside it.
//
//   node tools/craft-tables.mjs
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deriveCraftRecipes, LEGACY_RECIPES } from '../src/net/craft/recipeTable.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const rows = deriveCraftRecipes();
const doc = { CRAFT_RECIPES: { v: 1, legacy: LEGACY_RECIPES.length, recipes: rows } };
writeFileSync(join(ROOT, 'src/net/craft/tables/craft_recipes.json'), `${JSON.stringify(doc, null, 1)}\n`);
console.log(`craft_recipes.json: ${rows.length} patterns from ${LEGACY_RECIPES.length} recipes; families ${[...new Set(rows.map((r) => r.family))].join(' ')}`);
