// The account service a staff tool talks to is the one the operator names. No default: the only built-in service address
// is the Cloudflare backup's, dialed only when it is failed over to (DIRECTIVE 255), and a bearer secret goes with every call.

export const NO_SERVICE_TEXT = 'Name the account service: set DAGGER_ACCOUNT_SERVICE (the Go box\'s https address, or a local one). This tool has no default.';

/**
 * @param {Record<string, string | undefined>} [env]
 * @returns {{ base: string } | { refusal: string }}
 */
export function accountBase(env = process.env) {
  const base = env.DAGGER_ACCOUNT_SERVICE;
  return base ? { base } : { refusal: NO_SERVICE_TEXT };
}
