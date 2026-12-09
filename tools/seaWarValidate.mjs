#!/usr/bin/env node
// GUILD-SEA-D (GUILD-SEA-PLAN 9 row D): THE SEA WAR, RUN HEADLESS BY TWO CLIENTS OVER A SERVICE STUB - PV0's shape
// (tools/pvpOnlineValidate.mjs): the stub is the service's own law (net/sea/seaWarLaw.js, seaWarPrizeLaw.js) over
// in-memory rows, said through the real door shape (net/sea/seaWarClient.js seaWarDoorOver); the two clients are the
// game's own war books (net/sea/seaWarBook.js) reading the hold through the game's own law (net/pvpHold.js pvpOpen over
// systems/heldFeatures.js, the stub's hello list). The held arm: every hostile act `withheld`, the banner alone stands;
// the open arm: banners, a declaration, the notice over, mutual, a capture inside the zone, the ransom, a peace.
//
//   node tools/seaWarValidate.mjs [--held pvp|sea-war] [--out <dir>] [--quiet]
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { setServerHeld, isFeatureHeld } from '../src/systems/heldFeatures.js';
import { pvpOpen } from '../src/net/pvpHold.js';
import { createSeaWarBook } from '../src/net/sea/seaWarBook.js';
import { seaWarDoorOver, SEA_WAR_PATHS, SEA_WAR_PVP_PATHS } from '../src/net/sea/seaWarClient.js';
import { SEA_WAR_TUNABLES as T } from '../src/net/sea/seaWarTunables.js';
import { seaBannerOk, seaDeclareOk, seaMutualOk, seaRenewOk, seaAllyCallOk, seaAllyAcceptOk, seaEndOfferOk, seaEndAcceptOk, seaRetractOk, seaWarNoticeOver, seaWarEndOf, seaWarEndRow, seaWarRedLine, seaWarHeldWhy } from '../src/net/sea/seaWarLaw.js';
import { seaCaptureOk, seaRansomOk, seaRansomRows, seaInfamyApply } from '../src/net/sea/seaWarPrizeLaw.js';

const args = process.argv.slice(2);
const flag = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const quiet = args.includes('--quiet'), out = flag('--out');
const heldId = flag('--held');
const say = (...a) => { if (!quiet) console.log(...a); };

