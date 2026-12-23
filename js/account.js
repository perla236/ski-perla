// Accounts: the name, a salted password hash and the save, kept in this browser and, when js/sheetlink.js has a link, in a shared Google sheet.
// The password itself never leaves the browser.
// The password keeps others out of your account in the game; it does not encrypt what the browser stores.
import { cleanNick, cleanProfile } from './profile.js';
import { cleanRecords } from './records.js';

const PREFIX = 'skigame.account.', SESSION = 'skigame.session', PROFILE = 'skigame.profile', RECORDS = 'skigame.records';
export const ROUNDS = 210000, MIN_PASSWORD = 4;
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const bytes = (s) => new Uint8Array(s.match(/../g).map((h) => parseInt(h, 16)));
const keyOf = (name) => PREFIX + cleanNick(name).toLowerCase();
const parse = (text) => { try { return JSON.parse(text); } catch { return null; } };
const cleanAuth = (a) => (a && /^[0-9a-f]{32}$/.test(a.salt) && /^[0-9a-f]{64}$/.test(a.hash) && Number.isInteger(a.rounds) && a.rounds >= 10000 && a.rounds <= 1000000 ? { salt: a.salt, hash: a.hash, rounds: a.rounds } : null);
const cleanLink = (c) => (c && Number.isInteger(c.rev) && c.rev > 0 ? { rev: c.rev, dirty: !!c.dirty } : null);
/** The save without the room PIN, which belongs to the crew. */
const outgoing = ({ pin, ...save }) => save;
const cleanSave = (s) => ({ ...cleanProfile(s), records: cleanRecords(s?.records) });

export class Accounts {
  constructor(storage = globalThis.localStorage, session = globalThis.sessionStorage, crypto = globalThis.crypto, cloud = { on: false }) { Object.assign(this, { storage, session, crypto, cloud }); }

