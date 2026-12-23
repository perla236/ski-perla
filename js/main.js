import * as THREE from '../vendor/three.module.js';
import { clamp, zoneAt, getTerrainHeight, contact, featureAt, areaAt, WORLD } from './world.js';
import { canBoard, clock, HANG } from './lifts.js';
import { buildPlaces } from './buildings.js';
import { PHYS, TUNE, loadTune } from './config.js';
import { Player } from './physics.js';
import { buildScenery } from './scenery.js';
import { Rider } from './rider.js';
import { Ragdoll } from './ragdoll.js';
import { Effects } from './effects.js';
import { ChaseCamera } from './camera.js';
import { Sound } from './audio.js';
import { Input } from './input.js';
import { Hud, nice } from './hud.js';
import { Tricks, trickName, GRABS } from './tricks.js';
import { Race, RaceView, courses, courseAt, courseById, gridSpot, medal, clockText, PENALTY } from './races.js';
import { Records } from './records.js';
import { Crowd } from './crowd.js';
import { Label } from './labels.js';
import { Editor } from './editor.js';
import { loadProfile, saveProfile } from './profile.js';
import { wear, bonuses, earn, comboPay, racePay, levelOf, BEATEN_PAY, FAINT_COST } from './economy.js';
import { Body } from './body.js';
import { Accounts } from './account.js';
import { signIn, accountPanel } from './login.js';
import { Panel, progress } from './panel.js';
import { Pages, buildSettings, controlsList, playersTable, settings } from './menus.js';
import { loadLogos } from './brands.js';
import { HELMETS } from './figure.js';
import { StopView } from './stops.js';
import { Atmosphere } from './atmosphere.js';
import { hourText, secondsTo, weatherText, WEATHER } from './sky.js';
import { Radar } from './radar.js';
import { Guide, BigMap } from './map.js';
import { KINDS, refund, above } from './craft.js';
import { Vehicles } from './vehicles.js';
import { Garage, drawSeated, stow } from './garage.js';
import { Radio, STATIONS } from './radio.js';
import { stops, stopAt } from './places.js';
import { Net } from './net.js';
import { Friends } from './friends.js';
import { Chat } from './chat.js';
import { Touch, phone, takeScreen, letSleep, keepAwake, buzz } from './touch.js';
import { setupInstall } from './install.js';

const DT = 1 / 120;
const $ = (id) => document.getElementById(id);
loadTune();

const accounts = new Accounts();
loadLogos();
await signIn(accounts);
const store = accounts.store();
await new Promise((r) => setTimeout(r, 30)); // let the page show before the mountain is built

const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
const scenery = buildScenery(scene), places = buildPlaces(scene);
const profile = loadProfile(store), body = new Body(profile);
const player = new Player(profile.style), rider = new Rider(scene), effects = new Effects(scene), chase = new ChaseCamera(), sound = new Sound(), hud = new Hud();
const crowd = new Crowd(scene), forward = new THREE.Vector3();
// Nicknames belong to real players only; your own shows in the menu.
const nameTag = new Label(scene), bubbles = [0, 1, 2].map(() => new Label(scene));

const tricks = new Tricks(), records = new Records(store.records), raceView = new RaceView(scene);
let race = null, invite = null, racers = new Map(), results = [];
const FULL = Math.min(devicePixelRatio, 1.5), portrait = { far: 4.1, height: 1, side: 0.36 };
let playing = false, paused = false, ragdoll = null, acc = 0, menuTime = 0, ride = null, zone = null, nextZone = null, zoneTime = 0;
const stopView = new StopView(scene), atmosphere = new Atmosphere(scene, scenery), radar = new Radar($('radar')), radio = new Radio(sound);
radio.tune(profile.radio);
const guide = new Guide(scene), garage = new Garage(scene);
let sipping = 0, extra = null;

/** Puts on what the profile says, on screen, in the physics and for the others. trial: gear being looked at in a shop. */
function dress(trial) {
  const style = trial?.ski ? 'ski' : trial?.board ? 'board' : player.style;
  rider.dress(style, wear(profile, style, trial ? { ...profile.gear, ...trial } : profile.gear));
  if (!trial) { tune(); net.update(me()); }
}
let tuned = '';
function tune() {
  extra = bonuses(profile, player.style, body.bonus?.stats);
  const tired = Math.round(body.tired * 10) / 10, key = JSON.stringify([extra, tired]);
  if (key !== tuned) { tuned = key; body.fit(extra); player.equip(extra, tired); tricks.tired = tired; }
}
function save() {
  profile.hp = Math.round(body.hp); profile.stamina = Math.round(body.stamina);
  if (playing && (!race || race.done) && !ragdoll && !ride && (player.mode === 'ground' || player.mode === 'walk')) profile.pos = [Math.round(player.pos.x * 10) / 10, Math.round(player.pos.z * 10) / 10];
  saveProfile(profile);
}
function gain(pay) {
  const level = earn(profile, pay);
  save();
  if (level) { net.update(me()); chat.add('', `Nova razina: ${level}, +$${level * 50}`); hud.message('RAZINA ' + level, `+$${level * 50} · pogledaj što ima novo u dućanu`, 'good'); sound.hit(0.8, 900); }
}
const QUIET = { speed: 0, mode: 'walk', yawRate: 0, skid: 0 };
const at = new THREE.Vector3(), still = new THREE.Vector3();
const gravity = () => PHYS.gravity * TUNE.gravity;

