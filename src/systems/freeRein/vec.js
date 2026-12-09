// @ts-check
// M2-8b: the few Unity vector words Free Rein's riding law speaks, in the port's own numbers. A heading is a yaw in
// degrees (Unity's AngleAxis(yaw, up) * forward = (sin, 0, cos)), so a direction and its yaw are one thing.

export const DEG = 180 / Math.PI;
export const RAD = Math.PI / 180;

/** AngleAxis(yaw, up) * forward. */
export const dirOfYaw = (yaw) => [Math.sin(yaw * RAD), 0, Math.cos(yaw * RAD)];
/** SignedAngle(forward, v, up): atan2(x, z) in degrees. */
export const yawOfDir = (v) => Math.atan2(v[0], v[2]) * DEG;
/** Quaternion.Euler(0, deg, 0) * v: a turn about up. */
export function rotateY(v, deg) {
  const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD);
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
}
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const length = (v) => Math.sqrt(dot(v, v));
export function normalized(v) { const l = length(v); return l > 1e-5 ? [v[0] / l, v[1] / l, v[2] / l] : [0, 0, 0]; }
/** Vector3.SignedAngle(from, to, axis). */
export function signedAngle(from, to, axis) {
  const a = normalized(from), b = normalized(to);
  const d = Math.max(-1, Math.min(1, dot(a, b)));
  const unsigned = Math.acos(d) * DEG;
  return dot(axis, cross(from, to)) < 0 ? -unsigned : unsigned;
}
/** Mathf.MoveTowards. */
export function moveTowards(current, target, maxDelta) {
  if (Math.abs(target - current) <= maxDelta) return target;
  return current + Math.sign(target - current) * maxDelta;
}
/** Mathf.Lerp (t clamped). */
export const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
/** Mathf.Sign: 1 for zero. */
export const sign = (v) => (v >= 0 ? 1 : -1);
/** Mathf.RoundToInt: round half to even, as System.Math.Round does. */
export function roundToInt(v) {
  const f = Math.floor(v), d = v - f;
  if (d < 0.5) return f;
  if (d > 0.5) return f + 1;
  return f % 2 === 0 ? f : f + 1;
}
/** Unity's local-space read of a world direction under a body yawed `yaw`: InverseTransformDirection. */
export function toLocal(v, yaw) {
  const c = Math.cos(yaw * RAD), s = Math.sin(yaw * RAD);
  return [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c];
}
/** HorseRidingOverhaul.RotateVector: a Vector2 turned by degrees (unused by the mod, carried as it ships). */
export function rotateVector2(v, deg) {
  const r = deg * 0.01745329238474369;
  return [v[0] * Math.cos(r) - v[1] * Math.sin(r), v[0] * Math.sin(r) + v[1] * Math.cos(r)];
}
