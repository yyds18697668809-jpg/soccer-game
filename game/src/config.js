// Floodlight Five — tuning, teams and modes.
// One job: every number the game balances on lives here, so a balance
// change never touches the rules or the drawing.
export const VIEW = { w: 1280, h: 720 };

// The pitch, in canvas pixels. Goals sit on the left and right edges.
export const PITCH = { x: 70, y: 96, w: 1140, h: 524 };
export const GOAL = { half: 74, depth: 26 }; // mouth half-height, box depth

// A match is two halves of 90 real seconds; the clock shows game time
// where one real second is half a game minute (90:00 at full time).
export const HALF_SECONDS = 90;
export const CLOCK_RATE = 0.5; // game minutes per real second

export const TEAMS = {
  home: {
    key: 'home', name: 'Emberfield Rovers', short: 'EMB',
    shirt: '#e8442e', shorts: '#ffffff', trim: '#ffd23f',
    names: ['Ash', 'Bram', 'Cole', 'Dex', 'Eli'], keeper: 'Finn',
  },
  away: {
    key: 'away', name: 'Tidepool United', short: 'TID',
    shirt: '#1f6fd6', shorts: '#0d2b52', trim: '#7fd4ff',
    names: ['Gus', 'Hal', 'Ivo', 'Jay', 'Kip'], keeper: 'Lou',
  },
};

// Difficulty modes picked on the title screen.
export const MODES = {
  friendly: { label: 'Friendly', tag: 'A gentle kickabout', aiSpeed: 0.86, aiReact: 0.55, gkSave: 0.34, press: 0.5 },
  league: { label: 'League Night', tag: 'Even sides, honest game', aiSpeed: 1.0, aiReact: 0.8, gkSave: 0.5, press: 0.75 },
  cup: { label: 'Cup Final', tag: 'Their best eleven. Or five.', aiSpeed: 1.12, aiReact: 1.0, gkSave: 0.66, press: 1.0 },
};

export const TUNING = {
  playerRadius: 13,
  ballRadius: 7,
  walkSpeed: 205,      // px per second
  sprintSpeed: 295,
  accel: 1500,
  friction: 0.985,     // ball roll retained per 1/60s step, scaled by dt
  dribbleKick: 170,    // ball speed while carried
  passSpeed: 520,
  passLead: 0.35,      // seconds of receiver motion led by a pass
  shotMin: 430,
  shotMax: 860,
  chargeTime: 0.7,     // seconds to full shot power
  tackleCooldown: 0.9,
  tackleRange: 26,
  staminaDrain: 24,    // per second while sprinting
  staminaRegen: 13,    // per second while not sprinting
  staminaShotFloor: 0.55, // shot power multiplier at zero stamina
  gkDiveSpeed: 430,
  crowdBase: 0.12,
};