const look = (dx, dy) => chase.mouse(dx * settings.mouse, dy * settings.mouse);
const input = new Input(canvas, { onMouse: look, onKey });
function onKey(code) {
    if (code === 'Tab') showBoard($('board').hidden);
    else if (code === 'Escape') pause(true);
    else if (code === 'KeyH') $('keys').hidden = !$('keys').hidden;
    else if (code === 'KeyG') joinRace();
    else if (code === 'KeyX') quitRace('Odustao si.');
    else if (race && !race.started && !race.done && code !== 'KeyT' && code !== 'KeyM') return; // on the start line
    else if (code === 'Enter') toTop();
    else if (code === 'KeyB') { player.backToRun(); placed(); }
    else if (code === 'KeyF') toggleGear();
    else if (code === 'KeyE') { const o = vehicles.offer(); if (o) o.go(); else if (vehicles.stand) showRent(true); else if (!vehicles.craft && !startHere() && !goIn()) boardLift(); }
    else if (code === 'KeyI') openBag();
    else if (code === 'KeyK') bigMap.show(true);
    else if (code === 'KeyV') { if (vehicles.driving) vehicles.extend(); else if (race) hud.message('NE TIJEKOM UTRKE', 'taxi te čeka poslije', 'warn'); else { const no = vehicles.noTaxi(); if (no) hud.message('HELI TAXI', no, 'warn'); else bigMap.show(true); } }
    else if (code === 'KeyT') chat.show(true);
    else if (code === 'KeyR') { const s = radio.next(); profile.radio = radio.station; hud.message(s ? s.name : 'RADIO ISKLJUČEN', s ? s.note : ''); }
    else if (code === 'KeyO') { const w = atmosphere.nextWeather(); hud.message(w ? WEATHER[w].toUpperCase() : 'PRAVO VRIJEME', w ? 'samo kod tebe' : 'kao i svima'); }
    else if (code === 'KeyN') { atmosphere.shift += secondsTo(clock.now() + atmosphere.shift, 3); atmosphere.wait = 0; hud.message('+3 SATA', 'samo kod tebe'); }
    else if (code === 'KeyJ') joinFriend();
    else if (code === 'Digit1') setStyle('ski');
    else if (code === 'Digit2') setStyle('board');
    else if (code === 'KeyM') hud.message(sound.toggle() ? 'ZVUK ISKLJUČEN' : 'ZVUK UKLJUČEN');
    else if (code === 'KeyP' && hud.toggleTune()) document.exitPointerLock?.();
}
// ---- Touch screen
const light = phone();
const touch = new Touch({ input, look, key: (code) => { if (input.enabled) onKey(code); }, changed(on) {
  input.mouse = !on; hud.thumbs = on; hud.hint = null; if (on) document.exitPointerLock?.();
  for (const id of ['controls', 'keys']) $(id).replaceChildren(controlsList(on));
  $('boardClose').textContent = on ? 'Dodir zatvara.' : 'Tab zatvara.';
} });
$('prompt').addEventListener('click', () => { if (input.enabled && /^Key/.test(hud.tap) && !(race && !race.done) && !ride) onKey(hud.tap); });
$('board').addEventListener('click', () => showBoard(false));

function placed() {
  vehicles.drop();
  tricks.clear(player); tricks.events.length = 0;
  ragdoll = null; ride = null; crowd.taken = []; player.riding = false;
  rider.reset(); effects.clearTracks();
  at.copy(player.pos); chase.snap(player.yaw);
}
/** Top of the mountain you are on; home: always Kronplatz. */
function toTop(home) {
  quitRace();
  const { start } = areaAt(player.pos.x, player.pos.z);
  player.respawn();
  if (home !== true) { player.placeAt(start.x, start.z); player.yaw = start.yaw; }
  if (net.online) { const { yaw } = player, off = (Math.random() - 0.5) * 14; player.placeAt(player.pos.x + off * Math.cos(yaw), player.pos.z - off * Math.sin(yaw)); player.yaw = yaw; } // not all on one spot
  placed();
}

// ---- Other players
const friends = new Friends(scene, effects);
const me = () => ({ nick: profile.nick, level: levelOf(profile.xp), style: player.style, look: wear(profile, player.style) });
const net = new Net({
  join(p) { friends.add(p); vehicles.tell(p); chat.add('', `${p.nick} je u igri`); net.tell({ k: 'best', best: records.mine }, p); },
  event: hearEvent,
  leave(p) { friends.remove(p); racers.delete(p.id); chat.add('', `${p.nick} je izašao/la`); },
  change(p) { friends.change(p); },
  chat(p, text) { chat.add(p.nick, text); friends.all.get(p.id)?.say(text); },
  status(text, kind) {
    $('netStatus').textContent = text; $('netStatus').className = kind;
    if (playing && kind === 'bad') chat.add('', text);
  },
});
const chat = new Chat((text) => {
  if (!net.online) { chat.add('', 'Nisi u sobi, nitko te ne čuje.'); return; }
  text = net.say(text); if (text) chat.add(profile.nick || 'Ti', text);
}, (open) => { input.held.clear(); input.enabled = playing && !open; });
const realTime = clock.now; let shift = 0, frozen = 0; // frozen: time spent in the pause menu when alone
clock.now = () => realTime() + shift - frozen;

let visited = -1;
/** Jumps next to a friend; pressing again goes to the next one. */
function joinFriend(one) {
  if (vehicles.craft?.air) { hud.message('PRVO SLETI', ''); return; }
  const there = one ? [one] : friends.list.filter((f) => f.here).sort((a, b) => (a.peer.id < b.peer.id ? -1 : 1));
  if (!there.length) { hud.message('NEMA NIKOGA', 'ekipa još nije na planini'); return; }
  if (ride) return;
  const f = there[visited = (visited + 1) % there.length], { pos, yaw, mode } = f.p;
  if (mode === 'lift') { hud.message('NA ŽIČARI JE', f.peer.nick); return; }
  if (f.p.craft && above(f.p) > 2) { hud.message('U ZRAKU JE', f.peer.nick); return; }
  quitRace();
  player.placeAt(pos.x + Math.cos(yaw) * 2.2, pos.z - Math.sin(yaw) * 2.2); player.yaw = yaw; placed();
  hud.message(f.peer.nick, 'evo te kod ekipe');
}
let roll = '', rollTime = 0;
function updateOnline(dt, now) {
  if (playing) net.tick(player, now);
  // Chairs would jump under a seated rider, so wait until they are off.
  if (!ride && Math.abs(shift - net.shift) > 0.03) shift = net.shift;
  friends.update(dt, now, chase.cam.position, { num: vehicles.mine, p: { pos: at, yaw: player.yaw, up: player.up, vel: player.vel } });
  crowd.taken = friends.list.map((f) => f.chair).filter(Boolean);
  if (ride?.chair) crowd.taken.push(ride.chair);
  if ((rollTime -= dt) > 0) return;
  rollTime = 0.4;
  const rows = friends.list.map((f) => `${f.peer.nick}  ${f.here ? Math.round(f.p.pos.distanceTo(player.pos)) + ' m' : 'u izborniku'}`), text = net.online ? [(profile.room === 'public' ? 'JAVNA PLANINA ' : 'EKIPA ') + (rows.length + 1), ...rows.slice(0, 10), ...(rows.length > 10 ? [`još ${rows.length - 10}`] : [])].join('\n') : '';
  if (text !== roll) { roll = text; $('players').textContent = text; }
  if (!$('board').hidden) $('boardPlayers').replaceChildren(playersTable(people()));
}

