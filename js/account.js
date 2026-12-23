// Accounts on this computer: the name, a salted password hash and the save. Nothing leaves the browser.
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
const cleanSave = (s) => ({ ...cleanProfile(s), records: cleanRecords(s?.records) });

export class Accounts {
  constructor(storage = globalThis.localStorage, session = globalThis.sessionStorage, crypto = globalThis.crypto) { Object.assign(this, { storage, session, crypto }); }

  async hash(password, salt, rounds) {
    const key = await this.crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
    return hex(await this.crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(salt), iterations: rounds }, key, 256));
  }
  read(name) {
    const a = parse(this.storage.getItem(keyOf(name))), auth = cleanAuth(a?.auth);
    return auth && cleanNick(a.name) ? { name: cleanNick(a.name), auth, save: cleanSave(a.save) } : null;
  }
  write(a) { this.storage.setItem(keyOf(a.name), JSON.stringify({ name: a.name, auth: a.auth, save: a.save })); }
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
    this.write({ name, auth, save });
    this.storage.removeItem(PROFILE); this.storage.removeItem(RECORDS); // moved into the account
    this.session.setItem(SESSION, name);
  }
  async login(name, password) {
    const a = this.read(name), bad = new Error('Krivo ime ili lozinka.');
    if (!a) throw bad;
    if ((await this.hash(password, a.auth.salt, a.auth.rounds)) !== a.auth.hash) throw bad;
    this.session.setItem(SESSION, a.name);
  }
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
    if (!a) return { name: '', load: () => parse(this.storage.getItem(PROFILE)), save: (p) => this.storage.setItem(PROFILE, JSON.stringify(p)), records: this.storage };
    return {
      name: a.name, load: () => a.save,
      save: (p) => { a.save = { ...p, records: a.save.records }; this.write(a); },
      records: { getItem: () => JSON.stringify(a.save.records), setItem: (_, text) => { a.save.records = JSON.parse(text); this.write(a); } },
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
