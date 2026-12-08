// Floodlight Five — boot and the frame loop.
// One job: start the match, run it at a steady step, wire input, sound
// and the ?shot= scenes, and expose the game for testing.
import { Match, PHASES } from './world.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { Particles } from './particles.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const match = new Match(20261208);
const renderer = new Renderer(canvas);
const input = new Input(canvas);
const sounds = new SoundBank();
const particles = new Particles();

let paused = false;
let lastPhase = match.phase;
let lastOwner = null;
const trail = [];
let time = 0;

function noteSounds() {
  if (match.phase !== lastPhase) {
    if (match.phase === PHASES.kickoff) sounds.whistle(false);
    if (match.phase === PHASES.halftime || match.phase === PHASES.fulltime) sounds.whistle(true);
    if (match.phase === PHASES.goal) {
      sounds.cheer();
      sounds.jingle();
      const gx = match.lastGoal === 'home' ? 1210 : 70;
      particles.goalBurst(gx, 360);
      particles.floatText(gx - (match.lastGoal === 'home' ? 160 : -160), 300, 'GOAL!', '#ffd23f');
    }
    lastPhase = match.phase;
  }
  const owner = match.ball.owner;
  if (owner !== lastOwner) {
    if (lastOwner && !owner) sounds.kick(0.5);
    lastOwner = owner;
  }
  sounds.setCrowd(match.crowd);
}

function render() {
  renderer.draw(match, particles, trail, time);
}

function updateTrail(dt) {
  const b = match.ball;
  const speed = Math.hypot(b.vx, b.vy);
  if (!b.owner && speed > 320) {
    trail.push({ x: b.x, y: b.y });
    if (trail.length > 12) trail.shift();
  } else if (trail.length > 0) {
    trail.shift();
  }
  void dt;
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (frame.last ?? now)) / 1000 || 0.016);
  frame.last = now;
  time += dt;
  const snap = input.snapshot();

  // Title screen clicks: mode buttons and the kick-off button. A click
  // that works the title UI is consumed here: it must not also reach
  // the match as a pass on the very first frame of play.
  let titleClickUsed = false;
  if (match.phase === PHASES.title && snap.mouse) {
    const { x, y } = snap.mouse;
    const keys = ['friendly', 'league', 'cup'];
    keys.forEach((key, i) => {
      const bx = 640 - 390 + i * 266, by = 310;
      if (x >= bx && x <= bx + 250 && y >= by && y <= by + 84) {
        match.setMode(key);
        sounds.ensure();
        titleClickUsed = true;
      }
    });
    if (x >= 510 && x <= 770 && y >= 540 && y <= 592) {
      sounds.ensure();
      match.startMatch();
      sounds.whistle(false);
      titleClickUsed = true;
    }
  }
  if (titleClickUsed) { snap.passPressed = false; snap.mouse = null; }
  if (snap.enterPressed) {
    sounds.ensure();
    if (match.phase === PHASES.title) { match.startMatch(); sounds.whistle(false); }
    else if (match.phase === PHASES.fulltime) { match.startMatch(); sounds.whistle(false); }
  }
  if (snap.pausePressed && (match.phase === PHASES.play || match.phase === PHASES.kickoff)) {
    paused = !paused;
  }
  if (input.keys.has('m')) {
    sounds.setMuted(!sounds.muted);
    input.keys.delete('m');
  }

  if (!paused) {
    const active = match.phase === PHASES.play || match.phase === PHASES.kickoff;
    match.update(dt, active ? snap : {});
    particles.update(dt);
    updateTrail(dt);
  }
  noteSounds();
  render();
}

// ?shot= scenes: stage the moment with the real rules, then say ready.
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  window.__shotReady = false;
  stageShot(match, shot, {
    // In shot mode there is no frame loop, so the staged render also
    // advances the particles: confetti must be mid-air, not at spawn.
    render: () => { particles.update(1 / 15); render(); },
    onGoal: (m) => {
      const gx = m.lastGoal === 'home' ? 1210 : 70;
      particles.goalBurst(gx, 360);
    },
  }).then(() => {
    render();
    window.__shotReady = true;
  }).catch((err) => {
    console.error(err);
    window.__shotReady = true;
  });
} else {
  requestAnimationFrame(frame);
}

// For playtests and screenshots: the whole live game, read-only-ish.
window.__game = { match, particles, sounds, get paused() { return paused; } };
