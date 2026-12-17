// @ts-check
// OnGUI's rod picture [IL_1484] on the UI screen, the Shield Widget host's shape (combat/weapon/weaponRig.js
// shieldTextureFor / drawShieldSprite): the mod's own PNGs decoded once and uploaded under a key, the frame that
// first wants one asks for it and draws nothing, the next that has it draws at the law's rectangle.
import { rodDrawRect } from '../../systems/fishing/fishingCast.js';
import { fishingTextureUrl } from '../../systems/fishing/fishingInstall.js';
import { decodePng } from '../../systems/textureReplacement.js';
import { toScreenOrder } from '../../formats/color32Order.js';

/** Every rod picture the mod ships is this size (the four rods and the ten animation frames; pinned in the test). */
export const ROD_PICTURE_SIZE = Object.freeze({ w: 103, h: 200 });
export const ROD_PICTURES = Object.freeze(['hookRodTexture', 'hookPremiumTexture', 'FishingRodTexture', 'PremiumRodTexture',
  ...[0, 1, 2, 3, 4].flatMap((n) => [`Animations/1-${n}`, `Animations/3-${n}`])]);
const FULL_UV = Object.freeze({ u0: 0, v0: 0, u1: 1, v1: 1 });

/**
 * @param {{ renderer: { uploadTexture: (kind: string, key: string, img: any) => any, drawScreenQuad: (tex: any, dst: {x: number, y: number, w: number, h: number}, uv: any, tint?: any) => void } | null,
 *   fetchImage?: ((picture: string) => Promise<any>) | null }} deps
 */
export function createRodWidget({ renderer, fetchImage = null }) {
  const load = fetchImage ?? (async (picture) => {
    const url = fishingTextureUrl(picture);
    if (!url) return null;   // a picture the pack does not ship: no request at all, never `/assets/undefined`
    const res = await fetch(url);
    if (!res.ok) return null;
    return toScreenOrder(await decodePng(new Uint8Array(await res.arrayBuffer())));
  });
  const tex = new Map();
  function textureFor(picture) {
    if (!renderer || !ROD_PICTURES.includes(picture)) return null;
    if (!tex.has(picture)) {
      tex.set(picture, null);
      load(picture).then((img) => { if (img) tex.set(picture, renderer.uploadTexture('img', `ff:${picture}`, img)); })
        .catch((e) => console.warn('[fishing] rod picture would not load', picture, e?.message ?? e));
    }
    return tex.get(picture) ?? null;
  }
  return {
    /** The picture the frame answered, on a screen of `screen.w` x `screen.h`; true when drawn. */
    draw(picture, screen, tint = null) {
      if (!picture) return false;
      const t = textureFor(picture);
      if (!t) return false;
      const r = rodDrawRect(screen.w, screen.h, ROD_PICTURE_SIZE.w, ROD_PICTURE_SIZE.h);
      renderer?.drawScreenQuad(t, { x: r.x, y: r.y, w: r.w, h: r.h }, FULL_UV, tint ?? undefined);
      return true;
    },
    rect: (screen) => rodDrawRect(screen.w, screen.h, ROD_PICTURE_SIZE.w, ROD_PICTURE_SIZE.h),
    prefetch() { for (const p of ROD_PICTURES) textureFor(p); return ROD_PICTURES.length; },
    loaded: (picture) => !!tex.get(picture),
  };
}
