// The enhanced skin's serif face constants, in one home: --data is Barlow Semi Condensed, and systems that never load the skin token block default to Cormorant.
export const FONT_FAMILIES = "'Cormorant', Georgia, serif";
export const FONT_STACK = "'Cormorant', Georgia, serif";
export const FONT_FACE_CSS = 'font-family: var(--data);';
export const FONT_TRIO_CSS = 'font-family: var(--data); -webkit-font-smoothing: antialiased;';
// The pixel faces are gone (owner, 2026-12-18); the data face is Barlow Semi Condensed, as literal stacks because a canvas font string and a sheet injected alone cannot read var().
export const FONT_DATA_FAMILIES = "'Barlow Semi Condensed'";
export const FONT_DATA_STACK = `${FONT_DATA_FAMILIES}, system-ui, sans-serif`;
/** The reading pair: Barlow's medium weight holds up over the world at small sizes. */
export const FONT_READ_CSS = 'font-weight: 500; letter-spacing: 0.5px;';
/** The face alone, for an element inside a surface that already wears the reading pair. */
export const FONT_DATA_FACE_CSS = `font-family: ${FONT_DATA_STACK}; -webkit-font-smoothing: antialiased;`;
/** The face and the reading pair, for a surface's root. */
export const FONT_DATA_CSS = `${FONT_DATA_FACE_CSS} ${FONT_READ_CSS}`;
/** The shadow under text over the world. */
export const FONT_TEXT_SHADOW = '2px 2px 0 rgba(0,0,0,0.85)';