function toggleGear() {
  if (ragdoll || ride || vehicles.craft || rider.blend < 1) return;
  if (player.toggleGear()) { effects.burst(player.pos, player.vel, 14); sound.hit(0.35, 400); if (player.onFoot) chase.settle(); }
  else hud.message('PRVO STANI', 'opremu skidaš u mjestu');
}

// ---- Chairlift: wait for the next chair, sit, get off at the top.
function boardLift() {
  if (ragdoll || ride || player.speed > 6 || !(player.mode === 'ground' || player.mode === 'walk')) return;
  const found = canBoard(player.pos.x, player.pos.z);
  if (!found) return;
  const { lift, down } = found, from = down ? lift.back.load : lift.load;
  quitRace();
  ride = { lift, down, arrival: lift.nextArrival(clock.now() + 0.3, down), side: 0 };
  player.placeAt(from.x, from.z);
  player.mode = 'lift'; player.riding = false; player.yaw = lift.yaw + (down ? Math.PI : 0); player.up.set(0, 1, 0);
  at.copy(player.pos); chase.settle();
}
const seat = {};
function updateRide() {
  const { lift, down } = ride, s = lift.progress(ride.arrival, clock.now(), down), first = down ? lift.back.from : 0;
  if (s < first + 5) return;
  if (s > first + lift.L - 3) {
    const { x, z, yaw } = down ? lift.back.exit : lift.exit;
    ride = null; player.riding = false;
    player.placeAt(x, z); player.yaw = yaw; at.copy(player.pos); chase.snap(yaw);
    return;
  }
  if (!player.riding) { player.riding = true; chase.offYaw = -0.85; sound.hit(0.4, 200); } // view from the side, clear of the rope
  if (!ride.chair) { // keep the crowd off this chair
    for (let i = 0; i < lift.count; i++) if (Math.abs((lift.chair(i) % lift.loop) - s) < 2) ride.chair = { lift, chair: i };
  }
  lift.at(s, seat);
  player.pos.set(seat.x, seat.y - HANG - 0.45, seat.z);
  ride.side += (friends.seatFor(net.id, player.pos) - ride.side) * 0.1; // make room for a friend
  player.pos.x += Math.cos(seat.yaw) * ride.side; player.pos.z -= Math.sin(seat.yaw) * ride.side; player.prev.copy(player.pos);
  const v = down ? -14 : 14; player.vel.set(lift.d.x * v, 0, lift.d.z * v);
}

function updateHints(dt) {
  const near = !ride && !ragdoll && player.speed < 6 && canBoard(player.pos.x, player.pos.z);
  const course = !race && !ride && !ragdoll && courseAt(player.pos.x, player.pos.z);
  const stop = !busy() && stopAt(player.pos.x, player.pos.z);
  if (panel.open || renting) { hud.prompt(''); return; }
  const craft = vehicles.craft, offer = !race && vehicles.offer(), r = vehicles.rental;
  if (vehicles.driving && r?.left < 30 && r.left > 0 && profile.money >= KINDS[r.kind].price) hud.prompt(`V: produži za $${KINDS[r.kind].price}`);
  else if (offer) hud.prompt('E: ' + offer.text + (craft?.kind === 'heli' && vehicles.driving && !touch.on ? ' · Space: gore' : ''));
  else if (craft) hud.prompt('');
  else if (!invite && vehicles.stand) hud.prompt('E: najam vozila');
  else   hud.prompt(invite && !race ? `G: utrka ${invite.course.name} (${invite.nick}), za ${Math.max(0, Math.ceil(invite.at - clock.now()))} s` : course ? `E: utrka ${course.name}` : stop ? `E: ${stop.name}` : ride ? (player.riding ? '' : 'Sjedalica dolazi…') : near ? `E: ${near.lift.kind === 'gondola' ? 'gondola' : 'žičara'} ${near.lift.name}` : '');
  // A zone has to last a moment before it is announced, so edges do not flicker.
  const z = ride || (craft && above(player) > 25) ? null : zoneAt(player.pos.x, player.pos.z);
  if (z !== nextZone) { nextZone = z; zoneTime = 0; } else zoneTime += dt;
  if (z && z !== zone && zoneTime > 0.7) { zone = z; hud.zone(z); }
}
function setStyle(style) {
  if (player.style === style || player.mode === 'crash' || player.mode === 'air' || player.mode === 'drive') return;
  player.style = style; effects.last = null;
  profile.style = style; dress(); saveProfile(profile);
}

function handleEvents(landed) {
  for (const e of player.events.splice(0)) {
    if (settings.buzz && touch.on && e.type !== 'pop') buzz(e.type === 'crash' ? 90 : e.impact > 4 ? 18 : 0);
    if (e.type === 'pop') { sound.hit(0.25, 300); body.spend(3); }
    else if (e.type === 'bump' || e.type === 'thud') { chase.shake = Math.min(0.25, e.hard * 0.02); sound.hit(Math.min(1, e.hard * 0.08), 120); effects.burst(player.pos, player.vel, 16); if (e.type === 'bump' && e.hard > 6) { const lost = Math.min(body.hp - 1, Math.round(e.hard * 0.8)); body.hp -= lost; hud.message('UDARAC', `−${Math.round(lost)} HP`, 'warn'); } }
    else if (e.type === 'land') {
      const hard = clamp(e.impact / PHYS.crashImpact, 0, 1);
      rider.landDip = Math.max(rider.landDip, hard * 0.3); chase.shake = hard * 0.22;
      effects.burst(player.pos, player.vel, Math.round(12 + hard * 60)); sound.hit(0.3 + hard * 0.8);
      const trick = trickName(e.spin, e.flip, landed);
      if (trick || e.airTime > 0.9) hud.message(trick || 'SKOK', `${e.airTime.toFixed(1)} s · ${e.height.toFixed(1)} m${e.sloppy ? ' · nesiguran doskok' : ''}`, e.sloppy ? 'warn' : 'good');
    } else if (e.type === 'crash') {
      vehicles.drop(); stow(rider, false);
      ragdoll = new Ragdoll(rider.joints, player.vel, DT);
      rider.startCrash(player.vel);
      effects.burst(player.pos, player.vel, 90); sound.hit(1.3, 110); chase.shake = 0.3;
      const lost = body.hurt(e, extra.hold, HELMETS.includes(wear(profile, player.style).head));
      profile.stats.falls++;
      hud.message('PAD!', `${e.reason} · −${lost} HP`, 'bad');
    }
  }
}

