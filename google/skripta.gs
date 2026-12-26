/**
 * Računi za ski igru. Ova skripta živi u tvojoj Google tablici i dira samo nju.
 * Upute su u datoteci UPUTE.md.
 * @OnlyCurrentDoc
 */
const LIST = 'Igraci', MAX_ACCOUNTS = 500, MAX_SAVE = 45000, NEW_PER_HOUR = 30, TRIES = 8;
const BOARD = 'Rekordi', MAX_RECORDS = 6000, MAX_COURSES = 40, MAX_GHOST = 45000, TOP = 10;
const BOARD_HEAD = ['kljuc', 'staza', 'ime', 'rezultat', 'kada', 'duh'];
const CLUBS = 'Klubovi', PEOPLE = 'Clanovi', MAX_CLUBS = 100, MAX_PEOPLE = 30, CLUBS_PER_HOUR = 10;
const CLUB_HEAD = ['kljuc', 'ime', 'kratica', 'clanova', 'bodova ovaj tjedan', 'ukupno', 'stanje'], PEOPLE_HEAD = ['kljuc', 'klub', 'ime', 'bodova ovaj tjedan', 'stanje'];
const HEAD = ['kljuc', 'ime', 'xp', 'novac', 'zadnji put', 'verzija', 'sol', 'krugova', 'otisak', 'igra'];

/** Pokreni ovo jednom iz uređivača: napravi list i traži dopuštenje. */
function postavi() { sheet_(); board_(); list_(CLUBS, CLUB_HEAD); list_(PEOPLE, PEOPLE_HEAD); }

function doGet() { return out_({ ok: true, game: 'skigame' }); }
function doPost(e) {
  let q;
  try { q = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, code: 'bad' }); }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return out_({ ok: false, code: 'busy' });
  try { return out_(answer_(q)); } catch (err) { console.error(err); return out_({ ok: false, code: 'error' }); } finally { lock.releaseLock(); }
}

function answer_(q) {
  const name = String(q && q.name || '').trim();
  if (name.length < 2 || name.length > 16) return { ok: false, code: 'bad' };
  const sh = sheet_(), key = 'n:' + name.toLowerCase(), row = find_(sh, key), cache = CacheService.getScriptCache();
  if (q.op === 'salt') return row ? { ok: true, name: row.name, salt: row.salt, rounds: row.rounds } : { ok: false, code: 'none' };
  if (q.op === 'new') {
    if (row) return { ok: false, code: 'taken' };
    const made = Number(cache.get('new') || 0);
    if (made >= NEW_PER_HOUR || sh.getLastRow() > MAX_ACCOUNTS) return { ok: false, code: 'full' };
    if (!/^[0-9a-f]{32}$/.test(q.salt) || !(q.rounds >= 10000 && q.rounds <= 1000000) || !/^[0-9a-f]{64}$/.test(q.proof) || !fine_(q.save)) return { ok: false, code: 'bad' };
    cache.put('new', String(made + 1), 3600);
    write_(sh, sh.getLastRow() + 1, { key: key, name: name, salt: q.salt, rounds: q.rounds, mark: mark_(q.proof), rev: 1, save: q.save });
    return { ok: true, rev: 1 };
  }
  if (q.op === 'top') return top_(key);
  if (q.op === 'ghost') return ghost_(q);
  if (q.op === 'club' && q.act === 'list') return clubs_(null, week_(q.w));
  if (q.op !== 'get' && q.op !== 'put' && q.op !== 'rec' && q.op !== 'club') return { ok: false, code: 'bad' };
  const tries = Number(cache.get('t' + key) || 0);
  if (tries >= TRIES) return { ok: false, code: 'wait' };
  if (!row || mark_(String(q.proof)) !== row.mark) { cache.put('t' + key, String(tries + 1), 600); return { ok: false, code: 'wrong' }; }
  if (q.op === 'get') return { ok: true, name: row.name, rev: row.rev, save: row.save };
  if (q.op === 'rec') return record_(key, q);
  if (q.op === 'club') return club_(key, q, cache);
  if (!fine_(q.save)) return { ok: false, code: 'bad' };
  if (q.rev !== row.rev && !q.force) return { ok: false, code: 'old', rev: row.rev, save: row.save };
  row.rev += 1; row.save = q.save; write_(sh, row.at, row);
  return { ok: true, rev: row.rev };
}

