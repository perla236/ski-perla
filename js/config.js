// Everything that shapes the feel of the ride lives here.
export const PHYS = {
  gravity: 11,
  stick: 5,            // extra m/s² that keeps you glued over small crests
  drag: 0.0046, tuckDrag: 0.0022,
  friction: 0.035,
  brake: 8,
  pushAccel: 4, pushMax: 6.5,
  chargeTime: 0.5,
  crashImpact: 19, heavyImpact: 15,
  treeCrash: 6,
};

export const WALK = { speed: 3.8, run: 6.8, jump: 4.4, gravity: 13, maxStep: 0.7, hardFall: 13 };

export const STYLES = {
  ski:   { name: 'SKIJE',     carve: 22, grip: 27, response: 8,   pop: 4.8, spin: 5.4, flip: 4.9, dragMul: 1 },
  board: { name: 'SNOWBOARD', carve: 20, grip: 21, response: 5.2, pop: 5.5, spin: 6.0, flip: 5.2, dragMul: 1.07 },
};

// Live multipliers changed from the tuning panel (P).
export const TUNE_DEFS = [
  ['speed', 'Najveća brzina', 0.6, 1.6],
  ['turn', 'Oštrina zavoja', 0.6, 1.6],
  ['jump', 'Visina skoka', 0.5, 2],
  ['gravity', 'Gravitacija', 0.6, 1.4],
  ['spin', 'Brzina rotacije', 0.6, 1.6],
  ['camera', 'Udaljenost kamere', 0.6, 1.8],
  ['powder', 'Dubina pudera', 0, 2],
  ['trail', 'Dubina tragova', 0, 2],
  ['spray', 'Snježni sprej', 0, 2],
  ['fill', 'Zatrpavanje tragova', 0, 5],
];
export const TUNE = Object.fromEntries(TUNE_DEFS.map(([k]) => [k, 1]));

const KEY = 'skigame.tune';
export function loadTune() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    for (const [k, , lo, hi] of TUNE_DEFS) if (saved[k] >= lo && saved[k] <= hi) TUNE[k] = saved[k];
  } catch { /* corrupt or blocked storage: keep defaults */ }
}
export function saveTune() {
  try { localStorage.setItem(KEY, JSON.stringify(TUNE)); } catch { /* storage blocked */ }
}
