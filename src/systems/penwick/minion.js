// MB-L3c: The Penwick Papers' minion law off the IL [PenwickMinion::Initialize, ::SetMinionObjectName, ::GetMaxFollowers,
// ::CanAddFollower, ::CheckForRenegadeMinions, ::MaintainControl, ::Regenerate, ::Guide, ::DoFollow, ::StartFollowPlayer,
// ::TargetNearbyEnemies, ::CanSee, ::HasPath, ::TeleportBehindPlayer, <Push>d__41, ::Activate, <RepositionCoroutine>d__29,
// ::SetMinionVolume, ::MakeQuestTargetsAttackable, ::Rest, ::InitializeOnLoad]. The rays, capsules, the proxy target
// object, the senses component and the motor are the host's; the law hands in what they answered.
import { PENWICK_TUNABLES } from './penwickTunables.js';

const T = PENWICK_TUNABLES;
const EPS = 1e-5;
const toDeg = 180 / Math.PI;

export const MINION_PREFIX = Object.freeze({ minion: 'Penwick Minion', follower: 'Penwick Follower', renegade: 'Penwick Renegade' });
export const ALLY_TEAM = 1;
export const PLAYER_ENTITY_TYPE = 1;
export const ACTIVATE_MODE = Object.freeze({ steal: 0, grab: 1, info: 2, talk: 3 });
export const WILLPOWER = 2;
export const MINION_TEXT = Object.freeze({ Following: 'Following', NotFollowing: 'NotFollowing', NotEnoughWillpower: 'NotEnoughWillpower', MinionGoesRenegade: 'MinionGoesRenegade' });
export const TARGET = Object.freeze({ none: 'none', proxy: 'proxy', entity: 'entity' });

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const length = (a) => Math.hypot(a[0], a[1], a[2]);
/** Unity's Vector3.normalized: zero under kEpsilon. */
export const normalized = (a) => { const m = length(a); return m > EPS ? scale(a, 1 / m) : [0, 0, 0]; };
/** Unity's Vector3.Distance, a single. */
export const distance = (a, b) => Math.fround(length(sub(a, b)));
/** Unity's Vector3.Angle in degrees (|SignedAngle| about any axis). */
export function angleBetween(a, b) {
  const d = length(a) * length(b);
  if (d < 1e-15) return 0;
  return Math.acos(Math.min(Math.max(dot(a, b) / d, -1), 1)) * toDeg;
}
/** Random.Range(min, max) on singles. */
export const rangeFloat = (roll, min, max) => Math.fround(min + roll * (max - min));
/** Dice100.SuccessRoll(chance). */
export const dice100 = (roll, chance) => Math.trunc(roll * 100) < chance;

/** [::SetMinionObjectName]: the object's name by team and allegiance. */
export function minionName(team, isFollower, enemyName) {
  if (team !== ALLY_TEAM) return `${MINION_PREFIX.renegade}[${enemyName}]`;
  return `${isFollower ? MINION_PREFIX.follower : MINION_PREFIX.minion}[${enemyName}]`;
}

/** [::InitializeOnLoad]: a saved object's prefix says whether it was a minion or a follower; null for neither. */
export function minionKindFromName(name) {
  if (name.startsWith(MINION_PREFIX.minion)) return { isFollower: false };
  if (name.startsWith(MINION_PREFIX.follower)) return { isFollower: true };
  return null;
}

/** [::Initialize]: the senses, the remembered player spot and the first equipment check's delay. */
export function initialize({ isFollower, playerPos, time }) {
  return { isFollower, sight: T['penwick.minion.sight'], hearing: T['penwick.minion.hearing'], lastSeenPlayerPosition: playerPos, lastEquipTime: Math.fround(time + T['penwick.minion.firstEquipDelay']), proxyTargetLayer: 3 };
}

/** [::GetMaxFollowers]: Willpower / 30. */
export const maxFollowers = (willpower) => Math.trunc(willpower / T['penwick.minion.maxFollowersWillpowerDivisor']);
/** [::CanAddFollower]. */
export const canAddFollower = (followerCount, willpower) => followerCount < maxFollowers(willpower);

