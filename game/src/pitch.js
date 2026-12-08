// Floodlight Five — pitch geometry.
// One job: every line, box and goalmouth on the field, as numbers the
// rules and the renderer both trust.
import { PITCH, GOAL } from './config.js';

export const pitch = {
  left: PITCH.x,
  right: PITCH.x + PITCH.w,
  top: PITCH.y,
  bottom: PITCH.y + PITCH.h,
  w: PITCH.w,
  h: PITCH.h,
  cx: PITCH.x + PITCH.w / 2,
  cy: PITCH.y + PITCH.h / 2,
};

// The two goals: home defends the left, away defends the right.
export function goalmouth(teamKey) {
  const x = teamKey === 'home' ? pitch.left : pitch.right;
  return { x, top: pitch.cy - GOAL.half, bottom: pitch.cy + GOAL.half };
}

// Attack target: the centre of the goal a team shoots at.
export function attackGoal(teamKey) {
  const g = goalmouth(teamKey === 'home' ? 'away' : 'home');
  return { x: g.x, y: pitch.cy };
}

// Defence target: the centre of the goal a team protects.
export function ownGoal(teamKey) {
  const g = goalmouth(teamKey);
  return { x: g.x, y: pitch.cy };
}

export function clampToPitch(p, margin = 0) {
  p.x = Math.max(pitch.left + margin, Math.min(pitch.right - margin, p.x));
  p.y = Math.max(pitch.top + margin, Math.min(pitch.bottom - margin, p.y));
  return p;
}

// Where the ball left the field: 'goal', 'sideline' or 'endline',
// plus which side it crossed, so the rules can restart play fairly.
export function outOfBounds(ball) {
  const r = 4;
  if (ball.x < pitch.left - r || ball.x > pitch.right + r) {
    const inMouth = ball.y > pitch.cy - GOAL.half && ball.y < pitch.cy + GOAL.half;
    return { kind: inMouth ? 'goal' : 'endline', side: ball.x < pitch.cx ? 'left' : 'right' };
  }
  if (ball.y < pitch.top - r || ball.y > pitch.bottom + r) {
    return { kind: 'sideline', side: ball.y < pitch.cy ? 'top' : 'bottom' };
  }
  return null;
}

// Kickoff formation: keeper, two backs, two forwards, on one side.
export function formationSpots(teamKey) {
  const dir = teamKey === 'home' ? 1 : -1;
  const gx = teamKey === 'home' ? pitch.left + 26 : pitch.right - 26;
  const mx = pitch.cx - dir * 210;
  const fx = pitch.cx - dir * 60;
  return [
    { x: gx, y: pitch.cy },                 // keeper
    { x: mx, y: pitch.cy - 150 },           // left back
    { x: mx, y: pitch.cy + 150 },           // right back
    { x: fx, y: pitch.cy - 95 },            // left forward
    { x: fx, y: pitch.cy + 95 },            // right forward
  ];
}

// A spot for a throw-in or goal kick restart, just inside the line.
export function restartSpot(kind, side, ball) {
  if (kind === 'sideline') {
    return {
      x: Math.max(pitch.left + 30, Math.min(pitch.right - 30, ball.x)),
      y: side === 'top' ? pitch.top + 26 : pitch.bottom - 26,
    };
  }
  // endline: goal kick from inside the box, corner from the corner arc
  const gx = side === 'left' ? pitch.left + 90 : pitch.right - 90;
  return { x: gx, y: pitch.cy + (ball.y < pitch.cy ? -60 : 60) };
}
