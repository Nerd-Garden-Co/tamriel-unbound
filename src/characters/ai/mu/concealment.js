// Monster University 1.0.0 - EntityConcealmentBehaviourMU.cs off the IL. DFU hides a concealed enemy by switching
// its renderer off; the mod instead shows what the spell is: an invisible one vanishes, a shade is a dark translucent
// ghost, a blending one a faint one wearing a small blue-grey glow. The look is law here; the ghost shader and the
// light are a renderer's, reported as a gap, never invented.
/** Renderer.shadowCastingMode Off. [IL_23e6] */
export const SHADOWS_OFF = 0;
export const GHOST_SHADER = 'Daggerfall/GhostShader';
export const GHOST_CUTOFF = 0.01;
/** A shade's own colour, and the alpha a blending body is given. [IL_2436, IL_2463] */
export const SHADE_LOOK = Object.freeze([0.1, 0.1, 0.1, 0.4]);
export const BLENDING_ALPHA = 0.02;
/** The chameleon aura: a point light of this colour, range, intensity, no shadows. [IL_24cd-IL_2525] */
export const CHAMELEON_AURA = Object.freeze({ color: Object.freeze([0.5, 0.5, 0.7]), range: 1.5, intensity: 0.85, shadows: 0 });

/**
 * MakeConcealed(concealed) over the entity's flags { invisible, shade, blending }: the restored look when nothing
 * changed or nothing conceals, else the ghost. `flags` and `last` are the entity's MagicalConcealmentFlags bits, which
 * the mod compares before doing anything - an unchanged value is a no-op. [IL_2330]
 */
export function concealmentLook({ concealed, flags, last, invisible, shade, blending }) {
  if (flags === last) return null;
  const restored = { flags, visible: true, shadows: 'original', shader: 'original', color: 'original', aura: false };
  if (!concealed) return restored;
  if (invisible) return { ...restored, visible: false };
  let color = [1, 1, 1, 1];
  if (shade) color = [...SHADE_LOOK];
  let aura = false;
  if (blending) { color[3] = BLENDING_ALPHA; aura = true; }
  return { flags, visible: true, shadows: SHADOWS_OFF, shader: GHOST_SHADER, cutoff: GHOST_CUTOFF, color, aura };
}
