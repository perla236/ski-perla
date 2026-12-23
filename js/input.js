const KEYS = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyW: 'fwd', ArrowUp: 'fwd', KeyS: 'back', ArrowDown: 'back', Space: 'jump', ShiftLeft: 'run', ShiftRight: 'run', KeyQ: 'g1', KeyE: 'g2', KeyC: 'g3' };
const ALSO = ['KeyE']; // a grab in the air, something else on the ground

export class Input {
  constructor(canvas, { onMouse, onKey }) {
    this.held = new Set(); this.enabled = false; this.stick = null; this.mouse = true; // stick: thumb on a touch screen, see touch.js
    addEventListener('keydown', (e) => {
      if (!this.enabled || e.ctrlKey || e.altKey || e.metaKey) return;
      if (KEYS[e.code]) { e.preventDefault(); this.held.add(e.code); }
      if (e.code === 'Tab') e.preventDefault();
      if (!e.repeat && (!KEYS[e.code] || ALSO.includes(e.code))) onKey(e.code);
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => this.held.clear());
    canvas.addEventListener('click', () => { if (this.enabled) this.lock(canvas); });
    addEventListener('mousemove', (e) => { if (document.pointerLockElement === canvas) onMouse(e.movementX, e.movementY); });
  }
  lock(canvas) { if (!this.mouse) return; try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* mouse look is optional */ } }
  read() {
    const on = {};
    for (const c of this.held) on[KEYS[c]] = true;
    const s = (this.enabled && this.stick) || { steer: 0, fwd: false, back: false };
    return { steer: (on.left ? 1 : 0) - (on.right ? 1 : 0) || s.steer, fwd: !!on.fwd || s.fwd, back: !!on.back || s.back, jump: !!on.jump, run: !!on.run, g1: !!on.g1, g2: !!on.g2, g3: !!on.g3 };
  }
}
