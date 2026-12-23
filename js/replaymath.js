export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const wrap = (d) => d - Math.PI * 2 * Math.round(d / (Math.PI * 2));
