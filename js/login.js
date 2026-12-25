// Sign-in screen before the game and the account box in the menu.
const $ = (id) => document.getElementById(id);

/** Resolves once someone signed in or chose to play as a guest. */
export function signIn(accounts) {
  if (accounts.cloud.on) { $('loginNote').textContent = 'Račun vrijedi na svakom računalu i mobitelu. Nemoj koristiti lozinku koju imaš drugdje. Zaboravljena se ne može vratiti.'; }
  if (accounts.current !== null) return accounts.refresh();
  return new Promise((done) => {
    const say = (text, bad) => { $('loginStatus').textContent = text; $('loginStatus').className = bad ? 'bad' : ''; };
    const names = accounts.names();
    $('loginNames').replaceChildren(...names.map((n) => { const o = document.createElement('option'); o.value = n; return o; }));
    $('loginName').value = names.length === 1 ? names[0] : '';
    $('login').hidden = false; $(names.length === 1 ? 'loginPass' : 'loginName').focus();
    const safe = !!globalThis.crypto?.subtle; // browsers offer it on https and localhost only
    if (!safe) say('Računi ovdje ne rade: igra mora biti na https ili localhost. Možeš igrati kao gost.', true);
    $('loginGo').disabled = $('loginNew').disabled = !safe;
    let busy = false;
    const run = async (job) => {
      if (busy) return;
      busy = true;
      try { if (await job()) { $('login').hidden = true; $('loginPass').value = ''; done(); } } catch (e) { say(e.message, true); }
      busy = false;
    };
    $('loginForm').addEventListener('submit', (e) => { e.preventDefault(); if (safe) run(async () => { say('Provjeravam…'); await accounts.login($('loginName').value, $('loginPass').value); return true; }); });
    $('loginNew').addEventListener('click', () => run(async () => { say('Otvaram račun…'); await accounts.register($('loginName').value, $('loginPass').value); return true; }));
    $('loginGuest').addEventListener('click', () => run(async () => { accounts.guest(); return true; }));
  });
}

/** send(): sends what is not in the sheet yet */
export function accountPanel(accounts, name, save, send = async () => {}) {
  const leave = async () => { save(); $('logout').disabled = true; await Promise.race([send(), new Promise((r) => setTimeout(r, 5000))]); accounts.leaving = true; accounts.logout(); location.reload(); };
  $('accountToggle').textContent = name ? 'Račun: ' + name : 'Gost';
  $('logout').textContent = name ? 'Odjava' : 'Prijava ili novi račun';
  $('accountInfo').textContent = name && accounts.linked(name) ? 'Igra se sprema sama i čeka te na svakom računalu i mobitelu. Prijavi se istim imenom i lozinkom.' : name ? 'Igra se sprema sama, u ovom pregledniku.' : 'Igraš kao gost. Kad otvoriš novi račun, sav napredak prelazi u njega.';
  $('logout').addEventListener('click', leave);
}
