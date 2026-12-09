// The rig assembly's text, moved verbatim out of src/combat/fpArm.js (its lines 464-915); fpArm.js re-exports
// what it exported, so every importer reads the same names. Imports and the closing export list are the move's own.
import { trs } from '../../world/mat4.js';
import { CHAR_SPRITE_RT_SIZE } from '../../render/renderer.js';
import { parseNif } from '../../formats/morrowind/mwNifFile.js';
import { meshBounds } from '../../formats/morrowind/mwFirstPerson.js';
import { diffuseAt, emissiveAt } from '../../formats/morrowind/mwNifMesh.js';
import { HOLSTER_SLOTS } from '../../systems/weaponSheathing.js';

/**
 * RULE 54, AND THE PORT MAPPER IS GONE.
 *
 * MW-D8 shipped an invented framing - fit the arm's clip bounds into a
 * fixed span, push it ARM_FORWARD metres ahead of the eye and ARM_DROP
 * below it, cast the lens down by a constant - and its own comment said
 * it was "a PORT DECISION, not a claim of parity" and that rule 54 was
 * the authentic answer. Nerd-Garden-Co's screenshot is what that decision looks
 * like on retail data: two forearms adrift at the horizon, detached,
 * wrong scale, wrong angle.
 *
 * The authentic law needs no framing at all, because the camera is
 * INSIDE THE RIG:
 *
 *   mTrackingNode = getNode("Camera") ?? getNode("Head")   camera.cpp:353
 *   position      = that node's world translation, and in first person
 *                   NO height term at all                  camera.cpp:96
 *   orientation   = the PLAYER's look                      camera.cpp:127
 *   the neck takes 0.75 of the pitch              npcanimation.cpp:719
 *   first person field of view = 60.0            settings-default.cfg
 *
 * Everything else follows. The arms sit where Morrowind authored them
 * relative to that node, at whatever scale the file uses, because the
 * camera and the arms are in the same rig. There is no metre to convert
 * into and no span to fit - which is why the invented version could
 * never have been made right by tuning its constants.
 *
 * AND THE BASIS CHANGE NOTHING IN THE CHAIN EVER MADE. A Morrowind NIF
 * is Z-UP with +Y forward; this renderer is Y-UP with -Z forward.
 * Neither the reader, the flattener, the assembly nor the pass converted
 * between them, so the rig was drawn lying on its side and pointing away
 * from the viewer - which is exactly the two end-on forearms in the
 * screenshot. The fit-to-span framing then scaled whatever bounds that
 * produced and landed it "plausibly", which is how a 90-degree error
 * survived three probes and a mutation campaign: every assertion was in
 * MODEL space, and model space cannot see the frame it is drawn in.
 */
export const NIF_TO_PASS = trs(0, 0, 0, -90, 0, 0);

/** COATS3D: two sprite-law boxes ({ center, halfW, halfH } - a vertical half-height and an azimuth-safe horizontal
 *  radius about the centre) as the one box that holds both: the rider's and the horse's, for the one picture. */
export function spriteBoxUnion(a, b) {
  const lo = Math.min(a.center[1] - a.halfH, b.center[1] - b.halfH), hi = Math.max(a.center[1] + a.halfH, b.center[1] + b.halfH);
  // the horizontal centre: midway along the line through both, the radius that reaches the far side of each
  const dx = b.center[0] - a.center[0], dz = b.center[2] - a.center[2], d = Math.hypot(dx, dz);
  let cx = a.center[0], cz = a.center[2], r = a.halfW;
  if (d + b.halfW <= a.halfW) { /* a holds b */ }
  else if (d + a.halfW <= b.halfW) { cx = b.center[0]; cz = b.center[2]; r = b.halfW; }
  else {
    r = (d + a.halfW + b.halfW) / 2;
    const k = (r - a.halfW) / (d || 1);
    cx = a.center[0] + dx * k; cz = a.center[2] + dz * k;
  }
  return { center: [cx, (lo + hi) / 2, cz], halfW: r, halfH: (hi - lo) / 2 };
}

