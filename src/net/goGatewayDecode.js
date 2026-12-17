// @ts-check
// GO-GATEWAY, THE READING HALF: the bytes the Go gateway sends, read into the words the session acts on - the field
// walker, the peer words back, the entity / look / pose / freeze readers, the int32 readers and decodeEnvelope. The
// writers and the session stay in goGateway.js, which re-exports these so every importer keeps its path.

const dec = new TextDecoder('utf-8', { fatal: false });

function* fields(u8) {
  let i = 0;
  const varint = () => { let r = 0n, s = 0n; for (;;) { if (i >= u8.length) throw new Error('truncated varint'); const c = u8[i++]; r |= BigInt(c & 0x7f) << s; if (!(c & 0x80)) return r; s += 7n; if (s > 63n) throw new Error('varint too long'); } };
  while (i < u8.length) {
    const key = Number(varint()); const field = key >>> 3, wire = key & 7;
    if (wire === 0) yield { field, wire, v: varint() };
    else if (wire === 5) { if (i + 4 > u8.length) throw new Error('truncated fixed32'); yield { field, wire, v: new DataView(u8.buffer, u8.byteOffset + i, 4).getFloat32(0, true) }; i += 4; }
    else if (wire === 1) { if (i + 8 > u8.length) throw new Error('truncated fixed64'); i += 8; }
    else if (wire === 2) { const n = Number(varint()); if (i + n > u8.length) throw new Error('truncated bytes'); yield { field, wire, v: u8.subarray(i, i + n) }; i += n; }
    else throw new Error(`bad wire type ${wire}`);
  }
}

const str = (v) => dec.decode(v);
/** The varints of a packed repeated field. */
function* varints(u8) {
  let i = 0;
  while (i < u8.length) { let s = 0, n = 0; for (;;) { if (i >= u8.length) throw new Error('truncated varint'); const b = u8[i++]; n += (b & 0x7f) * 2 ** s; if (b < 0x80) break; s += 7; if (s > 63) throw new Error('varint too long'); } yield n; }
}

export const PEER_WORDS = Object.freeze([
  [1, 'ts', 'uint'], [2, 'cl', 'uint'], [3, 'cw', 'float'], [4, 'ck', 'uint'], [5, 'cy', 'sint'], [6, 'cd', 'uint'],
  [7, 'rd', 'uint'], [8, 'rv', 'uint'], [9, 'hs', 'bool'], [10, 'rc', 'uint'], [11, 'ga', 'uint'], [12, 'gb', 'uint'], [13, 'gm', 'uint'],
  [14, 'hk', 'uint'], [15, 'hpx', 'float'], [16, 'hpy', 'float'], [17, 'hpz', 'float'], [18, 'hb', 'uint'], [19, 'hq', 'uint'], [20, 'hu', 'uint'], [21, 'uq', 'uint'],
  [22, 'st', 'uint'], [23, 'wb', 'uint'], [24, 'lh', 'bool'], [25, 'dd', 'bool'], [26, 'hl', 'bool'], [27, 'lt', 'uint'], [28, 'lc', 'bool'], [29, 'cv', 'uint'],
  [30, 'am', 'bool'], [31, 'cn', 'uint'], [32, 'cr', 'uint'], [33, 'ce', 'uint'], [34, 'ar', 'uint'], [35, 'fk', 'uint'],
].map((r) => Object.freeze(r)));
/** The PeerWords message for a JSON pose's words; `hp` (the struck point, an [x, y, z]) is split over hpx/hpy/hpz in
 *  the SERVER's metres (`toM` converts the pose's units). Empty bytes when the pose says nothing beyond the arm. */