/** The stub: the ruleset's held list said on hello; the rows; the law judging every route as seaWar.js does. */
function stub(held) {
  let now = 1_000_000, ids = 0;
  const rows = { banners: {}, wars: [], offers: [], captures: [], infamy: {}, treasury: { 'g-1': 60000, 'g-2': 30000 }, purse: {}, red: [] };
  const hold = () => ({ pvpOpen: !held.includes('pvp'), held: held.includes('sea-war') });
  const who = { 'acct-m:m': { guild: 'g-1', rank: 0 }, 'acct-a:a': { guild: 'g-2', rank: 0 } };
  const mint = (p) => `${p}-${String(++ids).padStart(4, '0')}`;
  const war = (id) => rows.wars.find((w) => w.id === id) ?? null;
  const act = {
    [SEA_WAR_PATHS.list]: (b) => { const g = who[b.character]?.guild; return { ok: true, data: { banner: !!rows.banners[g], banners: rows.banners, wars: rows.wars.filter((w) => w.state !== 'ended'), offers: rows.offers.filter((o) => o.state === 'open' && (o.to === g || o.by === g)), infamy: rows.infamy[g] ?? null, captures: rows.captures.filter((c) => c.captain === b.character || c.boarder === b.character), politics: { pacts: [], liege: null, vassals: [] }, treasury: rows.treasury[g], events: [], cooldowns: {}, open: !seaWarHeldWhy(hold()) } }; },
    [SEA_WAR_PATHS.banner]: (b) => { const me = who[b.character]; const j = seaBannerOk({ rank: me.rank, raised: !!rows.banners[me.guild], guildId: me.guild }); if ('error' in j) return { ok: false, error: j.error }; rows.banners[me.guild] = j.raised; return { ok: true, data: { raised: j.raised } }; },
    [SEA_WAR_PATHS.declare]: (b) => { const me = who[b.character]; const j = seaDeclareOk({ ...hold(), rank: me.rank, attacker: me.guild, defender: b.defender, banners: { attacker: !!rows.banners[me.guild], defender: !!rows.banners[b.defender] }, treasury: rows.treasury[me.guild], wars: rows.wars, nowS: now, zones: b.zones }); if ('error' in j) return { ok: false, error: j.error }; rows.treasury[me.guild] -= j.fee; const w = { id: mint('w'), ...j }; rows.wars.push(w); rows.red.push(seaWarRedLine('declared', me.guild, b.defender)); return { ok: true, data: { war: w } }; },
    [SEA_WAR_PATHS.mutual]: (b) => { const me = who[b.character]; const j = seaMutualOk({ ...hold(), war: war(b.war), guild: me.guild, rank: me.rank, nowS: now }); if ('error' in j) return { ok: false, error: j.error }; Object.assign(war(b.war), j); rows.red.push(seaWarRedLine('mutual', war(b.war).attacker, me.guild)); return { ok: true, data: {} }; },
    [SEA_WAR_PATHS.renew]: (b) => { const me = who[b.character]; const j = seaRenewOk({ ...hold(), war: war(b.war), guild: me.guild, rank: me.rank, treasury: rows.treasury[me.guild], nowS: now }); if ('error' in j) return { ok: false, error: j.error }; rows.treasury[me.guild] -= j.fee; Object.assign(war(b.war), { ends_at: j.ends_at }); return { ok: true, data: {} }; },
    [SEA_WAR_PATHS.ally]: (b) => { const me = who[b.character]; if (b.accept) { const o = rows.offers.find((x) => x.id === b.offer); const j = seaAllyAcceptOk({ ...hold(), war: war(b.war), call: o, guild: me.guild, rank: me.rank, banner: !!rows.banners[me.guild] }); if ('error' in j) return { ok: false, error: j.error }; o.state = 'accepted'; war(b.war).allies.push(j); return { ok: true, data: {} }; } const j = seaAllyCallOk({ ...hold(), war: war(b.war), guild: me.guild, rank: me.rank, ally: b.ally, nowS: now }); if ('error' in j) return { ok: false, error: j.error }; rows.offers.push({ id: mint('of'), state: 'open', ...j }); return { ok: true, data: {} }; },
    [SEA_WAR_PATHS.retract]: (b) => { const me = who[b.character]; const j = seaRetractOk({ ...hold(), war: war(b.war), guild: me.guild, rank: me.rank, nowS: now }); if ('error' in j) return { ok: false, error: j.error }; Object.assign(war(b.war), j); return { ok: true, data: {} }; },
    [SEA_WAR_PATHS.capture]: (b) => { const me = who[b.character], them = who[b.target]; const j = seaCaptureOk({ ...hold(), wars: rows.wars, boarderGuild: me.guild, targetGuild: them?.guild ?? null, lane: b.lane, nowS: now, won: b.won, hold: b.hold, room: b.room, stores: b.stores }); if (!j.ok) return { ok: false, error: j.why }; const c = { id: mint('cp'), war: j.war, boarder: b.character, captain: b.target, lane: b.lane, worth: b.worth, take: j.take, at: now }; rows.captures.push(c); rows.infamy[me.guild] = seaInfamyApply(rows.infamy[me.guild], 'capture', now); return { ok: true, data: { capture: c } }; },
    [SEA_WAR_PATHS.ransom]: (b) => { const c = rows.captures.find((x) => x.id === b.capture); const j = seaRansomOk({ ...hold(), capture: c, captain: b.character, gold: 5000, nowS: now }); if (!j.ok) return { ok: false, error: j.why }; c.ransomed_at = now; for (const p of seaRansomRows(c, j.gold)) rows.purse[p.to_id] = (rows.purse[p.to_id] ?? 0) + p.amount; return { ok: true, data: { ransom: j.gold } }; },
  };
  const end = (kind) => (b) => { const me = who[b.character]; if (b.accept) { const o = rows.offers.find((x) => x.id === b.offer); const j = seaEndAcceptOk({ ...hold(), war: war(b.war), offer: o, guild: me.guild, rank: me.rank, nowS: now }); if ('error' in j) return { ok: false, error: j.error }; o.state = 'accepted'; Object.assign(war(b.war), j); rows.red.push(seaWarRedLine('ended', war(b.war).attacker, war(b.war).defender, j.ended_why)); return { ok: true, data: { ended: j } }; } const j = seaEndOfferOk({ ...hold(), war: war(b.war), guild: me.guild, rank: me.rank, kind, gold: b.gold ?? 0, treasury: rows.treasury[me.guild], nowS: now }); if ('error' in j) return { ok: false, error: j.error }; const o = { id: mint('of'), state: 'open', ...j }; rows.offers.push(o); return { ok: true, data: { offer: o } }; };
  act[SEA_WAR_PATHS.surrender] = end('surrender'); act[SEA_WAR_PATHS.peace] = end('peace');
  const post = async (path, body) => { if (SEA_WAR_PVP_PATHS.includes(path) && held.includes('pvp')) return { ok: false, error: 'withheld' }; return act[path]?.(body) ?? { ok: false, error: 'not-found' }; };
  const sweep = () => { for (const w of rows.wars) { if (seaWarNoticeOver(w, now)) w.state = 'active'; const why = seaWarEndOf(w, now); if (why) { Object.assign(w, seaWarEndRow(why, now)); rows.red.push(seaWarRedLine('ended', w.attacker, w.defender, why)); } } };
  return { rows, post, sweep, tick: (s) => { now += s; }, now: () => now, who };
}

