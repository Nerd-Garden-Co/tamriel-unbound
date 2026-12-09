// The Penwick minions' host: the registry, per-frame guide, activation, reposition on a load and rest. The law is
// systems/penwick/minion.js and minionEquip.js; this keeps each minion's record and answers acts the scene lands.
// `deps` is the world as the host sees it, scripted in the pins.
import * as L from '../../systems/penwick/minion.js';
import { checkEquipment } from '../../systems/penwick/minionEquip.js';
import { PENWICK_TUNABLES as T } from '../../systems/penwick/penwickTunables.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const DOWN = [0, -1, 0];

export function createPenwickMinions(deps) {
  const minions = [];
  let acts = [];
  const emit = (a) => { acts.push(a); return a; };
  const player = () => deps.player();
  const settings = () => deps.settings();

  const name = (m) => { const e = deps.entity(m.id); emit({ act: 'name', id: m.id, name: L.minionName(e.team, m.isFollower, e.name) }); };
  function initialize(id, isFollower) {
    const p = player();
    const init = L.initialize({ isFollower, playerPos: p.pos, time: deps.now() });
    const m = { id, isFollower, isBeingPushed: false, pushUntil: null, proxyPos: [0, 0, 0], lastSeenPlayerPosition: init.lastSeenPlayerPosition, lastEquipTime: init.lastEquipTime, lastQuestTargetCheckTime: 0, lastRegenerateTime: 0, sensesEnabled: true, target: 'none' };
    minions.push(m);
    name(m);
    emit({ act: 'proxy', id, pos: [0, 0, 0], layer: init.proxyTargetLayer });
    emit({ act: 'senses', id, sight: init.sight, hearing: init.hearing });
    return m;
  }
  /** [::GetMinions]: the dead and the inactive dropped. */
  function getMinions() {
    for (let i = minions.length - 1; i >= 0; i--) { const e = deps.entity(minions[i].id); if (!e || !e.active) minions.splice(i, 1); }
    return minions.slice();
  }
  const followerCount = () => getMinions().filter((m) => m.isFollower).length;
  const canAdd = () => L.canAddFollower(followerCount(), player().willpower);
  /** [::CanSee] through [::HasPath]: the ray from the lifted feet; `entitiesPass` lets a ray stopped by an entity count as clear. */
  function canSee(m, pos, entitiesPass) {
    const from = L.sightOrigin(deps.entity(m.id).pos);
    const d = sub(pos, from);
    const dist = Math.hypot(...d);
    const hit = deps.ray(from, L.normalized(d), dist, 'default');
    return L.hasPath(hit, entitiesPass);
  }
  function clearTarget(m) { m.target = 'none'; emit({ act: 'target', id: m.id, target: null }); }

  function maintainControl(m) {
    const e = deps.entity(m.id);
    const r = L.maintainControl({ team: e.team, willpower: player().willpower, maxHealth: e.maxHealth, roll: deps.roll() });
    if (r.change === 'reclaimed') { emit({ act: 'team', id: m.id, team: r.team }); clearTarget(m); emit({ act: 'secondary', id: m.id, target: null }); }
    if (r.kept) return true;
    minions.splice(minions.indexOf(m), 1);
    name(m);
    emit({ act: 'senses', id: m.id, sight: r.sight, hearing: r.hearing });
    emit({ act: 'volume', id: m.id, mute: false, volume: settings().soundVolume });
    emit({ act: 'hud', text: r.text, args: [e.name] });
    emit({ act: 'sensesEnabled', id: m.id, enabled: r.sensesEnabled });
    emit({ act: 'destroyProxy', id: m.id });
    emit({ act: 'destroyComponent', id: m.id });
    return false;
  }

  function startFollow(m, s) {
    m.sensesEnabled = false;
    m.proxyPos = s.proxyPos;
    m.target = 'proxy';
    emit({ act: 'sensesEnabled', id: m.id, enabled: false });
    emit({ act: 'proxyMove', id: m.id, pos: s.proxyPos });
    emit({ act: 'target', id: m.id, target: 'proxy' });
    emit({ act: 'secondary', id: m.id, target: 'proxy' });
    emit({ act: 'known', id: m.id, pos: s.knownPos });
    emit({ act: 'giveUp', id: m.id, timer: s.giveUpTimer });
  }
  /** [::DoFollow] over the law: the view read off the world, the acts landed. */
  function doFollow(m) {
    const e = deps.entity(m.id);
    const p = player();
    const reach = T['penwick.minion.enemyScanRadius'];
    const rows = deps.entities(e.pos, reach);
    const entities = rows.map((r) => ({ pos: r.pos, team: r.team, entityType: r.entityType, motorHostile: r.motorHostile, visible: canSee(m, r.pos, false) }));
    const t = m.target !== 'none' && m.target !== 'proxy' ? deps.entity(m.target) : null;
    const view = { playerPos: p.pos, playerForward: p.forward, selfPos: e.pos, motorPos: e.pos, frameCount: deps.frame(), entities, targetInSight: t ? t.inSight === true : false, targetPos: t ? t.pos : e.pos, targetMotorHostile: t ? t.motorHostile : null, targetSensesTarget: t ? t.hasTarget : null, autoTeleport: settings().autoTeleport, teleportProbes: null, lastSeenPlayerPosition: m.lastSeenPlayerPosition };
    const far = L.distance(p.pos, e.pos) > T['penwick.minion.teleportDistance'] && view.autoTeleport && L.angleBetween(L.normalized(sub(p.pos, e.pos)), p.forward) < T['penwick.minion.teleportBehindAngle'];
    if (!far) view.teleportProbes = { backBlocked: false, occupied: false, grounded: false };
    else {
      const plan = L.teleportBehindPlayer({ playerPos: p.pos, playerForward: p.forward }, { backBlocked: false, occupied: false, grounded: true });
      const backBlocked = deps.ray(p.pos, [-p.forward[0], -p.forward[1], -p.forward[2]], plan.backProbe, 'any') !== null;
      const occupied = backBlocked ? false : deps.overlap(plan.spot, plan.clearRadius);
      const grounded = backBlocked || occupied ? false : deps.ray(e.pos, DOWN, plan.groundProbe, 'any') !== null;
      view.teleportProbes = { backBlocked, occupied, grounded };
    }
    const state = m.target === 'none' ? 'none' : m.target === 'proxy' ? 'proxy' : 'entity';
    const r = L.doFollow({ sensesEnabled: m.sensesEnabled, target: state }, view, deps.roll);
    for (const a of r.acts) {
      if (a.act === 'clearSecondary') emit({ act: 'secondary', id: m.id, target: null });
      else if (a.act === 'targetEnemy') { m.target = rows[a.index].id; emit({ act: 'target', id: m.id, target: m.target }); }
      else if (a.act === 'startFollow') startFollow(m, a);
      else if (a.act === 'clearTarget') clearTarget(m);
      else if (a.act === 'resetKnown') emit({ act: 'known', id: m.id, pos: null });
      else if (a.act === 'teleport' && a.ok) emit({ act: 'teleport', id: m.id, pos: a.spot, rotation: 'player', align: a.align });
    }
    m.sensesEnabled = r.state.sensesEnabled;
    if (r.acts.some((a) => a.act === 'targetEnemy')) emit({ act: 'sensesEnabled', id: m.id, enabled: true });
    emit({ act: 'classic', id: m.id, on: r.state.wouldBeSpawnedInClassic });
    if (r.state.hearing !== null) { emit({ act: 'hearing', id: m.id, hearing: r.state.hearing }); emit({ act: 'detected', id: m.id }); }
  }

  function checkEquip(m) {
    const e = deps.entity(m.id);
    const r = checkEquipment({ time: deps.now(), lastEquipTime: m.lastEquipTime, minion: { mobileId: e.mobileId, equipped: e.equipped }, containers: deps.loot(e.pos, T['penwick.minion.lootReach']), bag: e.items });
    if (!r.due) return;
    m.lastEquipTime = r.lastEquipTime;
    if (r.grab) {
      const boxes = deps.loot(e.pos, r.reach);
      const box = boxes[r.grab.container];
      emit({ act: 'take', id: m.id, loot: box.id, item: r.grab.item });
      emit({ act: 'hud', text: r.grab.text, args: [e.name, box.items[r.grab.item].name ?? null] });
      if (r.grab.removeContainer) emit({ act: 'removeLoot', loot: box.id });
    } else if (r.equip) {
      emit({ act: 'unequip', id: m.id, slot: r.equip.slot });
      emit({ act: 'equip', id: m.id, item: r.equip.item });
      emit({ act: 'hud', text: r.equip.text, args: [e.name, e.items[r.equip.item].name ?? null] });
    }
  }
  function questTargets(m) {
    const e = deps.entity(m.id);
    const rows = deps.entities(e.pos, T['penwick.minion.questReach']);
    const r = L.questTargetsAttackable({ time: deps.now(), lastCheckTime: m.lastQuestTargetCheckTime, entities: rows });
    if (!r.due) return;
    m.lastQuestTargetCheckTime = r.lastCheckTime;
    for (const i of r.indices) emit({ act: 'attackable', target: rows[i].id });
  }
  /** [::Guide]. */
  function guide(m) {
    const p = player();
    const g = L.guide({ seesPlayer: canSee(m, p.pos, true), playerPos: p.pos, isBeingPushed: m.isBeingPushed, isFollower: m.isFollower });
    if (g.rememberPlayer) m.lastSeenPlayerPosition = g.rememberPlayer;
    if (g.chaseProxy) { clearTarget(m); emit({ act: 'hostileTo', id: m.id, target: 'proxy' }); emit({ act: 'sensesEnabled', id: m.id, enabled: false }); }
    else if (g.follow) doFollow(m);
    const v = L.minionVolume(settings().volume, settings().soundVolume);
    emit({ act: 'volume', id: m.id, ...v });
    checkEquip(m);
    questTargets(m);
  }
  function regenerate(m) {
    const r = L.regenerate({ lastRegenerateTime: m.lastRegenerateTime, time: deps.now() });
    if (!r.regenerate) return;
    m.lastRegenerateTime = r.lastRegenerateTime;
    emit({ act: 'heal', id: m.id, health: r.health, fatigue: r.fatigue, magicka: r.magicka });
  }

  return {
    minions,
    /** The frame's acts, drained. */
    drain() { const a = acts; acts = []; return a; },
    /** [::InitializeOnLoad]: rows {id, name}. */
    initializeOnLoad(rows) { for (const r of rows) { const k = L.minionKindFromName(r.name); if (k) initialize(r.id, k.isFollower); } },
    /** [::AddNewMinion]: an ally only, a follower while the cap allows. */
    addNewMinion(id) { if (deps.entity(id).team !== L.ALLY_TEAM) return null; return initialize(id, canAdd()); },
    getMinions,
    followerCount,
    maxFollowers: () => L.maxFollowers(player().willpower),
    /** [::Rest]. */
    rest() { for (const m of getMinions()) { const e = deps.entity(m.id); emit({ act: 'fill', id: m.id, ...L.rest(e) }); } },
    /** [::GuideMinions]: the frame. */
    guideMinions() {
      const now = deps.now();
      for (const m of getMinions()) if (m.pushUntil !== null && now >= m.pushUntil) { m.pushUntil = null; m.isBeingPushed = false; }
      const turned = L.renegadeChecks(getMinions(), player().willpower, deps.roll);
      for (const i of turned) emit({ act: 'hostileTo', id: minions[i].id, target: 'player' });
      for (const m of getMinions()) {
        if (!maintainControl(m)) continue;
        guide(m);
        if (settings().regenerate) regenerate(m);
      }
    },
    /** [::Activate]: Talk toggles, a near Grab pushes; the act's answer. */
    activate(id, mode, distance) {
      const m = minions.find((x) => x.id === id);
      if (!m) return false;
      const r = L.activate({ mode, distance, isFollower: m.isFollower, followerCount: followerCount(), willpower: player().willpower });
      if (!r.handled) return false;
      if (r.isFollower !== m.isFollower) { m.isFollower = r.isFollower; name(m); }
      if (r.clearTarget) clearTarget(m);
      if (r.text) emit({ act: 'hud', text: r.text, args: [] });
      if (r.push) {
        const e = deps.entity(m.id);
        const p = player();
        const dir = L.normalized(sub(e.pos, p.pos));
        const push = L.pushTarget(e.pos, p.pos, deps.ray(e.pos, dir, T['penwick.minion.pushProbe'], 'any'));
        m.proxyPos = push.proxyPos;
        m.isBeingPushed = true;
        m.pushUntil = deps.now() + push.seconds;
        emit({ act: 'proxyMove', id: m.id, pos: push.proxyPos });
      }
      return true;
    },
    /** [::RepositionFollowers]: a follower far from the player on a load, moved to a spot that stands. */
    repositionFollowers() {
      const p = player();
      for (const m of getMinions()) {
        if (!m.isFollower) continue;
        const e = deps.entity(m.id);
        if (!L.repositionDue(p.pos, e.pos)) continue;
        const probe = L.REPOSITION_PROBE();
        const c = L.repositionCandidates(p.pos, deps.roll);
        const i = L.repositionPick(c, (spot) => {
          const grounded = deps.ray(spot, DOWN, probe.groundProbe, 'any') !== null;
          if (!grounded) return { grounded, clear: false, path: false };
          const clear = !deps.capsule([spot[0], spot[1] + probe.capsuleHalf, spot[2]], [spot[0], spot[1] - probe.capsuleHalf, spot[2]], probe.capsuleRadius);
          if (!clear) return { grounded, clear, path: false };
          const d = sub(p.pos, spot);
          return { grounded, clear, path: L.hasPath(deps.ray(spot, L.normalized(d), Math.hypot(...d), 'default'), true) };
        });
        if (i !== null) emit({ act: 'move', id: m.id, pos: c[i] });
      }
    },
  };
}
