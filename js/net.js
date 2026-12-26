// Multiplayer without a server. Players find each other through public relays, then talk directly
// (WebRTC). Everyone is equal: each client owns its own rider and nobody is the host.
// Two ways of finding people run side by side; whoever is found twice is still one player.
// Where two networks refuse a direct connection, the relay (relay.js) carries the messages instead.
import { cleanLook, cleanNick } from './profile.js';
import { cleanName, cleanTag, isId } from './clubsave.js';
import { clamp, WORLD } from './world.js';
import { CODES } from './craft.js';
import { COUNT } from './gesture.js';
import { BROKERS, TURN, joinRelay } from './relay.js';

export const APP = 'skigame-7f3c19d2', ROOM = 'planina', PUBLIC = 'javna-planina', VERSION = 18;
export const RATE = 50; // ms between position updates
const DELAY = 130, SLOW = 125, SLOW_DELAY = 330, AHEAD = 250, MAX_PLAYERS = 24;
const MODES = ['ground', 'air', 'crash', 'walk', 'lift', 'drive', 'fall', 'fly'];
const FLAGS = ['onFoot', 'footAir', 'jumpHeld', 'braking', 'tuck', 'pushing', 'airborne', 'riding', 'powder', 'board', 'manual', 'grinding'];
const GRAB = 1 << 12; // the grab number sits above the flags
const SIP = 1 << 15, GESTURE = 1 << 16, AIM = 1 << 19, TOAST = 1 << 20, TORCH = 1 << 21, WARM = 1 << 22, SMALL = 1 << 23, SPORT = 1 << 24; // SMALL: the fast wing, not the big parachute
const r3 = (v) => Math.round(v * 1000) / 1000;
const mix = (a, b, k) => a + (b - a) * k;

/** A player's id as a number, to say in a few bytes whose vehicle someone is in. */
export const numberOf = (id) => parseInt(id.slice(0, 12), 16);

/** Seat in two bits, two bits of the kind, in the air, and the rest of the kind above. */
const packCraft = (c) => { const k = CODES.indexOf(c.kind); return c.seat + (k & 3) * 8 + (c.air ? 32 : 0) + (k >> 2) * 64; };
/** A rider's state as a short list of numbers. */
export function pack(p, t) {
  let flags = 0;
  FLAGS.forEach((f, i) => { if (f === 'board' ? p.style === 'board' : p[f]) flags |= 1 << i; });
  flags += (p.grab || 0) * GRAB + (p.sip ? SIP : 0) + (p.gesture || 0) * GESTURE + (p.aim ? AIM : 0) + (p.toast ? TOAST : 0) + (p.torch ? TORCH : 0) + (p.warm ? WARM : 0) + (p.fly?.kind === 'wing' ? SMALL : 0) + (p.sport || 0) * SPORT;
  return [Math.round(t), MODES.indexOf(p.mode), flags, ...[p.pos.x, p.pos.y, p.pos.z, p.vel.x, p.vel.y, p.vel.z, p.up.x, p.up.y, p.up.z, p.yaw, p.flip, p.yawRate, p.flipRate].map(r3), p.craft ? packCraft(p.craft) : 0, p.craft ? p.craft.host : 0];
}
/** Null unless the message is a sane state; other people's data is never trusted. */
export function unpack(a) {
  if (!Array.isArray(a) || a.length !== 18 || !a.every(Number.isFinite) || !MODES[a[1]]) return null;
  const s = { t: a[0], mode: MODES[a[1]] };
  FLAGS.forEach((f, i) => { s[f] = !!(a[2] & (1 << i)); });
  s.grab = clamp((a[2] >> 12) & 7, 0, 4);
  s.sip = !!(a[2] & SIP); s.gesture = clamp((a[2] >> 16) & 7, 0, COUNT); s.aim = !!(a[2] & AIM); s.toast = !!(a[2] & TOAST); s.torch = !!(a[2] & TORCH); s.warm = !!(a[2] & WARM); s.small = !!(a[2] & SMALL); s.sport = clamp((a[2] >> 24) & 7, 0, 4);
  const kind = CODES[((a[16] >> 3) & 3) + ((a[16] >> 6) & 3) * 4];
  s.craft = s.mode === 'drive' && kind && a[17] >= 0 ? { kind, seat: a[16] & 3, air: !!(a[16] & 32), host: a[17] } : null;
  if (s.mode === 'drive' && !s.craft) s.mode = 'walk';
  s.n = a.slice(3, 16);
  s.n[0] = clamp(s.n[0], -WORLD.halfW, WORLD.halfW); s.n[1] = clamp(s.n[1], -300, 1500); s.n[2] = clamp(s.n[2], WORLD.minZ, WORLD.maxZ);
  for (let i = 3; i < 6; i++) s.n[i] = clamp(s.n[i], -80, 80);
  if (Math.hypot(s.n[6], s.n[7], s.n[8]) < 0.5) { s.n[6] = s.n[8] = 0; s.n[7] = 1; }
  for (let i = 9; i < 13; i++) s.n[i] = clamp(s.n[i], -200, 200);
  return s;
}

