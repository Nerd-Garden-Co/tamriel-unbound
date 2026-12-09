#!/usr/bin/env node
// QV4 (DIRECTIVE 27): THE HARNESS'S STORYLINE MODE - a whole line walked step by step in order through QV0's online
// walk (tools/questOnlineValidate.mjs validateQuest: A owns, B in the party, a relog mid-step), each step's REWARDS
// asserted on both copies (the rewards layer's settlement record: the outcome, the piece, the standing, the coin;
// qlRewardLayer.js), the line's OFFERS reachable (the runner's board / giver rows and its courier, qlLineRunner.js) and
// the line's own walk (a step ended well starts the next). The storyline packs on disk (vendor/*/Questlines/<line>/ and
// src/systems/questlines/quests/<line>/) are installed into the registry as scenes/quest/questData.js installs them,
// so a drop-in line is run as the shipped fourteen are.
//
//   ARENA2_PATH=<arena2> node tools/questOnlineValidate.mjs --storyline <lineId|all|vendor/<pack>/Questlines/<line>> [--out <dir>]
//   ARENA2_PATH=<arena2> node tools/questStorylineValidate.mjs <lineId|all|folder>...
import { readFileSync, readdirSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadCorpus, openRig, haveArena2, validateQuest, makeClient } from './questOnlineValidate.mjs';
import { installStorylineFolder, installedStorylines, storylineProblems } from '../src/systems/questlines/qlRegistry.js';
import { allLines, lineById, unmetNeeds, breachNeedHolds } from '../src/systems/questlines/qlLines.js';
import { liftHeldFeaturesForTest } from '../src/systems/heldFeatures.js';   // DAGON-Q: `--lift` walks a held step (the Oblivion Tear's breach)
import { offersOfLine, createLineRunner } from '../src/systems/questlines/qlLineRunner.js';
import { giverOfferStep } from '../src/systems/questlines/qlOffers.js';   // QV6: the giver's door walked
import { questlineRows } from '../src/ui/questlines/qlJournal.js';
import { qlStepClaimed } from '../src/net/questlineClaims.js';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const rd = (p) => readFileSync(p, 'utf8').replace(/^﻿/, '');

/** Every storyline folder on disk, in the loader's order: `{ vendor, source, dir }`. */
export function storylineFolders(root = ROOT) {
  const out = [];
  const shipped = join(root, 'src/systems/questlines/quests');
  if (existsSync(shipped)) for (const d of readdirSync(shipped).sort()) if (statSync(join(shipped, d)).isDirectory()) out.push({ vendor: null, source: `src/systems/questlines/quests/${d}`, dir: join(shipped, d) });
  const vendor = join(root, 'vendor');
  if (existsSync(vendor)) for (const v of readdirSync(vendor).sort()) {
    const q = join(vendor, v, 'Questlines');
    if (!existsSync(q) || !statSync(q).isDirectory()) continue;
    for (const d of readdirSync(q).sort()) if (statSync(join(q, d)).isDirectory()) out.push({ vendor: v, source: `vendor/${v}/Questlines/${d}`, dir: join(q, d) });
  }
  return out;
}

/** A folder's files as the loader hands them to the registry. */
export const folderFiles = (dir) => Object.fromEntries(readdirSync(dir).filter((f) => f === 'line.json' || /\.txt$/i.test(f)).map((f) => [f, rd(join(dir, f))]));

/** The packs installed into the registry and their scripts into the corpus (pack `storyline:<vendor>`). Answers the results. */
export function installPacks(corpus, folders = storylineFolders()) {
  const out = [];
  for (const f of folders) {
    const r = installStorylineFolder(folderFiles(f.dir), { source: f.source, taken: (q) => corpus.quests.has(q) });
    for (const [name, text] of Object.entries(r.scripts)) corpus.quests.set(name, { pack: `storyline:${f.vendor ?? 'shipped'}`, lines: text.split(/\r?\n/) });
    out.push({ ...f, ok: r.ok, id: r.id, problems: r.problems });
  }
  return out;
}

/** The probe a line opens under: its own level, online, a registered account, every need held - but `breach` as the
 *  hold stands (DAGON-Q: a step past it is not walked; `--lift` lifts the hold for the run). */
const openProbe = (line) => ({ level: () => Math.max(1, line.opens.level ?? 1), online: () => true, registered: () => true, need: (n) => n !== 'breach' || breachNeedHolds(), lineDone: (id) => id === line.opens.after });

/** THE OFFERS REACHABLE: a fresh client's runner answers the line at each of its posts, takes it (its first step live), and
 *  a courier's letter comes due. Pure of the walk. */
