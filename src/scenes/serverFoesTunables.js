// @ts-check
// The server foes' numbers as this client reads them. Every row changes what a player sees of a fight the server
// runs, so each is a ruleset row (G): the server's own interest radius and reach are read under the server's own keys,
// so the client never holds a second opinion of them.
import { tunableOf } from '../net/rulesetTunables.js';

export const SERVER_FOE_TUNABLES = Object.freeze({
  'net.foe_playout_ms': 100,          // a near foe (sent every tick) is drawn this far behind the stream
  'net.foe_playout_far_ms': 250,      // a far foe (sent every 4th tick) needs a deeper buffer to stay smooth
  'foes.partd.near_r': 50,            // the server's near radius: inside it a foe is sent every tick
  'foes.partd.attack_range': 3,       // the server's base reach; the swing offers a foe inside it plus the weapon's reach
  'foes.partd.attack_cone_deg': 42,   // the server's aim cone off my look; the swing offers only a foe inside it
  'feel.hit.STOP_MS.light': 40,       // the struck sprite's frame clock held on a dagger's or a fist's blow
  'feel.hit.STOP_MS.medium': 60,      // ... a sword's or a staff's
  'feel.hit.STOP_MS.heavy': 90,       // ... an axe's, a mace's or any two-handed weapon's
  'feel.hit.STOP_MS.kill': 120,       // ... the blow that slays
});

/** One row in force: the ruleset's where it says the key, else the default above. @param {Readonly<Record<string, number>>|null|undefined} tun @param {keyof typeof SERVER_FOE_TUNABLES} key */
export const foeTun = (tun, key) => tunableOf(tun, key, SERVER_FOE_TUNABLES[key]);