function stepCrash(keys) {
  ragdoll.step(DT, gravity());
  const p = ragdoll.p.pelvis;
  player.vel.copy(p).sub(player.pos).divideScalar(DT);
  player.pos.copy(p);
  if (!ragdoll.settled && !(keys.jump && ragdoll.time > 1)) return;
  rider.endCrash(); ragdoll = null;
  player.placeAt(p.x, p.z);
  player.faceDownhill();
  player.jumpHeld = false;
  if (body.fainted) faint();
}
/** Out of health: wake up at the nearest hut for a small fee. */
function faint() {
  const far = (s) => Math.hypot(s.x - player.pos.x, s.z - player.pos.z), s = stops.filter((s) => s.kind !== 'shop').sort((a, b) => far(a) - far(b))[0], cost = Math.min(profile.money, FAINT_COST);
  quitRace();
  profile.money -= cost; body.hp = 60; body.stamina = Math.max(60, body.stamina);
  player.onFoot = true; player.placeAt(s.x, s.z); player.yaw = s.yaw; placed(); save();
  hud.message('ONESVIJESTIO SI SE', `budiš se kod: ${s.name}${cost ? ` · −$${cost}` : ''}`, 'bad');
}

// ---- Shops, huts and the bag
const panel = new Panel({
  profile, body, dress, save,
  ride(slot) { if (['ski', 'board'].includes(slot)) setStyle(slot); },
  toggled(open) { input.held.clear(); input.enabled = playing && !open; $('menu').hidden = playing || open; $('keys').hidden = true; if (open) document.exitPointerLock?.(); else if (playing) { chase.snap(player.yaw); input.lock(canvas); } else showWho(); },
  sound: () => sound.hit(0.5, 900),
  ate(d) { sipping = 2.6; profile.stats.meals++; tune(); save(); hud.message(d.name, d.bonus ? d.bonus.text : 'Dobar tek!', 'good'); },
});
const busy = () => race || ragdoll || ride || !(player.mode === 'ground' || player.mode === 'walk');
function goIn() {
  const s = !busy() && player.speed < 5 && stopAt(player.pos.x, player.pos.z);
  if (!s) return false;
  player.vel.set(0, 0, 0); player.yaw = s.yaw; panel.show(s.kind === 'shop' ? 'shop' : 'food', s);
  return true;
}
function openBag() {
  if (busy()) return;
  if (player.speed > 3) { hud.message('PRVO STANI', 'inventar otvaraš u mjestu'); return; }
  player.vel.set(0, 0, 0); panel.show('bag');
}

// ---- Map
const bigMap = new BigMap({
  guide, me: () => ({ x: player.pos.x, z: player.pos.z, yaw: player.yaw }), friends: () => friends.list.filter((f) => f.here).map((f) => ({ x: f.p.pos.x, z: f.p.pos.z, name: f.peer.nick })),
  marks: () => vehicles.marks(), noTaxi: (goal) => (race ? 'Ne tijekom utrke.' : vehicles.noTaxi(goal)), callTaxi: (goal) => (race ? 'Ne tijekom utrke.' : vehicles.call(goal)),
  toggled(open) { input.held.clear(); input.enabled = playing && !open; if (open) document.exitPointerLock?.(); else if (playing) input.lock(canvas); },
});

// ---- Vehicles
const vehicles = new Vehicles({
  player, profile, net, friends, guide, save, say: (t) => chat.add('', t), message: (...a) => hud.message(...a), busy: () => !!busy(),
  entered() { tricks.clear(player); effects.clearTracks(); chase.settle(); sound.hit(0.4, 260); },
  left(yaw) { stow(rider, false); rider.reset(); effects.clearTracks(); chase.snap(yaw); sound.hit(0.35, 300); },
});
let renting = false;
function showRent(open, mouse = true) {
  if (open === renting) return;
  renting = open; $('rent').hidden = !open; input.held.clear(); input.enabled = playing && !open; $('rentNote').textContent = '';
  if (!open) { if (mouse) input.lock(canvas); return; }
  document.exitPointerLock?.(); player.vel.set(0, 0, 0); $('rentMoney').textContent = 'Imaš $' + nice(profile.money);
  for (const b of document.querySelectorAll('[data-rent]')) { const k = KINDS[b.dataset.rent]; b.querySelector('span').textContent = `$${k.price} za ${k.time / 60} min · ${k.seats === 2 ? 'ti i još jedan' : 'ti i još troje'}`; }
  const r = vehicles.rental; $('rentBack').hidden = !r; if (r) $('rentBack').textContent = `Vrati ${r.kind === 'heli' ? 'helikopter' : 'sanjke'}, +$${refund(r)}`;
}
function rent(kind) { const no = vehicles.rent(kind, vehicles.stand); if (no) $('rentNote').textContent = no; else showRent(false); }
for (const b of document.querySelectorAll('[data-rent]')) b.addEventListener('click', () => rent(b.dataset.rent));
$('rentClose').addEventListener('click', () => showRent(false));
$('rentBack').addEventListener('click', () => { const back = vehicles.giveBack(); showRent(false); hud.message('VRAĆENO', `+$${back}`, 'good'); });
addEventListener('keydown', (e) => {
  if (!renting || e.repeat) return;
  const kind = { Digit1: 'sled', Digit2: 'heli' }[e.code];
  if (kind || e.code === 'Escape' || e.code === 'KeyE') { e.preventDefault(); e.stopImmediatePropagation(); if (kind) rent(kind); else showRent(false); }
}, true);
/** Drawing, snow and sound of everything with an engine. */
const wakes = new Map();
function drawVehicles(dt) {
  const list = vehicles.list(at), cam = chase.cam.position; let loud = null;
  garage.update(dt, list, cam);
  for (const o of list) {
    const d = o.pos.distanceTo(cam), w = wakes.get(o.key) || { last: o.pos.clone(), vel: new THREE.Vector3() }; wakes.set(o.key, w);
    if (dt > 0) w.vel.copy(o.pos).sub(w.last).divideScalar(dt); if (w.vel.length() > 80) w.vel.set(0, 0, 0); w.last.copy(o.pos);
    if (o.power && d < 160) effects.craft(dt, o, w.vel, w);
    const volume = o.power ? Math.min(1, (o.kind === 'sled' ? 9 : 24) / Math.max(1, d)) : 0;
    if (volume > (loud ? loud.volume : 0.02)) loud = { kind: o.kind, power: o.kind === 'sled' ? clamp(w.vel.length() / 33 * 0.75 + (o.key === 'me' ? o.power * 0.25 : 0.1), 0, 1) : o.power, volume };
  }
  for (const k of wakes.keys()) if (!list.some((o) => o.key === k)) wakes.delete(k);
  sound.engine(playing ? loud : null);
}

