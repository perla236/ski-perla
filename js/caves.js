// The six caves: what each of them is about, what stands in it and what blocks the way. No rendering.
export const CAVE = [13, 17, 5]; // metres one can walk in; the rock itself bulges further out
/** By mountain, in the order of CAVES in world.js. */
export const THEMES = [
  { id: 'ice', name: 'LEDENA DVORANA', hello: 'led pjeva kad stojiš mirno' }, { id: 'smugglers', name: 'ŠVERCERSKA ŠPILJA', hello: 'miriše na rakiju i stare tajne' },
  { id: 'crystal', name: 'KRISTALNA ŠPILJA', hello: 'svijetli i bez baterije' }, { id: 'mine', name: 'STARI RUDNIK', hello: 'pazi na glavu' },
  { id: 'mammoth', name: 'MAMUTOVA ŠPILJA', hello: 'čeka te već deset tisuća godina' }, { id: 'den', name: 'YETIJEV BRLOG', hello: 'netko ovdje spava' },
];
/** Half sizes on the floor and height of what cannot be walked through. */
export const BLOCKS = { chest: [0.62, 0.42, 0.9], rock: [0.95, 0.85, 1.6], pillar: [0.7, 0.7, 5], crystals: [0.8, 0.75, 1.9], keg: [0.36, 0.36, 0.95], crates: [0.7, 0.5, 1.2], cart: [0.7, 1.05, 1.3], props: [0.2, 0.2, 5], mammoth: [1.5, 2.9, 3], nest: [1.7, 1.35, 0.7], loot: [1.1, 0.5, 1.9], throne: [1, 0.8, 2.6], camp: [0.75, 0.75, 0.5] };
const Q = Math.PI / 2;
const INSIDE = {
  ice: (put) => { put('throne', 0, -7.2); for (const [x, z] of [[-3.6, -3.4], [3.7, -2.6], [-4, 1.8], [4.1, 2.6]]) put('pillar', x, z); put('chest', 3.2, -6.6, -0.5); },
  smugglers: (put) => { for (const [x, z] of [[-5.6, -5.4], [-4.8, -5.6], [-5.6, -4.6], [5.6, 0.2], [5.6, 1.1]]) put('keg', x, z); put('crates', -5.2, -1.8, Q); put('crates', 4.9, -3.4, 0.4); put('crates', 5.2, 3.4, Q); put('camp', -0.4, -1.4); put('chest', 1.2, -7.1, 0.2); },
  crystal: (put) => { for (const [x, z, t] of [[-4.9, -5.2, 0.4], [4.8, -4.6, 2], [-5.1, 0.4, 1.1], [5, 1.6, 3.3], [-2.4, -7, 5], [2.9, -7.2, 0.9]]) put('crystals', x, z, 0, { turn: t }); put('chest', 0.2, -6.7); },
  mine: (put) => { put('cart', 0, -2.4); for (const z of [-5, -0.4, 4.2]) for (const x of [-3.4, 3.4]) put('props', x, z); put('crates', 5, -5.6, 0.2); put('keg', -5.4, -2.2); put('chest', -2.2, -7.1, 0.25); },
  mammoth: (put) => { put('mammoth', -1.9, -2.6, 0.12); put('camp', 4, 1.2); put('rock', 5.4, -4, 0, { turn: 1 }); put('chest', 3, -7, -0.3); },
  den: (put) => { put('nest', -3.4, -5.6); put('loot', 5.4, -1.6, -Q); put('camp', 1.4, -1.8); put('rock', 5, -6.6, 0, { turn: 2 }); put('chest', 2.2, -7.2, -0.2); },
};
export function layoutOf(theme) {
  const items = [], spots = [], put = (type, x, z, yaw = 0, more = {}) => items.push({ type, x, z, yaw, ...more }), [w, d] = CAVE; INSIDE[THEMES[theme].id](put);
  // Boulders where the walls would meet in a corner.
  for (const [x, z, t] of [[-1, -1, 0.3], [1, -1, 1.7], [-1, 1, 3.1], [1, 1, 4.4]]) put('rock', x * (w / 2 - 0.5), z * (d / 2 - 0.45), 0, { turn: t });
  const c = items.find((o) => o.type === 'chest'), fire = items.find((o) => o.type === 'camp'); spots.push({ what: 'chest', x: c.x + Math.sin(c.yaw) * 1.1, z: c.z + Math.cos(c.yaw) * 1.1, r: 1.5 }); if (fire) spots.push({ what: 'fire', x: fire.x, z: fire.z, r: 1.9 });
  if (theme === 5) spots.push({ what: 'yeti', x: -1.2, z: -3.4, r: 1.6 }); spots.push({ what: 'door', x: 0, z: d / 2 - 0.9, r: 1.6 });
  return { items, spots };
}