  async hash(password, salt, rounds) {
    const key = await this.crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
    return hex(await this.crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(salt), iterations: rounds }, key, 256));
  }
  read(name) {
    const a = parse(this.storage.getItem(keyOf(name))), auth = cleanAuth(a?.auth);
    return auth && cleanNick(a.name) ? { name: cleanNick(a.name), auth, save: cleanSave(a.save), cloud: cleanLink(a.cloud) } : null;
  }
  write(a) { this.storage.setItem(keyOf(a.name), JSON.stringify({ name: a.name, auth: a.auth, save: a.save, ...(a.cloud ? { cloud: a.cloud } : {}) })); }
  /** { rev, dirty } of an account that is also in the sheet, or null. */
  linked(name) { return this.read(name)?.cloud || null; }
  /** Account names on this computer. */
  names() {
    const out = [];
    for (let i = 0; i < this.storage.length; i++) { const k = this.storage.key(i); if (k.startsWith(PREFIX)) out.push(cleanNick(parse(this.storage.getItem(k))?.name)); }
    return out.filter(Boolean).sort();
  }

  /** New account. Takes over what was played as a guest here. Throws an Error with a message for the player. */
  async register(name, password) {
    name = cleanNick(name);
    if (name.length < 2) throw new Error('Ime mora imati bar 2 znaka.');
    if (password.length < MIN_PASSWORD) throw new Error(`Lozinka mora imati bar ${MIN_PASSWORD} znaka.`);
    if (this.storage.getItem(keyOf(name))) throw new Error('To ime je zauzeto na ovom računalu.');
    const salt = hex(this.crypto.getRandomValues(new Uint8Array(16))), auth = { salt, hash: await this.hash(password, salt, ROUNDS), rounds: ROUNDS };
    const guest = parse(this.storage.getItem(PROFILE)), save = cleanSave({ ...guest, records: parse(this.storage.getItem(RECORDS)) });
    if (!guest?.nick || /^Skijaš \d+$/.test(guest.nick)) save.nick = name;
    const a = { name, auth, save };
    if (this.cloud.on) a.cloud = { rev: (await this.cloud.ask('new', { name, salt, rounds: ROUNDS, proof: auth.hash, save: outgoing(save) })).rev, dirty: false };
    this.write(a);
    this.storage.removeItem(PROFILE); this.storage.removeItem(RECORDS); // moved into the account
    this.session.setItem(SESSION, name);
  }
  async login(name, password) {
    const a = this.read(name), bad = new Error('Krivo ime ili lozinka.');
    if (this.cloud.on && await this.cloudLogin(cleanNick(name), password, a)) return;
    if (!a) throw bad;
    if ((await this.hash(password, a.auth.salt, a.auth.rounds)) !== a.auth.hash) throw bad;
    if (this.cloud.on && !a.cloud) { // played here before there was a sheet
      try { a.cloud = { rev: (await this.cloud.ask('new', { name: a.name, ...a.auth, hash: undefined, proof: a.auth.hash, save: outgoing(a.save) })).rev, dirty: false }; this.write(a); } catch { /* stays on this computer, tried again next time */ }
    }
    this.session.setItem(SESSION, a.name);
  }
  /** True when the sheet let the player in. a: the account of that name on this computer, if any. */
  async cloudLogin(name, password, a) {
    let s; try { s = await this.cloud.ask('salt', { name }); } catch (e) { if (a) return false; throw e; }
    if (!s.ok) return false;
    const auth = cleanAuth({ salt: s.salt, rounds: s.rounds, hash: await this.hash(password, String(s.salt).match(/^[0-9a-f]{32}$/) ? s.salt : '00', Math.min(1e6, Number(s.rounds) || ROUNDS)) });
    if (!auth) return false;
    let got; try { got = await this.cloud.ask('get', { name, proof: auth.hash }); } catch (e) { if (a && ((e.code === 'net' || e.code === 'busy') || (!a.cloud && a.auth.hash !== auth.hash))) return false; throw e; }
    if (a && a.auth.hash !== auth.hash) this.storage.setItem(keyOf(name) + '.staro', this.storage.getItem(keyOf(name))); // somebody else's account of that name on this computer
    this.take(cleanNick(got.name) || name, auth, got, a?.auth.hash === auth.hash ? a : null);
    this.session.setItem(SESSION, cleanNick(got.name) || name);
    return true;
  }
  /** Keeps the better of the save in the sheet and the unsent one here. */
  take(name, auth, got, here) {
    const there = cleanSave(got.save), mine = here && (!here.cloud || here.cloud.dirty) && (here.cloud?.rev === got.rev || here.save.xp > there.xp);
    this.write({ name, auth, save: mine ? here.save : { ...there, pin: here?.save.pin || '' }, cloud: { rev: got.rev, dirty: !!mine } });
  }
  /** Fetches what was played on another computer. Quiet when there is no connection. */
  async refresh(wait = 6000) {
    const name = this.current, a = name && this.cloud.on ? this.read(name) : null; if (!a?.cloud) return;
    try { this.take(a.name, a.auth, await this.cloud.ask('get', { name: a.name, proof: a.auth.hash }, { wait }), a); } catch { /* the copy here will do */ }
  }
  /** Sends the save to the sheet. Returns 'clash' when a better one is there already. */
  async push(name, leaving = false) {
    const a = this.read(name), body = { name: a.name, proof: a.auth.hash, rev: a.cloud.rev, save: outgoing(a.save) }, sent = JSON.stringify(a.save);
    let r = await this.cloud.ask('put', body, { leaving });
    if (r.code === 'old') { if (cleanSave(r.save).xp > a.save.xp) return 'clash'; r = await this.cloud.ask('put', { ...body, rev: r.rev, force: true }, { leaving }); }
    if (!r.ok) return 'clash';
    const now = this.read(name); this.linkedAs(now, { rev: r.rev, dirty: JSON.stringify(now.save) !== sent });
    return '';
  }
  linkedAs(a, link) { a.cloud = link; this.write(a); if (this.live?.name === a.name) this.live.cloud = link; }
  logout() { this.session.removeItem(SESSION); }
  /** Name of the signed-in account, '' for a guest, null when nobody chose yet. */
  get current() {
    const s = this.session.getItem(SESSION);
    return s === null ? null : s && this.read(s) ? s : s === '' ? '' : null;
  }
  guest() { this.session.setItem(SESSION, ''); }

  /** Where the game keeps the profile and the records of whoever is playing. */
  store() {
    const a = this.current ? this.read(this.current) : null;
    this.live = a;
    if (!a) return { name: '', load: () => parse(this.storage.getItem(PROFILE)), save: (p) => this.storage.setItem(PROFILE, JSON.stringify(p)), records: this.storage };
    let last = JSON.stringify(a.save);
    const keep = () => { const now = JSON.stringify(a.save); if (a.cloud && now !== last) a.cloud.dirty = true; last = now; this.write(a); };
    return {
      name: a.name, load: () => a.save,
      save: (p) => { a.save = { ...p, records: a.save.records }; keep(); },
      records: { getItem: () => JSON.stringify(a.save.records), setItem: (_, text) => { a.save.records = JSON.parse(text); keep(); } },
    };
  }

  export(name) {
    const a = this.read(name);
    if (!a) return null;
    const { pin, ...save } = a.save; // the room PIN belongs to the crew, not to the file
    return JSON.stringify({ game: 'skigame', format: 1, name: a.name, auth: a.auth, save }, null, 1);
  }
  /** Checks a save file. Returns the account in it and the one it would replace here, if any. */
  inspect(text) {
    const f = text.length < 300000 ? parse(text) : null, auth = cleanAuth(f?.auth), name = cleanNick(f?.name);
    if (f?.game !== 'skigame' || f.format !== 1 || !auth || name.length < 2 || !f.save) throw new Error('To nije spremljena igra.');
    const here = this.read(name);
    if (here && here.auth.hash !== auth.hash) throw new Error(`Na ovom računalu već postoji drugi račun ${name}.`);
    return { account: { name, auth, save: { ...cleanSave(f.save), pin: here?.save.pin || '' } }, here };
  }
}
