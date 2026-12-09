// The caller (dungeonContext.js) owns the foe pool and the player entity, so it hands over the living rows and this
// module only shapes them and supplies the pure seams, at the Rust stage's scope.

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const d2 = (a, b) => { const x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return x * x + y * y + z * z; };

export function livingRow(id, pos, {
  kind = 'foe', health = 0, maxHealth = 0, radius = null, height = 1.8, hostile = true,
  classEnemy = false, poisonImmune = false, racialPoisonImmune = false, paralyzeEffect = false,
} = {}) {
  return {
    id,
    player: kind === 'player',
    follower: kind === 'follower',
    health,
    maxHealth,
    pos,
    radius,
    height,
    hostile,
    classEnemy,
    poisonImmune,
    racialPoisonImmune,
    paralyzed: false,
    paralyzeEffect,
    poisoned: 0,
  };
}

/** The teleport landing over the host's walked floors: the nearest walked spot at least `minAway` from `from`. */
export function teleportAway(walked, from, minAway = 3) {
  const min2 = minAway * minAway;
  let best = null;
  let bestD = Infinity;
  for (const w of walked ?? []) {
    const dd = d2(w, from);
    if (dd >= min2 && dd < bestD) { best = w; bestD = dd; }
  }
  return best;
}

export function trapWorld({
  living, playerPos, cameraPos, settings, probe, host,
  stealth = 0, luck = 0, sneaking = false, grounded = true, swimming = false,
  savingThrow = null, classicSpell = null, doorClosed = () => true, itemsOn = () => false, floorPos = null,
} = {}) {
  return {
    living,
    playerPos,
    cameraPos,
    settings,
    probe,
    stealth,
    luck,
    sneaking,
    grounded,
    swimming,
    floorPos: floorPos ?? (grounded ? playerPos : null),
    savingThrow,
    classicSpell,
    doorClosed,
    itemsOn,
    teleportAway: (target, from) => teleportAway(host?.walked ?? [], from ?? target.pos),
  };
}
