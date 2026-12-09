// @ts-check
// The rated King's Gambit results this device carries to the account service, kept until the service settles them.
// Offered again while kept, so a lost ask costs nothing.
import { createIliacClaims } from '../iliac/iliacClaims.js';
import { readGambitReceipt } from './gambitReceipt.js';

/** The device's King's Gambit results not yet settled. */
export const GAMBIT_CLAIMS_KEY = 'kg6.gambitClaims';

/** The carrier, its deps Iliac Hand's (`claim` net/accountClient.js accountGambit's). @param {any} deps */
export const createGambitClaims = (deps) => createIliacClaims({ ...deps, read: readGambitReceipt, key: GAMBIT_CLAIMS_KEY });
