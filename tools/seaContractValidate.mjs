#!/usr/bin/env node
// GUILD-SEA-A (DIRECTIVE 39, GUILD-SEA-PLAN 9 phase A): THE SEA CONTRACTS, RUN HEADLESS BY TWO CLIENTS OVER A RELAY
// STUB. The stub is the relay's cell (the `tg` and `sv` words carried opaque between the clients, as test/fakeRoom.mjs
// carries them) and the account service's ledgers (net/sea/seaContractLaw.js judging every act, the gold on each
// record, the pays, the reputation, mod_cases); the two clients are the game's own hosts - the land travel group host
// (scenes/world/travelGroup.js, untouched) with the sea convoy host beside it (scenes/sea/seaConvoyHost.js). QV0's and
// PV0's pattern: one bus, no DOM. A held arm: with `sea-trade` on the ruleset's list every act is refused `withheld`.
//
//   node tools/seaContractValidate.mjs [--held sea-trade] [--out <dir>] [--quiet]
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createTravelGroupHost, TG_ROW } from '../src/scenes/world/travelGroup.js';
import { createWagonRiders } from '../src/scenes/wagon/wagonRiders.js';
import { TG_KIND, TRAVEL_GROUP_TUNABLES } from '../src/net/travelGroup.js';
import { createSeaConvoyHost, SEA_ACT } from '../src/scenes/sea/seaConvoyHost.js';
import { seaDoorOver, SEA_PATHS } from '../src/net/sea/seaClient.js';
import { SEA_STATE, SEA_CONTRACT_TUNABLES as T, seaPostOk, seaAcceptOk, seaTransition, seaWitnessOk, seaVerdictPays, seaDisputeOk, seaRepEmpty, seaRepApply, seaRepBars, seaRidOk } from '../src/net/sea/seaContractLaw.js';
import { postsOfV2 } from '../src/systems/naval/v2/crewJobs.js';
import { isMain } from './lib/isMain.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const SEA_HELD_ID = 'sea-trade';
export const HELD_WORD = 'withheld';
const T0 = 1_800_000_000_000;
const PORT = { key: 'daggerfall', name: 'Daggerfall', px: { x: 300, y: 150 } };
const OPTS = { speedCautious: false, sleepModeInn: true, travelShip: false };
const PICK = { pixel: PORT.px, name: PORT.name };
const step = (name, ok, note = '') => ({ step: name, ok: !!ok, note: String(note ?? '') });

