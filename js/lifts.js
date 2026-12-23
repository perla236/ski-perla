// Chairlifts. A chair's place depends only on the clock, so every player sees the same chairs.
import { DRAGS } from './areas.js';
import { LIFT_LINES, addRound, addSolid, getTerrainHeight, nearestRun, areaAt, PARK } from './world.js';

export const SPEED = 14, DRAG_SPEED = 8;
const SPACING = 28, RING = 2.6, STATION_CABLE = 4.3;
const LAG = 2; // metres a skier trails behind the grip of a drag lift
export const HANG = 3.6; // cable to seat
/** Seated people are drawn this far below the cushion: from the soles to the seat of the trousers. */
export const SIT = 0.39;
/** Place on a chair or in a cabin whose grip is at `at`; side in metres, pack: room for a backpack behind the back. */
export function onSeat(lift, at, side, out, pack = false) {
  if (lift.drag) { const s = Math.sin(at.yaw), c = Math.cos(at.yaw); out.x = at.x + c * side - s * LAG; out.z = at.z - s * side - c * LAG; out.y = getTerrainHeight(out.x, out.z); return out; }
  const f = (lift.kind === 'gondola' ? -0.15 : 0) + (pack ? 0.13 : 0), s = Math.sin(at.yaw), c = Math.cos(at.yaw);
  out.x = at.x + c * side + s * f; out.y = at.y - HANG - SIT; out.z = at.z - s * side + c * f; return out;
}
const WORDS = { gondola: 'gondola', chair: 'žičara', tbar: 'sidro', plate: 'tanjur' };
/** What the lift is called, as in "žičara"; big: 1 for a capital letter, 2 for all capitals. */
export const liftWord = (l, big = 0) => { const w = WORDS[l.kind]; return big > 1 ? w.toUpperCase() : big ? w[0].toUpperCase() + w.slice(1) : w; };
/** Whether somebody from the crowd is on this chair; follows from its number, so everyone sees the same. */
export const crowdOn = (no, i) => (Math.imul(i + 1, 2654435761 + no * 97) >>> 0) % 100 <= 55;
export const clock = { now: () => Date.now() / 1000 };

class Lift {
  constructor({ name, kind, a, b, both = false }, no = 0) {
    const drag = DRAGS.includes(kind), R = drag ? 1.6 : RING; // drag: pulls people over the snow
    Object.assign(this, { name, kind, a, b, both, no, drag, R, speed: drag ? DRAG_SPEED : SPEED, area: areaAt(b.x, b.z), taken: null });
    this.L = Math.hypot(b.x - a.x, b.z - a.z);
    this.d = { x: (b.x - a.x) / this.L, z: (b.z - a.z) / this.L };
    this.side = { x: -this.d.z, z: this.d.x }; // towards the uphill rope
    this.yaw = Math.atan2(this.d.x, this.d.z);
    this.loop = 2 * this.L + 2 * Math.PI * R;
    this.count = Math.round(this.loop / (drag ? 16 : SPACING));
    this.gap = this.loop / this.count;
    this.load = this.point(5, R);
    this.exit = { ...this.point(this.L - 3, drag ? 7 : 9.6), yaw: this.area.yaw }; // beside the top station, facing downhill
    // Gondolas between mountains also take people back.
    this.back = both && { load: this.point(this.L - 5, -R), exit: { ...this.point(3, -9.6), yaw: areaAt(a.x, a.z).yaw }, from: this.L + Math.PI * R };
    this.placePylons();
    for (const [t, dir] of [[0, 1], [this.L, -1]]) {
      if (drag) { const p = this.point(t); addRound({ x: p.x, z: p.z, y: this.ground(t), r: 0.35, top: 5, kind: 'pylon' }); }
      else for (const s of [-1, 1]) for (const k of [-4, 4]) {
        const p = this.point(t + k, s * 6.2);
        addRound({ x: p.x, z: p.z, y: this.ground(t + k), r: 0.3, top: 7, kind: 'pylon' });
      }
      const p = this.point(t + dir * 2, drag ? -7.5 : both ? -14.5 : -12);
      addSolid({ x: p.x, z: p.z, y: getTerrainHeight(p.x, p.z), yaw: this.yaw, hw: 1.6, hd: 2, top: 3.4, kind: 'building', booth: true });
    }
  }

  /** Point t metres up the line, shifted sideways. */
  point(t, side = 0) { return { x: this.a.x + this.d.x * t + this.side.x * side, z: this.a.z + this.d.z * t + this.side.z * side }; }
  ground(t) { const p = this.point(t); return getTerrainHeight(p.x, p.z); }