/** [::CheckForRenegadeMinions]: over the cap, every follower turns on the player on Dice100(50); the indices that turn. */
export function renegadeChecks(minions, willpower, rolls) {
  const followers = minions.filter((m) => m.isFollower).length;
  if (followers <= maxFollowers(willpower)) return [];
  const out = [];
  minions.forEach((m, i) => { if (m.isFollower && dice100(rolls(), T['penwick.minion.renegadeChance'])) out.push(i); });
  return out;
}

/**
 * [::MaintainControl]: an ally stays; a stray is reclaimed on Dice100(Willpower - MaxHealth / 5) with its targets cleared,
 * else it is a renegade with wide senses, the volume restored, the word, and the component gone.
 */
export function maintainControl({ team, willpower, maxHealth, roll }) {
  if (team === ALLY_TEAM) return { kept: true, change: null };
  const chance = willpower - Math.trunc(maxHealth / T['penwick.minion.controlHealthDivisor']);
  if (dice100(roll, chance)) return { kept: true, change: 'reclaimed', chance, team: ALLY_TEAM, clearTargets: true };
  return { kept: false, change: 'renegade', chance, sight: T['penwick.minion.renegadeSight'], hearing: T['penwick.minion.renegadeHearing'], sensesEnabled: true, text: MINION_TEXT.MinionGoesRenegade };
}

/** [::Regenerate]: a point of each pool every 10 seconds. */
export function regenerate({ lastRegenerateTime, time }) {
  if (!(lastRegenerateTime < Math.fround(time - T['penwick.minion.regenerateInterval']))) return { regenerate: false, lastRegenerateTime };
  return { regenerate: true, lastRegenerateTime: time, health: T['penwick.minion.regenerateHealth'], fatigue: T['penwick.minion.regenerateFatigue'], magicka: T['penwick.minion.regenerateMagicka'] };
}

/** [::Rest]: every minion filled. */
export const rest = (minion) => ({ magicka: minion.maxMagicka, fatigue: minion.maxFatigue, health: minion.maxHealth });

/** [::HasPath]: a clear ray, or (when asked) a ray stopped by an entity. hit: null | { isEntity }. */
export const hasPath = (hit, entitiesPass) => (hit === null ? true : entitiesPass ? hit.isEntity === true : false);
/** [::CanSee]: the ray leaves the feet lifted 0.7. */
export const sightOrigin = (selfPos) => [selfPos[0], selfPos[1] + T['penwick.minion.eyeHeight'], selfPos[2]];

/** [::Guide]: the player's spot remembered when seen; a pushed minion chases the proxy with its senses off, a follower follows. */
export function guide({ seesPlayer, playerPos, isBeingPushed, isFollower }) {
  return { rememberPlayer: seesPlayer ? playerPos : null, chaseProxy: isBeingPushed, follow: !isBeingPushed && isFollower };
}

/** [::DoFollow]: the follow distance 2.5 + Random.Range(-0.3, 0.7). */
export const followDistance = (roll) => Math.fround(T['penwick.minion.followDistance'] + rangeFloat(roll, T['penwick.minion.followJitterMin'], T['penwick.minion.followJitterMax']));

/**
 * [::TargetNearbyEnemies]: the nearest hostile within 10 the minion can see, never an ally or the player; a motorless
 * thing counts. Rows: { pos, team, entityType, motorHostile: true|false|null, visible }. The index or null.
 */
export function targetNearbyEnemies(motorPos, entities) {
  let best = T['penwick.minion.enemyScanBest'];
  let chosen = null;
  entities.forEach((e, i) => {
    if (e.team === ALLY_TEAM || e.entityType === PLAYER_ENTITY_TYPE) return;
    if (e.motorHostile === false) return;
    if (!e.visible) return;
    const d = distance(e.pos, motorPos);
    if (!(d < best)) return;
    chosen = i;
    best = d;
  });
  return chosen;
}

/** [::StartFollowPlayer]: the senses off, the proxy a step past the remembered spot, every known position there. */
export function startFollowPlayer(selfPos, lastSeenPlayerPosition) {
  const proxyPos = add(lastSeenPlayerPosition, normalized(sub(lastSeenPlayerPosition, selfPos)));
  return { sensesEnabled: false, proxyPos, target: TARGET.proxy, secondary: TARGET.proxy, knownPos: proxyPos, giveUpTimer: T['penwick.minion.giveUpTimer'] };
}

