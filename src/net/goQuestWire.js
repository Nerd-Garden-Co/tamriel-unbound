// @ts-check
// THE QUEST WAVES ON THE GO LANE. The quest machine stays the client's: which quest runs, which task fired, when a
// wave is due. What turns a wave into bodies is the server's: it stands the wave in the open world under the quest's
// own table (type and count), shares it with the owner's party and kills it, so the party sees and fights one wave and
// a lying client gets no more than an honest one is owed. This host asks once per wave (the machine places one handle
// a tick), binds the stood bodies to the wave's behaviours so the quest counts what the server says, and falls back to
// the local placement wherever the server does not stand the wave - a building, a dungeon, a quest its table does not
// hold, the service off - so a quest never stalls on the wire.
import { QUEST_REASON, QUEST_DONE_WHY } from './goGateway.js';
import { ActionReason } from './goGatewaySchema.js';
import { tunableOf } from './rulesetTunables.js';
import { rulesetRows } from '../systems/rulesetRows.js';
import { bindServerQuestFoeHost, ownQuestBehaviour, ownQuestNamed, partyQuestFoe, questWaveOf } from '../scenes/quest/questFoeHost.js';

/** The one scene the server stands quest waves in: its quest stand is the open world's ring, and a session's server
 *  scene is the one it joined in. */
export const OPEN_WORLD = 'exterior';

/** The server's own rows this host reads, under the server's keys: a wave the router capped is asked again after one
 *  wave gap, when the router's bucket has a token for it again; an answer is said again under its request id only
 *  while the router keeps it. */
export const GO_QUEST_TUNABLES = Object.freeze({ 'quest.wave_gap_s': 30, 'quest.resend_cache_s': 120 });

