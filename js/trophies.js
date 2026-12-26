// What stands on the shelf at home: twelve cups in bronze, silver and gold, and the medals of the races.
import { courses, medal } from './races.js';
import { levelOf } from './economy.js';
import { STEPS } from './missionsave.js';

const cup = (id, name, what, steps, get) => ({ id, name, what, steps, get });
export const CUPS = [
  cup('gold', 'ZLATO', 'staza sa zlatnom medaljom', [3, 10, 25], ({ medals }) => medals[0]),
  cup('medals', 'MEDALJE', 'osvojenih medalja', [10, 50, 150], ({ p }) => p.stats.medals),
  cup('races', 'UTRKE', 'odvoženih utrka', [10, 50, 200], ({ p }) => p.stats.races),
  cup('combo', 'COMBO', 'bodova u jednom combu', [2000, 8000, 25000], ({ records }) => records.mine.combo),
  cup('duels', 'DVOBOJI', 'pobjeda u dvobojima', [3, 15, 50], ({ p }) => p.career.wins),
  cup('league', 'LIGA', 'liga iznad bronce', [1, 2, 4], ({ p }) => p.career.rank),
  cup('tag', 'LOVICE', 'pobjeda u lovicama i skrivaču', [1, 10, 30], ({ p }) => p.career.tagWins + p.career.hideWins),
  cup('rivals', 'RIVALI', 'planina bez rivala', [1, 3, 6], ({ p }) => Object.values(p.missions.rivals).filter((n) => n >= STEPS).length),
  cup('rakija', 'RAKIJA', 'dostava rakije', [3, 15, 50], ({ p }) => p.missions.rakija),
  cup('tourist', 'TURISTI', 'turista dovedenih kući', [3, 15, 50], ({ p }) => p.missions.turist),
  cup('rescue', 'SPAŠAVANJE', 'spašenih skijaša', [3, 15, 50], ({ p }) => p.stats.rescues),
  cup('level', 'RAZINA', 'razina igrača', [5, 15, 30], ({ p }) => levelOf(p.xp)),
];
/** Gold, silver and bronze races. */
export function medalsOf(records) { const out = [0, 0, 0]; for (const c of courses) { const t = records.mine.times[c.id], i = t === undefined ? -1 : ['zlato', 'srebro', 'bronca'].indexOf(medal(c, t)); if (i >= 0) out[i]++; } return out; }
/** [{ …cup, have, tier: 0..3, next }] */
export function shelf(p, records) { const ctx = { p, records, medals: medalsOf(records) }; return CUPS.map((c) => { const have = c.get(ctx) || 0, tier = c.steps.filter((n) => have >= n).length; return { ...c, have, tier, next: c.steps[tier] ?? null }; }); }
