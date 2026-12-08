// Floodlight Five — the match itself.
// One job: the state machine (title, kickoff, play, goal, halftime,
// full time), the clock, the score, stamina, stats and every restart.
import { TEAMS, MODES, HALF_SECONDS, CLOCK_RATE, TUNING } from './config.js';
import { mulberry32 } from './random.js';
import { pitch, formationSpots, restartSpot, outOfBounds } from './pitch.js';
import {
  makeBall, makePlayer, distance, angleTo, steerPlayer,
  carryBall, rollBall, kickBall, tryTackle, claimBall,
} from './physics.js';
import { decideOutfield, decideKeeper, pickPassTarget, passBall, shootBall } from './ai.js';

export const PHASES = {
  title: 'title', kickoff: 'kickoff', play: 'play', goal: 'goal',
  restart: 'restart', halftime: 'halftime', fulltime: 'fulltime',
};

export class Match {
  constructor(seed = 20261208) {
    this.rng = mulberry32(seed);
    this.seed = seed;
    this.modeKey = 'league';
    this.mode = MODES.league;
    this.phase = PHASES.title;
    this.phaseAt = 0;
    this.now = 0;               // real seconds since match object created
    this.played = 0;            // real seconds of play (clock runs on this)
    this.half = 1;
    this.score = { home: 0, away: 0 };
    this.scorers = [];
    this.stats = {
      home: { shots: 0, onTarget: 0, possession: 0 },
      away: { shots: 0, onTarget: 0, possession: 0 },
    };
    this.teams = { home: [], away: [] };
    this.ball = makeBall(pitch.cx, pitch.cy);
    this.controlled = null;     // the red player the human drives
    this.switchAt = -10;
    this.charge = 0;            // shot charge 0..1
    this.charging = false;
    this.banner = null;         // { text, sub, until }
    this.crowd = 0.12;          // crowd excitement 0..1
    this.events = [];           // recent text events for the log line
    this.lastGoal = null;
    this.restart = null;        // pending restart { kind, team, spot, at }
    this.possessAt = 0;         // when the current carrier won the ball
    this.possessGuard = 0.9;    // seconds a new carrier cannot be tackled
    this.setupTeams();
    // Title screen: the teams hold their shape and the ball rests at
    // the centre spot. kickoff() runs only when a match actually starts.
    this.ball = makeBall(pitch.cx, pitch.cy);
    this.phase = PHASES.title;
  }

  team(key) { return this.teams[key]; }

  setupTeams() {
    for (const key of ['home', 'away']) {
      const spots = formationSpots(key);
      this.teams[key] = spots.map((s, i) => makePlayer(key, i, s.x, s.y));
    }
    this.controlled = this.teams.home[3];
  }

  setMode(key) {
    this.modeKey = key;
    this.mode = MODES[key];
  }

  startMatch() {
    this.score = { home: 0, away: 0 };
    this.scorers = [];
    this.stats = {
      home: { shots: 0, onTarget: 0, possession: 0 },
      away: { shots: 0, onTarget: 0, possession: 0 },
    };
    this.played = 0; this.half = 1;
    this.kickoff('home');
    this.showBanner('KICK OFF', `${TEAMS.home.name} vs ${TEAMS.away.name}`, 2.2);
    this.log('Kick off — Emberfield get us going.');
  }

  kickoff(teamKey) {
    for (const key of ['home', 'away']) {
      const spots = formationSpots(key);
      this.teams[key].forEach((p, i) => {
        p.x = spots[i].x; p.y = spots[i].y; p.vx = 0; p.vy = 0;
        p.stamina = Math.min(100, p.stamina + 30);
      });
    }
    this.ball = makeBall(pitch.cx, pitch.cy);
    const taker = this.teams[teamKey][3];
    this.ball.owner = taker;
    this.ball.lastTouch = taker;
    this.phase = PHASES.kickoff;
    this.phaseAt = this.now;
    this.controlled = this.teams.home[3];
  }

  showBanner(text, sub, seconds) {
    this.banner = { text, sub: sub || '', until: this.now + seconds };
  }

  log(text) {
    this.events.push(text);
    if (this.events.length > 4) this.events.shift();
  }

