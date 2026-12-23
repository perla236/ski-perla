/**
 * Računi za ski igru. Ova skripta živi u tvojoj Google tablici i dira samo nju.
 * Upute su u datoteci UPUTE.md.
 * @OnlyCurrentDoc
 */
const LIST = 'Igraci', MAX_ACCOUNTS = 500, MAX_SAVE = 45000, NEW_PER_HOUR = 30, TRIES = 8;
const BOARD = 'Rekordi', MAX_RECORDS = 6000, MAX_COURSES = 40, MAX_GHOST = 45000, TOP = 10;
const BOARD_HEAD = ['kljuc', 'staza', 'ime', 'rezultat', 'kada', 'duh'];
const HEAD = ['kljuc', 'ime', 'xp', 'novac', 'zadnji put', 'verzija', 'sol', 'krugova', 'otisak', 'igra'];

/** Pokreni ovo jednom iz uređivača: napravi list i traži dopuštenje. */
function postavi() { sheet_(); board_(); }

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
  if (q.op !== 'get' && q.op !== 'put' && q.op !== 'rec') return { ok: false, code: 'bad' };
  const tries = Number(cache.get('t' + key) || 0);
  if (tries >= TRIES) return { ok: false, code: 'wait' };
  if (!row || mark_(String(q.proof)) !== row.mark) { cache.put('t' + key, String(tries + 1), 600); return { ok: false, code: 'wrong' }; }
  if (q.op === 'get') return { ok: true, name: row.name, rev: row.rev, save: row.save };
  if (q.op === 'rec') return record_(key, q);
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
const out_ = (o) => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
