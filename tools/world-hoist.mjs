// THE WORLD HOIST - pure helpers of bootWorld (src/scenes/world.js) moved, byte for byte, into src/scenes/world/<concern>.js
// (WORLD.JS TIDY step 2, 2026-11-24).
//
//   node tools/world-hoist.mjs --candidates                  every direct member of bootWorld this tool finds pure, with why not for the rest
//   node tools/world-hoist.mjs <concern> <a,b,c>             the plan: what moves, what is refused and why - nothing written
//   node tools/world-hoist.mjs <concern> <a,b,c> --write     the move: the module appended (or made), world.js's definitions cut, one import line
//   ... --world <file> --dir <folder>                           the same move over a copy of world.js and a module folder elsewhere - how the
//                                                              per-concern commits are replayed from HEAD's world.js, staged by git plumbing
//
// PURE is this tool's own finding, never a list's: a direct member of bootWorld's body that is a function declaration or
// a `const` whose init is a function, whose every free name is an import of world.js (re-rooted into the module), a global
// the src lint block or the language grants, or another pure helper (in the group, or hoisted already); that reads no
// `this`, `arguments`, `new.target` or `super` of its own; that nothing in world.js writes; declared once in bootWorld and
// not again at world.js's module scope (the import would collide). A function declaration stays hoisted (an import
// binding is); a `const` arrow read above its line threw before and throws now - nothing moves that changes what runs.
// A definition goes with the comment lines directly above it (no blank line between, never a banner), so a pin that
// quotes the comment and the head together finds them contiguous in the family (test/worldFamily.mjs). Reversible: each
// concern is one commit; `git revert` puts the bytes back where they were.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'acorn';
import { isMain } from './lib/isMain.mjs';
import { findHostFunction, scopeOf } from './hostScope.mjs';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
export const WORLD = 'src/scenes/world.js';
export const WORLD_DIR = 'src/scenes/world';
const HEADER = (concern) => `// WORLD-HOIST: pure helpers hoisted verbatim out of src/scenes/world.js's bootWorld - ${concern} (tools/world-hoist.mjs, WORLD.JS TIDY 2).\n// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).\n`;
const BANNER = /[=#*\-]{4,}|\bSECTION\b/;

const BUILTINS = new Set(('Object Function Array Number parseFloat parseInt Infinity NaN undefined Boolean String Symbol Date Promise RegExp Error AggregateError EvalError RangeError ReferenceError SyntaxError TypeError URIError globalThis JSON Math Intl ArrayBuffer SharedArrayBuffer Atomics Uint8Array Int8Array Uint16Array Int16Array Uint32Array Int32Array Float32Array Float64Array Uint8ClampedArray BigUint64Array BigInt64Array DataView Map BigInt Set WeakMap WeakSet Proxy Reflect FinalizationRegistry WeakRef Iterator decodeURI decodeURIComponent encodeURI encodeURIComponent escape unescape isFinite isNaN').split(' '));

/** The globals the src lint block grants (eslint.config.js's own list, so lint and this tool read the same names). */
async function lintGlobals() {
  const cfg = (await import(new URL('../eslint.config.js', import.meta.url).href)).default;
  const block = cfg.find((b) => Array.isArray(b.files) && b.files.includes('src/**/*.js') && b.languageOptions?.globals);
  return new Set(Object.keys(block?.languageOptions?.globals ?? {}));
}

export const parseModule = (src) => parse(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true, allowHashBang: true });
const KIDS = (n) => Object.keys(n).filter((k) => k !== 'loc' && k !== 'start' && k !== 'end' && k !== 'type');
function* nodes(n) {
  if (!n || typeof n.type !== 'string') return;
  yield n;
  for (const k of KIDS(n)) { const v = n[k]; if (Array.isArray(v)) { for (const c of v) yield* nodes(c); } else if (v && typeof v === 'object') yield* nodes(v); }
}

/** The names a pattern binds. */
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

