import './lang.js'; // first: boards are drawn while the rest loads
import * as THREE from '../vendor/three.module.js';
import { clamp, areas, zoneAt, getTerrainHeight, surfaceHeight, surfaceNormal, contact, featureAt, areaAt, stripAt, WORLD } from './world.js';
import { Missions, RivalShow, givers } from './missions.js';
import { STEPS } from './missionsave.js';
import { MissionView } from './missionview.js';
import { prepare } from './route.js';
import { SIT, canBoard, clock, onSeat, liftWord } from './lifts.js';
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
import { KIND } from './special.js';
import { Race, RaceView, neonGate, courses, courseById, gridSpot, medal, clockText, PENALTY } from './races.js';
import { MassRace, massCourses, massPay, playerSpot, Tracker, FIELD, PLAYERS, GEAR } from './mass.js';
import { BotPack, equip, clash } from './bots.js';
import { Events } from './events.js';
import { EventView } from './eventview.js';
import { Duels, LEAGUES, MODES } from './duel.js';
import { Tag, TAG } from './tag.js';
import { Hide, HIDE } from './hide.js';
import { HideView } from './hideview.js';
import { TEAMS, TeamGames } from './teamgame.js';
import { Hockey } from './hockey.js';
import { Biathlon } from './biathlon.js';
import { BOARDS, Relay } from './relayrace.js';
import { RINGS } from './lakepark.js';
import { BOBS, Bob, SHEDS, bobCourses } from './bob.js';
import { bobCode, looksOf } from './bobsave.js';
import { JUMP as BOB_JUMP } from './bobtrack.js';
import { BobView } from './bobview.js';
import { TeamView } from './teamview.js';
import { Flight } from './flight.js';
import { FlyView } from './flyview.js';
import { Fun } from './fun.js';
import { FunView, Wheel, showAim, splash } from './funview.js';
import { Career } from './career.js';
import { CareerPage } from './careerpage.js';
import { Records } from './records.js';
import { Crew, byText, valueText } from './crew.js';
import { Clubs } from './clubs.js';
import { ClubView } from './clubview.js';
import { GhostTape, GhostView, gapText } from './ghost.js';
import { Tape } from './replay.js';
import { Studio } from './studio.js';
import { Crowd } from './crowd.js';
import { Label } from './labels.js';
import { Editor } from './editor.js';
import { loadProfile, saveProfile } from './profile.js';
import { wear, bonuses, earn, comboPay, racePay, levelOf, BEATEN_PAY, FAINT_COST, FOOD } from './economy.js';
import { Body } from './body.js';
import { Accounts } from './account.js';
import { signIn, accountPanel } from './login.js';
import { Panel, progress } from './panel.js';
import { Pages, buildSettings, controlsList, playersTable, settings } from './menus.js';
import { Cloud, Sync } from './cloud.js';
import { SHEET } from './sheetlink.js';
import { loadLogos } from './brands.js';
import { HELMETS } from './figure.js';
import { StopView } from './stops.js';
import { Interior } from './interior.js';
import { DEEP, isDeep, spotAt, keepInside } from './rooms.js';
import { Atmosphere } from './atmosphere.js';
import { Post } from './post.js';
import { setFine } from './surfaces.js';
import { keepShadows, skipHidden, join } from './fast.js';
import { lean } from './sculpt.js';
import { hourText, secondsTo, weatherText, WEATHER } from './sky.js';
import { Radar } from './radar.js';
import { AIR, Avalanches, dangerAt, hearUnder } from './avalanche.js';
import { AvaView } from './avaview.js';
import { AIRBAGS } from './catalog.js';
import { Guide, BigMap, places as marked } from './map.js';
import { KINDS, refund, above } from './craft.js';
import { Vehicles } from './vehicles.js';
import { helpAt } from './firstaid.js';
import { Homes, plotAt, plotOf } from './homes.js';
import { HomeView } from './homeview.js';
import { HomeDoor } from './homepanel.js';
import { buyHome, moveHome } from './homesave.js';
import { Pubs, pubAt, pubPlotOf } from './pubs.js';
import { PubView } from './pubview.js';
import { Bar } from './pubbar.js';
import { MESS, buyPub, movePub, tidy } from './pubsave.js';
import { ParkRun, Parks, endNear, stripNear, stripOf } from './parks.js';
import { ParkView } from './parkview.js';
import { Secrets, bells, caveAt, caves } from './secrets.js';
import { DogWork, Hound, hearOrder } from './dog.js';
import { DogView } from './dogview.js';
import { Winter } from './winter.js';
import { WinterFolk } from './winterfolk.js';
import { WinterView } from './winterview.js';
import { SecretView } from './secretview.js';
import { Wildlife } from './wildlife.js';
import { WildView } from './wildview.js';
import { Album, Photo } from './photo.js';
import { KINDS as ANIMALS, kindOf as animalOf, starsOf } from './wildsave.js';
import { THEMES } from './caves.js';
import { medalsOf, shelf, CUPS } from './trophies.js';
import { Rescue, HELI_LEVEL, hearRescue } from './rescue.js';
import { RescueView } from './rescueview.js';
import { Groom } from './groom.js';
import { GroomView, lampOf } from './groomview.js';
import { Legs, promille, stageOf, swayOf } from './drink.js';
import { Garage, drawSeated, drawRide, stow } from './garage.js';
import { Radio, STATIONS } from './radio.js';
import { stops, stopAt } from './places.js';
import { numberOf, Net } from './net.js';
import { Friends, tagged } from './friends.js';
import { Chat } from './chat.js';
import { Touch, phone, takeScreen, letSleep, keepAwake, buzz } from './touch.js';
import { setupInstall } from './install.js';

const DT = 1 / 120;
const $ = (id) => document.getElementById(id);
loadTune();

const accounts = new Accounts(undefined, undefined, undefined, new Cloud(SHEET));
loadLogos();
await signIn(accounts);
const store = accounts.store();
await new Promise((r) => setTimeout(r, 30)); // let the page show before the mountain is built