/** files/settings-default.cfg: `first person field of view = 60.0`. */
export const FP_FIELD_OF_VIEW = Math.PI / 3;
/** NGC-R1 (Nerd-Garden-Co: "Morrowind weapons that go above the screen
 *  show their blade clipped off") and DISC13-C (a player: "When
 *  I'm walking with torch it looks torn down. Half of it just
 *  dissapeared"): THE FRAME IS WHAT THE SCREEN SHOWS OF THE LENS'S GRID.
 *
 *  The Weapon Widget's channels (its bob, inertia and step - weaponRig.js's
 *  `setScreenTransform`) move the arm as they move the classic sprite. The
 *  pass used to render a frame exactly the screen's size and paste that
 *  picture into the widget's shifted rect, so whichever edge the shift
 *  pulled into the screen showed nothing past it: a straight cut. NGC-R1
 *  padded the frame ABOVE the screen for a raised blade (FP_TOP_PAD, 0.5);
 *  the sides were never padded, and the bob always pushes right (its x runs
 *  0 to twice its size), so a torch in the left hand was cut at the
 *  screen's left edge on every stride - up to 77 px of a 1920 screen
 *  walking and 126 running, and Diverse Weapons' preset (on since DW-CLIP)
 *  adds inertia that opens either side.
 *
 *  Now the pass renders exactly the frame pixels the SCREEN needs. The
 *  composite still lays the frame on the widget's rect at the rect's own
 *  pixel pitch (`rect.w / pw` screen pixels a frame pixel, so the arm
 *  slides as smoothly as it always did and scales with the rect), but the
 *  frame's pixel grid is extended past the lens's edges wherever the rect
 *  left the screen uncovered and cut short wherever it hangs off the
 *  screen: columns k0 .. k0 + nx - 1 and rows r0 .. r0 + ny - 1 of the
 *  symmetric lens's own grid, through the matching window of that lens.
 *  So no edge of the frame can come into the screen, whatever the widget
 *  does, and the target holds at most one column and one row more than
 *  the screen's own frame - not a pad (a side pad would have cost the 1024
 *  target a third of its columns on a 2560 screen). NGC-R1's top pad was
 *  the one-edge case of this and goes with it. A frame the target cannot
 *  hold (a rect scaled far down on a 4K screen) is cut at the target's
 *  size - about what the old frame left uncovered there.
 *
 *  Moving the LENS instead (a window the screen's size, composited
 *  fullscreen) also closes the cut, and was built and rejected: the arm
 *  draws at a third of the screen's resolution (MW_ARM_PIXEL), so a lens
 *  that moves re-rasterises it on that coarse grid and the bob steps it
 *  three pixels at a time where the paste slides it.
 *
 *  `fpFrameWindow` answers the grid's first column and row, its size, and
 *  where the composite lays it; the lens window is those pixels times the
 *  pixel's own extent on the near plane. A rect at rest is the screen's
 *  frame and the symmetric lens, exactly. */
export function fpFrameWindow(rect, W, H, pw, ph, cap = CHAR_SPRITE_RT_SIZE) {
  const cw = rect.w / pw, ch = rect.h / ph;   // screen pixels a frame pixel, as the composite lays it
  const k0 = Math.floor(-rect.x / cw + 1e-9), r0 = Math.floor(-rect.y / ch + 1e-9);   // the first column and row the screen shows (negative: past the lens's own edge)
  const nx = Math.min(cap, Math.ceil((W - rect.x) / cw - 1e-9) - k0);
  const ny = Math.min(cap, Math.ceil((H - rect.y) / ch - 1e-9) - r0);
  return { k0, r0, nx, ny, dst: { x: rect.x + k0 * cw, y: rect.y + r0 * ch, w: nx * cw, h: ny * ch } };
}
/** the general GL frustum (glFrustum's matrix) - `perspective`
 *  (world/mat4.js) is its symmetric case (l = -r, b = -t). An OFF-CENTRE
 *  frame is the one thing perspective cannot say, and this pass is its
 *  one reader: DISC13-C's frame window (fpFrameWindow) sits off the axis
 *  whenever the widget has moved the arm. It lives HERE and not in
 *  world/mat4.js because the relay
 *  bundles that module (net/wire.js imports its wrapAngle) and every byte
 *  of the bundle is under RELAY_VERSION's hash law - a client-only lens
 *  must not bump the relay. */
