// Rust parity doors: the collider counts and the quest probe the Rust client is checked against, in the pixel's own metres.
// World host only.

import { fail } from './errors.js';

const mulberry32 = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const stringHash = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0; return h >>> 0; };
const r3 = (v) => Math.round(Number(v) * 1000) / 1000;

export function createOracle(ctx) {
  const h = ctx.host;
  const need = () => { if (h.kind !== 'world' || !h.collider) fail('E_HOST', 'the oracle doors are the world host\'s', { fix: 'session.load world' }); };
  // Each addMesh is tagged with the model whose CPU copy it hands over (-1 for a mesh that is no model's), so the parts read by model.
  const partTags = new Map();
  if (h.kind === 'world' && h.collider && h.cpuModels) {
    const collider = h.collider, cpuModels = h.cpuModels;
    const addMeshUntagged = collider.addMesh.bind(collider);
    collider.addMesh = (key, positions, indices, matrix, translation = null, rotation = null) => {
      let id = -1;
      for (const [mid, cpu] of cpuModels) if (cpu?.positions === positions) { id = mid; break; }
      (partTags.get(key) ?? partTags.set(key, []).get(key)).push([id, indices.length / 3]);
      return addMeshUntagged(key, positions, indices, matrix, translation, rotation);
    };
    const removeBucketUntagged = collider.removeBucket.bind(collider);
    collider.removeBucket = (key) => { partTags.delete(key); return removeBucketUntagged(key); };
  }
  // Shot mode never opens the quest box, so its prompts are caught in place of it.
  const prompts = []; let promptId = 0;
  const deps = h.questBridge?.()?.machine?.deps;
  if (deps) {
    deps.showPrompt = (q, message, respond) => { prompts.push({ id: ++promptId, quest: q.uid, message: message.id, buttons: [], yesNo: true, respond }); };
    deps.showPromptMulti = (q, message, buttons, respond) => { prompts.push({ id: ++promptId, quest: q.uid, message: message.id, buttons: [...buttons], yesNo: false, respond }); };
  }
  const questState = () => {
    const m = h.questBridge?.()?.machine; if (!m) return null;
    const quests = [...m.quests.values()].map((q) => ({
      name: q.questName, uid: q.uid, complete: !!q.questComplete, success: !!q.questSuccess, tombstoned: !!q.questTombstoned,
      tasks: [...q.tasks.values()].map((t) => [t.symbol.name, !!t.triggered, !!t.dropped]),
      actions: [...q.tasks.values()].map((t) => t.actions.map((a) => (a.isComplete ? '1' : '0')).join('')),
      foes: [...q.resources.values()].filter((r) => r.isFoe).map((r) => [r.symbol.name, r.killCount]),
      hidden: [...q.resources.values()].filter((r) => r.isHidden).map((r) => r.symbol.name),
      clocks: [...q.resources.values()].filter((r) => r.isClock).map((r) => [r.symbol.name, !!r.clockEnabled, !!r.clockFinished, r.remainingTimeInSeconds]),
      log: [...q.activeLogMessages.values()].map((e) => [e.stepID, e.messageID]),
      places: [...q.resources.values()].filter((r) => r.isPlace).map((r) => { const sd = r.siteDetails; const fp = sd?.selectedMarker?.flatPosition; return { symbol: r.symbol.name, site: sd ? { siteType: sd.siteType, mapId: sd.mapId, locationId: sd.locationId, regionName: sd.regionName, locationName: sd.locationName, buildingKey: sd.buildingKey, buildingName: sd.buildingName ?? null, marker: fp ? [r3(fp.x), r3(fp.y), r3(fp.z)] : null, markerId: sd.selectedMarker?.markerID ?? 0 } : null }; }),
    }));
    const journal = [...m.quests.values()].filter((q) => !h.isShelved(q)).flatMap((q) => [...q.activeLogMessages.values()].map((e) => [q.uid, e.stepID, e.messageID]));
    return { t: r3(h.ownMinutes() * 60), quests, prompts: prompts.map((p) => ({ id: p.id, quest: p.quest, message: p.message, buttons: p.buttons, yesNo: p.yesNo })), journal };
  };
  return {
    commands: {
      'oracle.census': () => {
        need();
        return { buckets: [...h.collider._buckets.entries()].map(([k, b]) => {
          const parts = [], boxes = [];
          for (let i = 0; i < b.tris.length; i++) {
            const p = b.part[i] ?? 0; parts[p] = (parts[p] ?? 0) + 1;
            const bx = boxes[p] ??= [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
            for (const v of b.tris[i]) for (let a = 0; a < 3; a++) { if (v[a] < bx[a]) bx[a] = v[a]; if (v[a] > bx[a + 3]) bx[a + 3] = v[a]; }
          }
          return { key: String(k), tris: b.tris.length, parts: Array.from(parts, (n) => n ?? 0), boxes: Array.from(boxes, (x) => (x ? x.map((v) => Math.round(v * 100) / 100) : null)), min: [...b.min], max: [...b.max], moves: !!b.moves };
        }) };
      },
      'oracle.trisNear': ({ at: [x, y, z], r }) => {
        need();
        const cur = h.state.current, tr = h.state.pixelTranslation(cur.x, cur.y), out = [];
        for (const [k, b] of h.collider._buckets.entries()) {
          const t = b.t();
          for (let i = 0; i < b.tris.length; i++) {
            const tri = b.tris[i];
            let near = true;
            for (let a = 0; a < 3 && near; a++) { const o = [x, y, z][a] - t[a] + tr[a]; let lo = Infinity, hi = -Infinity; for (const v of tri) { if (v[a] < lo) lo = v[a]; if (v[a] > hi) hi = v[a]; } near = o >= lo - r && o <= hi + r; }
            if (near) out.push({ key: String(k), part: b.part[i] ?? 0, tri: tri.map((v) => [v[0] + t[0] - tr[0], v[1] + t[1] - tr[1], v[2] + t[2] - tr[2]]) });
            if (out.length >= 400) return { tris: out, truncated: true };
          }
        }
        return { tris: out, truncated: false };
      },
      'oracle.partTags': ({ key }) => { need(); return { tags: partTags.get(key) ?? null }; },
      'oracle.pixelModels': () => { need(); const cur = h.state.current, p = h.built.get(`${cur.x},${cur.y}`); return { models: (p?.models ?? []).map((e) => e._order ?? null) }; },
      'oracle.collRay': ({ from, dir, max }) => { need(); return { hit: h.collider.raycast([...from], [...dir], max) ?? null }; },
      'oracle.collKeys': () => { need(); return { keys: [...h.collider._buckets.entries()].slice(0, 300).map(([k, b]) => [k, b.tris.length, b.min, b.max]) }; },
      'oracle.motor': () => {
        need();
        const { player, collider, state, built, heightAt, surfaceAt, worldHeight, heightCell, HEIGHTMAP_DIMENSION } = h;
        const cur = state.current, tr = state.pixelTranslation(cur.x, cur.y), f = player.pos;
        const rays = {};
        for (const hh of [0.3, 0.9, 1.5]) for (const [n, d] of [['+z', [0, 0, 1]], ['+x', [1, 0, 0]], ['-z', [0, 0, -1]], ['-x', [-1, 0, 0]]]) rays[`h${hh}${n}`] = collider.raycast([f[0], f[1] + hh, f[2]], d, 50);
        const pb = built.get(`${cur.x},${cur.y}`), lx = f[0] - tr[0], lz = f[2] - tr[2], ix = Math.min(HEIGHTMAP_DIMENSION - 2, Math.floor(lx / heightCell)), iz = Math.min(HEIGHTMAP_DIMENSION - 2, Math.floor(lz / heightCell));
        const corners = pb ? [0, 1].flatMap((a) => [0, 1].map((b) => pb.samples[(ix + a) * HEIGHTMAP_DIMENSION + iz + b])) : null;
        return { cover: !!collider.cover, worldHeight, heightCell, cell: [ix, iz], corners, feet: [f[0] - tr[0], f[1] - tr[1], f[2] - tr[2]], ground: heightAt(f[0], f[2]) - tr[1], surface: surfaceAt(f[0], f[2]) - tr[1], grounded: !!player.grounded, velY: player.velY, jumping: !!player.jumping, falling: !!player.falling, freeze: player.freezeMotor, cancel: !!player.cancelMovement, arena: player.arena ?? player._arena ?? null, moveSpeed: player.moveSpeed, speed: player.speed, running: !!player.isRunning, crouching: !!player.crouching, transport: player.transportMode, swimming: !!player.swimming, levitating: !!player.levitating, sunk: !!player.sunk, wall: !!player._wall, pkMove: !!player._pkMove, climbing: !!player.climb?.isClimbing, groundKey: player.groundKey ?? null, groundedTime: player.groundedTime, rays };
      },
      'oracle.quest': ({ name, factionId }) => {
        need();
        const m = h.questBridge?.()?.machine; if (!m) fail('E_STATE', 'no quest machine yet', { fix: 'session.ready first' });
        const rolls = mulberry32(stringHash(String(name)));
        const was = Math.random; Math.random = rolls;
        let q = null;
        try { q = m.startQuestByName(String(name), Number(factionId) || 0, { rolls }); if (q) m.tick(); } finally { Math.random = was; }
        return { uid: q ? q.uid : null };
      },
      'oracle.questState': () => { need(); return questState(); },
      'oracle.questStep': ({ seconds }) => { need(); h.advanceOwnMinutes(seconds / 60); h.questBridge?.()?.machine?.tick(); return questState(); },
      'oracle.questAnswer': ({ id, button }) => {
        need();
        const i = id ? prompts.findIndex((p) => p.id === id) : (prompts.length ? 0 : -1);
        if (i < 0) return { answered: false };
        const [p] = prompts.splice(i, 1);
        p.respond(p.yesNo ? button !== 0 : button);
        return { answered: true };
      },
    },
  };
}