/** Plays received states back a moment late, so gaps between them can be filled in smoothly. */
export class Timeline {
  constructor(delay = DELAY) { this.list = []; this.offset = null; this.delay = delay; }
  add(s, now) {
    const last = this.list.at(-1);
    if (last && s.t <= last.t) return;
    const off = now - s.t;
    // The fastest delivery says most about the difference between the clocks.
    this.offset = this.offset === null || off < this.offset || off > this.offset + 3000 ? off : mix(this.offset, off, 0.01);
    this.list.push(s);
    if (this.list.length > 40) this.list.shift();
  }
  /** State at local time `now`, or null before anything has arrived. */
  at(now) {
    const { list } = this;
    if (!list.length) return null;
    const t = now - this.offset - this.delay;
    while (list.length > 2 && list[1].t <= t) list.shift();
    const a = list[0], b = list[1];
    if (!b || t <= a.t) {
      const ahead = clamp(t - a.t, 0, AHEAD) / 1000, n = a.n.slice();
      if (a.mode !== 'crash') for (let i = 0; i < 3; i++) n[i] += n[i + 3] * ahead;
      return { ...a, n };
    }
    const far = Math.hypot(b.n[0] - a.n[0], b.n[1] - a.n[1], b.n[2] - a.n[2]) > 12 + 80 * (b.t - a.t) / 1000;
    const k = far ? (t < b.t ? 0 : 1) : clamp((t - a.t) / (b.t - a.t), 0, 1), n = a.n.map((v, i) => mix(v, b.n[i], k));
    if (t > b.t) { const ahead = Math.min(t - b.t, AHEAD) / 1000; for (let i = 0; i < 3; i++) n[i] = b.n[i] + (b.mode === 'crash' ? 0 : b.n[i + 3] * ahead); }
    // Headings go the short way round.
    const turn = b.n[9] - a.n[9];
    n[9] = a.n[9] + (turn - Math.PI * 2 * Math.round(turn / (Math.PI * 2))) * k;
    if (Math.abs(b.n[10] - a.n[10]) > 3) n[10] = b.n[10]; // a flip just landed
    return { ...(k < 0.5 ? a : b), n };
  }
}

const newId = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');

/** The two ways of finding people. Loaded only when someone goes online. */
async function publicStrategies() {
  const t = await import('../vendor/trystero.js');
  return [{ name: 'nostr', join: t.joinNostr, wait: 0 }, { name: 'torrent', join: t.joinTorrent, wait: 3000 }, ...BROKERS.map(([name, url], i) => ({ name, join: joinRelay(url), wait: i ? 0 : 1500 }))];
}

export class Net {
  /** on: { join(peer), leave(peer), change(peer), chat(peer, text), event(peer, data), status(text, kind) } */
  constructor(on, strategies = publicStrategies) {
    this.on = on; this.strategies = strategies; this.id = newId();
    this.peers = new Map(); this.routes = new Map(); this.links = []; this.online = false; this.session = 0; this.sent = 0;
    this.me = null; this.shift = 0; // seconds to add to this computer's clock
  }
  get list() { return [...this.peers.values()]; }

  /** Without a PIN this is the public mountain, where everyone meets. */
  async connect(pin, me) {
    if (this.online) return;
    const session = ++this.session;
    this.online = true; this.me = me; this.everyone = !pin;
    this.on.status('Spajam se…', 'busy');
    let ways;
    try { ways = await this.strategies(); } catch { if (session === this.session) { this.online = false; this.on.status('Ne mogu učitati vezu. Osvježi stranicu.', 'bad'); } return; }
    for (const way of ways) {
      if (way.wait) await new Promise((r) => setTimeout(r, way.wait));
      if (session !== this.session) return;
      try { this.open(way, pin); } catch (e) { console.warn(way.name, e); }
    }
    if (!this.links.length) { this.disconnect(); this.on.status('Veza nije uspjela. Provjeri internet.', 'bad'); return; }
    this.report();
  }

