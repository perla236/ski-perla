// The camera in the backpack: looking through it, the zoom, what a picture is worth and who buys it. No rendering.
import { clamp, contact, surfaceHeight } from './world.js';
import { hourAt } from './sky.js';
import { KINDS, album, due, kindOf, starsOf, worth } from './wildsave.js';
import { WAYS, running } from './wildlife.js';

export const WIDE = 42, TELE = 4.5, NEW = 150; // degrees of view, and what the magazine adds for a kind it has not had from me
const RAD = Math.PI / 180, ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Where a point falls in the picture: x, y from -1 to 1, d metres away; null behind the camera. */
export function project(eye, x, y, z) {
  const dx = x - eye.x, dy = y - eye.y, dz = z - eye.z, sy = Math.sin(eye.yaw), cy = Math.cos(eye.yaw), sp = Math.sin(eye.pitch), cp = Math.cos(eye.pitch), f = (dx * sy + dz * cy) * cp + dy * sp; if (f < 0.3) return null;
  const r = -dx * cy + dz * sy, u = dy * cp - (dx * sy + dz * cy) * sp, t = Math.tan(eye.fov * RAD / 2); return { x: r / (f * t * eye.aspect), y: u / (f * t), d: f };
}
/** How much of a line from the eye is free: 0 behind a hill or a trunk. */
export function clear(eye, x, y, z) {
  const dx = x - eye.x, dy = y - eye.y, dz = z - eye.z, d = Math.hypot(dx, dy, dz), n = Math.min(120, Math.ceil(d / 1.4)); for (let i = 1; i < n; i++) { const k = i / n, a = eye.x + dx * k, b = eye.y + dy * k, c = eye.z + dz * k, g = surfaceHeight(a, c); if (g > b + 0.03) return false; if (d * k > 1 && d * (1 - k) > 0.7 && (contact(a, b, c, 0.12) || (d * (1 - k) > 3 && contact(a, b, c, clamp(2.2 - (b - g) * 0.3, 0.5, 1.8))?.kind === 'tree'))) return false; } return true;
}
/** What a picture of one animal is worth, 0..100. a: { kind, x, y, z, yaw, pose, look, size, more: others in the picture }; hour, snow: the light. */
export function rate(eye, a, hour = 12, snow = 0) {
  const { size } = a, half = size * (a.kind === 'orao' ? 0 : 0.42), s = Math.sin(a.yaw), c = Math.cos(a.yaw), low = a.kind === 'orao' || a.kind === 'sova' ? -size * 0.2 : 0, mid = project(eye, a.x, a.y + size * 0.5 + low, a.z); if (!mid) return null;
  const pts = [[half, 0.85], [0, 0.5], [-half, 0.45]].map(([l, h]) => ({ x: a.x + s * l, y: a.y + size * h + low, z: a.z + c * l })), seen = pts.map((p) => { const q = project(eye, p.x, p.y, p.z); return !!q && Math.abs(q.x) < 0.98 && Math.abs(q.y) < 0.98; }), inside = seen.filter(Boolean).length; if (!inside) return null;
  const free = pts.filter((p, i) => seen[i] && clear(eye, p.x, p.y, p.z)).length; const fill = size / (2 * Math.tan(eye.fov * RAD / 2) * mid.d), third = Math.min(Math.hypot(mid.x, mid.y), Math.hypot(Math.abs(mid.x) - 0.33, mid.y)), to = Math.atan2(eye.x - a.x, eye.z - a.z) - a.yaw, face = Math.cos(to - (a.look || 0)), side = Math.abs(Math.sin(to));
  const parts = { size: 40 * ease(0.03, 0.4, fill) * (1 - 0.35 * ease(0.95, 1.6, fill)), place: 14 * clamp(1.15 - third, 0, 1), pose: a.special ? 23 : a.pose === 'run' || a.pose === 'soar' ? 13 : a.pose === 'alert' || a.pose === 'perch' ? 8 + 8 * Math.max(0, face) : a.pose === 'lie' ? 9 : 3 + 6 * Math.max(side, face), light: (hour > 5.8 && hour < 8.2) || (hour > 16.8 && hour < 20.2) ? 13 : snow > 0.5 ? 10 : hour < 5.8 || hour > 20.2 ? 8 : 9, herd: Math.min(10, 5 * (a.more || 0)) };
  const far = 0.12 + 0.88 * ease(0.03, 0.22, fill), sum = (parts.size + (parts.place + parts.pose + parts.light + parts.herd) * far) * (0.4 + 0.6 * inside / 3) * (free / inside) * ease(0.008, 0.05, fill); return { points: Math.round(clamp(sum, 0, 100)), parts, fill, free: free / inside, inside, d: mid.d, x: mid.x, y: mid.y };
}
/** One short word of advice. */
export const advice = (r) => (r.free < 0.6 ? 'nešto ti smeta ispred' : r.fill < 0.12 ? 'približi se ili zumiraj' : r.inside < 3 ? 'cijela životinja u kadar' : r.fill > 1.1 ? 'malo odmakni zum' : r.parts.pose < 10 ? 'čekaj bolji trenutak' : r.parts.place < 7 ? 'stavi je u sredinu' : '');

