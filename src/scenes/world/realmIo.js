// WORLD-HOIST: pure helpers hoisted verbatim out of src/scenes/world.js's bootWorld - realmIo (tools/world-hoist.mjs, WORLD.JS TIDY 2).
// Each definition keeps its bytes, the two-space indent included, so the pins that quote it find it through the family read (test/worldFamily.mjs).
import { serviceBase, storedSession } from '../../net/accountClient.js';
import { appStorage } from '../../systems/appStorage.js';
import { realmIo, realmRefusalText, setRealmNotice } from '../../systems/realmSaves.js';
import { exitToTitleMenu } from '../shared.js';

  const realmIoNow = () => realmIo({ fetch: (u, i) => globalThis.fetch(u, i), storage: appStorage() });

  /** REALM P1.3: THE CHARACTER IS NO LONGER THIS TAB'S (another tab or device joined it, it was deleted, the account
   *  signed out): to the door, with the reason - a realm character never plays on offline. */
  function realmLost(why) {
    setRealmNotice(globalThis.sessionStorage, realmRefusalText(why));
    exitToTitleMenu();
  }

  const insigniaIo = () => { const st = appStorage(); const ses = storedSession(st); return ses ? { fetch: (u, i) => globalThis.fetch(u, i), base: serviceBase(st), secret: ses.secret } : null; };

export { realmIoNow, realmLost, insigniaIo };
