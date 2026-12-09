// The bodies a GoSession draws for another player, as the e2e drivers judge them: the other's room seat (their `id`
// once the room's welcome named it; until then `id` is the row's) and their partition row (`_ownEntity`). A seat the
// room names with the row's character wears the row's pose and the row stands down (goGateway.js visible /
// _goOnePeer), so through a mounted room a player is one body, the seat; through the gateway alone, one body, the row.
export const bodiesOf = (viewer, other) => viewer.drawable().filter((p) => p.shown && (p.id === other.id || p.id === other._ownEntity));

/** @returns {'seat' | 'row' | 'twice' | 'none'} */
export function drawnAs(viewer, other) {
  const bodies = bodiesOf(viewer, other);
  if (bodies.length > 1) return 'twice';
  if (!bodies.length) return 'none';
  return bodies[0].id === other._ownEntity ? 'row' : 'seat';
}