export class Photo {
  /** ctx: { player, profile, wild, net, now(), can(): '' or why not, yeti(): him or null, snow(), save(), gain(pay), won(item), message, say, click(), changed(), shot(kind, best) } */
  constructor(ctx) { Object.assign(this, ctx); this.up = false; this.fov = WIDE; this.yaw = 0; this.pitch = 0; this.eye = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, fov: WIDE, aspect: 1.6 }; this.wait = 0; this.sway = 0; this.aim = null; this.look = 0; }
  get data() { return this.profile.wild; }
  show(on, yaw = this.player.yaw) { if (on === this.up) return true; if (on) { const no = this.can(); if (no) { this.message('FOTOAPARAT', no, 'warn'); return false; } this.yaw = yaw; this.pitch = 0; this.fov = WIDE; this.wait = 0.25; this.look = 0; this.aim = null; } this.up = on; this.wild.zoomed = on; this.changed(on); return true; }
  /** The mouse turns it, more finely the closer the zoom. */
  turn(dx, dy) { const k = 0.0024 * (this.fov / 50) ** 0.9; this.yaw -= dx * k; this.pitch = clamp(this.pitch - dy * k, -1.25, 1.35); }
  zoom(k) { this.fov = clamp(this.fov * k, TELE, WIDE); }
  get power() { return Math.tan(WIDE * RAD / 2) / Math.tan(this.fov * RAD / 2); }
  /** Everybody who could be in the picture. */
  *subjects() {
    for (const p of this.wild.near) for (let i = 0; i < p.members.length; i++) { const m = p.members[i]; yield { kind: p.kind, key: String(p.i), pack: p, x: m.x, y: m.y, z: m.z, yaw: m.yaw, pose: m.pose, look: m.look, special: m.special, size: WAYS[p.kind].size * (i && p.kind === 'jelen' ? 0.86 : 1) }; }
    const y = this.yeti(); if (y) yield { kind: 'yeti', key: 'y', x: y.pos.x, y: y.pos.y, z: y.pos.z, yaw: y.yaw, pose: y.special ? 'special' : 'alert', look: 0, special: y.special, size: 2.5 };
  }
  /** The best of what is in the picture now. */
  best() {
    const list = []; for (const a of this.subjects()) { const q = project(this.eye, a.x, a.y + a.size * 0.5, a.z); if (q && Math.abs(q.x) < 1.2 && Math.abs(q.y) < 1.3 && q.d < 420) list.push([a, Math.hypot(q.x, q.y) - a.size / (q.d * Math.tan(this.eye.fov * RAD / 2)), Math.abs(q.x) < 1 && Math.abs(q.y) < 1]); }
    let top = null; list.sort((a, b) => a[1] - b[1]); for (const [a] of list.slice(0, 4)) { a.more = list.filter(([b, , inside]) => inside && b !== a && b.key === a.key).length; const r = rate(this.eye, a, hourAt(this.now()), this.snow()); if (r && (!top || r.points > top.points)) top = { ...r, a }; } return top;
  }
  update(dt, at, aspect) {
    if (!this.up) return; const p = this.player; if (this.can()) { this.show(false); return; } this.wait = Math.max(0, this.wait - dt); this.sway += dt; const calm = p.speed > 0.4 ? 1 : 0.35, e = this.eye;
    Object.assign(e, { x: at.x + Math.sin(this.yaw) * 0.25, y: at.y + (p.onFoot ? 1.42 : 1.5), z: at.z + Math.cos(this.yaw) * 0.25, yaw: this.yaw + 0.0016 * calm * Math.sin(this.sway * 1.1), pitch: this.pitch + 0.0013 * calm * Math.sin(this.sway * 1.7), fov: this.fov, aspect });
    if ((this.look -= dt) < 0) { this.look = 0.12; this.aim = this.best(); if (this.aim) for (const q of this.wild.near) if (q === this.aim.a.pack && this.aim.free > 0) q.met = true; }
  }
  /** Click. Returns what was caught, or null. */
  take() {
    if (!this.up || this.wait > 0) return null; this.wait = 0.9; this.click(); const r = this.aim = this.best(); if (!r || r.points < 5) { this.last = { stars: 0, text: 'Lijep krajolik, ali nitko u kadru.' }; return this.last; }
    const { a, points } = r, { data } = this, stars = starsOf(points), name = KINDS[kindOf[a.kind].i].name; if (!stars) { this.last = { stars: 0, name, text: advice(r) || 'premutno, probaj opet' }; return this.last; }
    const was = album(data), before = data.best[a.kind] || 0, first = !before; if (data.paid.n !== this.wild.n) data.paid = { n: this.wild.n, by: {} };
    let pay = Math.max(0, worth(a.kind, stars) - (data.paid.by[a.key] || 0)); if (pay) data.paid.by[a.key] = (data.paid.by[a.key] || 0) + pay; if (first) pay += NEW; let order = false; if (a.kind === this.wild.order && stars >= 3 && data.order !== this.wild.n) { data.order = this.wild.n; pay += worth(a.kind, stars) + 50; order = true; }
    const better = points > before; if (better) data.best[a.kind] = points; data.shots++; if (pay) this.gain({ money: pay, xp: Math.round(pay / 4) + stars * 3 }); for (const id of due(was, album(data))) this.won(id); this.save(); this.shot(a.kind, better);
    if (stars >= 4 || (first && kindOf[a.kind].pay >= 180)) this.net.tell({ k: 'wp', s: kindOf[a.kind].i, r: stars }); if (a.pack) a.pack.met = true;
    this.last = { stars, name, pay, first, order, better, text: [first ? 'nova vrsta u albumu!' : better ? 'tvoja najbolja dosad' : '', order ? 'narudžba ispunjena' : '', stars < 5 ? advice(r) : 'savršeno!'].filter(Boolean).slice(0, 2).join(' · ') }; return this.last;
  }
  hear(p, m) { if (Number.isInteger(m.s) && KINDS[m.s] && Number.isInteger(m.r) && m.r > 0 && m.r < 6) this.say(`${p.nick}: fotka, ${KINDS[m.s].name} ${'★'.repeat(m.r)}`); }
  get calm() { const p = this.wild.alert; return !p || running(p, this.now()) ? 0 : this.wild.fear; }
}

/** Pictures themselves stay on this computer, small, one of every kind. */
export class Album {
  constructor(key, storage = globalThis.localStorage) { this.key = key; this.storage = storage; this.list = {}; this.at = ''; this.open(); }
  open() { const k = this.key(); if (k === this.at) return; this.at = k; this.list = {}; try { const s = JSON.parse(this.storage.getItem(k)) || {}; for (const { id } of KINDS) if (typeof s[id] === 'string' && s[id].startsWith('data:image/jpeg;base64,') && s[id].length < 2e5) this.list[id] = s[id]; } catch { /* none yet */ } }
  get(id) { this.open(); return this.list[id] || null; }
  put(id, url) { this.open(); this.list[id] = url; try { this.storage.setItem(this.at, JSON.stringify(this.list)); } catch { /* full or blocked: only until the page closes */ } }
}