  open(way, pin) {
    const room = way.join({ appId: APP, password: pin || PUBLIC, identity: 'none', maxReceiveBytes: 65536, ...(TURN.length ? { turnConfig: TURN } : {}) }, pin ? ROOM : PUBLIC);
    const link = { name: way.name, room, relay: !!room.relay, meta: room.makeAction('meta'), state: room.makeAction('state'), chat: room.makeAction('chat'), event: room.makeAction('event'), bots: room.makeAction('bots'), time: room.makeAction('time', { kind: 'request' }) };
    this.links.push(link);
    const live = (f) => (...a) => { if (this.links.includes(link)) return f(...a); };
    const key = (peerId) => link.name + ':' + peerId, who = (ctx) => this.peers.get(this.routes.get(key(ctx.peerId)));
    link.time.onRequest(() => Date.now());
    link.meta.onMessage(live((m, ctx) => this.greet(m, link, ctx.peerId, key(ctx.peerId))));
    link.state.onMessage(live((m, ctx) => { const p = who(ctx), s = p && unpack(m); if (s) p.line.add(s, performance.now()); }));
    link.chat.onMessage(live((m, ctx) => {
      const p = who(ctx), now = performance.now();
      if (!p || typeof m !== 'string' || now - p.spoke < 400) return; // one message at a time, no flooding
      const text = cleanText(m);
      if (text) { p.spoke = now; this.on.chat(p, text); }
    }));
    link.event.onMessage(live((m, ctx) => {
      const p = who(ctx), now = performance.now();
      if (!p || !m || typeof m !== 'object' || typeof m.k !== 'string') return;
      p.quota = Math.min(12, (p.quota ?? 12) + (now - (p.heard ?? now)) / 500); p.heard = now;
      if (p.quota >= 1) { p.quota--; this.on.event?.(p, m); }
    }));
    link.bots.onMessage(live((m, ctx) => { const p = who(ctx); if (p && m && typeof m === 'object') this.on.bots?.(p, m, performance.now()); }));
    room.onPeerJoin(live(({ peerId }) => this.hello(link, peerId)));
    room.onPeerLeave(live(({ peerId }) => this.drop(key(peerId))));
    room.onError?.(live((e) => {
      if (e.code === 'decrypt-failed' && !this.peers.size) this.on.status('Netko je u sobi, ali PIN vam se ne slaže.', 'bad');
      else if (e.code === 'peer-connect-failed' && !this.peers.size) this.on.status(this.links.some((l) => l.relay) ? 'Mreža ne dopušta izravnu vezu. Spajam preko posrednika…' : 'Našao sam igrača, ali mreža ne dopušta izravnu vezu.', 'busy');
    }));
    this.report();
  }

  hello(link, target) { this.quiet(link.meta.send({ v: VERSION, id: this.id, ...this.me }, target ? { target } : {})); }
  quiet(promise) { promise?.catch?.(() => {}); }

  /** Introduction or changed looks from someone. */
  greet(m, link, peerId, key) {
    if (!m || typeof m !== 'object' || typeof m.id !== 'string' || !/^[0-9a-f]{16}$/.test(m.id) || m.id === this.id) return;
    if (m.v !== VERSION) { this.on.status(`${cleanNick(m.nick) || 'Netko'} ima drugu verziju igre.`, 'bad'); return; }
    let p = this.peers.get(m.id);
    const known = this.routes.get(key), fresh = !p;
    if (known && known !== m.id) return; // a connection cannot turn into someone else
    if (fresh) {
      if (this.peers.size >= MAX_PLAYERS - 1) return;
      p = { id: m.id, ways: [], line: new Timeline(), spoke: -1e9, offset: null, busy: false };
      this.peers.set(p.id, p);
    }
    p.nick = cleanNick(m.nick) || 'Skijaš'; p.look = cleanLook(m.look); p.style = m.style === 'board' ? 'board' : 'ski'; p.club = isId(m.club?.id) && cleanTag(m.club.tag) ? { id: m.club.id, name: cleanName(m.club.name), tag: cleanTag(m.club.tag) } : null; p.level = Number.isInteger(m.level) ? clamp(m.level, 1, 999) : 1;
    if (!known) {
      this.routes.set(key, p.id); p.ways.push({ link, peerId, key });
      p.ways.sort((a, b) => this.links.indexOf(a.link) - this.links.indexOf(b.link));
      this.route(p); this.measure(p);
    }
    if (fresh) { this.on.join(p); this.report(); } else this.on.change(p);
  }

