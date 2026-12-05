// 키보드 + 터치(가상 스틱/버튼) 공통 입력.

export class Input {
  constructor(canvasEl, toLogical) {
    this.keys = new Set();
    this.pressed = new Set();
    this.toLogical = toLogical;
    this.touchMode = false;
    this.stick = null; // { id, ox, oy, x, y }
    this.buttons = []; // { id, x, y, r, action }
    this.btnDown = new Map(); // pointerId -> action
    this.taps = []; // UI 탭 { x, y }
    this.runToggle = false;
    this.leftHanded = false;

    const map = {
      ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
      KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
      KeyZ: 'confirm', Enter: 'confirm', Space: 'confirm', KeyX: 'magic', KeyC: 'item',
      Escape: 'menu', Backspace: 'cancel', KeyQ: 'prevSpell', KeyE: 'nextSpell',
      ShiftLeft: 'run', ShiftRight: 'run', KeyI: 'equip', KeyM: 'journal', KeyK: 'skip',
    };
    window.addEventListener('keydown', (e) => {
      const a = map[e.code];
      if (!a) return;
      e.preventDefault();
      if (!this.keys.has(a)) this.pressed.add(a);
      if (a === 'run' && !e.repeat) this.runToggle = !this.runToggle;
      this.keys.add(a);
      this.touchMode = false;
    });
    window.addEventListener('keyup', (e) => { const a = map[e.code]; if (a) this.keys.delete(a); });
    window.addEventListener('blur', () => { this.keys.clear(); this.stick = null; this.btnDown.clear(); });

    const el = canvasEl;
    el.addEventListener('pointerdown', (e) => this.onDown(e), { passive: false });
    el.addEventListener('pointermove', (e) => this.onMove(e), { passive: false });
    el.addEventListener('pointerup', (e) => this.onUp(e), { passive: false });
    el.addEventListener('pointercancel', (e) => this.onUp(e), { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    this.onFirstGesture = null;
  }

  onDown(e) {
    e.preventDefault();
    if (this.onFirstGesture) this.onFirstGesture();
    if (e.pointerType === 'touch') this.touchMode = true;
    const p = this.toLogical(e.clientX, e.clientY);
    try { e.target.setPointerCapture(e.pointerId); } catch (_) { /* noop */ }
    if (this.worldControls) {
      for (const b of this.buttons) {
        if (Math.hypot(p.x - b.x, p.y - b.y) <= b.r + 6) {
          this.btnDown.set(e.pointerId, b.action);
          this.pressed.add(b.action);
          return;
        }
      }
      const stickSide = this.leftHanded ? p.x > this.W * 0.55 : p.x < this.W * 0.45;
      if (this.touchMode && stickSide && !this.stick && p.y > 40) {
        this.stick = { id: e.pointerId, ox: p.x, oy: p.y, x: p.x, y: p.y };
        return;
      }
    }
    this.taps.push({ x: p.x, y: p.y });
  }
  onMove(e) {
    if (this.stick && e.pointerId === this.stick.id) {
      const p = this.toLogical(e.clientX, e.clientY);
      this.stick.x = p.x; this.stick.y = p.y;
      // 손가락이 너무 멀리 가면 스틱 중심을 따라오게
      const dx = p.x - this.stick.ox, dy = p.y - this.stick.oy, d = Math.hypot(dx, dy), R = 44;
      if (d > R * 1.4) { this.stick.ox = p.x - (dx / d) * R * 1.4; this.stick.oy = p.y - (dy / d) * R * 1.4; }
    }
  }
  onUp(e) {
    if (this.stick && e.pointerId === this.stick.id) this.stick = null;
    this.btnDown.delete(e.pointerId);
  }

  move() {
    let x = 0, y = 0, mag = 0;
    if (this.keys.has('left')) x -= 1;
    if (this.keys.has('right')) x += 1;
    if (this.keys.has('up')) y -= 1;
    if (this.keys.has('down')) y += 1;
    if (x || y) { const l = Math.hypot(x, y); x /= l; y /= l; mag = 1; }
    let run = this.runToggle;
    if (this.stick) {
      const dx = this.stick.x - this.stick.ox, dy = this.stick.y - this.stick.oy, d = Math.hypot(dx, dy);
      const R = 44;
      if (d > 6) { x = dx / d; y = dy / d; mag = Math.min(1, d / R); run = d > R * 0.85; }
    }
    return { x, y, mag, run };
  }
  held(a) { return this.keys.has(a) || [...this.btnDown.values()].includes(a); }
  take(a) { if (this.pressed.has(a)) { this.pressed.delete(a); return true; } return false; }
  takeTap() { return this.taps.shift() || null; }
  endFrame() { this.pressed.clear(); this.taps.length = 0; }
}
