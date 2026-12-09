// @ts-check
// THE FRONT ARC (MOUNTED-COMBAT, the owner: "turn your head/body when casting magic for your front arc"). A rider's
// look may turn up to CAST_ARC either way off the steed's heading without turning the steed: a readied spell or a
// drawn bow aims within the arc, the steed keeps its line, the third-person body turns head and torso by the offset
// (animate.js's `twist` channel for the torso, `headYaw` for the head), and the missile leaves along the LOOK. Past
// the arc the steed turns with the look, which is today's law in full: a rider with nothing aimed steers by the look.
// On foot the body faces the look already (motor.js bodyYawFor) and nothing here applies - the law adds the offset
// only when riding. First person: the view line is the look as now.
//
// Signs: a yaw grows the way the motor's forward does (fwd = (sin yaw, 0, cos yaw)), and animate.js's rotY turns a
// point on +Z toward +x for a positive angle - the same sense - so an offset of +a is a twist of +a·TORSO_SHARE and
// a headYaw of +a·(1 - TORSO_SHARE), the head's turn on top of the torso's (the torso twist carries the head).
//
// Pure. The host steps it once a frame (step) and reads steedYaw for the motor's move and the body's draw. Held with
// mountedCombat.js: see its header.

/** The arc's half-width, degrees, either way off the heading (tunable mounted.cast_arc_deg). */
export const CAST_ARC_DEG = 60;
/** The torso's share of the offset; the head carries the rest (tunable mounted.torso_share). */
export const TORSO_SHARE = 0.4;

export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const castArcRad = (deg = CAST_ARC_DEG) => Math.max(0, Math.min(180, Number.isFinite(deg) ? deg : CAST_ARC_DEG)) * Math.PI / 180;

/**
 * One step of the arc: where the steed heads after this frame's look, and the look's offset from it.
 * Not aiming (or no steed yet): the steed is the look, offset 0. Aiming within the arc: the steed holds, the offset is
 * the look's turn. Aiming past it: the steed turns to keep the look at the arc's edge.
 * @param {{ lookYaw: number, steedYaw: number|null, aiming?: boolean, arcDeg?: number }} f
 * @returns {{ steedYaw: number, offset: number }}
 */
export function frontArcStep({ lookYaw, steedYaw, aiming = false, arcDeg = CAST_ARC_DEG }) {
  const look = Number.isFinite(lookYaw) ? lookYaw : 0;
  if (!aiming || steedYaw == null || !Number.isFinite(steedYaw)) return { steedYaw: look, offset: 0 };
  const arc = castArcRad(arcDeg);
  const d = wrapAngle(look - steedYaw);
  if (Math.abs(d) <= arc) return { steedYaw, offset: d };
  const s = d < 0 ? -1 : 1;
  return { steedYaw: look - s * arc, offset: s * arc };
}

/** The body channels for an offset: the torso's twist and the head's own turn (animate.js combinePose). */
export const frontArcPose = (offset, torsoShare = TORSO_SHARE) => {
  const o = Number.isFinite(offset) ? offset : 0;
  const k = Math.max(0, Math.min(1, Number.isFinite(torsoShare) ? torsoShare : TORSO_SHARE));
  return { twist: o * k, headYaw: o * (1 - k) };
};

/** The arc's state: the steed's heading between frames. */
export function createFrontArc(arcDeg = CAST_ARC_DEG) {
  /** @type {number|null} */ let steedYaw = null;
  let offset = 0;
  return {
    /** The frame: the look's yaw, whether a cast or a shot is aimed, whether the rider is in the saddle. Off the
     *  mount the heading is let go (null) and the offset is 0: the foot law. */
    step(lookYaw, aiming, riding) {
      if (!riding) { steedYaw = null; offset = 0; return { steedYaw: Number.isFinite(lookYaw) ? lookYaw : 0, offset: 0 }; }
      const r = frontArcStep({ lookYaw, steedYaw, aiming, arcDeg });
      steedYaw = r.steedYaw; offset = r.offset;
      return r;
    },
    /** The steed's heading (the motor's move yaw and the body's draw yaw), or null off the mount. */
    get steedYaw() { return steedYaw; },
    /** The look's turn off the heading, radians. */
    get offset() { return offset; },
    /** The body channels this frame. */
    pose() { return frontArcPose(offset); },
  };
}
