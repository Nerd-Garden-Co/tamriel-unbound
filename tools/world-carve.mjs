// THE WORLD CARVE - stateful seams of bootWorld (src/scenes/world.js) moved, byte for byte, into host-bag factories under
// src/scenes/world/<concern>.js (WORLD.JS TIDY step 3, 2026-11-25). A pure helper left for an import (tools/world-hoist.mjs);
// a definition that CAPTURES the host cannot - so its module exports `make<Concern>(deps)`, which takes every captured host
// name by name (an explicit deps object, no `this`) and gives back the definitions world.js binds where they stood:
// `const { a, b } = makeConcern({ x, y });`. The moved text keeps its bytes, so the pins that quote it find it through the
// family read (test/worldFamily.mjs).
//
//   node tools/world-carve.mjs --candidates [--why]          every direct member definition the tool finds carvable, and why not for the rest
//   node tools/world-carve.mjs --runs [N]                    runs of adjacent carvable members of at least N lines (the clusters worth a seam)
//   node tools/world-carve.mjs <concern> <a,b,c>             the plan: deps, imports, the call site - nothing written
//   node tools/world-carve.mjs <concern> <a,b,c> --write     the carve
//   ... --site after:<name>                                 the call site placed after the member declaring <name> (a captured const declared
//                                                              below the first moved definition is settled there; no member in between may read a moved name outside a closure)
//
// CARVABLE is this tool's own finding: a direct member of bootWorld's body that is a function declaration, a `const`
// whose init is a function, or a `const` host bag (`const x = createX({ ... })` - any other const init); that writes no host or module name; that reads no `this`/`arguments` of its own; and whose
// every captured name is SETTLED where the seam's call site stands (the first moved definition's line): a host function
// declaration (hoisted), a `const` (or a never-written `let`/parameter) declared ABOVE that line, an import of world.js
// (re-rooted), a hoisted pure helper (imported from its module), or a never-written module-scope name (handed in). A
// `let` the host writes is refused: the deps object snapshots a value, and the moved text would read a stale one. A
// function declaration that an earlier member reads is reported: hoisted before, it is a `const` at the call site now.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './lib/isMain.mjs';
import { analyze, hoistedNow, reroot, parseModule, freeNamesOf, WORLD, WORLD_DIR } from './world-hoist.mjs';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const BANNER = /[=#*\-]{4,}|\bSECTION\b/;
const HEADER = (concern, maker) => `// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - ${concern} (tools/world-carve.mjs, WORLD.JS TIDY 3).\n// ${maker}(deps) takes the host names the moved text captured, by name, and gives back the definitions world.js binds where they stood.\n// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).\n`;
const KIDS = (n) => Object.keys(n).filter((k) => k !== 'loc' && k !== 'start' && k !== 'end' && k !== 'type');
function* nodes(n) {
  if (!n || typeof n.type !== 'string') return;
  yield n;
  for (const k of KIDS(n)) { const v = n[k]; if (Array.isArray(v)) { for (const c of v) yield* nodes(c); } else if (v && typeof v === 'object') yield* nodes(v); }
}
function bound(p, out = []) {
  if (!p) return out;
  if (p.type === 'Identifier') out.push(p.name);
  else if (p.type === 'ObjectPattern') for (const q of p.properties) bound(q.type === 'RestElement' ? q.argument : q.value, out);
  else if (p.type === 'ArrayPattern') for (const q of p.elements) bound(q, out);
  else if (p.type === 'RestElement') bound(p.argument, out);
  else if (p.type === 'AssignmentPattern') bound(p.left, out);
  return out;
}
const isFn = (n) => n.type === 'FunctionDeclaration' || n.type === 'FunctionExpression' || n.type === 'ArrowFunctionExpression';
export const makerOf = (concern) => `make${concern[0].toUpperCase()}${concern.slice(1)}`;

/** Whether an identifier read of `name` stands in a statement's text OUTSIDE any nested function (so it runs when the statement does). */
function readsDirectly(stmt, name) {
  const walk = (n) => {
    if (!n || typeof n.type !== 'string') return false;
    if (isFn(n)) return false;   // a function declaration is a closure whole; so is a const's function init
    if (n.type === 'Identifier' && n.name === name) return true;
    for (const k of KIDS(n)) { const v = n[k]; if (Array.isArray(v)) { if (v.some(walk)) return true; } else if (v && typeof v === 'object' && walk(v)) return true; }
    return false;
  };
  return walk(stmt);
}

/** world.js judged for the carve: every direct member definition with its verdict. */
export async function judge(src = readFileSync(join(ROOT, WORLD), 'utf8')) {
  const a = await analyze(src);
  const hoisted = hoistedNow();
  const { members, owner } = a.host ? scopeMembers(a) : { members: [], owner: new Map() };
  const written = new Set();
  for (const n of nodes(a.ast)) {
    if (n.type === 'AssignmentExpression') bound(n.left.type === 'MemberExpression' ? null : n.left).forEach((x) => written.add(x));
    else if (n.type === 'UpdateExpression' && n.argument.type === 'Identifier') written.add(n.argument.name);
    else if ((n.type === 'ForInStatement' || n.type === 'ForOfStatement') && n.left.type !== 'VariableDeclaration') bound(n.left).forEach((x) => written.add(x));
  }
  const params = new Set(a.host.fn.params.flatMap((p) => bound(p)));
  const hostNames = new Set([...owner.keys(), ...params]);
  const rows = new Map();
  const cands = new Map(a.cands);
  for (const m of members) {
    const s = m.stmt;
    if (s.type !== 'VariableDeclaration' || s.kind !== 'const' || s.declarations.length !== 1 || s.declarations[0].id.type !== 'Identifier' || !s.declarations[0].init || isFn(s.declarations[0].init)) continue;
    const name = s.declarations[0].id.name;
    if (cands.has(name)) continue;
    const { free, ownThis } = freeNamesOf({ type: 'ArrowFunctionExpression', params: [], body: s.declarations[0].init, expression: true });
    const why = [];
    if (ownThis) why.push('reads this/arguments of its own');
    cands.set(name, { name, kind: 'bag', stmt: s, free, why, hostReads: [...free].filter((x) => hostNames.has(x)), unknown: [...free].filter((x) => !hostNames.has(x) && !a.imports.has(x) && !a.globals.has(x) && !a.moduleNames.has(x)) });
  }
  for (const c of cands.values()) {
    const m = owner.get(c.name);
    const line = c.stmt.loc.start.line;
    const why = [];
    if (c.kind === 'let' || c.kind === 'var') why.push(`a ${c.kind} - re-bindable`);
    if (c.why.some((w) => w.startsWith('reads this'))) why.push('reads this/arguments of its own');
    const wrote = [...m.wrote].filter((x) => (hostNames.has(x) || a.moduleNames.has(x)) && x !== c.name);
    if (wrote.length) why.push(`writes ${wrote.join(', ')}`);
    if (c.unknown.length) why.push(`reads names no scope grants: ${c.unknown.join(', ')}`);
    const deps = [], imports = [], siblings = [], later = [], lets = [], moduleLets = [];
    for (const x of c.free) {
      if (x === c.name) continue;
      if (a.imports.has(x)) { imports.push(x); continue; }
      if (hoisted.has(x) && !a.pure.has(x) && !hostNames.has(x)) { siblings.push(x); continue; }
      if (hostNames.has(x)) {
        if (a.pure.has(x)) { deps.push(x); continue; }   // a pure helper not hoisted yet: handed in like any host name
        const o = owner.get(x);
        if (!o) { if (written.has(x)) lets.push(x); else deps.push(x); continue; }   // a parameter of bootWorld
        if (o.stmt.type === 'FunctionDeclaration') { deps.push(x); continue; }
        if (o.isLet && written.has(x)) { lets.push(x); continue; }
        if (o.from >= line) { later.push(`${x}@${o.from}`); continue; }
        deps.push(x);
        continue;
      }
      if (a.moduleNames.has(x)) { if (written.has(x)) moduleLets.push(x); else deps.push(x); continue; }
      if (a.globals.has(x)) continue;
      why.push(`reads ${x} - no scope grants it`);
    }
    if (lets.length) why.push(`captures a let the host writes: ${lets.join(', ')}`);
    if (moduleLets.length) why.push(`captures a module-scope let: ${moduleLets.join(', ')}`);
    if (later.length) why.push(`captures a const declared after its line: ${later.join(', ')}`);
    const early = [];
    if (c.stmt.type === 'FunctionDeclaration') for (const o of members) { if (o.from >= line) break; if (o.read.has(c.name)) early.push(`${o.names[0] ?? o.stmt.type}@${o.from}${readsDirectly(o.stmt, c.name) ? '!' : ''}`); }
    rows.set(c.name, { name: c.name, kind: c.kind, stmt: c.stmt, line, end: c.stmt.loc.end.line, lines: c.stmt.loc.end.line - line + 1, why, deps: [...new Set(deps)].sort(), imports: [...new Set(imports)].sort(), siblings: [...new Set(siblings)].sort(), later, lets, early, captures: c.hostReads.length });
  }
  return { a, rows, members, owner, hoisted, written };
}
/** hostScope's members, re-read off the analysis (the hoist's analyze keeps them). */
function scopeMembers(a) { return { members: a.members, owner: new Map(a.members.flatMap((m) => m.names.map((n) => [n, m]))) }; }

/** The line range [first, last] (1-based, inclusive) a definition occupies with the comment lines directly above it. */
function rangeOf(lines, stmt) {
  const first = stmt.loc.start.line, last = stmt.loc.end.line;
  if (lines[first - 1].slice(0, stmt.loc.start.column).trim() !== '') throw new Error(`${first}: the definition shares its first line with other code`);
  const tail = lines[last - 1].slice(stmt.loc.end.column);
  if (tail.trim() !== '' && !tail.trimStart().startsWith('//')) throw new Error(`${last}: the definition shares its last line with other code`);
  let from = first;
  for (let i = first - 1; i >= 1; i--) {
    const t = lines[i - 1].trim();
    if (t.startsWith('//') && !BANNER.test(t)) { from = i; continue; }
    if (t.endsWith('*/')) {
      let j = i;
      while (j >= 1 && !lines[j - 1].trim().startsWith('/*')) j--;
      if (j < 1 || BANNER.test(lines.slice(j - 1, i).join('\n'))) break;
      from = j; i = j; continue;
    }
    break;
  }
  return [from, last];
}
function importBlock(bySource) {
  const out = [];
  for (const source of [...bySource.keys()].sort()) {
    const { named, def, ns } = bySource.get(source);
    const parts = [];
    if (def) parts.push(def);
    if (named.size) parts.push(`{ ${[...named].sort().join(', ')} }`);
    if (parts.length) out.push(`import ${parts.join(', ')} from '${source}';`);
    if (ns) out.push(`import * as ${ns} from '${source}';`);
  }
  return out.join('\n');
}

/** The plan for a seam, or the carve when `write`. */
export async function carve(concern, names, { write = false, siteAfter = null, worldPath = join(ROOT, WORLD), dir = join(ROOT, WORLD_DIR) } = {}) {
  if (!/^[a-z][a-zA-Z0-9]*$/.test(concern)) throw new Error(`concern: a camelCase word, not ${concern}`);
  const src = readFileSync(worldPath, 'utf8');
  const j = await judge(src);
  const maker = makerOf(concern);
  const moduleRel = `${WORLD_DIR}/${concern}.js`;
  const modulePath = join(dir, `${concern}.js`);
  if (existsSync(modulePath)) throw new Error(`${moduleRel} exists - one seam, one module`);
  if (j.a.imports.has(maker) || j.a.moduleNames.has(maker) || j.owner.has(maker)) throw new Error(`${maker} already stands in world.js`);
  const refused = [], moves = [];
  const group = new Set(names);
  const first = Math.min(...names.map((n) => j.rows.get(n)?.line ?? Infinity));
  let site = first;   // the call site: the first moved definition's line, or just after the member --site names
  let siteAt = null;
  if (siteAfter) {
    const o = j.owner.get(siteAfter);
    if (!o) return { refused: [[siteAfter, '--site names no member of bootWorld']], moves: [], written: false };
    if (o.stmt.loc.end.line < first) return { refused: [[siteAfter, `--site ${siteAfter}@${o.from} stands above the first moved definition :${first} - no need`]], moves: [], written: false };
    siteAt = o.stmt.loc.end.line;
    site = siteAt + 1;
  }
  for (const name of names) {
    const r = j.rows.get(name);
    if (!r) { refused.push([name, 'not a definition or a const bag among bootWorld\'s direct members']); continue; }
    const why = r.why.filter((w) => !w.startsWith('captures a const declared after'));
    const later = r.later.filter((x) => !group.has(x.split('@')[0]) && Number(x.split('@')[1]) >= site);
    if (later.length) why.push(`captures a const declared after the call site :${site}: ${later.join(', ')}`);
    if (why.length) { refused.push([name, why.join('; ')]); continue; }
    const settled = r.later.map((x) => x.split('@')[0]).filter((x) => !group.has(x) && !r.deps.includes(x));   // declared below the definition, above the site: handed in like any other
    moves.push(settled.length ? { ...r, deps: [...r.deps, ...settled].sort() } : r);
  }
  if (refused.length) return { refused, moves: [], written: false };
  moves.sort((x, y) => x.line - y.line);
  // every dep settled at the SITE, not only at its own definition's line
  for (const r of moves) for (const x of r.deps) { const o = j.owner.get(x); if (o && o.stmt.type !== 'FunctionDeclaration' && o.from >= site && !group.has(x)) refused.push([r.name, `${x}@${o.from} is declared after the seam's call site :${site}`]); }
  // a member between a moved definition's old line and the site that reads it OUTSIDE a closure ran with it bound; it would not now
  for (const m of j.members) { if (m.from < moves[0].line || m.from >= site) continue; for (const r of moves) if (!group.has(m.names[0]) && m.read.has(r.name) && readsDirectly(m.stmt, r.name)) refused.push([r.name, `${m.names[0] ?? m.stmt.type}@${m.from} reads it outside a closure before the call site :${site}`]); }
  if (refused.length) return { refused, moves: [], written: false };
  const lines = src.split('\n');
  const ranges = moves.map((r) => ({ r, range: rangeOf(lines, r.stmt) }));
  for (let i = 1; i < ranges.length; i++) if (ranges[i].range[0] <= ranges[i - 1].range[1]) throw new Error(`overlapping ranges at ${ranges[i].r.name}`);
  const defs = ranges.map(({ r, range: [f, l] }) => ({ name: r.name, from: f, to: l, text: lines.slice(f - 1, l).join('\n'), bytes: Buffer.byteLength(lines.slice(f - 1, l).join('\n'), 'utf8') }));
  const deps = [...new Set(moves.flatMap((r) => r.deps))].filter((x) => !group.has(x)).sort();
  const early = [];
  for (const m of j.members) { if (m.from >= site) break; if (group.has(m.names[0])) continue; for (const r of moves) if (m.read.has(r.name)) early.push(`${r.name} <- ${m.names[0] ?? m.stmt.type}@${m.from}${readsDirectly(m.stmt, r.name) ? '!' : ''}`); }

  const bySource = new Map();
  const want = (source, spec) => { if (!bySource.has(source)) bySource.set(source, { named: new Set(), def: null, ns: null }); const b = bySource.get(source); if (spec.kind === 'ImportDefaultSpecifier') b.def = spec.local; else if (spec.kind === 'ImportNamespaceSpecifier') b.ns = spec.local; else b.named.add(spec.imported === spec.local ? spec.local : `${spec.imported} as ${spec.local}`); };
  for (const r of moves) {
    for (const x of r.imports) { const im = j.a.imports.get(x); want(reroot(im.source), { kind: im.kind, local: x, imported: im.imported }); }
    for (const x of r.siblings) want(`./${posix.basename(j.hoisted.get(x))}`, { kind: 'ImportSpecifier', local: x, imported: x });
  }
  const names2 = moves.map((r) => r.name);
  const imports = importBlock(bySource);
  const moduleText = `${HEADER(concern, maker)}${imports ? `${imports}\n\n` : ''}export function ${maker}({ ${deps.join(', ')} }) {\n${defs.map((d) => d.text).join('\n\n')}\n  return { ${names2.join(', ')} };\n}\n`;

  const siteLine = `  const { ${names2.join(', ')} } = ${maker}({ ${deps.join(', ')} });   // WORLD-CARVE: ${concern}`;
  const gone = new Set();   // original line numbers cut: the ranges, and a double blank each cut leaves folded to one
  for (const d of defs) for (let i = d.from; i <= d.to; i++) gone.add(i);
  for (const d of defs) if (lines[d.from - 2]?.trim() === '' && lines[d.to]?.trim() === '' && !gone.has(d.to + 1)) gone.add(d.to + 1);
  const keptBefore = (n) => { let k = 0; for (let i = 1; i < n; i++) if (!gone.has(i)) k++; return k; };
  const out = lines.filter((_, i) => !gone.has(i + 1));
  out.splice(siteAt ? keptBefore(siteAt + 1) : keptBefore(defs[0].from), 0, siteLine);
  let world = out.join('\n');
  const wast = parseModule(world);
  const spec = ['.', 'world', `${concern}.js`].join('/');
  const line = `import { ${maker} } from '${spec}';   // WORLD-CARVE: ${concern}`;
  const last = wast.body.filter((n) => n.type === 'ImportDeclaration').at(-1);
  const eol = world.indexOf('\n', last.end);
  world = world.slice(0, eol + 1) + line + '\n' + world.slice(eol + 1);
  parseModule(world); parseModule(moduleText);
  for (const d of defs) { if (!moduleText.includes(d.text)) throw new Error(`${d.name}: not byte-identical in the module`); if (world.includes(d.text)) throw new Error(`${d.name}: still in world.js`); }
  if (write) { mkdirSync(dir, { recursive: true }); writeFileSync(modulePath, moduleText); writeFileSync(worldPath, world); }
  return { refused: [], moves: defs, module: moduleRel, maker, deps, imports: [...bySource.keys()], early, site, written: write, worldLines: { before: lines.length, after: world.split('\n').length } };
}

async function main(argv) {
  if (argv[0] === '--candidates' || argv[0] === '--runs') {
    const j = await judge();
    const rows = [...j.rows.values()].sort((x, y) => x.line - y.line);
    const ok = rows.filter((r) => !r.why.length);
    if (argv[0] === '--candidates') {
      console.log(`bootWorld: ${rows.length} function definitions among its direct members; ${ok.length} carvable (${ok.reduce((s, r) => s + r.lines, 0)} lines)`);
      for (const r of ok) console.log(`OK    ${String(r.line).padStart(6)}  ${String(r.lines).padStart(5)}l  ${r.kind.padEnd(8)} ${r.name}  deps ${r.deps.length}${r.deps.length ? `: ${r.deps.slice(0, 10).join(', ')}${r.deps.length > 10 ? ', ...' : ''}` : ''}${r.early.length ? `  EARLY: ${r.early.join(', ')}` : ''}`);
      if (argv.includes('--why')) for (const r of rows.filter((r) => r.why.length)) console.log(`NOT   ${String(r.line).padStart(6)}  ${String(r.lines).padStart(5)}l  ${r.name}: ${r.why.join('; ')}`);
      return 0;
    }
    const min = Number(argv[1]) || 40;
    const byLine = new Map(rows.map((r) => [r.line, r]));
    let run = [];
    const flush = () => { const n = run.reduce((s, r) => s + r.lines, 0); if (run.length && n >= min) console.log(`RUN :${run[0].line}-${run.at(-1).end}  ${n} lines  ${run.length} defs  ${run.map((r) => r.name).join(',')}`); run = []; };
    for (const m of j.members) {
      const r = byLine.get(m.from);
      if (r && !r.why.length && !r.early.some((e) => e.endsWith('!'))) run.push(r);
      else if (m.stmt.type === 'VariableDeclaration' || m.stmt.type === 'FunctionDeclaration' || m.stmt.type === 'ExpressionStatement' || m.stmt.type === 'IfStatement') flush();
    }
    flush();
    return 0;
  }
  const [concern, list] = argv;
  if (!concern || !list || concern.startsWith('--')) { console.error('usage: node tools/world-carve.mjs --candidates [--why] | --runs [N] | <concern> <a,b,c> [--write]'); return 2; }
  const siteArg = argv[argv.indexOf('--site') + 1];
  const r = await carve(concern, list.split(',').map((s) => s.trim()).filter(Boolean), { write: argv.includes('--write'), siteAfter: argv.includes('--site') && siteArg?.startsWith('after:') ? siteArg.slice(6) : null });
  if (r.refused.length) { for (const [n, why] of r.refused) console.error(`REFUSED ${n}: ${why}`); return 1; }
  for (const d of r.moves) console.log(`${r.written ? 'MOVED' : 'would move'} ${d.name}  world.js:${d.from}-${d.to}  ${d.bytes}b -> ${r.module}`);
  console.log(`${r.module}: ${r.maker}({ ${r.deps.join(', ')} }) at world.js:${r.site}; imports ${r.imports.join(', ') || '-'}; world.js ${r.worldLines.before} -> ${r.worldLines.after} lines${r.written ? '' : ' (nothing written)'}`);
  if (r.early.length) console.log(`EARLY READS (a member above the call site reads a moved name; '!' = outside a closure, so it ran with the name bound): ${r.early.join('; ')}`);
  return 0;
}

if (isMain(import.meta.url)) process.exitCode = await main(process.argv.slice(2));
