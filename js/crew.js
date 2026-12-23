// Records of the whole crew, kept in the Google sheet beside the accounts (google/skripta.gs): who is the best on every run,
// what changed since the last visit, and the ghosts of the best rides.
import { courseById, clockText } from './races.js';
import { cleanNick } from './profile.js';
import { cleanBest } from './records.js';
import { readGhost } from './ghost.js';

const TAPE = 'skigame.duh.', OUT = 11, FRESH = 240; // outside the best ten; seconds before asking again
const sane = (id, v) => { const b = cleanBest(id === 'combo' ? { combo: v } : { times: { [id]: v } }); return (id === 'combo' ? b.combo : b.times[id]) || 0; };
export const better = (id, a, b) => (id === 'combo' ? a > b + 0.5 : a < b - 0.004);

/** The answer of the script, with everything odd left out: { id: { top: [[nick, value, seconds]], n, me: [place, value] | null } } */
export function cleanBoard(board) {
  const out = {};
  for (const [id, b] of Object.entries(board && typeof board === 'object' ? board : {})) {
    if (id !== 'combo' && !Object.hasOwn(courseById, id)) continue;
    const top = (Array.isArray(b?.top) ? b.top.slice(0, 10) : []).map((r) => [cleanNick(r?.[0]), sane(id, r?.[1]), Number(r?.[2]) || 0]).filter((r) => r[0] && r[1]), me = Array.isArray(b?.me) && Number.isInteger(b.me[0]) && b.me[0] > 0 && sane(id, b.me[1]) ? [b.me[0], sane(id, b.me[1])] : null;
    if (top.length) out[id] = { top, n: Math.max(top.length, Number.isInteger(b.n) ? b.n : 0), me };
  }
  return out;
}
/** Places lost since the last look, as { id, nick, value, mine, first }. seen: { id: place } from then. */
export function lostPlaces(board, seen) {
  const out = [];
  for (const [id, b] of Object.entries(board)) {
    const was = seen[id], now = b.me?.[0]; if (!was || !now || now <= was || was > 10) continue;
    const who = b.top.slice(0, now - 1).sort((x, y) => y[2] - x[2])[0]; if (who) out.push({ id, nick: who[0], value: who[1], mine: b.me[1], first: was === 1 });
  }
  return out.sort((a, b) => b.first - a.first);
}

export class Crew {
  /** ctx: { cloud, account() -> { name, proof } | null, nick(), records, storage, clock(), news(lost), taken(id, who, by), changed() } */
  constructor(ctx) { Object.assign(this, { storage: globalThis.localStorage, clock: () => Date.now() / 1000, news() {}, taken() {}, changed() {} }, ctx); this.board = {}; this.state = this.cloud.on ? 'wait' : 'off'; this.asked = -1e9; this.busy = null; this.sent = new Map(); this.kept = new Map(); this.rides = new Map(); }
  get me() { return this.account()?.name || ''; }
  get on() { return this.state === 'ok'; }

  // ---- My own rides stay on this computer too
  key(id) { return `${TAPE}${this.me.toLowerCase()}.${id}`; }
  keep(id, value, ghost) { this.rides.set(id, { v: value, ghost }); try { this.storage.setItem(this.key(id), JSON.stringify({ v: value, ghost })); } catch { /* full or blocked: only until the page closes */ } }
  mine(id) {
    let m = this.rides.get(id); if (!m) { try { m = JSON.parse(this.storage.getItem(this.key(id))); } catch { m = null; } }
    return m && typeof m.ghost === 'string' && Number.isFinite(m.v) ? m : null;
  }