const fine_ = (s) => !!s && typeof s === 'object' && !Array.isArray(s) && JSON.stringify(s).length <= MAX_SAVE;
/** U tablici stoji samo otisak otiska: ni ti ne možeš iz nje saznati lozinku. */
const mark_ = (proof) => Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, proof).map((b) => ((b + 256) % 256).toString(16).padStart(2, '0')).join('');
function sheet_() {
  const book = SpreadsheetApp.getActive(); let sh = book.getSheetByName(LIST);
  if (!sh) { sh = book.insertSheet(LIST); sh.getRange(1, 1, 1, HEAD.length).setValues([HEAD]).setFontWeight('bold'); sh.setFrozenRows(1); }
  return sh;
}
function find_(sh, key) {
  const n = sh.getLastRow() - 1; if (n < 1) return null;
  const i = sh.getRange(2, 1, n, 1).getValues().findIndex((r) => r[0] === key); if (i < 0) return null;
  const v = sh.getRange(i + 2, 1, 1, HEAD.length).getValues()[0];
  return { at: i + 2, key: key, name: String(v[1]).slice(2), rev: Number(v[5]), salt: String(v[6]).slice(2), rounds: Number(v[7]), mark: String(v[8]).slice(2), save: JSON.parse(v[9]) };
}
/** Slova ispred vrijednosti (n: i: s: o:) čuvaju tablicu da ništa ne shvati kao broj ili formulu. */
function write_(sh, at, r) {
  sh.getRange(at, 1, 1, HEAD.length).setValues([[r.key, 'i:' + r.name, Number(r.save.xp) || 0, Number(r.save.money) || 0, new Date(), r.rev, 's:' + r.salt, r.rounds, 'o:' + r.mark, JSON.stringify(r.save)]]);
}

// ---- Rekordi ekipe: jedan redak po igraču i stazi, uz najbolju vožnju ide i njezin duh
const course_ = (c) => typeof c === 'string' && /^[a-z][a-z0-9-]{1,23}$/.test(c);
/** Combo je bolji što je veći, vrijeme što je manje. */
const better_ = (c, a, b) => (c === 'combo' ? a > b : a < b);
function board_() {
  const book = SpreadsheetApp.getActive(); let sh = book.getSheetByName(BOARD);
  if (!sh) { sh = book.insertSheet(BOARD); sh.getRange(1, 1, 1, BOARD_HEAD.length).setValues([BOARD_HEAD]).setFontWeight('bold'); sh.setFrozenRows(1); }
  return sh;
}
/** Svi rezultati bez duhova: { at, key, c, nick, v, t } */
function rows_() {
  const sh = board_(), n = sh.getLastRow() - 1; if (n < 1) return [];
  return sh.getRange(2, 1, n, 5).getValues().map((r, i) => ({ at: i + 2, key: String(r[0]), c: String(r[1]).slice(2), nick: String(r[2]).slice(2), v: Number(r[3]), t: Math.round(new Date(r[4]).getTime() / 1000) || 0 })).filter((r) => course_(r.c) && r.v > 0);
}
function lists_() {
  const by = {}; for (const r of rows_()) (by[r.c] = by[r.c] || []).push(r);
  for (const c in by) by[c].sort((a, b) => (better_(c, a.v, b.v) ? -1 : better_(c, b.v, a.v) ? 1 : a.t - b.t));
  return by;
}
/** Najboljih deset na svakoj stazi i moje mjesto. */
function top_(key) {
  const by = lists_(), out = {};
  for (const c in by) { const i = by[c].findIndex((r) => r.key === c + '|' + key); out[c] = { top: by[c].slice(0, TOP).map((r) => [r.nick, r.v, r.t]), n: by[c].length, me: i < 0 ? null : [i + 1, by[c][i].v] }; }
  return { ok: true, board: out };
}
/** Duh vozača na nekom mjestu. */
function ghost_(q) {
  if (!course_(q.c) || !(q.place >= 1 && q.place <= MAX_RECORDS)) return { ok: false, code: 'bad' };
  const r = (lists_()[q.c] || [])[q.place - 1]; if (!r) return { ok: false, code: 'none' };
  return { ok: true, nick: r.nick, v: r.v, ghost: String(board_().getRange(r.at, 6, 1, 1).getValues()[0][0]).slice(2) };
}
function record_(key, q) {
  const v = Number(q.v), nick = String(q.nick || '').replace(/[^\p{L}\p{N} _.\-]/gu, '').trim().slice(0, 16), ghost = String(q.ghost || '');
  if (!course_(q.c) || !(v > 0 && v < 1e7) || !nick || ghost.length > MAX_GHOST || !/^[A-Za-z0-9+\/=.]*$/.test(ghost)) return { ok: false, code: 'bad' };
  const sh = board_(), id = q.c + '|' + key, all = rows_(), old = all.find((r) => r.key === id);
  if (!old && (all.length >= MAX_RECORDS || all.filter((r) => r.key.slice(r.key.indexOf('|') + 1) === key).length >= MAX_COURSES)) return { ok: false, code: 'full' };
  if (!old || better_(q.c, v, old.v)) sh.getRange(old ? old.at : sh.getLastRow() + 1, 1, 1, BOARD_HEAD.length).setValues([[id, 's:' + q.c, 'i:' + nick, v, new Date(), 'd:' + ghost]]);
  return top_(key);
}

