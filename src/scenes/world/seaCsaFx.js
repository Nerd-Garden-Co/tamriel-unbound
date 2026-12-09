// WORLD-CARVE: a stateful seam carved verbatim out of src/scenes/world.js's bootWorld - Come Sail Away's waves, particles, sounds and wind widget, the peers' boats posed, the word on the foes frame and the camera under the sea (the world.js split, WORLD-SPLIT section 3).
// makeSeaCsaFx(cx) takes the host names the moved text captures through one bag of live getters (and setters for the names it
// writes), built in world.js where the names stand: a const or a function declared before the call is destructured once, every
// other name is read as `cx.name` where it stood, so the host's `let`s stay one binding. The moved text keeps its bytes otherwise, so
// the pins that quote it find it through the family read (test/worldFamily.mjs).
// The family reads it bare: every host read here goes through the bag, so the family puts each back as world.js's own name.
import { modSetting } from '../../systems/modSettings.js';
import { decodePng } from '../../systems/textureReplacement.js';
import { timeScale as worldTimeScale } from '../../systems/timeScale.js';
import { seaZoomReach } from '../../player/seaZoom.js';
import { FADE_FLATS as CSA_FADE_FLATS } from '../comeSailAway/comeSailAwayPool.js';
import { deckPose as csaDeckPose, helmWord as csaHelmWordOf } from '../comeSailAway/comeSailAwayAboard.js';
import { csaRecordKey, csaWireRecord } from '../../systems/comeSailAway/comeSailAwayWire.js';
import { AUDIO_CLIPS as CSA_AUDIO_CLIPS, animatorOf as csaAnimatorOf, meshLocalBounds as csaMeshLocalBounds, nodeOf as csaNodeOf } from '../../systems/comeSailAway/comeSailAwayBoat.js';
import { COME_SAIL_AWAY_VENDOR, windWidgetFrameCount as csaWindWidgetFrameCount } from '../../systems/comeSailAway/comeSailAway.js';
import { soundUrl as csaSoundUrl, waveDerivedUrl as csaWaveDerivedUrl, wavePaintUrl as csaWavePaintUrl, windWidgetFrameUrl as csaWindWidgetFrameUrl } from '../../systems/comeSailAway/comeSailAwayModels.js';
import { WAVE_FRAME_COUNT as CSA_WAVE_FRAME_COUNT, waveDitherOf as csaWaveDitherOf } from '../../systems/comeSailAway/comeSailAwayWaves.js';
import { softParticleTexture as csaSoftParticleTexture } from '../../render/comeSailAwayRender.js';
import { RENDER_MODE as CSA_RENDER_MODE, particleMeshRotation as csaParticleMeshRotation } from '../../world/unityParticles.js';
import { quatAngleAxis as csaQuatAngleAxis, quatMultiply as csaQuatMultiply } from '../../world/quat.js';
import { classicRecordRgba } from '../../formats/derivedTexture.js';
import { toScreenOrder as csaToScreenOrder } from '../../formats/color32Order.js';
import { parseHexColor as csaParseHexColor } from '../../ui/toolTip.js';
import { horseOffsetHeight as csaHorseOffsetHeight } from '../../ui/hud/hudLarge.js';
import { isCityLightsOn } from '../../world/worldClock.js';
import { audio, logarithmicRolloff } from '../../systems/audio.js';
import { CAPSULE_HEIGHT } from '../../player/motor.js';
import { playerEntity } from '../../characters/playerEntity.js';
import { released } from '../../ui/input.js';
import { hideEnhancedTextLayer } from '../../ui/enhanced/enhancedTextLayer.js';
import { minuteNow } from './time.js';
import { csaCall } from './sailing.js';
import { csaClipKey, csaUnityGain } from './sailingAudio.js';

