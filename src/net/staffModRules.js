// @ts-check
// A developer's hand on the ruleset's mod block through the one door: read the block, or set one row (null hands it back to the env file).
// Every answer carries the block as the service holds it, so the panel and every G key read what the service took, never a value this client assumed.
import { call, serviceBase, storedSession } from './accountClient.js';
import { setServerModRules } from '../systems/modRules.js';

export const MOD_RULES_PATH = '/v1/staff/modrules';

/** @param {{ fetch: typeof globalThis.fetch, storage: any }} io */
export function accountModRules({ fetch, storage }) {
  const post = async (body) => {
    const s = storedSession(storage);
    if (!s) return { ok: false, error: 'no-session' };
    const r = await call({ fetch, base: serviceBase(storage), secret: s.secret }, MOD_RULES_PATH, body);
    if (r.ok && r.data && typeof r.data.block === 'object') setServerModRules(r.data.block, 'account');
    return r;
  };
  return {
    read: () => post({}),
    set: (key, value, note = '') => post({ key, value, ...(note ? { note } : {}) }),
    account: () => storedSession(storage)?.id ?? null,
  };
}
