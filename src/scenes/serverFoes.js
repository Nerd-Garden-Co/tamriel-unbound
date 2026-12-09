// @ts-check
// THE SERVER'S FOES ON THIS CLIENT. On the Go lane the foes are the server's: it spawns them, moves them, decides
// every blow both ways, kills them and drops their piles, and streams the rows (`GoSession.worldEntities`, the
// server's metres). This host only draws what the rows say, with the pieces every local foe is drawn with - the sprite
// machine and its sheets, the corpse flat, the hit flash and the wind-up glint, the target bar - and none of the local
// pool's motor. A row is played out as a peer is (serverFoesPlayout.js, the session's NET-SMOOTH law), its words
// become the sprite's edges (serverFoesState.js), and my swing at one is sent as an intent whose receipt alone plays the
// blow (serverFoesFeel.js): nothing here rolls damage, kills a foe or names what it carried. The offline pool
// (exteriorFoes.js) is untouched; this host stands only while the session is the Go lane.
import { MobileUnit } from '../characters/mobile/mobileUnit.js';
import { ENEMY_BASICS } from '../characters/enemy/enemyBasics.js';
import { idleSpriteHeight, spriteOriginY, enemyControllerHeight } from '../characters/enemy/enemyAnchor.js';
import { EnemySoundSource } from '../characters/enemy/enemySounds.js';
import { WEAPON_STATES } from '../characters/weaponStates.js';
import { WEAPON_REACH } from '../combat/playerWeapon.js';
import { kickReach } from '../combat/technique/kickLaw.js';
import { ARROW_MODEL_ID, arrowMatrix } from '../combat/arrowFlight.js';
import { bloodHit } from '../combat/blood/bloodDecals.js';
import { billboardSize, mobileBillboardSize } from '../world/rmbFlats.js';
import { mintCorpseMarker, playBodyFall } from './corpseMarker.js';
import { bloodCentre } from './hitEffects.js';
import { playEnemyClip, playerAttackGrunt, playPlayerVoice, zeroDamageHitSound, tickEnemySound, enemyMissSound, playerPainVoice } from './hostCombat.js';
import { hitSoundFor, ENEMY_HIT_VOLUME, PLAYER_HIT_VOLUME } from '../systems/soundClips.js';
import { flashPlayerDamage } from '../ui/damageFlash.js';
import { foeHitFlash, setBatchHitFlash, setBatchGlint, prefersReducedMotion } from '../systems/hitFlash.js';
import { createBloodNDirtHost, seedOfId } from '../combat/bloodNDirtHost.js';
import { glintStrength } from '../ai/tells.js';
import { BLOW_COLOR } from '../ai/foeBlows.js';
import { eliteSize } from '../systems/eliteFoes.js';
import { wildGiantSize } from '../systems/wild/wildZone.js';
import { missileArchive, MISSILE_SPEED, MISSILE_LIFESPAN_S, MISSILE_COLLIDER_RADIUS, BODY_CAPSULE_RADIUS, playerShotOrigin } from '../systems/spellcast.js';
import { getItem, spendAmmoFor, ARROW_TEMPLATE } from '../systems/inventory.js';
import { MISSILE_FPS } from '../render/flatAnimation.js';
import { markFoeStruck, markFoeThreat, FOE_TARGET_SECONDS } from '../ui/hud/hudFoeTarget.js';
import { reportPlayerKill } from '../systems/playerKills.js';
import { UNITS_PER_M, GO_DEFAULT_SIM_HZ } from '../net/goGateway.js';
import { createPlayout, arrive, drawnAt, cushionFloorMs, foePose } from './serverFoesPlayout.js';
import { foeWords, edgesOf, driveOf, foeEntity, isDead, PROJ_KIND } from './serverFoesState.js';
import { feelOf, RECEIPT_REASON, pileLostWord } from './serverFoesFeel.js';
import { foeTun } from './serverFoesTunables.js';
import { rulesetRows } from '../systems/rulesetRows.js';
import { askCheckpoint } from '../systems/online/onlineCheckpoint.js';
import { EQUIP_SLOTS } from '../characters/paperdoll/paperdoll.js';
import { createServerCasts, castItemWatch, bookWatch } from './serverFoesCast.js';
import { createServerRiders } from './serverRiders.js';
import { refuseLocalHealsWhen } from '../systems/playerHeal.js';

/** The stream's entity kinds this host draws. */
export const SERVER_FOE = 2;
export const SERVER_PROJECTILE = 5;