export function makeSeaCsaFx(cx) {
  const { canvas, csaBoatId, csaDrawList, csaOn, csaSyncColliders, renderer } = cx;

  let _csaWaveLoad = null;
  function csaWaveFrames() {
    _csaWaveLoad ??= (async () => {
      const r = await fetch(csaWaveDerivedUrl);
      if (!r.ok) throw new Error(`derived.json: ${r.status}`);
      const derived = await r.json();
      const names = [];
      const specs = Array.from({ length: CSA_WAVE_FRAME_COUNT }, (_, i) => {
        const d = derived[`112395_2-${i}`];
        if (!d || d.key !== 'ff00ffff' || d.from?.[0] !== 303 || d.from?.[1] !== 1) throw new Error(`112395_2-${i}: not a frame over TEXTURE.303 record 1 keyed ff00ffff`);
        if (!names.includes(d.paint)) names.push(d.paint);
        return { paint: names.indexOf(d.paint), scroll: d.scroll, tile: d.tile, size: d.size };
      });
      const paints = await Promise.all(names.map(async (n) => {
        const pr = await fetch(csaWavePaintUrl(n));
        if (!pr.ok) throw new Error(`${n}: ${pr.status}`);
        return decodePng(new Uint8Array(await pr.arrayBuffer()));
      }));
      const t = await cx.getTexture(303);
      const bm = t?.getDFBitmap(1, 0);
      if (!bm?.width) throw new Error('TEXTURE.303 record 1 is not in this ARENA2');
      cx.csaRender.setWaveFrames({ paints, snow: classicRecordRgba(bm, cx.palette), specs });
    })().catch((e) => console.warn('[come-sail-away] the waves\' pictures did not load', e));
  }
  /** the particles' pictures - the mod's splash (112395_0-0, point-sampled) and the port's own soft dot for Unity's
   *  Default-Particle - loaded at boot, as the bundle's materials are there at Start. */
  let _csaParticleLoad = null;
  function csaParticleTextures() {
    _csaParticleLoad ??= (async () => {
      const r = await fetch(new URL('../../../vendor/come-sail-away/Textures/112395_0-0.png', import.meta.url).href);
      if (!r.ok) throw new Error(`112395_0-0.png: ${r.status}`);
      cx.csaRender.setParticleTexture('112395_0-0', await decodePng(new Uint8Array(await r.arrayBuffer())));
      cx.csaRender.setParticleTexture('Default-Particle', csaSoftParticleTexture(), { linear: true });
    })().catch((e) => console.warn('[come-sail-away] the particles\' pictures did not load', e));
  }
  /** every boat's living particles, by the material their renderer wears. */
  function csaParticleLists() {
    const lists = { wake: [], flags: [], drops: [] };
    for (const boat of cx.naval?.enabled ? [...cx.csaRuntime.AllBoats, ...cx.naval.boats()] : cx.csaRuntime.AllBoats) {   // NAV-H: and the sea's ships'
      if ((boat.fade ?? 1) < CSA_FADE_FLATS) continue;   // AUDIT BAY A14: a ship half faded flies no flag and lays no foam - her flats' law
      for (const ps of boat.particleSystems ?? []) {
        if (!ps.particleCount || !ps.renderer?.m_Enabled) continue;
        const material = ps.renderer.m_Materials?.[0]?.material;
        const mode = ps.renderer.m_RenderMode;
        const list = mode === CSA_RENDER_MODE.Mesh ? lists.flags : material === 'Default-Particle' ? lists.drops : material === 'WakeMaterial' ? lists.wake : null;
        if (!list) continue;
        const maxSize = ps.renderer.m_MaxParticleSize ?? 0.5;
        for (const q of ps.renderList()) list.push(list === lists.flags && boat.flagColor ? { ...q, maxSize, color: boat.flagColor } : { ...q, maxSize });   // a sea ship flies her faction's colours
      }
    }
    return lists;
  }
  let _csaParticleFrame = null;
  /** the wake's and the splashes' cut-out quads and the flags' cubes, with the waves. */
  function csaDrawParticlesOpaque() {
    if (!cx.csaRender) return;
    csaCall(() => {
      _csaParticleFrame = csaParticleLists();
      if (!cx.csaRender.hasParticleTexture('Default-Particle')) { csaParticleTextures(); return; }
      cx.csaRender.drawParticlesOpaque(_csaParticleFrame, csaParticleMeshRotation);
    });
  }
  /** the drops, blended over the frame after the sea's transparent top. */
  function csaDrawParticlesBlended() {
    if (!cx.csaRender || !_csaParticleFrame) return;
    csaCall(() => cx.csaRender.drawParticlesBlended(_csaParticleFrame.drops));
  }
  /** the wave object - opaque, cut out and dithered, its depth written - with the world's cut-outs, after the
   *  ground and before the sea's transparent top; the dither LoadSettings puts on the material. */
  function csaDrawWaves() {
    // WATER-NEXT 3: the enhanced water breaks on its own shore (its foam, pushed up the bank by its own swell) - Come
    // Sail Away's sprite breakers are retired under it; the first sea shots found them in the scene's depth, a band of
    // opaque surf a hand over the sea that the clear water then showed as the ground
    if (!cx.csaRender || cx.waterOn) return;
    csaCall(() => {
      const w = cx.csaRuntime.waves();
      if (!w.mesh) return;
      if (!cx.csaRender.hasWaveFrames) { csaWaveFrames(); return; }
      const set = (k, d) => { try { const v = modSetting(COME_SAIL_AWAY_VENDOR, k); return v ?? d; } catch { return d; } };
      cx.csaRender.drawWaves(w, csaWaveDitherOf(set('Waves.Length', 1.5), set('Waves.Fade', 0.8)));
    });
  }
  /** CSA-C/D: THE MOD'S FRAME AS UNITY RUNS IT, once a frame in every mode - last frame's WaitForEndOfFrame (the
   *  disembark's coroutine), FixedUpdate (the riders), a held save's boats landing, Update (the pause gate, the helm)
   *  and LateUpdate (the boat's move, the placing click on ActivateCenterObject's release) - then its boats in the
   *  mode's collider where they now stand. Outdoors it runs after the motor, before the eye is taken from the body. */
  function csaUpdate(dt) {
    // AUDIT FONT3 F1: a DOM line stays painted until it is told - with no map up, its words are down, whatever slot
    // the window left by (every mode runs this; the hide is a no-op on a layer already down)
    if (!cx._csaMapWindow) hideEnhancedTextLayer(cx.CSA_MAP_TEXT_LAYER);
    if (!cx.csaRuntime) return;
    const paused = cx.gamePaused() || cx._loading || cx._partyArrivalPending || cx._etherCrossing;   // ETHER-CROSSING: the ship held while she is carried across   // CSA-J (the audit): Update, LateUpdate and FixedUpdate return while SaveLoadManager.LoadInProgress too (4291/4917/5087), the pause's arm
    cx._csaDt = paused ? 0 : dt * worldTimeScale();
    if (!paused) cx._csaTime += cx._csaDt;
    cx._csaMovedPlayer = false;
    // WorldTime.OnNewHour - the hour of the day asked each frame (RaiseEvents: `Now.Hour != lastHour`)
    const hour = Math.floor(minuteNow() / 60);
    if (cx._csaHour !== null && hour !== cx._csaHour) csaCall(() => cx.csaRuntime.OnNewHour());
    cx._csaHour = hour;
    csaCall(() => {
      cx.csaRuntime.endOfFrame();
      cx.csaRuntime.fixedUpdate({ paused });
      cx.csaRuntime.tick();
      cx.csaRuntime.update({ paused });
      cx.csaRuntime.lateUpdate({ paused, activateComplete: released(cx.latch.edge, cx.keys, 'ActivateCenterObject') || cx._tapClick });   // AUDIT PRE-MERGE 0928 U2: a finger's tap is ActivateCenterObject to the gate (_tapArmed), never on the ring - its release frame places the boat too
    });
    cx.csaHelmInput.edges.clear(); cx.csaHelmInput.chord.clear();   // CSA-L: the helm panel's taps were this frame's
    csaSyncColliders();
    csaPeersFrame(dt);   // the others' boats posed, and the deck I stand aboard carrying me - after the motor, before the eye
    if (cx._csaMovedPlayer) cx.cam.pos = cx.player.eyeAt();
    csaCall(() => cx.csaRuntime.checkSettings());   // CSA-G: LoadSettings' Audio arm, on a change
    csaAudioFrame();
  }
  let _csaSoundLoad = null;
  /** Start's five clips (1022-1029), decoded once onto the bus's register - at the first boat heard. */
  function csaSounds() {
    _csaSoundLoad ??= Promise.all(CSA_AUDIO_CLIPS.map(async (name) => {
      const r = await fetch(csaSoundUrl(name));
      if (!r.ok) throw new Error(`${name}.ogg: ${r.status}`);
      await audio.registerSound(csaClipKey(name), new Uint8Array(await r.arrayBuffer()));
    })).catch((e) => console.warn('[come-sail-away] the boats\' sounds did not load', e));
    return _csaSoundLoad;
  }

  /** AudioSource.PlayOneShot(clip) on a plain source (the Trireme's rudder: its prefab's volume, pitch and distances;
   *  its spatialBlend of 0.9 played fully positional). */
  function csaSourceOneShot(src, node, clip, volumeScale = 1) {
    csaSounds();
    if (!node?.activeInHierarchy) return;
    audio.play3d(csaClipKey(clip), [...node.position], csaUnityGain((src.m_Volume ?? 1) * volumeScale), { refDistance: src.MinDistance ?? 1, maxDistance: src.MaxDistance ?? 500, distanceModel: 'inverse', pitch: src.m_Pitch ?? 1 });
  }

  const _csaSourceNodes = new WeakMap();   // an AudioSource record -> the object it sits on (BoatSFXSlow, BoatSFXFast)
  function csaAudioFrame() {
    if (!cx.csaRuntime) return;
    const seen = new Set();
    csaCall(() => {
      const ear = audio.listenerPosition();
      for (const boat of cx.csaRuntime.AllBoats) {
        for (const src of [boat.AudioSourceSlow, boat.AudioSourceFast]) {
          if (!src) continue;
          let node = _csaSourceNodes.get(src);
          if (!node) { node = csaNodeOf(boat.GameObject, src); if (node) _csaSourceNodes.set(src, node); }
          let ch = cx._csaLoops.get(src);
          // AUDIT HELM-SIGHT A4: a boat whose helm is held from another pixel (a party's landing pending) stays in sight
          // for her sails' sake, and is not heard from there
          if (!src.isPlaying || !node?.activeInHierarchy || boat.helmAfar) { if (ch) { ch.handle?.stop(); cx._csaLoops.delete(src); } continue; }
          seen.add(src);
          if (ch && ch.plays !== src.plays) { ch.handle?.stop(); cx._csaLoops.delete(src); ch = null; }   // AudioSource.Play: from the clip's start
          if (!ch) { ch = { plays: src.plays, handle: null }; cx._csaLoops.set(src, ch); csaSounds(); }
          const pos = [...node.position];
          ch.handle ??= audio.loop3d(csaClipKey(src.clip), pos, 0, { refDistance: src.minDistance, maxDistance: src.maxDistance, distanceModel: 'inverse', rolloffFactor: 0 });   // null until the clip is decoded: asked again next frame
          if (!ch.handle) continue;
          ch.handle.move(pos);
          const d = Math.hypot(pos[0] - ear[0], pos[1] - ear[1], pos[2] - ear[2]);
          ch.handle.setVolume(csaUnityGain(src.volume * logarithmicRolloff(d, src.minDistance, src.maxDistance)));   // AudioRolloffMode.Logarithmic, the default neither loop changes
        }
      }
    });
    for (const [src, ch] of cx._csaLoops) if (!seen.has(src)) { ch.handle?.stop(); cx._csaLoops.delete(src); }
  }

  let _csaWidgetLoad = null;
  function csaWindWidgetFrames() {
    _csaWidgetLoad ??= Promise.all(Array.from({ length: csaWindWidgetFrameCount() }, async (_, i) => {
      const r = await fetch(csaWindWidgetFrameUrl(i));
      if (!r.ok) throw new Error(`112395_1-${i}.png: ${r.status}`);
      return decodePng(new Uint8Array(await r.arrayBuffer()));
    })).then((imgs) => {
      cx._csaWidgetFrames.push(...imgs.map((img, i) => ({ tex: renderer.uploadTexture('img', `csa-wind:${i}`, csaToScreenOrder(img)), w: img.width, h: img.height })));
    }).catch((e) => console.warn('[come-sail-away] the wind widget\'s pictures did not load', e));
    return cx._csaWidgetFrames;
  }
  /** OnGUI's wind widget - after the HUD, as GUI.depth -1 draws it over DFU's - in every mode the helm is taken. */
  function csaDrawWindWidget() {
    if (!cx.csaRuntime) return;
    let w = null;
    csaCall(() => {
      if (!cx.csaRuntime.isSailing()) return;
      const frames = csaWindWidgetFrames();
      w = cx.csaRuntime.windWidget({ screenRect: { x: 0, y: 0, width: canvas.width, height: canvas.height }, textureSize: frames[0] ? [frames[0].w, frames[0].h] : [128, 128],
        largeHudHeight: csaHorseOffsetHeight(), paused: cx.gamePaused() });
      if (w && frames[w.frame]) renderer.drawScreenQuad(frames[w.frame].tex, w.rect, undefined, csaParseHexColor(String(w.color).replace(/^#/, ''), [1, 1, 1, 1]));
      const values = cx.csaRuntime.debugValues({ paused: cx.gamePaused() });   // OnGUI's debug values, the widget's own gate
      if (values) csaDrawList(values);
    });
  }
  /**
   * The others' boats posed, once a frame, and whoever stands aboard one carried. Posed off their words on the real
   * clock (their owners' worlds run on); then the deck I stand aboard carries me by its move
   * (scenes/comeSailAway/comeSailAwayAboard.js: my feet at their place on it, my facing turned with it) and each
   * one's colliders stand again where it now is, all before the eye is taken from the body: in the walking frame from
   * the mod's own step (csaUpdate, after the motor), else from the pool's frame. A mode's frame (a building, a
   * dungeon) stands no one's boat and puts me off any.
   */
  let _csaPeersPosed = false;
  function csaPeersFrame(dt) {
    if (_csaPeersPosed) return;
    _csaPeersPosed = true;
    cx.csaPeers.setEnabled(csaOn());   // a disabled mod is one DFU never loaded - nothing of a peer's stands (AUDIT HCC O8's law)
    if (csaOn()) cx.csaPeers.frame(dt);
    const boat = cx.csaAboard.frame({
      allowed: csaOn() && !!cx.online && cx.walkMode && cx.playerSpawned && !cx._teleporting && !cx._traveling && (cx.modes?.mode ?? 'exterior') === 'exterior' && !(playerEntity.health <= 0 || cx.modes?.deathUp?.()),   // a death puts me off (DC1: the body does not move while the camera dies)
      feet: () => cx.player.pos, height: cx.player.height ?? CAPSULE_HEIGHT, swimming: !!cx.player.isPlayerSwimming,
      ground: (b) => (!cx.player.grounded ? null : typeof cx.player.groundKey === 'string' && cx.player.groundKey.startsWith(`csaBoat:${csaBoatId(b)}:`) ? 'boat' : 'other'),
      carry: (d, yawDeg) => { cx.player.carryBy(d[0], d[1], d[2]); cx.cam.yaw += (yawDeg * Math.PI) / 180; cx._csaMovedPlayer = true; },   // the helm's turnPlayer: the child's world yaw turned with its parent's
    });
    if (boat || cx._csaBuckets.size) csaSyncColliders();   // the boats where they stand now (FIELD BUGS: every peer's, aboard or not - the one I left stands on)
  }
  /** CSA-B: the boats' own LateUpdate and their lanterns' Updates (the pool), on Time.deltaTime. */
  function csaPoolFrame(dt) {
    csaPeersFrame(dt);   // CSA-K: here when the mod's own step did not run this frame (a free camera, a mode's frame)
    _csaPeersPosed = false;
    if (csaOn()) cx.csa.frame(cx.gamePaused() ? 0 : dt * worldTimeScale(), { cityLightsOn: isCityLightsOn(minuteNow()), playerPosition: cx.player.pos });   // the peers' boats were posed off their words first, on the real clock (their owners' worlds run on)
  }
  let _csaWordKey = null;   // the word my last foes frame carried ('' none stood; null: none said yet)
  /** CSA-J: my boats for the others (systems/comeSailAway/comeSailAwayWire.js) - every active one, as it stands - on every full
   *  foes frame and on a moved word between them; the mod off, one null to take mine away. AUDIT PRE-MERGE 0928 O2:
   *  asked first with no frame - does my word ride this tick? - so a moved word asks for a frame, as the team's does
   *  (foesStream's force): a sailing boat rides every FOES_MS, a still one the full frames alone. */
  function csaWord(frame, full) {
    if (!cx.csaRuntime || !csaOn()) { if (!_csaWordKey) return false; if (frame) { frame.sa = null; _csaWordKey = ''; } return true; }
    const way = cx.csaRuntime.helmMotion?.() ?? null;   // the boat at the helm says its way - per game second, on the real clock at my time scale (nothing while a pause holds it)
    const scale = way ? (cx.gamePaused() ? 0 : worldTimeScale()) : 0;
    const view = cx.csaRuntime.AllBoats.filter((b) => b.GameObject?.activeSelf).map((b) => ({
      uid: b.uid, hull: b.hull, variant: b.variant, position: b.GameObject.position, rotation: b.GameObject.rotation,
      sails: b.Sails.reduce((m, sail, k) => (csaAnimatorOf(sail) && !csaAnimatorOf(sail).GetBool('Stowed') ? m | (1 << k) : m), 0),
      helm: cx.csaRuntime.isSailing() && b === cx.csaRuntime.state.CurrentBoat, light: !!b.LightOn,
      ...(way && way.boat === b ? { velocity: way.velocity.map((v) => v * scale), turn: way.turn * scale } : null),
      name: cx.fleetHost?.nameOf(b) ?? '',   // HOLDINGS: her name, for every other player to read over her
    }));
    const rec = csaWireRecord(view, cx.campToWire);
    if (rec && cx.modes?.sailingCabin) rec.cabin = 1;
    const key = csaRecordKey(rec);
    if (!full && key === _csaWordKey) return false;
    if (frame) { frame.sa = rec; _csaWordKey = key; }
    return true;
  }
  /** MY PLACE ABOARD ANOTHER'S BOAT, SAID - `ab` on my foes frame beside my boats' word: their owner, which of
   *  their boats, my feet in its own frame (scenes/comeSailAway/comeSailAwayAboard.js word). A changed word asks for the frame it
   *  rides (standing still on a moving deck changes nothing); every full frame says it again, null aboard nothing. */
  let _csaAboardKey = '';
  /** FIELD BUGS (the sea) #1: my place at my OWN helm, said as a passenger's is (scenes/comeSailAway/comeSailAwayAboard.js
   *  helmWord) - the boat I sail (my word's own order: the active boats), the helm in her deck's frame. Null ashore,
   *  aboard nothing of mine, or offline. */
  function csaHelmWord() {
    const boat = cx.csaRuntime?.isSailing() ? cx.csaRuntime.state.CurrentBoat : null;
    const id = cx.online?.id ?? null;
    if (!boat || !id) return null;
    const slot = cx.csaRuntime.AllBoats.filter((b) => b.GameObject?.activeSelf).indexOf(boat);
    return slot < 0 ? null : csaHelmWordOf(id, slot, boat, cx.player.height);
  }
  function csaAboardWord(frame, full) {
    const w = csaOn() ? (cx.csaAboard.word(cx.player.pos) ?? csaHelmWord()) : null;   // #1: or where I stand at my own helm
    const key = w ? JSON.stringify(w) : '';
    if (!full && key === _csaAboardKey) return false;
    if (frame) { frame.ab = w; _csaAboardKey = key; }
    return true;
  }
  /** the pose a boat of an owner's place will be drawn at this frame - mine (my word's own order), the helm's
   *  move of this frame made ahead (the online frame runs before the mod's LateUpdate), or a peer's as their next frame
   *  leads it - for the others aboard it, stood on its deck. Null where none stands. */
  function csaPoseAhead(owner, slot, dt) {
    // FIELD BUGS (the sea) #1: the frame the words are stood in - the root's pose ahead, carried by her deck's
    // bob (scenes/comeSailAway/comeSailAwayAboard.js deckPose: the one Come Sail Away rocks my boats by; a peer's copy rocks none)
    if (owner === (cx.online?.id ?? null)) {
      const boat = cx.csaRuntime?.AllBoats.filter((b) => b.GameObject?.activeSelf)[slot];
      if (!boat) return null;
      const pose = { position: boat.GameObject.position, rotation: boat.GameObject.rotation };
      const way = cx.csaRuntime.helmMotion?.();
      if (!way || way.boat !== boat) return csaDeckPose(boat, pose);
      const gdt = cx.gamePaused() ? 0 : dt * worldTimeScale();   // the mod's Time.deltaTime (csaUpdate's _csaDt)
      return csaDeckPose(boat, { position: pose.position.map((v, k) => v + way.velocity[k] * gdt), rotation: csaQuatMultiply(pose.rotation, csaQuatAngleAxis(way.turn * gdt, [0, 1, 0])) });
    }
    const boat = cx.csaPeers.boatAt(owner, slot);
    return boat ? csaDeckPose(boat, cx.csaPeers.poseAhead(boat, dt) ?? { position: boat.GameObject.position, rotation: boat.GameObject.rotation }) : null;
  }
  /** Both, in a mode's frame (a building, a dungeon), whose own motor and eye follow. */
  function csaFrame(dt) { csaUpdate(dt); csaPoolFrame(dt); }
  /** FIELD BUGS (the sea) #3: the zoom's reach at a boat's helm (player/seaZoom.js) - her hull mesh's own
   *  bounds, its largest half-extent, once a boat. */
  const _csaSeaReach = new WeakMap();
  function csaSeaReach(boat) {
    let r = _csaSeaReach.get(boat);
    if (r == null) {
      const e = csaMeshLocalBounds({ models: cx.csa.models }, boat.MeshCollider?.m_Mesh)?.extent;
      r = e ? seaZoomReach(Math.max(Math.abs(e[0]), Math.abs(e[1]), Math.abs(e[2]))) : 0;
      _csaSeaReach.set(boat, r);
    }
    return r;
  }
  /** #3: the camera's cast filter at a boat's helm - her own buckets passed by (the collider's `skip`), kept while the
   *  buckets stand as they were. */
  let _csaCamFilter = null, _csaCamFor = null, _csaCamSize = -1;
  function csaCameraFilter(boat) {
    if (_csaCamFor !== boat || _csaCamSize !== cx._csaBuckets.size) {
      const skip = [];
      for (const [key, b] of cx._csaBuckets) if (b.boat === boat) skip.push(key);
      _csaCamFilter = skip.length ? { skip } : null; _csaCamFor = boat; _csaCamSize = cx._csaBuckets.size;
    }
    return _csaCamFilter;
  }

  return { csaWaveFrames, csaParticleTextures, csaDrawParticlesOpaque, csaDrawParticlesBlended, csaDrawWaves, csaUpdate, csaSounds, csaSourceOneShot, csaDrawWindWidget, csaPoolFrame, csaWord, csaAboardWord, csaPoseAhead, csaFrame, csaSeaReach, csaCameraFilter };
}
