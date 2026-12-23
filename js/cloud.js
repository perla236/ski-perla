// Talks to the script behind the Google sheet that keeps the accounts (google/skripta.gs).
const SAY = { taken: 'To ime je već zauzeto.', wrong: 'Krivo ime ili lozinka.', wait: 'Previše krivih pokušaja. Probaj opet za 10 minuta.', full: 'Trenutno se ne mogu otvarati novi računi.', busy: 'Gužva je, probaj opet.' };
export const OFFLINE = 'Računi se ne javljaju. Provjeri internet i probaj opet, ili igraj kao gost.';
export class Cloud {
  constructor(url, fetcher = (...a) => globalThis.fetch(...a), wait = 20000) { this.url = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url || '') ? url : ''; this.fetcher = fetcher; this.wait = wait; }
  get on() { return !!this.url; }
  /** Answer of the script. Throws an Error with code 'net' when there is none. leaving: the page is closing. */
  async ask(op, data, { leaving = false, wait = this.wait } = {}) {
    let m;
    try {
      const body = JSON.stringify({ op, ...data });
      // Plain text keeps this a simple request; Apps Script cannot answer the check browsers send before others.
      const r = await this.fetcher(this.url, { method: 'POST', body, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, credentials: 'omit', redirect: 'follow', ...(leaving && body.length < 60000 ? { keepalive: true } : { signal: AbortSignal.timeout(wait) }) });
      m = await r.json();
    } catch { m = null; }
    if (!m || typeof m !== 'object') throw Object.assign(new Error(OFFLINE), { code: 'net' });
    if (!m.ok && !['none', 'old'].includes(m.code)) throw Object.assign(new Error(SAY[m.code] || OFFLINE), { code: SAY[m.code] ? m.code : 'net', said: m.code });
    return m;
  }
}

/** Sends the save now and then. accounts.push does the work. */
export class Sync {
  /** state(text): short word for the account box; clash(): someone plays this account elsewhere */
  constructor(accounts, name, { state = () => {}, clash = () => {}, every = 50 } = {}) { Object.assign(this, { accounts, name, state, clash, every }); this.wait = 15; this.busy = false; this.off = !accounts.cloud.on || !accounts.linked(name); }
  update(dt) { if (!this.off && (this.wait -= dt) < 0) this.now(); }
  async now(leaving = false) {
    if (this.off || (this.busy && !leaving) || !this.accounts.linked(this.name)?.dirty) return;
    this.busy = true; this.wait = this.every;
    try { const r = await this.accounts.push(this.name, leaving); if (r === 'clash') { this.off = true; this.state('Ovaj račun igra se i na drugom mjestu, ovdje se više ne sprema.'); this.clash(); } else this.state('Spremljeno.'); }
    catch (e) { if (e.code === 'wrong') this.off = true; this.state(e.code === 'net' || e.code === 'busy' ? 'Nema veze s računima. Čuvam ovdje i šaljem čim se vrati.' : e.message); }
    this.busy = false;
  }
}
