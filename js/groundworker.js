// Works out squares of snow and woods on another processor core, so riding into new country does not stutter.
import { snowNow } from './groundwork.js';
import { natureAt } from './world.js';
self.onmessage = ({ data: { id, list, quads, nature } }) => { if (nature) { self.postMessage({ id, n: natureAt(...nature) }); return; } const n = snowNow(list, quads); self.postMessage({ id, n }, Object.values(n).filter((a) => a.buffer).map((a) => a.buffer)); };
self.postMessage({ ready: true });
