// @ts-check
// The purse the housing service holds for a character - an eviction's refund among its statements - collected into the
// realm record by the service's own count of it. Never this client's sum: what the answer says was paid is what the purse
// takes, and only on an answer.

/**
 * @param {{ door: any, realm: ((a: any) => Promise<any>)|null, wallet: { credit?: (n: number) => void }|null, character: string|null, rid: () => string }} o
 * @returns {Promise<{ ok: true, gold: number } | { ok: false, error: string }>}
 */
export async function collectHousingPurse({ door, realm, wallet, character, rid }) {
  if (!door || !realm || !wallet?.credit || !character) return { ok: false, error: 'no-act' };
  const id = rid();
  let gold = 0;
  const r = await realm({
    needsAnswer: true,
    apply: (/** @type {any} */ res) => {
      const paid = res?.data?.gold;
      gold = Number.isSafeInteger(paid) && paid > 0 ? paid : 0;
      if (gold > 0) wallet.credit?.(gold);
    },
    call: (/** @type {any} */ at) => door.collect({ character, realm: at, rid: id }),
  });
  return r?.ok ? { ok: true, gold } : { ok: false, error: r?.error ?? 'server' };
}