// ---- Points
function trickEvents() {
  for (const e of tricks.events.splice(0)) {
    if (e.type === 'lost') { if (e.points > 50) hud.comboEnd('0', 'Combo izgubljen', 'on bad'); continue; }
    const best = records.combo(e.points), text = e.names.slice(-5).join(' + ') || 'Skok';
    const pay = comboPay(e.points); pay.money = Math.round(pay.money * (body.bonus?.pay || 1)); profile.stats.combos++; gain(pay);
    hud.comboEnd(`+${nice(e.points)}${pay.money ? `  $${nice(pay.money)}` : ''}`, best && e.points > 500 ? text + ' · REKORD' : text, 'on good');
    if (best) net.tell({ k: 'best', best: records.mine });
    if (e.points >= 3000) sound.hit(0.4, 900);
  }
}

// ---- Races
const mySlot = () => [net.id, ...net.list.map((p) => p.id)].sort().indexOf(net.id);
function enterRace(course, start) {
  const s = gridSpot(course, net.list.length ? mySlot() : 0);
  if (player.onFoot) player.onFoot = false;
  player.placeAt(s.x, s.z); player.yaw = s.yaw; placed();
  race = new Race(course, start); invite = null; results = []; racers = new Map(); showBoard(false);
  net.tell({ k: 'in', c: course.id, at: start });
}
/** E on a start marker. With others around they get time to join. */
function startHere() {
  if (race || ragdoll || ride || player.speed > 8) return false;
  const course = courseAt(player.pos.x, player.pos.z);
  if (!course) return false;
  const start = Math.round((clock.now() + (net.list.length ? 12 : 3.5)) * 100) / 100;
  net.tell({ k: 'go', c: course.id, at: start });
  enterRace(course, start);
  return true;
}
function joinRace() { if (invite && !ragdoll && !ride && !race) enterRace(invite.course, invite.at); }
function quitRace(note) {
  if (!race) return;
  settle();
  if (!race.done) { net.tell({ k: 'out' }); if (note) hud.message('UTRKA PREKINUTA', note); }
  race = null; racers.clear();
}
/** Extra pay for everyone who finished behind you, once the race is over. */
function settle() {
  if (!race.done || race.settled) return;
  race.settled = true;
  const n = Math.min(8, results.filter((r) => r[1] > race.mine).length);
  if (n) { gain({ money: n * BEATEN_PAY, xp: n * 60 }); chat.add('', `Nagrada za plasman: +$${n * BEATEN_PAY}`); }
}
function hearEvent(p, m) {
  if (m.k === 'best') { records.meet(p.nick, m.best); return; }
  if (m.k === 'out') { racers.delete(p.id); return; }
  if (m.k === 'park') { vehicles.hear(friends.all.get(p.id), m); return; }
  const course = typeof m.c === 'string' && Object.hasOwn(courseById, m.c) ? courseById[m.c] : null;
  if (!course || !Number.isFinite(m.at)) return;
  const wait = m.at - clock.now(), same = race && race.course === course && Math.abs(race.at - m.at) < 0.02;
  if (m.k === 'go' && !race && wait > 1 && wait < 15) { invite = { course, at: m.at, nick: p.nick }; sound.hit(0.4, 800); chat.add('', `${p.nick} kreće utrku ${course.name}`); }
  else if (m.k === 'in' && same && !racers.has(p.id)) { racers.set(p.id, p.nick); net.tell({ k: 'in', c: course.id, at: race.at }, p); } // so both know
  else if (m.k === 'done' && same && Number.isFinite(m.t) && m.t >= course.least && m.t < 3600) { racers.delete(p.id); results.push([p.nick, m.t]); if (race.done) showResults(); }
}
function raceEvents() {
  for (const e of race.events.splice(0)) {
    if (e.type === 'gate') sound.hit(0.18, 1200);
    else if (e.type === 'miss') { sound.hit(0.4, 160); hud.message('PROMAŠENA VRATA', `+${PENALTY} s`, 'bad'); }
    else {
      const t = Math.round(race.total * 100) / 100, best = records.finish(race.course.id, t), m = medal(race.course, t);
      const pay = racePay(race.course, m, best); race.mine = t; profile.stats.races++; if (m) profile.stats.medals++; gain(pay);
      results.push([profile.nick, t]);
      net.tell({ k: 'done', c: race.course.id, at: race.at, t }); if (best) net.tell({ k: 'best', best: records.mine });
      hud.message(clockText(t), [`+$${pay.money}`, m && 'MEDALJA: ' + m, best && 'osobni rekord', race.missed && `promašena vrata: ${race.missed}`].filter(Boolean).join(' · ') || 'CILJ', m || best ? 'good' : '');
      sound.hit(0.8, 700); race.over = 9; showResults();
    }
  }
}
function showResults() {
  if (results.length < 2 && !racers.size) return;
  results.sort((a, b) => a[1] - b[1]);
  $('raceInfo').textContent = [race.course.name, ...results.map(([n, t], i) => `${i + 1}. ${n}  ${clockText(t)}`)].join('\n');
}
let lamp = 0, saveTime = 6;
function updateRace(dt) {
  if (invite && clock.now() > invite.at - 0.8) invite = null;
  raceView.update(dt, race, chase.cam.position);
  $('raceInfo').hidden = !race;
  if (!race) return;
  if (race.done) { if (results.length < 2) $('raceInfo').textContent = `${race.course.name}\n${clockText(race.total)}`; if ((race.over -= dt) <= 0 && !racers.size || race.over < -40) { settle(); race = null; } return; }
  const left = race.at - clock.now();
  if (!race.started) {
    const n = Math.ceil(left);
    if (left <= 0) { race.started = true; lamp = 0; hud.message('KRENI!', race.course.name, 'good'); sound.hit(0.9, 1000); }
    else if (n !== lamp) { lamp = n; hud.message(n > 3 ? `START ZA ${n}` : String(n), n > 3 ? 'ekipa se skuplja' : race.course.name); if (n <= 3) sound.hit(0.5, 500); }
  }
  const ahead = friends.list.filter((f) => racers.has(f.peer.id) && f.here && race.course.run.v(f.p.pos.x, f.p.pos.z) > race.course.run.v(player.pos.x, player.pos.z)).length + results.length, all = racers.size + results.length + 1;
  hud.show('raceInfo', [race.course.name, clockText(race.total), `vrata ${race.next} / ${race.course.gates.length}`, all > 1 && `mjesto ${ahead + 1} / ${all}`, !touch.on && 'X odustani'].filter(Boolean).join('\n'));
}