  // ---- The board
  /** One question at a time, in order. */
  ask(op, data) { const go = async () => this.cloud.ask(op, { name: this.me || '?gost', ...data }); const p = (this.line || Promise.resolve()).then(go, go); this.line = p.catch(() => {}); return p; }
  learn(m) { this.state = 'ok'; this.board = cleanBoard(m.board); this.records.team = this.board; this.changed(); }
  /** soon: somebody just set a record */
  async refresh(soon = false) {
    if (this.state === 'off' || this.busy || this.clock() - this.asked < (soon ? 8 : FRESH)) return;
    this.asked = this.clock(); this.busy = true;
    try { this.learn(await this.ask('top')); this.look(); await this.catchUp(); }
    catch (e) { if (this.state !== 'ok') this.state = e.said === 'bad' ? 'old' : 'lost'; this.changed(); }
    this.busy = null;
  }
  /** Says who went past me and remembers where I stand. */
  look() {
    const seen = this.records.seen, lost = this.me ? lostPlaces(this.board, seen) : []; if (lost.length) this.news(lost);
    this.mark();
  }
  mark() { const now = {}; if (this.me) for (const [id, b] of Object.entries(this.board)) if (b.me) now[id] = Math.min(OUT, b.me[0]); if (JSON.stringify(now) !== JSON.stringify(this.records.seen)) { this.records.seen = now; this.records.save(); } }
  /** Whatever I have done and the sheet does not know yet: from before, or without a connection. */
  async catchUp() {
    if (!this.on || !this.me || this.barred) return;
    for (const [id, v] of [...Object.entries(this.records.mine.times), ['combo', this.records.mine.combo]]) {
      const there = this.board[id]?.me?.[1]; if (!v || (there && !better(id, v, there)) || this.sent.get(id) === v) continue;
      this.sent.set(id, v); const before = this.board[id]?.top[0], was = this.board[id]?.me?.[0], own = this.mine(id), ghost = own && Math.abs(own.v - v) < 0.006 ? own.ghost : '';
      const { name, proof } = this.account(), m = await this.ask('rec', { name, proof, nick: this.nick(), c: id, v, ghost }).catch((e) => { if (e.code === 'net' || e.code === 'busy') this.sent.delete(id); if (e.code === 'wrong' || e.code === 'wait') this.barred = true; throw e; });
      this.learn(m); this.mark(); if (this.board[id]?.me?.[0] === 1 && was !== 1 && before) this.taken(id, before[0], Math.abs(before[1] - v));
    }
  }
  /** A new personal best: off to the sheet. */
  async done(id, value, ghost) { if (ghost !== undefined) this.keep(id, value, ghost); if (!this.on || !this.me) return; try { await this.catchUp(); } catch { this.changed(); } }

  // ---- Ghosts
  /** Which ride to race against: 'best', 'next' (the one just ahead of me) or 'own'. { nick, value, place } or null */
  rival(id, want) {
    const b = this.board[id], own = this.mine(id), me = own ? { nick: this.nick(), value: own.v, place: 0 } : null; if (want === 'own' || !b) return me;
    const mine = this.records.mine.times[id], ahead = b.top.filter((r) => !mine || better(id, r[1], mine)); if (!ahead.length) return me;
    const place = want === 'next' ? ahead.length : 1, r = b.top[place - 1]; return { nick: r[0], value: r[1], place };
  }
  /** The ghost of that ride, from here or from the sheet. When there is none, my own. */
  async ghost(id, want) {
    const r = this.rival(id, want), own = () => { const m = this.mine(id), g = m && readGhost(m.ghost); return g ? { nick: this.nick(), value: m.v, ghost: g, own: true } : null; };
    if (!r || !r.place) return own();
    const key = `${id} ${r.nick} ${r.value}`;
    if (!this.kept.has(key)) try { const m = await this.ask('ghost', { c: id, place: r.place }), g = m.ok ? readGhost(m.ghost) : null; this.kept.set(key, g ? { nick: cleanNick(m.nick), value: Number(m.v), ghost: g } : null); if (this.kept.size > 24) this.kept.delete(this.kept.keys().next().value); } catch { return own(); }
    return this.kept.get(key) || own();
  }
}
/** "0,42 s" or "1 200 bodova" between two results. */
export const byText = (id, d) => (id === 'combo' ? `${Math.round(d)} bodova` : `${d.toFixed(2).replace('.', ',')} s`);
export const valueText = (id, v) => (id === 'combo' ? `${Math.round(v)} bodova` : clockText(v));
