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
import { setServerHostiles } from '../systems/encounters.js';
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
import { regionBossSize } from './regionBoss/rbBody.js';
import { missileArchive, MISSILE_SPEED, MISSILE_LIFESPAN_S, MISSILE_COLLIDER_RADIUS, BODY_CAPSULE_RADIUS, playerShotOrigin } from '../systems/spellcast.js';
import { getItem, spendAmmoFor, ARROW_TEMPLATE } from '../systems/inventory.js';
import { maxFatigue } from '../systems/statMods.js';
import { MISSILE_FPS } from '../render/flatAnimation.js';
import { markFoeStruck, markFoeThreat, FOE_TARGET_SECONDS } from '../ui/hud/hudFoeTarget.js';
import { reportPlayerKill } from '../systems/playerKills.js';
import { UNITS_PER_M, GO_DEFAULT_SIM_HZ, ACTION_STATUS } from '../net/goGateway.js';
import { createPlayout, arrive, drawnAt, cushionFloorMs, foePose } from './serverFoesPlayout.js';
import { foeWords, edgesOf, driveOf, foeEntity, isDead, PROJ_KIND, foeName, genderOf, FOE_STATE } from './serverFoesState.js';
import { createHurtWatch } from './serverFoesHurt.js';
import { feelOf, RECEIPT_REASON, pileLostWord, revenantActWord } from './serverFoesFeel.js';
import { foeTun } from './serverFoesTunables.js';
import { rulesetRows } from '../systems/rulesetRows.js';
import { askCheckpoint } from '../systems/online/onlineCheckpoint.js';
import { EQUIP_SLOTS } from '../characters/paperdoll/paperdoll.js';
import { createServerCasts, castItemWatch, bookWatch } from './serverFoesCast.js';
import { createServerRiders } from './serverRiders.js';
import { refuseLocalHealsWhen, serverRestWith, serverPotionWith, serverHealWith, flushQueuedHeals, applyHealReceipt, askServerSpend, localHealRefusal, HEAL } from '../systems/playerHeal.js';
import { deductGold } from '../systems/court.js';   // a priced heal's gold, as the receipt says the server took it
import { t } from '../systems/textManager.js';
import { healRefusalWord } from '../net/goHealRefusal.js';
import { REST_KIND } from '../net/goWireWords.js';
import { ActionReason } from '../net/goGatewaySchema.js';

/** The stream's entity kinds this host draws. */
export const SERVER_FOE = 2;
export const SERVER_PROJECTILE = 5;

/** How far a struck foe's hit sound carries - the range every pool rings the player's blow at. */
const HIT_HEARD_M = 16;
/** A walking enemy reported within this distance above the terrain is placed on the terrain. */
const GROUND_SLACK_M = 0.25;
/** How far above and below the reported height to look for a deck, bridge, or wall walk. */
const DECK_UP_M = 1, DECK_DOWN_M = 2;
const DOWN = Object.freeze([0, -1, 0]);
/** The first and longest waits before a failed picture is loaded again. The wait doubles after each failure. */
export const PICTURE_RETRY_MS = 1000, PICTURE_RETRY_MAX_MS = 30000;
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
/** A live server foe this near (metres) is an enemy nearby, hunting me or not - DFU's rest and travel refuse on any foe in earshot. */
export const SERVER_HOSTILE_RANGE_M = 20;

