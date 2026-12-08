// Floodlight Five — particles and floating text.
// One job: the confetti, kicked-up grass and little words that make a
// moment land, all driven by the match, never by the clock alone.
import { mulberry32 } from './random.js';

export class Particles {
  constructor() {
    this.list = [];
    this.floaters = [];
  }

  burst(x, y, kind, n, rng) {
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2;
      const sp = 60 + rng() * (kind === 'confetti' ? 260 : 120);
      this.list.push({
        kind, x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (kind === 'confetti' ? 120 : 20),
        life: 0, max: kind === 'confetti' ? 1.6 + rng() : 0.5 + rng() * 0.4,
        size: kind === 'confetti' ? 4 + rng() * 5 : 2 + rng() * 3,
        color: kind === 'confetti'
          ? ['#ffd23f', '#e8442e', '#1f6fd6', '#ffffff', '#7fd4ff'][i % 5]
          : '#9ed08a',
        spin: rng() * 6 - 3, rot: rng() * Math.PI,
      });
    }
  }

  goalBurst(x, y) {
    const rng = mulberry32((Math.random() * 1e9) | 0);
    this.burst(x, y, 'confetti', 130, rng);
  }

  grassKick(x, y) {
    const rng = mulberry32((Math.random() * 1e9) | 0);
    this.burst(x, y, 'grass', 7, rng);
  }

  floatText(x, y, text, color) {
    this.floaters.push({ x, y, text, color: color || '#ffffff', life: 0, max: 1.4 });
  }

  update(dt) {
    for (const p of this.list) {
      p.life += dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += (p.kind === 'confetti' ? 320 : 500) * dt;
      p.vx *= 0.985; p.rot += p.spin * dt;
    }
    this.list = this.list.filter((p) => p.life < p.max);
    for (const f of this.floaters) { f.life += dt; f.y -= 34 * dt; }
    this.floaters = this.floaters.filter((f) => f.life < f.max);
  }

  draw(ctx) {
    for (const p of this.list) {
      const a = 1 - p.life / p.max;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      ctx.restore();
    }
    ctx.textAlign = 'center';
    for (const f of this.floaters) {
      const a = 1 - f.life / f.max;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }
  }
}
