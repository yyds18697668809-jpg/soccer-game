// Floodlight Five — keyboard and mouse input.
// One job: turn raw events into one small state object the match reads
// each frame, with edge-triggered presses for pass and pause.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, inside: false };
    this.passQueued = false;
    this.clickQueued = false;
    this.pauseQueued = false;
    this.enterQueued = false;
    this.canvas = canvas;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) {
        if (e.key === ' ' || e.key.toLowerCase() === 'j') this.passQueued = true;
        if (e.key === 'Enter') this.enterQueued = true;
        if (e.key.toLowerCase() === 'p' || e.key === 'Escape') this.pauseQueued = true;
      }
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
      this.mouse.inside = true;
    });
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
      this.clickQueued = true;
      this.passQueued = true;
    });
    window.addEventListener('blur', () => this.keys.clear());
  }

  get up() { return this.keys.has('w') || this.keys.has('arrowup'); }
  get down() { return this.keys.has('s') || this.keys.has('arrowdown'); }
  get left() { return this.keys.has('a') || this.keys.has('arrowleft'); }
  get right() { return this.keys.has('d') || this.keys.has('arrowright'); }
  get sprint() { return this.keys.has('shift'); }
  get shootHeld() { return this.keys.has('k') || this.keys.has('l'); }

  // Snapshot the edge-triggered presses, then clear them: a press is
  // consumed by exactly one frame.
  snapshot() {
    const s = {
      up: this.up, down: this.down, left: this.left, right: this.right,
      sprint: this.sprint, shootHeld: this.shootHeld,
      passPressed: this.passQueued,
      mouse: this.mouse.inside && this.clickQueued ? { x: this.mouse.x, y: this.mouse.y } : null,
      pausePressed: this.pauseQueued, enterPressed: this.enterQueued,
      mousePos: { x: this.mouse.x, y: this.mouse.y },
    };
    this.passQueued = false;
    this.clickQueued = false;
    this.pauseQueued = false;
    this.enterQueued = false;
    return s;
  }
}
