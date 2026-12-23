// Every text literal in the game's code, with ${...} written as {}. Used by lang.test.mjs.
import { readFileSync, readdirSync } from 'node:fs';
const JS = new URL('../js/', import.meta.url);
export function literals(src) {
  const out = []; let i = 0, last = '';
  const word = () => /(?:return|typeof|case|of|in)$/.test(src.slice(Math.max(0, i - 8), i).trimEnd());
  const quote = (q) => { let s = ''; i++; while (src[i] !== q) { if (src[i] === '\\') { s += src[i + 1] === 'n' ? '\n' : src[i + 1] === 'u' ? 'u' : src[i + 1]; i += 2; } else s += src[i++]; } i++; return s; };
  const template = () => { let s = ''; i++; while (src[i] !== '`') { if (src[i] === '\\') { s += src[i + 1] === 'n' ? '\n' : src[i + 1]; i += 2; } else if (src[i] === '$' && src[i + 1] === '{') { i += 2; s += '{}'; code('}'); } else s += src[i++]; } i++; return s; };
  function code(end) {
    let depth = 0;
    while (i < src.length) {
      const c = src[i];
      if (end && c === end && !depth) { i++; return; }
      if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
      if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i) + 2; continue; }
      if (c === '/' && (/[=(,:;!&|?{}[+\n]/.test(last) || word())) { let set = false; i++; while (src[i] !== '/' || set) { if (src[i] === '\\') i++; else if (src[i] === '[') set = true; else if (src[i] === ']') set = false; i++; } i++; last = 'x'; continue; }
      if (c === "'" || c === '"') { out.push(quote(c)); last = 'x'; continue; }
      if (c === '`') { out.push(template()); last = 'x'; continue; }
      if (c === '{') depth++; if (c === '}') depth--;
      if (!/\s/.test(c)) last = c; i++;
    }
  }
  code(); return out;
}
export const files = readdirSync(JS).filter((f) => f.endsWith('.js') && !['english.js', 'lang.js', 'relay.js'].includes(f));
export const read = (f) => readFileSync(new URL(f, JS), 'utf8');
/** Looks like something a person reads. */
export const human = (s) => !/gl_|vec[234]|uniform|varying|float |#include|https?:|;\n|void main|^\s*$|^[a-z][\w-]*$|^[#.\/][\w-]+$|^\{\}$|px |sans-serif|rgba?\(|^[\w./-]+\.(js|png|css|mjs)$/.test(s) && /[A-Za-zčćžšđČĆŽŠĐ]{2}/.test(s.replace(/\{\}/g, '')) && !/^(Key|Arrow|Shift|Digit|Escape|Enter|Space|Tab|Control)/.test(s);
export const htmlTexts = () => { const h = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/<(script|style)[\s\S]*?<\/\1>/g, ''); return [...h.matchAll(/>([^<>]+)</g), ...h.matchAll(/(?:aria-label|placeholder|title)="([^"]+)"/g)].map((m) => m[1].replace(/\s+/g, ' ').trim()).filter((s) => /[A-Za-zčćžšđ]{2}/.test(s)); };
