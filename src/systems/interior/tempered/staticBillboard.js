// Tempered Interiors 0.81 - StaticBillboard.cs off the IL [IL_350c]: a quad that does not turn to face the player
// (MeshReader.GetSimpleBillboardMesh over a standard material with the picture as its main texture).
/** The quad a stain, a food bit or a lamp's hanger draws: its picture, its size and the facing it keeps. */
export const staticBillboard = (texture, size, forward = [0, 1, 0]) => Object.freeze({ kind: 'static', texture, size: [size[0], size[1]], forward: [...forward] });
