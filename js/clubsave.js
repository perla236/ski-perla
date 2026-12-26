// What a club is made of: its name, crest and jersey, the goals of the week, and what the save remembers. No page and no scene here.
export const PATTERNS = { band: 'Traka', stripes: 'Pruge', block: 'Dvobojna', shoulders: 'Ramena', split: 'Pola-pola', chevron: 'Strelica', checker: 'Kocke', plain: 'Obična' };
export const SHAPES = ['Štit', 'Krug', 'Šesterokut', 'Romb', 'Ploča', 'Zastavica'], FIELDS = ['Puno', 'Napola', 'Koso', 'Traka', 'Strelica', 'Četiri polja'];
export const SYMBOLS = ['Planina', 'Pahulja', 'Skije', 'Zvijezda', 'Munja', 'Kruna', 'Šapa', 'Vatra', 'Jelka', 'Gondola', 'Lubanja', 'Srce'];
const CUTS = Object.keys(PATTERNS), hex6 = (c) => c.toString(16).padStart(6, '0');
export const DEFAULT_CREST = '0-1-0-d8202f-f4f4f4-0';

/** "shape-field-symbol-colour-colour-jersey" as an object, or null. */
export function readCrest(code) {
  const m = typeof code === 'string' && /^(\d)-(\d)-(\d{1,2})-([0-9a-f]{6})-([0-9a-f]{6})-(\d)$/.exec(code); if (!m) return null;
  const c = { shape: +m[1], field: +m[2], symbol: +m[3], a: parseInt(m[4], 16), b: parseInt(m[5], 16), cut: +m[6] };
  return c.shape < SHAPES.length && c.field < FIELDS.length && c.symbol < SYMBOLS.length && c.cut < CUTS.length ? c : null;
}
export const crestCode = (c) => [c.shape, c.field, c.symbol, hex6(c.a), hex6(c.b), c.cut].join('-');
export const cleanCrest = (code) => (readCrest(code) ? code : null);
/** What the jersey changes on the rider. The jacket underneath keeps its worth, only its looks change. */
export function jerseyOf(code) { const c = readCrest(code); return c ? { jacket: c.a, accent: c.b, pattern: CUTS[c.cut], tagJacket: null, crest: code } : {}; }

export const cleanName = (s) => String(s ?? '').replace(/[^\p{L}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 20).trim();
export const cleanTag = (s) => String(s ?? '').replace(/[^\p{L}\p{N}]/gu, '').toUpperCase().slice(0, 4);
export const cleanCode = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
export const isId = (s) => typeof s === 'string' && /^k[0-9a-f]{8}$/.test(s);
/** A club as others may tell it: { id, name, tag, crest } or null. */
export function cleanBadge(b) { const name = cleanName(b?.name), tag = cleanTag(b?.tag), crest = cleanCrest(b?.crest); return isId(b?.id) && name.length >= 3 && tag.length >= 2 && crest ? { id: b.id, name, tag, crest } : null; }

// ---- Goals of the week, the same for every club
const POOL = [
  [['km', 40000, 120000, 300000], ['drop', 8000, 25000, 70000], ['powder', 5000, 15000, 40000], ['lifts', 15, 45, 120], ['jumps', 60, 180, 450]],
  [['points', 40000, 120000, 300000], ['spins', 30, 90, 250], ['flips', 20, 60, 150], ['grabs', 30, 90, 250], ['rails', 20, 60, 150]],
  [['races', 10, 30, 80], ['medals', 6, 18, 50], ['events', 6, 18, 45], ['duels', 5, 15, 40]],
];
export const clubGoals = (week) => POOL.map((l) => { const [metric, ...steps] = l[((week % l.length) + l.length) % l.length]; return { metric, steps }; });
export const STEP_PAY = [{ money: 150, xp: 80 }, { money: 300, xp: 160 }, { money: 600, xp: 300 }], PLACE_PAY = [800, 500, 300], STEP_NAMES = ['BRONCA', 'SREBRO', 'ZLATO'];
export const MOST = 30;
export const stepOf = (goal, v) => goal.steps.filter((n) => v >= n).length;

// ---- What is saved
const whole = (v, max) => (Number.isFinite(v) && v > 0 ? Math.min(max, Math.floor(v)) : 0), three = (l, max) => [0, 1, 2].map((i) => whole(l?.[i], max));
const cleanPaid = (p) => ({ n: whole(p?.n, 1e6), t: three(p?.t, 3), place: p?.place === true });
export const freshWeek = (n) => ({ n, v: [0, 0, 0], p: 0 });
/** The week is counted for everybody, so a club can be joined at any time. */
export function cleanClub(s) {
  s = s && typeof s === 'object' ? s : {}; const badge = cleanBadge(s);
  return { ...(badge || { id: '', name: '', tag: '', crest: null }), on: s.on !== false, week: { n: whole(s.week?.n, 1e6), v: three(s.week?.v, 3e6), p: whole(s.week?.p, 2e4) }, paid: cleanPaid(s.paid), before: cleanPaid(s.before) };
}
