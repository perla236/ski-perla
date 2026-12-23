/**
 * Računi za ski igru. Ova skripta živi u tvojoj Google tablici i dira samo nju.
 * Upute su u datoteci UPUTE.md.
 * @OnlyCurrentDoc
 */
const LIST = 'Igraci', MAX_ACCOUNTS = 500, MAX_SAVE = 45000, NEW_PER_HOUR = 30, TRIES = 8;
const HEAD = ['kljuc', 'ime', 'xp', 'novac', 'zadnji put', 'verzija', 'sol', 'krugova', 'otisak', 'igra'];

/** Pokreni ovo jednom iz uređivača: napravi list i traži dopuštenje. */
function postavi() { sheet_(); }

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
  if (q.op !== 'get' && q.op !== 'put') return { ok: false, code: 'bad' };
  const tries = Number(cache.get('t' + key) || 0);
  if (tries >= TRIES) return { ok: false, code: 'wait' };
  if (!row || mark_(String(q.proof)) !== row.mark) { cache.put('t' + key, String(tries + 1), 600); return { ok: false, code: 'wrong' }; }
  if (q.op === 'get') return { ok: true, name: row.name, rev: row.rev, save: row.save };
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
const out_ = (o) => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
