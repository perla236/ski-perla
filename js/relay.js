// The way round when two networks do not let players talk directly (typically a phone on 4G and a
// computer behind home Wi-Fi). Messages go through a public MQTT broker, encrypted with the room's
// password. It looks like a Trystero room, so net.js uses it as one more way to the same player,
// always after the direct ones.

/** Own TURN server, if somebody has one: [{ urls: 'turn:…', username: '…', credential: '…' }]. Not needed. */
export const TURN = [];
export const BROKERS = [['relay1', 'wss://broker.emqx.io:8084/mqtt'], ['relay2', 'wss://broker.hivemq.com:8884/mqtt']];
const BEAT = 8000, GONE = 25000, enc = new TextEncoder(), dec = new TextDecoder();

// ---- The little of MQTT 3.1.1 that is needed: connect, subscribe, publish without receipts, ping.
const str = (s) => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
export function packet(head, body) {
  const size = []; let n = body.length;
  do { size.push((n % 128) | (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n);
  const out = new Uint8Array(1 + size.length + body.length); out[0] = head; out.set(size, 1); out.set(body, 1 + size.length); return out;
}
/** Cuts whole packets off the front of what has arrived: [packets, rest]. */
export function cut(buf) {
  const list = [];
  for (;;) {
    let n = 0, k = 1, i = 1;
    for (;; i++) { if (i >= buf.length) return [list, buf]; n += (buf[i] & 127) * k; k *= 128; if (!(buf[i] & 128)) break; if (i > 4) throw new Error('mqtt'); }
    if (n > 70000) throw new Error('mqtt');
    if (buf.length < i + 1 + n) return [list, buf];
    list.push([buf[0], buf.subarray(i + 1, i + 1 + n)]); buf = buf.subarray(i + 1 + n);
  }
}
const hex = (b) => [...b].map((v) => v.toString(16).padStart(2, '0')).join('');

export function joinRelay(url, Socket = globalThis.WebSocket) {
  return ({ appId, password }, roomId) => {
    const id = hex(crypto.getRandomValues(new Uint8Array(8))), seen = new Map(), acts = new Map(), waiting = new Map();
    let ws = null, up = false, closed = false, rest = new Uint8Array(0), key = null, base = '', timer = 0, tries = 0, count = 0, joined = () => {}, left = () => {};
    const ready = (async () => {
      const raw = await crypto.subtle.digest('SHA-256', enc.encode(`${appId}|${roomId}|${password}`)), name = await crypto.subtle.digest('SHA-256', enc.encode(`topic|${appId}|${roomId}|${password}`));
      key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']); base = `${appId}/${hex(new Uint8Array(name).subarray(0, 10))}/`;
    })();
    const raw = (p) => { if (ws?.readyState === 1) ws.send(p); };
    async function post(to, data) {
      if (!up) return;
      const iv = crypto.getRandomValues(new Uint8Array(12)), body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify([id, ...data])))), topic = str(base + to), all = new Uint8Array(topic.length + 12 + body.length);
      all.set(topic); all.set(iv, topic.length); all.set(body, topic.length + 12); raw(packet(0x30, all));
    }
    const beat = (hello = 0) => post('all', ['', hello]);
    function gone(peer) { if (seen.delete(peer)) left({ peerId: peer }); }
    async function hear(body) {
      const n = (body[0] << 8) | body[1], data = body.subarray(2 + n); let m;
      try { m = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.subarray(0, 12) }, key, data.subarray(12)))); } catch { return; } // not ours
      if (closed || !Array.isArray(m) || typeof m[0] !== 'string' || m[0] === id || !/^[0-9a-f]{16}$/.test(m[0])) return;
      const [peer, name, value, ask] = m, fresh = !seen.has(peer);
      if (name === '' && value === -1) { gone(peer); return; }
      if (fresh && seen.size >= 60) return;
      seen.set(peer, Date.now());
      if (fresh) { post(peer, ['', 0]); joined({ peerId: peer }); }
      if (name === '') return;
      if (name === '?') { const w = waiting.get(ask); if (w && w.peer === peer) { waiting.delete(ask); w.ok(value); } return; }
      const a = acts.get(name); if (!a) return;
      if (ask !== undefined && ask !== null) { if (a.answer) post(peer, ['?', a.answer(value, { peerId: peer }), ask]); } else a.hear?.(value, { peerId: peer });
    }
    async function open() {
      await ready; if (closed) return;
      try { ws = new Socket(url, 'mqtt'); } catch { again(); return; }
      ws.binaryType = 'arraybuffer'; rest = new Uint8Array(0);
      const mine = ws;
      ws.onopen = () => raw(packet(0x10, [...str('MQTT'), 4, 2, 0, 40, ...str('ski' + id)]));
      ws.onmessage = (e) => {
        if (mine !== ws) return;
        const got = new Uint8Array(e.data), all = new Uint8Array(rest.length + got.length); all.set(rest); all.set(got, rest.length);
        let list; try { [list, rest] = cut(all); } catch { ws.close(); return; }
        for (const [head, body] of list) {
          const kind = head >> 4;
          if (kind === 2) { if (body[1]) { ws.close(); return; } raw(packet(0x82, [0, 1, ...str(base + 'all'), 0, ...str(base + id), 0])); }
          else if (kind === 9) { up = true; tries = 0; beat(); }
          else if (kind === 3) hear(body);
        }
      };
      ws.onclose = ws.onerror = () => { if (mine !== ws) return; ws = null; up = false; again(); };
    }
    function again() { if (!closed) setTimeout(open, Math.min(30000, 1500 * 2 ** tries++)); }
    timer = setInterval(() => { raw(packet(0xc0, [])); beat(); const now = Date.now(); if (up) for (const [p, t] of seen) if (now - t > GONE) gone(p); }, BEAT);
    timer?.unref?.();
    open();
    return {
      relay: true,
      makeAction(name) {
        const a = {}; acts.set(name, a);
        return {
          send: (data, { target } = {}) => post(target || 'all', [name, data]),
          onMessage: (f) => { a.hear = f; }, onRequest: (f) => { a.answer = f; },
          request: (data, { target, timeoutMs = 4000 }) => new Promise((ok, no) => { const n = ++count; waiting.set(n, { peer: target, ok }); setTimeout(() => { if (waiting.delete(n)) no(new Error('timeout')); }, timeoutMs); post(target, [name, data, n]); }),
        };
      },
      onPeerJoin: (f) => { joined = f; }, onPeerLeave: (f) => { left = f; }, onError() {},
      async leave() { closed = true; clearInterval(timer); await post('all', ['', -1]); setTimeout(() => ws?.close(), 200); },
    };
  };
}