export function validateOffers(rig, corpus, line) {
  const c = makeClient(rig, corpus, 'acctO');
  const probe = openProbe(line);
  const runner = createLineRunner(c.machine, { probe, nowSeconds: () => c.state.now, rolls: () => 0 });
  const offers = offersOfLine(line);
  const out = { offers: offers.map((o) => o.kind + (o.at ? `:${o.at}` : '')), reachable: [], unreachable: [], taken: false, courier: null, giver: null, row: null };
  for (const o of offers) {
    const post = o.kind === 'board' ? 'board' : o.kind === 'giver' ? o.at : null;
    if (post == null) continue;
    (runner.offersAt(post).some((x) => x.line.id === line.id) ? out.reachable : out.unreachable).push(`${o.kind}${o.at ? ':' + o.at : ''}`);
    // QV6: the giver's door walked on a second fresh client - No past every line reaches DFU's pick, Yes on this line takes it
    if (o.kind === 'giver') {
      const c2 = makeClient(rig, corpus, 'acctG');
      const r2 = createLineRunner(c2.machine, { probe, nowSeconds: () => c2.state.now, rolls: () => 0 });
      const fallback = () => ({ kind: 'fail' });
      let step = giverOfferStep(r2, post, { fallback }), seen = 0, hit = false;
      while (step?.kind === 'lineOffer' && seen++ < 64) { if (step.line === line.id) hit = true; step = step.respond(false); }
      const yes = giverOfferStep(r2, post, { fallback });
      let walk = yes; while (walk?.kind === 'lineOffer' && walk.line !== line.id) walk = walk.respond(false);
      const took = walk?.kind === 'lineOffer' ? walk.respond(true) : null;
      out.giver = { at: post, offered: hit, fallsThrough: step?.kind === 'fail', taken: took?.kind === 'lineTaken' && r2.status(line) === 'running', rows: walk?.kind === 'lineOffer' ? walk.rows : null };
      if (!hit || !out.giver.fallsThrough || !out.giver.taken) out.unreachable.push(`giver-door:${post}`);
    }
  }
  out.row = questlineRows({ runner, probe, machine: c.machine }).find((r) => r.id === line.id)?.status ?? null;
  const courier = offers.find((o) => o.kind === 'courier');
  if (courier) {
    runner.advance();
    c.state.now += 3600 * (courier.delay[1] + 1);
    out.courier = runner.advance() === 1 && !!c.machine.quests.size ? 'came' : 'late';
    (out.courier === 'came' ? out.reachable : out.unreachable).push('courier');
    out.taken = true;
  } else {
    out.taken = !!runner.take(line.id) && runner.status(line) === 'running';
  }
  return out;
}

/** One line, every step in order; answers `{ id, steps, pass, offers, rewards }`. */
export function validateStoryline(rig, corpus, lineId, { log = () => {} } = {}) {
  const line = lineById(lineId);
  if (!line) return { id: lineId, pass: false, error: 'no such line', steps: [], offers: null, rewards: { a: 0, b: 0, same: 0 } };
  const out = { id: line.id, pass: true, error: null, steps: [], offers: null, rewards: { a: 0, b: 0, same: 0, pieces: 0, standing: 0, owed: 0 } };
  for (const [i, step] of line.steps.entries()) {
    // DAGON-Q: a step whose needs do not hold is where the line waits (the runner never starts it) - the walk ends there, a pass
    const unmet = unmetNeeds(line, i, openProbe(line));
    if (unmet.length) { out.waiting = { index: i, quest: step.quest, needs: unmet }; out.steps.push({ index: i, quest: step.quest, result: 'waiting', needs: unmet }); log(`  wait ${step.quest.padEnd(10)} needs ${unmet.join(' ')} - the line waits here`); break; }
    let la = null, lb = null;
    const row = validateQuest(rig, corpus, step.quest, { onClients: (a, b) => { la = a.questlines; lb = b.questlines; } });
    const ra = la?.rewards.records.find((r) => r.questName === step.quest) ?? null;
    const rb = lb?.rewards.records.find((r) => r.questName === step.quest) ?? null;
    const sr = { index: i, quest: step.quest, result: row.result, success: row.success, failingStep: row.failingStep, error: row.error, shared: row.online.shared, bSynced: row.online.bSynced,
      outcomeA: row.questline?.outcomeA ?? null, outcomeB: row.questline?.outcomeB ?? null, rewardA: ra, rewardB: rb, claims: row.questline?.claims ?? [], owedA: la?.rewards.owed.length ?? 0 };
    const claimed = qlStepClaimed(line.id, i);
    const ok = row.result === 'pass' && row.success === true && row.online.shared === 'ok' && row.online.bSynced === true && !!ra && !!rb && ra.outcome === rb.outcome
      && (!claimed || sr.claims.some((c) => c.endsWith(':end') || c.includes(':end:')));
    if (!ok) { out.pass = false; out.error ??= `${step.quest}: ${row.failingStep ?? (!ra ? 'A paid nothing' : !rb ? 'B paid nothing' : ra.outcome !== rb.outcome ? 'outcomes differ' : 'the end claim missing')} ${row.error ?? ''}`.trim(); }
    if (ra) out.rewards.a++; if (rb) out.rewards.b++; if (ra && rb && ra.outcome === rb.outcome) out.rewards.same++;
    if (ra?.piece) out.rewards.pieces++; if (ra?.standing.length) out.rewards.standing++; out.rewards.owed += sr.owedA;
    out.steps.push(sr);
    log(`  ${ok ? 'pass' : 'FAIL'} ${step.quest.padEnd(10)} ${row.result} ${row.questline?.outcomeA ?? '-'}/${row.questline?.outcomeB ?? '-'} piece:${ra?.piece?.kind ?? '-'} standing:${ra?.standing.length ?? 0} gold+${ra?.gold ?? 0} owed:${sr.owedA} ${row.error ?? ''}`);
  }
  out.offers = validateOffers(rig, corpus, line);
  if (out.offers.unreachable.length || !out.offers.taken) { out.pass = false; out.error ??= `offers unreachable: ${out.offers.unreachable.join(', ') || 'not taken'}`; }
  return out;
}