export function frustum(left, right, bottom, top, near, far) {
  const out = new Float32Array(16);
  out[0] = (2 * near) / (right - left);
  out[5] = (2 * near) / (top - bottom);
  out[8] = (right + left) / (right - left);
  out[9] = (top + bottom) / (top - bottom);
  out[10] = (far + near) / (near - far);
  out[11] = -1;
  out[14] = (2 * far * near) / (near - far);
  return out;
}

// NO tilt constants. The IG5 tilt
// (an under-rotated draw lens) came out INVERTED on the played screen
// and Nerd-Garden-Co closed the question: "just make it where it follows the
// screen. Just like classic daggerfall." So the shipped mode is the
// pure glue - neck at aim 1, offset zeroed, lens taking the whole look
// - whose image is INVARIANT under pitch: the arms are fixed to the
// screen exactly the way drawFpsWeapon's classic sprite is.

/** nine floats became eleven - [pos.xyz, colour.rgb, normal.xyz,
 *  uv.xy]. Stated once, here, because the pack and the VAO have to agree
 *  and a second copy of the number is how they stop agreeing. */
// 14, not 11 - three more for the EMISSION. An emissive surface's
// diffuse is forced BLACK by the reference's own law (rule 63's
// LightMode_Emissive arm), so without this channel a self-illuminated
// mesh - the torch's flame above all - is drawn black times a texture
// times the scene's light, which is black.
export const FP_FLOATS = 14;

/** Rule 54's placement, in the pass's axes: the camera node's rig-space
 *  translation, with the Z-up basis turned into the renderer's Y-up. */
export function firstPersonEye(mats, cameraRef) {
  const node = mats && mats.get(cameraRef);
  if (!node) return null;
  const [x, y, z] = node.t;
  return [x, z, -y];
}

/** How far the arm reaches from the camera node, in RIG units - all the
 *  near and far planes need, measured off the data instead of assuming a
 *  unit scale the file need not use. */
export function armReach(eye, unionBounds) {
  if (!eye || !unionBounds) return 1;
  let far = 0;
  for (const x of [unionBounds.minX, unionBounds.maxX]) {
    for (const y of [unionBounds.minY, unionBounds.maxY]) {
      for (const z of [unionBounds.minZ, unionBounds.maxZ]) {
        const d = Math.hypot(x - eye[0], z - eye[1], -y - eye[2]);
        if (d > far) far = d;
      }
    }
  }
  return far || 1;
}