/** The `var`s declared anywhere under a statement list short of a nested function. */
function varsOf(stmts, out = []) {
  const walk = (n) => {
    if (!n || typeof n.type !== 'string' || isFn(n)) return;
    if (n.type === 'VariableDeclaration' && n.kind === 'var') for (const d of n.declarations) bound(d.id, out);
    for (const k of KIDS(n)) { const v = n[k]; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') walk(v); }
  };
  for (const s of stmts) walk(s);
  return out;
}
/** The lexical names a statement list declares directly (let, const, class, function). */
function lexicalOf(stmts, out = []) {
  for (const s of stmts) {
    if (s.type === 'VariableDeclaration' && s.kind !== 'var') for (const d of s.declarations) bound(d.id, out);
    else if ((s.type === 'FunctionDeclaration' || s.type === 'ClassDeclaration') && s.id) out.push(s.id.name);
  }
  return out;
}

/** The free names of a function (the ones no scope of its own binds) and whether it reads a `this`, `arguments`,
 *  `new.target` or `super` of its own (a nested non-arrow function's are that function's). Scope-aware: a name bound
 *  in an inner block and read outside it is free, as the language reads it. */
export function freeNamesOf(fn) {
  const free = new Set();
  let ownThis = false;
  const has = (scope, name) => { for (let s = scope; s; s = s.parent) if (s.names.has(name)) return true; return false; };
  const push = (parent, names) => ({ names: new Set(names), parent });
  const expr = (n, scope, depth) => {
    if (!n || typeof n.type !== 'string') return;
    switch (n.type) {
      case 'Identifier': if (n.name === 'arguments' && depth === 0 && !has(scope, 'arguments')) ownThis = true; else if (!has(scope, n.name)) free.add(n.name); return;
      case 'ThisExpression': case 'Super': if (depth === 0) ownThis = true; return;
      case 'MetaProperty': if (n.meta.name === 'new' && depth === 0) ownThis = true; return;
      case 'MemberExpression': expr(n.object, scope, depth); if (n.computed) expr(n.property, scope, depth); return;
      case 'Property': if (n.computed) expr(n.key, scope, depth); expr(n.value, scope, depth); return;
      case 'MethodDefinition': case 'PropertyDefinition': if (n.computed) expr(n.key, scope, depth); if (n.value) expr(n.value, scope, depth); return;
      case 'LabeledStatement': stmt(n.body, scope, depth); return;
      case 'BreakStatement': case 'ContinueStatement': return;
      case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression': fnBody(n, scope, depth); return;
      case 'ClassDeclaration': case 'ClassExpression': {
        const s = push(scope, n.type === 'ClassExpression' && n.id ? [n.id.name] : []);
        if (n.superClass) expr(n.superClass, s, depth);
        for (const m of n.body.body) expr(m, s, depth);
        return;
      }
      case 'VariableDeclaration': for (const d of n.declarations) { pattern(d.id, scope, depth); if (d.init) expr(d.init, scope, depth); } return;
      case 'BlockStatement': block(n.body, scope, depth); return;
      case 'SwitchStatement': { expr(n.discriminant, scope, depth); const s = push(scope, lexicalOf(n.cases.flatMap((c) => c.consequent))); for (const c of n.cases) { if (c.test) expr(c.test, s, depth); for (const st of c.consequent) stmt(st, s, depth); } return; }
      case 'ForStatement': { const s = push(scope, n.init?.type === 'VariableDeclaration' && n.init.kind !== 'var' ? n.init.declarations.flatMap((d) => bound(d.id)) : []); if (n.init) expr(n.init, s, depth); if (n.test) expr(n.test, s, depth); if (n.update) expr(n.update, s, depth); stmt(n.body, s, depth); return; }
      case 'ForInStatement': case 'ForOfStatement': { const s = push(scope, n.left.type === 'VariableDeclaration' && n.left.kind !== 'var' ? n.left.declarations.flatMap((d) => bound(d.id)) : []); if (n.left.type === 'VariableDeclaration') expr(n.left, s, depth); else pattern(n.left, s, depth); expr(n.right, s, depth); stmt(n.body, s, depth); return; }
      case 'CatchClause': { const s = push(scope, n.param ? bound(n.param) : []); if (n.param) pattern(n.param, s, depth); block(n.body.body, s, depth); return; }
      case 'AssignmentExpression': if (n.left.type === 'Identifier' || n.left.type === 'MemberExpression') expr(n.left, scope, depth); else pattern(n.left, scope, depth); expr(n.right, scope, depth); return;
      case 'TemplateLiteral': for (const e of n.expressions) expr(e, scope, depth); return;
      case 'TaggedTemplateExpression': expr(n.tag, scope, depth); expr(n.quasi, scope, depth); return;
      default: for (const k of KIDS(n)) { const v = n[k]; if (Array.isArray(v)) v.forEach((c) => expr(c, scope, depth)); else if (v && typeof v === 'object') expr(v, scope, depth); }
    }
  };
  /** A pattern in a BINDING or ASSIGNMENT position: its names are not reads; its defaults and computed keys are. */
  const pattern = (p, scope, depth) => {
    if (!p) return;
    if (p.type === 'Identifier') { if (!has(scope, p.name)) free.add(p.name); return; }   // an assignment target that is not bound here is a free name too
    if (p.type === 'ObjectPattern') for (const q of p.properties) { if (q.type === 'RestElement') pattern(q.argument, scope, depth); else { if (q.computed) expr(q.key, scope, depth); pattern(q.value, scope, depth); } }
    else if (p.type === 'ArrayPattern') for (const q of p.elements) pattern(q, scope, depth);
    else if (p.type === 'RestElement') pattern(p.argument, scope, depth);
    else if (p.type === 'AssignmentPattern') { pattern(p.left, scope, depth); expr(p.right, scope, depth); }
    else if (p.type === 'MemberExpression') expr(p, scope, depth);
  };
  const stmt = expr;
  const block = (stmts, scope, depth) => { const s = push(scope, lexicalOf(stmts)); for (const st of stmts) stmt(st, s, depth); };
  const fnBody = (f, scope, depth) => {
    const inner = f.type === 'ArrowFunctionExpression' ? depth : depth + 1;
    const names = f.params.flatMap((p) => bound(p));
    if (f.type === 'FunctionExpression' && f.id) names.push(f.id.name);
    if (f.body.type === 'BlockStatement') { names.push(...varsOf(f.body.body), ...lexicalOf(f.body.body)); }
    const s = push(scope, names);
    for (const p of f.params) pattern(p, s, inner);
    if (f.body.type === 'BlockStatement') for (const st of f.body.body) stmt(st, s, inner); else expr(f.body, s, inner);
  };
  // the candidate's own scope starts empty but for its own name (a declaration may recurse by it)
  const top = push(null, fn.id ? [fn.id.name] : []);
  const inner = fn.type === 'ArrowFunctionExpression' ? -1 : 0;
  const names = fn.params.flatMap((p) => bound(p));
  if (fn.body.type === 'BlockStatement') names.push(...varsOf(fn.body.body), ...lexicalOf(fn.body.body));
  const s = push(top, names);
  for (const p of fn.params) pattern(p, s, inner < 0 ? 0 : inner);
  if (fn.body.type === 'BlockStatement') for (const st of fn.body.body) stmt(st, s, 0); else expr(fn.body, s, 0);
  return { free, ownThis };
}

/** world.js read and judged: every direct member of bootWorld that defines a function, pure or with its reasons. */
export async function analyze(src = readFileSync(join(ROOT, WORLD), 'utf8')) {
  const ast = parseModule(src);
  const host = findHostFunction(ast, 'bootWorld');
  if (!host) throw new Error('world.js no longer declares bootWorld');
  const { members, owner } = scopeOf(host);
  const globals = new Set([...BUILTINS, ...(await lintGlobals())]);
  const imports = new Map();   // local name -> { source, imported, kind }
  const moduleNames = new Set();
  for (const n of ast.body) {
    if (n.type === 'ImportDeclaration') for (const s of n.specifiers) imports.set(s.local.name, { source: n.source.value, imported: s.type === 'ImportSpecifier' ? s.imported.name : null, kind: s.type });
    const d = n.type === 'ExportNamedDeclaration' ? n.declaration : n;
    if (!d) continue;
    if ((d.type === 'FunctionDeclaration' || d.type === 'ClassDeclaration') && d.id) moduleNames.add(d.id.name);
    if (d.type === 'VariableDeclaration') for (const v of d.declarations) bound(v.id).forEach((x) => moduleNames.add(x));
  }
  const written = new Set();
  for (const n of nodes(ast)) {
    if (n.type === 'AssignmentExpression') bound(n.left.type === 'Identifier' ? n.left : n.left.type === 'MemberExpression' ? null : n.left).forEach((x) => written.add(x));
    else if (n.type === 'UpdateExpression' && n.argument.type === 'Identifier') written.add(n.argument.name);
    else if ((n.type === 'ForInStatement' || n.type === 'ForOfStatement') && n.left.type !== 'VariableDeclaration') bound(n.left).forEach((x) => written.add(x));
  }
  const declaredTwice = new Set();
  const seen = new Set();
  for (const m of members) for (const nm of m.names) { if (seen.has(nm)) declaredTwice.add(nm); seen.add(nm); }
  const hostNames = new Set([...owner.keys(), ...host.fn.params.flatMap((p) => bound(p))]);

  const cands = new Map();
  for (const m of members) {
    const s = m.stmt;
    let fn = null, name = null, kind = null;
    if (s.type === 'FunctionDeclaration' && s.id) { fn = s; name = s.id.name; kind = 'function'; }
    else if (s.type === 'VariableDeclaration' && s.declarations.length === 1 && s.declarations[0].id.type === 'Identifier' && s.declarations[0].init && isFn(s.declarations[0].init)) { fn = s.declarations[0].init; name = s.declarations[0].id.name; kind = s.kind; }
    if (!fn) continue;
    const { free, ownThis } = freeNamesOf(fn);
    const why = [];
    if (ownThis) why.push('reads this/arguments/new.target/super of its own');
    if (kind === 'let' || kind === 'var') why.push(`a ${kind} - re-bindable`);
    if (written.has(name)) why.push('world.js writes the name');
    if (declaredTwice.has(name)) why.push('declared twice in bootWorld');
    if (moduleNames.has(name) || imports.has(name)) why.push('the name stands at module scope too - the import would collide');
    cands.set(name, { name, kind, stmt: s, fn, free, why, hostReads: [...free].filter((x) => hostNames.has(x)), unknown: [...free].filter((x) => !hostNames.has(x) && !imports.has(x) && !globals.has(x) && !moduleNames.has(x)), moduleReads: [...free].filter((x) => moduleNames.has(x) && !hostNames.has(x)) });
  }
  // the fixpoint: pure when every host name it reads is itself pure
  const pure = new Set([...cands.values()].filter((c) => !c.why.length && !c.unknown.length && !c.moduleReads.length).map((c) => c.name));
  for (let changed = true; changed;) {
    changed = false;
    for (const name of pure) { const c = cands.get(name); if (c.hostReads.some((x) => !pure.has(x))) { pure.delete(name); changed = true; } }
  }
  for (const c of cands.values()) {
    if (pure.has(c.name)) continue;
    if (c.unknown.length) c.why.push(`reads names no scope grants: ${c.unknown.join(', ')}`);
    if (c.moduleReads.length) c.why.push(`reads world.js module-scope: ${c.moduleReads.join(', ')}`);
    const captured = c.hostReads.filter((x) => !pure.has(x));
    if (captured.length) c.why.push(`captures ${captured.length}: ${captured.slice(0, 8).join(', ')}${captured.length > 8 ? ', ...' : ''}`);
  }
  return { src, ast, host, members, cands, pure, imports, moduleNames, globals, hostNames };
}

/** The hoisted modules' exports today: name -> module file (repo-relative). */
export function hoistedNow(dir = join(ROOT, WORLD_DIR)) {
  const out = new Map();
  if (!existsSync(dir)) return out;
  for (const n of readdirSyncSafe(dir)) {
    const rel = `${WORLD_DIR}/${n}`;
    const ast = parseModule(readFileSync(join(dir, n), 'utf8'));
    for (const s of ast.body) if (s.type === 'ExportNamedDeclaration') { for (const sp of s.specifiers) out.set(sp.exported.name, rel); if (s.declaration?.id) out.set(s.declaration.id.name, rel); }
  }
  return out;
}
import { readdirSync } from 'node:fs';
const readdirSyncSafe = (dir) => readdirSync(dir).filter((n) => n.endsWith('.js')).sort();

/** The line range [first, last] (1-based, inclusive) a definition occupies with the comment lines directly above it. */
function rangeOf(lines, stmt) {
  const first = stmt.loc.start.line, last = stmt.loc.end.line;
  const headLine = lines[first - 1];
  if (headLine.slice(0, stmt.loc.start.column).trim() !== '') throw new Error(`${first}: the definition shares its first line with other code`);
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

/** A world.js import source, re-rooted for a module under src/scenes/world/. */
export const reroot = (source) => (source.startsWith('.') ? (() => { const r = posix.relative(WORLD_DIR, posix.join('src/scenes', source)); return r.startsWith('.') ? r : `./${r}`; })() : source);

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

/** The plan for a group, or the move when `write`. */
export async function hoist(concern, names, { write = false, worldPath = join(ROOT, WORLD), dir = join(ROOT, WORLD_DIR) } = {}) {
  if (!/^[a-z][a-zA-Z0-9]*$/.test(concern)) throw new Error(`concern: a camelCase word, not ${concern}`);
  const a = await analyze(readFileSync(worldPath, 'utf8'));
  const hoisted = hoistedNow(dir);
  const moduleRel = `${WORLD_DIR}/${concern}.js`;
  const modulePath = join(dir, `${concern}.js`);
  const refused = [], moves = [];
  for (const name of names) {
    const c = a.cands.get(name);
    if (!c) { refused.push([name, 'not a function definition among bootWorld\'s direct members']); continue; }
    if (!a.pure.has(name)) { refused.push([name, c.why.join('; ')]); continue; }
    const needs = c.hostReads.filter((x) => !names.includes(x) && !hoisted.has(x));
    if (needs.length) { refused.push([name, `reads pure helpers not in the group nor hoisted yet: ${needs.join(', ')}`]); continue; }
    if (hoisted.has(name)) { refused.push([name, `already hoisted into ${hoisted.get(name)}`]); continue; }
    moves.push(c);
  }
  if (refused.length) return { refused, moves: [], written: false };
  const lines = a.src.split('\n');
  const ranges = moves.map((c) => ({ c, range: rangeOf(lines, c.stmt) }));
  ranges.sort((x, y) => x.range[0] - y.range[0]);
  for (let i = 1; i < ranges.length; i++) if (ranges[i].range[0] <= ranges[i - 1].range[1]) throw new Error(`overlapping ranges at ${ranges[i].c.name}`);
  const defs = ranges.map(({ c, range: [f, l] }) => ({ name: c.name, from: f, to: l, text: lines.slice(f - 1, l).join('\n'), bytes: Buffer.byteLength(lines.slice(f - 1, l).join('\n'), 'utf8') }));

  // the module: header, imports (world.js's re-rooted, the other hoisted modules', merged with what the module has), the definitions, the export list
  const bySource = new Map();
  const want = (source, spec) => { if (!bySource.has(source)) bySource.set(source, { named: new Set(), def: null, ns: null }); const b = bySource.get(source); if (spec.kind === 'ImportDefaultSpecifier') b.def = spec.local; else if (spec.kind === 'ImportNamespaceSpecifier') b.ns = spec.local; else b.named.add(spec.imported === spec.local ? spec.local : `${spec.imported} as ${spec.local}`); };
  let head = HEADER(concern), oldDefs = '', oldExports = [];
  if (existsSync(modulePath)) {
    const text = readFileSync(modulePath, 'utf8');
    const ast = parseModule(text);
    const imps = ast.body.filter((n) => n.type === 'ImportDeclaration');
    const exp = ast.body.find((n) => n.type === 'ExportNamedDeclaration' && !n.declaration);
    if (!imps.length || !exp) throw new Error(`${moduleRel}: not a module this tool wrote (imports + an export list)`);
    for (const n of imps) for (const s of n.specifiers) want(n.source.value, { kind: s.type, local: s.local.name, imported: s.type === 'ImportSpecifier' ? s.imported.name : null });
    head = text.slice(0, imps[0].start);
    oldDefs = text.slice(imps[imps.length - 1].end, exp.start).replace(/^\n+/, '').replace(/\n+$/, '');
    oldExports = exp.specifiers.map((s) => s.exported.name);
  }
  for (const c of moves) for (const x of c.free) {
    if (a.imports.has(x)) { const im = a.imports.get(x); want(reroot(im.source), { kind: im.kind, local: x, imported: im.imported }); }
    else if (hoisted.has(x) && hoisted.get(x) !== moduleRel) want(`./${posix.basename(hoisted.get(x))}`, { kind: 'ImportSpecifier', local: x, imported: x });
  }
  const exportsNow = [...oldExports, ...defs.map((d) => d.name)];
  const moduleText = `${head}${importBlock(bySource)}\n\n${[oldDefs, ...defs.map((d) => d.text)].filter(Boolean).join('\n\n')}\n\nexport { ${exportsNow.join(', ')} };\n`;

  // world.js: the ranges cut (bottom first), a double blank folded, one import line merged or added after the last import
  const out = lines.slice();
  for (const d of [...defs].sort((x, y) => y.from - x.from)) {
    out.splice(d.from - 1, d.to - d.from + 1);
    if (out[d.from - 2]?.trim() === '' && out[d.from - 1]?.trim() === '') out.splice(d.from - 1, 1);
  }
  let world = out.join('\n');
  const wast = parseModule(world);
  const spec = ['.', 'world', `${concern}.js`].join('/');   // built, not spelled: TIDY2 reads a spelled relative import as one to resolve
  const have = wast.body.find((n) => n.type === 'ImportDeclaration' && n.source.value === spec);
  const line = `import { ${exportsNow.join(', ')} } from '${spec}';   // WORLD-HOIST: ${concern}`;
  if (have) { const eol = world.indexOf('\n', have.end); world = world.slice(0, have.start) + line + world.slice(eol < 0 ? world.length : eol); }
  else { const last = wast.body.filter((n) => n.type === 'ImportDeclaration').at(-1); const eol = world.indexOf('\n', last.end); world = world.slice(0, eol + 1) + line + '\n' + world.slice(eol + 1); }

  // proof before any write: both parse, every moved definition sits in the module byte for byte and in world.js no more
  parseModule(world); parseModule(moduleText);
  for (const d of defs) { if (!moduleText.includes(d.text)) throw new Error(`${d.name}: not byte-identical in the module`); if (world.includes(d.text)) throw new Error(`${d.name}: still in world.js`); }
  if (write) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(modulePath, moduleText);
    writeFileSync(worldPath, world);
  }
  return { refused: [], moves: defs, module: moduleRel, imports: [...bySource.keys()], written: write, worldLines: { before: lines.length, after: world.split('\n').length } };
}

async function main(argv) {
  if (argv[0] === '--candidates') {
    const a = await analyze();
    const hoisted = hoistedNow();
    const rows = [...a.cands.values()];
    console.log(`bootWorld: ${rows.length} function definitions among its direct members; ${a.pure.size} pure; ${hoisted.size} hoisted already`);
    for (const c of rows.filter((c) => a.pure.has(c.name)).sort((x, y) => x.stmt.loc.start.line - y.stmt.loc.start.line)) {
      const deps = c.hostReads.filter((x) => a.pure.has(x));
      console.log(`PURE  ${String(c.stmt.loc.start.line).padStart(6)}  ${String(c.stmt.end - c.stmt.start).padStart(6)}b  ${c.kind.padEnd(8)} ${c.name}${hoisted.has(c.name) ? `  [hoisted: ${hoisted.get(c.name)}]` : ''}${deps.length ? `  calls: ${deps.join(', ')}` : ''}${[...c.free].filter((x) => a.imports.has(x)).length ? `  imports: ${[...c.free].filter((x) => a.imports.has(x)).join(', ')}` : ''}`);
    }
    if (argv.includes('--why')) for (const c of rows.filter((c) => !a.pure.has(c.name)).sort((x, y) => x.stmt.loc.start.line - y.stmt.loc.start.line)) console.log(`NOT   ${String(c.stmt.loc.start.line).padStart(6)}  ${c.name}: ${c.why.join('; ')}`);
    return 0;
  }
  const [concern, list] = argv;
  const opt = (k) => { const i = argv.indexOf(k); return i > 0 ? argv[i + 1] : undefined; };
  if (!concern || !list || concern.startsWith('--')) { console.error('usage: node tools/world-hoist.mjs --candidates [--why] | <concern> <a,b,c> [--write] [--world <file> --dir <folder>]'); return 2; }
  const r = await hoist(concern, list.split(',').map((s) => s.trim()).filter(Boolean), { write: argv.includes('--write'), ...(opt('--world') ? { worldPath: opt('--world') } : {}), ...(opt('--dir') ? { dir: opt('--dir') } : {}) });
  if (r.refused.length) { for (const [n, why] of r.refused) console.error(`REFUSED ${n}: ${why}`); return 1; }
  for (const d of r.moves) console.log(`${r.written ? 'MOVED' : 'would move'} ${d.name}  world.js:${d.from}-${d.to}  ${d.bytes}b -> ${r.module}`);
  console.log(`${r.module}: imports ${r.imports.join(', ') || '-'}; world.js ${r.worldLines.before} -> ${r.worldLines.after} lines${r.written ? '' : ' (nothing written)'}`);
  return 0;
}

if (isMain(import.meta.url)) process.exitCode = await main(process.argv.slice(2));
