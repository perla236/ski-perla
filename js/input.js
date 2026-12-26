const KEYS = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'fwd', ArrowUp: 'fwd', KeyS: 'back', ArrowDown: 'back', Space: 'jump', ShiftLeft: 'run', ShiftRight: 'run', KeyQ: 'g1', KeyE: 'g2', KeyC: 'g3' };
const ALSO = ['KeyE', 'KeyQ', 'KeyC']; // a grab in the air, something else on the ground

export class Input {
  constructor(canvas, { onMouse, onKey, onClick }) {
    this.held = new Set(); this.enabled = false; this.stick = null; this.mouse = true; // stick: thumb on a touch screen, see touch.js
    addEventListener('keydown', (e) => {
      const code = /^Key[YZ]$/.test(e.code) && /^[yz]$/i.test(e.key) ? 'Key' + e.key.toUpperCase() : e.code; // Y and Z change places on our keyboards; what is printed on the key counts
      if (!this.enabled || e.ctrlKey || e.altKey || e.metaKey) return;
      if (KEYS[e.code]) { e.preventDefault(); this.held.add(e.code); if (e.code === 'KeyQ' && !e.repeat) this.packing = true; }
      if (e.code === 'Tab') e.preventDefault();
      if (!e.repeat && (!KEYS[e.code] || ALSO.includes(e.code))) onKey(code);
    });
    addEventListener('keyup', (e) => { this.held.delete(e.code); if (e.code === 'KeyQ') this.packing = false; });
    addEventListener('blur', () => this.held.clear());
    canvas.addEventListener('click', () => { if (this.enabled) this.lock(canvas); });
    // Buttons of the mouse count only while the game holds it; the click that catches it does nothing else.
    canvas.addEventListener('mousedown', (e) => { if (!this.enabled || document.pointerLockElement !== canvas || onClick(e.button)) return; if (e.button === 0) this.held.add('Mouse'); });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mouseup', (e) => { if (e.button === 0) this.held.delete('Mouse'); });
    addEventListener('mousemove', (e) => { if (document.pointerLockElement === canvas) onMouse(e.movementX, e.movementY); });
  }
  lock(canvas) { if (!this.mouse) return; try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* mouse look is optional */ } }
  /** Whether a snowball is being held. A Q that began as a grab in the air is none. */
  throwing(air) { if (air && this.held.has('KeyQ')) this.packing = false; return this.held.has('Mouse') || this.held.has('Snow') || (this.packing && this.held.has('KeyQ')); }
  read() {
    const on = {};
    for (const c of this.held) on[KEYS[c]] = true;
    const s = (this.enabled && this.stick) || { steer: 0, fwd: false, back: false };
    return { steer: (on.left ? 1 : 0) - (on.right ? 1 : 0) || s.steer, fwd: !!on.fwd || s.fwd, back: !!on.back || s.back, jump: !!on.jump, run: !!on.run, g1: !!on.g1, g2: !!on.g2, g3: !!on.g3 };
  }
}