/**
 * PACK THE ASSEMBLY for drawCharacter's vertex stream: 9 floats per
 * vertex, [pos.xyz, colour.rgb, normal.xyz], NON-INDEXED, because
 * drawCharacter issues drawArrays (charactersQuadsDraw.js:"gl.drawArrays(gl.TRIANGLES, 0, mesh.count)"). The MW readers hand
 * back indexed triangles, so the indices are expanded here.
 *
 * MW-SMOOTH (Nerd-Garden-Co: "Can we also enable smooth shading for the
 * morrowind models?"): A PIECE'S OWN NORMALS, when its mesh authored them.
 * The reference lights every NIF by the per-vertex normals the file
 * carries and never makes any (Morrowind-Rules.md, "[C] Vertex/normal/
 * colour arrays are set from array EMPTINESS ... and OpenMW generates
 * nothing"); the port
 * read them, kept them through flattenNif, and then posed positions
 * alone and lit every triangle by its face - every surface faceted,
 * the smooth normals our own baked armour carries thrown away.
 * poseAssembly poses them now (`p.normals`: skinned by skinBatch, a
 * rigid part's turned and mirrored with it), and each corner writes its
 * vertex's normal, so a surface the modeller smoothed is lit smooth and
 * an edge he kept hard ( faces) stays hard.
 *
 * A mesh with NO normals is lit by its faces, as everything was: one
 * cross product per triangle - and so is a corner whose normal is zero.
 *
 * AND RULE 13'S RENDERING CONSEQUENCE, which MW8 also lacked: a mirrored
 * piece has its X negated, which REVERSES its triangle winding, so its
 * computed face normal points inward. Negate it back. (A posed vertex
 * normal was mirrored with its vertex and needs nothing more.) Without this the
 * left arm is lit inside-out - dark where the right arm is bright - and
 * that is a lighting bug that reads as "the mesh is wrong" rather than
 * as "the mirror is wrong". drawCharacter disables back-face culling
 * (constructorWorld.js:"const gl = canvas.getContext"), so the winding costs nothing else.
 */
export function packFpArm(pieces, out = null) {
  let tris = 0;
  for (const p of pieces) tris += (p.indices ? p.indices.length : 0) / 3;
  const buf = out && out.packed && out.packed.length === tris * 3 * FP_FLOATS
    ? out.packed : new Float32Array(tris * 3 * FP_FLOATS);
  // THE FRAME PATH MINTS NOTHING PER VERTEX. This
  // ran every frame for the arm, the body and every peer's body, and per
  // CORNER it built `[a, b, c]` to index, and took an `[r, g, b]` from
  // diffuseAt and another from emissiveAt - three arrays a corner, some
  // ten thousand a frame for one body, none of which outlived the call.
  // And of the fourteen floats a corner, eight never change between
  // frames: the diffuse, the UV and the emission are the authored
  // vertex's, and only the position and the normal follow the pose (the
  // face normal then; since MW-SMOOTH the mesh's own, posed, where it has one).
  // So the static eight are resolved ONCE per piece (through the same
  // diffuseAt/emissiveAt - one home for the colour law) into a lane
  // buffer kept on the piece and keyed on what it was read from, and a
  // frame copies them beside the six it computes. The corner order, the
  // float order and every value written are the ones they were.
  //
  // The ranges are the piece list and carry the mesh's textures once
  // hung (uploadThirdMesh, the fp path): a per-frame pack that answered
  // a fresh array threw that identity away every frame and made the
  // caller keep the first. When the pieces are the ones `out` was packed
  // from, the same range objects come back, untouched.
  const ranges = sameRanges(out, pieces) ? out.ranges : [];
  const rebuild = ranges.length === 0;
  let o = 0;
  let first = 0;
  for (const p of pieces) {
    const pos = p.positions;
    const idx = p.indices;
    if (!pos || !idx) continue;
    const lanes = pieceLanes(p);
    const flip = p.mirrored ? -1 : 1;
    const nrm = p.normals && p.normals.length === pos.length ? p.normals : null;   // MW-SMOOTH
    const textured = !!(p.uvs && p.material && p.material.textureFile);
    let l = 0;
    for (let i = 0; i + 2 < idx.length; i += 3) {
      const a = idx[i] * 3; const b = idx[i + 1] * 3; const c = idx[i + 2] * 3;
      // the face normal: a mesh with no normals is lit by it, and so is a corner whose normal is ZERO - a vertex
      // weighted only to bones the skeleton lacks collapses to one (rule 40), or a file authors one - which the
      // shader's normalize cannot take
      let nx = 0; let ny = 1; let nz = 0;
      if (!nrm || zeroAt(nrm, a) || zeroAt(nrm, b) || zeroAt(nrm, c)) {
        const ux = pos[b] - pos[a]; const uy = pos[b + 1] - pos[a + 1]; const uz = pos[b + 2] - pos[a + 2];
        const vx = pos[c] - pos[a]; const vy = pos[c + 1] - pos[a + 1]; const vz = pos[c + 2] - pos[a + 2];
        nx = (uy * vz - uz * vy) * flip;
        ny = (uz * vx - ux * vz) * flip;
        nz = (ux * vy - uy * vx) * flip;
        const len = Math.hypot(nx, ny, nz);
        if (len > 1e-8) { nx /= len; ny /= len; nz /= len; } else { nx = 0; ny = 1; nz = 0; }
      }
      for (let k = 0; k < 3; k++) {
        const v = k === 0 ? a : k === 1 ? b : c;
        buf[o++] = pos[v]; buf[o++] = pos[v + 1]; buf[o++] = pos[v + 2];
        buf[o++] = lanes[l]; buf[o++] = lanes[l + 1]; buf[o++] = lanes[l + 2];
        if (nrm && !zeroAt(nrm, v)) { buf[o++] = nrm[v]; buf[o++] = nrm[v + 1]; buf[o++] = nrm[v + 2]; } else { buf[o++] = nx; buf[o++] = ny; buf[o++] = nz; }
        buf[o++] = lanes[l + 3]; buf[o++] = lanes[l + 4];
        buf[o++] = lanes[l + 5]; buf[o++] = lanes[l + 6]; buf[o++] = lanes[l + 7];
        l += LANE_FLOATS;
      }
    }
    const count = (idx.length / 3) * 3;
    if (rebuild) ranges.push({ first, count, slot: p.slot, piece: p, textureFile: textured ? p.material.textureFile : null, tex: null, hidden: false });
    first += count;
  }
  return { packed: buf, ranges };
}