/** @param {{ session: any, foes: any, machine: any, tunables?: any, now?: () => number }} deps */
export function createGoQuestWire({ session, foes, machine, tunables = null, now = () => performance.now() }) {
  const machineNow = () => (typeof machine === 'function' ? machine() : machine) ?? null;
  const rowMs = (key) => tunableOf(tunables ?? rulesetRows(), key, GO_QUEST_TUNABLES[key]) * 1000;
  const gapMs = () => rowMs('quest.wave_gap_s');
  /** @type {WeakMap<object[], any>} the wave state by the handles one mint made */
  const waves = new WeakMap();
  /** @type {Map<string, any>} the waves whose ask waits on its answer, by request id */
  const asking = new Map();
  /** @type {Map<string, number>} the request ids whose answer this host took, and when */
  const stoodRequests = new Map();
  /** @type {Map<string, { behaviour: any, host: any, wireUid: number, granted: boolean }>} my own quest bodies, by foe id */
  const bound = new Map();
  /** @type {Map<number, Set<string>>} my waves' bodies by wire uid */
  const ownWaves = new Map();
  /** @type {Map<number, { questName: string, symbol: string, credited: Set<string> }>} the party waves this session was told, by wire uid */
  const memberWaves = new Map();
  /** @type {WeakMap<object, object[]>} a handle no mint made is its own wave */
  const solo = new WeakMap();
  /** @type {Map<number, string>} the quests this session asked for or was replayed, by uid */
  const asked = new Map();
  const ending = new Set();
  /** @type {{ word: any, at: number }[]} ends to say again: at a restore (the daemon's roster lags it) or after a gap */
  const dones = [];
  const parked = [];
  const unknown = new Set();
  const said = new Set();
  let notHere = null;
  let destroyed = false;
  const stats = { asks: 0, local: 0, bound: 0, dones: 0 };

  const keyOf = (name, symbol) => `${name}\u0000${symbol}`;
  const remember = (uid, name) => { if (uid) asked.set(uid, name); };

  function foeRow(id) {
    const F = foes?.foes?.get?.(id);
    if (!F) return null;
    return { health: F.entity?.health, maxHealth: F.entity?.maxHealth, dead: !!F.dead };
  }

  const side = {
    foe: foeRow,
    hidden: (b) => endSymbol(b, QUEST_DONE_WHY.HIDDEN),
    killed: (b) => endSymbol(b, QUEST_DONE_WHY.DEATH_TRIGGER),
    cannot: (what) => {
      if (said.has(what)) return;
      said.add(what);
      console.warn(`[quest] a server quest foe takes no ${what === 'cast' ? 'quest spell' : 'restraint'} on the Go lane; the quest goes on without it`);
    },
  };

  function hosts(scene) {
    if (destroyed || scene !== OPEN_WORLD || session?.lane !== 'go' || !foes?.active?.()) return false;
    if (session.actionsEnabled === false || session.questsEnabled === false) return false;
    return !(notHere && notHere === session._goHello);   // the session stands in another scene until it joins again
  }

  function bindOne(id, behaviour, wireUid) {
    if (bound.has(id) || !behaviour) return;
    const host = bindServerQuestFoeHost(id, behaviour, side);
    bound.set(id, { behaviour, host, wireUid, granted: false });
    let ids = ownWaves.get(wireUid);
    if (!ids) ownWaves.set(wireUid, (ids = new Set()));
    ids.add(id);
    stats.bound++;
  }

  function newWave(handles, handle) {
    const foe = handle?.foe, quest = foe?.parentQuest ?? null;
    const w = { handles, state: 'asking', requestId: '', retryAt: 0,
      questUid: quest?.uid ?? handle?.behaviour?.questUID ?? 0, questName: quest?.questName ?? '', symbol: foe?.symbol?.name ?? '',
      mobileType: foe?.foeType ?? 0, wave: waveNumber(quest, foe?.symbol?.name) };
    if (unknown.has(keyOf(w.questName, w.symbol))) { w.state = 'local'; stats.local++; return w; }
    ask(w);
    return w;
  }

  function ask(w) {
    w.state = 'asking';
    stats.asks++;
    ending.delete(`${w.questUid}|${w.symbol}`);
    const p = session.sendQuestFoes({ questUid: w.questUid, questName: w.questName, symbol: w.symbol, scene: OPEN_WORLD,
      wave: w.wave, mobileType: w.mobileType, count: w.handles.length });
    w.requestId = p?.requestId ?? '';
    if (w.requestId) asking.set(w.requestId, w);
    Promise.resolve(p).then((r) => answered(w, r), (e) => { console.warn('[quest] a quest wave ask failed:', e?.message ?? e); answered(w, { status: 'UNKNOWN' }); });
  }

  function answered(w, r) {
    if (asking.get(w.requestId) === w) asking.delete(w.requestId);
    if (destroyed || w.state !== 'asking') return;
    const status = r?.status;
    if (status === 'NOT_ENABLED' || (status === 'REJECTED' && !r.attempts)) { local(w); return; }   // the service off, or a word the wire could never carry
    if (status === 'REJECTED' && r.reason === QUEST_REASON.NOT_HERE) { notHere = session._goHello ?? null; local(w); return; }
    if (status === 'REJECTED' && r.reason === QUEST_REASON.QUEST_UNKNOWN) { unknown.add(keyOf(w.questName, w.symbol)); local(w); return; }
    remember(w.questUid, w.questName);   // past the scene and the table the router has the quest declared: its end is owed
    if (status === 'APPLIED') { w.state = 'stood'; return; }   // no owner copy came: every handle places with no body
    if (status === 'REJECTED' && r.reason === QUEST_REASON.PARTNER_STANDS) { w.state = 'placed'; return; }   // the partner's copy stands it: counted here as placed
    w.state = 'wait';   // capped, paced, refused by the cell or unheard: asked again, as a new word, after a wave gap
    w.retryAt = now() + gapMs();
  }

  function local(w) { w.state = 'local'; stats.local++; }

  /** The machine's placement of one handle: true placed, false not yet (asked again next tick), null = place it locally. */
  function place(handle) {
    if (destroyed) return null;
    let handles = questWaveOf(handle) ?? solo.get(handle);
    if (!handles) solo.set(handle, (handles = [handle]));
    let w = waves.get(handles);
    if (!w) waves.set(handles, (w = newWave(handles, handle)));
    else if (w.state === 'wait' && now() >= w.retryAt) ask(w);
    return w.state === 'local' ? null : w.state === 'stood' || w.state === 'placed';
  }

  function stand(w, m) {
    w.state = 'stood';
    stoodRequests.set(m.requestId, now());
    remember(w.questUid, w.questName);
    const n = Math.min(w.handles.length, m.foeIds.length);
    for (let i = 0; i < n; i++) bindOne(m.foeIds[i], w.handles[i].behaviour, m.questUid);
  }

  /** The server's word on a quest wave (ServerQuestFoes): my ask's bodies (a delta bound by its request id), a replay of
   *  my own wave (the whole list, re-bound by the quest's name and the Foe's symbol), a party member's wave (the whole
   *  list, whose deaths my copy counts by name) or its end. */
  function questFoes(m) {
    if (destroyed || !m) return;
    const mine = !!m.requestId || m.clientUid > 0;   // only the owner's copies name its ask or its own quest
    if (m.done) { endWave(m.questUid); return; }
    if (!mine) { if (!memberWaves.has(m.questUid)) memberWaves.set(m.questUid, { questName: m.questName, symbol: m.symbol, credited: new Set() }); return; }
    if (m.requestId) {
      if (stoodRequests.has(m.requestId)) return;   // the answer kept under the same id, said again
      const w = asking.get(m.requestId);
      if (w) { stand(w, m); return; }
      stoodRequests.set(m.requestId, now());   // an ask this host gave up on stood after all: its bodies are bound by name below
    }
    rebind(m);
  }

  function rebind(m) {
    const mach = machineNow();
    if (!mach) { parked.push(m); return; }
    remember(m.clientUid, m.questName);
    const quest = ownQuestNamed(mach, m.clientUid, m.questName);
    if (!quest) { sendDone({ questUid: m.clientUid, questName: m.questName, symbol: m.symbol, why: QUEST_DONE_WHY.ENDED }); return; }   // its seat back at once
    for (const id of m.foeIds) if (!bound.has(id)) bindOne(id, ownQuestBehaviour(mach, quest, m.symbol), m.questUid);
  }

  function endWave(wireUid) {
    memberWaves.delete(wireUid);
    const ids = ownWaves.get(wireUid);
    if (!ids) return;
    ownWaves.delete(wireUid);
    for (const id of ids) {
      const e = bound.get(id);
      if (!e || e.host.dead) continue;   // a body that died still counts its kill on the next frame
      bound.delete(id);
      e.behaviour.notifyDestroyed();
    }
  }

  /** A hidden Foe or a death trigger ends the symbol's whole wave on the server, once. */
  function endSymbol(b, why) {
    const quest = b?.targetQuest ?? machineNow()?.getQuest?.(b?.questUID) ?? null;
    const symbol = b?.targetSymbol?.name ?? '';
    const k = `${b?.questUID}|${symbol}`;
    if (!quest || ending.has(k)) return;
    ending.add(k);
    sendDone({ questUid: b.questUID, questName: quest.questName, symbol, why });
  }

  /** The quest ended: every wave the server stands for it ends with it, and its declaration with them. */
  function ended(quest) {
    const name = quest?.uid ? asked.get(quest.uid) : undefined;
    if (name === undefined || destroyed) return;
    asked.delete(quest.uid);
    sendDone({ questUid: quest.uid, questName: quest.questName ?? name, symbol: '', why: QUEST_DONE_WHY.ENDED });
  }

  function sendDone(word) {
    if (destroyed || !session?.sendQuestDone || !(word.questUid > 0)) return;
    stats.dones++;
    Promise.resolve(session.sendQuestDone(word)).then((r) => {
      if (destroyed) return;
      if (r?.status === 'REJECTED' && r.reason === ActionReason.NOT_YOURS) dones.push({ word, at: Infinity });
      else if (r?.status === 'UNKNOWN') dones.push({ word, at: now() + gapMs() });
    }, (e) => console.warn('[quest] a quest wave end failed:', e?.message ?? e));
  }

  /** The server's word that a foe died: my own body's kill is counted by its behaviour on the next frame and its held
   *  items are mine; a party member's wave's body is counted on my copy of the same quest, by name, once. */
  function foeDied(e) {
    if (destroyed || !e) return;
    const id = String(e.foeId ?? '');
    const b = bound.get(id);
    if (b) { b.host.dead = true; return; }   // its behaviour drains the quest's queues, counts the kill and hands the items on the next frame
    if (e.questOwner && e.questOwner === session?._ownEntity) return;   // my own wave's body, not yet bound here (its replay binds it): never counted as a partner's kill
    const mw = e.questName ? memberWaves.get(e.questUid) : null;
    if (!mw || mw.credited.has(id)) return;   // no wave my party was told of: a stranger's foe
    mw.credited.add(id);
    const foe = partyQuestFoe(machineNow(), { q: e.questName, s: e.questSymbol || mw.symbol });
    if (!foe) return;
    if (!foe.injuredTrigger) foe.setInjured?.();   // a kill is a blow landed: the injury first, as the behaviour's own update sets it
    foe.incrementKills?.();
  }

  function grant(b) {
    if (b.granted) return;
    b.granted = true;
    const give = machineNow()?.deps?.giveItemToPlayer;
    for (const item of b.host.items) give?.(item);
  }

  /** The partition stood again: an end the daemon refused while its roster lagged the restore is said again. */
  function restored() {
    if (destroyed) return;
    for (const d of dones.splice(0)) {
      if (d.at === Infinity) sendDone(d.word);
      else dones.push(d);
    }
  }

  function frame() {
    if (destroyed) return;
    if (parked.length && machineNow()) for (const m of parked.splice(0)) rebind(m);
    const t = now(), kept = rowMs('quest.resend_cache_s');
    for (let i = dones.length - 1; i >= 0; i--) if (dones[i].at <= t) sendDone(dones.splice(i, 1)[0].word);
    for (const [rid, at] of stoodRequests) if (t - at > kept) stoodRequests.delete(rid);
    for (const [id, e] of bound) {
      // a handle the building's arm stood before its turn here came is that body's now: the server's body counts nothing
      if (e.behaviour.host !== e.host) { bound.delete(id); continue; }
      if (!e.host.dead && foeRow(id)?.dead) e.host.dead = true;
      e.behaviour.update();
      if (e.host.dead) grant(e);
      if (e.behaviour.isComponentDestroyed || (e.host.dead && e.behaviour.isFoeDead)) bound.delete(id);
    }
  }

  const chained = { died: session?.onFoeDied ?? null, restored: session?.onRestored ?? null, quest: session?.onQuestFoes ?? null };
  const onDied = (e) => { chained.died?.(e); foeDied(e); };
  const onRestored = (e) => { chained.restored?.(e); restored(); };
  const onQuest = (m) => { chained.quest?.(m); questFoes(m); };
  if (session) { session.onFoeDied = onDied; session.onRestored = onRestored; session.onQuestFoes = onQuest; }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    for (const e of bound.values()) e.behaviour.notifyDestroyed();
    bound.clear(); ownWaves.clear(); memberWaves.clear(); asking.clear(); dones.length = 0; parked.length = 0;
    if (!session) return;
    if (session.onFoeDied === onDied) session.onFoeDied = chained.died;
    if (session.onRestored === onRestored) session.onRestored = chained.restored;
    if (session.onQuestFoes === onQuest) session.onQuestFoes = chained.quest;
  }

  return { hosts, place, ended, frame, questFoes, foeDied, restored, destroy, bound, stats };
}

/** The wave's number for the router's logs: its action's count of waves come, plus this one. */
function waveNumber(quest, symbol) {
  for (const task of quest?.tasks?.values?.() ?? []) {
    for (const a of task.actions ?? []) if (a?.typeName === 'CreateFoe' && a.foeSymbol?.name === symbol) return (a.spawnCounter ?? 0) + 1;
  }
  return 0;
}
