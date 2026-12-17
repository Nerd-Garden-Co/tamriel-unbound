// @ts-check
// The Go lane's rooms beside the presence cell - the hub, the chat channels, the arena hall, a visited caravan's cell, a
// cabin's boat cell - are seats on the GoSession's one ticketed socket, each frame tagged with its room's key (`rk`,
// backend internal/room/gateway.go). tuo-server serves `/ws` alone, so the relay's own `<url>/room/<key>` dial is a 404
// there, and a second ticketed `/ws` would replace the first (4002).
import { OnlineSession, REHELLO_GAP_MS } from './online.js';
import { CLOSE_BUSY, CLOSE_POLICY, CLOSE_REPLACED, whoIdOf } from './wire.js';

export const GO_SEATS_MAX = 24;   // gateway.go sessionRoomsMax, the presence seat among them
export const GO_DOOR_HOLD_MS = 30_000;
export const GO_DOOR_HOLD_MAX_MS = 600_000;
// The gateway's own refusals of a key: no seat stands, no `closed` follows, and every refused ask is a strike toward the
// whole session's close (DROP_STRIKES_MAX), so the key is held off for a doubling while before it is asked again.
const DOOR_WORDS = new Set(['no room', 'too many rooms', 'no such room', 'no such private room', 'no such bout']);
const RK_TAIL = /[{,]"rk":"([A-Za-z0-9_.,:+-]{1,80})"\}$/;

/** The room a `server_relay_json` frame is for: gateway.go withRK lays the key in as the frame's last member. */
export const relayKeyOf = (text) => (typeof text === 'string' ? RK_TAIL.exec(text.slice(-96))?.[1] ?? null : null);
const seatKeyOf = (url) => { const s = String(url ?? ''), i = s.lastIndexOf('/room/'); return i < 0 ? null : s.slice(i + 6).split('?')[0] || null; };
const parsed = (text) => { try { return JSON.parse(text); } catch { return null; } };
const later = (fn) => { Promise.resolve().then(fn); };

export const roomSession = (main, Session = OnlineSession) => (opts) => (typeof main?.seat === 'function' ? main.seat(opts) : new Session(opts));

class SeatSocket {
  constructor(book, rk) {
    this.rk = rk; this.readyState = 0; this.bufferedAmount = 0;
    this.onopen = null; this.onmessage = null; this.onclose = null; this.onerror = null;
    this._book = book; this._tunnel = null; this._said = false; this._welcomed = false;
  }
  send(d) {
    if (this.readyState !== 1 || !this._tunnel) throw new Error('the seat is not open');
    if (typeof d === 'string' && d.startsWith('{"t":"hello"')) this._said = true;
    this._tunnel.send(d);
    this._book.s.stats.relayOut++;
  }
  close(code = 1000, reason = '') {
    if (this.readyState >= 2) return;
    const bye = this.readyState === 1 && this._said;
    this.readyState = 3;
    this._book.gone(this, bye);
    later(() => this.onclose?.({ code, reason, wasClean: true }));
  }
  _end(code, reason) {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this.onclose?.({ code, reason, wasClean: false });
  }
}

