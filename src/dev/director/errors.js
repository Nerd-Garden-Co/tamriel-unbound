// Each error carries a `fix` a model can act on: the MCP server and the studio show the code and the fix, never a stack.
// JSON-RPC reserves its own codes for protocol faults, so the door's codes run from -32000 down.

export const ERRORS = Object.freeze({
  E_NOT_DIRECTOR: { rpc: -32000, text: 'the director door is not open' },
  E_UNKNOWN_METHOD: { rpc: -32601, text: 'no such command' },
  E_PARAMS: { rpc: -32602, text: 'the params do not match the schema' },
  E_RANGE: { rpc: -32001, text: 'a value is out of range' },
  E_UNKNOWN_ACTOR: { rpc: -32002, text: 'no actor by that id' },
  E_UNSUPPORTED: { rpc: -32003, text: 'this host has no door for that' },
  E_HOST: { rpc: -32004, text: 'the command needs another host' },
  E_RELOAD: { rpc: -32005, text: 'only a reload can change that' },
  E_STATE: { rpc: -32006, text: 'the command is out of order' },
  E_INTERNAL: { rpc: -32603, text: 'the host threw' },
});

export class DirectorError extends Error {
  /** @param {keyof typeof ERRORS} code @param {string} message @param {{fix?: string, data?: any}} [o] */
  constructor(code, message, { fix = null, data = null } = {}) {
    super(message);
    this.name = 'DirectorError';
    this.code = ERRORS[code] ? code : 'E_INTERNAL';
    this.fix = fix;
    this.data = data;
  }
  /** The JSON-RPC error object. */
  toRpc() { return { code: ERRORS[this.code].rpc, message: `${this.code}: ${this.message}`, data: { code: this.code, fix: this.fix, data: this.data } }; }
}

/** Any throw as a DirectorError (a host's own throw becomes E_INTERNAL with its message). */
export function asDirectorError(e) {
  if (e instanceof DirectorError) return e;
  return new DirectorError('E_INTERNAL', e?.message ?? String(e));
}

export const fail = (code, message, o) => { throw new DirectorError(code, message, o); };