// ---- Klubovi: jedan redak po klubu i jedan po igraču. Igrač šalje koliko je dosad skupio ovaj tjedan, a klubu se pribroji samo razlika.
function list_(name, head) {
  const book = SpreadsheetApp.getActive(); let sh = book.getSheetByName(name);
  if (!sh) { sh = book.insertSheet(name); sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold'); sh.setFrozenRows(1); }
  return sh;
}
/** Tjedan od ponedjeljka. Igračev sat smije odstupati najviše tjedan, zbog ponoći u drugoj zoni. */
function week_(w) { const now = Math.floor((Math.floor(Date.now() / 864e5) + 3) / 7); return Number.isInteger(w) && Math.abs(w - now) <= 1 ? w : now; }
const none_ = () => [0, 0, 0, 0];
const sum_ = (a, b) => a.map((v, i) => v + b[i]);
/** s: { w: tjedan, a: [cilj, cilj, cilj, bodovi], l: isto za prošli tjedan } */
function turn_(s, w) { if (s.w < w) { s.l = s.w === w - 1 ? s.a : none_(); s.a = none_(); s.w = w; } return s; }
function load_(name, head) {
  const sh = list_(name, head), n = sh.getLastRow() - 1; if (n < 1) return [];
  return sh.getRange(2, 1, n, head.length).getValues().map((r, i) => { try { return { at: i + 2, key: String(r[0]), one: String(r[1]).slice(2), two: String(r[2]).slice(2), s: JSON.parse(r[head.length - 1]) }; } catch (e) { return null; } }).filter((r) => r && r.key);
}
function keepClub_(c, people) { const sh = list_(CLUBS, CLUB_HEAD); if (!c.at) c.at = sh.getLastRow() + 1; sh.getRange(c.at, 1, 1, CLUB_HEAD.length).setValues([[c.key, 'i:' + c.one, 't:' + c.two, people.filter((p) => p.one === c.key).length, c.s.a[3], c.s.t, JSON.stringify(c.s)]]); }
function keepMan_(p) { const sh = list_(PEOPLE, PEOPLE_HEAD); if (!p.at) p.at = sh.getLastRow() + 1; sh.getRange(p.at, 1, 1, PEOPLE_HEAD.length).setValues([[p.key, 'k:' + p.one, 'i:' + p.two, p.s.a[3], JSON.stringify(p.s)]]); }
/** Redak ostaje prazan: brisanje bi pomaknulo ostale. */
function dropClub_(c) { list_(CLUBS, CLUB_HEAD).getRange(c.at, 1, 1, CLUB_HEAD.length).setValues([['', '', '', '', '', '', '']]); }
const crest_ = (c) => typeof c === 'string' && /^\d-\d-\d{1,2}-[0-9a-f]{6}-[0-9a-f]{6}-\d$/.test(c);
/** Popis klubova i, za prijavljenog člana, njegov klub. */
function clubs_(key, w, clubs, people) {
  clubs = clubs || load_(CLUBS, CLUB_HEAD); people = people || load_(PEOPLE, PEOPLE_HEAD); for (const x of clubs.concat(people)) turn_(x.s, w);
  const count = {}; for (const p of people) if (p.one) count[p.one] = (count[p.one] || 0) + 1;
  const me = key && people.find((p) => p.key === key), c = me && me.one && clubs.find((x) => x.key === me.one);
  return { ok: true, clubs: clubs.map((x) => ({ id: x.key, name: x.one, tag: x.two, crest: x.s.c, open: x.s.o, n: count[x.key] || 0, p: x.s.a[3], last: x.s.l[3], total: x.s.t })),
    club: !c ? null : { id: c.key, name: c.one, tag: c.two, crest: c.s.c, open: c.s.o, code: c.s.k, boss: c.s.b === key, w: c.s.w, v: c.s.a.slice(0, 3), p: c.s.a[3], lastV: c.s.l.slice(0, 3), last: c.s.l[3], total: c.s.t, did: me.s.a.some((v) => v > 0), didLast: me.s.l.some((v) => v > 0),
      people: people.filter((p) => p.one === c.key).map((p) => ({ key: p.s.id, nick: p.two, p: p.s.a[3], boss: p.key === c.s.b, me: p.key === key })) } };
}
function club_(key, q, cache) {
  const nick = String(q.nick || '').replace(/[^\p{L}\p{N} _.\-]/gu, '').trim().slice(0, 16), got = [].concat(q.v, q.p), most = [3e6, 3e6, 3e6, 2e4];
  if (!nick || got.length !== 4 || !got.every((v, i) => Number.isInteger(v) && v >= 0 && v <= most[i]) || q.w !== week_(q.w)) return { ok: false, code: 'bad' };
  const w = q.w, clubs = load_(CLUBS, CLUB_HEAD), people = load_(PEOPLE, PEOPLE_HEAD), no = (code) => ({ ok: false, code: code }), word = (n) => { let s = ''; while (s.length < n) s += 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]; return s; };
  let me = people.find((p) => p.key === key), club = me && me.one ? clubs.find((c) => c.key === me.one) : null; const put = q.club || {};
  if (!me) { if (q.act !== 'new' && q.act !== 'join') return clubs_(key, w, clubs, people); me = { key: key, one: '', two: nick, s: { id: word(8), w: w, a: none_(), l: none_(), n: w, h: none_() } }; }
  // h: koliko je igrač javio dosad (tjedan n). Vrijedi i izvan kluba, pa se isti bod nikad ne broji dvaput.
  if (w > me.s.n) { me.s.n = w; me.s.h = none_(); }
  const more = w === me.s.n ? got.map((v, i) => Math.max(0, v - me.s.h[i])) : none_(); if (w === me.s.n) me.s.h = me.s.h.map((v, i) => Math.max(v, got[i]));
  if (club && more.some((v) => v > 0)) {
    for (const x of [club, me]) { turn_(x.s, w); if (x.s.w === w) x.s.a = sum_(x.s.a, more); else if (x.s.w === w + 1) x.s.l = sum_(x.s.l, more); }
    club.s.t += more[3];
  }
  const enter = (id) => { me.one = id; me.s.w = w; me.s.a = none_(); me.s.l = none_(); };
  /** Tko ode, za njim ostaju bodovi. Vodstvo prelazi na najvrjednijeg, a prazan klub nestaje. */
  const exit = (p, c) => { p.one = ''; const rest = people.filter((x) => x.one === c.key); if (!rest.length) { dropClub_(c); clubs.splice(clubs.indexOf(c), 1); return; } if (c.s.b === p.key) c.s.b = rest.sort((a, b) => b.s.a[3] + b.s.l[3] - a.s.a[3] - a.s.l[3])[0].key; };
  me.two = nick;
  if (q.act === 'new') {
    const name = String(put.name || '').trim(), tag = String(put.tag || ''), made = Number(cache.get('club') || 0), low = (s) => s.toLowerCase();
    if (club) return no('member'); if (name.length > 20 || !/^[\p{L}\p{N}][\p{L}\p{N} _.\-]{2,}$/u.test(name) || !/^[\p{L}\p{N}]{2,4}$/u.test(tag) || !crest_(put.crest)) return no('bad');
    if (clubs.some((c) => low(c.one) === low(name) || low(c.two) === low(tag))) return no('taken'); if (clubs.length >= MAX_CLUBS || made >= CLUBS_PER_HOUR) return no('many');
    cache.put('club', String(made + 1), 3600); let id = 'k'; while (id.length < 9) id += Math.floor(Math.random() * 16).toString(16);
    club = { key: id, one: name, two: tag.toUpperCase(), s: { c: put.crest, o: put.open === true, k: word(6), b: key, t: 0, w: w, a: none_(), l: none_() } }; clubs.push(club); enter(id); if (!me.at) people.push(me);
  } else if (q.act === 'join') {
    if (club) return no('member'); club = clubs.find((c) => c.key === q.id); if (!club) return no('none'); if (!club.s.o && String(q.code) !== club.s.k) { const t = 'k' + key, n = Number(cache.get(t) || 0); if (n >= 20) return no('wait'); cache.put(t, String(n + 1), 600); return no('code'); }
    if (people.filter((p) => p.one === club.key).length >= MAX_PEOPLE) return no('clubfull'); enter(club.key); if (!me.at) people.push(me);
  } else if (q.act === 'leave') { if (club) { exit(me, club); if (clubs.indexOf(club) < 0) club = null; } }
  else if (q.act === 'kick' || q.act === 'edit') {
    if (!club) return no('none'); if (club.s.b !== key) return no('boss');
    if (q.act === 'edit') { if (!crest_(put.crest)) return no('bad'); club.s.c = put.crest; club.s.o = put.open === true; }
    else { const p = people.find((x) => x.s.id === q.key && x.one === club.key && x !== me); if (p) { p.one = ''; club.s.k = word(6); keepMan_(p); } }
  } else if (q.act !== 'see') return no('bad');
  if (club) keepClub_(club, people); keepMan_(me);
  return clubs_(key, w, clubs, people);
}
const out_ = (o) => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
