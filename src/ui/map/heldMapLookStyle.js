// The held map's chrome in one plaque language: every word stands on the kit's own scrim, so it reads at 4.5:1 or
// better whatever sky or HUD is behind the window, and the dim words are lifted to #a89f88 (the old #9c937d fell under
// 4.5:1 on the lighter panels). Mounted after the kit's sheets, so these rules win by order; scoped under .hmroot,
// because the bundle pages reuse the key's classes.

export const HELD_MAP_LOOK_STYLE_ID = 'heldmap-look-style';
export const HM_SCRIM = 'rgba(10,12,17,0.94)';
export const HM_BONE = '#d8cfae';
export const HM_DIM = '#a89f88';
export const HM_RIM = 'rgba(216,207,174,0.7)';
export const HM_GROOVE = 'rgba(125,116,96,0.55)';
export const HM_FOCUS = 'var(--brass, #c08a3e)';
export const HM_CARD_ROOM = 440;

export const HELD_MAP_LOOK_CSS = `
.hmroot .hmtop { align-items: center; }
.hmroot .hmsearch { order: -1; flex: 0 1 260px; }
.hmroot .hmsearch input { background-color: ${HM_SCRIM}; }
.hmroot .hmsearch input::placeholder { color: ${HM_DIM}; opacity: 1; }
.hmroot .hmlabel { order: 0; flex: 0 1 auto; margin: 0 auto; min-height: 0; padding: 6px 18px; font-size: 18px; line-height: 1.2;
  color: ${HM_BONE}; background: ${HM_SCRIM}; border: 2px solid ${HM_RIM}; outline: 2px solid ${HM_GROOVE}; outline-offset: 2px; }
.hmroot .hmlabel:empty { visibility: hidden; }
.hmroot .hmfoot { background: none; padding: 0; gap: 8px; }
.hmroot .hmhint, .hmroot .hmband, .hmroot .hmlegend { background: ${HM_SCRIM}; border: 2px solid ${HM_GROOVE}; padding: 4px 10px;
  font-size: 12px; opacity: 1; }
.hmroot .hmhint, .hmroot .hmband { color: ${HM_DIM}; }
.hmroot .hmlegend { color: ${HM_BONE}; }
.hmroot .hmhint[style*="none"] + .hmband { padding-left: 10px; border-left: 2px solid ${HM_GROOVE}; }
.hmroot .hmkey { bottom: calc(100% + 8px); padding: 8px 12px; gap: 5px 12px; border-radius: 0; background: ${HM_SCRIM};
  border: 2px solid ${HM_RIM}; outline: 2px solid ${HM_GROOVE}; outline-offset: 2px; }
.hmroot .hmkeykind { font-size: 12px; color: ${HM_BONE}; }
.hmroot .hmkeykind.dim, .hmroot .hmkeyrow.off .hmkeykind { opacity: 1; color: ${HM_DIM}; }
.hmroot .hmkeykind.dim .hmkeychip, .hmroot .hmkeyrow.off .hmkeykind .hmkeychip { opacity: 0.45; }
.hmroot .act.hmkeyflt:not(.on) { color: ${HM_DIM}; }
.hmroot .hmcard h3, .hmroot .hmcard h2 { font-size: 22px; }
.hmroot .hmmeta, .hmroot .hmpair-k, .hmroot .hmresult-region { color: ${HM_DIM}; }
.hmroot .act:focus-visible, .hmroot .hmresult:focus-visible, .hmroot .hmpick:focus-visible { outline: 2px solid ${HM_FOCUS}; outline-offset: 2px; }
@media (min-width: 861px) {
  .hmroot.hmcardup .hmfoot { max-width: calc(100vw / var(--hm-ui, 1) - ${HM_CARD_ROOM}px); }
}
@media (max-width: 860px) {
  .hmroot .hmsearch { order: 3; flex: 1 1 100%; }
}
`;

export function mountHeldMapLook(doc = globalThis.document) {
  if (!doc?.head || doc.getElementById?.(HELD_MAP_LOOK_STYLE_ID)) return false;
  const st = doc.createElement('style');
  st.id = HELD_MAP_LOOK_STYLE_ID;
  st.textContent = HELD_MAP_LOOK_CSS;
  doc.head.append(st);
  return true;
}