const canvas = $('view');
// Edges are smoothed in post.js; the page itself only does it for phones and slow machines, where the picture goes straight to the screen.
const WEAK = 'skigame-weak', weak = (() => { try { return Date.now() - Number(localStorage.getItem(WEAK)) < 864e5; } /* asked anew every day */ catch { return false; } })();
const direct = settings.quality === 'low' || (settings.quality === 'auto' && (phone() || weak));
const renderer = new THREE.WebGLRenderer({ canvas, antialias: direct, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.NeutralToneMapping;
const post = new Post(renderer);
const scene = new THREE.Scene();
const scenery = buildScenery(scene), places = buildPlaces(scene), shadows = keepShadows(renderer, scenery.sun); skipHidden(scene); join(scene);
const profile = loadProfile(store), body = new Body(profile);
const player = new Player(profile.style), rider = new Rider(scene), effects = new Effects(scene), chase = new ChaseCamera(), sound = new Sound(), hud = new Hud();
const crowd = new Crowd(scene), forward = new THREE.Vector3();
// Nicknames belong to real players only; your own shows in the menu.
const nameTag = new Label(scene), bubbles = [0, 1, 2].map(() => new Label(scene));

const tricks = new Tricks(), records = new Records(store.records), allCourses = [...courses, ...massCourses], raceView = new RaceView(scene, allCourses), duelGate = neonGate(), eventView = new EventView(scene, effects);
const courseAt = (x, z) => allCourses.find((c) => Math.hypot(x - c.marker.x, z - c.marker.z) < 4) || null;
let race = null, invite = null, racers = new Map(), results = [];
let pack = null, crew = new Set(), chasers = new Map(); // mass race: bots, everybody who started, and how far the real ones are
const FULL = Math.min(devicePixelRatio, 1.5), portrait = { far: 4.1, height: 1, side: 0.36 };
let playing = false, paused = false, ragdoll = null, acc = 0, menuTime = 0, ride = null, zone = null, nextZone = null, zoneTime = 0;
const stopView = new StopView(scene), atmosphere = new Atmosphere(scene, scenery), radar = new Radar($('radar')), radio = new Radio(sound);
radio.tune(profile.radio);
atmosphere.renderer = renderer;
const guide = new Guide(scene), garage = new Garage(scene);
let sipping = 0, extra = null; const legs = new Legs();

/** Puts on what the profile says, on screen, in the physics and for the others. trial: gear being looked at in a shop. */
function dress(trial) { // new clothes start a new tape by themselves, see film()
  const style = trial?.ski ? 'ski' : trial?.board ? 'board' : player.style;
  rider.dress(style, { ...wear(profile, style, trial ? { ...profile.gear, ...trial } : profile.gear), ...suit });
  flyView.ready(rider.look); if (!trial) { tune(); net.update(me()); }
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
  if (level) { net.update(me()); chat.add('', `Nova razina: ${level}, +${level * 50} €`); hud.message('RAZINA ' + level, `+${level * 50} € · pogledaj što ima novo u dućanu`, 'good'); sound.hit(0.8, 900); }
}
const QUIET = { speed: 0, mode: 'walk', yawRate: 0, skid: 0 };
const at = new THREE.Vector3(), still = new THREE.Vector3();
const gravity = () => PHYS.gravity * TUNE.gravity;

const look = (dx, dy) => photo.up ? photo.turn(dx * settings.mouse, dy * settings.mouse) : wheel.open ? wheel.move(dx, dy) : teams.game?.look?.(dx * settings.mouse, dy * settings.mouse) || chase.mouse(dx * settings.mouse, dy * settings.mouse);
const input = new Input(canvas, { onMouse: look, onKey, onClick(button) { if (photo.up) { if (button === 0) shoot(); else photo.show(false); return true; } if (wheel.open) { if (button === 0) wheel.click(); else wheel.show(false); return true; } if (button === 2) { onKey('KeyC'); return true; } return false; } });
function onKey(code) {
    if (code === 'Tab') showBoard($('board').hidden);
    else if (code === 'Escape') pause(true);
    else if (hide.on && code === 'KeyE') hide.act();
    else if (hide.on && code === 'KeyQ') hide.whistleNow();
    else if (hide.on && (['Digit1', 'Digit2', 'Digit3', 'Digit4', 'KeyF', 'KeyI', 'KeyV', 'KeyJ', 'KeyB', 'KeyY', 'KeyZ', 'Enter'].includes(code) || (code === 'KeyC' && hide.mask))) hud.message('NE TIJEKOM SKRIVAČA', 'X je izlaz iz njega', 'warn');
    else if (photo.up && !['KeyT', 'KeyM', 'KeyR', 'KeyK'].includes(code)) { if (code === 'Enter') shoot(); else if (['Digit4', 'KeyF', 'KeyX'].includes(code)) photo.show(false); return; }
    else if (code === 'Digit4') { if (!wheel.open) photo.show(true, player.onFoot ? chase.yaw + chase.offYaw : player.yaw); }
    else if (code === 'KeyH') $('keys').hidden = !$('keys').hidden;
    else if (code === 'KeyE' && ava.hint && ava.act()) { /* airbag or shovel */ }
    else if (ava.caught && !['KeyT', 'KeyM', 'KeyR', 'KeyK'].includes(code)) return; // the snow has me
    else if (code === 'KeyG') joinRace();
    else if (code === 'KeyX') { if (rescue.duty) rescue.end(); else if (groom.duty) groom.end(); else if (missions.job) missions.quit(); else if (race) quitRace('Utrka prekinuta.'); else if (match.on) match.leave('odustao si'); else events.leave(); }
    else if (code === 'KeyC') { if (!teams.on && !player.airborne && !vehicles.craft && !ragdoll && !flight.on) wheel.show(!wheel.open); }
    else if (code === 'KeyQ') { if (player.inside) fun.raise(); }
    else if (code === 'KeyL') openCareer();
    else if (code === 'KeyU') openStudio();
    else if (race && !race.started && !race.done && code !== 'KeyT' && code !== 'KeyM') return; // on the start line
    else if (code === 'Enter' && !teams.on) toTop();
    else if ((events.holding || match.holding) && code !== 'KeyT' && code !== 'KeyM') return;
    else if (match.on && ['KeyE', 'KeyF', 'KeyI', 'KeyV', 'KeyJ', ...(teams.on ? ['KeyB', 'Enter', 'KeyC'] : [])].includes(code)) hud.message(teams.on ? 'NE TIJEKOM IGRE' : tag.on ? 'NE TIJEKOM LOVICA' : 'NE TIJEKOM DVOBOJA', 'X je izlaz iz njega', 'warn');
    else if (code === 'KeyB') backOnTrack();
    else if (code === 'KeyF' && (flight.on || flight.canJump)) { if (flight.on) flight.stow(); else flight.jump(); }
    else if (code === 'Digit3') { if (!wheel.open && !race && !match.on) flight.swap(); }
    else if (code === 'KeyF') { if (pack && !race.done) hud.message('NE U OVOJ UTRCI', 'opremu mijenjaju vrata', 'warn'); else toggleGear(); }
    else if (code === 'KeyE' && secrets.hint) secrets.greet();
    else if (code === 'KeyE' && winter.hint && winter.act()) { /* booth, Santa or a log on the fire */ }
    else if (code === 'KeyZ') { if (race || match.on) hud.message('RAKETA', 'nakon utrke', 'warn'); else if (winter.launch()) wild.startle(player.pos.x, player.pos.z, 220); }
    else if (code === 'KeyE' && ride?.lift.drag && player.riding) letGo();
    else if (code === 'KeyE') { const o = rescue.offer() || groom.offer() || vehicles.offer() || workHere() || gameHere(); if (o) o.go(); else if (helpHere()) showRent(true); else if (vehicles.stand) showRent(true); else if (!vehicles.craft && !startHere() && !goIn() && !boardLift() && !(dogWork.near && dogWork.stroke())) missions.call(); }
    else if (code === 'KeyY') dogWork.search();
    else if (code === 'KeyI') openBag();
    else if (code === 'KeyK') bigMap.show(true);
    else if (code === 'KeyV') { if (vehicles.driving && !race) vehicles.extend(); else if (race) hud.message('NE TIJEKOM UTRKE', 'taxi te čeka poslije', 'warn'); else { const no = vehicles.noTaxi(); if (no) hud.message('HELI TAXI', no, 'warn'); else bigMap.show(true); } }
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
$('prompt').addEventListener('click', () => { if (input.enabled && /^(Key|Digit)/.test(hud.tap) && !(race && !race.done) && !ride) onKey(hud.tap); });
$('board').addEventListener('click', () => showBoard(false));

function placed() {
  vehicles.drop();
  tricks.clear(player); tricks.events.length = 0;
  ragdoll = null; ride = null; crowd.taken = []; player.riding = false;
  rider.reset(); effects.clearTracks();
  at.copy(player.pos); chase.snap(player.yaw);
}
function backOnTrack() {
  if (!pack || race.done) { player.backToRun(); placed(); return; }
  const { line } = race.course, { i } = race.tracker, a = line[i], b = line[Math.min(line.length - 1, i + 1)];
  putBack(a.x, a.z, Math.atan2(b.x - a.x, b.z - a.z));
}
/** Somewhere else in the race, with a push to get going. */
function putBack(x, z, yaw, speed = 5) {
  if (ragdoll) rider.endCrash();
  player.craft = null; player.riding = player.onFoot = false; player.placeAt(x, z); player.yaw = yaw; placed(); gearUp();
  player.vel.set(Math.sin(yaw) * speed, 0, Math.cos(yaw) * speed);
}
/** Top of the mountain you are on; home: always Kronplatz. */
function toTop(home) {
  quitRace(); events.leave();
  const { start } = areaAt(player.pos.x, player.pos.z);
  player.respawn();
  if (home !== true) { player.placeAt(start.x, start.z); player.yaw = start.yaw; }
  if (net.online) { const { yaw } = player, off = (Math.random() - 0.5) * 14; player.placeAt(player.pos.x + off * Math.cos(yaw), player.pos.z - off * Math.sin(yaw)); player.yaw = yaw; } // not all on one spot
  placed();
}

// ---- Other players
const friends = new Friends(scene, effects);
let suit = null, clubs = null; // the colours of a team while a game is on
const me = () => ({ nick: profile.nick, level: levelOf(profile.xp), style: player.style, look: { ...wear(profile, player.style), ...suit }, club: clubs?.badge });
const net = new Net({
  join(p) { friends.add(p); net.tell(career.mine, p); vehicles.tell(p); rescue.tell(p); ava.tell(p); groom.tell(p); wild.tell(p); homes.tell(p); pubs.tell(p); dogWork.tell(p); parks.tell(p); chat.add('', `${p.nick} je u igri`); net.tell({ k: 'best', best: records.mine }, p); },
  event: hearEvent, bots(p, m, now) { if (teams.on) teams.hearBots(p, m); if (tag.on) tag.hearBots(p, m, now); if (hide.on) hide.hearBots(p, m); pack?.hear(p.id, net.id, m, now); },
  leave(p) { friends.remove(p); racers.delete(p.id); chasers.delete(p.id); duels.gone(p.id); tag.gone(p.id); hide.gone(p.id); teams.gone(p.id); missions.gone(p.id); homes.gone(p.id); pubs.gone(p.id); chat.add('', `${p.nick} je izašao/la`); },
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
clock.now = () => filmClock ?? realTime() + shift - frozen;

let visited = -1;
/** Jumps next to a friend; pressing again goes to the next one. */
function joinFriend(one) {
  if (vehicles.craft?.air) { hud.message('PRVO SLETI', ''); return; }
  if (hide.on) return; const there = one ? [one] : friends.list.filter((f) => f.here).sort((a, b) => (a.peer.id < b.peer.id ? -1 : 1));
  if (!there.length) { hud.message('NEMA NIKOGA', 'ekipa još nije na planini'); return; }
  if (ride) return;
  const f = there[visited = (visited + 1) % there.length], { pos, yaw, mode } = f.p;
  if (mode === 'lift') { hud.message('NA ŽIČARI JE', f.peer.nick); return; }
  if (f.p.craft && above(f.p) > 2) { hud.message('U ZRAKU JE', f.peer.nick); return; }
  quitRace();
  if (f.under) { const a = Math.random() * 6.283; player.placeAt(f.under.x + Math.sin(a) * 38, f.under.z + Math.cos(a) * 38); player.yaw = a + Math.PI; placed(); hud.message(f.peer.nick, 'zatrpan je, traži ga uređajem', 'warn'); return; }
  player.placeAt(pos.x + Math.cos(yaw) * 2.2, pos.z - Math.sin(yaw) * 2.2); player.yaw = yaw; placed();
  hud.message(f.peer.nick, 'evo te kod ekipe');
}
let roll = '', rollTime = 0;
function updateOnline(dt, now) {
  if (playing) net.tick(player, now);
  // Chairs would jump under a seated rider, so wait until they are off.
  if (!ride && Math.abs(shift - net.shift) > 0.03) shift = net.shift;
  for (const f of friends.list) { f.veil = hide.veil(f.peer.id); f.light = hide.with(f.peer.id); }
  friends.update(dt, now, chase.cam.position, { num: vehicles.mine, p: { pos: at, yaw: player.yaw, up: player.up, vel: player.vel } }, teams.game?.hold && ((id) => teams.game.hold(id, at, Math.min(1, crowd.acc * 60))));
  crowd.taken = friends.list.map((f) => f.chair).filter(Boolean);
  if (ride?.chair) crowd.taken.push(ride.chair);
  if ((rollTime -= dt) > 0) return;
  rollTime = 0.4;
  const rows = friends.list.map((f) => `${tagged(f.peer.nick, f.peer.club)}  ${!f.here ? 'u izborniku' : hide.open(f.peer.id) ? Math.round(f.p.pos.distanceTo(player.pos)) + ' m' : 'skriven'}`), text = net.online ? [(profile.room === 'public' ? 'JAVNA PLANINA ' : 'EKIPA ') + (rows.length + 1), ...rows.slice(0, 10), ...(rows.length > 10 ? [`još ${rows.length - 10}`] : [])].join('\n') : '';
  if (text !== roll) { roll = text; $('players').textContent = text; }
  if (!$('board').hidden) $('boardPlayers').replaceChildren(playersTable(people()));
}

function toggleGear() {
  if (ragdoll || ride || vehicles.craft || player.inside || rider.blend < 1) return;
  if (player.toggleGear()) { effects.burst(player.pos, player.vel, 14); sound.hit(0.35, 400); if (player.onFoot) chase.settle(); }
  else hud.message('PRVO STANI', 'opremu skidaš u mjestu');
}

// ---- Chairlift: wait for the next chair, sit, get off at the top.
function boardLift() {
  if (ragdoll || ride || player.speed > 6 || !(player.mode === 'ground' || player.mode === 'walk')) return;
  const found = canBoard(player.pos.x, player.pos.z);
  if (!found) return false;
  const { lift, down } = found, from = down ? lift.back.load : lift.load;
  if (lift.drag && player.onFoot) { hud.message('PRVO OBUJ OPREMU', 'vučnica te vuče po snijegu', 'warn'); return true; }
  quitRace();
  ride = { lift, down, arrival: lift.nextArrival(clock.now() + 0.3, down), side: 0 };
  player.placeAt(from.x, from.z);
  player.mode = 'lift'; player.riding = false; player.yaw = lift.yaw + (down ? Math.PI : 0); player.up.set(0, 1, 0);
  at.copy(player.pos); chase.settle(); return true;
}
/** Off a drag lift half way up: a step aside, out of the way of whoever comes next. */
function letGo() {
  const { lift } = ride, { x, z } = player.pos;
  ride = null; player.riding = player.tow = false;
  player.placeAt(x + lift.side.x * 3, z + lift.side.z * 3); player.vel.set(0, 0, 0); player.yaw = lift.yaw + Math.PI / 2; at.copy(player.pos); chase.snap(player.yaw); sound.hit(0.25, 300);
}
const seat = {};
function updateRide() {
  const { lift, down } = ride, s = lift.progress(ride.arrival, clock.now(), down), first = down ? lift.back.from : 0;
  if (s < first + 5) return;
  if (s > first + lift.L - 3) {
    career.note('lifts');
    const { x, z, yaw } = down ? lift.back.exit : lift.exit;
    ride = null; player.riding = player.tow = false;
    player.placeAt(x, z); player.yaw = yaw; at.copy(player.pos); chase.snap(yaw);
    return;
  }
  if (!player.riding) { player.riding = true; player.tow = lift.drag; chase.offYaw = lift.drag ? 0.5 : -0.85; sound.hit(0.4, 200); } // view from the side, clear of the rope
  if (!ride.chair) { // keep the crowd off this chair
    for (let i = 0; i < lift.count; i++) if (Math.abs((lift.chair(i) % lift.loop) - s) < 2) ride.chair = { lift, chair: i };
  }
  lift.at(s, seat);
  onSeat(lift, seat, 0, player.pos, rider.look.pack !== 'none');
  ride.side += (friends.seatFor(net.id, player.pos) - ride.side) * 0.1; // make room for a friend
  player.pos.x += Math.cos(seat.yaw) * ride.side; player.pos.z -= Math.sin(seat.yaw) * ride.side;
  if (lift.drag) { player.pos.y = getTerrainHeight(player.pos.x, player.pos.z); surfaceNormal(player.pos.x, player.pos.z, player.up); }
  player.prev.copy(player.pos);
  const v = down ? -lift.speed : lift.speed; player.vel.set(lift.d.x * v, 0, lift.d.z * v);
}

/** "E: utrka SYLVESTER SPUST · rekord: Marko 1:12.40" */
function courseText(c) { const best = records.board(c.id, profile.nick)[0]; return `E: utrka ${c.name}${best ? ` · rekord: ${best[2] ? 'ti' : best[0]} ${clockText(best[1])}` : ''}`; }
function updateHints(dt) {
  const near = !ride && !ragdoll && player.speed < 6 && canBoard(player.pos.x, player.pos.z);
  const course = !race && !ride && !ragdoll && courseAt(player.pos.x, player.pos.z);
  const stop = !busy() && stopAt(player.pos.x, player.pos.z);
  if (panel.open || renting) { hud.prompt(''); return; }
  if (ava.hint) { hud.prompt(ava.hint); return; } if (ava.caught) { hud.prompt(ava.under ? (touch.on ? 'brzo tapkaj Kopaj' : 'brzo stišći Space: kopaj prema gore') : ''); return; }
  const spot = player.inside ? spotText(player.inside) : ''; // what is right here goes before an invitation
  if (player.inside && fun.hint && (!spot || fun.eager)) { hud.prompt(fun.hint); return; }
  if (player.inside && (spot || !((invite || match.invite || fun.hint) && !race))) { hud.prompt(spot); return; }
  const craft = vehicles.craft, offer = !race && (rescue.offer() || groom.offer() || vehicles.offer() || workHere() || gameHere()), r = vehicles.rental;
  if (vehicles.driving && r?.left < 30 && r.left > 0 && !r.duty && profile.money >= KINDS[r.kind].price) hud.prompt(`V: produži za ${KINDS[r.kind].price} €`);
  else if (match.on) hud.prompt(hide.on ? hide.help(touch.on) : teams.help(touch.on));
  else if (match.hint && !race) hud.prompt(match.hint);
  else if (missions.hint && !race) hud.prompt(missions.hint);
  else if (again && !invite && !race && !ragdoll && !ride) hud.prompt(`G: još jednom ${gameName(again.mode)}`);
  else if (secrets.hint) hud.prompt(secrets.hint);
  else if (winter.hint) hud.prompt(winter.hint);
  else if (flight.on || (flight.hint && (player.mode === 'air' || player.footAir)) || (flight.canJump && !offer)) hud.prompt(flight.hint);
  else if (offer) hud.prompt('E: ' + offer.text + (flight.canJump && !touch.on ? ' · F: iskoči' : craft?.kind === 'heli' && vehicles.driving && !touch.on ? ' · Space: gore' : craft?.kind === 'cat' && !touch.on && groom.hint ? ' · ' + groom.hint : ''));
  else if (craft) hud.prompt(touch.on ? '' : groom.hint);
  else if (helpHere()) hud.prompt('E: ski pomoć, posao i krpanje');
  else if (vehicles.stand) hud.prompt('E: najam vozila');
  else if (pubs.invite && !busy()) hud.prompt(`G: tulum kod ${pubs.invite.nick}`);
  else if (!busy() && pubAt(player.pos.x, player.pos.z)) { const p = pubAt(player.pos.x, player.pos.z); hud.prompt(profile.pub?.area === p.area ? 'E: tvoja birtija' : profile.pub || pubs.on(p).length ? 'E: birtija' : 'E: birtija na prodaju'); }
  else if (!busy() && plotAt(player.pos.x, player.pos.z)) hud.prompt(profile.home?.area === plotAt(player.pos.x, player.pos.z).area ? 'E: tvoja koliba' : profile.home || homes.on(plotAt(player.pos.x, player.pos.z)).length ? 'E: koliba' : 'E: koliba na prodaju');
  else if (!busy() && stripNear(player.pos.x, player.pos.z)) { const q = stripNear(player.pos.x, player.pos.z); hud.prompt(profile.home?.area === q.area ? (profile.home.park ? 'E: slaži svoj park' : 'E: otvori svoj park') : 'E: snowpark'); }
  else if (!busy() && endNear(player.pos.x, player.pos.z)) hud.prompt('E: natrag na vrh parka');
  else if (!busy() && caveAt(player.pos.x, player.pos.z)) hud.prompt('E: uđi u špilju');
  else if (flight.hint) hud.prompt(flight.hint);
  else if (photo.up) hud.prompt('');
  else if (!stop && !course && !near && !race && !invite && photoHint()) hud.prompt('4: fotoaparat');
  else if (stop) hud.prompt(stop.kind === 'clinic' ? `E: ${stop.name}, krpanje i posao` : `E: ${stop.name}`);
  else hud.prompt(invite && !race ? `G: utrka ${invite.course.name} (${invite.nick}), za ${Math.max(0, Math.ceil(invite.at - clock.now()))} s` : course ? courseText(course) : ride ? (player.riding ? (ride.lift.drag ? `E: pusti ${liftWord(ride.lift)}` : '') : ride.lift.drag ? `${liftWord(ride.lift, 1)} dolazi…` : 'Sjedalica dolazi…') : near ? `E: ${liftWord(near.lift)} ${near.lift.name}` : race || ragdoll ? '' : dogWork.hint ? dogWork.hint : missions.canCall ? 'E: dozovi turista' : events.hint);
  // A zone has to last a moment before it is announced, so edges do not flicker.
  const z = ride || flight.on || (craft && above(player) > 25) ? null : zoneAt(player.pos.x, player.pos.z);
  if (z !== nextZone) { nextZone = z; zoneTime = 0; } else zoneTime += dt;
  if (z && z !== zone && zoneTime > 0.7) { zone = z; hud.zone(z); }
}
function setStyle(style) {
  if (player.inside && player.style !== style) { player.style = style; rider.dress(style, wear(profile, style)); stow(rider, true); return; }
  if (pack || teams.on || player.style === style || player.mode === 'crash' || player.mode === 'air' || player.mode === 'drive') return;
  player.style = style; effects.clearTracks();
  profile.style = style; dress(); saveProfile(profile);
}

function handleEvents(landed) {
  for (const e of player.events.splice(0)) {
    flight.event(e); if (settings.buzz && touch.on && e.type !== 'pop') buzz(e.type === 'crash' ? 90 : e.impact > 4 ? 18 : 0);
    if (e.type === 'pop') { sound.hit(0.25, 300); body.spend(3); }
    else if (e.type === 'bump' || e.type === 'thud') { chase.shake = Math.min(0.25, e.hard * 0.02); rescue.bump(e.hard); if (e.hard > 7) missions.break(1); sound.hit(Math.min(1, e.hard * 0.08), 120); effects.burst(player.pos, player.vel, 16); if (e.type === 'bump' && e.hard > 6) { const lost = Math.min(body.hp - 1, Math.round(e.hard * 0.8)); body.hp -= lost; hud.message('UDARAC', `−${Math.round(lost)} HP`, 'warn'); } }
    else if (e.type === 'land') {
      const hard = clamp(e.impact / PHYS.crashImpact, 0, 1);
      ava.land(hard); missions.land(hard); rider.landDip = Math.max(rider.landDip, hard * 0.3); chase.shake = hard * 0.22;
      effects.burst(player.pos, player.vel, Math.round(12 + hard * 60)); effects.mark(player.pos, Math.atan2(player.vel.x, player.vel.z), 0.35 + hard * 1.5); sound.land(player, hard);
      const trick = trickName(e.spin, e.flip, landed);
      if (trick || e.airTime > 0.9) hud.message(trick || 'SKOK', `${e.airTime.toFixed(1)} s · ${e.height.toFixed(1)} m${e.sloppy ? ' · nesiguran doskok' : ''}`, e.sloppy ? 'warn' : 'good');
      career.land(e); secrets.landed();
    } else if (e.type === 'crash') {
      vehicles.drop(); rescue.bump(25); missions.fell(); stow(rider, false);
      ragdoll = new Ragdoll(rider.joints, player.vel, DT);
      rider.startCrash(player.vel);
      effects.burst(player.pos, player.vel, 90); effects.mark(player.pos, player.yaw, 1.7); sound.hit(1.3, 110); chase.shake = 0.3;
      profile.stats.falls++; if (ava.held) return; // the avalanche has its own
      const lost = body.hurt(e, extra.hold, HELMETS.includes(wear(profile, player.style).head)); if (pack || events.joined || match.on) body.hp = Math.max(12, body.hp); // nobody faints in the middle of the chaos
      hud.message('PAD!', `${e.reason} · −${lost} HP`, 'bad');
    }
  }
}

function stepCrash(keys) {
  if (ava.under) { ava.struggle(keys); if (!ragdoll) return; const { x, z } = ava.under || player.pos, y = getTerrainHeight(x, z) - 0.9; player.pos.set(x, y, z); player.vel.set(0, 0, 0); player.prev.copy(player.pos); return; }
  if (ava.held) { ava.push(ragdoll, DT); if (ava.under) return; }
  ragdoll.step(DT, gravity());
  const p = ragdoll.p.pelvis;
  player.vel.copy(p).sub(player.pos).divideScalar(DT);
  player.pos.copy(p);
  if (ava.caught || !ragdoll.settled && !(keys.jump && ragdoll.time > 1)) return;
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
  hud.message('ONESVIJESTIO SI SE', `budiš se kod: ${s.name}${cost ? ` · −${cost} €` : ''}`, 'bad');
}

// ---- Shops, huts and the bag
const panel = new Panel({
  profile, body, dress, save, winter: () => winter,
  ride(slot) { if (['ski', 'board'].includes(slot)) setStyle(slot); },
  toggled(open) { input.held.clear(); input.enabled = playing && !open; $('menu').hidden = playing || open; $('keys').hidden = true; if (open) document.exitPointerLock?.(); else if (playing) { chase.snap(player.yaw); input.lock(canvas); } else showWho(); },
  sound: () => sound.hit(0.5, 900),
  arranged(grew) { homes.tell(); const { plot } = player.inside.stop; redo(homes.on(plot)[0], grew); },
  get pubs() { return pubs; }, work() { panel.hide(); bar.start(); }, paid(stop, price) { pubs.bought(stop, price); }, pubDone(look) { pubs.tell(); if (look) remake(look === 'grew'); },
  get parks() { return parks; }, goPark() { panel.hide(); fade(() => { if (player.inside) leaveRoom(); const q = stripOf(profile.home.area); player.onFoot = false; player.placeAt(q.gate.x, q.gate.z); player.yaw = q.yaw - Math.PI / 2; placed(); }); }, built() { homes.tell(); parks.mineUp(); layParks(true); }, swapped() { layParks(true); },
  area: (s) => areaAt(s.x, s.z).id,
  ate(d, was) { sipping = 2.6; profile.stats.meals++; if (d.alc || DRINKS.has(d.id)) fun.poured(); tune(); save(); hud.message(d.name, d.alc ? `${stageOf(body.drunk)} · ${promille(body.drunk)} ‰` : d.cure === true && was ? 'opet si trijezan' : d.bonus ? d.bonus.text : 'Dobar tek!', 'good'); },
});
const busy = () => race || match.on || ragdoll || ride || player.inside || !(player.mode === 'ground' || player.mode === 'walk');
function goIn() {
  if (player.inside) { useSpot(); return true; }
  const plot = !busy() && player.speed < 5 && !events.joined && plotAt(player.pos.x, player.pos.z);
  if (plot) { const all = homes.on(plot); if (all.length === 1 && all[0].mine) goHome(plot, all[0]); else homeDoor.show(plot); return true; }
  const inn = !busy() && player.speed < 5 && !events.joined && pubAt(player.pos.x, player.pos.z);
  if (inn) { const all = pubs.on(inn); if (all.length === 1 && all[0].mine) goPub(inn, all[0]); else homeDoor.show(inn); return true; }
  const strip = !busy() && player.speed < 5 && !events.joined && (stripNear(player.pos.x, player.pos.z) || endNear(player.pos.x, player.pos.z));
  if (strip) { if (stripNear(player.pos.x, player.pos.z)) { player.vel.set(0, 0, 0); panel.show('park', { q: strip }); } else toPark(strip); return true; }
  const cave = !busy() && player.speed < 5 && !events.joined && caveAt(player.pos.x, player.pos.z); if (cave) { fade(() => { if (busy() || panel.open) return; wasOnFoot = player.onFoot; player.enter(openCave(cave)); doorway(); sound.hit(0.5, 140); }); return true; }
  const s = !busy() && player.speed < 5 && !events.joined && stopAt(player.pos.x, player.pos.z);
  if (!s) return false;
  fade(() => { if (busy() || panel.open) return; wasOnFoot = player.onFoot; player.enter(interior.open(s, detail > 0)); doorway(); sound.hit(0.5, 240); });
  return true;
}
// ---- A cabin of your own
const homes = new Homes({ profile, net, nick: () => profile.nick, cups: () => shelf(profile, records).map((c) => c.tier), medals: () => medalsOf(records), looks: () => ({ look: wear(profile, 'ski'), board: wear(profile, 'board') }),
  people: () => friends.list.map((f) => ({ id: f.peer.id, nick: f.peer.nick, look: f.peer.style === 'board' ? null : f.peer.look, board: f.peer.style === 'board' ? f.peer.look : null })) }), homeView = new HomeView(scene);
function goHome(plot, who) { fade(() => { if (busy() || panel.open) return; if (who.mine) homes.tell(); wasOnFoot = player.onFoot; player.enter(interior.open(homes.stop(plot, who), detail > 0)); doorway(); sound.hit(0.5, 240); }); }
/** The room again after something in it changed, without leaving it. */
function redo(who, grew) { const { x, z } = player.pos, { yaw } = player, s = player.inside.stop, y = player.pos.y; const room = interior.open(homes.stop(s.plot, who), detail > 0); player.inside = chase.room = room; if (grew) { player.pos.set(room.x + room.enter.x, y, room.z + room.enter.z); player.yaw = yaw; } else player.pos.set(x, y, z); keepInside(room, player.pos); player.prev.copy(player.pos); }
function bought(plot, no, big, small) { if (no) return no; save(); homes.tell(); hud.message(big, small, 'good'); sound.hit(0.8, 900); goHome(plot, homes.on(plot)[0]); return ''; }
// ---- And a pub
const interior = new Interior(); interior.cam = chase.cam;
const pubs = new Pubs({ profile, net, nick: () => profile.nick, now: () => clock.now(), snows: () => atmosphere.weather?.snow > 0.3, people: () => friends.list.map((f) => ({ id: f.peer.id, nick: f.peer.nick })), inside: () => (player.inside?.kind === 'mypub' ? player.inside.stop : null), save, gain, message: (...a) => hud.message(...a), say: (t) => chat.add('', t), changed: () => remake(),
  visitors() { const p = profile.pub && pubPlotOf(profile.pub.area); if (!p) return 0; const s = pubs.stop(p, pubs.on(p)[0]); return friends.list.filter((f) => f.here && Math.abs(f.p.pos.x - s.x - s.shift) < 10 && Math.abs(f.p.pos.z - s.z) < 8 && Math.abs(f.p.pos.y - DEEP + s.sink) < 4).length; } }), pubView = new PubView(scene);
let ownTune = false, remakeLater = false;
function goPub(plot, who) { fade(() => { if (busy() || panel.open) return; const now = pubs.on(plot).find((w) => w.id === who.id); if (!now) return; if (who.mine) pubs.tell(); wasOnFoot = player.onFoot; player.enter(interior.open(pubs.stop(plot, now), detail > 0)); doorway(); sound.hit(0.5, 240); }); }
/** The pub I stand in, again, because something in it changed. grew: the walls moved too. */
function remake(grew) {
  const s = player.inside?.kind === 'mypub' && player.inside.stop; if (!s) return; if (bar.open) { remakeLater = true; return; } const who = pubs.on(s.plot).find((w) => w.id === s.who.id); if (!who) return;
  const { x, y, z } = player.pos, room = interior.open({ ...pubs.stop(s.plot, who), seed: s.seed }, detail > 0); player.inside = chase.room = room; if (grew === true) player.pos.set(room.x + room.enter.x, y, room.z + room.enter.z); else player.pos.set(x, y, z); keepInside(room, player.pos); player.prev.copy(player.pos); if (room.stop.ready) radio.tune(room.stop.music);
}
/** What everybody sees of a pub; when it changes, the room is made anew for whoever is in it. */
const pubFace = (o) => o && JSON.stringify([o.level, o.done, o.set, o.menu, o.price, o.music, o.waiter, o.party > clock.now()]);
function boughtPub(plot, no, big) { if (no) return no; save(); pubs.tell(); hud.message(big, plot.mountain, 'good'); sound.hit(0.8, 900); goPub(plot, pubs.on(plot)[0]); return ''; }
function toPub(area = profile.pub?.area) { const p = area && pubPlotOf(area); if (!p) return null; quitRace(); events.leave(); player.onFoot = false; player.placeAt(p.door.x, p.door.z); player.yaw = p.door.yaw; placed(); return p; }
/** G: straight to the party, through the door and in. */
function toParty() { const { id, area } = pubs.invite; pubs.invite = null; const p = toPub(area), who = p && pubs.on(p).find((w) => w.id === id); if (who) goPub(p, who); }
/** One thing less to clean. */
function cleanUp(n) {
  const b = profile.pub; if (!b || b.done >> n & 1) return; fade(() => { if (player.inside?.kind !== 'mypub') return; b.done |= 1 << n; const left = MESS.filter((_, i) => !(b.done >> i & 1)).length; sound.hit(0.6, 300 + 90 * (MESS.length - left));
    if (tidy(b)) { b.waiter = 'stef'; gain({ money: 0, xp: 100 }); hud.message('VELIKO OTVORENJE!', 'Štef radi za šankom, a ti sve biraš kod blagajne', 'good'); sound.hit(0.9, 1200); } else hud.message(MESS[n].done, `još ${left}`, 'good'); save(); pubs.tell(); remake(); });
}
const bar = new Bar({ interior, pubs, sound: (a, b) => sound.hit(a, b), done(shift) { pubs.worked(shift); save(); if (shift.served) hud.message(`+${shift.money} €`, `posluženo gostiju: ${shift.served}`, 'good'); },
  toggled(open) { renting = open; input.held.clear(); input.enabled = playing && !open; document.body.classList.toggle('shift', open); if (open) { document.exitPointerLock?.(); player.vel.set(0, 0, 0); hud.prompt(''); } else { rider.root.visible = true; chase.snap(player.yaw); input.lock(canvas); if (remakeLater) { remakeLater = false; remake(); } } } });
const homeDoor = new HomeDoor({ homes, pub: { pubs, enter: goPub, buy: (plot) => boughtPub(plot, buyPub(profile, plot.area), 'BIRTIJA JE TVOJA!'), move: (plot) => boughtPub(plot, movePub(profile, plot.area), 'PRESELJENO') }, enter: goHome, toggled(open, mouse) { renting = open; input.held.clear(); input.enabled = playing && !open; if (open) { document.exitPointerLock?.(); player.vel.set(0, 0, 0); } else if (mouse) input.lock(canvas); },
  buy: (plot) => bought(plot, buyHome(profile, plot.area), 'KOLIBA JE TVOJA!', plot.mountain), move: (plot) => bought(plot, moveHome(profile, plot.area), 'PRESELJENO', plot.mountain) });
/** To the door of my cabin. */
function toHome() { const p = plotOf(profile.home?.area); if (!p) return false; quitRace(); events.leave(); player.onFoot = false; player.placeAt(p.door.x, p.door.z); player.yaw = p.door.yaw; placed(); return true; }
// ---- And a snowpark beside it
const parks = new Parks({ homes, net, player, save, told: (nick, points, best) => { hud.message(best ? 'NOVI REKORD TVOG PARKA' : 'VOŽNJA U TVOM PARKU', `${nick} · ${nice(points)}`, 'good'); } }), parkRun = new ParkRun(), parkView = new ParkView(scene, atmosphere);
/** Builds what should stand into the snow. hurry: the owner is looking at it. */
function layParks(hurry = false) { for (const q of parks.lay(hurry)) parkView.build(q, hurry || !playing); }
/** To the gate, to ride it once more. */
function toPark(q) { fade(() => { if (busy() || panel.open) return; const at = [q.x + q.dx * 5, q.z + q.dz * 5], { onFoot } = player; player.placeAt(...at); player.onFoot = onFoot; player.yaw = q.yaw; placed(); }); }
function updatePark(dt) {
  layParks(); const free = playing && !race && !match.on && !ride && !player.inside && !vehicles.craft && !player.onFoot, done = parkRun.update(dt, player, free && stripAt(player.pos.x, player.pos.z), free, tricks.active); if (!done) return;
  const r = parks.rode(done.strip.area, profile.nick, done.points); if (r) { hud.message(r.best ? 'REKORD PARKA!' : 'VOŽNJA KROZ PARK', `${nice(done.points)} bodova`, 'good'); sound.hit(0.6, r.best ? 1200 : 900); }
}
/** The park from above, in the part of the screen that the window leaves free. */
function stripView() {
  const { cam } = chase, { q } = panel.stop, w = innerWidth, h = innerHeight, edge = $('panel').getBoundingClientRect().right, top = getTerrainHeight(q.x, q.z), mid = getTerrainHeight(q.mx, q.mz); shifted = true; cam.setViewOffset(w, h, -Math.min(edge, w * 0.6) / 2, 0, w, h);
  cam.position.set(q.x - q.dx * 38 - q.dz * 10, top + 52, q.z - q.dz * 38 + q.dx * 10); cam.lookAt(q.mx - q.dx * 25, mid + 6, q.mz - q.dz * 25);
}
/** The whole room from under its ceiling, in the part of the screen that the window leaves free. */
let shifted = false;
function roomView(on) {
  const { cam } = chase; if (!on) { if (shifted) { shifted = false; cam.clearViewOffset(); } return; }
  const r = player.inside, w = innerWidth, h = innerHeight, edge = $('panel').getBoundingClientRect().right; shifted = true; cam.setViewOffset(w, h, -Math.min(edge, w * 0.6) / 2, 0, w, h);
  cam.position.set(r.x + r.w / 2 - 0.4, r.y + r.h - 0.5, r.z + r.d / 2 - 0.4); cam.lookAt(r.x - r.w * 0.08, r.y + 0.7, r.z - r.d * 0.12);
}

// ---- Inside a pub or a shop
let wasOnFoot = false, fading = 0;
/** Dark for a moment, and in the dark something changes. */
function fade(change) {
  if (fading) return; fading = 1; input.held.clear(); $('fade').className = 'on';
  setTimeout(() => { change(); setTimeout(() => { fading = 0; $('fade').className = ''; }, 90); }, 190);
}
function doorway() { const pub = player.inside?.kind === 'mypub' && player.inside.stop; if (pub?.ready) { ownTune = true; radio.tune(pub.music); } else if (ownTune) { ownTune = false; if (playing) radio.tune(profile.radio); } if (['shop', 'clinic', 'home'].includes(player.inside?.kind)) setTimeout(() => ava.service(), 2600); chase.room = player.inside; at.copy(player.pos); chase.snap(player.yaw); chase.settle(); effects.clearTracks(); zone = nextZone = null; if (player.inside) { hud.message(player.inside.name, pub ? (!pub.ready ? 'pospremi je: stani do nereda i stisni E' : pub.party ? 'tulum traje!' : 'toplo je, izaberi stol') : player.inside.kind === 'cave' ? THEMES[player.inside.stop.theme].hello : SPOTS.hello[player.inside.kind], 'good'); stow(rider, true); } }
/** A cave as I left it: the chest open or not, and its owner at home if we are friends. */
const openCave = (c) => interior.open({ ...c, open: !!(profile.secrets.chests >> c.n & 1), friend: c.theme === 5 && profile.secrets.yeti === 2 }, detail > 0);
const SPOTS = { ledger: 'E: blagajna i uređenje', chest: 'E: otvori škrinju', yeti: 'E: pozdravi yetija', dog: 'E: pomazi psa', plan: 'E: uredi kolibu', bed: 'E: naspavaj se', trophies: 'E: trofeji', bar: 'E: natoči si', sauna: 'E: sauna', hello: { home: 'osjećaj se kao doma', pub: 'toplo je, izaberi stol', pizzeria: 'miriše iz krušne peći', bakery: 'svježe iz peći', clinic: 'tu te zakrpaju, a možeš i raditi', shop: 'pogledaj i isprobaj' }, counter: { shop: 'E: pogledaj ponudu', clinic: 'E: zakrpaj se ili radi', other: 'E: naruči' }, door: 'E: izađi van', fire: 'E: ugrij se uz vatru', jukebox: 'E: promijeni glazbu', mirror: 'E: ogledalo i tvoja oprema' };
const spotText = (r) => { const s = spotAt(r, player.pos.x, player.pos.z); return !s || (s.what === 'dog' && (stroked > 0 || !basketDog())) || (s.what === 'chest' && r.stop.open) || (s.what === 'yeti' && !r.stop.friend) ? '' : s.what === 'mess' ? `E: ${['tap', 'stove'].includes(MESS[s.n].what) ? 'popravi' : 'makni'} ${MESS[s.n].name}` : s.what === 'counter' && r.stop.who?.mine ? 'E: šank' : s.what === 'counter' ? SPOTS.counter[r.kind] || SPOTS.counter.other : SPOTS[s.what]; };
function leaveRoom() { const s = player.inside.stop; player.onFoot = wasOnFoot; player.placeAt(s.x, s.z); player.yaw = s.yaw; }
function useSpot() {
  const r = player.inside, s = spotAt(r, player.pos.x, player.pos.z); if (!s || fading) return;
  if (s.what === 'door') fade(() => { if (player.inside) { leaveRoom(); sound.hit(0.5, 240); } });
  else if (s.what === 'counter') { player.vel.set(0, 0, 0); if (r.kind === 'clinic') { showRent(true); return; } if (r.kind === 'shop') player.yaw = -0.5; panel.show(r.kind === 'shop' ? 'shop' : 'food', r.stop); }
  else if (s.what === 'mess') cleanUp(s.n);
  else if (s.what === 'ledger') { player.vel.set(0, 0, 0); panel.show('pub', r.stop); }
  else if (s.what === 'jukebox' && r.kind === 'mypub') { const n = radio.next() || radio.next(); profile.pub.music = r.stop.music = radio.station; save(); pubs.tell(); hud.message(n.name, 'svira svima u tvojoj birtiji', 'good'); }
  else if (s.what === 'plan') { player.vel.set(0, 0, 0); panel.show('home', r.stop); }
  else if (s.what === 'trophies') { player.vel.set(0, 0, 0); const { who } = r.stop; panel.show('trophies', { mine: who.mine, medals: who.medals, list: who.mine ? shelf(profile, records) : CUPS.map((c, i) => ({ ...c, tier: who.cups[i] })) }); }
  else if (s.what === 'bed') fade(() => { body.hp = body.max.hp; body.stamina = body.max.stamina; save(); hud.message('NASPAVAN KAO BEBA', 'zdravlje i stamina su puni', 'good'); });
  else if (s.what === 'dog') { if (stroked > 0 || !basketDog()) return; stroked = 3.2; player.yaw = -Math.PI / 2; player.gesture = 6; fun.left = 2.5; body.stamina = Math.min(body.max.stamina, body.stamina + 20); sound.bark(0.35); hud.message('DOBAR PAS!', 'stamina +20', 'good'); }
  else if (s.what === 'sauna') fade(() => { body.stamina = body.max.stamina; body.drunk = 0; hud.message('SAUNA', 'stamina je puna, a glava bistra', 'good'); });
  else if (s.what === 'bar') { sipping = 2.6; fun.poured(); body.stamina = Math.min(body.max.stamina, body.stamina + 15); sound.hit(0.3, 1300); hud.message('KUĆA ČASTI', 'stamina +15', 'good'); }
  else if (s.what === 'chest') { if (secrets.open(r.stop.n)) { const { x, z } = player.pos, { y } = player.pos; player.inside = chase.room = openCave(r.stop); player.pos.set(x, y, z); player.prev.copy(player.pos); } }
  else if (s.what === 'yeti') { if (r.stop.friend) { body.hp = body.max.hp; body.stamina = body.max.stamina; hud.message('YETI TE ZAGRLIO', 'zdravlje i stamina su puni', 'good'); sound.hit(0.6, 90); } }
  else if (s.what === 'mirror') { player.vel.set(0, 0, 0); player.yaw = -Math.PI / 2; panel.show('bag'); }
  else if (s.what === 'jukebox') { const n = radio.next() || radio.next(); profile.radio = radio.station; hud.message(n.name, n.note, 'good'); }
  else { body.stamina = body.max.stamina; hud.message('UGRIJAO SI SE', 'stamina je opet puna', 'good'); }
}
function openBag() {
  if (busy() && !player.inside) return;
  if (player.speed > 3) { hud.message('PRVO STANI', 'inventar otvaraš u mjestu'); return; }
  player.vel.set(0, 0, 0); panel.show('bag');
}

// ---- Map
const bigMap = new BigMap({
  guide, me: () => ({ x: player.pos.x, z: player.pos.z, yaw: player.yaw }), danger: () => areas.map((a, i) => dangerAt(i, clock.now())), friends: () => friends.list.filter((f) => f.here && !f.under && hide.open(f.peer.id)).map((f) => ({ x: f.p.pos.x, z: f.p.pos.z, name: f.peer.nick })),
  marks: () => [...ava.marks(), ...vehicles.marks(), ...rescue.marks(), ...dogWork.marks(), ...groom.marks(), ...missions.marks(), ...events.marks()], noTaxi: (goal) => (race || match.on ? 'Ne tijekom utrke.' : vehicles.noTaxi(goal)), callTaxi: (goal) => (race || match.on ? 'Ne tijekom utrke.' : vehicles.call(goal)),
  toggled(open) { input.held.clear(); input.enabled = playing && !open; if (open) document.exitPointerLock?.(); else if (playing) input.lock(canvas); },
});

// ---- Vehicles
const vehicles = new Vehicles({
  player, profile, net, friends, guide, save, say: (t) => chat.add('', t), message: (...a) => hud.message(...a), busy: () => !!busy(),
  entered() { tricks.clear(player); effects.clearTracks(); chase.settle(); sound.hit(0.4, 260); },
  left(yaw) { stow(rider, false); rider.reset(); effects.clearTracks(); chase.snap(yaw); sound.hit(0.35, 300); },
});
// ---- In the air under cloth
const flight = new Flight({
  player, profile, friends, vehicles, sound, gain, message: (...a) => hud.message(...a), touch: () => touch.on, race: () => race,
}), flyView = new FlyView(scene);
flight.make();
// ---- Ski patrol
const rescue = new Rescue({
  player, vehicles, guide, net, gain, boost: () => career.boost, message: (...a) => hud.message(...a), say: (t) => chat.add('', t), sound: (v, f) => sound.hit(v, f),
  busy: () => race || match.on || events.joined || ride || player.inside, dog: () => dogWork.out, beacon: true, rescued(byDog) { profile.stats.rescues++; if (byDog && profile.dog) profile.dog.saves++; },
}), rescueView = new RescueView(scene);
// ---- Avalanches
const ava = new Avalanches({
  player, net, gain, now: () => clock.now(), nick: () => profile.nick, message: (...a) => { if (playing) hud.message(...a); }, say: (t) => chat.add('', t), sound: (v, f) => sound.hit(v, f), beep: (k) => sound.beep(k),
  calm: () => playing && !race && !match.on && !ride && !events.joined && !missions.job, free: () => ava.calm() && !vehicles.craft && !flight.on, room: () => friends.list.some((f) => f.here && !f.under && f.p.pos.distanceTo(player.pos) < 900),
  rumble(k) { chase.shake = Math.max(chase.shake, Math.min(0.3, k * 0.22)); }, note(what, byDog) { profile.stats[what]++; if (what === 'dug') { profile.stats.rescues++; if (byDog && profile.dog) profile.dog.saves++; } save(); },
  airbag: () => (AIRBAGS.includes(profile.gear.pack) ? (profile.bagUsed ? 'empty' : 'full') : ''), spend() { profile.bagUsed = true; save(); if (settings.buzz && touch.on) buzz(60); }, refill(fee) { if (profile.money < fee) return false; profile.money -= fee; profile.bagUsed = false; save(); return true; },
  hurt(n) { body.hp = Math.max(5, body.hp - n); }, crash() { player.crash('Zahvatila te lavina'); },
  bury(x, z) { effects.burst(player.pos, still, 60); if (!ragdoll) return; const { p, old } = ragdoll, c = p.pelvis, dx = x - c.x, dz = z - c.z, y = getTerrainHeight(x, z) - 0.95; for (const k in p) { p[k].x += dx; p[k].z += dz; p[k].y = y + clamp((p[k].y - c.y) * 0.3, -0.2, 0.2); old[k].copy(p[k]); } },
  out(x, z) { if (ragdoll) { rider.endCrash(); ragdoll = null; } player.placeAt(x, z); player.faceDownhill(); player.jumpHeld = true; player.prev.copy(player.pos); },
  late() { if (ragdoll) { rider.endCrash(); ragdoll = null; } faint(); hud.message('SPASILA TE SKI POMOĆ', 'u zadnji čas, budiš se u kolibi', 'bad'); }, puff(x, z, n) { effects.burst(puffAt.set(x, surfaceHeight(x, z) + 0.2, z), puffUp, n); }, kneel() { if (!player.gesture) { player.gesture = 6; fun.left = 3.4; } },
  friends: () => friends.list.filter((f) => f.here).map((f) => ({ id: f.peer.id, nick: f.peer.nick, pos: f.p.pos, under: f.under })), call: () => rescue.call, dugOut(id) { const f = friends.all.get(id); if (f) f.under = null; },
}), avaView = new AvaView(scene, effects), puffAt = new THREE.Vector3(), puffUp = new THREE.Vector3(0, 2.5, 0), openBags = new Map();
/** How far an airbag has filled: at once, and slowly empty again. */
function bagOf(key, joints, on, dt) { const k = (openBags.get(key) || 0) + (on ? dt * 5 : -dt * 0.8), v = clamp(k, 0, 1); openBags.set(key, v); return { joints, k: v }; }
let beepText = '';
function updateAva(dt) {
  for (const f of friends.list) { f.bag = Math.max(0, (f.bag || 0) - dt); if (f.under && f.p.mode !== 'crash' && performance.now() - f.underAt > 4000) f.under = null; }
  const seen = !playing || player.inside, bags = [bagOf('me', rider.joints, ava.bag > 0, dt), ...friends.list.filter((f) => f.here && f.rider.root.visible).map((f) => bagOf(f.peer.id, f.rider.joints, f.bag > 0, dt))].filter((o) => o.k > 0.02); sound.slide(seen ? 0 : ava.loud || 0);
  avaView.update(dt, ava, chase.cam.position, clock.now(), areas.map((a, i) => dangerAt(i, clock.now())), seen ? [] : bags);
  const u = playing && ava.under, e = $('buried'); player.under = !!u; e.hidden = !u; if (u) { e.style.setProperty('--air', (u.air / AIR).toFixed(3)); e.style.setProperty('--free', u.free.toFixed(3)); }
  const n = playing && !ava.under && !player.inside && ava.near, b = $('beacon'); b.hidden = !n; if (!n) return; const [arrow, far] = b.children, a = Math.atan2(n.dx, n.dz) - chase.yaw - chase.offYaw, step = Math.PI / 6; arrow.style.transform = `rotate(${Math.round(-a / step) * 30}deg)`; arrow.style.opacity = n.d < 2.3 ? 0 : 1;
  const s = n.d < 10 ? n.d.toFixed(1) : String(Math.round(n.d)); if (s !== beepText) far.textContent = beepText = s; b.className = n.d < 2.3 ? 'here' : n.d < 12 ? 'close' : '';
}
// ---- Night shift on the groomer
const groomView = new GroomView(scene), groom = new Groom({
  player, vehicles, guide, net, friends, gain, stats: () => profile.stats, boost: () => career.boost, message: (...a) => hud.message(...a), say: (t) => chat.add('', t), sound: (v, f) => sound.hit(v, f), hour: () => atmosphere.hour ?? 12, now: () => clock.now() + atmosphere.shift,
  busy: () => !!(race || match.on || events.joined || ride || player.inside || rescue.duty || missions.job), lay: (a, b, t) => groomView.lay(a, b, t),
});
const helpHere = () => (!rescue.duty && !groom.duty && !vehicles.craft && !busy() && player.speed < 6 ? helpAt(player.pos.x, player.pos.z) : null);
// ---- Jobs from people on the mountains
const missions = new Missions({
  player, guide, net, profile, save, gain, boost: () => career.boost, message: (...a) => hud.message(...a), say: (t) => chat.add('', t), sound: (v, f) => sound.hit(v, f), craft: () => !!vehicles.craft,
  busy: () => !!race || match.on || rescue.duty || !!groom.duty || events.joined, near: () => friends.list.filter((f) => f.here).map((f) => ({ id: f.peer.id, pos: f.p.pos })), bulletin: (big, small) => { bulletin.push([big, small]); }, won: (id) => career.give(id),
  shards(n) { effects.burst(player.pos, player.vel, 30 * n); },
  race(g, step) { const course = courseById[g.course], start = Math.round((clock.now() + (net.list.length ? 12 : 5)) * 100) / 100; net.tell({ k: 'go', c: course.id, at: start, r: [g.n, step] }); enterRace(course, start, { g, step, real: true }); },
}), missionView = new MissionView(scene); crowd.guests = missions.people;
/** What somebody here has to say, like Vehicles.offer(). */
/** A ring by the rink or the track, or the board of a relay. */
function gameHere() {
  if (busy() || rescue.duty || groom.duty || missions.job || player.speed > 6) return null; const o = [...RINGS, ...BOARDS, ...BOBS].find((o) => Math.hypot(o.x - player.pos.x, o.z - player.pos.z) < 2.6);
  if (!o && SHEDS.some((s) => Math.hypot(s.x - player.pos.x, s.z - player.pos.z) < 2.4)) return { text: 'tvoj bob, boje i dijelovi', go: () => { player.vel.set(0, 0, 0); panel.show('bob'); } };
  return o ? { text: { hockey: 'zaigraj hokej 3 na 3', biathlon: 'kreni u biatlon', relay: 'kreni u štafetu', bob: 'vozi bob četverosjed' }[o.kind], go: () => { teams.start(o.kind, o.field); again = null; } } : null;
}
function workHere() { const g = !ride && !ragdoll && missions.giver; return g ? { text: g.name, go: () => showTalk(g) } : null; }
let talking = null;
function showTalk(g) {
  if (!!g === !!talking) return; talking = g; renting = !!g; $('talk').hidden = !g; input.held.clear(); input.enabled = playing && !g; if (!g) { input.lock(canvas); return; }
  document.exitPointerLock?.(); player.vel.set(0, 0, 0); $('talkName').textContent = g.name; $('talkText').textContent = missions.words(g); $('talkTerms').textContent = missions.terms(g);
  $('talkYes').textContent = g.kind === 'rival' ? 'Utrkujmo se' : 'Može, idemo'; $('talkYes').focus(); sound.hit(0.3, 640);
}
const agree = () => { const g = talking; showTalk(null); if (g) missions.accept(g); };
$('talkYes').addEventListener('click', agree); $('talkNo').addEventListener('click', () => showTalk(null));
addEventListener('keydown', (e) => { if (!talking || e.repeat) return; const yes = ['KeyE', 'Enter'].includes(e.code), no = ['Escape', 'KeyX'].includes(e.code); if (yes || no) { e.preventDefault(); e.stopImmediatePropagation(); if (yes && document.activeElement !== $('talkNo')) agree(); else showTalk(null); } }, true);
// ---- Random events
const events = new Events({
  player, net, now: () => clock.now(), enabled: () => settings.events, touch: () => touch.on, nick: () => profile.nick, gain, say: (t) => chat.add('', t), message: (...a) => hud.message(...a), sound: (v, f) => sound.hit(v, f),
  free: () => !race && !ride && !match.on, scored: () => career.note('events'), race: enterRace, rumble(n) { sound.hit(0.12 + 0.5 * n, 55); chase.shake = Math.max(chase.shake || 0, 0.16 * n * n); }, caught() { if (player.mode !== 'crash') player.crash('Zatrpala te lavina'); },
  place(s) { const off = (Math.random() - 0.5) * 12; if (player.onFoot) player.onFoot = false; player.placeAt(s.x + off * Math.cos(s.yaw), s.z - off * Math.sin(s.yaw)); player.yaw = s.yaw; placed(); },
});
// ---- Tricks Battle and Showdown
const duels = new Duels({
  player, net, now: () => clock.now(), touch: () => touch.on, nick: () => profile.nick, league: () => profile.career.rank, gain, say: (t) => chat.add('', t), message: (...a) => hud.message(...a), sound: (v, f) => sound.hit(v, f),
  started() { const m = duels.match; duels.match = null; quitRace(); events.leave(); duels.match = m; invite = null; showBoard(false); if (ragdoll) rider.endCrash(); if (ride) { ride = null; player.riding = false; } crowd.pack = duels.show; },
  place(s, side) { if (ragdoll) rider.endCrash(); player.craft = null; player.riding = player.onFoot = false; player.placeAt(s.x + side * Math.cos(s.yaw), s.z - side * Math.sin(s.yaw)); player.yaw = s.yaw; placed(); },
  done(mode, place, size) {
    const c = profile.career, old = c.rank; c.duels++; if (place === 1) c.wins++;
    c.rank = clamp(old + (place === 1 ? 1 : place > size / 2 ? -1 : 0), 0, 4);
    if (c.rank !== old) chat.add('', c.rank > old ? `Viša liga: ${LEAGUES[c.rank]}` : `Niža liga: ${LEAGUES[c.rank]}`);
    career.note('duels'); if (mode === 'showdown') career.note('mass'); save(); again = { mode, left: 14 };
  },
});
// ---- Tag, snowballs, gestures and glasses
/** Clears everything else away before a match, without ending the match itself. */
function makeRoom(game) { const m = game.match; game.match = null; quitRace(); events.leave(); game.match = m; invite = null; showBoard(false); if (ragdoll) rider.endCrash(); if (ride) { ride = null; player.riding = false; } }
const tag = new Tag({
  player, net, now: () => clock.now(), touch: () => touch.on, nick: () => profile.nick, area: () => areaAt(player.pos.x, player.pos.z).id, friends: () => friends.list.filter((f) => f.here).map((f) => ({ id: f.peer.id, p: f.p })),
  gain, say: (t) => chat.add('', t), message: (...a) => hud.message(...a), sound: (v, f) => sound.hit(v, f), started() { makeRoom(tag); crowd.pack = tag.show; },
  place(x, z, yaw, speed) { if (ragdoll) rider.endCrash(); player.craft = null; player.riding = player.onFoot = false; player.placeAt(x, z); player.yaw = yaw; placed(); player.vel.set(Math.sin(yaw) * speed, 0, Math.cos(yaw) * speed); },
  done(place) { const c = profile.career; c.tags++; if (place === 1) c.tagWins++; save(); again = { mode: 'tag', left: 14 }; },
});
// ---- Hide and seek
const hide = new Hide({
  player, net, now: () => clock.now(), nick: () => profile.nick, area: () => areaAt(player.pos.x, player.pos.z).id, friends: () => friends.list.filter((f) => f.here).map((f) => ({ id: f.peer.id, p: f.p })),
  gain, say: (t) => chat.add('', t), message: (...a) => hud.message(...a), sound: (v, f) => sound.hit(v, f), whistle: (v) => sound.tweet(v), puff: (x, y, z) => effects.burst(hidAt.set(x, y + 0.7, z), hidV.set(0, 1.6, 0), 34),
  started() { makeRoom(hide); photo.show(false); if (player.inside) leaveRoom(); crowd.pack = hide.show; },
  place(x, z, yaw) { if (ragdoll) rider.endCrash(); player.craft = null; player.riding = false; player.onFoot = true; player.placeAt(x, z); player.yaw = yaw; placed(); },
  /** Back on the skis where the game ended. */
  ended() { player.hiding = 0; rider.root.visible = true; if (!ragdoll && player.onFoot && !player.inside) { const { yaw } = player, { x, z } = player.pos; player.onFoot = false; player.placeAt(x, z); player.yaw = yaw; placed(); } },
  done(place) { const c = profile.career; c.hides++; if (place === 1) c.hideWins++; save(); again = { mode: 'hide', left: 14 }; },
}), hideView = new HideView(scene), hideDog = { hound: new Hound(), dog: { coat: 'classic', neck: 'red', wear: 'none' }, barks: 0 }, hidAt = new THREE.Vector3(), hidV = new THREE.Vector3();
/** The dog of the game waits in the middle and runs to where it smells somebody. */
function drawHide(dt, list) {
  clubView.update(dt); hideView.update(dt, hide); player.hiding = !hide.on ? 0 : hide.phase === 'seek' && hide.loose(net.id) ? 2 : 1; const m = hide.match, h = hideDog.hound; if (!m) { h.shown = false; h.tell(null); return; }
  const { home } = m.ground, s = hide.phase === 'seek' ? m.smell : null; if (hideDog.at !== m) { hideDog.at = m; h.put(home.x + 1.5, home.z + 1.5, 0); hideDog.barks = h.barks; } h.tell(s ? { k: 'dig', x: s.x, z: s.z } : null); h.update(dt, { pos: { x: home.x, y: h.pos.y, z: home.z }, vel: { x: 0, z: 0 }, yaw: 0 });
  if (h.barks !== hideDog.barks) { hideDog.barks = h.barks; sound.bark(clamp(0.5 - Math.hypot(h.pos.x - player.pos.x, h.pos.z - player.pos.z) / 160, 0.06, 0.5)); } list.push({ key: 'hide', hound: h, dog: hideDog.dog });
}
// ---- Hockey, biathlon and the relay
const teams = new TeamGames({ hockey: Hockey, biathlon: Biathlon, relay: Relay, bob: Bob }, {
  player, net, now: () => clock.now(), nick: () => profile.nick, area: () => areaAt(player.pos.x, player.pos.z).id, friends: () => friends.list.filter((f) => f.here).map((f) => ({ id: f.peer.id, p: f.p })),
  gain, say: (t) => chat.add('', t), message: (...a) => hud.message(...a), sound: (v, f) => sound.hit(v, f), tone: (what) => sound.game(what), started() { makeRoom(teams); if (player.inside) leaveRoom(); },
  place(x, z, yaw, speed) { if (ragdoll) rider.endCrash(); player.craft = null; player.riding = player.onFoot = false; player.placeAt(x, z); player.yaw = yaw; placed(); player.vel.set(Math.sin(yaw) * speed, 0, Math.cos(yaw) * speed); },
  /** A jersey in the colour of the team, and skis for whoever came with a board where only skis will do. */
  suit(kind, side) { const t = TEAMS[side]; suit = { jacket: t.color, accent: 0xffffff, pattern: 'stripes', tagJacket: null, crest: null }; if (kind === 'bob') Object.assign(suit, { pants: t.dark, head: 'helmet', lid: t.color, lid2: 0xffffff, pack: 'none' }); else if (kind !== 'relay') player.style = 'ski'; dress(); },
  ended() { suit = null; if (player.style !== profile.style) player.style = profile.style; dress(); rider.root.visible = true; },
  num: numberOf, bob: () => ({ code: bobCode(profile.bob), best: profile.bob.best }), shake(n) { bobShake = Math.max(bobShake, n); },
  /** A finished ride: kept with its splits, and with the records like any race. True for my best. */
  timed(track, time, splits) { const { bob } = profile, id = 'bob-' + track, best = records.finish(id, time); bob.rides++; if (best && splits.length === 3) bob.best[track] = [...splits, time].map((v) => Math.round(v * 100) / 100); if (best) { net.tell({ k: 'best', best: records.mine }); team.done(id, time); } save(); return best; },
  done(kind, won) { const c = profile.career; c.games++; if (won) c.gameWins++; save(); again = { mode: kind, left: 14 }; },
}), teamView = new TeamView(scene), bobView = new BobView(scene); let bobShake = 0;
const gameName = (mode) => ({ hockey: 'hokej', biathlon: 'biatlon', relay: 'štafeta', bob: 'bob', hide: HIDE.name.toLowerCase() }[mode] || (MODES[mode] || TAG).name);
/** Games with a view of their own. Returns true when the ordinary camera has to rest. */
function teamCamera(dt) {
  const g = teams.game, c = (g?.list || g?.mine) && !ragdoll && g.camera?.(at); rider.root.visible = !c?.alone; if (c) { c.shake = bobShake; bobShake *= Math.exp(-7 * dt); chase.film(dt, c); return true; }
  const w = g?.watch?.(); watched = w || null; if (!w) return false; seen.lerpVectors(w.prev, w.pos, Math.min(1, crowd.acc * 60)); chase.update(dt, seen, w.vel, w.yaw, 'ride'); return true;
}
let watched = null; const seen = new THREE.Vector3(), parkLight = new THREE.Vector3();
/** Whichever match is on, duel, tag or a team game. */
const match = {
  get on() { return duels.on || tag.on || hide.on || teams.on; }, get holding() { return duels.holding || tag.holding || hide.holding || teams.holding; }, get hint() { return duels.hint || tag.hint || hide.hint || teams.hint; }, get invite() { return duels.invite || tag.invite || hide.invite || teams.invite; },
  leave(note) { duels.leave(note); tag.leave(note); hide.leave(note); teams.leave(note); }, join() { if (duels.invite) duels.join(); else if (tag.invite) tag.join(); else if (hide.invite) hide.join(); else teams.join(); }, text: (n) => (duels.on ? duels : teams.on ? teams : hide.on ? hide : tag).text(n), marks: () => (duels.on ? duels : teams.on ? teams : hide.on ? hide : tag).marks(),
};
const DRINKS = new Set(['caj', 'kakao', 'kava', 'mlijeko', 'energija', 'bkava']), sight = { from: new THREE.Vector3(), dir: new THREE.Vector3() }, ballAt = new THREE.Vector3(), ballV = new THREE.Vector3();
const fun = new Fun({
  player, rider, body, net, friends: () => friends.list, guests: () => (player.inside ? interior.people : []), room: () => player.inside, touch: () => touch.on, open: () => settings.snow,
  people() { const near = (o) => Math.abs(o.p.pos.x - player.pos.x) < 70 && Math.abs(o.p.pos.z - player.pos.z) < 70, { yeti } = secrets; return [...crowd.riding, ...crowd.still, ...(yeti.here && !secrets.fled ? [yeti] : [])].filter(near); },
  /** From the eye through the dot, which sits a little above the middle. */
  ray() { const { cam } = chase; sight.from.copy(cam.position); sight.dir.set(0, 0.2, 0.5).unproject(cam).sub(cam.position).normalize(); player.aimYaw = Math.atan2(sight.dir.x, sight.dir.z); return sight; },
  no: () => (!playing || ragdoll || player.inside || vehicles.craft || teams.on || hide.on ? true : race && !race.done ? 'ne tijekom utrke' : duels.on ? 'ne tijekom dvoboja' : !settings.snow ? 'uključi grudanje u postavkama' : ''),
  soft: () => !!race || match.on || events.joined || missions.job || rescue.duty || !!groom.duty, message: (...a) => hud.message(...a), sound: (...a) => sound.hit(...a), say: (o, t) => crowd.say(o, t),
  splat(p, v, n) { wild.startle(p.x, p.z, 12); effects.burst(ballAt.copy(p), ballV.copy(v).multiplyScalar(0.25), n); }, splash, shake(k) { chase.shake = Math.max(chase.shake || 0, k); }, sip() { sipping = 2.6; }, cheered: () => gain({ money: 0, xp: 15 }),
}), funView = new FunView(scene), wheel = new Wheel((n) => { if (!n) { startDuel('tag'); return; } if (n === 7) { dogWork.search(); return; } const no = fun.show(n); if (no) hud.message('GESTE', no, 'warn'); }, () => sound.hit(0.15, 700));
let snowPad = false, teamPack = null;
function updateFun(dt) {
  if (!input.enabled || paused) { fun.power = -1; wheel.show(false); } const pad = input.held.has('Snow'); if (pad && !snowPad) { if (hide.on) hide.whistleNow(); else if (player.inside) fun.raise(); } snowPad = pad;
  fun.update(dt, input.enabled && !wheel.open && !photo.up && input.throwing(player.airborne)); wheel.update(dt); showAim(fun);
  tag.update(dt); if (!tag.on && crowd.pack === tag.show) crowd.pack = null; hide.update(dt); if (!hide.on && crowd.pack === hide.show) crowd.pack = null;
  teams.update(dt); if (teams.on) crowd.pack = teamPack = teams.game.pack; else if (teamPack) { if (crowd.pack === teamPack) crowd.pack = null; teamPack = null; }
  if (teams.game?.power >= 0) { const e = $('aim'); e.hidden = false; e.className = 'on'; e.style.setProperty('--k', String(Math.round(teams.game.power * 100) / 100)); }
}
function drawFun(dt) {
  drawBobs(dt); teamView.at = at; teamView.update(dt, teams.game, [{ rider, p: player }, ...friends.list.filter((f) => f.here)], player, chase.cam.position, playing && !player.inside && !match.on && !race);
  const inside = player.inside ? interior.scene : null; funView.update(dt, fun, tag, [{ rider, p: player.sip && fun.glass > 0 && inside ? { ...player, toast: true, yaw: player.yaw } : player }, ...friends.list.filter((f) => f.here), ...fun.fights.map((f) => f.o), ...(inside ? interior.people.map((o) => (o.p.sip ? { rider: o.rider, p: { toast: true, yaw: o.p.yaw } } : o)) : [])], inside);
}
const bobSpots = [0, 1, 2, 3].map(() => new THREE.Vector3());
/** The bobs of my game, and those other players ride without me. */
function drawBobs(dt) {
  const g = teams.game?.sleds ? teams.game : null, list = g ? g.sleds.map((b, i) => ({ key: 'bob' + i, pos: b === g.mine ? at : bobSpots[i].lerpVectors(b.prev, b.pos, Math.min(1, crowd.acc * 60)), yaw: b.yaw, up: b.up, look: g.look(i) })) : [];
  for (const f of friends.list) if (f.here && f.p.craft?.kind === 'bob' && f.p.craft.host === f.num && !g?.hold(f.peer.id, at, 1)) list.push({ key: f.peer.id, pos: f.p.pos, yaw: f.p.yaw, up: f.p.up, look: { color: f.rider.look?.jacket ?? 0xd8202f, accent: 0xffffff, design: 'plain', no: 84 } });
  bobView.update(dt, list, looksOf(profile.bob, 0xd8202f), g, chase.cam.position, playing && !player.inside && !match.on && !race, atmosphere.state?.night);
  const o = g?.mine.o; sound.bob(g && playing ? o.v : 0, o?.ice); player.task = !g?.list || g.mine.start > clock.now() ? 'Guraj' : g.mine.time || o.s > g.t.finish ? (g.n === 3 ? 'Koči' : '') : g.mine.aboard[g.n] ? (g.n === 3 ? 'Koči' : '') : o.s >= BOB_JUMP ? 'Uskoči' : 'Guraj';
  const e = $('bobHud'), q = g?.gauge(); e.hidden = !q; if (!q) return; const [far, want, me] = e.children, at100 = (v) => `${50 + v * 48}%`; e.className = q.beat !== undefined ? 'push' + (q.jump ? ' jump' : '') : q.knock ? 'knock' : ''; if (q.beat !== undefined) { e.style.setProperty('--beat', q.beat.toFixed(2)); e.style.setProperty('--power', q.power.toFixed(2)); far.style.left = far.style.width = want.style.left = ''; } else { far.style.left = at100(q.left); far.style.width = `${(q.right - q.left) * 48}%`; want.style.left = at100(q.want); me.style.left = at100(q.at); }
}
let again = null; // one more match with a single key
/** From the menu too: then the game starts first. */
function startDuel(mode) {
  if (!playing) { $('play').click(); if (!playing) return; } else if (paused) pause(false);
  if (race && !race.done) { hud.message('NE TIJEKOM UTRKE', '', 'warn'); return; }
  if (player.inside) leaveRoom();
  if (mode === 'tag') tag.start(); else if (mode === 'hide') hide.start(); else if (teams.rules[mode]) teams.start(mode); else duels.start(mode); again = null;
}
function updateDuel(dt) {
  duels.update(dt); if (again && (again.left -= dt) < 0) again = null;
  if (!duels.on && crowd.pack === duels.show) crowd.pack = null;
  const r = duels.round; if (r?.gate) duelGate.set(r.gate, r.kind === 'speed' ? 0x19e0ff : 0x32d96b); else duelGate.g.visible = false;
}
// ---- Records of the crew and ghosts
const nameOf = (id) => (id === 'combo' ? 'NAJBOLJI COMBO' : courseById[id].name);
const team = new Crew({
  cloud: accounts.cloud, records, nick: () => profile.nick, account: () => { const a = store.name && accounts.linked(store.name) && accounts.read(store.name); return a ? { name: a.name, proof: a.auth.hash } : null; }, changed: () => careerPage?.draw(),
  news(lost) {
    for (const l of lost.slice(0, 5)) chat.add('', l.first ? `${l.nick} ti je skinuo rekord: ${nameOf(l.id)}, za ${byText(l.id, Math.abs(l.mine - l.value))}` : `${l.nick} te prestigao: ${nameOf(l.id)}, ${valueText(l.id, l.value)}`);
    const l = lost[0]; bulletin.push([l.first ? 'REKORD TI JE PAO' : 'NETKO TE PRESTIGAO', `${nameOf(l.id)} · ${l.nick} ${valueText(l.id, l.value)}`]);
  },
  taken(id, who, by) { bulletin.push(['REKORD EKIPE!', `${nameOf(id)} · ${who} je sad iza tebe, ${byText(id, by)}`]); chat.add('', `Rekord ekipe je tvoj: ${nameOf(id)}`); },
}), ghostView = new GhostView(scene);
let ghost = null, myTape = null; // ghost: { id, got, put, splits }
/** Fetches the ghost while I am still on my way to the start. */
function callGhost(course) {
  const want = settings.ghost, mark = [course.id, want, records.mine.times[course.id], team.board[course.id]?.top[0]?.[1]].join(); if (ghost?.mark === mark) return;
  const mine = ghost = { mark, id: course.id, got: null, put: false, splits: [] }; ghostView.take(null); if (want !== 'off') team.ghost(course.id, want).then((g) => { mine.got = g; }, () => {});
}
/** The body is made on the start line, never during a ride. */
function dressGhost() { if (!ghost?.got || ghost.put) return; ghost.put = true; ghostView.take(ghost.got.ghost, ghost.got.nick); ghost.splits = ghost.got.ghost.splits(courseById[ghost.id]); }
function updateGhost(dt) {
  if (playing && !race && (ghostLook -= dt) < 0) { ghostLook = 0.5; const c = courses.find((c) => plain(c) && Math.hypot(c.marker.x - player.pos.x, c.marker.z - player.pos.z) < 160); if (c) callGhost(c); }
  if (!race || pack || race.done || !ghost?.put || ghost.id !== race.course.id || studio.open) { ghostView.hide(); return; }
  ghostView.update(dt, race.started ? race.time : 0, chase.cam.position, at);
}
let ghostLook = 0, splitFor = 0;
function showSplit(n) {
  const s = ghost?.put && ghost.id === race.course.id ? ghost.splits[n - 1] : undefined; if (s === undefined) return; const gap = race.total - s;
  race.gap = gap; $('split').textContent = gapText(gap); $('split').className = gap < 0 ? 'on good' : 'on bad'; splitFor = 1.8;
}
setTimeout(() => team.refresh(), 1500);

// ---- Replay and photos
const tape = new Tape(phone() ? 6 : 14), cast = new Set(); let filmClock = null, before = '';
const studio = new Studio({
  tape, canvas, light: () => touch.on, sound: () => { sound.hit(0.5, 2400, 0.06); }, track: () => sound.track(), hour: (h) => atmosphere.hold(h), now: () => atmosphere.hour,
  closed() {
    tape.pose(tape.find(tape.end)); tape.cut(); for (const f of friends.list) f.rider.root.visible = true; effects.trails.forget('film'); atmosphere.wait = 0; $('hud').hidden = false; input.enabled = playing; input.lock(canvas); if (touch.on) takeScreen(); resize();
  },
  /** One picture with all the detail, larger than the screen shows. */
  shoot(cam) {
    const old = renderer.getPixelRatio(), scale = post.scale, size = Math.max(old, (light ? 1920 : 2560) / innerWidth); renderer.setPixelRatio(size); renderer.setSize(innerWidth, innerHeight, false); post.scale = 1; post.render(scene, cam);
    const done = new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.93)); renderer.setPixelRatio(old); renderer.setSize(innerWidth, innerHeight, false); post.scale = scale; post.render(scene, cam); return done;
  },
});
function openStudio() {
  if (!playing || studio.open || panel.open || bigMap.open || renting || chat.open) return;
  const no = ragdoll ? 'pričekaj da ustaneš' : (race && !race.done) || match.on || events.holding ? 'pogledaj kad utrka završi' : player.inside ? 'prvo izađi van' : tape.count < 15 ? 'još nema što pokazati' : ''; if (no) { hud.message('REPLAY', no, 'warn'); return; }
  pause(false, false); input.held.clear(); input.enabled = false; showBoard(false); if (!studio.show()) { input.enabled = true; return; }
  document.exitPointerLock?.(); touch.release(); $('hud').hidden = true; before = ''; for (const l of [nameTag, ...bubbles, ghostView.label, ...friends.list.flatMap((f) => [f.name, f.speech])]) l.hide();
}
/** Keeps this moment for later. */
function film(dt) {
  if (player.inside) { tape.cut(); return; }
  const v = player.vel, others = friends.list.filter((f) => f.here && f.rider.root.visible && f.p.pos.distanceTo(at) < 90).map((f) => ({ key: f, rider: f.rider, base: f.p.pos })), room = tape.bodies - 1 - others.length;
  if (tape.wait - dt > 0) { tape.add(dt); return; }
  tape.add(dt, clock.now(), [{ key: 'me', rider, base: at }, ...others, ...(room > 0 ? crowd.around(at, room) : [])],
    { x: at.x, y: at.y, z: at.z, vx: v.x, vy: v.y, vz: v.z, yaw: player.yaw, yawRate: player.yawRate, skid: player.skid || 0, mode: ragdoll ? 'crash' : player.mode, braking: !!player.braking, airborne: !!player.airborne && !ragdoll, craft: !!player.craft },
    [...engines.filter((o) => o.pos.distanceTo(at) < 160), ...sails.filter((o) => o.at.distanceTo(at) < 260).map((o) => ({ key: o.key, kind: o.p.fly.kind, sail: true, pos: o.at, up: o.p.up, yaw: o.p.yaw, look: o.look, yawRate: o.p.yawRate, braking: !!o.p.braking, vel: o.p.vel.clone() }))].map((o) => ({ ...o, pos: o.pos.clone(), up: (o.up || UP).clone() })));
}
const UP = new THREE.Vector3(0, 1, 0), filmSnow = {};
/** The picture while the replay is open. In a room the mountain went on just before, so everything is put back where it was then. */
function drawFilm(dt) {
  const slow = studio.update(dt), people = tape.pose(studio.at), { me } = studio, { a, b, k } = studio.at, cam = studio.cam; cast.clear();
  rider.root.visible = true; if (rider.root.parent !== scene) scene.add(rider.root); for (const p of people) cast.add(p.key); for (const f of friends.list) { f.rider.root.visible = cast.has(f); f.name.hide(); f.speech.hide(); }
  studio.look(dt, rider.parts.pelvis.position); cam.updateMatrixWorld(); cam.getWorldDirection(forward); filmClock = a.clock + (b.clock - a.clock) * k;
  const props = tape.crafts(studio.at); garage.update(slow, props.filter((o) => !o.sail), cam.position); flyView.update(slow, props.filter((o) => o.sail).map((o) => ({ key: o.key, at: o.pos, look: o.look, p: { ...o, fly: { kind: o.kind } } })), cam.position, effects.wind); places.update(cam.position); crowd.draw(slow, cam.position, forward, people.filter((p) => p.key?.p && p.key.rider && !friends.list.includes(p.key)));
  const now = me.mode === 'crash' ? 'crash' : me.airborne ? 'air' : 'snow';
  if (slow > 0) { if (before && now !== before && now !== 'air') { effects.burst(me.pos, me.vel, now === 'crash' ? 80 : 34); sound.hit(now === 'crash' ? 1.1 : 0.4, now === 'crash' ? 110 : 260); } before = now; effects.spray(slow, me, me.pos, filmSnow); } else before = '';
  effects.under(me, me.pos); effects.vfx.update(slow, cam.position, effects.storm); sound.update(slow > 0 ? me : QUIET); sound.engine(null);
  atmosphere.update(slow, clock.now(), me.pos, cam.position, effects); scenery.follow(me.pos, cam.position); filmClock = null;
  // A clean picture: no rings, arrows or signs of the game.
  for (const { m, label } of raceView.markers) { m.visible = false; label.hide(); } for (const m of stopView.rings) m.visible = false; guide.mesh.visible = eventView.beacon.visible = false; eventView.label.hide(); ghostView.hide();
  if (!studio.taking) post.render(scene, cam);
}
// ---- Challenges, sponsors and the season
const career = new Career({ profile, gain, level: () => levelOf(profile.xp), say: (t) => chat.add('', t), news: (big, small) => { bulletin.push([big, small]); }, changed: () => { unsent = true; careerPage?.draw(); }, shared: (metric, v) => clubs.note(metric, v), earned: (n) => clubs.points(n) });
let unsent = false, sentAt = 0; const bulletin = []; let quietFor = 0;
// ---- Clubs
clubs = new Clubs({
  cloud: accounts.cloud, account: team.account, profile, net, week: () => career.week, save, gain, say: (t) => chat.add('', t), news: (big, small) => { bulletin.push([big, small]); },
  dress() { if (!suit) dress(); }, changed() { clubView.raise(clubs.champion); careerPage?.draw(); if (!playing) showWho(); },
}); const clubView = new ClubView(scene);
// ---- Secrets of the mountains
const secrets = new Secrets({
  player, profile, net, save, gain, now: () => clock.now(), busy: () => !!race || match.on || !!ride || !playing, won: (id) => career.give(id), news: (big, small) => { bulletin.push([big, small]); }, message: (...a) => hud.message(...a), say: (t) => chat.add('', t), sound: (v, f) => sound.hit(v, f),
  ring: (v, high) => sound.ring(v, high), burst(p, n) { effects.burst(ballAt.copy(p), still, n); }, changed() { markSecrets(); careerPage?.draw(); },
}), secretView = new SecretView(scene, effects.trails.mesh.material);
// ---- The winter night: markets, fires, torches and fireworks
const winter = new Winter({
  player, profile, body, net, save, gain, now: () => clock.now(), busy: () => !!busy() || events.live && events.joined, near: () => friends.list.filter((f) => f.here && !f.p.inside).map((f) => f.p.pos), won: (id) => career.give(id), message: (...a) => { if (playing) hud.message(...a); }, say: (t) => chat.add('', t),
  sound: (v, f) => sound.hit(v, f), sky: (...a) => { if (playing) sound.rocket(...a); }, shop(s) { player.vel.set(0, 0, 0); panel.show(s.goods ? 'goods' : 'food', s); }, threw() { rider.toss = 0; },
}), folk = new WinterFolk(() => clock.now()), winterView = new WinterView({ scene, scenery, atmosphere, renderer });
folk.make();
// ---- Saint Bernards: mine and those of the crew
const dogWork = new DogWork({
  player, body, profile, net, bells, caves, save, gain, busy: () => !!race || match.on || !playing || !!missions.job || groom.duty || events.joined, rescue: () => ava.scent || rescue.call, message: (...a) => hud.message(...a), say: (t) => chat.add('', t), wild: () => wild.near.filter((p) => p.kind !== 'orao' && !p.run), bark: (v) => sound.bark(v), how: () => (touch.on ? 'Geste pa Pas, traži!' : 'Y: neka traži'),
  kneel() { if (player.gesture || player.airborne) return; player.gesture = 6; fun.left = 2.5; },
}), dogView = new DogView(scene, effects.trails.mesh.material, effects); let stroked = 0;
/** Where a dog sits beside its owner on a lift: on the other half of the seat, or on the floor of a cabin. */
function dogSeat(p, lift, side) {
  if (!lift || lift.drag) return null; const w = side > 0 ? -0.55 : 0.55, d = w - side, floor = lift.kind === 'gondola', f = floor ? 0.62 : 0.06, s = Math.sin(p.yaw), c = Math.cos(p.yaw), spot = { x: p.pos.x + c * d + s * f, y: p.pos.y + (floor ? 0 : SIT), z: p.pos.z - s * d + c * f, yaw: p.yaw };
  for (const o of [player, ...friends.list.filter((q) => q.here).map((q) => q.p)]) if (o !== p && Math.hypot(o.pos.x - spot.x, o.pos.y - p.pos.y, o.pos.z - spot.z) < 0.7) return null; return spot;
}
const petAway = (p) => p.mode === 'lift' ? !p.tow : p.mode === 'drive' ? !['sled', 'cat'].includes(p.craft?.kind) : p.mode === 'fall' || p.mode === 'fly' || isDeep(p.pos.y), matOf = (home) => plotOf(home.area).mat;
const chairSide = (p, { lift, chair }) => { lift.at(lift.chair(chair), seat); return (p.pos.x - seat.x) * Math.cos(seat.yaw) - (p.pos.z - seat.z) * Math.sin(seat.yaw); };
function updateDogs(dt) {
  const list = []; if (playing) {
    const { dog } = dogWork, waiting = !!player.inside || match.on || !!race || photo.up; dogWork.update(dt, { pos: player.pos, vel: player.vel, yaw: player.yaw, away: waiting || petAway(player), seat: ride && player.riding ? dogSeat(player, ride.lift, ride.side) : null, home: profile.home ? matOf(profile.home) : null });
    if (dog) list.push({ key: 'me', hound: dogWork.hound, dog });
    for (const f of friends.list) {
      const h = homes.others.get(f.peer.id); if (!f.here || !h?.dog) { f.hound = null; continue; } const o = (f.hound ??= new Hound()); if (f.order !== undefined) { o.tell(f.order); f.order = undefined; }
      o.update(dt, { pos: f.p.pos, vel: f.p.vel, yaw: f.p.yaw, away: petAway(f.p), seat: f.chair ? dogSeat(f.p, f.chair.lift, chairSide(f.p, f.chair)) : null, home: h.dog.along ? null : matOf(h), petted: false }); list.push({ key: f.peer.id, hound: o, dog: h.dog });
    }
  }
  drawHide(dt, list); dogView.update(dt, list, chase.cam.position); stroked -= dt; dogView.indoors(dt, playing ? basketDog() : null, interior.scene);
}
/** Whoever lies in the basket of the cabin I am in. */
function basketDog() {
  const r = player.inside, who = r?.stop.who, s = who?.dog && r.spots.find((o) => o.what === 'dog'); if (!s) return null; const owner = friends.all.get(who.id)?.p;
  if (!who.mine && who.dog.along && !(owner && Math.abs(owner.pos.y - r.y) < 5 && Math.abs(owner.pos.x - r.x) < r.w && Math.abs(owner.pos.z - r.z) < r.d)) return null;
  const x = r.x - r.w / 2 + 0.78, z = r.z + s.z, near = Math.hypot(player.pos.x - x, player.pos.z - z) < 3.2, a = Math.atan2(player.pos.x - x, player.pos.z - z) - Math.PI / 2; return { x, y: r.y + 0.1, z, yaw: Math.PI / 2, dog: who.mine ? profile.dog || who.dog : who.dog, near, petted: stroked > 0, look: near ? Math.atan2(Math.sin(a), Math.cos(a)) : 0 };
}
setTimeout(function warmDogs() { if (dogView.warm()) setTimeout(warmDogs, 120); }, 2600);
/** What I have found goes on the map and the radar. */
function markSecrets() { for (let i = marked.length - 1; i >= 0; i--) if (['cave', 'legend', 'bell'].includes(marked[i].kind)) marked.splice(i, 1); marked.push(...secrets.places()); }
markSecrets();
// ---- Wild animals and the camera
const wild = new Wildlife({
  player, net, now: () => clock.now(), on: () => playing && !player.inside && !ride && !match.on && !(flight.on && above(player) > 25), sneak: () => photo.up, dog: () => (dogWork.out && dogWork.hound.shown && dogWork.hound.speed > 0.5 ? dogWork.hound.pos : null), craft: () => vehicles.craft?.kind || (player.craft ? 'bob' : ''), say: (t) => chat.add('', t),
  heard(kind, m, alarm) { const d = Math.hypot(m.x - at.x, m.y - at.y, m.z - at.z); if (playing && !player.inside && d < 260) sound.voice(kind, Math.min(0.7, 13 / (d + 13)), alarm); }, puff(x, z, n) { effects.burst(puffAt.set(x, surfaceHeight(x, z) + 0.8, z), puffUp, n); },
}), wildView = new WildView(scene, effects.trails.mesh.material, effects);
const pics = new Album(() => 'skigame-album-' + (store.name || 'gost')), photo = new Photo({
  player, profile, wild, net, now: () => clock.now(), snow: () => atmosphere.weather.snow, save, gain, won: (id) => career.give(id), message: (...a) => hud.message(...a), say: (t) => chat.add('', t), click: () => sound.shutter(),
  can: () => (!playing || ava.caught || panel.open || renting || studio.open || wheel.open ? 'sad ne možeš' : race || match.on ? 'nakon utrke' : player.inside ? 'prvo izađi van' : ragdoll || player.mode === 'crash' || ride || vehicles.craft || player.craft || flight.on || player.footAir || (player.airborne && !photo.up) ? 'ne odavde' : !player.onFoot && player.speed > (photo.up ? 11 : 6) ? 'prvo stani' : ''),
  yeti: () => { const { yeti } = secrets; return yeti.here ? { pos: yeti.p.pos, yaw: yeti.p.yaw, special: secrets.dance > 0 } : null; }, changed(on) { document.body.classList.toggle('photo', on); $('finder').hidden = !on; player.photo = on; input.packing = false; if (!on) { chase.cam.fov = 62; chase.cam.updateProjectionMatrix(); chase.snap(photo.yaw); chase.settle(); rider.root.visible = true; } finder = ''; },
  shot(kind, better) { careerPage?.draw(); if (better) grab.kind = kind; },
}), grab = { now: false, kind: '' }; let finder = '', shotTime = 0, spaceHeld = false, marksWait = 0, markKey = '';
/** Press of the button: what it is worth, then the picture itself right after the frame is drawn. */
function shoot() {
  const r = photo.take(); if (!r) return; grab.now = true; const e = $('shot'), [, name, stars, pay, text] = e.children; $('shutter').className = ''; void $('shutter').offsetWidth; $('shutter').className = 'on';
  name.textContent = r.name || 'Fotografija'; stars.textContent = r.stars ? '★'.repeat(r.stars) + '☆'.repeat(5 - r.stars) : ''; pay.textContent = r.pay ? `+${r.pay} €` : ''; text.textContent = r.text; e.hidden = true; shotTime = 4.5; if (settings.buzz && touch.on) buzz(25); if (r.stars >= 4) sound.ring(0.35, 1);
}
/** From the screen, right after it was drawn: 3 to 2, from the middle. */
function develop() {
  grab.now = false; const c = $('shot').firstElementChild, g = c.getContext('2d'), w = Math.min(canvas.width, canvas.height * 1.5), h = w / 1.5; g.drawImage(canvas, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h, 0, 0, c.width, c.height); $('shot').hidden = false;
  if (grab.kind) { const { kind } = grab; grab.kind = ''; pics.put(kind, c.toDataURL('image/jpeg', 0.78)); careerPage.draw(); }
}
function updateWild(dt) {
  wildView.update(dt, wild, chase.cam.position, playing && !player.inside); if ((shotTime -= dt) < 0) $('shot').hidden = true; const scared = playing && !player.inside && !race && wild.alert, f = $('fear'), on = !!scared && photo.calm > 0.04; f.hidden = !on;
  if (on) { const k = photo.calm, [wind, , bar] = f.children; bar.firstElementChild.style.transform = `scaleX(${k.toFixed(2)})`; f.className = k > 0.7 ? 'last' : k > 0.35 ? 'close' : ''; const step = Math.PI / 12, a = Math.round((chase.yaw + chase.offYaw - wild.wind.dir) / step) * step; wind.style.transform = `rotate(${a.toFixed(2)}rad)`; }
  if (photo.up) { const r = photo.aim, seen = r && r.points >= 5, n = seen ? starsOf(r.points) : 0, key = seen ? `${r.a.kind} ${n}` : '-'; if (key !== finder) { finder = key; const [name, stars] = $('finder').querySelector('p').children; $('finder').className = n ? 'on' : ''; name.textContent = seen ? ANIMALS[animalOf[r.a.kind].i].name : ''; stars.textContent = seen ? '★'.repeat(n) + '☆'.repeat(5 - n) : ''; } $('finder').lastElementChild.textContent = photo.power.toFixed(1) + '×'; }
  if ((marksWait -= dt) < 0) { marksWait = 1.5; const l = wild.places(), key = l.map((o) => `${o.pack.n}.${o.pack.i}.${o.pack.flights}`).join(); if (key !== markKey) { markKey = key; markWild(l); } }
}
function markWild(list) { for (let i = marked.length - 1; i >= 0; i--) if (marked[i].kind === 'wild') marked.splice(i, 1); marked.push(...list); }
/** Someone wild near enough to be worth the camera. */
const photoHint = () => !photo.up && !player.inside && player.speed < 4 && !photo.can() && wild.near.some((p) => p.close < 95 && p.kind !== 'orao');
canvas.addEventListener('wheel', (e) => { if (photo.up) photo.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: true }); $('touch').addEventListener('wheel', (e) => { if (photo.up) photo.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: true });
setTimeout(function warmWild() { if (wildView.warm()) setTimeout(warmWild, 140); }, 4200);
const careerPage = new CareerPage($('career'), { clubs, near: () => friends.list.map((f) => ({ id: f.peer.id, nick: f.peer.nick, peer: f.peer, club: f.peer.club })), wild, pics, hunt: secrets, crew: team, records, courses: [...allCourses, ...bobCourses, { id: 'combo', name: 'NAJBOLJI COMBO' }], career, profile, league: () => profile.career.rank, start: startDuel, save, nick: () => profile.nick });
let clubWait = 20;
/** Good news waits for a calm moment instead of covering a trick. */
function updateCareer(dt) {
  if ((clubWait -= dt) < 0) { clubWait = 20; clubs.tick(); }
  career.ride(dt, player, areas.indexOf(areaAt(player.pos.x, player.pos.z)));
  quietFor -= dt; if (bulletin.length && quietFor < 0 && hud.timer <= 0 && player.mode !== 'air' && !tricks.active) { const [a, b] = bulletin.shift(); hud.message(a, b, 'good'); sound.hit(0.7, 1050); quietFor = 2.4; }
  if (unsent && clock.now() - sentAt > 5) { unsent = false; sentAt = clock.now(); net.tell(career.mine); }
}
function openCareer() { if (!playing || panel.open || bigMap.open || renting) return; pause(true); if (paused) pausePages.show('career'); }
let renting = false;
function showRent(open, mouse = true) {
  if (open === renting) return;
  renting = open; $('rent').hidden = !open; input.held.clear(); input.enabled = playing && !open; $('rentNote').textContent = '';
  if (!open) { if (mouse) input.lock(canvas); return; }
  document.exitPointerLock?.(); player.vel.set(0, 0, 0); desk = player.inside ? player.inside.stop : helpHere();
  $('rentTitle').textContent = desk ? (player.inside ? 'Hitna' : 'Ski pomoć') : 'Najam vozila';
  $('rentMoney').textContent = desk ? 'Daj se zakrpati ili radi: netko padne, ti ideš po njega i voziš ga na hitnu. Plaća ovisi o putu i o tome kako je pacijentu. Vozilo je besplatno, prestati možeš kad god želiš.' : `Imaš ${nice(profile.money)} €`;
  const names = desk ? { heal: '1 · Zakrpaj me', sled: '2 · Posao na sanjkama', heli: '3 · Posao u heliću' } : { sled: '1 · Motorne sanjke', heli: '2 · Helikopter' };
  const notes = { heal: `zdravlje ${Math.ceil(body.hp)} / ${body.max.hp} · ${FOOD.pregled.price} €`, sled: rescue.duty ? 'već si na dužnosti' : 'bliži pozivi, pacijent leži u saonicama iza tebe', heli: levelOf(profile.xp) < HELI_LEVEL ? `od razine ${HELI_LEVEL}` : 'daleki pozivi i veća plaća' };
  for (const b of document.querySelectorAll('[data-rent]')) {
    const id = b.dataset.rent, k = KINDS[id]; b.hidden = !names[id]; if (b.hidden) continue;
    b.querySelector('b').textContent = names[id]; b.querySelector('span').textContent = desk ? notes[id] : `${k.price} € za ${k.time / 60} min · ${k.seats === 2 ? 'ti i još jedan' : 'ti i još troje'}`;
  }
  $('rentTea').hidden = !player.inside;
  const r = vehicles.rental; $('rentBack').hidden = !r || r.duty || r.own || !!desk; if (r) $('rentBack').textContent = `Vrati ${r.kind === 'heli' ? 'helikopter' : 'sanjke'}, +${refund(r)} €`;
}
let desk = null;
/** A check-up and a bandage; what is wrong, or ''. */
function patchUp() {
  const { price } = FOOD.pregled;
  if (body.hp >= body.max.hp - 0.5 && !body.drunk) return 'Zdrav si kao dren, ne treba ti ništa.';
  if (profile.money < price) return 'Nemaš dovoljno novca. Odradi smjenu, pa se vrati.';
  if (fading) return '';
  fade(() => { profile.money -= price; body.eat(FOOD.pregled); save(); hud.message('ZAKRPAN', `kao nov · −${price} €`, 'good'); sound.hit(0.5, 760); });
  return '';
}
function rent(kind) {
  const post = desk, level = levelOf(profile.xp), no = kind === 'heal' ? patchUp() : post ? rescue.refuse(kind, post, level) : vehicles.rent(kind, vehicles.stand);
  if (no) { $('rentNote').textContent = no; return; }
  showRent(false); if (kind === 'heal' || !post) return;
  if (player.inside) fade(() => { if (!player.inside) return; leaveRoom(); rescue.begin(kind, post, level); }); else rescue.begin(kind, post, level);
}
for (const b of document.querySelectorAll('[data-rent]')) b.addEventListener('click', () => rent(b.dataset.rent));
$('rentClose').addEventListener('click', () => showRent(false));
$('rentTea').addEventListener('click', () => { const s = desk; showRent(false, false); panel.show('food', s); });
$('rentBack').addEventListener('click', () => { const back = vehicles.giveBack(); showRent(false); hud.message('VRAĆENO', `+${back} €`, 'good'); });
addEventListener('keydown', (e) => {
  if (!renting || talking || homeDoor.open || bar.open || e.repeat) return;
  const kind = [...document.querySelectorAll('[data-rent]')].filter((b) => !b.hidden)[['Digit1', 'Digit2', 'Digit3'].indexOf(e.code)]?.dataset.rent;
  if (kind || e.code === 'Escape' || e.code === 'KeyE') { e.preventDefault(); e.stopImmediatePropagation(); if (kind) rent(kind); else showRent(false); }
}, true);
/** Drawing, snow and sound of everything with an engine. */
const wakes = new Map();
/** Tracks of the closest skiers and bots. */
let trailed = new Set();
function followCrowd() {
  const c = chase.cam.position, near = [];
  for (const o of crowd.pack?.bots.length ? crowd.pack.bots : crowd.npcs) { const d = Math.hypot(o.p.pos.x - c.x, o.p.pos.z - c.z); if (d < 48) near.push([d, o]); }
  near.sort((a, b) => a[0] - b[0]); const now = new Set();
  for (const [, o] of near.slice(0, 9)) { const k = o; now.add(k); effects.follow(k, o.p, o.p.pos); }
  for (const k of trailed) if (!now.has(k)) effects.trails.forget(k);
  trailed = now;
}
let engines = [], sails = [];
function drawVehicles(dt) {
  const list = [...vehicles.list(at), ...groom.patrols.filter((o) => o.on && !player.inside), ...(pack ? pack.bots.filter((b) => b.p.mode === 'drive' && b.p.pos.distanceTo(chase.cam.position) < 260).map((b) => ({ key: 'bot' + b.n, kind: 'sled', pos: b.p.pos, yaw: b.p.yaw, up: b.p.up, power: 0.7, steer: clamp(b.p.yawRate, -1, 1) })) : [])], cam = chase.cam.position; let loud = null;
  engines = list; if (!studio.open) garage.update(dt, list, cam); groomView.update(dt, list, groom.order, cam, atmosphere.state, atmosphere.hour ?? 12, playing && !race && !match.on && !groom.duty, groom.duty?.area);
  atmosphere.carry = groom.driving ? lampOf(at, player.yaw) : player.sport || player.craft?.kind === 'bob' ? parkLight.set(at.x - Math.sin(player.yaw) * 1.5, at.y + 9.5, at.z - Math.cos(player.yaw) * 1.5) : null; // under the lamps of the sports ground
  rescueView.update(dt, [...(rescue.call && !rescue.call.buried ? [{ key: 'me', call: rescue.call, host: vehicles.driving ? { pos: at, yaw: player.yaw, up: player.up, vel: player.vel, craft: player.craft } : vehicles.rental?.at }] : []), ...[...ava.slides.values()].filter((s) => s.npc?.up && clock.now() < s.npc.up + 45).map((s) => ({ key: s.npc.key, call: { stage: 'go', safe: true, x: s.npc.x, z: s.npc.z, yaw: s.npc.yaw, seed: s.npc.seed } })), ...friends.list.filter((f) => f.here && f.sos).map((f) => ({ key: f.peer.id, call: f.sos, host: f.p.craft?.host === f.num ? f.p : f.parked }))], list, cam);
  for (const o of list) {
    const d = o.pos.distanceTo(cam), w = wakes.get(o.key) || { last: o.pos.clone(), vel: new THREE.Vector3() }; wakes.set(o.key, w);
    if (dt > 0) w.vel.copy(o.pos).sub(w.last).divideScalar(dt); if (w.vel.length() > 80) w.vel.set(0, 0, 0); w.last.copy(o.pos);
    if (o.power && d < 160) effects.craft(dt, o, w.vel, w);
    const volume = o.power ? Math.min(1, (o.kind === 'sled' ? 9 : o.kind === 'cat' ? 12 : 24) / Math.max(1, d)) : 0;
    if (volume > (loud ? loud.volume : 0.02)) loud = { kind: o.kind, power: o.kind === 'cat' ? clamp(w.vel.length() / 9, 0.12, 1) : o.kind === 'sled' ? clamp(w.vel.length() / 33 * 0.75 + (o.key === 'me' ? o.power * 0.25 : 0.1), 0, 1) : o.power, volume };
  }
  for (const k of wakes.keys()) if (!list.some((o) => o.key === k)) wakes.delete(k);
  sound.engine(playing ? loud : null);
}

// ---- Points
const HELD = [...new Set([...GRABS.ski, ...GRABS.board])].filter(Boolean);
function trickEvents() {
  for (const e of tricks.events.splice(0)) {
    if (e.type === 'lost') { if (e.points > 50) hud.comboEnd('0', 'Combo izgubljen', 'on bad'); continue; }
    const best = records.combo(e.points), text = e.names.slice(-5).join(' + ') || 'Skok';
    const pay = comboPay(e.points); pay.money = Math.round(pay.money * (body.bonus?.pay || 1) * (body.cheer?.pay || 1) * career.boost); profile.stats.combos++; gain(pay);
    hud.comboEnd(`+${nice(e.points)}${pay.money ? `  ${nice(pay.money)} €` : ''}`, best && e.points > 500 ? text + ' · REKORD' : text, 'on good');
    parkRun.combo(e.points); events.combo(e.points); duels.combo(e.points, e.names); career.combo(e.points, e.names, HELD);
    if (best) { net.tell({ k: 'best', best: records.mine }); if (e.points > 500) team.done('combo', e.points); }
    if (e.points >= 3000) sound.hit(0.4, 900);
  }
}

// ---- Races
const mySlot = () => [net.id, ...net.list.map((p) => p.id)].sort().indexOf(net.id);
/** Checked { g, step } of a rival somebody races against, or null. */
function rivalOf(r, course) { const g = Array.isArray(r) && givers[r[0]]; return g?.kind === 'rival' && g.course === course.id && Number.isInteger(r[1]) && r[1] >= 0 && r[1] <= STEPS ? { g, step: r[1], real: false } : null; }
/** Races on something with an engine: it is lent for the race only. */
const engine = (course) => course.kind === 'sled' || course.kind === 'heli', plain = (course) => !engine(course) && course.kind !== 'wing'; // plain: a ghost can follow it
function mount() {
  const { course } = race; if (!engine(course) || player.craft || ragdoll) return;
  const g = race.started && race.gate; if (g) { player.yaw = Math.atan2(g.x - player.pos.x, g.z - player.pos.z); chase.snap(player.yaw); }
  stow(rider, false); vehicles.sit(course.kind, player.pos.x, player.pos.z, player.yaw, { race: true });
  if (course.kind === 'heli') { const s = race.started ? null : gridSpot(course, net.list.length ? mySlot() : 0); if (s) { player.pos.y = s.y; player.prev.copy(player.pos); at.copy(player.pos); } player.craft.air = true; player.craft.power = 1; }
}
/** Back on your own skis; out of the air you come down where the race begins. */
function dismount() {
  if (!race || !engine(race.course) || !player.craft?.race) return;
  const { marker } = race.course, high = player.craft.kind === 'heli'; player.craft = null; player.riding = player.onFoot = false;
  player.placeAt(high ? marker.x : player.pos.x, high ? marker.z : player.pos.z); if (high) player.yaw = marker.yaw; player.vel.set(0, 0, 0); placed(); stow(rider, false);
}
function enterRace(course, start, rival = null) {
  if (course.mass) { enterMass(course, start); return; }
  const s = gridSpot(course, net.list.length ? mySlot() : 0);
  if (player.onFoot) player.onFoot = false;
  player.placeAt(s.x, s.z); player.yaw = s.yaw; placed();
  if (course.kind) hud.message(course.name, touch.on && KIND[course.kind].touch || KIND[course.kind].how, 'good');
  race = new Race(course, start); mount(); myTape = new GhostTape(player.style, wear(profile, player.style)); if (rival) { ghost = null; ghostView.take(null); race.rival = rival; race.show = crowd.pack = new RivalShow(rival.g, rival.step, course); } else if (!plain(course)) { ghost = null; ghostView.take(null); } else callGhost(course); invite = null; results = []; racers = new Map(); showBoard(false);
  net.tell({ k: 'in', c: course.id, at: start });
}
/** Everyone racing for real, in the same order on every computer. */
const field = () => [net.id, ...racers.keys()].sort();
function enterMass(course, start) {
  if (racers.size >= PLAYERS) { hud.message('UTRKA JE PUNA', `najviše ${PLAYERS} igrača`, 'warn'); return; }
  const others = invited?.at === start ? invited.ids : new Map();
  race = new MassRace(course, start); invite = null; results = []; racers = new Map(others); crew = new Set(racers.keys()); chasers = new Map(); showBoard(false);
  pack = crowd.pack = new BotPack(course, start); race.rank = -1;
  net.tell({ k: 'in', c: course.id, at: start }); lineUp();
  hud.message(course.name, `${(course.length / 1000).toFixed(1).replace('.', ',')} km · ${FIELD} vozača · ${[...new Set([course.first.gear, ...course.gates.map((g) => g.gear)])].map((g) => GEAR[g]).join(', ')}`, 'good');
}
/** My place on the start line; it can still change while people join. */
function lineUp() {
  const rank = field().indexOf(net.id); pack.real = Math.min(PLAYERS, racers.size + 1);
  if (rank === race.rank) return;
  race.rank = rank; const s = playerSpot(race.course, rank);
  if (ragdoll) rider.endCrash();
  if (player.craft && !player.craft.race) vehicles.drop(); // a rented one waits where it was left
  player.craft = null; player.riding = player.onFoot = false; player.placeAt(s.x, s.z); player.yaw = s.yaw; placed(); gearUp();
}
/** What the race wants under your feet right now. */
function gearUp() {
  if (!pack || race.done || ragdoll) return;
  const style = player.style, want = race.gear; player.num = vehicles.mine;
  const now = player.mode === 'drive' ? 'sled' : player.onFoot ? 'foot' : player.style;
  if (now === want || !equip(player, want)) return;
  if (player.style !== style) dress();
  if (now === 'sled') stow(rider, false);
  tricks.clear(player); effects.clearTracks(); chase.settle(); sound.hit(0.5, 420);
}
function endMass() {
  if (!pack) return;
  pack = crowd.pack = null; crew.clear(); chasers.clear();
  if (player.craft?.race) { equip(player, 'ski'); stow(rider, false); }
  if (player.mode === 'walk') { player.onFoot = false; player.placeAt(player.pos.x, player.pos.z); }
  if (player.style !== profile.style) { player.style = profile.style; dress(); }
  chase.settle();
}
/** Bots, places and gear, every frame. */
function updateMass() {
  const t = clock.now() - race.at, now = performance.now();
  if (!race.started && t < 0) lineUp();
  if (race.started && race.rank >= PLAYERS) { quitRace('Prvih osam je već na startu.'); return; }
  pack.time = race.started ? Math.max(0, t) : -1;
  const others = friends.list.filter((f) => f.here && racers.has(f.peer.id));
  for (const f of others) { if (!chasers.has(f.peer.id)) chasers.set(f.peer.id, new Tracker(race.course)); if (race.started) chasers.get(f.peer.id).update(f.p.pos.x, f.p.pos.z); }
  pack.others = others.map((f) => f.p); pack.lead = Math.max(race.done ? 0 : race.tracker.s, ...others.map((f) => chasers.get(f.peer.id).s));
  pack.settle(now, field().indexOf(net.id), !crew.size);
  const m = crew.size && pack.pack(now); if (m) net.bots(m, crew);
  for (const b of pack.rams.splice(0)) net.tell({ k: 'ram', c: race.course.id, at: race.at, b });
  if (pack.shoved) { chase.shake = Math.max(chase.shake || 0, Math.min(0.2, pack.shoved * 0.015)); sound.hit(Math.min(0.8, pack.shoved * 0.07), 170); pack.shoved = 0; }
  if (race.started) gearUp();
}
/** Riders ahead of me right now, or home before me. */
const placeNow = () => 1 + pack.bots.filter((b) => b.time || b.tracker.s > race.tracker.s).length + results.length + friends.list.filter((f) => racers.has(f.peer.id) && (chasers.get(f.peer.id)?.s || 0) > race.tracker.s).length;
/** E on a start marker. With others around they get time to join. */
function startHere() {
  if (race || ragdoll || ride || player.speed > 8) return false;
  const course = courseAt(player.pos.x, player.pos.z);
  if (!course) return false;
  const start = Math.round((clock.now() + (net.list.length ? (course.mass ? 20 : 12) : course.mass ? 6 : 3.5)) * 100) / 100;
  net.tell({ k: 'go', c: course.id, at: start });
  enterRace(course, start);
  return true;
}
function joinRace() { if (teams.on) { teams.swap(); return; } if (ragdoll || ride || race || match.on) return; if (again && !match.invite && !invite) startDuel(again.mode); else if (match.invite) match.join(); else if (invite) enterRace(invite.course, invite.at, invite.rival); else if (missions.invite) missions.join(); else if (pubs.invite && !busy()) toParty(); else events.go(); }
function quitRace(note) {
  match.leave();
  if (!race) return;
  settle();
  if (!race.done) { net.tell({ k: 'out' }); if (note) hud.message('UTRKA PREKINUTA', note); }
  dismount(); race = null; racers.clear(); endMass(); if (crowd.pack instanceof RivalShow) crowd.pack = null;
}
/** Extra pay for everyone who finished behind you, once the race is over. */
function settle() {
  if (!race.done || race.settled) return;
  race.settled = true;
  const n = Math.min(8, results.filter((r) => !r[2] && !r[3] && r[1] > race.mine).length);
  if (n) { gain({ money: n * BEATEN_PAY, xp: n * 60 }); chat.add('', `Nagrada za plasman: +${n * BEATEN_PAY} €`); }
}
let invited = null; // racers of a mass race I have not joined yet
function hearEvent(p, m) {
  if (m.k === 'best') { records.meet(p.nick, m.best); setTimeout(() => team.refresh(true), 5000); return; }
  if (m.k === 'out') { racers.delete(p.id); return; }
  if (m.k === 'ev') { events.hear(p, m); return; }
  if (m.k === 'wl') { wild.hear(p.id, m); return; } if (m.k === 'wp') { photo.hear(p, m); return; }
  if (m.k === 'se' || m.k === 'ye') { secrets.hear(p, m); return; }
  if (m.k === 'fw' || m.k === 'fl' || m.k === 'ku') { winter.hear(p, m); return; }
  if (m.k === 'cl') { clubs.hear(p, m); return; }
  if (m.k === 'sp') { career.hear(p.nick, m); return; }
  if (m.k === 'pu' || m.k === 'pb') { const was = pubFace(pubs.others.get(p.id)); pubs.hear(p, m); const s = player.inside?.kind === 'mypub' && player.inside.stop; if (m.k === 'pu' && s && s.who.id === p.id && was !== pubFace(pubs.others.get(p.id))) remake(); return; }
  if (m.k === 'ho') { homes.hear(p, m); const s = player.inside?.stop; if (s?.who && !s.who.mine && s.who.id === p.id) { const who = homes.on(s.plot).find((w) => w.id === p.id); if (who) redo(who); } return; }
  if (['du', 'dj', 'dq', 'dz'].includes(m.k)) { duels.hear(p, m); return; }
  if (['lu', 'lj', 'lq', 'lt', 'lz'].includes(m.k)) { tag.hear(p, m); return; }
  if (['hu', 'hj', 'hq', 'hs', 'hf', 'hk', 'hw'].includes(m.k)) { hide.hear(p, m); return; }
  if (['tu', 'tj', 'tq', 'tz', 'te'].includes(m.k)) { teams.hear(p, m); return; }
  if (['sb', 'sh', 'cl'].includes(m.k)) { fun.hear(friends.all.get(p.id), m, performance.now()); return; }
  if (m.k === 'dg') { const f = friends.all.get(p.id), o = hearOrder(m); if (f && o !== undefined) f.order = o; return; }
  if (m.k === 'av' || m.k === 'an' || m.k === 'ad') { ava.hear(p, m, friends.all.get(p.id)?.p); return; }
  if (m.k === 'ab') { const f = friends.all.get(p.id); if (f) f.bag = 40; return; }
  if (m.k === 'au') { const f = friends.all.get(p.id), u = hearUnder(m); if (f && u !== undefined) { if (u && !f.under && playing) hud.message('ZATRPAN JE!', p.nick, 'bad'); f.under = u; f.underAt = performance.now(); } return; }
  if (m.k === 'sos') { const f = friends.all.get(p.id); if (f) f.sos = hearRescue(m); return; }
  if (['mi', 'mj', 'ml', 'mt', 'mc', 'me'].includes(m.k)) { missions.hear(p, m); return; }
  if (m.k === 'pk' || m.k === 'pr') { parks.hear(p, m); return; }
  if (m.k === 'gt' || m.k === 'gs') { groom.hear(p, m); return; }
  if (m.k === 'park') { vehicles.hear(friends.all.get(p.id), m); return; }
  const course = typeof m.c === 'string' && Object.hasOwn(courseById, m.c) ? courseById[m.c] : null;
  if (!course || !Number.isFinite(m.at)) return;
  const wait = m.at - clock.now(), same = race && race.course === course && Math.abs(race.at - m.at) < 0.02;
  // Remember who is in, also before I am.
  if (m.k === 'in' && course.mass && !same && wait > 0 && wait < 60) { if (invited?.at !== m.at) invited = { at: m.at, ids: new Map() }; invited.ids.set(p.id, p.nick); }
  if (m.k === 'ram') { if (same && Number.isInteger(m.b)) pack?.rammed(m.b); return; }
  if (m.k === 'go' && !race && !match.on && wait > 1 && wait < 25) { invite = { course, at: m.at, nick: p.nick, rival: rivalOf(m.r, course) }; sound.hit(0.4, 800); chat.add('', `${p.nick} kreće utrku ${course.name}`); }
  else if (m.k === 'in' && same && !racers.has(p.id) && !(course.mass && race.started)) { racers.set(p.id, p.nick); crew.add(p.id); net.tell({ k: 'in', c: course.id, at: race.at }, p); } // so both know
  else if (m.k === 'done' && same && Number.isFinite(m.t) && m.t >= course.least && m.t < 3600) { racers.delete(p.id); results.push([p.nick, m.t]); if (race.done) showResults(); }
}
function raceEvents() {
  for (const e of race.events.splice(0)) {
    if (!pack && e.gate) showSplit(e.gate);
    if (e.type === 'gate') { sound.hit(0.18, 1200); if (pack && race.part !== race.shown) { race.shown = race.part; hud.message(race.part, GEAR[race.gear], 'good'); } }
    else if (e.type === 'back') { sound.hit(0.4, 160); hud.message('PROMAŠENA VRATA', 'natrag ispred njih', 'bad'); putBack(e.gate.x - Math.sin(e.gate.yaw) * 4, e.gate.z - Math.cos(e.gate.yaw) * 4, e.gate.yaw); }
    else if (e.type === 'miss') { sound.hit(0.4, 160); hud.message('PROMAŠENA VRATA', `+${PENALTY} s`, 'bad'); }
    else if (pack) massDone();
    else {
      const t = Math.round(race.total * 100) / 100, best = records.finish(race.course.id, t), m = medal(race.course, t);
      const pay = racePay(race.course, m, best); pay.money = Math.round(pay.money * career.boost); race.mine = t; profile.stats.races++; if (m) profile.stats.medals++; gain(pay); career.note('races'); if (m) career.note('medals');
      if (best) team.done(race.course.id, t, plain(race.course) ? myTape.text() : undefined);
      results.push([profile.nick, t]);
      net.tell({ k: 'done', c: race.course.id, at: race.at, t }); if (best) net.tell({ k: 'best', best: records.mine });
      hud.message(clockText(t), [`+${pay.money} €`, m && 'MEDALJA: ' + m, best && 'osobni rekord', race.missed && `promašena vrata: ${race.missed}`].filter(Boolean).join(' · ') || 'CILJ', m || best ? 'good' : '');
      sound.hit(0.8, 700); race.over = 9; if (race.rival) { const { g, step, real } = race.rival; if (missions.raced(g, step, t, race.show.T, real)) race.over = 6; results.push([g.name, Math.round(race.show.T * 100) / 100, false, true]); } showResults();
    }
  }
}
function massDone() {
  const t = Math.round(race.total * 100) / 100, place = 1 + pack.bots.filter((b) => b.time && b.time <= t).length + results.filter((r) => r[1] <= t).length, best = records.finish(race.course.id, t), pay = massPay(place); if (best) team.done(race.course.id, t); pay.money = Math.round(pay.money * career.boost);
  race.mine = t; race.place = place; profile.stats.races++; if (place <= 3) profile.stats.medals++; gain(pay); career.note('races'); career.note('mass'); if (place <= 3) career.note('medals'); results.push([profile.nick, t]);
  net.tell({ k: 'done', c: race.course.id, at: race.at, t }); if (best) net.tell({ k: 'best', best: records.mine });
  hud.message(`${place}. MJESTO`, [`od ${FIELD}`, clockText(t), `+${pay.money} €`, best && 'osobni rekord'].filter(Boolean).join(' · '), place <= 3 || best ? 'good' : '');
  sound.hit(0.9, place <= 3 ? 1000 : 600); race.over = 16;
}
/** Order at the finish line, bots included. */
function massBoard() {
  const list = [...results, ...pack.bots.filter((b) => b.time).map((b) => [b.name, b.time, true])].sort((a, b) => a[1] - b[1]), mine = list.findIndex((r) => r[0] === profile.nick && !r[2]), row = (i) => `${i + 1}. ${list[i][0]}  ${clockText(list[i][1])}`, top = touch.on ? 3 : 8;
  return [race.course.name, ...list.slice(0, top).map((_, i) => row(i)), ...(mine >= top ? ['…', row(mine)] : []), FIELD > list.length ? `još ${FIELD - list.length} na stazi` : ''].filter(Boolean).join('\n');
}
function showResults() {
  if (pack) return;
  if (results.length < 2 && !racers.size) return;
  results.sort((a, b) => a[1] - b[1]);
  $('raceInfo').textContent = [race.course.name, ...results.map(([n, t], i) => `${i + 1}. ${n}  ${clockText(t)}`)].join('\n');
}
let lamp = 0, saveTime = 6;
function updateRace(dt) {
  if (invite && clock.now() > invite.at - 0.8) invite = null;
  raceView.update(dt, race, chase.cam.position); if (race && !race.started) dressGhost(); updateGhost(dt); if (splitFor > 0 && ((splitFor -= dt) <= 0 || !race)) { splitFor = 0; $('split').className = ''; }
  $('raceInfo').hidden = !race;
  if (race && pack) { updateMass(); if (!race) return; }
  if (crowd.pack instanceof RivalShow) { if (race?.show !== crowd.pack) crowd.pack = null; else { const t = clock.now() - race.at, { show } = race; if (show.t < show.T && t >= show.T && !race.done) { hud.message(race.rival.g.name, 'već je u cilju', 'warn'); sound.hit(0.5, 260); } show.t = t; } }
  if (!race) return;
  if (race.done && pack) { hud.show('raceInfo', massBoard()); if ((race.over -= dt) <= 0) { settle(); race = null; racers.clear(); endMass(); } return; }
  if (race.done) { if (results.length < 2) $('raceInfo').textContent = `${race.course.name}\n${clockText(race.total)}`; if ((race.over -= dt) <= 0 && !racers.size || race.over < -40) { settle(); dismount(); race = null; } return; }
  if (race.started) mount(); // after a fall the snowmobile is there again
  const left = race.at - clock.now();
  if (!race.started) {
    const n = Math.ceil(left);
    if (left <= 0) { race.started = true; lamp = 0; hud.message('KRENI!', race.course.name, 'good'); sound.hit(0.9, 1000); }
    else if (n !== lamp) { lamp = n; hud.message(n > 3 ? `START ZA ${n}` : String(n), n > 3 ? 'ekipa se skuplja' : race.course.name); if (n <= 3) sound.hit(0.5, 500); }
  }
  if (pack) { hud.show('raceInfo', [race.course.name, `${race.part} · ${GEAR[race.gear]}`, race.started ? `mjesto ${placeNow()} / ${FIELD}` : `${racers.size + 1} ${racers.size ? 'igrača' : 'igrač'}, ostalo botovi`, clockText(race.total), `vrata ${race.next} / ${race.course.gates.length}`, !touch.on && 'X odustani'].filter(Boolean).join('\n')); return; }
  const ahead = friends.list.filter((f) => racers.has(f.peer.id) && f.here && race.course.along(f.p.pos.x, f.p.pos.z) > race.course.along(player.pos.x, player.pos.z)).length + results.length, all = racers.size + results.length + 1;
  hud.show('raceInfo', [race.course.name, clockText(race.total), race.rival && rivalGap(), race.course.kind === 'heli' || race.course.kind === 'wing' ? `prsten ${race.next} / ${race.course.gates.length} · ${ringText()}` : `vrata ${race.next} / ${race.course.gates.length}`, ghost?.put && ghost.id === race.course.id && `duh ${ghost.got.own ? 'tvoj rekord' : ghost.got.nick}${race.gap === undefined ? ' ' + clockText(ghost.got.value) : ` ${gapText(race.gap)} s`}`, all > 1 && `mjesto ${ahead + 1} / ${all}`, !touch.on && 'X odustani'].filter(Boolean).join('\n'));
}

/** Where the next ring is, seen from my height. */
function ringText() { const d = Math.round(race.gate.y - player.pos.y - 1); return Math.abs(d) < 4 ? 'na visini' : d > 0 ? `${d} m iznad` : `${-d} m ispod`; }
/** How far the rival is ahead. */
function rivalGap() { const { show, course } = race, d = Math.round(course.z0 + show.L * Math.min(1, show.part(show.t)) - course.run.v(player.pos.x, player.pos.z)); return `${race.rival.g.name} ${show.t >= show.T ? 'je u cilju' : d > 0 ? `${d} m ispred` : `${-d} m iza`}`; }
/** Tab: best times and combos of everyone met. */
function showBoard(open) {
  $('board').hidden = !open;
  if (!open) return;
  $('boardPlayers').replaceChildren(playersTable(people()));
  const rows = $('boardRows'); rows.replaceChildren();
  for (const c of [...allCourses, { id: 'combo', name: 'NAJBOLJI COMBO' }]) {
    const list = records.board(c.id, profile.nick), text = (v) => (c.id === 'combo' ? nice(v) : clockText(v)), mine = list.find((r) => r[2]);
    const row = document.createElement('tr'), cells = [c.name, mine ? text(mine[1]) + (c.medals && medal(c, mine[1]) ? ' · ' + medal(c, mine[1]) : '') : '–', ...[0, 1, 2].map((i) => (list[i] ? `${list[i][0]} ${text(list[i][1])}` : ''))];
    cells.forEach((t, i) => { const td = document.createElement(i ? 'td' : 'th'); td.textContent = t; if (i > 1 && list[i - 2]?.[2]) td.className = 'me'; row.append(td); });
    rows.append(row);
  }
}

let groomHeld = false;
/** Skiers in front of the blade are pushed aside, the slow ones fall over. */
function plough() {
  const p = player.pos, s = Math.sin(player.yaw), c = Math.cos(player.yaw);
  for (const o of crowd.npcs) {
    const dx = o.p.pos.x - p.x, dz = o.p.pos.z - p.z; if (Math.abs(dx) > 6 || Math.abs(dz) > 6) continue; const a = dx * s + dz * c, b = dx * c - dz * s; if (Math.abs(a) > 4.6 || Math.abs(b) > 2.8) continue;
    const k = (2.85 - Math.abs(b)) * (Math.sign(b) || 1); o.p.pos.x += c * k; o.p.pos.z -= s * k; if (!o.down && o.kind && player.speed > 3 && o.p.mode === 'ground') { o.p.vel.set(c * Math.sign(k) * 3, 0, -s * Math.sign(k) * 3); o.p.crash(''); sound.hit(0.5, 220); }
  }
}
function step(keys) {
  if ((race && !race.started && !race.done) || events.holding || match.holding) { player.prev.copy(player.pos); return; } // waiting for the green light
  if (ragdoll) { player.prev.copy(player.pos); stepCrash(keys); return; }
  if (teams.on) { const { held } = input; keys = { ...keys, pass: held.has('KeyQ') || held.has('Snow'), jump: keys.jump || (player.sport > 0 && held.has('Mouse')) }; if (teams.step(DT, keys)) { handleEvents([]); return; } }
  if (vehicles.craft) {
    vehicles.step(DT, keys);
    if (vehicles.driving && player.craft.kind === 'sled' && !player.craft.air) { const v = player.vel.clone(), hit = crowd.collide(player); if (hit && hit === pack) player.crash('Sudar u gužvi'); else if (hit) { player.vel.copy(v).multiplyScalar(0.6); sound.hit(0.6, 200); } }
    if (groom.driving) { if (keys.jump && !groomHeld) groom.toggle(); groomHeld = keys.jump; plough(); }
    if (pack && player.craft?.race && friends.shove(player, crew, clash)) player.crash('Sudar u gužvi');
    tricks.step(DT, player); handleEvents([]);
    if (race) { race.step(DT, player); raceEvents(); }
    return;
  }
  if (flight.step(DT, keys)) { tricks.step(DT, player); handleEvents([]); if (race) { race.step(DT, player); raceEvents(); } return; }
  if (hide.on && hide.step(keys)) { player.prev.copy(player.pos); player.vel.set(0, 0, 0); return; }
  // No input while standing up, so nobody slides off lying down.
  player.step(DT, rider.blend < 1 ? { steer: 0, fwd: false, back: true, jump: false } : tricks.input(player, keys));
  if (player.inside) { friends.collide(player); keepInside(player.inside, player.pos); tricks.step(DT, player); handleEvents([]); return; }
  if (hide.on) hide.push(); if (groom.collide(player)) player.crash('Udarac u ratrak');
  const hit = crowd.collide(player);
  if (hit) player.crash(hit === pack ? 'Sudar u gužvi' : 'Sudar sa skijašem');
  const mate = pack ? friends.shove(player, crew, clash) : friends.collide(player);
  if (mate && !tag.on && !hide.on && !teams.on) player.crash(`Sudar: ${mate}`);
  const landed = Object.keys(tricks.grabs).filter((g) => +g !== player.grab && tricks.grabs[g] > 0.15).map((g) => GRABS[player.style][g]);
  tricks.step(DT, player);
  handleEvents(landed);
  if (race) { race.step(DT, player); if (!pack && race.started) { if (!race.done) myTape.add(race.time, player); else if (race.mine === undefined) myTape.end(race.time, player); } raceEvents(); }
}

let warming = true, warmed = 0; // clothes of the crowd still to be made
function frame(dt) {
  if (studio.open && !net.online) { frozen += dt; drawFilm(dt); return; }
  if (paused && !net.online) { frozen += dt; sound.update(QUIET); sound.engine(null); atmosphere.update(0, clock.now(), at, chase.cam.position, effects); post.render(player.inside ? interior.scene : scene, chase.cam); return; }
  if (playing) {
    acc += dt;
    const keys = legs.read(dt, panel.open || paused || studio.open || bigMap.open || renting || (vehicles.craft && chat.open) ? { steer: 0, fwd: false, back: !player.onFoot && !vehicles.craft?.air, jump: false } : input.read(), panel.open || paused || studio.open || ride ? 0 : body.drunk, player.speed > 1.5);
    chase.drunk += ((settings.sway ? swayOf(body.drunk) : 0) - chase.drunk) * Math.min(1, dt * 0.8);
    if (player.onFoot && body.stamina < 1) keys.run = false;
    keys.camYaw = chase.yaw + chase.offYaw; if (photo.up) { const near = input.held.has('ShiftLeft') || input.held.has('ShiftRight'), away = input.held.has('Snow') || input.held.has('KeyQ'); if (near !== away) photo.zoom(Math.exp((near ? -1.3 : 1.3) * dt)); if (keys.jump && !spaceHeld) shoot(); spaceHeld = keys.jump; Object.assign(keys, { jump: false, run: false, g1: false, g2: false, g3: false, sneak: true, camYaw: photo.yaw }); if (!player.onFoot) Object.assign(keys, { steer: 0, fwd: false, back: true }); } else spaceHeld = keys.jump;
    if (ride) updateRide();
    ava.update(dt); vehicles.update(dt); rescue.update(dt); groom.update(dt); missions.update(dt); updateFun(dt); secrets.update(dt); wild.update(dt); winter.update(dt); folk.update(dt, player.pos, events.known); flight.update(dt, clock.now());
    player.torch = events.lit; player.warm = winter.warming && !player.gesture; player.rockets = profile.winter.rockets;
    crowd.guests = [...(race?.rival ? missions.people.filter((o) => o !== missions.standing[race.rival.g.n]) : missions.people), ...folk.list, ...flight.people];
    while (acc >= DT) { step(keys); acc -= DT; }
    at.lerpVectors(player.prev, player.pos, acc / DT);
  } else at.copy(player.pos);

  if (ragdoll) rider.animateCrash(dt, ragdoll, gravity());
  else if (player.craft) drawSeated(rider, dt, player, at, gravity());
  else { if (ride && player.riding) drawRide(rider, dt, player, at, gravity(), ride.lift.kind === 'gondola'); else { stow(rider, (!!player.inside && !panel.showroom) || hide.on); rider.animate(dt, player, at, gravity()); } }
  if (chase.room !== player.inside) { doorway(); if (!player.inside) interior.close(); } // whatever led out
  const home = player.inside ? interior.scene : scene; if (rider.root.parent !== home) home.add(rider.root);
  effects.update(dt, player, at, chase.cam.position);
  if (detail > 0) followCrowd();
  const posing = !playing || panel.showroom;
  if (posing || !teams.on) watched = null;
  if (!posing && teams.on && teamCamera(dt)) { /* a view of its own */ } else if (!posing) chase.update(dt, at, ragdoll ? still : player.vel, player.yaw, ragdoll ? 'crash' : vehicles.craft ? (['sled', 'cat'].includes(vehicles.craft.kind) ? vehicles.craft.kind : 'heli') : flight.on ? (player.mode === 'fall' ? 'fall' : player.fly.kind) : player.mode === 'walk' || player.mode === 'lift' ? player.mode : 'ride');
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
  if (photo.up) { photo.update(dt, at, innerWidth / innerHeight); if (photo.up) { const { cam } = chase, { eye: e } = photo, c = Math.cos(e.pitch); cam.position.set(e.x, e.y, e.z); if (cam.fov !== e.fov) { cam.fov = e.fov; cam.updateProjectionMatrix(); } cam.lookAt(e.x + Math.sin(e.yaw) * c, e.y + Math.sin(e.pitch), e.z + Math.cos(e.yaw) * c); chase.yaw = e.yaw; chase.offYaw = 0; rider.root.visible = false; } }
  if (hide.on) rider.root.visible = !hide.mask;
  if (bar.open) { bar.update(dt, chase.cam); if (bar.open) rider.root.visible = false; }
  renderer.toneMappingExposure += ((photo.up ? 1 + 1.9 * (atmosphere.state?.night || 0) : 1) - renderer.toneMappingExposure) * (photo.up ? Math.min(1, dt * 4) : 1); // a fast lens sees more at night
  roomView(playing && panel.open && ['home', 'pub'].includes(panel.kind) && player.inside); if (playing && panel.open && panel.kind === 'park') stripView();
  atmosphere.hold(!playing ? (editor.open || panel.open ? 10.5 : 18.3) : panel.showroom && (atmosphere.state?.night > 0.3 || atmosphere.pose != null) ? 10.5 : winter.show?.year && clock.now() > winter.show.start - 75 && clock.now() < winter.show.start + winter.show.length + 8 ? 23.9 : null);
  crowd.update(dt, player);
  chase.cam.updateMatrixWorld(); chase.cam.getWorldDirection(forward);
  teams.game?.glue?.(at); crowd.draw(dt, chase.cam.position, forward);
  if (warming) { if (!playing) warming = crowd.warm(5); else if (++warmed % 12 === 0) warming = crowd.warm(0); if (!warming) post.prepare(scene, chase.cam); }
  { const { yeti: o } = secrets, { pos } = o.p; if (o.bubble && (o.bubble.t -= dt) <= 0) o.bubble = null; if (o.bubble && o.here && !player.inside) crowd.shouts.unshift({ text: o.bubble.text, d: 0, x: pos.x, y: pos.y + 2.95, z: pos.z }); }
  bubbles.forEach((b, i) => { const s = crowd.shouts[i]; if (s) { b.set(s.text, 'say'); b.at(s.x, s.y, s.z, chase.cam.position); } else b.hide(); });
  if (!playing && profile.nick && !pages.now && !panel.open) { nameTag.set(profile.nick); nameTag.at(at.x, rider.joints.head.y + 0.25, at.z, chase.cam.position); } else nameTag.hide();
  updateOnline(dt, performance.now()); drawVehicles(dt);
  sails = playing && !player.inside ? flight.list(at, rider.look) : []; if (!studio.open) flyView.update(dt, sails, chase.cam.position, effects.wind);
  drawFun(dt); if (!studio.open) { updateDogs(dt); updateAva(dt); } if (playing && !studio.open) film(dt);
  trickEvents(); updateRace(dt); if (playing) { events.update(dt); updateDuel(dt); updateCareer(dt); } eventView.update(dt, playing && !race && !match.on ? events.known : null, events.event ? -events.left : 0, events.score, chase.cam.position);
  if (!studio.open) updateWild(dt); secretView.update(dt, secrets, chase.cam.position, { pos: player.pos, on: playing && !player.inside });
  missionView.update(dt, chase.cam.position, playing && !race && !match.on && !missions.job && !player.inside, missions.job?.bottles && !player.inside ? missions.job.bottles : 0, rider.joints);
  stopView.update(dt, chase.cam.position, playing && !race && !match.on);
  if (playing) {
    player.sip = (sipping -= dt) > 0;
    body.step(dt, player, { running: input.held.has('ShiftLeft') || input.held.has('ShiftRight'), safe: stops.some((s) => s.kind !== 'shop' && Math.hypot(s.x - player.pos.x, s.z - player.pos.z) < 25) });
    tune();
    if ((saveTime -= dt) < 0) { saveTime = 6; save(); }
  }
  hud.life(body, profile, levelOf(profile.xp));
  hud.tricks(dt, tricks, player);
  places.update(chase.cam.position); homeView.update(chase.cam.position, homes, !!vehicles.rental?.own); if (playing) pubs.update(dt); pubView.update(dt, chase.cam.position, pubs); updatePark(dt); parkView.update(chase.cam.position);
  if (playing) updateHints(dt);
  atmosphere.update(dt, clock.now(), at, chase.cam.position, effects);
  winterView.update(dt, winter, [{ rider, p: player }, ...friends.list.filter((f) => f.here), ...folk.list], player, chase.cam.position);
  if (!studio.open) scenery.follow(watched ? seen : at, chase.cam.position);
  if (playing) {
    radar.update(dt, at, chase.yaw + chase.offYaw, player.yaw, player.speed, friends.list.filter((f) => f.here && !f.under && hide.open(f.peer.id)).map((f) => f.p.pos), race && !race.done ? race.gate : null, guide, race ? [] : match.on ? match.marks() : [...ava.marks(), ...vehicles.marks(), ...rescue.marks(), ...dogWork.marks(), ...groom.marks(), ...missions.marks(), ...events.marks(), ...flight.marks()]);
    if (guide.update(dt, player.pos, { riding: !!ride || vehicles.craft?.kind === 'taxi', hidden: !!race || match.on || flight.on || (!!vehicles.craft && above(player) > 6), by: vehicles.way }) === 'there' && !rescue.duty && !groom.duty && !missions.job) { hud.message('STIGAO SI', 'cilj s karte', 'good'); sound.hit(0.5, 900); }
    hud.show('goal', race ? '' : match.on ? match.text(touch.on ? 3 : 8) : (ava.under || ava.gap !== null ? [ava.text()] : [ava.text(), ...(rescue.duty ? [rescue.text()] : groom.duty ? [groom.text()] : missions.job ? [missions.text()] : [dogWork.text(), events.text(), guide.text(player.pos)])]).filter(Boolean).join('\n'));
    radio.update(clock.now()); hud.show('clock', `${hourText(atmosphere.hour)} · ${weatherText(atmosphere.weather.kind, atmosphere.hour)}`);
  }
  interior.sort(friends.list, scene); interior.update(dt, atmosphere.state?.level ?? 1, atmosphere.weather.snow);
  player.ripe = !!flight.kit && !flight.on && (player.mode === 'air' || player.footAir) && flight.ready(); player.bail = flight.canJump; player.sail = !!flight.own; touch.update(player, input.enabled && $('tune').hidden && $('board').hidden, !!ride || (!!vehicles.craft && !vehicles.driving));
  sound.update(player, playing ? effects.wind.power : 0); hud.update(dt, player, vehicles.text() || flight.text() || (player.craft ? 'BOB' : ''));
  if (studio.open) drawFilm(dt); else { post.timed(() => post.render(home, chase.cam)); if (grab.now) develop(); }
  if (!player.inside) { effects.trails.sent(); groomView.sent(); }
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
accountPanel(accounts, store.name, save, () => sync.now());
const sync = new Sync(accounts, store.name, { state: (t) => { $('accountStatus').textContent = t; $('accountStatus').className = ''; }, clash: () => hud.message('RAČUN IGRA I DRUGDJE', 'ovdje se više ne sprema, osvježi stranicu', 'warn') });
setInterval(() => { sync.update(1); if (playing && !document.hidden) team.refresh(); }, 1000);

// ---- Menus
buildSettings(applySettings, () => { if (paused) pause(false, false); $('tune').hidden = false; document.exitPointerLock?.(); });
$('controls').append(controlsList(touch.on)); $('keys').append(controlsList(touch.on));
touch.set(light); setupInstall();
const shared = { settings: $('settings'), controls: $('controls'), career: $('career') };
const pages = new Pages($('menuNav'), $('menuBody'), { editor: $('editor'), online: $('online'), account: $('account'), install: $('install'), ...shared }, (name) => { if (name === 'career') careerPage.open(); editor.show(name === 'editor'); showWho(); });
const pausePages = new Pages($('pauseNav'), $('pauseBody'), { players: $('playersPage'), ...shared }, (name) => { if (name === 'career') careerPage.open(); if (name === 'players') $('playersPage').replaceChildren(playersTable(people(true))); });
/** 0 plain, 1 phones, 2 computers, 3 the best. */
let detail = 2;
function showDetail() { setFine(detail > 0); lean.on = detail < 2; crowd.rich = detail > 1; if (crowd.fine[1] > 6) crowd.fine = detail > 1 ? [34, 38] : [20, 12]; scenery.detail(detail); atmosphere.mirrors = detail > 0; post.rich = detail > 1; post.on = post.rich || !direct; }
function applySettings() {
  sound.level(settings.sound, settings.music); $('radar').hidden = !settings.radar; $('players').hidden = !settings.names;
  detail = settings.quality === 'low' ? 0 : settings.quality === 'high' ? 3 : light || weak ? 1 : 2; post.scale = 1; showDetail();
  scenery.sun.castShadow = settings.quality !== 'low'; crowd.fine = settings.quality === 'low' ? [14, 6] : light && settings.quality === 'auto' ? [22, 14] : [34, 38];
  renderer.setPixelRatio(FULL * (settings.quality === 'low' ? 0.6 : 1)); resize();
}
function showWho() {
  const p = progress(profile);
  $('whoNick').textContent = profile.nick; $('whoLevel').textContent = 'razina ' + p.level; $('whoMoney').textContent = nice(profile.money) + ' €'; $('whoBar').style.width = Math.round(p.part * 100) + '%';
  $('who').title = `Još ${nice(p.left)} XP do razine ${p.level + 1}`;
  for (const b of document.querySelectorAll('[data-style]')) b.setAttribute('aria-pressed', String(b.dataset.style === player.style));
}
/** Everybody in the room. jump: with buttons to go there. */
function people(jump) {
  const ride = { ski: 'skije', board: 'snowboard' };
  return [{ nick: tagged(profile.nick, clubs.badge) + ' (ti)', level: levelOf(profile.xp), style: ride[player.style], where: zone?.name || '', me: true },
    ...friends.list.map((f) => ({ nick: tagged(f.peer.nick, f.peer.club), level: f.peer.level, style: ride[f.p.style], where: !f.here ? 'u izborniku' : !hide.open(f.peer.id) ? 'skriven' : (f.p.mode === 'lift' ? 'na žičari, ' : f.p.craft ? 'u vozilu, ' : racers.has(f.peer.id) ? 'u utrci, ' : '') + Math.round(f.p.pos.distanceTo(player.pos)) + ' m', go: jump && f.here && !hide.on ? () => { pause(false); joinFriend(f); } : null }))];
}
/** Alone the mountain stops; with others only you do. */
function pause(open, mouse = true) { // mouse: take it back when play goes on
  if (open === paused || (open && (!playing || panel.open || chat.open || bigMap.open || renting || studio.open))) return;
  paused = open; input.held.clear(); input.enabled = playing && !open; $('pause').hidden = !open; $('hud').classList.toggle('dim', open);
  $('pauseHome').hidden = !profile.home; $('pausePub').hidden = !profile.pub;
  if (open) { document.exitPointerLock?.(); $('pauseNote').textContent = net.online ? 'Planina ide dalje i bez tebe.' : 'Planina te čeka.'; $('pauseQuit').hidden = !rescue.duty && !groom.duty && !missions.job && !match.on && (!race || race.done); $('pauseQuit').textContent = rescue.duty || groom.duty ? 'Završi smjenu' : missions.job ? 'Prekini posao' : match.on ? (teams.on ? 'Izađi iz igre' : tag.on ? 'Odustani od lovica' : hide.on ? 'Odustani od skrivača' : 'Odustani od dvoboja') : 'Odustani od utrke'; pausePages.show(''); if (!touch.on) $('goOn').focus({ preventScroll: true }); } else if (mouse) input.lock(canvas);
  if (!open && touch.on && playing) { takeScreen(); sound.rest(false); }
}
$('menuBack').addEventListener('click', () => pages.show(''));
$('goOn').addEventListener('click', () => pause(false));
$('pauseReplay').addEventListener('click', () => { pause(false, false); openStudio(); });
$('pauseBag').addEventListener('click', () => { pause(false, false); openBag(); });
$('pauseQuit').addEventListener('click', () => { pause(false); if (rescue.duty) rescue.end(); else if (groom.duty) groom.end(); else if (missions.job) missions.quit(); else if (match.on) match.leave('odustao si'); else quitRace('Utrka prekinuta.'); });
$('pauseBoard').addEventListener('click', () => { pause(false); showBoard(true); });
$('pauseRun').addEventListener('click', () => { pause(false); if (race && !race.started) return; backOnTrack(); });
$('pauseTop').addEventListener('click', () => { pause(false); toTop(); });
$('pauseHome').addEventListener('click', () => { pause(false); toHome(); });
$('pausePub').addEventListener('click', () => { pause(false); toPub(); });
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
  if (document.hidden) { if (!accounts.leaving) { save(); sync.now(true); } if (touch.on) { pause(true); sound.rest(true); } }
  else if (touch.on && playing) { keepAwake(); sound.rest(false); }
});
function leaveMountain() {
  letSleep();
  pause(false, false); document.exitPointerLock?.(); rescue.end(); groom.end(); quitRace(); showRent(false, false); homeDoor.show(null, false); bar.stop(); pubs.invite = null; pubs.party = 0; vehicles.giveBack(); if (vehicles.craft) vehicles.out(); vehicles.taxi = null; vehicles.wait = 0; save(); showBoard(false); $('tune').hidden = $('keys').hidden = true;
  fun.stop(); wheel.show(false); showAim(fun); playing = input.enabled = false; radio.tune(-1); net.disconnect(); bigMap.show(false); guide.set(null); toTop(true); hud.prompt('');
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
addEventListener('pagehide', () => { if (!accounts.leaving) { vehicles.giveBack(); clubs.leaveGame(); save(); sync.now(true); } if (net.online) net.disconnect(); });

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
  tape.clear(); team.refresh(); clubs.refresh(); playing = input.enabled = true; radio.tune(profile.radio); toTop(true); if (profile.home?.start && toHome()) hud.message('TVOJA KOLIBA', plotOf(profile.home.area).mountain, 'good'); else resume(); input.lock(canvas);
});
showWho();
$('loading').hidden = true; $('choice').hidden = false; setTimeout(prepare, 1200); setTimeout(function warm() { if (homeView.warm() || pubView.warm()) setTimeout(warm, 50); }, 2000);

// Keeps the game smooth on any machine. Every sixty frames it looks at how long they took and moves one notch if needed.
const pace = { frames: [], work: 0, wait: 4000, slow: 0, quick: 0, patience: 15, raised: false, drops: 0 };
const remember = (slow) => { try { if (slow) localStorage.setItem(WEAK, String(Date.now())); else localStorage.removeItem(WEAK); } catch { /* found out again next time */ } };
function adaptResolution(ms) {
  if (settings.quality !== 'auto') return;
  if (ms > 250 || document.hidden || scenery.ground.todo.length > 40) return; // hiccup or background tab, not a slow machine
  if ((pace.wait -= ms) > 0 || pace.frames.push(ms) < 60) return;
  const f = pace.frames.sort((a, b) => a - b), mean = f.reduce((a, b) => a + b) / f.length, steady = f[54] - f[6] < 1.5 && mean > 19 && mean < 21; pace.frames = [];
  if (steady) return; // a screen that shows fifty pictures a second
  // When neither the card nor the processor is busy, the screen or the browser sets the pace and there is nothing to gain by giving things up.
  const busy = post.card ? Math.max(post.card, pace.work) : 0;
  pace.slow = mean > (light ? 20 : 18.5) && !(busy && busy < mean * 0.55) ? pace.slow + 1 : 0; pace.quick = mean < 17.5 && !(busy > mean * 0.62) ? pace.quick + 1 : 0;
  const now = renderer.getPixelRatio(), rest = (t) => { pace.slow = pace.quick = 0; pace.wait = t; };
  if (pace.slow > 1) {
    if (pace.raised) { pace.patience = Math.min(300, pace.patience * 2); pace.raised = false; } // that was too much, so do not try again soon
    if (detail > 1) {
      // A computer first paints the mountain in fewer points and sharpens it, which hardly shows. No use when the processor is the slow one.
      if (post.scale > 0.61 && pace.work < mean * 0.75) { post.scale = Math.max(0.6, post.scale * Math.max(0.78, Math.min(0.93, 16 / mean))); return rest(1500); }
      if (mean < 27 || pace.slow < (mean > 45 ? 4 : 9)) return; // still nice to ride, or only a short trouble: everything stays on
    }
    if (now <= FULL * 0.56 && light && scenery.sun.castShadow) { scenery.sun.castShadow = false; crowd.fine = [14, 6]; } // the last thing to give up
    // Costly effects go next, then sharpness, and plain surfaces come last.
    if (detail > 1 || (detail === 1 && now <= FULL * 0.62)) {
      if (!light && (detail === 1 || pace.drops++)) remember(true); // the second time it is the machine
      detail--; showDetail(); return rest(2500);
    }
    const next = Math.max(FULL * 0.55, now * 0.85); if (next !== now) { renderer.setPixelRatio(next); resize(); } rest(1500);
  } else if (pace.quick > pace.patience) {
    if (detail > 1 && post.scale < 1) { post.scale = Math.min(1, post.scale / 0.88); pace.raised = true; }
    else if (detail === 1 && !light && now >= FULL) { detail = 2; post.scale = 0.7; showDetail(); pace.raised = true; pace.drops = Math.max(1, pace.drops); remember(false); } // try the full look again
    else if (now < FULL) { renderer.setPixelRatio(Math.min(FULL, now / 0.85)); resize(); pace.raised = true; }
    rest(1500);
  }
}

let last = performance.now();
renderer.setAnimationLoop((now) => { if (!studio.open) adaptResolution(now - last); const t = performance.now(); frame(Math.min(0.1, Math.max(0, (now - last) / 1000))); pace.work += (performance.now() - t - pace.work) * 0.05; last = now; });

// Used by automated checks: advance the game without waiting for real time.
applySettings();
window.skiGame = { clubs, clubView, careerPage, hide, hideView, hideDog, pubs, pubView, bar, toPub, wild, wildView, photo, pics, shoot, ava, avaView, bobView, dogWork, dogView, teams, teamView, groom, groomView, flight, flyView, winter, folk, winterView, secrets, secretView, parks, parkView, parkRun, toPark, homes, homeView, homeDoor, toHome, records, fun, funView, tag, wheel, match, team, ghostView, get ghost() { return ghost; }, tape, studio, openStudio, sync, shadows, pace,  rescue, rescueView, missions, missionView, givers, helpHere, duels, career, startDuel, interior, effects, sound, leaveRoom, events, eventView, massCourses, enterRace, joinRace, get pack() { return pack; }, get racers() { return racers; }, post, setDetail(n) { detail = n; showDetail(); }, friends, net, vehicles, garage, touch, guide, bigMap, scenery, toTop, placed, THREE, pause, pages, pausePages, settings, get paused() { return paused; },  atmosphere, radar, radio,  panel, body, accounts, goIn, openBag, gain,  tricks, records, get race() { return race; }, get invite() { return invite; }, net, friends, chat, crowd, scene, profile, editor, player, rider, chase, input, renderer, frame, clock, boardLift, toggleGear, get ride() { return ride; }, get ragdoll() { return ragdoll; } };
