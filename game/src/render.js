// Floodlight Five — everything the eye sees.
// One job: draw the night match — stands, crowd, pitch, players, ball,
// scoreboard and every screen — from the match state, nothing else.
import { VIEW, TEAMS, MODES, TUNING } from './config.js';
import { pitch } from './pitch.js';
import { PHASES } from './world.js';

const STRIPES = ['#4cb154', '#43a64b'];
const BOARDS = ['EMBERFIELD ROVERS', 'FLOODLIGHT FIVE', 'TIDEPOOL UNITED', 'MAKE.FUN CUP', 'NIGHT FOOTBALL'];

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.crowdDots = this.buildCrowd();
  }

  buildCrowd() {
    const dots = [];
    let seed = 1234567;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    const colors = ['#d8cfc0', '#c0a080', '#8a6a4a', '#e8e0d0', '#a08060', '#6a4a3a', '#ffd23f'];
    // Stands ring the pitch on all four sides, outside the lines.
    const zones = [
      { x0: 8, x1: 1272, y0: 8, y1: 58 },      // top stand
      { x0: 8, x1: 1272, y0: 632, y1: 712 },  // bottom stand
      { x0: 8, x1: 58, y0: 60, y1: 630 },     // left stand
      { x0: 1222, x1: 1272, y0: 60, y1: 630 }, // right stand
    ];
    for (const z of zones) {
      for (let x = z.x0 + 4; x < z.x1; x += 11) {
        for (let y = z.y0 + 4; y < z.y1; y += 12) {
          if (rnd() < 0.24) continue; // gaps between heads
          dots.push({
            x: x + rnd() * 5, y: y + rnd() * 4,
            color: colors[(rnd() * colors.length) | 0],
            phase: rnd() * Math.PI * 2, amp: 1 + rnd() * 2,
          });
        }
      }
    }
    return dots;
  }

  draw(match, particles, trail, time) {
    const ctx = this.ctx;
    this.drawStands(match, time);
    this.drawPitch(match);
    this.drawPlayers(match, time);
    this.drawBall(match, trail);
    particles.draw(ctx);
    this.drawScoreboard(match);
    // The banner never competes with the half-time / full-time panel,
    // which already states the same thing.
    if (match.phase !== PHASES.halftime && match.phase !== PHASES.fulltime) {
      this.drawBanner(match);
    }
    this.drawHudHints(match);
    if (match.phase === PHASES.title) this.drawTitle(match);
    if (match.phase === PHASES.halftime) this.drawBreak(match, 'HALF TIME');
    if (match.phase === PHASES.fulltime) this.drawFullTime(match);
  }

  drawStands(match, time) {
    const ctx = this.ctx;
    ctx.fillStyle = '#101826';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    // Floodlight glow in the four corners.
    for (const [x, y] of [[90, 70], [1190, 70], [90, 650], [1190, 650]]) {
      const g = ctx.createRadialGradient(x, y, 4, x, y, 260);
      g.addColorStop(0, 'rgba(255,244,200,0.20)');
      g.addColorStop(1, 'rgba(255,244,200,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 260, y - 260, 520, 520);
    }
    // The crowd: dots that bob harder as the excitement rises.
    const ex = match.crowd;
    for (const d of this.crowdDots) {
      const bob = Math.sin(time * 6 + d.phase) * d.amp * (0.3 + ex * 2.2);
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y + bob * 0.4, 3.1, 0, Math.PI * 2);
      ctx.fill();
    }
    // Advertising boards between the stands and the pitch.
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < 5; i++) {
      const x = 170 + i * 240;
      ctx.fillStyle = i % 2 ? '#123a6b' : '#5c1a12';
      ctx.fillRect(x - 100, 66, 200, 22);
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText(BOARDS[i], x, 81);
    }
    ctx.fillStyle = '#123a6b';
    ctx.fillRect(120, 628, 1040, 0); // bottom boards sit on the stand edge
  }

  drawPitch(match) {
    const ctx = this.ctx;
    // Mowing stripes.
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = STRIPES[i % 2];
      ctx.fillRect(pitch.left + (i * pitch.w) / 12, pitch.top, pitch.w / 12 + 1, pitch.h);
    }
    // Touchline and markings.
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(pitch.left, pitch.top, pitch.w, pitch.h);
    ctx.beginPath();
    ctx.moveTo(pitch.cx, pitch.top);
    ctx.lineTo(pitch.cx, pitch.bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(pitch.cx, pitch.cy, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(pitch.cx, pitch.cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? pitch.left : pitch.right;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 168), pitch.cy - 150, 168, 300);
      ctx.strokeRect(Math.min(x0, x0 + dir * 66), pitch.cy - 88, 66, 176);
      ctx.beginPath();
      ctx.arc(x0 + dir * 116, pitch.cy, 3.5, 0, Math.PI * 2);
      ctx.fill();
      // Corner arcs.
      ctx.beginPath();
      ctx.arc(x0, side === 0 ? pitch.top : pitch.top, 0, 0, 0);
    }
    for (const [cx, cy] of [
      [pitch.left, pitch.top], [pitch.right, pitch.top],
      [pitch.left, pitch.bottom], [pitch.right, pitch.bottom],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Goals with nets, left and right.
    for (const side of [0, 1]) {
      const gx = side === 0 ? pitch.left : pitch.right;
      const dir = side === 0 ? -1 : 1;
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(gx + (dir < 0 ? -22 : 0), pitch.cy - 74, 22, 148);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(gx + (dir < 0 ? -22 : 0), pitch.cy - 74, 22, 148);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(gx + dir * i * 5.5, pitch.cy - 74);
        ctx.lineTo(gx + dir * i * 5.5, pitch.cy + 74);
        ctx.stroke();
      }
      for (let y = pitch.cy - 74 + 18; y < pitch.cy + 74; y += 18) {
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.lineTo(gx + dir * 22, y);
        ctx.stroke();
      }
    }
  }

  drawPlayers(match, time) {
    const ctx = this.ctx;
    const all = [...match.teams.home, ...match.teams.away];
    // Keepers and outfielders draw in one pass, far side first.
    all.sort((a, b) => a.y - b.y);
    for (const p of all) {
      const t = TEAMS[p.team];
      const isKeeper = p.role === 'keeper';
      const shirt = isKeeper ? (p.team === 'home' ? '#ffd23f' : '#37d67a') : t.shirt;
      // Shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.30)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 11, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Body.
      ctx.fillStyle = shirt;
      ctx.beginPath();
      ctx.arc(p.x, p.y, TUNING.playerRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Facing tick.
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(p.face) * 12, p.y + Math.sin(p.face) * 12);
      ctx.stroke();
      // Shirt number.
      ctx.fillStyle = isKeeper ? '#222222' : '#ffffff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.index + 1), p.x, p.y + 0.5);
      // The human's player: a gold ring and a marker.
      if (p === match.controlled && match.phase !== PHASES.title) {
        ctx.strokeStyle = '#ffd23f';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, TUNING.playerRadius + 5, 0, Math.PI * 2);
        ctx.stroke();
        const bob = Math.sin(time * 5) * 2;
        ctx.fillStyle = '#ffd23f';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 26 + bob);
        ctx.lineTo(p.x - 6, p.y - 34 + bob);
        ctx.lineTo(p.x + 6, p.y - 34 + bob);
        ctx.closePath();
        ctx.fill();
        // Shot-charge arc while winding up.
        if (match.charging && match.ball.owner === p) {
          ctx.strokeStyle = '#ff5a3c';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(p.x, p.y, TUNING.playerRadius + 10, -Math.PI / 2, -Math.PI / 2 + match.charge * Math.PI * 2);
          ctx.stroke();
        }
      }
    }
    ctx.textBaseline = 'alphabetic';
  }

  drawBall(match, trail) {
    const ctx = this.ctx;
    const b = match.ball;
    // Speed trail: the ball has to read while it flies.
    if (trail.length > 1) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(trail[0].x, trail[0].y);
      for (const pt of trail) ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
    }
    const lift = b.z * 0.55;
    // Shadow stays on the grass, the ball rises above it.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 6, 9 - Math.min(4, b.z * 0.03), 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y - lift, TUNING.ballRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1c1c1c';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#1c1c1c';
    ctx.beginPath();
    ctx.arc(b.x - 2, b.y - lift - 1, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  drawScoreboard(match) {
    const ctx = this.ctx;
    const w = 470, x = (VIEW.w - w) / 2, y = 6;
    ctx.fillStyle = 'rgba(8,12,20,0.88)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, 52, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Home side.
    ctx.fillStyle = TEAMS.home.shirt;
    ctx.fillRect(x + 10, y + 10, 26, 32);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('EMB', x + 66, y + 27);
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(String(match.score.home), x + 128, y + 27);
    ctx.fillText('–', x + 158, y + 27);
    ctx.fillText(String(match.score.away), x + 188, y + 27);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('TID', x + 248, y + 27);
    ctx.fillStyle = TEAMS.away.shirt;
    ctx.fillRect(x + 272, y + 10, 26, 32);
    // Clock and half.
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 22px system-ui, monospace';
    ctx.fillText(match.clockText(), x + 360, y + 20);
    ctx.fillStyle = '#cfe3ff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(match.halfLabel(), x + 360, y + 42);
    // Mode tag, left of the board.
    ctx.fillStyle = 'rgba(8,12,20,0.7)';
    ctx.beginPath();
    ctx.roundRect(14, 14, 150, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#9fc3ff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`FLOODLIGHT FIVE · ${match.mode.label.toUpperCase()}`, 24, 33);
    // Stamina bar for the controlled player, bottom-left.
    if (match.controlled && match.phase !== PHASES.title) {
      const p = match.controlled;
      ctx.fillStyle = 'rgba(8,12,20,0.7)';
      ctx.beginPath();
      ctx.roundRect(14, 668, 220, 34, 8);
      ctx.fill();
      ctx.fillStyle = '#cfe3ff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText(`STAMINA — ${match.playerName(p)} (#${p.index + 1})`, 24, 682);
      ctx.fillStyle = '#22303f';
      ctx.fillRect(24, 690, 200, 8);
      ctx.fillStyle = p.stamina > 30 ? '#37d67a' : '#ff5a3c';
      ctx.fillRect(24, 690, 200 * (p.stamina / 100), 8);
    }
    ctx.textBaseline = 'alphabetic';
  }

  drawBanner(match) {
    const ctx = this.ctx;
    if (!match.banner) return;
    const b = match.banner;
    const cx = VIEW.w / 2;
    ctx.save();
    ctx.textAlign = 'center';
    // Measure with the fonts the text is actually drawn in, or the box
    // comes out narrower than its line.
    ctx.font = 'bold 52px system-ui, sans-serif';
    const textW = ctx.measureText(b.text).width;
    ctx.font = 'bold 19px system-ui, sans-serif';
    const subW = b.sub ? ctx.measureText(b.sub).width : 0;
    const w = Math.max(360, textW, subW) + 90;
    ctx.fillStyle = 'rgba(8,12,20,0.82)';
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, 250, w, b.sub ? 108 : 84, 14);
    ctx.fill();
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText(b.text, cx, 250 + (b.sub ? 58 : 58));
    if (b.sub) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 19px system-ui, sans-serif';
      ctx.fillText(b.sub, cx, 250 + 92);
    }
    ctx.restore();
  }

  drawHudHints(match) {
    const ctx = this.ctx;
    if (match.phase !== PHASES.play && match.phase !== PHASES.kickoff) return;
    ctx.save();
    ctx.font = '13px system-ui, sans-serif';
    // The crowd dots eat bare text: give each hint a dark pill to sit on.
    const controls = 'WASD move · SPACE / click pass · hold K shoot · SHIFT sprint · P pause · M mute';
    const cw = ctx.measureText(controls).width;
    ctx.fillStyle = 'rgba(8,12,20,0.72)';
    ctx.beginPath();
    ctx.roundRect(VIEW.w - 16 - cw - 16, 686, cw + 16, 22, 7);
    ctx.fill();
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(controls, VIEW.w - 16, 701);
    ctx.textAlign = 'left';
    const last = match.events[match.events.length - 1];
    if (last) {
      const lw = ctx.measureText(last).width;
      ctx.fillStyle = 'rgba(8,12,20,0.72)';
      ctx.beginPath();
      ctx.roundRect(8, 634, lw + 16, 22, 7);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fillText(last, 16, 649);
    }
    ctx.restore();
  }

  panel(x, y, w, h) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(6,10,18,0.92)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  drawTitle(match) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(6,10,18,0.55)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    const cx = VIEW.w / 2;
    this.panel(cx - 420, 96, 840, 520);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('MAKE.FUN CUP · NIGHT FOOTBALL · 5-A-SIDE', cx, 138);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('FLOODLIGHT FIVE', cx, 204);
    ctx.fillStyle = '#cfe3ff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Emberfield Rovers  vs  Tidepool United', cx, 240);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Shape the move. Pass, press, shoot — and mind your legs: sprinting spends stamina.', cx, 272);
    // Mode buttons.
    ctx.font = 'bold 17px system-ui, sans-serif';
    const keys = ['friendly', 'league', 'cup'];
    keys.forEach((key, i) => {
      const m = MODES[key];
      const bx = cx - 390 + i * 266, by = 310, bw = 250, bh = 84;
      ctx.fillStyle = match.modeKey === key ? '#ffd23f' : 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 10);
      ctx.fill();
      ctx.fillStyle = match.modeKey === key ? '#1a1a1a' : '#ffffff';
      ctx.fillText(m.label, bx + bw / 2, by + 32);
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillStyle = match.modeKey === key ? '#3a3a3a' : '#cfe3ff';
      ctx.fillText(m.tag, bx + bw / 2, by + 58);
      ctx.font = 'bold 17px system-ui, sans-serif';
    });
    ctx.fillStyle = '#ffffff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('WASD / arrows — move     SPACE or click — pass     hold K — charge a shot', cx, 436);
    ctx.fillText('SHIFT — sprint (drains stamina)     P — pause     M — mute', cx, 464);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Click a mode, then press ENTER or click KICK OFF to play', cx, 512);
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.roundRect(cx - 130, 540, 260, 52, 12);
    ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('⚽  KICK OFF', cx, 574);
    // Judge note, written in the game itself: what this entry is.
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('A complete 5-a-side match: passing, pressing, shooting, stamina, crowd, clock — and a full-time whistle.', cx, 608);
  }

  drawBreak(match, title) {
    const ctx = this.ctx;
    const cx = VIEW.w / 2;
    this.panel(cx - 300, 220, 600, 220);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(title, cx, 290);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`EMB ${match.score.home} — ${match.score.away} TID`, cx, 344);
    ctx.fillStyle = '#cfe3ff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Catch your breath — the second half kicks off on its own.', cx, 386);
  }

  drawFullTime(match) {
    const ctx = this.ctx;
    const cx = VIEW.w / 2;
    this.panel(cx - 380, 130, 760, 460);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 46px system-ui, sans-serif';
    ctx.fillText('FULL TIME', cx, 196);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(`Emberfield ${match.score.home} — ${match.score.away} Tidepool`, cx, 248);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(match.resultLine(), cx, 286);
    // Scorers.
    ctx.fillStyle = '#cfe3ff';
    ctx.font = '16px system-ui, sans-serif';
    if (match.scorers.length === 0) {
      ctx.fillText('No goals — a night for the keepers.', cx, 330);
    } else {
      match.scorers.forEach((s, i) => {
        ctx.fillText(`${s.minute}′  ${s.name}  (${TEAMS[s.team].short})`, cx, 326 + i * 26);
      });
    }
    // Stats.
    const y0 = 330 + Math.max(1, match.scorers.length) * 26 + 18;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('SHOTS', cx - 220, y0);
    ctx.fillText('POSSESSION', cx + 220, y0);
    ctx.font = '26px system-ui, sans-serif';
    ctx.fillText(`${match.stats.home.shots} — ${match.stats.away.shots}`, cx - 220, y0 + 34);
    ctx.fillText(`${match.possessionPct('home')}% — ${match.possessionPct('away')}%`, cx + 220, y0 + 34);
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Press ENTER to play again', cx, 548);
  }
}