/**
 * [::TeleportBehindPlayer]: the spot two back and one up; refused when a ray behind the player is stopped, the spot is
 * occupied, or the minion's own ground is not under it. probes: { backBlocked, occupied, grounded }.
 */
export function teleportBehindPlayer({ playerPos, playerForward }, probes) {
  const spot = add(sub(playerPos, scale(playerForward, T['penwick.minion.teleportBehindOffset'])), [0, 1, 0]);
  const plan = { spot, backProbe: T['penwick.minion.teleportBackProbe'], clearRadius: T['penwick.minion.teleportClearRadius'], groundProbe: T['penwick.minion.teleportGroundProbe'], align: T['penwick.minion.teleportAlign'] };
  if (probes.backBlocked) return { ...plan, ok: false, failed: 'back' };
  if (probes.occupied) return { ...plan, ok: false, failed: 'occupied' };
  if (!probes.grounded) return { ...plan, ok: false, failed: 'ground' };
  return { ...plan, ok: true, failed: null, rotation: 'player' };
}

/**
 * [::DoFollow]: the frame of a follower. state: { sensesEnabled, target: none|proxy|entity }. view: { playerPos,
 * playerForward, selfPos, motorPos, frameCount, entities (targetNearbyEnemies rows), targetInSight, targetPos,
 * targetMotorHostile: true|false|null, targetSensesTarget: true|false|null, autoTeleport, teleportProbes,
 * lastSeenPlayerPosition }. rolls: the follow jitter first. Returns the next state and the acts in the IL's order.
 */
export function doFollow(state, view, rolls) {
  const acts = [];
  const dist = distance(view.playerPos, view.selfPos);
  const follow = followDistance(rolls());
  let { sensesEnabled, target } = state;
  let wouldBeSpawnedInClassic = false;
  acts.push({ act: 'clearSecondary' });
  const startFollow = () => {
    const s = startFollowPlayer(view.selfPos, view.lastSeenPlayerPosition);
    sensesEnabled = false;
    target = TARGET.proxy;
    acts.push({ act: 'startFollow', ...s });
  };
  if (!sensesEnabled) {
    if (view.frameCount % T['penwick.minion.scanFrames'] === 0) {
      const found = targetNearbyEnemies(view.motorPos, view.entities);
      if (found !== null) {
        acts.push({ act: 'targetEnemy', index: found });
        target = TARGET.entity;
        sensesEnabled = true;
      }
    }
  } else if (target === TARGET.none) {
    if (dist > follow) startFollow();
  } else if (target === TARGET.proxy) {
    if (!(dist > follow)) {
      target = TARGET.none;
      acts.push({ act: 'clearTarget' }, { act: 'resetKnown' });
    } else startFollow();
  } else {
    if (!view.targetInSight && distance(view.selfPos, view.targetPos) > T['penwick.minion.lostTargetDistance']) {
      target = TARGET.none;
      acts.push({ act: 'clearTarget' });
    } else if (view.targetMotorHostile === false && view.targetSensesTarget === false) {
      target = TARGET.none;
      acts.push({ act: 'clearTarget' });
    } else if (dist > T['penwick.minion.leashDistance']) startFollow();
    if (target !== TARGET.none) wouldBeSpawnedInClassic = true;
  }
  if (dist > T['penwick.minion.teleportDistance'] && view.autoTeleport) {
    const dir = normalized(sub(view.playerPos, view.selfPos));
    if (angleBetween(dir, view.playerForward) < T['penwick.minion.teleportBehindAngle']) {
      const t = teleportBehindPlayer(view, view.teleportProbes);
      acts.push({ act: 'teleport', ...t });
      if (t.ok) {
        target = TARGET.none;
        acts.push({ act: 'clearTarget' });
      }
    }
  }
  let hearing = null;
  let detectedTarget = false;
  if (target === TARGET.proxy) {
    hearing = T['penwick.minion.proxyHearing'];
    detectedTarget = true;
  }
  return { state: { sensesEnabled, target, wouldBeSpawnedInClassic, hearing, detectedTarget }, dist, follow, acts };
}