  placePylons() {
    const { L } = this, snow = []; for (let t = 4; t < L - 4; t += 6) snow.push(this.ground(t));
    const { drag } = this, top = drag ? 5.2 : 11, wheel = drag ? 4 : STATION_CABLE;
    this.pylons = [{ t: 0, y: this.ground(0) + wheel, station: true }];
    for (let want = 24; want < L - (drag ? 38 : 50); want += drag ? 46 : 88) {
      for (const shift of [0, 10, -10, 20, -20, 30, -30, 40, -40]) {
        const p = this.point(want + shift);
        const inPark = Math.abs(p.x - PARK.x) < PARK.halfW + 3 && p.z > PARK.z0 && p.z < PARK.z1;
        if (want + shift < 15 || want + shift > L - 34 || nearestRun(p.x, p.z).dist < 2.5 || inPark) continue;
        this.pylons.push({ t: want + shift, y: this.ground(want + shift) + top });
        break;
      }
    }
    this.pylons.push({ t: L - 24, y: this.ground(L - 24) + top }, { t: L, y: this.ground(L) + wheel, station: true });
    // Raise supports until the rope clears the snow everywhere.
    for (let pass = 0; pass < 80; pass++) {
      let low = false;
      for (let t = 4, k = 0; t < L - 4; t += 6, k++) {
        const need = drag ? 3.8 : Math.min(9, STATION_CABLE + 0.2 * (Math.min(t, L - t) - 4));
        if (this.cableY(t) - snow[k] >= need) continue;
        low = true;
        const i = this.pylons.findIndex((p) => p.t >= t);
        for (const p of [this.pylons[i - 1], this.pylons[i]]) if (!p.station) p.y += 0.4;
      }
      if (!low) break;
    }
    for (const p of this.pylons) {
      if (p.station) continue;
      Object.assign(p, this.point(p.t)); p.base = this.ground(p.t);
      addRound({ x: p.x, z: p.z, y: p.base, r: 0.45, top: p.y - p.base, kind: 'pylon' });
    }
  }

  cableY(t) {
    const P = this.pylons;
    let i = 1;
    while (i < P.length - 1 && P[i].t < t) i++;
    const a = P[i - 1], b = P[i], k = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)));
    return a.y + (b.y - a.y) * k - (b.t - a.t) * 0.016 * 4 * k * (1 - k);
  }

  /** Rope position s metres around the loop: up, round the top wheel, down, round the bottom. */
  at(s, out = {}) {
    const { L, R } = this, half = Math.PI * R;
    s = ((s % this.loop) + this.loop) % this.loop;
    let t, side, a = 0;
    if (s < L) { t = s; side = R; }
    else if (s < L + half) { a = (s - L) / R; t = L + R * Math.sin(a); side = R * Math.cos(a); }
    else if (s < 2 * L + half) { a = Math.PI; t = 2 * L + half - s; side = -R; }
    else { a = Math.PI + (s - 2 * L - half) / R; t = R * Math.sin(a); side = R * Math.cos(a); }
    const p = this.point(t, side);
    out.x = p.x; out.z = p.z; out.y = this.cableY(Math.min(L, Math.max(0, t))); out.yaw = this.yaw + a;
    return out;
  }

  chair(i, now = clock.now()) { return i * this.gap + ((now * this.speed) % this.loop); }
  /** Numbers of the chairs within r metres (seen from above) of a place, without looking at the others. */
  chairsNear(x, z, r, now = clock.now()) {
    const { L, R, gap, count, d } = this, rx = x - this.a.x, rz = z - this.a.z, t = rx * d.x + rz * d.z, q = rx * d.z - rz * d.x, far = r + R, out = [];
    if (Math.abs(q) > far) return out;
    const h = Math.sqrt(far * far - q * q), a = Math.max(-R, t - h), b = Math.min(L + R, t + h), half = Math.PI * R, start = (now * this.speed) % this.loop; if (a > b) return out;
    const take = (s0, s1) => { for (let i = Math.ceil((s0 - start) / gap); i * gap + start < s1; i++) out.push(((i % count) + count) % count); };
    take(a < R ? -half : a, b > L - R ? L + half : b); take(2 * L + half - Math.min(b, L), 2 * L + half - Math.max(a, 0));
    return out;
  }

  /** The next chair to reach the loading point, as the time it gets there. down: at the top, for the way back. */
  nextArrival(now = clock.now(), down = false) {
    const first = (((down ? this.back.from : 0) + 5 - now * this.speed) % this.gap + this.gap) % this.gap;
    return now + first / this.speed;
  }
  /** How far along the loop a chair boarded at `arrival` is; short of the loading point while still waiting. */
  progress(arrival, now = clock.now(), down = false) { return (now - arrival) * this.speed + 5 + (down ? this.back.from : 0); }
}

export const lifts = LIFT_LINES.map((l, i) => new Lift(l, i));
/** Lift that can be boarded here; `down` when it is for the way back. */
export function canBoard(x, z) {
  for (const l of lifts) {
    if (Math.hypot(x - l.load.x, z - l.load.z) < (l.drag ? 8 : 11)) return { lift: l, down: false };
    if (l.back && Math.hypot(x - l.back.load.x, z - l.back.load.z) < 11) return { lift: l, down: true };
  }
  return null;
}