/** Tab: best times and combos of everyone met. */
function showBoard(open) {
  $('board').hidden = !open;
  if (!open) return;
  $('boardPlayers').replaceChildren(playersTable(people()));
  const rows = $('boardRows'); rows.replaceChildren();
  for (const c of [...courses, { id: 'combo', name: 'NAJBOLJI COMBO' }]) {
    const list = records.board(c.id, profile.nick), text = (v) => (c.id === 'combo' ? nice(v) : clockText(v)), mine = list.find((r) => r[2]);
    const row = document.createElement('tr'), cells = [c.name, mine ? text(mine[1]) + (c.medals && medal(c, mine[1]) ? ' · ' + medal(c, mine[1]) : '') : '–', ...[0, 1, 2].map((i) => (list[i] ? `${list[i][0]} ${text(list[i][1])}` : ''))];
    cells.forEach((t, i) => { const td = document.createElement(i ? 'td' : 'th'); td.textContent = t; if (i > 1 && list[i - 2]?.[2]) td.className = 'me'; row.append(td); });
    rows.append(row);
  }
}

function step(keys) {
  if (race && !race.started && !race.done) return; // waiting for the green light
  if (ragdoll) { player.prev.copy(player.pos); stepCrash(keys); return; }
  if (vehicles.craft) {
    vehicles.step(DT, keys);
    if (vehicles.driving && player.craft.kind === 'sled' && !player.craft.air) { const v = player.vel.clone(), hit = crowd.collide(player); if (hit) { player.vel.copy(v).multiplyScalar(0.6); sound.hit(0.6, 200); } }
    tricks.step(DT, player); handleEvents([]);
    return;
  }
  // No input while standing up, so nobody slides off lying down.
  player.step(DT, rider.blend < 1 ? { steer: 0, fwd: false, back: true, jump: false } : tricks.input(player, keys));
  const hit = crowd.collide(player);
  if (hit) player.crash('Sudar sa skijašem');
  const mate = friends.collide(player);
  if (mate) player.crash(`Sudar: ${mate}`);
  const landed = Object.keys(tricks.grabs).filter((g) => +g !== player.grab && tricks.grabs[g] > 0.15).map((g) => GRABS[player.style][g]);
  tricks.step(DT, player);
  handleEvents(landed);
  if (race) { race.step(DT, player); raceEvents(); }
}

function frame(dt) {
  if (paused && !net.online) { frozen += dt; sound.update(QUIET); sound.engine(null); atmosphere.update(0, clock.now(), at, chase.cam.position, effects); renderer.render(scene, chase.cam); return; }
  if (playing) {
    acc += dt;
    const keys = panel.open || paused || bigMap.open || renting || (vehicles.craft && chat.open) ? { steer: 0, fwd: false, back: !player.onFoot && !vehicles.craft?.air, jump: false } : input.read();
    if (player.onFoot && body.stamina < 1) keys.run = false;
    keys.camYaw = chase.yaw + chase.offYaw;
    if (ride) updateRide();
    vehicles.update(dt);
    while (acc >= DT) { step(keys); acc -= DT; }
    at.lerpVectors(player.prev, player.pos, acc / DT);
  } else at.copy(player.pos);

  if (ragdoll) rider.animateCrash(dt, ragdoll, gravity());
  else if (vehicles.craft) drawSeated(rider, dt, player, at, gravity());
  else { stow(rider, false); rider.animate(dt, player, at, gravity()); }
  effects.update(dt, player, at);
  const posing = !playing || panel.showroom;
  if (!posing) chase.update(dt, at, ragdoll ? still : player.vel, player.yaw, ragdoll ? 'crash' : vehicles.craft ? (vehicles.craft.kind === 'sled' ? 'sled' : 'heli') : player.mode === 'walk' || player.mode === 'lift' ? player.mode : 'ride');
  else {
    menuTime += dt;
    const shop = panel.open, head = editor.close || (shop && ['helmet', 'goggles'].includes(panel.tab));
    const a = player.yaw + (shop ? 2.9 + panel.turn : editor.open ? 2.9 + editor.turn : 2.75 + Math.sin(menuTime * 0.25) * 0.35), feet = shop && panel.tab === 'boots';
    portrait.far += ((head ? 1.7 : feet ? 2 : shop || editor.open ? 3.7 : 4.1) - portrait.far) * (1 - Math.exp(-7 * dt)); portrait.height += ((head ? 1.66 : feet ? 0.35 : 1) - portrait.height) * (1 - Math.exp(-7 * dt));
    // In the middle of whatever the open window leaves free.
    const edge = (shop ? $('panel') : pages.now ? $('menuBody') : $('choice')).getBoundingClientRect().right / innerWidth;
    portrait.side += ((edge > 0.85 ? 0 : edge) - portrait.side) * (1 - Math.exp(-7 * dt));
    chase.pose(at, a, portrait.far, portrait.height, portrait.side);
  }
  atmosphere.hold(!playing ? (editor.open || panel.open ? 10.5 : 18.3) : panel.showroom && (atmosphere.state?.night > 0.3 || atmosphere.pose != null) ? 10.5 : null);
  crowd.update(dt, player);
  chase.cam.updateMatrixWorld(); chase.cam.getWorldDirection(forward);
  crowd.draw(dt, chase.cam.position, forward);
  bubbles.forEach((b, i) => { const s = crowd.shouts[i]; if (s) { b.set(s.text, 'say'); b.at(s.x, s.y, s.z, chase.cam.position); } else b.hide(); });
  if (!playing && profile.nick && !pages.now && !panel.open) { nameTag.set(profile.nick); nameTag.at(at.x, rider.joints.head.y + 0.25, at.z, chase.cam.position); } else nameTag.hide();
  updateOnline(dt, performance.now()); drawVehicles(dt);
  trickEvents(); updateRace(dt);
  stopView.update(dt, chase.cam.position, playing && !race);
  if (playing) {
    player.sip = (sipping -= dt) > 0;
    body.step(dt, player, { running: input.held.has('ShiftLeft') || input.held.has('ShiftRight'), safe: stops.some((s) => s.kind !== 'shop' && Math.hypot(s.x - player.pos.x, s.z - player.pos.z) < 25) });
    tune();
    if ((saveTime -= dt) < 0) { saveTime = 6; save(); }
  }
  hud.life(body, profile, levelOf(profile.xp));
  hud.tricks(dt, tricks, player);
  places.update(chase.cam.position);
  if (playing) updateHints(dt);
  atmosphere.update(dt, clock.now(), at, chase.cam.position, effects);
  scenery.follow(at, chase.cam.position);
  if (playing) {
    radar.update(dt, at, chase.yaw + chase.offYaw, player.yaw, player.speed, friends.list.filter((f) => f.here).map((f) => f.p.pos), race && !race.done ? race.gate : null, guide, vehicles.marks());
    if (guide.update(dt, player.pos, { riding: !!ride || vehicles.craft?.kind === 'taxi', hidden: !!race || (!!vehicles.craft && above(player) > 6) }) === 'there') { hud.message('STIGAO SI', 'cilj s karte', 'good'); sound.hit(0.5, 900); }
    hud.show('goal', race ? '' : guide.text(player.pos));
    radio.update(clock.now()); hud.show('clock', `${hourText(atmosphere.hour)} · ${weatherText(atmosphere.weather.kind, atmosphere.hour)}`);
  }
  touch.update(player, input.enabled && $('tune').hidden && $('board').hidden, !!ride || (!!vehicles.craft && !vehicles.driving));
  sound.update(player, playing ? atmosphere.weather.snow : 0); hud.update(dt, player, vehicles.text());
  renderer.render(scene, chase.cam);
}

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  chase.cam.aspect = innerWidth / innerHeight; chase.cam.updateProjectionMatrix();
}
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 350)); // some phones report the new size late
toTop(true); scenery.ground.fill(player.pos.x, player.pos.z);