/** vertex `v`'s normal (its first float's index) is zero - no direction to light by. */
const zeroAt = (n, v) => n[v] === 0 && n[v + 1] === 0 && n[v + 2] === 0;

/** the eight static floats a corner - diffuse rgb, uv, emissive
 *  rgb - in corner order, resolved once per piece through the pass's own
 *  colour laws and kept on the piece until the arrays they were read from
 *  change identity (a rebuilt wardrobe hands the piece new ones). */
const LANE_FLOATS = 8;
export function pieceLanes(p) {   // exported - the GPU skin's stream reads its static floats through this one home
  const idx = p.indices, uvs = p.uvs || null, cols = p.colors || null, mat = p.material || null;
  const have = p._packLanes;
  if (have && have.idx === idx && have.uvs === uvs && have.cols === cols && have.mat === mat) return have.lanes;
  const lanes = new Float32Array(idx.length * LANE_FLOATS);
  let l = 0;
  for (let i = 0; i < idx.length; i++) {
    const vi = idx[i] * 2;
    const [dr, dg, db] = diffuseAt(mat, cols, idx[i]);
    lanes[l++] = dr; lanes[l++] = dg; lanes[l++] = db;
    lanes[l++] = uvs ? uvs[vi] : 0;
    lanes[l++] = uvs ? uvs[vi + 1] : 0;
    const [er, eg, eb] = emissiveAt(mat, cols, idx[i]);
    lanes[l++] = er; lanes[l++] = eg; lanes[l++] = eb;
  }
  p._packLanes = { idx, uvs, cols, mat, lanes };
  return lanes;
}

/** true when `out.ranges` is the range list of exactly these
 *  pieces - one range per drawable piece, in order, on the same piece
 *  objects - so the frame can hand the same objects back. */
function sameRanges(out, pieces) {
  const r = out && out.ranges;
  if (!r) return false;
  let k = 0;
  for (const p of pieces) {
    if (!p.positions || !p.indices) continue;
    const range = r[k++];
    if (!range || range.piece !== p || range.count !== (p.indices.length / 3) * 3) return false;
  }
  return k === r.length;
}

