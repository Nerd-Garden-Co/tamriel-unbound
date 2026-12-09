// @ts-check
// BUNDLE-P1 (PUZZLES-DESIGN.md section 2 `instance.rs`): one puzzle instance - what the client may see (carriers,
// props) and what only the server keeps (the answer, and the seed, which is the answer for a seeded generator).
import { fnv } from './stream.js';
import { tune } from './puzzleTunables.js';

/** @typedef {{ kind: string, id: string, textKey: string, body: string }} Carrier */
/** @typedef {{ propId: string, state: unknown, version: number }} PropState */
/** @typedef {{ kind: string, seed: number, configHash: string, carriers: Carrier[], props: PropState[], answer: unknown, attemptsMax: number, rulesVersion: number }} Instance */

export const RULES_VERSION = 1;
/** The hash of the numbers an instance was generated under, so a changed ruleset never re-verifies an old instance. @param {string} kind @param {number[]} numbers */
export const configHash = (kind, numbers) => (fnv(`${kind}:v${RULES_VERSION}:${numbers.map(String).join(',')}`) >>> 0).toString(16).padStart(8, '0');
/** @param {string} kind @param {number} seed @param {string} hash @param {Carrier[]} carriers @param {PropState[]} props @param {unknown} answer @returns {Instance} */
export const makeInstance = (kind, seed, hash, carriers, props, answer) => ({ kind, seed, configHash: hash, carriers, props, answer, attemptsMax: tune('puzzles.ATTEMPTS_MAX'), rulesVersion: RULES_VERSION });
/** @param {string} kind @param {string} id @param {string} textKey @param {string} body @returns {Carrier} */
export const carrier = (kind, id, textKey, body) => ({ kind, id, textKey, body });
/** @param {string} propId @param {unknown} state @returns {PropState} */
export const prop = (propId, state) => ({ propId, state, version: 0 });
/** What the wire carries: everything but the answer and the seed. @param {Instance} i */
export const carriersOnly = (i) => ({ kind: i.kind, seedHash: (fnv(`seed:${i.seed}`) >>> 0).toString(16).padStart(8, '0'), configHash: i.configHash, carriers: i.carriers, props: i.props, attemptsMax: i.attemptsMax, rulesVersion: i.rulesVersion });