/** The JSON pose's words back from PeerWords (validPose's keys, hp rejoined and converted out of the server's metres). */
export function decodePeerWords(u8, fromM = (v) => v) {
  const out = {}; const hp = [0, 0, 0]; let hit = false;
  for (const f of fields(u8)) {
    const row = PEER_WORDS[f.field - 1];
    if (!row || row[0] !== f.field) continue;
    const [, key, kind] = row;
    if (kind === 'float') { if (f.wire !== 5) continue; if (key[0] === 'h' && key[1] === 'p') { hp[String(key).charCodeAt(2) - 120] = fromM(f.v); hit = true; } else out[key] = f.v; }
    else if (f.wire !== 0) continue;
    else if (kind === 'bool') out[key] = Number(f.v) ? 1 : 0;
    else if (kind === 'sint') out[key] = zigzag(f.v);
    else out[key] = Number(f.v);
  }
  if (hit) out.hp = hp;
  return out;
}

export const requestIdHex = (u8) => Array.from(u8, (b) => b.toString(16).padStart(2, '0')).join('');

function decodeEntity(u8) {
  const e = { id: '', type: 0, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, mv: 0, wd: 0, hp: 0, mp: 0, mpMax: 0, foeType: 0, foeHealth: 0, foeState: 0, open: false, locked: false, lootHash: '', staffGlyph: '',
    // v1.2: the foe row, its state deltas, a cast, a projectile; the peer words as validPose's keys
    foeLevel: 0, foeSeed: 0, foeChampion: 0, foeRevenant: '', foeFlags: 0, foeHome: '', foeTarget: '', foeWindupTick: 0, foeMaxHealth: 0,
    castSpell: 0, castRange: 0, castElement: 0, castCount: 0, projKind: 0, projOwner: '', vx: 0, vy: 0, vz: 0, projSpell: 0, words: null,
    // the player's cosmetic counters (14-16) and the foe's sprite frame (23); the pool record's gender (53)
    swingCount: 0, swingState: 0, spellReadied: 0, animationTick: 0, foeGender: 0 };
  for (const f of fields(u8)) {
    if (f.field === 1 && f.wire === 2) e.id = str(f.v);
    else if (f.field === 2) e.type = Number(f.v);
    else if (f.field === 3) e.x = f.v; else if (f.field === 4) e.y = f.v; else if (f.field === 5) e.z = f.v;
    else if (f.field === 6) e.yaw = f.v; else if (f.field === 7) e.pitch = f.v;
    else if (f.field === 11) e.hp = Number(f.v);
    else if (f.field === 17) e.mp = Number(f.v); else if (f.field === 18) e.mpMax = Number(f.v);   // minor 2 (additive): the daemon's pool on my own row
    else if (f.field === 12) e.mv = Number(f.v); else if (f.field === 13) e.wd = Number(f.v) ? 1 : 0;
    else if (f.field === 14) e.swingCount = Number(f.v); else if (f.field === 15) e.swingState = Number(f.v); else if (f.field === 16) e.spellReadied = Number(f.v) ? 1 : 0; else if (f.field === 23) e.animationTick = Number(f.v);
    else if (f.field === 53) e.foeGender = Number(f.v);
    else if (f.field === 20) e.foeType = Number(f.v); else if (f.field === 21) e.foeHealth = Number(f.v); else if (f.field === 22) e.foeState = Number(f.v);
    else if (f.field === 24) e.foeLevel = Number(f.v); else if (f.field === 25) e.foeSeed = Number(f.v); else if (f.field === 26) e.foeChampion = Number(f.v);
    else if (f.field === 27 && f.wire === 2) e.foeRevenant = str(f.v); else if (f.field === 28) e.foeFlags = Number(f.v); else if (f.field === 29 && f.wire === 2) e.foeHome = str(f.v);
    else if (f.field === 30) e.open = !!Number(f.v); else if (f.field === 31) e.locked = !!Number(f.v);
    else if (f.field === 40 && f.wire === 2) e.lootHash = str(f.v);
    else if (f.field === 41 && f.wire === 2) e.name = str(f.v);   // v1.1: the player's issued name rides the row
    else if (f.field === 42 && f.wire === 2) e.staffGlyph = str(f.v);   // MOD PAGE M4: the designated mod character's role rides the row (S32)
    else if (f.field === 43 && f.wire === 2) e.words = decodePeerWords(f.v);   // v1.2: in the server's metres here; _goEntity converts hp with the pose
    else if (f.field === 10 && f.wire === 2) e.look = decodeLook(f.v);
    else if (f.field === 50 && f.wire === 2) e.foeTarget = str(f.v); else if (f.field === 51) e.foeWindupTick = Number(f.v); else if (f.field === 52) e.foeMaxHealth = Number(f.v);
    else if (f.field === 60) e.castSpell = Number(f.v); else if (f.field === 61) e.castRange = Number(f.v); else if (f.field === 62) e.castElement = Number(f.v); else if (f.field === 63) e.castCount = Number(f.v);
    else if (f.field === 70) e.projKind = Number(f.v); else if (f.field === 71 && f.wire === 2) e.projOwner = str(f.v);
    else if (f.field === 72) e.vx = f.v; else if (f.field === 73) e.vy = f.v; else if (f.field === 74) e.vz = f.v; else if (f.field === 75) e.projSpell = Number(f.v);
  }
  return e;
}