/** [<Push>d__41]: the proxy this short of a wall or terrain the ray from the player through the minion finds, else five out. */
export function pushTarget(selfPos, playerPos, hit) {
  const dir = normalized(sub(selfPos, playerPos));
  const proxyPos = hit && hit.solid ? sub(hit.point, scale(dir, T['penwick.minion.pushWallBack'])) : add(selfPos, scale(dir, T['penwick.minion.pushReach']));
  return { dir, probe: T['penwick.minion.pushProbe'], proxyPos, seconds: T['penwick.minion.pushSeconds'] };
}

/** [::Activate]: Talk toggles following (NotEnoughWillpower past the cap); a Grab within 2.5 pushes; else not handled. */
export function activate({ mode, distance: dist, isFollower, followerCount, willpower }) {
  if (mode === ACTIVATE_MODE.talk) {
    if (isFollower) return { handled: true, isFollower: false, clearTarget: true, text: MINION_TEXT.NotFollowing, push: false };
    if (canAddFollower(followerCount, willpower)) return { handled: true, isFollower: true, clearTarget: false, text: MINION_TEXT.Following, push: false };
    return { handled: true, isFollower, clearTarget: false, text: MINION_TEXT.NotEnoughWillpower, push: false };
  }
  if (mode === ACTIVATE_MODE.grab && !(dist > T['penwick.minion.pushActivateDistance'])) return { handled: true, isFollower, clearTarget: false, text: null, push: true };
  return { handled: false, isFollower, clearTarget: false, text: null, push: false };
}

/** [<RepositionCoroutine>d__29]: a follower six from the player on a load is moved; the 20 spots tried, in order. */
export const repositionDue = (playerPos, minionPos) => !(distance(playerPos, minionPos) < T['penwick.minion.repositionDistance']);
export function repositionCandidates(playerPos, rolls) {
  const out = [];
  const s = T['penwick.minion.repositionSpread'];
  for (let i = 0; i < T['penwick.minion.repositionTries']; i++) {
    const x = Math.fround(playerPos[0] + rangeFloat(rolls(), -s, s));
    const y = Math.fround(playerPos[1] + T['penwick.minion.repositionLift']);
    const z = Math.fround(playerPos[2] + rangeFloat(rolls(), -s, s));
    out.push([x, y, z]);
  }
  return out;
}
/** The first spot with ground under it, a clear capsule and a path to the player. probe(spot, i) -> { grounded, clear, path }. */
export function repositionPick(candidates, probe) {
  for (let i = 0; i < candidates.length; i++) {
    const r = probe(candidates[i], i);
    if (r.grounded && r.clear && r.path) return i;
  }
  return null;
}
export const REPOSITION_PROBE = () => ({ groundProbe: T['penwick.minion.repositionGroundProbe'], capsuleHalf: T['penwick.minion.repositionCapsuleHalf'], capsuleRadius: T['penwick.minion.repositionCapsuleRadius'] });

/** [::SetMinionVolume]: MinionSoundVolume 0 mutes; 1 and 2 scale the sound volume; else full. */
export function minionVolume(setting, soundVolume) {
  if (setting === 0) return { mute: true, volume: null };
  const k = setting === 1 ? T['penwick.minion.volumeLow'] : setting === 2 ? T['penwick.minion.volumeMid'] : T['penwick.minion.volumeFull'];
  return { mute: false, volume: Math.fround(soundVolume * k) };
}

/** [::MakeQuestTargetsAttackable]: every second, hostile quest foes within 5 become attackable by the AI. */
export function questTargetsAttackable({ time, lastCheckTime, entities }) {
  if (!(time >= Math.fround(lastCheckTime + T['penwick.minion.questCheckInterval']))) return { due: false, lastCheckTime, indices: [] };
  const indices = [];
  entities.forEach((e, i) => { if (e.isQuestTarget && !e.attackableByAI && e.motorHostile === true) indices.push(i); });
  return { due: true, lastCheckTime: time, reach: T['penwick.minion.questReach'], indices };
}
