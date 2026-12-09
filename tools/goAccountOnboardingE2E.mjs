// GO-ACCOUNT ONBOARDING E2E (dev tool, driven by backend-go cmd/tuo-server goaccount_onboarding_e2e_test.go).
// The shipped client modules against the REAL tuo-account binary and gateway: register -> sign in -> create a character
// (refusals included) -> list -> the world door asks the account to agree to the Terms and the Privacy Policy -> agree
// -> ticket + connect -> the server's hello carries the new character's name -> delete ->
// a ticket for it is refused. Exit 0 = pass. Every URL comes from the environment; nothing points at Cloudflare:
// GO_ACCOUNT_URL GO_GATEWAY_URL GO_USER GO_PASSWORD GO_CHAR_NAME.
import { goRegister, goSession, goCreateCharacter, goListCharacters, goDeleteCharacter, goTicketInputs, goCharacterId, setGoAccountUrl } from '../src/net/goAccount.js';
import { GoSession, accountTicketSource } from '../src/net/goGateway.js';
import { call, accountBase } from '../src/net/accountClient.js';
import { doorFlow } from '../src/ui/doorScreens.js';

const env = (k) => { const v = process.env[k]; if (!v) { console.error(`missing ${k}`); process.exit(2); } return v; };
const ACCOUNT = env('GO_ACCOUNT_URL'), GATEWAY = env('GO_GATEWAY_URL'), USER = env('GO_USER'), PASS = env('GO_PASSWORD'), NAME = env('GO_CHAR_NAME');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fail = (msg, extra = {}) => { console.log(JSON.stringify({ ok: false, msg, ...extra })); process.exit(1); };
const m = new Map();
const storage = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
setGoAccountUrl(storage, ACCOUNT);
const o = { storage };

// refusals that must come back as codes, with nothing stored
let r = await goRegister(o, USER, 'password');
if (r.error !== 'password-breached') fail('a breached password was not refused', { r });   // the account law answers a breached word before a weak one
r = await goRegister(o, 'x', PASS);
if (r.error !== 'username-invalid') fail('short username was not refused', { r });
if (goSession(storage)) fail('a refused registration stored a session');

r = await goRegister(o, USER, PASS);
if (!r.ok || !goSession(storage)) fail('register + sign in failed', { r });
r = await goRegister({ storage: { ...storage, setItem() {}, getItem: storage.getItem }, fetchImpl: undefined }, USER.toUpperCase(), PASS);
if (r.error !== 'username-taken') fail('case-variant duplicate username was not refused', { r });

r = await goCreateCharacter(o, { name: 'Bob2', race: 3, gender: 0, classIndex: 5 });
if (r.error !== 'name-invalid') fail('a name with a digit was not refused', { r });
r = await goCreateCharacter(o, { name: NAME, race: 99, gender: 0, classIndex: 5 });
if (r.error !== 'bad-choice') fail('an out-of-range race was not refused', { r });
r = await goCreateCharacter(o, { name: NAME, race: 3, gender: 1, classIndex: 5 });
if (!r.ok || !r.character_id || goCharacterId(storage) !== r.character_id) fail('character create failed', { r });
const charId = r.character_id;
const second = await goCreateCharacter(o, { name: NAME.toUpperCase(), race: 3, gender: 1, classIndex: 5 });
if (second.error !== 'name-taken') fail('a case-variant name was not refused', { second });
const list = await goListCharacters(o);
if (!list.ok || list.characters.length !== 1 || list.characters[0].name !== NAME || list.max !== 5) fail('list is wrong', { list });

// connect with exactly what world.js uses
const g = goTicketInputs(storage, new URLSearchParams(''));
if (!g.ready || g.characterId !== charId) fail('ticket inputs not ready', { g });
const s = new GoSession({
  url: GATEWAY, name: 'unused', id: 'onboard-e2e', secret: 'onboard-e2e-secret-0000',
  ticketSource: accountTicketSource({ accountUrl: g.accountUrl, bearer: g.bearer, characterId: g.characterId, mode: 'subprotocol' }),
});
// the old /v1/register door records no agreement, so the world door turns the account away until it agrees: the game's
// door screen answers it on the account's own session (both boxes, Accept) and only then asks the door again, once
const doors = [];
s.onDoor = (d) => doors.push(d);
s.join(undefined, { x: 1000, y: 0, z: 1000, yaw: 0, pitch: 0, mv: 0 });
for (let i = 0; i < 100 && !s.goReady && !doors.length; i++) { s.tick(); await sleep(50); }
if (s.goReady || doors.length !== 1 || doors[0].word !== 'legal-reaccept') fail('an account that agreed to nothing was not turned away at the world door', { status: s.status, error: s.error, doors });
const flow = doorFlow(doors[0], {
  answer: (path, body) => call({ fetch: globalThis.fetch, base: accountBase(storage), secret: goSession(storage)?.token ?? null }, path, body),
  retry: () => s.join(doors[0].room),
  close: () => fail('the door screen closed without an answer'),
});
flow.tick('terms', true); flow.tick('privacy', true);
if (!(await flow.accept())) fail('the agreement was refused', { refusal: flow.refusal });
for (let i = 0; i < 100 && !s.goReady; i++) { s.tick(); await sleep(50); }
if (!s.goReady) fail('the new character could not enter the world', { status: s.status, error: s.error });
if (s.name !== NAME) fail('the server hello did not carry the new character name', { name: s.name });
s.leave();