/** THE STUB: the service's tables and ledgers, judged by the law; the room's arrivals; the ruleset's held list. */
export function makeStub({ held = [], t = T0 } = {}) {
  const stub = {
    held: [...held], t, now: () => stub.t, nowS: () => Math.floor(stub.t / 1000),
    open: () => !stub.held.includes(SEA_HELD_ID),
    gold: { 'acct-m:m': 1000, 'acct-a:a': 200, 'acct-b:b': 0 }, contracts: new Map(), pays: [], rep: new Map(), cases: [], audit: [], rids: new Map(), refused: [], arrivals: new Map(), n: 0,
    log(kind, row) { stub.audit.push({ at: stub.t, kind, ...row }); },
  };
  const rep = (h) => stub.rep.get(h) ?? seaRepEmpty();
  const move = (who, n) => { if (n > 0) stub.gold[who] = (stub.gold[who] ?? 0) + n; };
  const verdict = (c, v, why) => {
    const rows = seaVerdictPays(c, v, { tithePct: 10, duesPct: 0, port: PORT.key, cargoWorth: 0 });
    for (const r of rows) { if (r.to_kind === 'character') move(r.to_id, r.amount); stub.pays.push({ contract: c.id, ...r, at: stub.nowS() }); }
    c.state = v === 'abandon' ? SEA_STATE.abandoned : v === 'fail' ? SEA_STATE.failed : v === 'done' ? SEA_STATE.done : v === 'withdraw' ? SEA_STATE.withdrawn : SEA_STATE.expired;
    c.closed_at = stub.nowS(); c.closed_why = why;
    if (c.holder_id) stub.rep.set(c.holder_id, seaRepApply(rep(c.holder_id), v, stub.nowS(), c.poster_id));
    stub.log('verdict', { contract: c.id, verdict: v, why });
  };
  /** Every route: the hold first, then the rid (asked twice is one), then the law in one batch. */
  const post = async (path, body) => {
    const act = path.slice('/v1/sea/contracts/'.length);
    if (!stub.open()) { stub.refused.push({ act, from: body?.character }); return { ok: false, error: HELD_WORD, status: 403 }; }
    if (path === SEA_PATHS.reputation) return { ok: true, status: 200, data: { reputation: rep(body?.character) } };
    if (!seaRidOk(body?.rid)) return { ok: false, error: 'sea-rid', status: 400 };
    const key = `${body.character}:${body.rid}`;
    if (stub.rids.has(key)) return stub.rids.get(key);
    const answer = (r) => { stub.rids.set(key, r); return r; };
    const c = stub.contracts.get(body.contract);
    stub.log(act, { contract: body.contract ?? null, who: body.character });
    switch (act) {
      case 'post': {
        const open = [...stub.contracts.values()].filter((x) => x.poster_id === body.character && x.state === SEA_STATE.posted).length;
        const row = seaPostOk({ kind: body.kind, posterKind: body.poster_kind, posterId: body.character, terms: body.terms, now: stub.nowS(), open, convoyId: body.convoy_id, collateral: body.collateral ?? 0 });
        if ('error' in row) return answer({ ok: false, error: row.error, status: 400 });
        if ((stub.gold[body.character] ?? 0) < row.escrow) return answer({ ok: false, error: 'sea-short', status: 409 });
        stub.gold[body.character] -= row.escrow;
        const id = `ct-${String(++stub.n).padStart(4, '0')}`;
        const full = { ...row, id, holder_kind: 'ai', holder_id: null, offered_to: body.offered_to, rid: body.rid };
        stub.contracts.set(id, full);
        return answer({ ok: true, status: 200, data: { contract: { id, state: full.state, escrow: full.escrow } } });
      }
      case 'accept': {
        if (!c) return answer({ ok: false, error: 'sea-state', status: 404 });
        const holds = [...stub.contracts.values()].filter((x) => x.holder_id === body.character && (x.state === SEA_STATE.accepted || x.state === SEA_STATE.underway)).length;
        const bars = seaRepBars(rep(body.character), stub.nowS()).posters;
        const j = seaAcceptOk({ contract: c, holder: body.character, now: stub.nowS(), holds, master: c.poster_id, bars });
        if ('error' in j) return answer({ ok: false, error: j.error, status: 409 });
        if ((stub.gold[body.character] ?? 0) < c.collateral) return answer({ ok: false, error: 'sea-short', status: 409 });
        stub.gold[body.character] -= c.collateral;
        Object.assign(c, { state: j.state, accepted_at: j.accepted_at, complete_by: j.complete_by, holder_kind: 'character', holder_id: body.character, holder_tier: body.tier ?? 0 });
        return answer({ ok: true, status: 200, data: { contract: { id: c.id, state: c.state } } });
      }
      case 'go': {
        for (const x of stub.contracts.values()) if (x.convoy_id === body.convoy && seaTransition(x.state, 'go')) { x.state = SEA_STATE.underway; x.plan = body.plan; }
        return answer({ ok: true, status: 200, data: {} });
      }
      case 'done': {
        if (!c || !seaTransition(c.state, 'done')) return answer({ ok: false, error: 'sea-state', status: 409 });
        const heard = stub.arrivals.get(String(body.witness?.plan)) ?? new Map();
        const positions = Object.fromEntries([...heard.keys()].map((id) => [id, PORT.px]));
        // the room knows a peer by its socket; here a character's peer id is its name (the hub's hello maps them)
        const peerOf = (h) => String(h ?? '').slice(String(h ?? '').indexOf(':') + 1);
        const w = seaWitnessOk({ arr: [...heard].map(([id, at]) => ({ id, at })), master: peerOf(c.poster_id), holder: peerOf(c.holder_id), portPx: PORT.px, positions, at: heard.get(peerOf(c.poster_id)) ?? 0 });
        if (!w.ok) return answer({ ok: false, error: w.why, status: 409 });
        verdict(c, 'done', 'witnessed');
        return answer({ ok: true, status: 200, data: { paid: stub.pays.filter((p) => p.contract === c.id) } });
      }
      case 'abandon': {
        if (!c || !seaTransition(c.state, 'abandon')) return answer({ ok: false, error: 'sea-state', status: 409 });
        verdict(c, 'abandon', body.why);
        return answer({ ok: true, status: 200, data: {} });
      }
      case 'withdraw': {
        if (!c || !seaTransition(c.state, 'withdraw')) return answer({ ok: false, error: 'sea-state', status: 409 });
        verdict(c, 'withdraw', 'poster');
        return answer({ ok: true, status: 200, data: {} });
      }
      case 'dispute': {
        if (!c || !seaDisputeOk(c, stub.nowS())) return answer({ ok: false, error: 'sea-state', status: 409 });
        c.state = SEA_STATE.disputed; c.disputed_at = stub.nowS();
        stub.cases.push({ id: `case-${stub.cases.length + 1}`, kind: 'contract', target: c.id, source: 'review', status: 'open', witness: { pays: stub.pays.filter((p) => p.contract === c.id), closed_why: c.closed_why } });
        stub.rep.set(c.holder_id, seaRepApply(rep(c.holder_id), 'dispute', stub.nowS()));
        return answer({ ok: true, status: 200, data: { case: stub.cases.at(-1).id } });
      }
      default: return answer({ ok: false, error: 'not-found', status: 404 });
    }
  };
  stub.door = (account) => seaDoorOver(post, () => account);
  return stub;
}

