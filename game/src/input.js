// Keyboard and mouse: pointer-lock look, WASD state, action buttons, hotbar keys,
// the gravity-flip key and restart. Everything is event-driven and exposed as small
// state the game reads once per frame.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.lookX = 0;
    this.lookY = 0;
    this.buttons = 0;
    this.selected = 0;
    this.pointerLocked = false;
    this.enabled = false;

    this.onFlip = null;
    this.onRestart = null;
    this.onSelect = null;
    this.onLockChange = null;

    window.addEventListener('keydown', (event) => {
      if (event.repeat) {
        if (['Space', 'KeyG', 'KeyR'].includes(event.code)) event.preventDefault();
        return;
      }
      if (['Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown'].includes(event.code)) {
        event.preventDefault();
      }
      this.keys.add(event.code);
      if (!this.enabled) return;

      if (event.code === 'KeyG') this.onFlip?.();
      if (event.code === 'KeyR') this.onRestart?.();
      if (event.code.startsWith('Digit')) {
        const n = Number(event.code.slice(5));
        if (n >= 1 && n <= 8) {
          this.selected = n - 1;
          this.onSelect?.(this.selected);
        }
      }
    });

    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.buttons = 0;
    });

    canvas.addEventListener('mousedown', (event) => {
      if (!this.enabled) return;
      this.buttons |= 1 << event.button;
      if (!this.pointerLocked) {
        canvas.requestPointerLock?.();
        return;
      }
      if (event.button === 0) event.preventDefault();
    });

    window.addEventListener('mouseup', (event) => {
      this.buttons &= ~(1 << event.button);
    });

    window.addEventListener('mousemove', (event) => {
      if (!this.enabled || !this.pointerLocked) return;
      this.lookX += event.movementX || 0;
      this.lookY += event.movementY || 0;
    });

    canvas.addEventListener('contextmenu', (event) => event.preventDefault());

    canvas.addEventListener('wheel', (event) => {
      if (!this.enabled) return;
      event.preventDefault();
      const dir = Math.sign(event.deltaY) || 1;
      this.selected = (this.selected + dir + 8) % 8;
      this.onSelect?.(this.selected);
    }, { passive: false });

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === canvas;
      this.onLockChange?.(this.pointerLocked);
      if (!this.pointerLocked) this.buttons = 0;
    });

    this._onCanvasClick = () => {
      if (this.enabled && !this.pointerLocked) canvas.requestPointerLock?.();
    };
    canvas.addEventListener('click', this._onCanvasClick);
  }

  get moveForward() {
    return (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0);
  }

  get moveStrafe() {
    return (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0);
  }

  get jumping() {
    return this.keys.has('Space');
  }

  get sprinting() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  takeLook() {
    const out = { x: this.lookX, y: this.lookY };
    this.lookX = 0;
    this.lookY = 0;
    return out;
  }

  releasePointer() {
    if (document.pointerLockElement) document.exitPointerLock();
  }
}