  clockText() {
    const gameSeconds = Math.floor(this.played * CLOCK_RATE * 60);
    const capped = Math.min(gameSeconds, 90 * 60);
    const mm = String(Math.floor(capped / 60)).padStart(2, '0');
    const ss = String(capped % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  halfLabel() {
    if (this.phase === PHASES.fulltime) return 'FULL TIME';
    return this.half === 1 ? '1st HALF' : '2nd HALF';
  }

  onPass(p) { /* stats hook: a completed pass shapes the move */ }
  onShot(p) {
    this.stats[p.team].shots += 1;
  }

  // --- human input -------------------------------------------------
  // Called every frame with the current keys; drives the controlled
  // player, passes, charged shots and sprinting with stamina.
  applyInput(input, dt) {
    if (this.phase !== PHASES.play && this.phase !== PHASES.kickoff) return;
    const p = this.controlled;
    if (!p) return;
    let mx = 0, my = 0;
    if (input.left) mx -= 1;
    if (input.right) mx += 1;
    if (input.up) my -= 1;
    if (input.down) my += 1;
    const moving = mx !== 0 || my !== 0;
    if (moving) {
      const len = Math.hypot(mx, my);
      const sprint = input.sprint && p.stamina > 1;
      const tx = p.x + (mx / len) * 60, ty = p.y + (my / len) * 60;
      steerPlayer(p, tx, ty, TUNING.walkSpeed, dt, sprint);
      p.sprinting = sprint;
    } else {
      p.vx *= 0.82; p.vy *= 0.82;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.sprinting = false;
    }
    // Stamina: sprinting spends it, everything else banks it.
    if (p.sprinting) p.stamina = Math.max(0, p.stamina - TUNING.staminaDrain * dt);
    else p.stamina = Math.min(100, p.stamina + TUNING.staminaRegen * dt);

    // Pass: tap Space/J, or click — toward the mouse when one is given.
    if (input.passPressed) this.humanPass(input);
    // Shoot: hold K (or hold Space with no tap?) — K charges, release fires.
    if (input.shootHeld && this.ball.owner === p) {
      this.charging = true;
      this.charge = Math.min(1, this.charge + dt / TUNING.chargeTime);
    } else if (this.charging) {
      if (this.ball.owner === p) {
        shootBall(this.ball, p, Math.max(0.25, this.charge));
        this.onShot(p);
        this.log(`${this.playerName(p)} shoots!`);
      }
      this.charging = false; this.charge = 0;
    }
  }

  humanPass(input) {
    const p = this.controlled;
    if (this.ball.owner !== p) return;
    const mates = this.teams.home.filter((m) => m !== p);
    let aim = p.face;
    if (input.mouse) aim = angleTo(p, input.mouse);
    const target = pickPassTarget(p, mates, aim);
    if (target) {
      passBall(this.ball, p, target);
      this.onPass(p);
      this.log(`${this.playerName(p)} finds ${this.playerName(target)}.`);
    }
  }

  playerName(p) {
    const t = TEAMS[p.team];
    return p.role === 'keeper' ? t.keeper : t.names[p.index - 1];
  }

  // Pick who the human drives: the red outfielder nearest the ball,
  // with a short hold so control never flickers mid-run.
  chooseControlled() {
    if (this.now - this.switchAt < 0.6) return;
    const outfield = this.teams.home.filter((p) => p.role !== 'keeper');
    let best = this.controlled, bd = 1e9;
    for (const p of outfield) {
      const d = distance(p, this.ball);
      if (d < bd) { bd = d; best = p; }
    }
    if (best !== this.controlled) {
      this.controlled = best;
      this.switchAt = this.now;
    }
  }

  // --- the frame ----------------------------------------------------
  update(dt, input) {
    this.now += dt;
    if (this.banner && this.now > this.banner.until) this.banner = null;

    if (this.phase === PHASES.title) {
      this.idleDrift(dt);
      return;
    }
    if (this.phase === PHASES.fulltime) return;
    if (this.phase === PHASES.halftime) {
      if (this.now - this.phaseAt > 3.5) {
        this.half = 2;
        this.kickoff('away');
        this.showBanner('SECOND HALF', 'Tidepool to kick off', 2.0);
      }
      return;
    }
    if (this.phase === PHASES.goal) {
      if (this.now - this.phaseAt > 3.2) this.kickoff(this.lastGoal === 'home' ? 'away' : 'home');
      this.crowd = Math.max(this.crowd, 0.9);
      this.updateCrowd(dt);
      return;
    }
    if (this.phase === PHASES.restart) {
      if (this.restart && this.now >= this.restart.at) {
        const spot = this.restart.spot;
        this.ball = makeBall(spot.x, spot.y);
        const taker = this.restart.team === 'home'
          ? this.teams.home[2] : this.teams.away[2];
        taker.x = spot.x; taker.y = spot.y;
        this.ball.owner = taker;
        this.ball.lastTouch = taker;
        this.phase = PHASES.play;
        this.restart = null;
      }
      return;
    }

    // play / kickoff
    if (this.phase === PHASES.kickoff) this.phase = PHASES.play;
    this.played += dt;
    const halfEnd = this.half === 1 ? HALF_SECONDS : HALF_SECONDS * 2;
    if (this.played >= halfEnd) {
      if (this.half === 1) {
        this.phase = PHASES.halftime; this.phaseAt = this.now;
        this.showBanner('HALF TIME', `${TEAMS.home.short} ${this.score.home} — ${this.score.away} ${TEAMS.away.short}`, 3.2);
        this.log('Half time. Both sides catch their breath.');
      } else {
        this.phase = PHASES.fulltime;
        this.showBanner('FULL TIME', `${TEAMS.home.short} ${this.score.home} — ${this.score.away} ${TEAMS.away.short}`, 99);
        this.log('Full time — the floodlights buzz over a finished game.');
      }
      return;
    }

    this.applyInput(input, dt);
    this.chooseControlled();

    // AI for everyone except the controlled player.
    for (const key of ['home', 'away']) {
      for (const p of this.teams[key]) {
        if (p === this.controlled) continue;
        if (p.role === 'keeper') decideKeeper(p, this, dt);
        else decideOutfield(p, this, dt);
      }
    }

    // Stamina for AI players drifts back toward full.
    for (const key of ['home', 'away']) {
      for (const p of this.teams[key]) {
        if (p !== this.controlled) p.stamina = Math.min(100, p.stamina + 6 * dt);
      }
    }

    // Ball: carried, or rolling free. Track who won it last so a new
    // carrier gets a beat before anyone can tackle them.
    if (this.ball.owner) {
      if (this._owner !== this.ball.owner) {
        this._owner = this.ball.owner;
        this.possessAt = this.now;
      }
      carryBall(this.ball, this.ball.owner, dt);
      // A tackle can still nick it away on contact.
      const carrier = this.ball.owner;
      const foes = this.teams[carrier.team === 'home' ? 'away' : 'home'];
      for (const f of foes) {
        if (tryTackle(f, carrier, this.ball, this.now, this.possessAt + this.possessGuard)) {
          this._owner = null;
          this.log(`${this.playerName(f)} wins it back!`);
          break;
        }
      }
    } else {
      this._owner = null;
      rollBall(this.ball, dt);
      claimBall(this.ball, [...this.teams.home, ...this.teams.away]);
    }

    // Possession clock for the stats line.
    if (this.ball.owner) {
      this.stats[this.ball.owner.team].possession += dt;
    } else if (this.ball.lastTouch) {
      this.stats[this.ball.lastTouch.team].possession += dt * 0.5;
    }

    // Crowd mood follows the ball: loud near either goal.
    this.updateCrowd(dt);

    // Dead ball: goal, throw-in, corner or goal kick.
    const out = outOfBounds(this.ball);
    if (out) this.handleOut(out);
  }

  updateCrowd(dt) {
    const nearGoal = Math.min(
      Math.abs(this.ball.x - pitch.left), Math.abs(this.ball.x - pitch.right));
    const target = nearGoal < 260 ? 0.75 : TUNING.crowdBase;
    const rate = this.crowd < target ? 0.9 : 0.25;
    this.crowd += (target - this.crowd) * Math.min(1, rate * dt);
  }

  idleDrift(dt) {
    // On the title screen the teams hold their shape and the ball
    // rests at the centre spot, waiting for kick-off.
    this.ball.x = pitch.cx; this.ball.y = pitch.cy;
    this.ball.vx = 0; this.ball.vy = 0;
  }

  handleOut(out) {
    if (out.kind === 'goal') {
      const scoring = out.side === 'right' ? 'home' : 'away';
      this.score[scoring] += 1;
      const scorer = this.ball.lastTouch;
      const name = scorer ? this.playerName(scorer) : 'an own goal';
      this.scorers.push({ team: scoring, name, minute: this.clockText() });
      this.stats[scoring].onTarget += 1;
      this.lastGoal = scoring;
      this.phase = PHASES.goal;
      this.phaseAt = this.now;
      this.crowd = 1;
      this.showBanner('GOAL!', `${TEAMS[scoring].name} — ${name} scores. ${this.score.home} — ${this.score.away}`, 3.0);
      this.log(`GOAL! ${name} makes it ${this.score.home} — ${this.score.away}.`);
      return;
    }
    // Throw-in, corner or goal kick: the other side restarts.
    const lastTeam = this.ball.lastTouch ? this.ball.lastTouch.team : 'home';
    const other = lastTeam === 'home' ? 'away' : 'home';
    const spot = restartSpot(out.kind, out.side, this.ball);
    const label = out.kind === 'sideline' ? 'Throw-in' :
      (out.side === 'left' ? (lastTeam === 'away' ? 'Corner' : 'Goal kick')
        : (lastTeam === 'home' ? 'Corner' : 'Goal kick'));
    this.restart = { kind: out.kind, team: other, spot, at: this.now + 1.1 };
    this.phase = PHASES.restart;
    this.showBanner(label, `${TEAMS[other].name} to restart`, 1.0);
    this.log(`${label} — ${TEAMS[other].short} ball.`);
  }

  possessionPct(teamKey) {
    const total = this.stats.home.possession + this.stats.away.possession;
    if (total < 1) return 50;
    return Math.round((this.stats[teamKey].possession / total) * 100);
  }

  resultLine() {
    if (this.score.home > this.score.away) return 'Emberfield Rovers win it!';
    if (this.score.away > this.score.home) return 'Tidepool United take the night.';
    return 'Honours even under the lights.';
  }
}