function decodeLook(u8) {
  const look = { race: 0, gender: 0, face: 0, equip: [] };
  for (const f of fields(u8)) {
    if (f.field === 1 && f.wire === 0) look.race = Number(f.v); else if (f.field === 2 && f.wire === 0) look.gender = Number(f.v); else if (f.field === 3 && f.wire === 0) look.face = Number(f.v);
    else if (f.field === 4 && f.wire === 2) {
      const e = { slot: 0, templateIndex: 0, group: 0, material: 0, dye: 0, variant: 0 };   // group: LOOK_GROUPS' index + 1, 0 unsaid (goLook.js derives it from the template then)
      for (const g of fields(f.v)) { if (g.wire !== 0) continue; if (g.field === 1) e.slot = Number(g.v); else if (g.field === 2) e.templateIndex = Number(g.v); else if (g.field === 3) e.group = Number(g.v); else if (g.field === 4) e.material = Number(g.v); else if (g.field === 5) e.dye = Number(g.v); else if (g.field === 6) e.variant = Number(g.v); }
      look.equip.push(e);
    }
  }
  return look;
}

// v1.1 pose updates: PoseUpdate{index, x_cm, y_cm, z_cm (sint32 zigzag), yaw_q (1/65535 turn), flags bit0-1 mv, bit2 wd}
const zigzag = (v) => { const n = BigInt.asUintN(64, v); return Number((n >> 1n) ^ -(n & 1n)); };
function decodePose(u8) {
  const p = { index: 0, x: 0, y: 0, z: 0, yaw: 0, mv: 0, wd: 0 };
  for (const f of fields(u8)) {
    if (f.wire !== 0) continue;
    if (f.field === 1) p.index = Number(f.v);
    else if (f.field === 2) p.x = zigzag(f.v) / 100; else if (f.field === 3) p.y = zigzag(f.v) / 100; else if (f.field === 4) p.z = zigzag(f.v) / 100;
    else if (f.field === 5) p.yaw = (Number(f.v) / 65535) * Math.PI * 2;
    else if (f.field === 6) { const fl = Number(f.v); p.mv = fl & 3; p.wd = fl & 4 ? 1 : 0; }
  }
  return p;
}
/** A Freeze (S39): until in unix seconds, 0 for "until unfrozen"; the reason staff wrote. */
function decodeFreeze(u8) {
  const z = { until: 0, reason: '' };
  for (const f of fields(u8)) { if (f.field === 1 && f.wire === 0) z.until = Number(f.v); else if (f.field === 2 && f.wire === 2) z.reason = str(f.v); }
  return z;
}
/** A proto int32: a 64-bit two's complement varint, read back to its sign. */
const int32 = (v) => Number(BigInt.asIntN(32, BigInt(v)));
/** A packed repeated int32 (wire type 2 of 64-bit varints). */
function* packedInt32s(u8) { let i = 0; while (i < u8.length) { let r = 0n, s = 0n; for (;;) { if (i >= u8.length) throw new Error('truncated varint'); const c = u8[i++]; r |= BigInt(c & 0x7f) << s; if (!(c & 0x80)) break; s += 7n; if (s > 63n) throw new Error('varint too long'); } yield int32(r); } }
/** A packed repeated uint32 (wire type 2 of varints). */
function* packedUints(u8) { let i = 0; while (i < u8.length) { let r = 0, s = 0; for (;;) { if (i >= u8.length) throw new Error('truncated varint'); const c = u8[i++]; r += (c & 0x7f) * 2 ** s; if (!(c & 0x80)) break; s += 7; if (s > 63) throw new Error('varint too long'); } yield r; } }

