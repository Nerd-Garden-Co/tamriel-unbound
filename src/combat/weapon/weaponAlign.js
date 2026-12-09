// WeaponBasics' Alignment, and nothing else.
//
// FPSWeapon.cs's three alignments (AlignLeft / AlignCenter /
// AlignRight) decide where a weapon image sits on the 320x200 surface,
// and three readers want them: fpsWeapon.js (which re-exports this, so
// its surface is unchanged and it is still the enum's front door),
// weaponWidget.js and shieldWidget.js.
//
// It is a LEAF so a standalone build can take the enum without dragging in the module it used to live in: that one
// reaches the CIF reader, the inventory, the dye tables and - through nativePanel's HUD - the Morrowind arms and a
// vendored mod's mesh folder, four megabytes of .nif a tool that wants three integers never loads. Nothing here
// imports anything.
export const ALIGN = Object.freeze({ Left: 0, Center: 1, Right: 2 });
