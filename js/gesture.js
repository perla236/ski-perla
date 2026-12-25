// What people do with their hands to talk to each other. Poses use the same numbers as in rider.js. No page and no rendering.
const { sin, abs, min, PI } = Math;
/** still: only while standing. pose(t, o): numbers that replace those of the pose underneath. */
export const GESTURES = [null,
  { id: 'wave', name: 'Mahni', time: 2.6, pose: (t) => ({ rx: -0.32 + 0.15 * sin(t * 9), ry: 0.44, rz: 0.12, tr: -0.05, hp: -0.08 }) },
  { id: 'come', name: 'Dođi ovamo', time: 2.8, pose: (t) => { const s = 0.5 + 0.5 * sin(t * 7); return { rx: -0.22, ry: -0.02 + 0.24 * s, rz: 0.5 - 0.24 * s, tp: 0.02 }; } },
  { id: 'laugh', name: 'Smijeh', time: 3, pose: (t, o) => { const s = abs(sin(t * 8)); return { tp: 0.3 + 0.13 * s, hp: -0.25 - 0.15 * s, lx: 0.12, ly: -0.36, lz: 0.26, rx: -0.12, ry: -0.36, rz: 0.26, ph: o.ph - 0.04 * s }; } },
  { id: 'cheer', name: 'Slavlje', time: 3, pose: (t, o) => { const s = abs(sin(t * 6)); return { lx: 0.3, ly: 0.38 + 0.1 * s, lz: 0.08, rx: -0.3, ry: 0.38 + 0.1 * s, rz: 0.08, tp: -0.04, hp: -0.15, ph: o.ph - 0.09 + 0.12 * s }; } },
  { id: 'dance', name: 'Ples', time: 9, still: true, pose: (t, o) => { const s = sin(t * 4.2), b = abs(sin(t * 4.2 + 0.4)); return { ph: 0.82 + 0.1 * b, ty: 0.38 * s, tr: 0.13 * s, tp: 0.08, by: o.by + 0.28 * sin(t * 2.1), lx: 0.36, ly: 0.02 + 0.32 * s, lz: 0.26, rx: -0.36, ry: 0.02 - 0.32 * s, rz: 0.26, hp: -0.05 + 0.1 * b, kn: 0.3 }; } },
  { id: 'bow', name: 'Naklon', time: 2.6, still: true, pose: (t) => { const k = sin(min(1, t / 2.4) * PI); return { tp: 0.05 + 1.0 * k, pz: -0.02 - 0.2 * k, hp: 0.15 * k, rx: 0.04, ry: -0.32, rz: 0.24, lx: 0.4 + 0.12 * k, ly: -0.2, lz: -0.22 * k }; } },
];
export const COUNT = GESTURES.length - 1;
/** A torch held up, hands to the fire, a mug of something hot. */
export const HELD = { torch: { rx: -0.3, ry: 0.2, rz: 0.36, tr: -0.03 }, warm: { lx: 0.15, ly: -0.2, lz: 0.44, rx: -0.15, ry: -0.2, rz: 0.44, tp: 0.1, hp: 0.05 }, mug: { rx: -0.1, ry: -0.16, rz: 0.3 } };
/** A raised glass. */
export const RAISED = { rx: -0.14, ry: 0.12, rz: 0.5, tp: 0, hp: -0.1 };