// delete: it is gone, and the account can no longer get a ticket for it
r = await goDeleteCharacter(o, charId);
if (!r.ok || goCharacterId(storage)) fail('delete failed', { r });
const dead = accountTicketSource({ accountUrl: ACCOUNT, bearer: g.bearer, characterId: charId, mode: 'subprotocol' });
let refused = false; try { await dead(); } catch (e) { refused = /403/.test(String(e.message)) && !e.door; }   // an agreement asked for is no refusal of the character
if (!refused) fail('a ticket for a deleted character was not refused with 403');
r = await goListCharacters(o);
if (!r.ok || r.characters.length !== 0) fail('list after delete is not empty', { r });

// a realm-born character (Online -> NEW ONLINE CHARACTER): the realm door makes its row (realm/store_pg.go Create), the
// device holds the realm id alone, and the ticket names that id - the door binds it to the row (legacy_doors.go
// ticketCharacter). Then the refusals: an empty character is 400 before any insert, another account's realm is 403.
const BORN = `${NAME.slice(0, 14)} Born`;
const door = async (p, body, token) => {
  const res = await fetch(`${ACCOUNT}${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
  let j = null; try { j = await res.json(); } catch { j = null; }
  return { status: res.status, j };
};
const born = await door('/v1/realm/create', { name: BORN, summary: { level: 1 } }, goSession(storage).token);
if (born.status !== 200 || !/^r[0-9a-f]{20}$/.test(born.j?.id ?? '')) fail('the realm birth failed', { born });
const realmId = born.j.id;
const gr = goTicketInputs(storage, new URLSearchParams(`online=1&load=1&realm=${realmId}`));
if (!gr.ready || gr.characterId !== realmId) fail('the realm page did not name the realm to the ticket', { gr });
const s2 = new GoSession({
  url: GATEWAY, name: 'unused', id: 'onboard-e2e-born', secret: 'onboard-e2e-secret-0001',
  ticketSource: accountTicketSource({ accountUrl: gr.accountUrl, bearer: gr.bearer, characterId: gr.characterId, mode: 'subprotocol' }),
});
s2.join(undefined, { x: 1000, y: 0, z: 1000, yaw: 0, pitch: 0, mv: 0 });
for (let i = 0; i < 100 && !s2.goReady; i++) { s2.tick(); await sleep(50); }
if (!s2.goReady) fail('the realm-born character could not enter the world', { status: s2.status, error: s2.error });
if (s2.name !== BORN) fail('the server hello did not carry the realm-born name', { name: s2.name });
s2.leave();
const ticketCode = async (characterId, bearer = gr.bearer) => {
  try { await accountTicketSource({ accountUrl: ACCOUNT, bearer, characterId, mode: 'subprotocol' })(); return 200; } catch (e) { return e?.door ? e.door.word : Number((String(e.message).match(/ticket (\d+)/) || [])[1]) || 0; }
};
if (await ticketCode('') !== 400) fail('an empty character was not refused with 400');
if (await ticketCode('not-a-character') !== 400) fail('a malformed character was not refused with 400');
const m2 = new Map();
const storage2 = { getItem: (k) => (m2.has(k) ? m2.get(k) : null), setItem: (k, v) => m2.set(k, String(v)), removeItem: (k) => m2.delete(k) };
setGoAccountUrl(storage2, ACCOUNT);
r = await goRegister({ storage: storage2 }, `${USER}b`, PASS);
if (!r.ok) fail('the second account failed', { r });
const twin = await door('/v1/realm/create', { name: `${NAME.slice(0, 14)} Twin`, summary: { level: 1 } }, goSession(storage2).token);
if (twin.status !== 200) fail('the second realm birth failed', { twin });
if (await ticketCode(twin.j.id) !== 403) fail("another account's realm was not refused with 403");
// the births leave with the run: a realm delete soft-deletes the row the birth made
for (const [token, id] of [[goSession(storage).token, realmId], [goSession(storage2).token, twin.j.id]]) {
  const gone = await door('/v1/realm/delete', { id }, token);
  if (gone.status !== 200) fail('the realm delete failed', { gone, id });
}
console.log(JSON.stringify({ ok: true, character: NAME, charId, realmId }));
process.exit(0);