/** How far a struck foe's hit sound carries - the range every pool rings the player's blow at. */
const HIT_HEARD_M = 16;
const NO_EDGES = () => ({ striking: false, hurting: false, casting: false, ranged: false });
const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
/** The only weapon_type words the gateway buckets as a loose (ActionRanged); any other is judged as a swing. */
export const SERVER_BOWS = Object.freeze([129, 130]);
/** The round the bow's own spend would take (WeaponManager.cs:404-407): never a quest arrow, a conjured one first. */
const ROUND_PICK = { allowQuestItem: false, priorityToConjured: true };

/** The flight's own contact (sphereOverlapsCapsule) taken along the whole line at once, so the foe a loose is aimed at is
 *  the one the local shaft would have met; the distance of closest approach, or null. */
export function shaftMeets(o, u, reach, feet, h, bodyR = BODY_CAPSULE_RADIUS) {
  const half = Math.min(bodyR, h / 2), lo = feet[1] + half, hi = Math.max(lo, feet[1] + h - half);
  const ox = o[0] - feet[0], oz = o[2] - feet[2];
  const d2 = (t) => {
    const x = ox + u[0] * t, y = o[1] + u[1] * t, z = oz + u[2] * t, dy = y - Math.min(Math.max(y, lo), hi);
    return x * x + dy * dy + z * z;
  };
  const uu = u[0] * u[0] + u[1] * u[1] + u[2] * u[2], flat = u[0] * u[0] + u[2] * u[2];
  const toAxis = (y) => -(ox * u[0] + (o[1] - y) * u[1] + oz * u[2]) / uu;
  const at = [0, reach, toAxis(lo), toAxis(hi)];
  if (flat > 1e-12) at.push(-(ox * u[0] + oz * u[2]) / flat);
  let best = null, bestD = Infinity;
  for (const a of at) { const t = Math.min(Math.max(a, 0), reach), d = d2(t); if (d < bestD) { best = t; bestD = d; } }
  const r = MISSILE_COLLIDER_RADIUS + bodyR;
  return bestD <= r * r ? best : null;
}

/**
 * @param {{ session: any, renderer: any, getTexture: (archive: number) => Promise<any>, uploadRecordFrame: (a: number, r: number, f: number) => void,
 *   toScene: (wire: {x: number, y: number, z: number}) => number[], collider?: any, audio?: any, hitEffects?: any, getGpuMesh?: ((id: number) => any)|null,
 *   playerEntity?: any, groundAt?: ((x: number, z: number) => number)|null, say?: (line: string) => void, tunables?: any, now?: () => number, rolls?: () => number,
 *   rscText?: ((id: number) => string|null)|null, drainFatigue?: ((n: number) => void)|null }} deps
 */
