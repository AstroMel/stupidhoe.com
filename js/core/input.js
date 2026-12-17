/** Keyboard, mouse (pointer-lock with drag fallback) and touch. One poll per frame; call endFrame() last. */
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set(); this.pressed = new Set();
    this.dx = 0; this.dy = 0; this.mx = 0; this.my = 0;
    this.fireHeld = false; this.fireTap = false;
    this.locked = false; this.enabled = false;
    this.drag = null;
    this.touch = matchMedia('(pointer: coarse)').matches;

    addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code); this.pressed.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && this.enabled) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.fireHeld = false; });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; });

    canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (!this.locked) { try { const p = canvas.requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* sandboxed */ } }
      this.drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 };
      if (this.locked) { this.fireHeld = true; this.fireTap = true; }
    });
    addEventListener('mouseup', () => {
      if (this.drag && !this.locked && this.drag.moved < 6 && performance.now() - this.drag.t < 350) this.fireTap = true;
      this.drag = null; this.fireHeld = false;
    });
    addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (this.locked) { this.dx += e.movementX; this.dy += e.movementY; }
      else if (this.drag) { this.dx += e.movementX; this.dy += e.movementY; this.drag.moved += Math.abs(e.movementX) + Math.abs(e.movementY); }
    });

    // touch: left half = move stick, right half = look
    let moveId = null, lookId = null, mo = null, lo = null;
    const stick = document.getElementById('stick');
    canvas.addEventListener('touchstart', (e) => {
      if (!this.enabled) return;
      for (const t of e.changedTouches) {
        if (t.clientX < innerWidth / 2 && moveId === null) { moveId = t.identifier; mo = { x: t.clientX, y: t.clientY }; }
        else if (lookId === null) { lookId = t.identifier; lo = { x: t.clientX, y: t.clientY }; }
      }
      e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === moveId) { this.mx = Math.max(-1, Math.min(1, (t.clientX - mo.x) / 50)); this.my = Math.max(-1, Math.min(1, (t.clientY - mo.y) / 50)); }
        else if (t.identifier === lookId) { this.dx += (t.clientX - lo.x) * 1.6; this.dy += (t.clientY - lo.y) * 1.6; lo = { x: t.clientX, y: t.clientY }; }
      }
      e.preventDefault();
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === moveId) { moveId = null; this.mx = this.my = 0; }
        if (t.identifier === lookId) lookId = null;
      }
    };
    canvas.addEventListener('touchend', end); canvas.addEventListener('touchcancel', end);
    for (const [id, code] of [['tFire', 'Fire'], ['tUse', 'KeyE'], ['tMed', 'KeyF']]) {
      const b = document.getElementById(id); if (!b) continue;
      b.addEventListener('touchstart', (e) => { e.preventDefault(); if (code === 'Fire') { this.fireHeld = true; this.fireTap = true; } else this.pressed.add(code); }, { passive: false });
      b.addEventListener('touchend', () => { if (code === 'Fire') this.fireHeld = false; });
    }
    void stick;
  }
  key(c) { return this.keys.has(c); }
  took(c) { return this.pressed.has(c); }
  /** movement axes: x right, y forward */
  axes() {
    let x = (this.key('KeyD') ? 1 : 0) - (this.key('KeyA') ? 1 : 0) + this.mx;
    let y = (this.key('KeyW') ? 1 : 0) - (this.key('KeyS') ? 1 : 0) - this.my;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    return { x, y };
  }
  fire() { return this.fireTap || this.key('Space'); }
  endFrame() { this.pressed.clear(); this.fireTap = false; this.dx = this.dy = 0; }
}
