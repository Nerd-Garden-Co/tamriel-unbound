// @ts-check
// BUNDLE-P1 (PUZZLES-DESIGN.md section 2 `seed.rs`): the one stream the five puzzles draw from - mulberry32 over a
// sub-seed (`seed ^ fnv(tag)`), so each draw of an instance has its own stream and the Rust twin replays it draw for
// draw (tuo-puzzles seed.rs). festivals.js keeps its own fnv/pick for the two puzzles born there.
import { seededStream } from '../gauntlet.js';
export { seededOrder } from '../festivals.js';

/** FNV-1a over UTF-16 units. @param {string} s */
export const fnv = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h; };
/** A draw in 0..n, never past the end. @param {number} u @param {number} n */
export const pick = (u, n) => Math.min(n - 1, Math.floor(u * n));
/** The sub-seed of one draw of an instance. @param {number} seed @param {string} tag */
export const sub = (seed, tag) => (seed ^ fnv(tag)) >>> 0;
/** The stream of one draw. @param {number} seed @param {string} tag */
export const stream = (seed, tag) => seededStream(sub(seed, tag));
/** A roll in [0, 1) that one tag answers once. @param {number} seed @param {string} tag */
export const roll = (seed, tag) => stream(seed, tag)();