// the router's own bounds on the riders (partipc HeldRowsMax / HeldBytesMax): a word past them is no word
export const HELD_ROWS_MAX = 64;
export const HELD_BYTES_MAX = 16384;

/** A claim's rows (ActionReceipt.loot_items): a JSON array of item records in the save's shape, each judged by the
 *  pack's own item law when taken; bytes that are no array are no rows. */
function lootRows(raw) {
  if (!raw || !raw.length || raw.length > HELD_BYTES_MAX) return null;   // the riders' byte bound, checked before any parse
  let rows;
  try { rows = JSON.parse(str(raw)); } catch { return null; }
  return Array.isArray(rows) ? rows.slice(0, HELD_ROWS_MAX).filter((r) => r !== null && typeof r === 'object' && !Array.isArray(r)) : null;   // the riders' row bound, one number for both
}
function heldRows(raw) {
  if (!raw || raw.length > HELD_BYTES_MAX) return null;
  let rows;
  try { rows = JSON.parse(str(raw)); } catch { return null; }
  return Array.isArray(rows) && rows.length <= HELD_ROWS_MAX && rows.every((r) => r !== null && typeof r === 'object' && !Array.isArray(r)) ? rows : null;
}

/** One server frame -> {kind, ...} or null for a frame this client does not read. Throws on malformed bytes. */
export function decodeEnvelope(u8) {
  let tick = 0, out = null;
  for (const f of fields(u8)) {
    if (f.field === 4 && f.wire === 0) tick = Number(f.v);
    else if (f.wire !== 2) continue;
    else if (f.field === 20) {
      // the server's stamp (fields 9-13); the ruleset's held ids (field 14); the rates and the place (5-7); the sheet the
      // server holds of me (CharacterFacts 2-9, 13): the pools my bars stand from at the join, the badge my card wears
      const h = { kind: 'hello', sessionId: '', characterId: '', displayName: '', tick: 0, simHz: 0, replicationHz: 0, worldSpace: '', instanceId: '', staffGlyph: '', frozen: null, tradeFrozen: null, protocolMajor: 0, protocolMinor: 0, serverBuild: '', minClientBuild: '', channel: '', heldFeatures: /** @type {string[]} */ ([]),
        sheet: { renownLevel: 0, guildTag: '', title: '', maxHealth: 0, curHealth: 0, maxMagicka: 0, curMagicka: 0, level: 0, look: /** @type {any} */ (null) }, scene: '' };
      for (const g of fields(f.v)) {
        if (g.field === 1 && g.wire === 2) h.sessionId = str(g.v); else if (g.field === 2 && g.wire === 2) h.characterId = str(g.v);
        else if (g.field === 3) h.tick = Number(g.v); else if (g.field === 4) h.simHz = Number(g.v); else if (g.field === 5 && g.wire === 0) h.replicationHz = Number(g.v);
        else if (g.field === 6 && g.wire === 2) h.worldSpace = str(g.v); else if (g.field === 7 && g.wire === 2) { h.instanceId = str(g.v); h.scene = h.instanceId; }   // instance_id: the scene the server stood my row in (character_position.scene_key), the dungeon I reconnected inside of or the open world
        else if (g.field === 8 && g.wire === 2) for (const c of fields(g.v)) {
          if (c.field === 1 && c.wire === 2) h.displayName = str(c.v);
          else if (c.field === 2 && c.wire === 0) h.sheet.renownLevel = Number(c.v); else if (c.field === 3 && c.wire === 2) h.sheet.guildTag = str(c.v); else if (c.field === 13 && c.wire === 2) h.sheet.title = str(c.v);
          else if (c.field === 4 && c.wire === 0) h.sheet.maxHealth = Number(c.v); else if (c.field === 5 && c.wire === 0) h.sheet.curHealth = Number(c.v);
          else if (c.field === 6 && c.wire === 0) h.sheet.maxMagicka = Number(c.v); else if (c.field === 7 && c.wire === 0) h.sheet.curMagicka = Number(c.v);
          else if (c.field === 8 && c.wire === 0) h.sheet.level = Number(c.v); else if (c.field === 9 && c.wire === 2) h.sheet.look = decodeLook(c.v);
          else if (c.field === 10 && c.wire === 2) h.staffGlyph = str(c.v);   // MOD PAGE M4 (S32): the glyph follows the designated mod character
          else if (c.field === 11 && c.wire === 2) h.frozen = decodeFreeze(c.v); else if (c.field === 12 && c.wire === 2) h.tradeFrozen = decodeFreeze(c.v);   // S39: the account's freezes
        }
        else if (g.field === 9 && g.wire === 0) h.protocolMajor = Number(g.v); else if (g.field === 10 && g.wire === 0) h.protocolMinor = Number(g.v);
        else if (g.field === 11 && g.wire === 2) h.serverBuild = str(g.v); else if (g.field === 12 && g.wire === 2) h.minClientBuild = str(g.v); else if (g.field === 13 && g.wire === 2) h.channel = str(g.v);
        else if (g.field === 14 && g.wire === 2) h.heldFeatures.push(str(g.v));
      }
      out = h;
    } else if (f.field === 21) {
      // the snapshot's id and its chunk (index of count): a chunked world is merged before it stands (goGateway.js)
      const s = { kind: 'snapshot', entities: [], index: [], snapshotId: 0, chunkIndex: 0, chunkCount: 0 };
      for (const g of fields(f.v)) { if (g.field === 4 && g.wire === 2) s.entities.push(decodeEntity(g.v)); else if (g.field === 5 && g.wire === 2) s.index.push(...packedUints(g.v)); else if (g.field === 5 && g.wire === 0) s.index.push(Number(g.v)); else if (g.field === 1 && g.wire === 0) s.snapshotId = Number(g.v); else if (g.field === 2 && g.wire === 0) s.chunkIndex = Number(g.v); else if (g.field === 3 && g.wire === 0) s.chunkCount = Number(g.v); }
      out = s;
    } else if (f.field === 22) {
      const d = { kind: 'delta', changed: [], removed: [], index: [], poses: [], baselineSnapshotId: 0 };
      for (const g of fields(f.v)) {
        if (g.field === 1 && g.wire === 0) d.baselineSnapshotId = Number(g.v);
        else if (g.field === 2 && g.wire === 2) d.changed.push(decodeEntity(g.v)); else if (g.field === 3 && g.wire === 2) d.removed.push(str(g.v));
        else if (g.field === 4 && g.wire === 2) d.index.push(...packedUints(g.v)); else if (g.field === 4 && g.wire === 0) d.index.push(Number(g.v));
        else if (g.field === 5 && g.wire === 2) d.poses.push(decodePose(g.v));
      }
      out = d;
    } else if (f.field === 23) {
      // the partition's word on my own row after an input: where it stood me (the server's metres) and how fast, held (my feet lay past the resync bound), and the clock rate it runs at
      const r = { kind: 'inputResult', seq: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, tickRate: 0, held: false };
      for (const g of fields(f.v)) { if (g.field === 1 && g.wire === 0) r.seq = Number(g.v); else if (g.field === 9 && g.wire === 0) r.held = !!Number(g.v); else if (g.wire !== 5) continue; else if (g.field === 2) r.x = g.v; else if (g.field === 3) r.y = g.v; else if (g.field === 4) r.z = g.v; else if (g.field === 5) r.vx = g.v; else if (g.field === 6) r.vy = g.v; else if (g.field === 7) r.vz = g.v; else if (g.field === 8) r.tickRate = g.v; }
      out = r;
    } else if (f.field === 14) {
      // the gateway's probe: answered with its id (ProbePong, 15) so the server's own clock sees this client alive
      const p = { kind: 'probePing', probeId: 0n };
      for (const g of fields(f.v)) if (g.field === 1 && g.wire === 0) p.probeId = BigInt(/** @type {bigint} */ (g.v));
      out = p;
    } else if (f.field === 24) {
      const c = { kind: 'chat', sender: '', scope: 0, text: '', tick: 0, senderId: '', me: false };   // sender_id (5): the speaker's row, the id a hearer measures earshot against; me (6): an action line
      for (const g of fields(f.v)) { if (g.field === 1 && g.wire === 2) c.sender = str(g.v); else if (g.field === 2) c.scope = Number(g.v); else if (g.field === 3 && g.wire === 2) c.text = str(g.v); else if (g.field === 4) c.tick = Number(g.v); else if (g.field === 5 && g.wire === 2) c.senderId = str(g.v); else if (g.field === 6 && g.wire === 0) c.me = !!Number(g.v); }
      out = c;
    } else if (f.field === 26) {
      const r = { kind: 'receipt', requestId: '', status: 0, damage: 0, slain: false, reason: 0, hit: null, foeHp: null, magicka: null, healthPct: null, fatigue: null, serverDistCm: null, serverLimitCm: null, health: null, healed: null, healedMagicka: null, healSource: null, gold: null, lootItems: null, silver: null, lootDropped: null, accepted: null, sceneKey: null, copy: null, stood: null };   // sceneKey / copy / stood: a scene move's answer (11, 12, 24-26)   // v1.2: an attack's damage, the kill, a refusal's reason; then whether it hit and the target's hp after the blow; a cast's magicka after the spend, said only by a cast's receipt; a claim's rows, silver and refused count
      for (const g of fields(f.v)) { if (g.field === 1 && g.wire === 2) r.requestId = requestIdHex(g.v); else if (g.field === 2 && g.wire === 0) r.status = Number(g.v); else if (g.field === 3 && g.wire === 0) r.damage = Number(g.v); else if (g.field === 4 && g.wire === 0) r.slain = !!Number(g.v); else if (g.field === 5 && g.wire === 0) r.reason = Number(g.v); else if (g.field === 6 && g.wire === 0) r.hit = !!Number(g.v); else if (g.field === 7 && g.wire === 0) r.foeHp = int32(g.v); else if (g.field === 8 && g.wire === 2) r.lootItems = lootRows(g.v); else if (g.field === 9 && g.wire === 0) r.silver = Number(g.v); else if (g.field === 10 && g.wire === 0) r.lootDropped = Number(g.v); else if (g.field === 13 && g.wire === 0) r.accepted = int32(g.v); else if (g.field === 14 && g.wire === 0) r.healthPct = Number(g.v); else if (g.field === 15 && g.wire === 0) r.magicka = int32(g.v); else if (g.field === 16 && g.wire === 0) r.fatigue = int32(g.v); else if (g.field === 17 && g.wire === 0) r.serverDistCm = Number(g.v); else if (g.field === 18 && g.wire === 0) r.serverLimitCm = Number(g.v); else if (g.field === 19 && g.wire === 0) r.health = int32(g.v); else if (g.field === 20 && g.wire === 0) r.healed = int32(g.v); else if (g.field === 21 && g.wire === 0) r.healedMagicka = int32(g.v); else if (g.field === 22 && g.wire === 0) r.healSource = Number(g.v); else if (g.field === 23 && g.wire === 0) r.gold = Number(g.v); else if (g.field === 11 && g.wire === 2) r.sceneKey = str(g.v); else if (g.field === 12 && g.wire === 0) r.copy = Number(g.v); else if (g.field >= 24 && g.field <= 26 && g.wire === 5) (r.stood ??= { x: 0, y: 0, z: 0 })[g.field === 24 ? 'x' : g.field === 25 ? 'y' : 'z'] = g.v; }   // 17/18: what the partition measured when it refused on reach or sight (centimetres)
      out = r;
    } else if (f.field === 27) {
      out = { kind: 'relay', text: str(f.v) };   // v1.2: one relay frame the room said, as online.js _receive reads it
    } else if (f.field === 25) {
      const e = { kind: 'error', code: 0, message: '', reconnect: false };
      for (const g of fields(f.v)) { if (g.field === 1) e.code = Number(g.v); else if (g.field === 2 && g.wire === 2) e.message = str(g.v); else if (g.field === 3) e.reconnect = !!Number(g.v); }
      out = e;
    } else if (f.field === 28) {
      // minor 2 (additive): a foe's death in my scene - who struck it, the pile it left, the quest it served - said once per death
      const d = { kind: 'foeDied', foeId: '', killer: '', assists: [], pileId: '', scene: '', questUid: 0, questSymbol: '', questName: '', questOwner: '' };
      for (const g of fields(f.v)) {
        if (g.wire === 2) { const s = str(g.v); if (g.field === 1) d.foeId = s; else if (g.field === 2) d.killer = s; else if (g.field === 3) d.assists.push(s); else if (g.field === 4) d.pileId = s; else if (g.field === 5) d.scene = s; else if (g.field === 7) d.questSymbol = s; else if (g.field === 8) d.questName = s; else if (g.field === 9) d.questOwner = s; }
        else if (g.field === 6 && g.wire === 0) d.questUid = Number(g.v);
      }
      out = d;
    } else if (f.field === 29) {
      // minor 2 (additive): the partition stood again from its checkpoint; the next snapshot is the truth
      const r = { kind: 'restored', partition: 0, epoch: 0, tick: 0 };
      for (const g of fields(f.v)) { if (g.wire !== 0) continue; if (g.field === 1) r.partition = Number(g.v); else if (g.field === 2) r.epoch = Number(g.v); else if (g.field === 3) r.tick = Number(g.v); }
      out = r;
    } else if (f.field === 30) {
      // minor 2 (additive): a landing on me - who cast what, the damage, my sheet after it - the server's word the hit feel plays from
      const l = { kind: 'landed', from: '', fromKind: 0, via: 0, spell: 0, damage: 0, health: 0, maxHealth: 0, magicka: 0, fatigue: 0, out: [], flags: 0, kept: [] };
      for (const g of fields(f.v)) {
        if (g.wire === 2) { if (g.field === 1) l.from = str(g.v); else if (g.field === 12) l.kept.push(str(g.v)); else if (g.field === 10) l.out.push(...packedInt32s(g.v)); }
        else if (g.wire !== 0) continue;
        else if (g.field === 2) l.fromKind = Number(g.v); else if (g.field === 3) l.via = Number(g.v); else if (g.field === 4) l.spell = Number(g.v);
        else if (g.field === 5) l.damage = int32(g.v); else if (g.field === 6) l.health = int32(g.v); else if (g.field === 7) l.maxHealth = int32(g.v);
        else if (g.field === 8) l.magicka = int32(g.v); else if (g.field === 9) l.fatigue = int32(g.v); else if (g.field === 10) l.out.push(int32(g.v)); else if (g.field === 11) l.flags = Number(g.v);
      }
      out = l;
    } else if (f.field === 31) {
      // a quest wave's bodies or its end, to the owner and its party; only the owner's copy names its ask (client uid, request id)
      const q = { kind: 'questFoes', questUid: 0, questName: '', symbol: '', owner: '', foeIds: [], done: false, scene: '', clientUid: 0, requestId: '' };
      for (const g of fields(f.v)) {
        if (g.wire === 2) { if (g.field === 9) q.requestId = requestIdHex(g.v); else { const s = str(g.v); if (g.field === 2) q.questName = s; else if (g.field === 3) q.symbol = s; else if (g.field === 4) q.owner = s; else if (g.field === 5) q.foeIds.push(s); else if (g.field === 7) q.scene = s; } }
        else if (g.wire === 0) { if (g.field === 1) q.questUid = Number(g.v); else if (g.field === 6) q.done = !!Number(g.v); else if (g.field === 8) q.clientUid = Number(g.v); }
      }
      out = q;
    } else if (f.field === 32) {
      // the rider rows the server holds on me, its JSON verbatim; the seq is a u64, kept whole for the newer-only test
      const h = { kind: 'held', seq: 0n, rows: /** @type {any[]|null} */ (null) };
      let raw = null;
      for (const g of fields(f.v)) { if (g.field === 1 && g.wire === 0) h.seq = BigInt(/** @type {bigint} */ (g.v)); else if (g.field === 2 && g.wire === 2) raw = g.v; }
      h.rows = heldRows(raw);
      out = h;
    } else if (f.field === 33) {
      // a pile I could have searched was lost when the partition restarted without it, said once
      const p = { kind: 'pileLost', pileId: '', foeId: '', scene: '' };
      for (const g of fields(f.v)) { if (g.wire !== 2) continue; const s = str(g.v); if (g.field === 1) p.pileId = s; else if (g.field === 2) p.foeId = s; else if (g.field === 3) p.scene = s; }
      out = p;
    } else if (f.field === 34) {
      // something waits for me on the account service (1 a staff message): fetched with my own session, never read off this wire
      const n = { kind: 'nudge', nudge: 0 };
      for (const g of fields(f.v)) if (g.field === 1 && g.wire === 0) n.nudge = Number(g.v);
      out = n;
    } else if (f.field === 35) {
      // a live event's start, stage or end: the words the server says, the timer of a timed hold, its regions and players
      const e = { kind: 'event', eventId: '', eventKind: '', name: '', phase: 0, stage: '', text: '', secondsLeft: 0, tier: 1, regions: /** @type {number[]} */ ([]), players: 0 };
      for (const g of fields(f.v)) {
        if (g.wire === 2) {
          if (g.field === 1) e.eventId = str(g.v); else if (g.field === 2) e.eventKind = str(g.v); else if (g.field === 3) e.name = str(g.v);
          else if (g.field === 5) e.stage = str(g.v); else if (g.field === 6) e.text = str(g.v);
          else if (g.field === 9) { for (const r of varints(g.v)) e.regions.push(Number(r)); }
        } else if (g.wire === 0) {
          if (g.field === 4) e.phase = Number(g.v); else if (g.field === 7) e.secondsLeft = Number(g.v); else if (g.field === 8) e.tier = Number(g.v);
          else if (g.field === 9) e.regions.push(Number(g.v)); else if (g.field === 10) e.players = Number(g.v);
        }
      }
      out = e;
    }
  }
  if (out) out.serverTick = tick;
  return out;
}

/** SELFHOST (2026-11-15, the owner: "GO backend full out"): THE GATEWAY A BUILD IS MADE FOR. The self-host edge builds
 *  the client with `VITE_TUO_GATEWAY_URL=wss://<domain>/ws` (selfhost/compose/Containerfile.edge; a build's own
 *  `VITE_TUO_GO_GATEWAY` still wins), and that build dials the Go gateway by default - the relay is the lane only
 *  where no gateway was built in, or on `?gogateway=off`. A node test and the public dev page have no build-time
 *  gateway and keep the opt-in. */
