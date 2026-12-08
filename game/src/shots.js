// Floodlight Five — staged screenshot scenes.
// One job: drive the real match into the four moments the screenshots
// need (title, mid-match, goal, full time), using only the match's own
// functions — never drawing a fake frame.
import { PHASES } from './world.js';
import { shootBall } from './ai.js';
import { pitch } from './pitch.js';
import { kickBall } from './physics.js';

const STEP = 1 / 60;

function step(match, seconds, input) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i++) match.update(STEP, input || {});
}

// Scripted input that dribbles the controlled player toward the
// away goal, the way a player would.
function attackInput(match) {
  const p = match.controlled;
  const goal = { x: pitch.right - 60, y: pitch.cy + (p.y < pitch.cy ? -40 : 40) };
  return {
    up: p.y > goal.y + 12, down: p.y < goal.y - 12,
    left: false, right: p.x < goal.x,
    sprint: match.ball.owner === p && p.stamina > 30,
    shootHeld: false, passPressed: false, mouse: null,
    pausePressed: false, enterPressed: false,
  };
}

export async function stageShot(match, name, hooks) {
  const render = hooks.render;
  const settle = async (frames = 3) => {
    for (let i = 0; i < frames; i++) { render(); await tick(); }
  };
  const tick = () => new Promise((r) => setTimeout(r, 0));

  if (name === 'title') {
    match.phase = PHASES.title;
    await settle(5);
    return;
  }

  if (name === 'cover') {
    match.setMode('league');
    match.startMatch();
    match.played = 70; // 35:00 on the clock, late in the first half
    match.score = { home: 1, away: 0 };
    match.scorers = [{ team: 'home', name: 'Cole', minute: '18:24' }];
    // Play real football until we hold a clean attacking frame: our
    // ball, in their half, no banner up. If a goal interrupts, wait
    // for the kick-off to settle and attack again from the centre.
    for (let round = 0; round < 4; round++) {
      let clean = false;
      for (let i = 0; i < 8 * 60; i++) {
        match.update(STEP, attackInput(match));
        if (i % 20 === 0) render();
        await tick();
        if (match.phase === PHASES.play && !match.banner &&
            match.ball.owner && match.ball.owner.team === 'home' &&
            match.ball.x > pitch.cx + 80) { clean = true; break; }
        if (match.phase === PHASES.goal || match.phase === PHASES.halftime) break;
      }
      if (clean) break;
      for (let i = 0; i < 6 * 60 && match.phase !== PHASES.play; i++) {
        match.update(STEP, {});
        await tick();
      }
      match.kickoff('home');
      match.played = 70 + round; // keep the clock in the first half
    }
    await settle(4);
    return;
  }

  if (name === 'goal') {
    match.setMode('friendly');
    match.startMatch();
    match.played = 96; // 48:00, just after half time
    match.score = { home: 1, away: 1 };
    match.scorers = [
      { team: 'home', name: 'Cole', minute: '18:24' },
      { team: 'away', name: 'Hal', minute: '41:10' },
    ];
    // A real shot from close range, retried until it beats the keeper.
    for (let attempt = 0; attempt < 6 && match.phase !== PHASES.goal; attempt++) {
      const shooter = match.teams.home[4];
      shooter.x = 1060; shooter.y = pitch.cy - 30;
      shooter.vx = 0; shooter.vy = 0;
      match.ball.owner = shooter;
      match.ball.x = shooter.x + 20; match.ball.y = shooter.y;
      kickBall(match.ball, 0.06, 820, 240, shooter);
      match.onShot(shooter);
      for (let i = 0; i < 90 && match.phase !== PHASES.goal; i++) {
        match.update(STEP, {});
        if (i % 10 === 0) render();
        await tick();
      }
      if (match.phase === PHASES.restart || match.phase === PHASES.kickoff) {
        match.kickoff('home');
      }
    }
    hooks.onGoal(match);
    await settle(6);
    return;
  }

  if (name === 'fulltime') {
    match.setMode('league');
    match.startMatch();
    match.score = { home: 2, away: 1 };
    match.scorers = [
      { team: 'home', name: 'Cole', minute: '18:24' },
      { team: 'away', name: 'Hal', minute: '41:10' },
      { team: 'home', name: 'Dex', minute: '77:52' },
    ];
    match.stats.home.shots = 11; match.stats.away.shots = 7;
    match.stats.home.possession = 96; match.stats.away.possession = 78;
    match.half = 2; // straight to the end of the second half
    match.played = 179.4; // a breath from 90:00
    for (let i = 0; i < 90 && match.phase !== PHASES.fulltime; i++) {
      match.update(STEP, {});
      await tick();
    }
    await settle(5);
    return;
  }

  throw new Error(`unknown shot: ${name}`);
}