/** One client: the land travel group host over WAGONS1's riders, the sea host beside it, a socket on the bus. */
function client(stub, bus, id, { master = false, seats = 4, near = [], skills = {} } = {}) {
  const said = [];
  const passengers = new Map();
  const pool = { peerRide: (o) => ({ model: 'openWagon', passengers: [...passengers], go: null, declined: [], held: false, owner: o }), peerSeat: () => null, mySeatCount: () => seats, mySeatsKnown: () => true, mySeat: () => null, seatDrawn: () => null };
  const riders = createWagonRiders({ selfId: () => id, name: (x) => x, now: stub.now, say: (l) => said.push(l), pool, pin() {}, unpin() {}, changed() {}, canTravel: () => true, travel: () => true, prompt: {} });
  const peers = () => bus.peers.filter((p) => p.id !== id && p.here).map((p) => ({ id: p.id }));
  const land = createTravelGroupHost({ selfId: () => id, name: (x) => x, now: stub.now, shared: stub.now, say: (l) => said.push(l), dirty() {}, riders, seats: () => seats, near: () => near, visited: () => true, elite: () => null, gathered: () => [], leads: () => false, peers, toggles: () => OPTS });
  const holder = `acct-${id}:${id}`;
  const roster = master ? { id: 'cv-0001', owner_kind: 'character', owner_id: holder, master: holder, manifest_worth: 0 } : null;
  let rids = 0;
  const sea = createSeaConvoyHost({
    selfId: () => id, holder: () => holder, name: (x) => x, now: stub.now, shared: stub.now, say: (l) => said.push(l), dirty() {}, on: () => stub.open(), client: stub.door(holder),
    convoy: () => roster, near: () => near, aboard: () => [...passengers.keys()], skills: () => skills, port: () => PORT, peers, rid: () => `rid-${id}-${String(++rids).padStart(4, '0')}`,
  });
  const me = { id, holder, land, sea, riders, said, here: true, frames: [] };
  bus.peers.push(me);
  /** My cell foes frame on the bus: `tg` beside `sv` - the relay carries both opaque, every other client in the cell hears them. */
  me.say = () => {
    land.frame(); riders.frame(); sea.frame();
    const frame = { tg: land.word() ?? {}, sv: sea.word() ?? undefined };
    if (frame.tg.arr) { const plan = String(frame.tg.arr.id); if (!stub.arrivals.has(plan)) stub.arrivals.set(plan, new Map()); stub.arrivals.get(plan).set(id, stub.nowS()); }   // the hub witnesses an `arr` said in the port's room
    for (const p of bus.peers) if (p !== me && p.here) { p.land.hear(id, frame.tg); p.sea.hearTg(id, frame.tg); p.sea.hear(id, frame.sv); }
    me.frames.push(JSON.stringify(frame));
  };
  return me;
}
const tick = (stub, ms = 300) => { stub.t += ms; };
const flush = () => new Promise((r) => setTimeout(r, 0));