/** The report, one table. */
export function storylineMarkdown(results, meta) {
  const lines = [`# Storyline online validation (QV4) - ${meta.date}`, '', `Clone HEAD ${meta.head}; ${results.length} lines, ${results.reduce((n, r) => n + r.steps.length, 0)} steps; pass ${results.filter((r) => r.pass).length} / fail ${results.filter((r) => !r.pass).length}.`, ''];
  const problems = storylineProblems();
  if (problems.length) lines.push('## Folders refused', '', ...problems.map((p) => `- ${p.source}: ${p.problems.join('; ')}`), '');
  lines.push('| line | source | steps | pass | rewards A/B/same | pieces | standing | owed | offers reachable | taken | giver door | error |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const r of results) {
    const src = installedStorylines().find((s) => s.id === r.id)?.source ?? 'shipped';
    lines.push(`| ${r.id} | ${src} | ${r.steps.length} | ${r.pass} | ${r.rewards.a}/${r.rewards.b}/${r.rewards.same} | ${r.rewards.pieces} | ${r.rewards.standing} | ${r.rewards.owed} | ${r.offers?.reachable.join(' ') ?? ''} | ${r.offers?.taken ?? ''} | ${r.offers?.giver ? `${r.offers.giver.at}: ${r.offers.giver.offered && r.offers.giver.taken && r.offers.giver.fallsThrough ? 'offered, taken, No falls through' : 'BROKEN'}` : ''} | ${(r.error ?? (r.waiting ? `waits at ${r.waiting.quest} (${r.waiting.needs.join(' ')})` : '')).replace(/\|/g, '/').slice(0, 140)} |`);
  }
  return lines.join('\n') + '\n';
}

/** The CLI's entry, shared with questOnlineValidate.mjs's `--storyline`: `targets` line ids, `all`, or folders. */
export function storylineMain(targets, { out = join(ROOT, 'review'), quiet = false, lift = false } = {}) {
  const restore = lift ? liftHeldFeaturesForTest() : null;   // DAGON-Q: the test-only lift - never the game's
  if (!haveArena2()) { console.error('ARENA2_PATH must name MAPS.BSA, BLOCKS.BSA, CLIMATE.PAK, POLITIC.PAK and faction.txt'); process.exit(2); }
  const corpus = loadCorpus();
  const folders = storylineFolders();
  const wanted = targets.filter((x) => x.includes('/')).map((x) => x.replace(/\/+$/, ''));
  installPacks(corpus, wanted.length ? folders.filter((f) => wanted.some((w) => f.source.endsWith(w) || basename(f.source) === basename(w))) : folders);
  const rig = openRig();
  const ids = targets.includes('all') || !targets.length ? allLines().map((l) => l.id)
    : [...new Set(targets.map((x) => (x.includes('/') ? installedStorylines().find((s) => s.source.endsWith(x.replace(/\/+$/, '')) || basename(s.source) === basename(x))?.id ?? basename(x) : x)))];
  const log = quiet ? () => {} : (s) => console.log(s);
  const results = [];
  for (const id of ids) { log(id); results.push(validateStoryline(rig, corpus, id, { log })); }
  let head = '';
  try { head = readFileSync(join(ROOT, '.git', 'HEAD'), 'utf8').trim(); const ref = head.replace(/^ref: /, ''); if (existsSync(join(ROOT, '.git', ref))) head = readFileSync(join(ROOT, '.git', ref), 'utf8').trim().slice(0, 10); } catch { /* no git */ }
  const meta = { date: new Date().toISOString().slice(0, 10), head, lift };
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'storyline-online-validation.json'), JSON.stringify({ meta, refused: storylineProblems(), results }, null, 1));
  writeFileSync(join(out, 'storyline-online-validation.md'), storylineMarkdown(results, meta));
  console.log(JSON.stringify({ lines: results.length, steps: results.reduce((n, r) => n + r.steps.length, 0), pass: results.filter((r) => r.pass).length, fail: results.filter((r) => !r.pass).map((r) => `${r.id}: ${r.error}`), waiting: results.filter((r) => r.waiting).map((r) => `${r.id}: ${r.waiting.quest} (${r.waiting.needs.join(' ')})`), refused: storylineProblems().length, lift }));
  restore?.();
  return results;
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const outAt = args.indexOf('--out');
  const out = outAt >= 0 ? args[outAt + 1] : undefined;
  storylineMain(args.filter((a, i) => !a.startsWith('--') && (outAt < 0 || i !== outAt + 1)), { out, quiet: args.includes('--quiet') });
}