/** PR-BOW1 (player report: "Equipping a bow enlarges your
 *  character"): each range's own box over its piece's POSED positions,
 *  refolded at every upload and kept ON the range - its owner: a range
 *  lives and dies with the mesh it indexes, and the same range objects
 *  come back pack after pack (sameRanges), so a frame mints nothing.
 *
 *  PR-BOW1b : AND NO SECOND WALK. PR-BOW1 folded these by
 *  walking every posed vertex again, per body per posed frame, right
 *  after poseAssembly had walked every one of them for the assembly's
 *  bounds - the repeated walk AUDIT MWBODY A4 removed once already. The
 *  fold now happens INSIDE that walk (mwFirstPerson.js foldPieceBounds
 *  writes each piece's `box`), and a range copies its piece's six
 *  numbers. Only a piece no pose has touched yet - a part bound since
 *  the last pose, a hand-built range - is folded here, off its
 *  positions (meshBounds, the one fold). */
export function foldRangeBoxes(ranges) {
  for (const r of ranges) {
    const piece = r.piece;
    const p = piece && piece.positions;
    if (!p || p.length < 3) { r.box = null; continue; }
    const src = piece.box || meshBounds([piece]);   // PR-BOW1b: poseAssembly's own fold; the walk only for an unposed piece
    if (!src) { r.box = null; continue; }
    const b = r.box || (r.box = { minX: 0, minY: 0, minZ: 0, maxX: 0, maxY: 0, maxZ: 0 });
    b.minX = src.minX; b.minY = src.minY; b.minZ = src.minZ; b.maxX = src.maxX; b.maxY = src.maxY; b.maxZ = src.maxZ;
  }
}

/** the slots that are things the actor CARRIES rather than the
 *  actor - the hand's weapon and round, the torch, the held sheet, and
 *  Weapon Sheathing's three. The body's height is read without them, so a
 *  blade raised overhead does not move the point the sprite stands on. */
export const CARRIED_SLOTS = Object.freeze(['weapon', 'arrow', 'torch', 'paper', ...HOLSTER_SLOTS]);

/** the box over the ranges the pass will DRAW - rule 57 hides a
 *  sheathed weapon, the holster twin while the blade is out, an arrow off
 *  the string and an unlit torch by a per-range flag and keeps their
 *  vertices, so the assembly's own fold (poseAssembly's foldPieceBounds)
 *  still counts them. Written into `out` (the caller's, owned); null when
 *  nothing drawn has a box. `skip`: slots left out of the fold (drawThird
 *  asks once more without CARRIED_SLOTS, for the body's own height; the
 *  portrait too, for the scale it frames at - PR-BOW1b). */
export function visibleRangeBounds(ranges, out, skip = null) {
  if (!ranges) return null;
  let any = false;
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (const r of ranges) {
    const b = r.hidden || (skip && skip.includes(r.slot)) ? null : r.box;
    if (!b || !(b.maxX >= b.minX)) continue;
    any = true;
    if (b.minX < minX) minX = b.minX; if (b.maxX > maxX) maxX = b.maxX;
    if (b.minY < minY) minY = b.minY; if (b.maxY > maxY) maxY = b.maxY;
    if (b.minZ < minZ) minZ = b.minZ; if (b.maxZ > maxZ) maxZ = b.maxZ;
  }
  if (!any) return null;
  out.minX = minX; out.minY = minY; out.minZ = minZ; out.maxX = maxX; out.maxY = maxY; out.maxZ = maxZ;
  return out;
}