export function createServerFoes({ session, renderer, getTexture, uploadRecordFrame, toScene, collider = null, audio = null, hitEffects = null,
  getGpuMesh = null, playerEntity = null, groundAt = null, say = () => {}, tunables = null, now = () => performance.now(), rolls = Math.random, rscText = null, drainFatigue = null }) {
  /** @type {Map<string, any>} */
  const foes = new Map();
  /** @type {Map<string, any>} */
  const shots = new Map();
  /** @type {any[]} */
  const corpses = [];
  let destroyed = false;
  let lastStruck = null, lastStruckAt = -Infinity;
  const lateBows = [];   // bows whose shafts were answered still in flight: the late word (via 7) names the dose it spent
  const stats = { rows: 0, receipts: 0, unknownTypes: 0, unloaded: 0, failed: 0, lateShafts: 0, lateHits: 0 };   // what could not be drawn or settled, for the host's own readout
  const colliderNow = () => (typeof collider === 'function' ? collider() : collider);
  const tun = () => tunables ?? rulesetRows();   // read at each use: the account read may land after the host stands
  const clientTick = () => session?._goClientTick?.() ?? 0;
  const simHz = () => session?._goSimHz || GO_DEFAULT_SIM_HZ;
  // the right hand is where the server's sheet reads a blow's weapon and a loose's bow; the live table is read, none minted
  const handPiece = () => playerEntity?.equip?.slots?.[EQUIP_SLOTS.RightHand] ?? null;
  let inHand = handPiece();
  const castItemCame = castItemWatch(() => playerEntity?.items);
  const bookChanged = bookWatch(() => playerEntity?.spells);

  /**
   * The session's anchor places a server point as it places the peers (x and z in the wire's native units, y in the
   * scene's metres). A walker stands on the ground drawn here: the anchor is fixed once at the session's first word
   * of me and my motion is my own (the server's echo is advisory), so the server's height of me and the ground under
   * me part as I climb. A flyer, a shot and a body in the air keep the server's height.
   */
  function sceneOf(p, flyer = false) {
    const a = session?._anchor;
    if (!a) return null;
    const q = toScene({ x: a.x + p.x * UNITS_PER_M, y: a.y + p.y, z: a.z + p.z * UNITS_PER_M });
    if (!q) return null;
    if (!flyer && groundAt) { const g = groundAt(q[0], q[2]); if (Number.isFinite(g)) q[1] = g; }
    return q;
  }
  const isFlyer = (F) => { const b = F.basics?.behaviour; return b === 'Flying' || b === 'Aquatic'; };
  const floorFor = (p) => { const me = session?.serverPose; return cushionFloorMs(me && p ? dist3(me, p) : Infinity, tun()); };
  const bloodNDirt = createBloodNDirtHost();
  const riders = createServerRiders({ session, playerEntity, say, now, rscText, drainFatigue });
  const casts = createServerCasts({ session, playerEntity, foes, say, collider: colliderNow, struck: spellStruck, held: riders, ask: () => askCheckpoint(now()) });

  // ── the stream ──
  function take(ev) {
    if (destroyed || !ev) return;
    if (ev.gone != null) { gone(String(ev.gone)); return; }
    const e = ev.entity;
    if (!e) return;
    stats.rows++;
    if (e.type === SERVER_FOE) foeRow(e);
    else if (e.type === SERVER_PROJECTILE) shotRow(e);
  }

  function newFoe(e) {
    const basics = ENEMY_BASICS[e.foeType] ?? null;
    const F = { id: e.id, row: e, words: null, entity: {}, basics, playout: createPlayout(), latched: NO_EDGES(), windupFrom: 0,
      mobile: null, tex: null, archive: 0, idleH: 0, batch: null, sounds: null, feet: null, yaw: 0, drawn: false, dead: false,
      corpse: null, gone: false, stopUntil: 0, credited: false };
    if (!basics) { stats.unknownTypes++; return F; }
    // the server's chosen gender is not on its row yet: a human stands in the male sheet, never a local roll
    const gender = basics.affinity === 'Human' ? 'male' : 'unspecified';
    F.archive = basics.maleTexture;
    Promise.resolve(getTexture(F.archive)).then((tex) => {
      if (F.gone || destroyed) return;
      if (!tex) { stats.unloaded++; return; }
      F.tex = tex;
      F.idleH = idleSpriteHeight(tex);
      F.mobile = new MobileUnit(e.foeType, basics, (rec) => tex.getFrameCount(rec), rolls, gender);
      F.sounds = new EnemySoundSource(e.foeType, rolls);
      if (F.dead) mintCorpse(F);
      else F.batch = renderer.createBillboardBatch(F.archive, 0, { w: 1, h: 1 }, [[0, 0, 0]]);
    }).catch(() => { stats.unloaded++; });
    return F;
  }

  function foeRow(e) {
    let F = foes.get(e.id);
    if (!F) { F = newFoe(e); foes.set(e.id, F); }
    const at = now(), ct = clientTick();
    const prev = F.words, next = foeWords(prev, e);
    const edges = edgesOf(prev, next, ct);
    if (edges.striking) F.latched.striking = true;
    if (edges.hurting) F.latched.hurting = true;
    if (edges.casting) F.latched.casting = true;
    if (next.windupTick > ct && next.windupTick !== (prev?.windupTick ?? 0)) F.windupFrom = at;
    F.words = next; F.row = e;
    Object.assign(F.entity, foeEntity(next, e.id));
    if (!isDead(next)) arrive(F.playout, foePose(e), at, floorFor(e));
    if (edges.striking && next.target && next.target === session?._ownEntity) markFoeThreat(F);
    if (edges.died || (isDead(next) && !F.dead)) die(F);
  }

  function die(F) {
    F.dead = true;
    if (F.batch) { renderer.destroyBillboardBatch(F.batch); F.batch = null; }
    if (F.tex) mintCorpse(F);
  }

  function mintCorpse(F) {
    if (F.corpse || F.minting || F.corpseRefused) return;
    const at = sceneOf(F.row, isFlyer(F));
    if (!at) return;
    F.minting = true;
    const corpseTexture = F.mobile?.basics?.corpseTexture ?? F.basics?.corpseTexture;
    mintCorpseMarker({ renderer, getTexture, uploadRecordFrame, collider: colliderNow(), corpseTexture, feet: at, fallbackSize: billboardSize(F.tex, 0),
      stillDead: () => F.dead && !F.gone && !destroyed, sizeScale: eliteSize(F.entity) * wildGiantSize(F.entity) })
      .then((c) => {
        F.minting = false;
        if (!c) { F.corpseRefused = true; return; }
        if (F.gone || destroyed) { renderer.destroyBillboardBatch(c.batch); return; }
        c.from = at; F.corpse = c; corpses.push(c);
        playBodyFall(audio, c.pos);
      }).catch(() => { F.minting = false; F.corpseRefused = true; stats.unloaded++; });
  }

  /** A corpse lies where the server's row says; the scene's origin moving (a recentre) moves the row's scene point, and
   *  the flat - its centre baked into its buffer - is rebuilt there, by the same offset. */
  function placeCorpse(F) {
    const c = F.corpse;
    if (!c) { if (F.tex) mintCorpse(F); return; }
    const at = sceneOf(F.row, isFlyer(F));
    if (!at || (at[0] === c.from[0] && at[1] === c.from[1] && at[2] === c.from[2])) return;
    const d = [at[0] - c.from[0], at[1] - c.from[1], at[2] - c.from[2]];
    c.pos = [c.pos[0] + d[0], c.pos[1] + d[1], c.pos[2] + d[2]]; c.from = at;
    renderer.destroyBillboardBatch(c.batch);
    c.batch = renderer.createBillboardBatch(c.archive, c.record, c.size, [c.pos]);
    c.batch.frame = 0;
  }

  function shotRow(e) {
    let P = shots.get(e.id);
    if (!P) {
      P = { id: e.id, kind: e.projKind, element: e.castElement, playout: createPlayout(), batch: null, tex: null, gpu: null, born: now(), pos: null, dir: [0, 0, 1], gone: false,
        mine: !!e.projOwner && (e.projOwner === session?._ownEntity || e.projOwner === session?.id) };   // my own shaft is drawn by the shot I loosed, never twice
      shots.set(e.id, P);
      const owner = foes.get(e.projOwner);
      if (owner && P.kind === PROJ_KIND.ARROW) owner.latched.ranged = true;
      if (P.kind === PROJ_KIND.SPELL) {
        const arch = missileArchive(P.element);
        P.archive = arch;
        Promise.resolve(getTexture(arch)).then((t) => {
          if (!t || P.gone || destroyed) return;
          P.tex = t; uploadRecordFrame(arch, 0, 0);
          P.size = billboardSize(t, 0);
          P.batch = renderer.createBillboardBatch(arch, 0, P.size, [[0, 0, 0]]);
          P.batch.frame = 0;
        }).catch(() => { stats.unloaded++; });
      } else if (P.kind === PROJ_KIND.ARROW && getGpuMesh) Promise.resolve(getGpuMesh(ARROW_MODEL_ID)).then((g) => { if (g && !P.gone) P.gpu = g; }).catch(() => { stats.unloaded++; });
    }
    const v = Math.hypot(e.vx, e.vy, e.vz);
    if (v > 0) P.dir = [e.vx / v, e.vy / v, e.vz / v];
    arrive(P.playout, foePose(e), now(), floorFor(e));
  }

  function gone(id, { quiet = false } = {}) {
    const F = foes.get(id);
    if (F) {
      F.gone = true; foes.delete(id);
      if (F.batch) renderer.destroyBillboardBatch(F.batch);
      if (F.corpse) { const i = corpses.indexOf(F.corpse); if (i >= 0) corpses.splice(i, 1); renderer.destroyBillboardBatch(F.corpse.batch); }
      if (lastStruck === id) lastStruck = null;
      return;
    }
    const P = shots.get(id);
    if (P) {
      P.gone = true; shots.delete(id);
      if (P.batch) renderer.destroyBillboardBatch(P.batch);
      if (!quiet && P.kind === PROJ_KIND.SPELL && P.pos) hitEffects?.showImpactFlash?.(P.archive, P.pos);   // the server took the missile away where it struck
    }
  }

  /** A reconnect empties the session's world without a word for each row it held, and the snapshot after it names
   *  only what is still there: whatever this host holds that the session no longer does is gone. */
  function sweep() {
    if (!foes.size && !shots.size) return;
    const live = new Set((session?.worldEntities ?? []).map((e) => e.id));
    for (const id of [...foes.keys(), ...shots.keys()]) if (!live.has(id)) gone(id, { quiet: true });
  }

  // ── the frame ──
  const _glint = [0, 0, 0, 0];
  function glintOf(F, t, ct, reduced) {
    const w = F.words;
    if (!w || !(w.windupTick > ct)) return null;
    const k = glintStrength((t - F.windupFrom) / 1000, (w.windupTick - ct) / simHz(), reduced);
    if (!(k > 0)) return null;
    _glint[0] = BLOW_COLOR[0]; _glint[1] = BLOW_COLOR[1]; _glint[2] = BLOW_COLOR[2]; _glint[3] = k;
    return _glint;
  }

  /** One frame: every living foe played out and posed, its edges spent; the corpses kept where their rows lie; the
   *  shots flown. `eye` the camera (the sheet's facing); `playerFeet` my feet in the scene (the foes' ambient voices). */
  function frame(dt, eye, playerFeet = null) {
    if (!active()) return;
    // the server judges my blows, and refuses a loose with no bow, by the sheet of my last landed checkpoint: a weapon
    // taken in hand is saved now rather than at the periodic checkpoint
    const hand = handPiece();
    if (hand !== inHand) { inHand = hand; askCheckpoint(now()); }
    if (castItemCame()) askCheckpoint(now());   // and an item's cast by that sheet's pack: a wand looted, bought or handed to me casts here at once
    if (bookChanged()) askCheckpoint(now());   // and a book cast by that sheet's book: a spell bought or made casts at once, not after two minutes
    casts.sync();
    riders.frame();
    const t = now(), ct = clientTick(), reduced = prefersReducedMotion(), nowS = t / 1000;
    sweep();
    bloodNDirt.frame(eye, { gameSeconds: 0 });
    for (const F of foes.values()) {
      F.drawn = false;
      if (F.dead) { placeCorpse(F); continue; }
      if (!F.mobile || !F.batch) continue;
      const s = drawnAt(F.playout, t);
      if (!s) continue;
      const feet = sceneOf(s, isFlyer(F));
      if (!feet) continue;
      F.feet = feet; F.yaw = s.yaw;
      const drive = driveOf(F.words, F.latched, { moving: s.mv > 0, clientTick: ct });
      F.latched = NO_EDGES();
      const o = F.mobile.update(t < F.stopUntil ? 0 : dt, drive, s.yaw, feet, eye ?? feet);
      F.mobile.doMeleeDamage = false; F.mobile.shootArrow = false;   // the server lands every blow; the sheet's strike marker is drawn, never spent
      if (drive.striking && F.sounds) playEnemyClip(audio, F.sounds.attack(), feet);
      const rkey = `${o.record}#${o.frame}`;
      if (!renderer.textures?.has?.(`${F.archive}_${rkey}`)) uploadRecordFrame(F.archive, o.record, o.frame);
      const sz = mobileBillboardSize(F.tex, o.record);
      const k = eliteSize(F.entity) * wildGiantSize(F.entity);
      F.batch.record = rkey;
      F.batch.size = { w: (o.flip ? -sz.w : sz.w) * k, h: sz.h * k };
      F.batch.origin = isFlyer(F) ? [feet[0], spriteOriginY(feet[1], F.idleH, sz.h * k, F.basics.behaviour), feet[2]] : feet;
      setBatchHitFlash(F.batch, foeHitFlash(F, nowS));
      setBatchGlint(F.batch, glintOf(F, t, ct, reduced));
      bloodNDirt.stamp(F.batch, { key: F, seed: seedOfId(F.id), frameKey: rkey, enemyId: F.entity.mobileType, bloodIndex: F.basics?.bloodIndex, affinity: F.basics?.affinity,
        health: F.entity.health, maxHealth: F.entity.maxHealth, feet, yaw: s.yaw, flying: F.basics?.behaviour === 'Flying', hunting: !!F.words?.target, ally: !!F.entity.companion });
      F.drawn = true;
      if (F.sounds && playerFeet) tickEnemySound(F.sounds, feet, playerFeet, dt, { audio, collider: colliderNow() });
    }
    for (const P of shots.values()) {
      const s = drawnAt(P.playout, t);
      P.pos = s ? sceneOf(s, true) : null;
      if (!P.pos || !P.batch) continue;
      const n = Math.max(1, P.tex?.getFrameCount?.(0) ?? 1);
      const fr = Math.floor(((t - P.born) / 1000) * MISSILE_FPS) % n;
      if (!renderer.textures?.has?.(`${P.archive}_0#${fr}`)) uploadRecordFrame(P.archive, 0, fr);
      P.batch.record = `0#${fr}`;
      P.batch.origin = [P.pos[0], P.pos[1] - (P.size?.h ?? 0) / 2, P.pos[2]];
    }
  }

  /** The flats to draw this frame: the living foes posed this frame, the corpses, the spell missiles. */
  function batches() {
    if (!active()) return [];
    const out = [];
    for (const F of foes.values()) if (F.drawn && F.batch) out.push(F.batch);
    for (const c of corpses) out.push(c.batch);
    for (const P of shots.values()) if (P.batch && P.pos) out.push(P.batch);
    return out;
  }

  /** The arrows, as the shaft mesh every arrow is drawn with. */
  function drawMeshes(r = renderer) {
    if (!active()) return;
    for (const P of shots.values()) if (P.gpu && P.pos && !P.mine) r.drawMesh(P.gpu, arrowMatrix(P.pos, P.dir));
  }

  // ── my swing ──
  /** The foe my swing at its hit frame is offered to: the nearest living one whose body's centre is in view and within
   *  the server's base reach plus my weapon's - the server judges the blow; this only names what I swung at. */
  function swingTarget(eye, inView = null, over = WEAPON_REACH) {
    const reach = foeTun(tun(), 'foes.partd.attack_range') + over;
    let best = null, bestD = Infinity;
    for (const F of foes.values()) {
      if (F.dead || !F.feet || !F.drawn) continue;
      const h = enemyControllerHeight(F.idleH, F.basics?.behaviour);
      const c = [F.feet[0], F.feet[1] + h / 2, F.feet[2]];
      const d = Math.hypot(c[0] - eye[0], c[1] - eye[1], c[2] - eye[2]);
      if (d > reach || d >= bestD || (inView && !inView(c))) continue;
      best = F; bestD = d;
    }
    return best;
  }

  /** The hit frame of my melee swing: a server foe under it takes the swing as an Attack intent, and the receipt plays
   *  what the server decided. True when a server foe took it (the local pools are not offered the swing).
   *  `onConnect` hears a blow that connected (the host's skill tally). */
  function swing(weapon, eye, lookFwd = null, inView = null, { onConnect = null } = {}) {
    if (!active() || !eye) return false;
    const F = swingTarget(eye, inView, weapon?.kickInFlight ? kickReach(WEAPON_REACH) : WEAPON_REACH);
    if (!F) return false;
    const item = weapon?.strikingWeapon ?? null;
    const state = weapon?.machine?.state ?? 'StrikeDown';
    const swingDir = Math.max(0, WEAPON_STATES.indexOf(state));
    F.blowKind = 'melee';
    playPlayerVoice(audio, playerEntity ? playerAttackGrunt(playerEntity, false, rolls) : null);
    Promise.resolve(session.sendAttack(F.id, weapon?.kickInFlight ? 0 : (item?.templateIndex ?? 0), swingDir, !!weapon?.kickInFlight))
      .then((r) => receipt(F, r, { item, state, lookFwd, onConnect, kick: !!weapon?.kickInFlight }))
      .catch(() => { stats.failed++; });
    return true;
  }

  /** A wall before the foe keeps the loose local, where the shaft sticks in it as it always has. */
  function shotTarget(eye, lookFwd) {
    const len = Math.hypot(lookFwd[0], lookFwd[1], lookFwd[2]) || 1;
    const u = [lookFwd[0] / len, lookFwd[1] / len, lookFwd[2] / len];
    const from = playerShotOrigin(eye, u, null);
    let best = null, bestT = MISSILE_SPEED * MISSILE_LIFESPAN_S;
    for (const F of foes.values()) {
      if (F.dead || !F.feet || !F.drawn) continue;
      const t = shaftMeets(from, u, bestT, F.feet, enemyControllerHeight(F.idleH, F.basics?.behaviour));
      if (t != null && t < bestT) { best = F; bestT = t; }
    }
    if (!best) return null;
    const wall = colliderNow()?.raycast?.(from, u, bestT);
    return Number.isFinite(wall) && wall < bestT ? null : { F: best, t: bestT };
  }

  /** A loose at a server foe is the server's to fly (partd OpRanged): a local shaft would pass through it and land nothing.
   *  The drawn shaft harms nothing and stops at the foe so the shot is seen before any row of it can arrive. The server
   *  keeps no quiver count, so the round is spent (and the host tallies) only when it says the shaft left the bow. */
  function shoot(weapon, eye, lookFwd, { arrows = null, onLoosed = null } = {}) {
    if (!active() || !eye || !lookFwd) return false;
    const item = weapon?.weapon ?? null;
    if (!SERVER_BOWS.includes(item?.templateIndex) || !getItem(playerEntity?.items, 'Weapons', ARROW_TEMPLATE, ROUND_PICK)) return false;
    const aim = shotTarget(eye, lookFwd);
    if (!aim) return false;
    const { F } = aim;
    F.blowKind = 'arrow';
    arrows?.fire(eye, lookFwd, { fromPlayer: true, visual: true, lifespan: aim.t / MISSILE_SPEED });
    Promise.resolve(session.sendAttack(F.id, item.templateIndex, 0))
      .then((r) => {
        if (r?.status === 'APPLIED') { spendAmmoFor(playerEntity.items, item); onLoosed?.(r); }
        else if (r?.status === 'REJECTED' && (r.reason | 0) === RECEIPT_REASON.NO_BOW) askCheckpoint(now());   // the bow in my hand never reached the server's sheet: the save that carries it goes now
        if (r?.status === 'APPLIED' && r.foeHp < 0 && (item.poisonType ?? -1) !== -1 && !lateBows.includes(item)) lateBows.push(item);   // in flight: DFU keeps the dose on a miss; the server names the landing's spend (via 7)
        return receipt(F, r, { item, lookFwd, kind: 'arrow' });
      })
      .catch(() => { stats.failed++; });
    return true;
  }

  /** A settled verdict on my blow at F (`kind` the kill credit's: a swing's or a shaft's). */
  function receipt(F, r, { item = null, state = null, lookFwd = null, onConnect = null, kind = 'melee', kick = false } = {}) {
    stats.receipts++;
    riders.receipt(r);
    const feel = feelOf(r, { weapon: item, tun: tun(), reduced: prefersReducedMotion() });
    F.lastFeel = feel;
    if (feel.word) say(feel.word);
    if ((feel.kind === 'hit' || feel.kind === 'kill') && feel.damage > 0 && !kick && item && (item.poisonType ?? -1) !== -1) item.poisonType = -1;   // the server spent the dose on this blow (DFU's rule, attack.rs): the next checkpoint carries the spend
    if (destroyed || F.gone) return feel;
    if (feel.kind === 'hit' || feel.kind === 'kill' || feel.kind === 'nothing') onConnect?.(feel);
    if (feel.kind === 'nothing' && F.feet) {
      const z = zeroDamageHitSound({ weapon: item, parrySounds: !!F.basics?.parrySounds, roll: rolls() });
      if (z?.at === 'enemy') audio?.play3d?.(z.sound, F.feet, ENEMY_HIT_VOLUME, { maxDistance: HIT_HEARD_M });
    }
    if (feel.kind !== 'hit' && feel.kind !== 'kill') return feel;
    const health = feel.foeHp ?? Math.max(0, (F.entity.health ?? 0) - feel.damage);
    F.entity.health = health;
    if (F.words) F.words = { ...F.words, health };   // the delta that follows says the same health: no second stagger
    if (feel.hurt) F.latched.hurting = true;
    F.stopUntil = now() + feel.stopMs;
    lastStruck = F.id; lastStruckAt = now();
    markFoeStruck(F, { fromPlayer: true });
    if (F.feet) {
      audio?.play3d?.(hitSoundFor(item, rolls), F.feet, ENEMY_HIT_VOLUME, { maxDistance: HIT_HEARD_M });
      const h = enemyControllerHeight(F.idleH, F.basics?.behaviour);
      hitEffects?.showBloodSplash?.(F.basics?.bloodIndex ?? 0, bloodCentre(F.feet, h), null,
        bloodHit(feel.damage, F.entity, { fromPlayer: true, weapon: item, swing: state, forward: lookFwd }));
    }
    if (feel.credit && !F.credited) { F.credited = true; reportPlayerKill(F.entity, { kind }); }
    return feel;
  }

  // a spell's light and sound are the cast engine's; the server's verdict adds the health and the struck foe's feel
  function spellStruck(F, r) {
    stats.receipts++;
    const feel = feelOf(r, { tun: tun(), reduced: prefersReducedMotion() });
    if (destroyed || F.gone || (feel.kind !== 'hit' && feel.kind !== 'kill')) return feel;
    const health = feel.foeHp ?? Math.max(0, (F.entity.health ?? 0) - feel.damage);
    F.entity.health = health;
    if (F.words) F.words = { ...F.words, health };
    if (feel.hurt) F.latched.hurting = true;
    F.stopUntil = now() + feel.stopMs;
    lastStruck = F.id; lastStruckAt = now();
    markFoeStruck(F, { fromPlayer: true });
    if (F.feet) hitEffects?.showBloodSplash?.(F.basics?.bloodIndex ?? 0, bloodCentre(F.feet, enemyControllerHeight(F.idleH, F.basics?.behaviour)), null, bloodHit(feel.damage, F.entity, { fromPlayer: true }));
    if (feel.credit && !F.credited) { F.credited = true; reportPlayerKill(F.entity, { kind: 'spell' }); }
    return feel;
  }

  /** The server's word that a foe died, when it says one (killer and assists): the kill is mine when the killer is my
   *  session - credited once, whether the receipt or this word arrives first. */
  /** A foe's blow the server rolled on me (ServerLanded via 6): the hit sound, the pain cry and the flash on a blow that
   *  reached me, the miss sound at the foe on one that rolled nothing - nothing here rolls it; my health follows my row. */
  function blowLanded(l) {
    const wpn = l.spell > 0 ? { group: 'Weapons', templateIndex: l.spell - 1 } : null;
    if (l.flags & 0x40) {
      const F = foes.get(l.from);
      if (F?.feet) audio?.play3d?.(enemyMissSound(wpn), [F.feet[0], F.feet[1] + 0.9, F.feet[2]], 1, { maxDistance: 16 });
      return;
    }
    riders.blow(l, foes.get(l.from));
    audio?.playOneShot?.(hitSoundFor(wpn, rolls), PLAYER_HIT_VOLUME);
    if (l.damage > 0) { flashPlayerDamage(l.damage); playPlayerVoice(audio, playerEntity ? playerPainVoice(playerEntity, l.damage, rolls) : null); }
  }

  /** My own shaft that met its foe after its receipt left (ServerLanded via 7): `spell` is the poison the landing spent (0:
   *  none, the dose stays, as DFU keeps it on a miss), out[0] the shaft's damage on the foe; `damage` is 0, I took nothing. */
  function shaftLanded(l) {
    stats.lateShafts++;
    if ((l?.out?.[0] | 0) > 0) stats.lateHits++;
    const dose = l?.spell | 0;
    if (dose < 128 || dose > 135) return;
    const i = lateBows.findIndex((it) => (it.poisonType ?? -1) === dose);
    if (i < 0) return;
    lateBows[i].poisonType = -1;
    lateBows.splice(i, 1);
  }

  function foeDied({ foeId, killer } = /** @type {any} */ ({})) {
    const F = foes.get(String(foeId ?? ''));
    if (!F) return false;
    if (!F.dead) die(F);
    const mine = !!killer && (killer === session?._ownEntity || killer === session?.id);
    if (mine && !F.credited) { F.credited = true; reportPlayerKill(F.entity, { kind: F.blowKind ?? 'melee' }); }
    return mine;
  }

  /** The foe the target frame shows: the one my last blow struck while it lives and the bar's welcome lasts, else one
   *  winding up at me, else the nearest living one within my swing's reach of where the server has me. */
  function target() {
    if (!active()) return null;
    const struck = lastStruck ? foes.get(lastStruck) : null;
    if (struck && !struck.dead && now() - lastStruckAt <= FOE_TARGET_SECONDS * 1000) return struck;
    const me = session?.serverPose;
    const ct = clientTick();
    let threat = null, near = null, nearD = Infinity;
    const reach = foeTun(tun(), 'foes.partd.attack_range') + WEAPON_REACH;
    for (const F of foes.values()) {
      if (F.dead || !F.words) continue;
      if (!threat && F.words.windupTick > ct && F.words.target && F.words.target === session?._ownEntity) threat = F;
      if (!me) continue;
      const d = dist3(me, F.row);
      if (d <= reach && d < nearD) { near = F; nearD = d; }
    }
    return threat ?? near;
  }

  function active() { return !destroyed && session?.lane === 'go'; }

  /** The partition stood again from its checkpoint: every pose this host eased toward belonged to the epoch that
   *  died, so each foe and shot starts a fresh play-out and the snapshot that follows stands it where it says, without
   *  easing from a place the server no longer holds. The rows themselves stay: that snapshot names what is still there. */
  function restored() {
    if (destroyed) return;
    for (const F of foes.values()) { F.playout = createPlayout(); F.latched = NO_EDGES(); F.windupFrom = 0; F.stopUntil = 0; }
    for (const P of shots.values()) P.playout = createPlayout();
  }

  function pileLost() {
    if (!destroyed) say(pileLostWord());
  }

  function destroy() {
    if (destroyed) return;
    for (const F of foes.values()) { if (F.batch) renderer.destroyBillboardBatch(F.batch); F.gone = true; }
    for (const c of corpses) renderer.destroyBillboardBatch(c.batch);
    for (const P of shots.values()) { if (P.batch) renderer.destroyBillboardBatch(P.batch); P.gone = true; }
    foes.clear(); shots.clear(); corpses.length = 0;
    riders.destroy();
    destroyed = true;
    if (session && session.onWorldEntity === listener) session.onWorldEntity = chained;
    if (session && session.onPileLost === lostListener) session.onPileLost = chainedLost;
  }

  const chained = session?.onWorldEntity ?? null;
  const listener = (ev) => { chained?.(ev); take(ev); };
  if (session) session.onWorldEntity = listener;
  const chainedLost = session?.onPileLost ?? null;
  const lostListener = (m) => { chainedLost?.(m); pileLost(); };
  if (session) session.onPileLost = lostListener;
  for (const e of session?.worldEntities ?? []) take({ entity: e });

  const cast = (sp, eye, dir, token, o) => (active() ? casts.cast(sp, eye, dir, token, o) : false);
  refuseLocalHealsWhen(active, say);

  return { active, frame, batches, drawMeshes, swing, swingTarget, shoot, shotTarget, receipt, cast, selfLanded: (l) => casts.selfLanded(l), foeDied, blowLanded, shaftLanded, restored, pileLost, target, destroy, take, foes, shots, corpses, stats, riders };
}
