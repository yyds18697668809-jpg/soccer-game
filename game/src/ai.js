// Floodlight Five — AI decisions.
// One job: what every player who is not the human should do — press,
// support, shoot, and keep goal — given the match state.
import { TUNING } from './config.js';
import { pitch, attackGoal, ownGoal, clampToPitch } from './pitch.js';
import { distance, angleTo, steerPlayer, kickBall } from './physics.js';

// Pick the teammate a pass should go to: the one best aligned with the
// passer's facing, weighted toward open space up the pitch.
export function pickPassTarget(passer, teammates, aimAngle) {
  let best = null, bestScore = -1e9;
  for (const t of teammates) {
    if (t === passer) continue;
    const d = distance(passer, t);
    if (d < 40 || d > 620) continue;
    const a = angleTo(passer, t);
    let diff = Math.abs(a - aimAngle);
    if (diff > Math.PI) diff = 2 * Math.PI - diff;
    const upfield = passer.team === 'home'
      ? (t.x - passer.x) / 500 : (passer.x - t.x) / 500;
    const score = -diff * 2.2 + upfield * 0.9 - d / 900;
    if (score > bestScore) { bestScore = score; best = t; }
  }
  return best;
}

// A through ball: lead the receiver by their motion, so the pass
// arrives where they will be, not where they stand.
export function passBall(ball, passer, target) {
  const leadX = target.x + target.vx * TUNING.passLead;
  const leadY = target.y + target.vy * TUNING.passLead;
  const d = distance(passer, { x: leadX, y: leadY });
  const speed = Math.min(TUNING.passSpeed + d * 0.55, 780);
  kickBall(ball, angleTo(passer, { x: leadX, y: leadY }), speed, 0, passer);
}

// A shot at goal: aim at the far post from the shooter, rise with power.
export function shootBall(ball, shooter, power01) {
  const goal = attackGoal(shooter.team);
  const post = goal.y + (shooter.y < pitch.cy ? 46 : -46);
  const a = angleTo(shooter, { x: goal.x, y: post });
  const staminaFactor = TUNING.staminaShotFloor +
    (1 - TUNING.staminaShotFloor) * (shooter.stamina / 100);
  const speed = (TUNING.shotMin + (TUNING.shotMax - TUNING.shotMin) * power01) * staminaFactor;
  kickBall(ball, a, speed, 170 + power01 * 260, shooter);
}

// Where a keeper should stand: on the line between the ball and the
// middle of their goal, a step out when the ball is close.
export function keeperSpot(keeper, ball) {
  const goal = ownGoal(keeper.team);
  const t = keeper.team === 'home' ? 0.14 : 0.14;
  const gx = goal.x + (keeper.team === 'home' ? 16 : -16);
  const d = distance(ball, goal);
  const out = d < 320 ? 34 : 12;
  const x = gx + (keeper.team === 'home' ? out : -out);
  const y = goal.y + (ball.y - goal.y) * t;
  return { x, y: Math.max(goal.y - 62, Math.min(goal.y + 62, y)) };
}

// One AI brain tick for a single outfield player.
export function decideOutfield(p, match, dt) {
  const mode = match.mode;
  const ball = match.ball;
  const myTeam = match.team(p.team);
  const foes = match.team(p.team === 'home' ? 'away' : 'home');
  const hasBall = ball.owner && ball.owner.team === p.team;
  const carrier = ball.owner;
  const goal = attackGoal(p.team);
  const myGoal = ownGoal(p.team);
  let tx = p.x, ty = p.y, sprint = false;

  if (carrier === p) {
    // With the ball: drive at goal, shoot in range, pass when pressed.
    const dGoal = distance(p, goal);
    const nearestFoe = nearestOf(p, foes);
    const pressed = nearestFoe && distance(p, nearestFoe) < 58;
    if (dGoal < 300 && Math.abs(p.y - pitch.cy) < 190) {
      shootBall(ball, p, 0.55 + Math.random() * 0.45);
      match.onShot(p);
      return;
    }
    if (pressed && Math.random() < 0.7) {
      const mates = myTeam.filter((m) => m !== p);
      const target = pickPassTarget(p, mates, p.face);
      if (target) { passBall(ball, p, target); match.onPass(p); return; }
    }
    tx = goal.x; ty = goal.y + (p.y < pitch.cy ? -30 : 30);
    sprint = distance(p, goal) > 240 && p.stamina > 25;
  } else if (hasBall) {
    // A teammate has it: spread out, one of us makes the forward run.
    const idx = myTeam.indexOf(p);
    const lane = (idx % 2 === 0 ? -1 : 1);
    tx = carrier.x + (p.team === 'home' ? 130 : -130);
    ty = clampToPitch({ x: 0, y: pitch.cy + lane * 170 }).y;
    if (idx === 3) { tx = goal.x + (p.team === 'home' ? -190 : 190); ty = pitch.cy + lane * 60; }
    sprint = false;
  } else if (carrier) {
    // They have it: the closest of us presses, the rest drop goal-side.
    const closest = nearestOf(carrier, myTeam);
    if (closest === p) {
      tx = carrier.x; ty = carrier.y; sprint = true;
    } else {
      tx = (p.x + myGoal.x) / 2 + (p.team === 'home' ? -40 : 40);
      ty = pitch.cy + (myTeam.indexOf(p) - 2) * 95;
    }
  } else {
    // Loose ball: the closest of us chases it.
    const closest = nearestOf(ball, myTeam);
    if (closest === p) { tx = ball.x; ty = ball.y; sprint = distance(p, ball) > 160; }
    else { tx = p.x; ty = p.y; }
  }

  const speed = TUNING.walkSpeed * mode.aiSpeed;
  steerPlayer(p, tx, ty, speed, dt, sprint);
}

export function decideKeeper(p, match, dt) {
  const ball = match.ball;
  // With the ball: hold it a beat, then distribute to a teammate —
  // a keeper who stands on it forever kills the game.
  if (ball.owner === p) {
    if (!p.distAt) p.distAt = match.now;
    if (match.now - p.distAt > 0.7) {
      const mates = match.team(p.team).filter((m) => m !== p);
      const target = pickPassTarget(p, mates, p.team === 'home' ? 0 : Math.PI);
      if (target) { passBall(ball, p, target); match.onPass(p); }
      p.distAt = 0;
    }
    return;
  }
  p.distAt = 0;
  const spot = keeperSpot(p, ball);
  // Dive at a fast ball heading for our goal.
  const goal = ownGoal(p.team);
  const incoming = !ball.owner && Math.hypot(ball.vx, ball.vy) > 380 &&
    ((p.team === 'home' && ball.vx < 0 && ball.x < pitch.cx) ||
     (p.team === 'away' && ball.vx > 0 && ball.x > pitch.cx));
  if (incoming && distance(p, ball) < 200 && Math.random() < match.mode.gkSave) {
    steerPlayer(p, ball.x, ball.y, TUNING.gkDiveSpeed, dt, true);
    return;
  }
  steerPlayer(p, spot.x, spot.y, TUNING.walkSpeed * 0.95, dt, false);
  // Smother a slow ball that reaches the keeper.
  if (!ball.owner && distance(p, ball) < 24 && Math.hypot(ball.vx, ball.vy) < 300) {
    ball.owner = p; ball.lastTouch = p;
  }
}

function nearestOf(point, players) {
  let best = null, bd = 1e9;
  for (const p of players) {
    const d = distance(point, p);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}
