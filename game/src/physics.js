// Floodlight Five — ball and player physics.
// One job: how things move — running, dribbling, passing, shooting,
// tackling and the ball in the air — with no idea who should do what.
import { TUNING } from './config.js';
import { pitch, clampToPitch } from './pitch.js';

export function makeBall(x, y) {
  return { x, y, z: 0, vz: 0, vx: 0, vy: 0, owner: null, lastTouch: null };
}

export function makePlayer(teamKey, index, x, y) {
  return {
    team: teamKey, index, x, y, vx: 0, vy: 0,
    face: teamKey === 'home' ? 0 : Math.PI,
    stamina: 100, sprinting: false,
    tackleAt: -10, kickAt: -10, role: index === 0 ? 'keeper' : 'outfield',
  };
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function angleTo(a, b) {
  return Math.atan2(b.y - a.y, b.x - a.x);
}

// Steer a player toward a target at up to maxSpeed, with acceleration.
export function steerPlayer(p, tx, ty, maxSpeed, dt, sprint) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) { p.vx *= 0.8; p.vy *= 0.8; return; }
  const want = maxSpeed * (sprint ? TUNING.sprintSpeed / TUNING.walkSpeed : 1);
  const ax = (dx / d) * TUNING.accel * dt;
  const ay = (dy / d) * TUNING.accel * dt;
  p.vx += ax; p.vy += ay;
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > want) { p.vx = (p.vx / sp) * want; p.vy = (p.vy / sp) * want; }
  p.x += p.vx * dt; p.y += p.vy * dt;
  p.face = Math.atan2(p.vy, p.vx);
  clampToPitch(p, TUNING.playerRadius + 2);
  p.sprinting = sprint && sp > TUNING.walkSpeed * 0.9;
}

// A carried ball rides a step ahead of its owner's feet.
export function carryBall(ball, owner, dt) {
  const fx = Math.cos(owner.face), fy = Math.sin(owner.face);
  ball.x = owner.x + fx * (TUNING.playerRadius + 8);
  ball.y = owner.y + fy * (TUNING.playerRadius + 8);
  ball.z = 0; ball.vz = 0;
  ball.vx = owner.vx * 0.6; ball.vy = owner.vy * 0.6;
}

// Roll a free ball: friction, bounce off the goal posts, and gravity
// for a ball in the air (a shot that rises, then drops).
export function rollBall(ball, dt) {
  const keep = Math.pow(TUNING.friction, dt * 60);
  ball.vx *= keep; ball.vy *= keep;
  ball.x += ball.vx * dt; ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= 1500 * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  }
  // The posts: a ball hitting one pings off instead of going through.
  for (const gx of [pitch.left, pitch.right]) {
    for (const gy of [pitch.cy - 74, pitch.cy + 74]) {
      const dx = ball.x - gx, dy = ball.y - gy;
      const d = Math.hypot(dx, dy);
      if (d < 12 && d > 0.01) {
        const nx = dx / d, ny = dy / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) { ball.vx -= 2 * dot * nx; ball.vy -= 2 * dot * ny; }
        ball.x = gx + nx * 12; ball.y = gy + ny * 12;
      }
    }
  }
  if (Math.hypot(ball.vx, ball.vy) < 8) { ball.vx = 0; ball.vy = 0; }
}

// Kick the ball in a direction at a speed, with an optional rise.
export function kickBall(ball, angle, speed, rise, kicker) {
  ball.owner = null;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.vz = rise;
  if (rise > 0) ball.z = 2;
  ball.lastTouch = kicker;
}

// A defender's poke at a carrier: on a clean challenge the ball pops
// loose in front of them and neither side owns it for a beat. A tackle
// is a gamble, not a guarantee — half the time the carrier rides it —
// and a player who has just won the ball cannot be tackled at once.
export function tryTackle(defender, carrier, ball, now, protectUntil = 0) {
  if (now < protectUntil) return false;
  if (now - defender.tackleAt < TUNING.tackleCooldown) return false;
  if (distance(defender, carrier) > TUNING.tackleRange) return false;
  defender.tackleAt = now;
  if (Math.random() > 0.5) return false; // beaten — the carrier rides on
  const a = angleTo(defender, carrier) + (Math.random() - 0.5) * 0.9;
  kickBall(ball, a, 260, 0, defender);
  ball.lastTouch = defender;
  return true;
}

// Whoever is closest to a loose, slow ball claims it.
export function claimBall(ball, players) {
  if (ball.owner) return;
  if (Math.hypot(ball.vx, ball.vy) > 240 || ball.z > 26) return;
  let best = null, bd = 1e9;
  for (const p of players) {
    const d = distance(p, ball);
    if (d < bd) { bd = d; best = p; }
  }
  if (best && bd < TUNING.playerRadius + 12) {
    ball.owner = best;
    ball.lastTouch = best;
  }
}