export function createServerFoes({ session, renderer, getTexture, uploadRecordFrame, toScene, collider = null, audio = null, hitEffects = null,
  getGpuMesh = null, playerEntity = null, groundAt = null, say = (_line) => {}, tunables = null, now = () => performance.now(), rolls = Math.random, rscText = null, drainFatigue = null, exterior = () => true }) {
  /** @type {Map<string, any>} */
  const foes = new Map();
  /** @type {Map<string, any>} */
  const shots = new Map();
  /** @type {Map<string, { foeId: string, feet: number[] | null, scene: string, mine: boolean }>} the piles the deaths this host was told of left, by pile id */
  const piles = new Map();
  /** @type {any[]} */
  const corpses = [];
  let destroyed = false;
  let lastStruck = null, lastStruckAt = -Infinity;
  const lateBows = [];   // bows whose shafts were answered still in flight: the late word (via 7) names the dose it spent
  const REFUSALS_KEPT = 24;
  const stats = { rows: 0, receipts: 0, unknownTypes: 0, unloaded: 0, failed: 0, lateShafts: 0, lateHits: 0, assists: 0, refused: {}, refusals: [], pilesLost: [], hitsReported: 0 };   // what could not be drawn or settled, for the host's own readout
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
    const a = session?._frameAnchor?.() ?? session?._anchor;
    if (!a) return null;
    const um = session?._units?.() ?? UNITS_PER_M;   // inside a dungeon the server's metres are the scene's own: no anchor, no scale
    const q = toScene({ x: a.x + p.x * um, y: a.y + p.y, z: a.z + p.z * um });
    if (!q) return null;
    if (!flyer && groundAt) { const g = groundAt(q[0], q[2]); if (Number.isFinite(g)) q[1] = standingY(q, g); }
    return q;
  }
  /** The height of the mesh near a walking enemy's reported height, or of the terrain when there is no mesh. */
  function standingY(q, ground) {
    if (!(q[1] > ground + GROUND_SLACK_M)) return ground;
    const top = q[1] + DECK_UP_M;
    const d = colliderNow()?.raycast?.([q[0], top, q[2]], DOWN, Math.min(DECK_UP_M + DECK_DOWN_M, top - ground));
    return Number.isFinite(d) ? top - d : ground;
  }
  const isFlyer = (F) => { const b = F.basics?.behaviour; return b === 'Flying' || b === 'Aquatic'; };
  const floorFor = (p) => { const me = session?.serverPose; return cushionFloorMs(me && p ? dist3(me, p) : Infinity, tun()); };
  const bloodNDirt = createBloodNDirtHost();
  const riders = createServerRiders({ session, playerEntity, say, now, rscText, drainFatigue });
  const hurt = createHurtWatch({ session, foes, say, now, stats, ownRowGap, playerEntity });
  // the server's foes count as enemies nearby for every gate that asks (rest, a journey, the helm's time, a skill
  // book): a row hunting me, or a live row within hearing, whether or not its picture stands
  setServerHostiles(() => {
    const own = session?._ownEntity, me = session?.serverPose;
    for (const F of foes.values()) {
      if (F.dead) continue;
      if (own && F.words?.target === own) return true;
      if (me && F.row && Number.isFinite(F.row.x) && (F.words?.state ?? 0) !== FOE_STATE.IDLE && dist3(me, F.row) <= SERVER_HOSTILE_RANGE_M) return true;   // an idle row that senses nobody is no enemy (DFU counts aware foes only)
    }
    return false;
  });
  const casts = createServerCasts({ session, playerEntity, foes, say, collider: colliderNow, struck: spellStruck, held: riders, ask: () => askCheckpoint(now()), exterior });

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
      corpse: null, gone: false, stopUntil: 0, credited: false, gender: null, loading: false, retryAt: 0, tries: 0 };
    if (!basics) { stats.unknownTypes++; return F; }
    // the pool record's gender rides the row (foe_gender); a human whose row says none stands in the male sheet, never a local roll
    const gender = genderOf(e, basics);
    F.gender = gender;
    F.archive = gender === 'female' && basics.femaleTexture ? basics.femaleTexture : basics.maleTexture;
    loadPicture(F);
    return F;
  }

  const retryWait = (tries) => Math.min(PICTURE_RETRY_MAX_MS, PICTURE_RETRY_MS * 2 ** Math.min(tries, 10));
  /** After a failure `frame` calls this again, because an enemy with no picture can still attack. */
  function loadPicture(F) {
    F.loading = true;
    const failed = () => { F.loading = false; F.retryAt = now() + retryWait(F.tries++); stats.unloaded++; };
    Promise.resolve(getTexture(F.archive)).then((tex) => {
      if (F.gone || destroyed) return;
      if (!tex) { failed(); return; }
      const type = F.row.foeType;
      F.idleH = idleSpriteHeight(tex);
      F.mobile = new MobileUnit(type, F.basics, (rec) => tex.getFrameCount(rec), rolls, F.gender);
      F.sounds = new EnemySoundSource(type, rolls);
      if (!F.dead) F.batch = renderer.createBillboardBatch(F.archive, 0, { w: 1, h: 1 }, [[0, 0, 0]]);
      F.tex = tex; F.loading = false;
      if (F.dead) mintCorpse(F);
    }).catch(failed);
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
    if (edges.striking && next.target && next.target === session?._ownEntity) { markFoeThreat(F); hurt.struck(F); }
    if (edges.died || (isDead(next) && !F.dead)) die(F);
  }

  function die(F) {
    F.dead = true;
    if (F.batch) { renderer.destroyBillboardBatch(F.batch); F.batch = null; }
    if (F.tex) mintCorpse(F);
  }

  function mintCorpse(F) {
    if (F.corpse || F.minting || F.corpseRefused || now() < F.retryAt) return;
    const at = sceneOf(F.row, isFlyer(F));
    if (!at) return;
    F.minting = true;
    const corpseTexture = F.mobile?.basics?.corpseTexture ?? F.basics?.corpseTexture;
    mintCorpseMarker({ renderer, getTexture, uploadRecordFrame, collider: colliderNow(), corpseTexture, feet: at, fallbackSize: billboardSize(F.tex, 0),
      stillDead: () => F.dead && !F.gone && !destroyed, sizeScale: eliteSize(F.entity) * wildGiantSize(F.entity) * regionBossSize(F.entity) })
      .then((c) => {
        F.minting = false;
        if (!c) { F.corpseRefused = true; return; }
        if (F.gone || destroyed) { renderer.destroyBillboardBatch(c.batch); return; }
        c.from = at; F.corpse = c; corpses.push(c);
        playBodyFall(audio, c.pos);
      }).catch(() => { F.minting = false; F.retryAt = now() + retryWait(F.tries++); stats.unloaded++; });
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

  function dropCorpse(F) {
    if (!F.corpse) return;
    const i = corpses.indexOf(F.corpse);
    if (i >= 0) corpses.splice(i, 1);
    renderer.destroyBillboardBatch(F.corpse.batch);
    F.corpse = null; F.corpseRefused = true;
  }

  function gone(id, { quiet = false } = {}) {
    piles.delete(id);
    const F = foes.get(id);
    if (F) {
      F.gone = true; foes.delete(id);
      if (F.batch) renderer.destroyBillboardBatch(F.batch);
      dropCorpse(F);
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
    hurt.frame();
    flushHeals();
    const t = now(), ct = clientTick(), reduced = prefersReducedMotion(), nowS = t / 1000;
    sweep();
    bloodNDirt.frame(eye, { gameSeconds: 0 });
    for (const F of foes.values()) {
      F.drawn = false;
      if (F.basics && !F.tex && !F.loading && t >= F.retryAt) loadPicture(F);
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
      const k = eliteSize(F.entity) * wildGiantSize(F.entity) * regionBossSize(F.entity);   // the boss's row size rides its home word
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
  function swingTarget(eye, inView = null, over = WEAPON_REACH, lookFwd = null) {
    const reach = foeTun(tun(), 'foes.partd.attack_range') + over;
    // the server judges a blow by the same cone (foes.partd.attack_cone_deg) off the same look: a foe the screen shows but the
    // cone excludes is a swing it must refuse, so one inside the cone is preferred and, with a look known, one outside is not offered
    const cosCone = Math.cos((foeTun(tun(), 'foes.partd.attack_cone_deg') * Math.PI) / 180);
    const ll = lookFwd ? Math.hypot(lookFwd[0], lookFwd[1], lookFwd[2]) : 0;
    let best = null, bestD = Infinity;
    for (const F of foes.values()) {
      if (F.dead || !F.feet || !F.drawn) continue;
      const h = enemyControllerHeight(F.idleH, F.basics?.behaviour);
      const c = [F.feet[0], F.feet[1] + h / 2, F.feet[2]];
      const dx = c[0] - eye[0], dy = c[1] - eye[1], dz = c[2] - eye[2];
      const d = Math.hypot(dx, dy, dz);
      if (d > reach || d >= bestD || (inView && !inView(c))) continue;
      if (ll > 0 && d > 0 && (dx * lookFwd[0] + dy * lookFwd[1] + dz * lookFwd[2]) / (d * ll) < cosCone) continue;
      best = F; bestD = d;
    }
    return best;
  }

  /** The distance from my eye to the foe's centre and the angle between my look and it - the two numbers the server's reach
   *  and cone judge a blow by (partd combat/resolve/attack.rs). Null when the look is unknown. */
  function swingGeometry(F, eye, lookFwd) {
    const h = enemyControllerHeight(F.idleH, F.basics?.behaviour);
    const d = [F.feet[0] - eye[0], F.feet[1] + h / 2 - eye[1], F.feet[2] - eye[2]];
    const dist = Math.hypot(d[0], d[1], d[2]);
    if (!lookFwd || !(dist > 0)) return { dist: +dist.toFixed(2), angleDeg: null };
    const ll = Math.hypot(lookFwd[0], lookFwd[1], lookFwd[2]) || 1;
    const cos = (d[0] * lookFwd[0] + d[1] * lookFwd[1] + d[2] * lookFwd[2]) / (dist * ll);
    return { dist: +dist.toFixed(2), angleDeg: +(Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI).toFixed(1) };
  }
  /** Every foe the server stands, as the screen holds it: its kind, distance from me in the server's metres, whether it is
   *  drawn, whether its picture and unit loaded, who it targets and whether that is me. One row says why a foe that hurts
   *  is not seen (no picture, no unit, no place) - the console's __serverFoes(). */
  function describeFoes() {
    const me = session?.serverPose ?? null, own = session?._ownEntity ?? null;
    return [...foes.values()].map((F) => {
      const r = F.row ?? {};
      return {
        id: F.id, pool: 'server', type: F.entity?.mobileType ?? r.foeType ?? null, dead: !!F.dead, health: F.entity?.health ?? null,
        dist: me && Number.isFinite(r.x) ? +Math.hypot(r.x - me.x, (r.y ?? 0) - me.y, r.z - me.z).toFixed(1) : null,
        drawn: !!F.drawn, hasBatch: !!F.batch, hasUnit: !!F.mobile, hasPicture: !!F.tex, known: !!F.basics,
        target: F.words?.target ?? null, onMe: !!own && F.words?.target === own,
      };
    });
  }
  /** The server's row of me against my feet, in its metres: the drift the ghost the foes hunt stands at. */
  function ownRowGap() {
    const me = session?.serverPose, row = session?._goEntities?.get?.(session?._ownEntity);
    return me && row && Number.isFinite(row.x) ? +Math.hypot(row.x - me.x, (row.y ?? 0) - me.y, row.z - me.z).toFixed(1) : null;
  }
  /** The console's whole readout (__serverFoes): every row, the rows hunting me whether drawn or not, the ghost's
   *  gap, and the last landing on me - so a hurt with nothing on screen is read from evidence. */
  function describe() {
    const rows = describeFoes();
    const attackers = rows.filter((f) => f.onMe).map(({ id, type, dist, drawn, hasPicture, health }) => ({ id, type, name: foeName(foes.get(id)?.entity), dist, drawn, hasPicture, health }));
    return { foes: rows, attackers, ownRowGapM: ownRowGap(), lastHurt: hurt.last(), explained: hurt.explained() };
  }
  /** A refused blow kept with its geometry (the last REFUSALS_KEPT, by reason): one console paste of __serverFoes() then says
   *  whether the reach or the cone refused it, and by how much. */
  function noteRefusal(r, geo, extra) {
    if (r?.status !== 'REJECTED') return;
    const reason = r.reason | 0;
    stats.refused[reason] = (stats.refused[reason] ?? 0) + 1;
    const measured = Number.isFinite(r.serverDist) ? { serverDist: r.serverDist, serverLimit: r.serverLimit } : {};   // the server's own distance beside mine: which row the two disagreed on
    stats.refusals.push({ reason, ...geo, ...measured, ...extra, at: Math.round(now()) });
    if (stats.refusals.length > REFUSALS_KEPT) stats.refusals.shift();
  }

  /** The hit frame of my melee swing: a server foe under it takes the swing as an Attack intent, and the receipt plays
   *  what the server decided. True when a server foe took it (the local pools are not offered the swing).
   *  `onConnect` hears a blow that connected (the host's skill tally). */
  function swing(weapon, eye, lookFwd = null, inView = null, { onConnect = null } = {}) {
    if (!active() || !eye) return false;
    const F = swingTarget(eye, inView, weapon?.kickInFlight ? kickReach(WEAPON_REACH) : WEAPON_REACH, lookFwd);
    if (!F) return false;
    const geo = swingGeometry(F, eye, lookFwd);   // what the server will judge, as the client saw it: kept with a refusal
    const item = weapon?.strikingWeapon ?? null;
    const state = weapon?.machine?.state ?? 'StrikeDown';
    const swingDir = Math.max(0, WEAPON_STATES.indexOf(state));
    F.blowKind = 'melee';
    playPlayerVoice(audio, playerEntity ? playerAttackGrunt(playerEntity, false, rolls) : null);
    Promise.resolve(session.sendAttack(F.id, weapon?.kickInFlight ? 0 : (item?.templateIndex ?? 0), swingDir, !!weapon?.kickInFlight))
      .then((r) => { noteRefusal(r, geo, { weapon: item?.templateIndex ?? 0, state, kick: !!weapon?.kickInFlight }); return receipt(F, r, { item, state, lookFwd, onConnect, kick: !!weapon?.kickInFlight }); })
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
    hurt.blow(l, foes.get(l.from));
    if (l.flags & 0x40) {
      const F = foes.get(l.from);
      if (F?.feet) audio?.play3d?.(enemyMissSound(wpn), [F.feet[0], F.feet[1] + 0.9, F.feet[2]], 1, { maxDistance: 16 });
      return;
    }
    riders.blow(l, foes.get(l.from));
    // the referee's report: the server judges its own landing against the blow it rolled, so a client that reports
    // nothing reads as silence and one that reports blows never dealt is kicked
    if (l.damage > 0 && String(l.from ?? '').startsWith('foe:') && typeof session?.sendFoeHit === 'function') { session.sendFoeHit(l.from, l.damage); stats.hitsReported++; }
    audio?.playOneShot?.(hitSoundFor(wpn, rolls), PLAYER_HIT_VOLUME);
    if (l.damage > 0) { flashPlayerDamage(l.damage); playPlayerVoice(audio, playerEntity ? playerPainVoice(playerEntity, l.damage, rolls) : null); }
  }

  /** My own shaft that met its foe after its receipt left (ServerLanded via 7): `spell` is the poison the landing spent (0:
   *  none, the dose stays, as DFU keeps it on a miss), out[0] the shaft's damage on the foe; `damage` is 0, I took nothing. */
  /** A magic round of my held rows (via 8): the daemon's word for a hurt no foe row explains. */
  function effectsLanded(l) { hurt.effects(l); }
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

  /** The server's word on a death: the kill is mine when the killer is my session, credited once; an assist (my blows
   *  on it, the killing one another's) is said once; the pile the death left is remembered by its id, so the prompt on
   *  it reads as the remains of this foe and not as a thing on the ground, until its row goes. */
  function foeDied({ foeId, killer, assists, pileId, scene } = /** @type {any} */ ({})) {
    const me = (id) => !!id && (id === session?._ownEntity || id === session?.id);
    const mine = me(killer);
    const assisted = !mine && Array.isArray(assists) && assists.some(me);
    const F = foes.get(String(foeId ?? ''));
    if (pileId) piles.set(String(pileId), { foeId: String(foeId ?? ''), feet: F?.feet ? [...F.feet] : null, scene: scene ?? '', mine: mine || assisted });
    if (!F) return false;
    if (!F.dead) die(F);
    if (mine && !F.credited) { F.credited = true; reportPlayerKill(F.entity, { kind: F.blowKind ?? 'melee' }); }
    if (assisted && !F.assisted) { F.assisted = true; stats.assists++; say(t('net.go.foe.assist', 'You helped bring it down.')); }
    return mine;
  }

  /** The foe whose death left the pile `id`, as the server said it, or null for a pile this host was not told of. */
  function pileOf(id) { return piles.get(String(id ?? '')) ?? null; }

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

  /** My judgement on a beaten revenant the server holds kneeling: its fate ('kill' or 'spare') goes on the session's
   *  door; a refusal is said in the server's words, an applied kill comes back as the foe's own death frame. */
  function judge(foeId, word) {
    if (!active() || typeof session?.sendRevenantAct !== 'function') return null;
    const p = session.sendRevenantAct(String(foeId ?? ''), String(word ?? ''));
    Promise.resolve(p).then((r) => { if (r?.status === ACTION_STATUS.REJECTED) say(revenantActWord(r.reason)); }).catch(() => {});
    return p;
  }

  /** A restart took a pile I could have searched: the remains it lay under come down (nothing answers a search there
   *  now) and the loss is said once, by the foe's name when its row is still mine to name. */
  function pileLost(m) {
    if (destroyed) return;
    const F = m?.foeId ? foes.get(String(m.foeId)) : null;
    if (F) dropCorpse(F);
    stats.pilesLost.push({ pileId: String(m?.pileId ?? ''), foeId: String(m?.foeId ?? ''), scene: String(m?.scene ?? '') });
    say(pileLostWord(F ? foeName(F.entity) : ''));
  }

  function destroy() {
    setServerHostiles(null);
    if (destroyed) return;
    serverHealWith(null);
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
  const lostListener = (m) => { chainedLost?.(m); pileLost(m); };
  if (session) session.onPileLost = lostListener;
  for (const e of session?.worldEntities ?? []) take({ entity: e });

  const cast = (sp, eye, dir, token, o) => (active() ? casts.cast(sp, eye, dir, token, o) : false);
  const SHEET_READ_REFUSALS = new Set(/** @type {number[]} */ ([ActionReason.NO_POTION, ActionReason.NO_ITEM, ActionReason.NO_GOLD, ActionReason.NO_STANDING]));
  refuseLocalHealsWhen(active, say);
  // a finished rest: the server raises my health and magicka and says the result on the receipt - the one heal it serves, and
  // the only road for a rest indoors, where my row is a parked ghost with no percent to follow
  // THE RECEIPT LAYS THE POOLS the moment it arrives (playerHeal.js applyHealReceipt): the server's whole-point health,
  // its magicka, the fatigue it hands my own pool, the gold it took mirrored off my purse, and its numbers said
  // a served heal that raised my pools is saved at once: the router reads a stored sheet under its live pool as a loss and the next stand (the door out of a room) lowers the pool to that stale save
  const lay = (rc, { save = true } = {}) => {
    const h = playerEntity?.health ?? 0, m = playerEntity?.magicka ?? 0;
    const ok = applyHealReceipt(playerEntity, rc, { spendGold: (n) => deductGold(playerEntity, n), say, maxFatigueOf: maxFatigue });
    if (ok && save && ((playerEntity?.health ?? 0) > h || (playerEntity?.magicka ?? 0) > m)) askCheckpoint(now());
    return ok;
  };
  // a refused heal says why (the receipt's reason, or the general line for one with no words) - the one sayer, so the door that
  // asked says nothing of the receipt it gets back - and is counted with the swings' refusals for the host's readout
  const refusedHeal = (rc, what) => {
    if (destroyed || rc?.status !== 'REJECTED') return;
    stats.refused[rc.reason | 0] = (stats.refused[rc.reason | 0] ?? 0) + 1;
    stats.refusals.push({ reason: rc.reason | 0, what, at: Math.round(now()) });
    if (SHEET_READ_REFUSALS.has(rc.reason | 0)) askCheckpoint(now());   // the server judged by a stored sheet older than my pack, purse or books (a bottle just bought or brewed): the save that carries them goes now, so the next ask finds them
    say(healRefusalWord(rc.reason) ?? localHealRefusal());
  };
  // the receipt comes back to the asker (a refused batch of hours is queued again there). A batch of hours the server refuses
  // on its clock is no refusal to say or count: the asker flushes it again, and a rest that outpaces the clock would otherwise
  // say the cooldown line at every flush for its whole length
  const hoursWait = (kind, rc) => kind === REST_KIND.HOURS && rc?.status === 'REJECTED' && rc.reason === ActionReason.COOLDOWN;
  if (typeof session?.sendRest === 'function') serverRestWith((kind, hours = 0) => {
    if (!active()) return false;
    return Promise.resolve(session?.sendRest?.(kind, hours)).then((rc) => {
      if (destroyed) return false;
      if (rc?.status === 'APPLIED') lay(rc);
      else if (!hoursWait(kind, rc)) refusedHeal(rc, 'rest');
      return rc ?? false;
    }).catch(() => false);
  });

  // a restorative potion drunk: the server finds the bottle on my stored sheet, spends one and answers my pools; the bottle
  // leaves my pack only when it says APPLIED, so a refused drink costs nothing
  if (typeof session?.sendPotion === 'function') serverPotionWith(async (bottle) => {
    if (!active()) return false;
    try {
      const rc = await session.sendPotion({ itemId: typeof bottle?.uid === 'string' ? bottle.uid : '', recipeKey: bottle?.potionRecipeKey ?? 0 });
      if (destroyed || rc?.status !== 'APPLIED') { refusedHeal(rc, 'potion'); return false; }
      lay(rc);
      askCheckpoint(now());   // the spent bottle is saved at once, even when no pool rose (Stamina, a full bar): a stale save would hand it back
      return true;
    } catch { return false; }
  });

  // every other heal (a meal, a bandage, a stone, a guild's service, a worn regeneration, a power, a foraged food, a drink, a
  // travel's nights, the arena, a candle): the client names what it used, the server decides the amount from its own
  // tables and the stored sheet, spends it, and answers my pools; the site hears the receipt and spends its own copy then,
  // or hears the refusal's reason
  if (typeof session?.sendHeal === 'function') serverHealWith(async (source, ask) => {
    if (!active()) return false;
    try {
      const rc = await session.sendHeal(source, ask);
      if (destroyed) return false;
      if (rc?.status === 'REJECTED') { refusedHeal(rc, 'heal'); return rc; }
      if (rc?.status !== 'APPLIED') return false;
      // the receipt names the source the server served (0 for a rest or a potion): one that is not the source asked is
      // another ask's answer or a server that served something else, and lays nothing here
      if (rc.healSource > 0 && rc.healSource !== source) { stats.healMismatch = (stats.healMismatch ?? 0) + 1; console.warn('[go] a heal receipt names another source', { asked: source, served: rc.healSource }); return false; }
      if (source !== HEAL.SPEND) lay(rc, { save: source !== HEAL.WORN && source !== HEAL.POWER });   // a spend's answer is the pool after the price, already paid here; a per-tick source rides the periodic save
      return rc;
    } catch { return false; }
  });
  const flushHeals = () => flushQueuedHeals(now());
  // a cast priced here that the server never saw: its price goes to the daemon's pool so the row word never refunds it
  const spend = (cost) => (active() ? askServerSpend(cost) : false);

  return { active, frame, flushHeals, spend, describeFoes, describe, noteOwnHealth: () => hurt.frame(), restood: () => hurt.restood(), effectsLanded, batches, drawMeshes, swing, swingTarget, shoot, shotTarget, receipt, cast, selfLanded: (l) => casts.selfLanded(l), foeDied, pileOf, blowLanded, shaftLanded, restored, pileLost, judge, target, destroy, take, foes, shots, corpses, piles, stats, riders };
}
