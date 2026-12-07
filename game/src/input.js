// Keyboard and mouse for Chalkboard Cup. Held keys steer; single presses
// are queued as edges and taken once, so a tap between frames is never
// lost or counted twice. The pointer reports press / drag / release in
// pitch coordinates, which is what the chalkboard drawing needs.
import { VIEW } from './config.js';

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.held = new Set();
    this.pressed = new Set(); // edge-triggered, drained by takePressed()
    this.pointer = { x: VIEW.width / 2, y: VIEW.height / 2 };
    this.pointerDown = false;
    this.pressPoint = null; // where the current press started, or null
    this.releasedPoint = null; // where the last press ended, taken once
    this.wheel = 0;

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Tab') e.preventDefault();
      if (e.repeat) return;
      this.held.add(e.code);
      this.pressed.add(e.code);
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => { this.held.delete(e.code); });
    window.addEventListener('blur', () => { this.held.clear(); this.pointerDown = false; });

    canvas.addEventListener('pointerdown', (e) => {
      const at = this.toPitch(e.clientX, e.clientY);
      this.pointer = at;
      this.pointerDown = true;
      this.pressPoint = at;
      // Keep the drag tracked even if the pointer leaves the canvas edge.
      try { canvas.setPointerCapture(e.pointerId); } catch { /* older browsers */ }
    });
    canvas.addEventListener('pointermove', (e) => {
      this.pointer = this.toPitch(e.clientX, e.clientY);
    });
    window.addEventListener('pointerup', (e) => {
      if (!this.pointerDown) return;
      this.pointerDown = false;
      this.releasedPoint = this.toPitch(e.clientX, e.clientY);
      this.pressPoint = null;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  toPitch(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * VIEW.width,
      y: ((clientY - rect.top) / rect.height) * VIEW.height,
    };
  }

  /** Steering direction from held keys, normalised; (0, 0) when idle. */
  move() {
    const x = (this.held.has('ArrowRight') || this.held.has('KeyD') ? 1 : 0)
      - (this.held.has('ArrowLeft') || this.held.has('KeyA') ? 1 : 0);
    const y = (this.held.has('ArrowDown') || this.held.has('KeyS') ? 1 : 0)
      - (this.held.has('ArrowUp') || this.held.has('KeyW') ? 1 : 0);
    if (x === 0 && y === 0) return { x: 0, y: 0 };
    const len = Math.sqrt(x * x + y * y);
    return { x: x / len, y: y / len };
  }

  sprinting() {
    return this.held.has('ShiftLeft') || this.held.has('ShiftRight');
  }

  /** True once per physical press of `code` since the last drain. */
  wasPressed(code) {
    if (!this.pressed.has(code)) return false;
    this.pressed.delete(code);
    return true;
  }

  /** Any of these codes pressed since the last drain. */
  anyPressed(codes) {
    for (const c of codes) if (this.wasPressed(c)) return true;
    return false;
  }

  /** The point where the last press ended, taken once. */
  takeRelease() {
    const p = this.releasedPoint;
    this.releasedPoint = null;
    return p;
  }

  drainPressed() { this.pressed.clear(); }
}