async function run(held) {
  setServerHeld(held, 'relay');   // the stub's hello list, through the game's own door
  const S = stub(held);
  const client = (character) => createSeaWarBook({ client: seaWarDoorOver(S.post), on: () => true, pvpOpen, held: () => isFeatureHeld('sea-war'), holder: () => character, guild: () => ({ id: S.who[character].guild, rank: S.who[character].rank }), rid: () => `rid-${character}`, nowS: S.now, treasury: () => S.rows.treasury[S.who[character].guild], gold: () => 5000, say: () => {} });
  const M = client('acct-m:m'), A = client('acct-a:a');
  const steps = [];
  const step = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); steps.push({ name, ok, got, want }); say(`${ok ? 'ok ' : 'BAD'} ${name}: ${JSON.stringify(got)}`); return ok; };
  await M.refresh(); await A.refresh();
  step('banner M', (await M.toggleBanner()).ok, true); step('banner A', (await A.toggleBanner()).ok, true);
  await M.refresh(); await A.refresh();
  const open = pvpOpen() && !isFeatureHeld('sea-war');
  const dec = await M.declare('g-2', ['12-40']);
  step('declare', open ? dec.ok : dec.error, open ? true : 'withheld');
  if (!open) {
    step('rows held', M.rows().open, false); step('rows banner alone', M.rows().rows.map((r) => r.id), ['banner']);
    step('capture held', (await S.post(SEA_WAR_PATHS.capture, { character: 'acct-m:m', target: 'acct-a:a', lane: '12-40', won: true, hold: { wine: 5 }, room: 8 })).error, 'withheld');
    step('key rows held', M.zoneKeyRows(), []);
    step('no red line', S.rows.red, []);
    return steps;
  }
  const w = dec.data.war;
  step('notice', w.state, 'notice'); step('treasury paid', S.rows.treasury['g-1'], 60000 - T['seaWar.declare.gold']);
  await A.refresh(); step('A sees the war', A.wars().map((x) => x.id), [w.id]);
  step('capture in notice', (await S.post(SEA_WAR_PATHS.capture, { character: 'acct-m:m', target: 'acct-a:a', lane: '12-40', won: true, hold: { wine: 5 }, room: 8 })).error, 'sea-no-war');
  S.tick(T['seaWar.notice.s']); S.sweep(); step('active', w.state, 'active');
  await A.refresh(); step('mutual by A', (await A.mutual(w.id)).ok, true); step('mutual', w.mutual, true);
  const cap = await S.post(SEA_WAR_PATHS.capture, { character: 'acct-m:m', target: 'acct-a:a', lane: '12-40', won: true, hold: { wine: 5, grain: 10 }, room: 8, stores: 4, worth: 1000 });
  step('capture', cap.data?.capture?.take, { goods: { wine: 5, grain: 3 }, stores: 0, hull: false });
  step('capture off the lane', (await S.post(SEA_WAR_PATHS.capture, { character: 'acct-m:m', target: 'acct-a:a', lane: '1-2', won: true, hold: { wine: 5 }, room: 8 })).error, 'sea-not-war-zone');
  await A.refresh(); step('A ransom row', A.rows().rows.at(-1).press, 'sea:warRansom');
  step('ransom', (await A.ransom(cap.data.capture.id)).data?.ransom, 600); step('purse', S.rows.purse['acct-m:m'], 600);
  await M.refresh(); step('key rows', M.zoneKeyRows(), [{ lane: '12-40', war: w.id, attacker: 'g-1', defender: 'g-2' }]);
  await M.refresh(); const peace = await M.offerEnd(w.id, 'peace'); step('peace offered', peace.ok, true);
  await A.refresh(); step('peace signed', (await A.acceptEnd(peace.data.offer.id)).data?.ended?.ended_why, 'peace');
  step('ended', w.state, 'ended'); step('red lines', S.rows.red.length, 3);
  step('infamy', S.rows.infamy['g-1'].captures, 1);
  return steps;
}

const arms = heldId ? [[heldId]] : [['pvp'], ['sea-war'], []];
let bad = 0;
for (const held of arms) {
  say(`\n== arm held=${JSON.stringify(held)}`);
  const steps = await run(held);
  bad += steps.filter((s) => !s.ok).length;
  if (out) { mkdirSync(out, { recursive: true }); writeFileSync(join(out, `seaWar-${held.join('+') || 'open'}.json`), JSON.stringify({ held, steps }, null, 1)); }
}
say(`\n${bad ? `${bad} step(s) failed` : 'every step ok'}`);
process.exit(bad ? 1 : 0);