/** PR-BOW1b : THE PORTRAIT'S WINDOW - what figure() frames.
 *  It framed a box over EVERY piece and then hid the unlit torch, the
 *  arrow off the string and the empty holster twin, so gear it does not
 *  show still moved the frame; and its width was the box's azimuth-safe
 *  diagonal, so a longsword pointing at the viewer, or a bow's stave,
 *  widened the picture past its 110:184 cell, and object-fit shrank the
 *  body in it (bare 0.943 of the cell, longsword 0.891, long bow 0.774
 *  on the pin's stand-in, test/formats/morrowind/prbow1b_followups.test.js).
 *
 *  THE WINDOW IS WHAT IS DRAWN, AT THE YAW ASKED - the tight box of every
 *  range the portrait SHOWS (the body, the held weapon, the lit torch,
 *  the quiver), corner by corner through `model`: a held item is drawn,
 *  never clipped, and widens the picture only by what it reaches at this
 *  yaw, on its own side. A hidden range is not in it at all. The first
 *  cut stood the window on the actor's axis and made it symmetric about
 *  it, so a weapon reaching out to ONE side widened BOTH, and at a turned
 *  yaw the contain fit shrank the body to 0.590 of the cell where the old
 *  azimuth-safe frame held 0.891 (the review's sweep) - the tight box is
 *  never wider than that frame, so no yaw draws the body smaller than it
 *  stood (the pins sweep it), at the price of the body sitting off the
 *  picture's centre when something reaches out beside it. Read off the
 *  ranges' posed boxes (foldRangeBoxes - no vertex walk). The portrait's
 *  camera looks down world -Z (figure()), so its x is world x and its y
 *  world y; the depth is the body's own axis (the drawn ranges less
 *  CARRIED_SLOTS, drawThird's anchor). Answers { center, halfW, halfH }
 *  in world units, unpadded; null when nothing drawn has a box.
 *  `bodyBox`: the caller's scratch (owned). */
export function portraitWindow(ranges, model, bodyBox) {
  const body = visibleRangeBounds(ranges, bodyBox, CARRIED_SLOTS) || visibleRangeBounds(ranges, bodyBox);
  if (!body) return null;
  const midZ = (body.minZ + body.maxZ) / 2;
  const cz = model[10] * midZ + model[14];
  let loX = Infinity, hiX = -Infinity, loY = Infinity, hiY = -Infinity;
  for (const r of ranges) {
    const b = r.hidden ? null : r.box;
    if (!b || !(b.maxX >= b.minX)) continue;
    for (let k = 0; k < 8; k++) {
      const x = k & 1 ? b.maxX : b.minX, y = k & 2 ? b.maxY : b.minY, z = k & 4 ? b.maxZ : b.minZ;
      const wx = model[0] * x + model[4] * y + model[8] * z + model[12];
      const wy = model[1] * x + model[5] * y + model[9] * z + model[13];
      if (wx < loX) loX = wx;
      if (wx > hiX) hiX = wx;
      if (wy < loY) loY = wy;
      if (wy > hiY) hiY = wy;
    }
  }
  return { center: [(loX + hiX) / 2, (loY + hiY) / 2, cz], halfW: (hiX - loX) / 2, halfH: (hiY - loY) / 2 };
}

/**
 * BUILD. Async, expensive, explicitly triggered, and NEVER in a frame.
 *
 * Returns a status object and never throws: every failure is a named
 * stage and a message the card prints, because "an empty box" was the
 * reverted rig's defining behaviour and the one outcome forbidden here.
 *
 * `archives` and the raw esm bytes are dropped before returning.
 * MwBsaFile.get hands back a zero-copy subarray of the whole archive
 * (mwBsaFile.js), so keeping one 40 KB hand mesh would pin a ~300 MB
 * Morrowind.bsa for the life of the tab. Copy what we need, release the
 * rest.
 */
/** the weapon mesh is parsed twice - once by the assembly and
 *  once here, for getArrowBone's fallback - so it is cached per call
 *  rather than parsed twice for the same bytes. */
function parseNifOnce(bytes, cache = parseNifOnce.cache) {
  if (cache.has(bytes)) return cache.get(bytes);
  const nif = parseNif(bytes);
  cache.set(bytes, nif);
  parseNifOnce.parses++;   // the parses the memo could not answer - the pins' count of the one parse a mesh
  return nif;
}
parseNifOnce.cache = new WeakMap();
parseNifOnce.parses = 0;
/** how many meshes the builds have PARSED (a memo hit is not one) - the shared parse's pins read it. */
export const nifParseCount = () => parseNifOnce.parses;

export { parseNifOnce };