const editor = new Editor(profile, () => { dress(); saveProfile(profile); showWho(); });
dress();
accountPanel(accounts, store.name, save);

// ---- Menus
buildSettings(applySettings, () => { if (paused) pause(false, false); $('tune').hidden = false; document.exitPointerLock?.(); });
$('controls').append(controlsList(touch.on)); $('keys').append(controlsList(touch.on));
touch.set(light); setupInstall();
const shared = { settings: $('settings'), controls: $('controls') };
const pages = new Pages($('menuNav'), $('menuBody'), { editor: $('editor'), online: $('online'), account: $('account'), install: $('install'), ...shared }, (name) => { editor.show(name === 'editor'); showWho(); });
const pausePages = new Pages($('pauseNav'), $('pauseBody'), { players: $('playersPage'), ...shared }, (name) => { if (name === 'players') $('playersPage').replaceChildren(playersTable(people(true))); });
function applySettings() {
  sound.level(settings.sound, settings.music); $('radar').hidden = !settings.radar; $('players').hidden = !settings.names;
  scenery.sun.castShadow = settings.quality !== 'low'; crowd.fine = settings.quality === 'low' ? [14, 6] : light && settings.quality === 'auto' ? [22, 14] : [34, 38];
  renderer.setPixelRatio(FULL * (settings.quality === 'low' ? 0.6 : 1)); resize();
}
function showWho() {
  const p = progress(profile);
  $('whoNick').textContent = profile.nick; $('whoLevel').textContent = 'razina ' + p.level; $('whoMoney').textContent = '$' + nice(profile.money); $('whoBar').style.width = Math.round(p.part * 100) + '%';
  $('who').title = `Još ${nice(p.left)} XP do razine ${p.level + 1}`;
  for (const b of document.querySelectorAll('[data-style]')) b.setAttribute('aria-pressed', String(b.dataset.style === player.style));
}
/** Everybody in the room. jump: with buttons to go there. */
function people(jump) {
  const ride = { ski: 'skije', board: 'snowboard' };
  return [{ nick: profile.nick + ' (ti)', level: levelOf(profile.xp), style: ride[player.style], where: zone?.name || '', me: true },
    ...friends.list.map((f) => ({ nick: f.peer.nick, level: f.peer.level, style: ride[f.p.style], where: !f.here ? 'u izborniku' : (f.p.mode === 'lift' ? 'na žičari, ' : f.p.craft ? 'u vozilu, ' : racers.has(f.peer.id) ? 'u utrci, ' : '') + Math.round(f.p.pos.distanceTo(player.pos)) + ' m', go: jump && f.here ? () => { pause(false); joinFriend(f); } : null }))];
}
/** Alone the mountain stops; with others only you do. */
function pause(open, mouse = true) { // mouse: take it back when play goes on
  if (open === paused || (open && (!playing || panel.open || chat.open || bigMap.open || renting))) return;
  paused = open; input.held.clear(); input.enabled = playing && !open; $('pause').hidden = !open; $('hud').classList.toggle('dim', open);
  if (open) { document.exitPointerLock?.(); $('pauseNote').textContent = net.online ? 'Planina ide dalje i bez tebe.' : 'Planina te čeka.'; $('pauseQuit').hidden = !race || race.done; pausePages.show(''); if (!touch.on) $('goOn').focus({ preventScroll: true }); } else if (mouse) input.lock(canvas);
  if (!open && touch.on && playing) { takeScreen(); sound.rest(false); }
}
$('menuBack').addEventListener('click', () => pages.show(''));
$('goOn').addEventListener('click', () => pause(false));
$('pauseBag').addEventListener('click', () => { pause(false, false); openBag(); });
$('pauseQuit').addEventListener('click', () => { pause(false); quitRace('Odustao si.'); });
$('pauseBoard').addEventListener('click', () => { pause(false); showBoard(true); });
$('pauseRun').addEventListener('click', () => { pause(false); if (race && !race.started) return; player.backToRun(); placed(); });
$('pauseTop').addEventListener('click', () => { pause(false); toTop(); });
$('pauseMap').addEventListener('click', () => { pause(false, false); bigMap.show(true); });
$('toMenu').addEventListener('click', leaveMountain);
$('menuBag').addEventListener('click', () => { pages.show(''); panel.show('bag'); });
addEventListener('keydown', (e) => { if (e.code === 'Escape' && paused && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); pause(false); } }, true);
// The browser takes Esc for itself while it holds the mouse; losing the mouse is the sign.
let held = false;
document.addEventListener('pointerlockchange', () => { const now = !!document.pointerLockElement; if (held && !now && $('tune').hidden) pause(true); held = now; });
// A phone: leaving the whole screen or the app is a pause too.
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && touch.on) pause(true); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (!accounts.leaving) save(); if (touch.on) { pause(true); sound.rest(true); } }
  else if (touch.on && playing) { keepAwake(); sound.rest(false); }
});
function leaveMountain() {
  letSleep();
  pause(false, false); document.exitPointerLock?.(); quitRace(); showRent(false, false); vehicles.giveBack(); if (vehicles.craft) vehicles.out(); vehicles.taxi = null; vehicles.wait = 0; save(); showBoard(false); $('tune').hidden = $('keys').hidden = true;
  playing = input.enabled = false; radio.tune(-1); net.disconnect(); bigMap.show(false); guide.set(null); toTop(true); hud.prompt('');
  $('hud').hidden = true; $('menu').hidden = false; pages.show(''); showWho();
}

