// Dumps the Firmament's sky and its stat bounds from the client's own modules, as they are, for the account service's
// backend-go/internal/renown/firmament_sky.json:  node tools/dumpFirmamentSky.mjs <root> <head> <date>  (root a file URL on
// Windows). `--check [sky.json]` re-derives the dump at the head and date the file names and fails, naming the paths, when
// the file is not byte for byte what this tree makes.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = new URL('..', import.meta.url);
const check = process.argv[2] === '--check';
const root = check ? here.href.replace(/\/$/, '') : process.argv[2];
const skyPath = check ? (process.argv[3] ?? fileURLToPath(new URL('../backend/backend-go/internal/renown/firmament_sky.json', here))) : null;
const named = check ? JSON.parse(readFileSync(skyPath, 'utf8')) : null;
const [head, date] = check ? [named.head, named.date] : [process.argv[3], process.argv[4]];

const tree = await import(`${root}/src/net/firmament/firmamentTree.js`);
const law = await import(`${root}/src/net/firmament/firmamentLaw.js`);
const sync = await import(`${root}/src/net/firmament/skySync.js`);
const nodes = [...tree.FIRM_NODES.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([key, n]) => ({
  key, kind: n.kind, ring: n.ring ?? null, stats: Object.fromEntries(Object.entries(n.stats ?? {}).sort(([a], [b]) => (a < b ? -1 : 1))),
}));
const edges = [...tree.FIRM_ADJ.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, set]) => [k, [...set].sort()]);
const statKeys = new Set();
for (const n of nodes) for (const k of Object.keys(n.stats)) statKeys.add(k);
const bounds = {};
for (const k of [...statKeys].sort()) {
  const d = law.statDef(k);
  if (d) bounds[k] = [d.min, d.max];
}
const out = {
  oracle: 'src/net/firmament/firmamentTree.js + firmamentLaw.js', head, date,
  starts: [...tree.START_KEYS], skyTag: law.SKY_TAG, stats_sha256: await sync.skyDigest(nodes), nodes, adj: Object.fromEntries(edges), bounds,
  law: { starsPerRenown: law.STARS_PER_RENOWN, renownMax: law.FIRM_RENOWN_MAX, craftRanksPerPoint: law.CRAFT_RANKS_PER_POINT, craftRankMax: law.CRAFT_RANK_MAX,
    refundFreeBelow: law.REFUND_FREE_BELOW_RENOWN, refundPerStar: law.REFUND_SILVER_PER_STAR, respecGold: law.FIRM_RESPEC_GOLD },
};
const text = JSON.stringify(out);

if (!check) process.stdout.write(text);
else {
  const onDisk = readFileSync(skyPath, 'utf8');
  if (onDisk === text) { console.log(`sky ok: ${skyPath} is what this tree makes (head ${head}, ${nodes.length} nodes, sha ${out.stats_sha256})`); }
  else {
    const diffs = [];
    const walk = (a, b, path) => {
      if (a !== null && b !== null && typeof a === 'object' && typeof b === 'object') {
        for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], `${path}.${k}`);
      } else if (JSON.stringify(a) !== JSON.stringify(b)) diffs.push(`${path}: file ${JSON.stringify(a)} tree ${JSON.stringify(b)}`);
    };
    walk(named, out, '$');
    console.error(`sky MOVED: ${skyPath} is not what this tree makes (${diffs.length} paths)`);
    for (const d of diffs.slice(0, 40)) console.error(`  ${d}`);
    process.exit(1);
  }
}