/** The whole walk: offer, accept, escrow, voyage, completion paid once, abandonment, the disconnect grace, a dispute. */
export async function runWalk(stub) {
  const steps = [];
  const bus = { peers: [] };
  const m = client(stub, bus, 'm', { master: true, near: [{ id: 'a', distance: 2 }, { id: 'b', distance: 3 }] });
  const a = client(stub, bus, 'a', { skills: { medical: 72 } });
  const b = client(stub, bus, 'b');
  const gold0 = { ...stub.gold };
  // OFFER: the peer-menu row on the master, said on `sv`, heard by the hand
  const acts = m.sea.actionsFor('a');
  steps.push(step('offer: the master\'s menu offers a post to a hand in reach', acts.canOfferPost === true && m.sea.offersFor('a').some((r) => r.key === 'Surgeon')));
  m.sea.act({ k: SEA_ACT.post, peer: 'a', post: 'Surgeon', terms: { pay: 'wage', wage_per_day: 5, days: 2 } });
  await flush(); m.say(); tick(stub);
  const c1 = [...stub.contracts.values()][0];
  steps.push(step('offer: the service holds the post with the escrow off the master\'s record', !!c1 && c1.state === SEA_STATE.posted && c1.escrow === 10 && stub.gold[m.holder] === gold0[m.holder] - 10, `escrow ${c1?.escrow}`));
  steps.push(step('offer: the hand hears it and may sign on', a.sea.actionsFor('m').canSignOn === true && /offers you the post of Surgeon/.test(a.said.at(-1))));
  // ACCEPT: at the hand's own rank (owner Q2), confirmed on the master's word
  a.sea.act({ k: SEA_ACT.sign, peer: 'm' });
  await flush(); a.say(); tick(stub); m.say(); tick(stub); a.say(); tick(stub);
  steps.push(step('accept: signed at the service at the hand\'s own rank (Medical 72 = Old Salt), the master\'s word carries it, the hand\'s word falls silent', c1.state === SEA_STATE.accepted && c1.holder_id === a.holder && c1.holder_tier === 3 && m.sea.word()?.ct?.[0]?.[1] === 'a' && a.sea.word() === null));
  steps.push(step('accept: the master\'s ship reads the player at the post', postsOfV2(m.sea.hands([{ name: 'Bram', role: 'Surgeon', fights: 40 }])).Surgeon.name === 'a'));
  steps.push(step('accept: a second sign-on asked again is one (the request id)', (await stub.door(a.holder).accept({ character: a.holder, rid: 'rid-a-0001', contract: c1.id, tier: 3 })).ok === true && stub.contracts.size === 1));
  steps.push(step('accept: the master cannot sign their own post', (await stub.door(m.holder).accept({ character: m.holder, rid: 'rid-m-0099', contract: c1.id })).error === 'sea-state'));
  // VOYAGE: the land word's `go`, read a second time
  m.land.announce(TG_KIND.wagon, 7, PICK, OPTS, { minutes: 600, totalCost: 0 }, 1200); m.sea.announce('wagon', 7);
  m.say(); tick(stub);
  steps.push(step('voyage: the convoy\'s `go` puts the post under way on both ends and at the service; the land word is the land word', c1.state === SEA_STATE.underway && a.sea.contracts()[0].state === SEA_STATE.underway && JSON.parse(m.frames.at(-1)).tg.plan.k === 'wagon'));
  // COMPLETION: the master's `arr` and two members' in the port's room - the hub's witness; paid once
  m.land.arrived(PICK.pixel); m.sea.arrived(PICK.pixel); m.say(); tick(stub);
  a.land.announce(TG_KIND.wagon, 7, PICK, OPTS, { minutes: 600 }, 0); a.land.arrived(PICK.pixel); a.say(); tick(stub);
  const before = stub.pays.length;
  steps.push(step('completion: one witness is not enough', c1.state === SEA_STATE.underway && stub.pays.length === before));
  b.land.announce(TG_KIND.wagon, 7, PICK, OPTS, { minutes: 600 }, 0); b.land.arrived(PICK.pixel); b.say(); tick(stub);
  await flush();
  const paid = stub.pays.filter((p) => p.contract === c1.id);
  steps.push(step('completion: witnessed by the master and two members, the pay runs in one batch - the hand paid the escrow less the tax and the tithe, nothing minted', c1.state === SEA_STATE.done && paid.some((p) => p.kind === 'tithe') && paid.reduce((n, p) => n + p.amount, 0) === 10 && stub.gold[a.holder] === gold0[a.holder] + paid.find((p) => p.kind === 'pay').amount, JSON.stringify(paid.map((p) => [p.kind, p.amount]))));
  b.say(); tick(stub); await flush();
  steps.push(step('completion: a second claim pays nothing', stub.pays.filter((p) => p.contract === c1.id).length === paid.length && stub.rep.get(a.holder)?.done === 1));
  steps.push(step('completion: the AI hand takes the post back the frame the contract closes', m.sea.hands([{ name: 'Bram', role: 'Surgeon' }]).length === 1));
  // ABANDONMENT: a second post signed, the voyage on, the hand leaves the seat
  m.sea.offerPost('b', 'Cook', { pay: 'wage', wage_per_day: 2, days: 1 }); await flush(); m.say(); tick(stub);
  b.sea.signOn('m'); await flush(); b.say(); tick(stub); m.say(); tick(stub);
  const c2 = [...stub.contracts.values()][1];
  m.land.announce(TG_KIND.wagon, 8, PICK, OPTS, { minutes: 600, totalCost: 0 }, 1200); m.sea.announce('wagon', 8); m.say(); tick(stub);
  const goldB = stub.gold[b.holder], goldM = stub.gold[m.holder];
  await b.sea.abandon(c2.id, 'struck'); b.say(); tick(stub); await flush();
  steps.push(step('abandonment: the hand strikes their own colours under way - the escrow home to the master, the hand\'s reputation marked, the master\'s posts barred to them', c2.state === SEA_STATE.abandoned && stub.gold[m.holder] === goldM + c2.escrow && stub.gold[b.holder] === goldB && stub.rep.get(b.holder)?.abandoned === 1 && seaRepBars(stub.rep.get(b.holder), stub.nowS()).posters.includes(m.holder)));
  const again = await stub.door(b.holder).accept({ character: b.holder, rid: 'rid-b-0099', contract: c1.id });
  steps.push(step('abandonment: a barred hand is refused the master\'s next post (or any closed one)', again.ok === false));
  // DISCONNECT GRACE: a third post, the hand gone from the room past the plan's hold and the grace
  m.sea.offerPost('a', 'Lookout', { pay: 'wage', wage_per_day: 2, days: 1 }); await flush(); m.say(); tick(stub);
  a.sea.signOn('m'); await flush(); a.say(); tick(stub); m.say(); tick(stub);
  const c3 = [...stub.contracts.values()][2];
  m.land.announce(TG_KIND.wagon, 9, PICK, OPTS, { minutes: 600, totalCost: 0 }, 1200); m.sea.announce('wagon', 9); m.say(); tick(stub);
  m.say(); a.here = false;
  tick(stub, TRAVEL_GROUP_TUNABLES['travelGroup.plan.holdMs'] + T['seaContract.grace.ms'] - 100); m.say();
  steps.push(step('grace: inside the plan\'s hold and the grace the post stands', c3.state === SEA_STATE.underway));
  tick(stub, 200); m.say(); await flush();
  steps.push(step('grace: past it the hand has abandoned', c3.state === SEA_STATE.abandoned && c3.closed_why === 'gone'));
  a.here = true;
  // DISPUTE: within the day of a verdict, a mod_cases row for a moderator (owner Q11); the batch not reversed
  const office = m.sea.officeModel();
  const row = office.rows.find((r) => r.id === c3.id);
  const r = await office.press(row.press, c3.id);
  steps.push(step('dispute: the office row opens a mod_cases row of kind contract with the witness, the verdict\'s pays untouched', r.ok === true && stub.cases.length === 1 && stub.cases[0].kind === 'contract' && stub.cases[0].target === c3.id && c3.state === SEA_STATE.disputed && stub.pays.filter((p) => p.contract === c3.id).length >= 1));
  tick(stub, T['seaContract.dispute.s'] * 1000 + 1000);
  steps.push(step('dispute: past the day a verdict stands', (await stub.door(m.holder).dispute({ character: m.holder, rid: 'rid-m-0098', contract: c1.id })).error === 'sea-state'));
  steps.push(step('ledger: every coin of every closed contract is accounted for', [...stub.contracts.values()].every((c) => c.state === SEA_STATE.disputed || stub.pays.filter((p) => p.contract === c.id).reduce((n, p) => n + p.amount, 0) === c.escrow + c.collateral)));
  return { steps, frames: { m: m.frames, a: a.frames, b: b.frames }, ledger: { gold: stub.gold, pays: stub.pays, contracts: [...stub.contracts.values()], cases: stub.cases, rep: Object.fromEntries(stub.rep) } };
}