$('pin').value = profile.pin;
const ROOMS = {
  public: ['javna', 'Svi koji uđu u igru su na istoj planini. PIN ne treba.'],
  private: ['ekipa', 'Vide se samo igrači koji upišu isti PIN.'],
  solo: ['sam', 'Bez drugih igrača i bez spajanja na internet.'],
};
function showRoom() {
  const [name, note] = ROOMS[profile.room];
  $('onlineToggle').textContent = 'Soba: ' + name; $('roomNote').textContent = note;
  $('pinRow').hidden = profile.room !== 'private'; $('ipNote').hidden = profile.room === 'solo'; $('netStatus').textContent = '';
  for (const b of document.querySelectorAll('[data-room]')) b.setAttribute('aria-pressed', String(b.dataset.room === profile.room));
}
for (const b of document.querySelectorAll('[data-room]')) b.addEventListener('click', () => { profile.room = b.dataset.room; saveProfile(profile); showRoom(); if (profile.room === 'private') $('pin').focus(); });
showRoom();
/** Joins the chosen room. False when a private one still needs its PIN. */
function enterRoom() {
  if (profile.room === 'solo') return true;
  let pin = '';
  if (profile.room === 'private') {
    pin = $('pin').value.trim();
    if (pin.length < 4) { pages.show('online'); $('netStatus').textContent = 'PIN mora imati bar 4 znaka.'; $('netStatus').className = 'bad'; $('pin').focus(); return false; }
    profile.pin = pin;
  }
  frozen = 0; saveProfile(profile); net.connect(pin, me());
  return true;
}
addEventListener('pagehide', () => { if (!accounts.leaving) { vehicles.giveBack(); save(); } if (net.online) net.disconnect(); });

/** Back to where you stopped last time, when it is still a sensible place to stand. */
function resume() {
  if (!profile.pos) return;
  const [x, z] = profile.pos, y = getTerrainHeight(x, z);
  if (Math.hypot(x - player.pos.x, z - player.pos.z) < 40 || Math.abs(x) > WORLD.halfW - 15 || z < WORLD.backZ || z > WORLD.maxZ - 15 || contact(x, y, z, 0.5) || featureAt(x, z)) return;
  player.placeAt(x, z); player.faceDownhill(); placed();
  hud.message('TU SI STAO', touch.on ? 'na vrh te vraća pauza' : 'Enter te vraća na vrh');
}

resize();
for (const b of document.querySelectorAll('[data-style]')) b.addEventListener('click', () => { setStyle(b.dataset.style); showWho(); });
$('play').addEventListener('click', () => {
  if (!enterRoom()) return;
  $('play').blur(); sound.start(); sound.level(settings.sound, settings.music); pages.show('');
  if (profile.room !== 'solo') chat.add('', profile.room === 'public' ? 'Javna planina: svi koji uđu su ovdje.' : 'Privatna soba tvoje ekipe.');
  chat.add('', touch.on ? 'Lijevi palac vozi, desni skače. Kontrole su u pauzi.' : 'H pokazuje kontrole, Esc je pauza.');
  if (touch.on) takeScreen();
  $('menu').hidden = true; $('hud').hidden = false;
  playing = input.enabled = true; radio.tune(profile.radio); toTop(true); resume(); input.lock(canvas);
});
showWho();
$('loading').hidden = true; $('choice').hidden = false;

// Lower the resolution a notch when the machine cannot keep up, raise it when there is room.
let slow = 0, quick = 0, wait = 0;
function adaptResolution(ms) {
  if (settings.quality !== 'auto') return;
  if (ms > 60 || document.hidden) return; // hiccup or background tab, not a slow machine
  if ((wait -= ms) > 0) return;
  slow = ms > 20 ? slow + 1 : Math.max(0, slow - 1);
  quick = ms < 17.5 ? quick + 1 : 0;
  const now = renderer.getPixelRatio();
  let next = now;
  if (slow > 45 && now <= FULL * 0.56 && light && scenery.sun.castShadow) { scenery.sun.castShadow = false; crowd.fine = [14, 6]; } // the last thing to give up
  if (slow > 45) next = Math.max(FULL * 0.55, now * 0.85);
  else if (quick > 900) next = Math.min(FULL, now / 0.85);
  else return;
  slow = quick = 0; wait = 1500;
  if (next !== now) { renderer.setPixelRatio(next); resize(); }
}

let last = performance.now();
renderer.setAnimationLoop((now) => { adaptResolution(now - last); frame(Math.min(0.1, Math.max(0, (now - last) / 1000))); last = now; });

// Used by automated checks: advance the game without waiting for real time.
applySettings();
window.skiGame = { friends, net, vehicles, garage, touch, guide, bigMap, scenery, toTop, placed, THREE, pause, pages, pausePages, settings, get paused() { return paused; },  atmosphere, radar, radio,  panel, body, accounts, goIn, openBag, gain,  tricks, records, get race() { return race; }, get invite() { return invite; }, net, friends, chat, crowd, scene, profile, editor, player, rider, chase, input, renderer, frame, clock, boardLift, toggleGear, get ride() { return ride; }, get ragdoll() { return ragdoll; } };
