#!/usr/bin/env node
// The credits page reads its libraries and legal notices from this file's output, never from hand-typed rows: a library
// list typed by hand drifts from the lockfiles, and a license retyped is a license paraphrased. A direct dependency with
// no license field is refused rather than shown with a guess.
//
//   node tools/creditsLibraries.mjs           write src/ui/creditsLibraries.json
//   node tools/creditsLibraries.mjs --check   exit 1 if the file on disk is not what the tree says
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const CREDITS_DATA_PATH = 'src/ui/creditsLibraries.json';
export const LOCKFILES = Object.freeze([
  Object.freeze({ scope: 'game', path: 'package-lock.json' }),
  Object.freeze({ scope: 'desktop', path: 'app/package-lock.json' }),
]);
const DEP_FIELDS = ['dependencies', 'devDependencies', 'optionalDependencies'];
const RULE = /^-{20,}$/m;

// A Windows checkout may carry CRLF; the page shows the same text either way.
const readText = (root, path) => readFileSync(join(root, path), 'utf8').replace(/\r\n/g, '\n');

export function lockfileLibraries(root = ROOT) {
  const out = [];
  const problems = [];
  for (const { scope, path } of LOCKFILES) {
    const lock = JSON.parse(readText(root, path));
    const top = lock.packages?.[''] ?? {};
    const prefix = dirname(path) === '.' ? '' : `${dirname(path)}/`;
    for (const name of DEP_FIELDS.flatMap((f) => Object.keys(top[f] ?? {}))) {
      const entry = lock.packages?.[`node_modules/${name}`];
      if (!entry?.version) { problems.push(`${path}: ${name} is a direct dependency with no resolved entry`); continue; }
      let license = typeof entry.license === 'string' ? entry.license : null;
      const own = join(root, prefix, 'node_modules', name, 'package.json');
      if (!license && existsSync(own)) {
        const pkg = JSON.parse(readFileSync(own, 'utf8'));
        license = typeof pkg.license === 'string' ? pkg.license : null;
      }
      if (!license) { problems.push(`${path}: ${name} declares no license field`); continue; }
      out.push({ name, version: entry.version, license, scope });
    }
  }
  out.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.scope < b.scope ? -1 : a.scope > b.scope ? 1 : 0));
  return { libraries: out, problems };
}

function licenseBlock(blocks, heading) {
  const b = blocks.find((x) => x.split('\n')[0] === heading);
  return b ? b.slice(heading.length).replace(/^\n+/, '') : null;
}

const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': '\'', '&nbsp;': ' ' };

function trademarkNotice(html) {
  const m = /<h2 id="section-13">[^<]*<\/h2>([\s\S]*?)<h2 /.exec(html);
  if (!m) return null;
  const paras = [...m[1].matchAll(/<p>([\s\S]*?)<\/p>/g)].map((p) => p[1].replace(/<[^>]+>/g, '').replace(/&[a-z#0-9]+;/g, (e) => ENTITIES[e] ?? e).trim());
  return paras.length ? paras.join('\n\n') : null;
}

export function treeNotices(root = ROOT) {
  const problems = [];
  const license = readText(root, 'LICENSE');
  const blocks = license.split(RULE).map((b) => b.replace(/^\n+|\n+$/g, ''));
  const team = [...blocks[0].matchAll(/^Copyright \(c\) \d{4} (.+)$/gm)].map((m) => m[1].trim());
  if (!team.length) problems.push('LICENSE: no copyright holder in its first block');
  const daggerfallUnity = licenseBlock(blocks, 'Daggerfall Unity');
  if (!daggerfallUnity) problems.push('LICENSE: no "Daggerfall Unity" block');
  const frenchGrammar = licenseBlock(blocks, 'French grammar processor');
  if (!frenchGrammar) problems.push('LICENSE: no "French grammar processor" block');
  const bethesda = blocks.find((b) => b.startsWith('The Elder Scrolls II: Daggerfall')) ?? null;
  if (!bethesda) problems.push('LICENSE: no block naming The Elder Scrolls II: Daggerfall');
  const trademark = trademarkNotice(readText(root, 'terms/index.html'));
  if (!trademark) problems.push('terms/index.html: no trademark notice section');
  return { notices: { team, trademark, bethesda, daggerfallUnity, frenchGrammar }, problems };
}

export function creditsDataJson(root = ROOT) {
  const libs = lockfileLibraries(root);
  const tree = treeNotices(root);
  const data = { generatedBy: 'tools/creditsLibraries.mjs', libraries: libs.libraries, notices: tree.notices };
  return { json: `${JSON.stringify(data, null, 2)}\n`, problems: [...libs.problems, ...tree.problems] };
}

if (isMain(import.meta.url)) {
  const { json, problems } = creditsDataJson();
  if (problems.length) { for (const p of problems) console.error(p); process.exit(1); }
  const path = join(ROOT, CREDITS_DATA_PATH);
  const n = JSON.parse(json).libraries.length;
  if (process.argv.includes('--check')) {
    const onDisk = existsSync(path) ? readFileSync(path, 'utf8') : '';
    if (onDisk !== json) { console.error(`${CREDITS_DATA_PATH} is not what the tree says - run node tools/creditsLibraries.mjs`); process.exit(1); }
    console.log(`${CREDITS_DATA_PATH}: ${n} libraries, in step with the lockfiles and LICENSE`);
  } else {
    writeFileSync(path, json);
    console.log(`${CREDITS_DATA_PATH}: ${n} libraries`);
  }
}