export class GoSeats {
  /** @param {any} session  @param {(raw: any, seat: () => {rk: string, open: boolean}) => any} tunnelOf */
  constructor(session, tunnelOf) { this.s = session; this._tunnelOf = tunnelOf; this.socks = new Map(); this.held = new Map(); }
  /** The base class's WebSocketImpl: the URL it would dial names the room, and nothing is dialed. */
  socket(url) {
    const rk = seatKeyOf(url), sock = new SeatSocket(this, rk), s = this.s;
    const why = !rk ? 'no-room' : s.terminal ? 'session-ended' : rk === s.room ? 'presence-seat'
      : this.socks.has(rk) ? 'seat-taken' : this.socks.size + 1 >= GO_SEATS_MAX ? 'too-many-rooms'
        : (this.held.get(rk)?.until ?? 0) > s._now() ? 'door-held' : null;
    if (why) { later(() => sock._end(s.terminal ? CLOSE_POLICY : CLOSE_BUSY, why)); return sock; }
    this.socks.set(rk, sock);
    later(() => this._open(sock));
    return sock;
  }
  _open(sock) {
    const s = this.s;
    if (sock.readyState !== 0 || this.socks.get(sock.rk) !== sock || !s.goReady || !s._ws?.raw) return;
    sock._tunnel = this._tunnelOf(s._ws.raw, () => ({ rk: sock.rk, open: true }));
    sock.readyState = 1;
    sock.onopen?.({});
  }
  openAll() { for (const sock of [...this.socks.values()]) this._open(sock); }
  /** The gateway socket went: its seats went with it on the server. A seat still waiting keeps waiting for the next socket,
   *  unless the session ended - then every seat ends, a replaced session's as the relay's one-seat close. */
  drop(code = null) {
    const end = this.s.terminal, why = end && code === 4002 ? CLOSE_REPLACED : end ? CLOSE_POLICY : 1006;
    for (const [rk, sock] of [...this.socks]) if (sock.readyState === 1 || end) { this.socks.delete(rk); sock._end(why, end ? 'session-ended' : 'gateway-closed'); }
  }
  gone(sock, bye) {
    if (this.socks.get(sock.rk) === sock) this.socks.delete(sock.rk);
    if (!bye || sock._tunnel?.raw !== this.s._ws?.raw) return;
    try { sock._tunnel.say('{"t":"bye"}'); this.s.stats.relayOut++; } catch { /* the socket's own close ends the seat */ }
  }
  /** The presence seat takes a room a seat held: the seat says its bye first, so the room never hears a second hello. */
  yieldTo(rk) {
    const sock = this.socks.get(rk);
    if (!sock) return;
    this.socks.delete(rk);
    if (sock.readyState === 1 && sock._said) { try { sock._tunnel.say('{"t":"bye"}'); this.s.stats.relayOut++; } catch { /* the socket's own close ends the seat */ } }
    sock._end(CLOSE_BUSY, 'presence-seat');
  }
  hear(rk, text) {
    const sock = this.socks.get(rk);
    if (!sock || sock.readyState !== 1) return;   // a seat left or refused: its room's last words are nobody's
    if (text.startsWith('{"t":"closed",')) {
      const m = parsed(text);
      this.socks.delete(rk);
      sock._end(Number.isInteger(m?.code) ? m.code : 1006, typeof m?.reason === 'string' ? m.reason : '');
      return;
    }
    if (!sock._welcomed && text.startsWith('{"t":"welcome",')) { sock._welcomed = true; this.held.delete(rk); }
    const word = !sock._welcomed && text.startsWith('{"t":"error",') ? parsed(text)?.m : null;
    sock.onmessage?.({ data: text });
    if (!DOOR_WORDS.has(word)) return;
    const h = this.held.get(rk), ms = h ? Math.min(GO_DOOR_HOLD_MAX_MS, h.ms * 2) : GO_DOOR_HOLD_MS;
    this.held.set(rk, { ms, until: this.s._now() + ms });
    if (this.socks.get(rk) === sock) this.socks.delete(rk);
    sock._end(CLOSE_BUSY, word);
  }
}

export class GoSeat extends OnlineSession {
  /** @param {any} host the GoSession  @param {Record<string, any>} [opts] OnlineSession's options; url, lane and socket are the host's */
  constructor(host, opts = {}) {
    const book = host._seats;
    function GoSeatSocket(url) { return book.socket(url); }
    super({ now: host._now, rand: host._rand, channel: host.channel, buildId: host.buildId, ...opts, url: host.url, lane: 'go', WebSocketImpl: /** @type {any} */ (GoSeatSocket) });
  }
  /** The room names every seat of the session by the session's one peer id: my own lines come back under it. */
  _receive(data, room = this.room) {
    if (typeof data === 'string' && data.startsWith('{"t":"welcome",')) { const id = whoIdOf(parsed(data)); if (id) this.id = id; }
    return super._receive(data, room);
  }
  /** RESUME: a seat has no line of its own - the host's wake drops the tunnel, and the seats fall with it. */
  wake() { return false; }
  /** A badge said again is a `bye` and a fresh hello on the same key: a second seat on one key is refused as `hello twice`. */
  _flushRehello() {
    const now = this._now();
    if (!this._rehelloWant || this.terminal || this._closedByUs || now - this._rehelloAt < REHELLO_GAP_MS) return;
    this._rehelloWant = false;
    if (!this._ws || this.status !== 'open' || !this._welcomed.has(this._ws)) return;
    this._rehelloAt = now;
    const old = this._ws;
    this._ws = null;
    old.close(1000, 'rehello');
    this._open();
    for (const [room, h] of [...this._halo]) {
      if (!h.ws || h.status !== 'open') continue;
      const w = h.ws;
      this._halo.delete(room);
      w.close(1000, 'rehello');
      this._openHalo(room, h.backoff);
    }
  }
}