/** The held arm: the ruleset holds `sea-trade` - every act answers `withheld`, no word leaves, no row stands. */
export async function runHeld(stub) {
  const steps = [];
  const bus = { peers: [] };
  const m = client(stub, bus, 'm', { master: true, near: [{ id: 'a', distance: 2 }] });
  const a = client(stub, bus, 'a');
  steps.push(step('held: the menu offers nothing', Object.keys(m.sea.actionsFor('a')).length === 0));
  const r = await stub.door(m.holder).post({ character: m.holder, rid: 'rid-m-0001', kind: 'crew_post', poster_kind: 'character', terms: { pay: 'wage', wage_per_day: 2, post: 'Cook' }, convoy_id: 'cv-0001' });
  steps.push(step('held: the service refuses with the one word', r.error === HELD_WORD && stub.refused.length === 1));
  m.land.press('', `${TG_ROW.invite}:a`); m.say(); tick(stub); a.say();
  steps.push(step('held: the land word rides alone', m.frames.every((f) => JSON.parse(f).sv === undefined) && JSON.parse(m.frames.at(-1)).tg.inv?.[0]?.[0] === 'a'));
  return { steps, frames: { m: m.frames, a: a.frames } };
}

export async function runAll() {
  const open = makeStub();
  const o = await runWalk(open);
  const held = makeStub({ held: [SEA_HELD_ID] });
  const h = await runHeld(held);
  return { open: { pass: o.steps.every((s) => s.ok), ...o }, held: { pass: h.steps.every((s) => s.ok), refused: held.refused.length, ...h } };
}

export function reportMd(res) {
  const lines = ['# Sea contracts online validation (GUILD-SEA-A, DIRECTIVE 39 phase A)', '', `| arm | result | steps |`, '|---|---|---|'];
  for (const [k, r] of Object.entries(res)) lines.push(`| ${k} | ${r.pass ? 'pass' : 'FAIL'} | ${r.steps.filter((s) => s.ok).length}/${r.steps.length} |`);
  lines.push('', '## Steps');
  for (const [k, r] of Object.entries(res)) { lines.push('', `### ${k}`); for (const s of r.steps) lines.push(`- [${s.ok ? 'x' : ' '}] ${s.step}${s.note ? ` - ${s.note}` : ''}`); }
  return `${lines.join('\n')}\n`;
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(ROOT, 'review');
  const res = await runAll();
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'sea-contracts-validation.json'), JSON.stringify(res, null, 1));
  writeFileSync(join(out, 'sea-contracts-validation.md'), reportMd(res));
  if (!args.includes('--quiet')) process.stdout.write(reportMd(res));
  process.exitCode = res.open.pass && res.held.pass ? 0 : 1;
}