  /** Over the relay states come less often and less evenly, so they are played back a little later. */
  route(p) { p.relay = !!p.ways[0]?.link.relay; p.line.delay = p.relay ? SLOW_DELAY : DELAY; }

  drop(key) {
    const p = this.peers.get(this.routes.get(key));
    this.routes.delete(key);
    if (!p) return;
    p.ways = p.ways.filter((w) => w.key !== key);
    if (p.ways.length) { this.route(p); return; }
    this.peers.delete(p.id); this.agree(); this.on.leave(p); this.report();
  }

  report() {
    if (!this.online) return;
    const n = this.peers.size;
    this.on.status(n ? `Spojeno. U sobi ${n === 1 ? 'je još 1 igrač' : `su još ${n} igrača`}.` : this.everyone ? 'Na javnoj si planini. Zasad si sam.' : 'U sobi si. Čekam ekipu… Svi trebaju isti PIN.', n ? 'good' : 'busy');
  }

  /** Sends my rider to everyone, at most every RATE ms. */
  tick(player, now = performance.now()) {
    if (!this.peers.size || now - this.sent < RATE * (this.peers.size > 8 ? 2 : 1) - 4) return; // half as often in a crowd
    this.sent = now;
    const data = pack(player, now);
    for (const p of this.peers.values()) {
      if (p.busy || !p.ways.length || (p.relay && now - (p.last ?? -1e9) < SLOW - 4)) continue; // slow connection: skip a beat rather than queue
      p.last = now;
      p.busy = true;
      const { link, peerId } = p.ways[0], done = () => { p.busy = false; };
      Promise.resolve(link.state.send(data, { target: peerId })).then(done, done);
    }
  }
  say(text) {
    text = cleanText(text);
    if (text) for (const p of this.peers.values()) if (p.ways[0]) this.quiet(p.ways[0].link.chat.send(text, { target: p.ways[0].peerId }));
    return text;
  }
  /** Races and results; to everyone, or to one player. */
  tell(data, only) { for (const p of only ? [only] : this.peers.values()) if (p.ways[0]) this.quiet(p.ways[0].link.event.send(data, { target: p.ways[0].peerId })); }
  /** Bots of a mass race, to those in it. A slow connection skips a beat. */
  bots(data, ids) {
    for (const id of ids) {
      const p = this.peers.get(id); if (!p?.ways[0] || p.full || (p.relay && performance.now() - (p.lastBots ?? -1e9) < SLOW * 2 - 4)) continue;
      p.lastBots = performance.now(); p.full = true; const done = () => { p.full = false; };
      Promise.resolve(p.ways[0].link.bots.send(data, { target: p.ways[0].peerId })).then(done, done);
    }
  }
  /** New nickname, looks or gear. */
  update(me) {
    this.me = me;
    clearTimeout(this.later);
    this.later = setTimeout(() => { for (const p of this.peers.values()) for (const w of p.ways.slice(0, 1)) this.hello(w.link, w.peerId); }, 150);
  }

  /** Compares clocks, so chairlifts are in the same place for everybody. */
  async measure(p) {
    let best = Infinity;
    for (let i = 0; i < 5 && p.ways[0]; i++) {
      try {
        const t0 = Date.now(), theirs = await p.ways[0].link.time.request(null, { target: p.ways[0].peerId, timeoutMs: 4000 }), t1 = Date.now();
        if (Number.isFinite(theirs) && t1 - t0 < best) { best = t1 - t0; p.offset = (theirs + best / 2 - t1) / 1000; }
      } catch { /* try again */ }
      await new Promise((r) => setTimeout(r, 120));
    }
    this.agree();
  }
  /** Everyone follows the clock of the player with the lowest id. */
  agree() {
    const first = this.list.filter((p) => p.offset !== null).sort((a, b) => (a.id < b.id ? -1 : 1))[0];
    this.shift = first && first.id < this.id ? first.offset : 0;
  }

  disconnect() {
    this.session++; this.online = false; clearTimeout(this.later);
    const links = this.links; this.links = [];
    for (const p of this.list) { this.peers.delete(p.id); this.on.leave(p); }
    this.routes.clear(); this.shift = 0;
    for (const l of links) this.quiet(l.room.leave());
    this.on.status('Nisi spojen.', '');
  }
}
export const cleanText = (s) => String(s).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, 120);
