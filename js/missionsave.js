// What is kept about the jobs from missions.js, checked. Apart from them, so the save knows nothing about the mountain.
export const STEPS = 3, HOMES = ['kronplatz', 'jahorina', 'krvavec', 'vogel', 'nassfeld', 'sillian'];
const count = (n) => (Number.isInteger(n) && n > 0 ? Math.min(n, 1e6) : 0);
/** Jobs done, and on every mountain how often its rival was beaten. */
export const cleanMissions = (m) => ({ rakija: count(m?.rakija), turist: count(m?.turist), rivals: Object.fromEntries(HOMES.map((id) => [id, Math.min(STEPS, count(m?.rivals?.[id]))])) });
