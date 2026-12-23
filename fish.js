// Shared by the tank and the flight overlay. Every creature is drawn here,
// facing right, around (0, 0), roughly 100 units long.
const NAVY = '#022642';
const TAU = Math.PI * 2;
const BRIGHT = [
  { body: '#ff7f70', accent: '#ffb199', belly: '#ffd9cc' },
  { body: '#2ec4b6', accent: '#9be8de', belly: '#e0fbf7' },
  { body: '#ffd166', accent: '#ff9f1c', belly: '#fff3c4' },
  { body: '#9b5de5', accent: '#d0b0ff', belly: '#efe4ff' },
  { body: '#4cc9f0', accent: '#ffd166', belly: '#e0f7ff' },
  { body: '#ff9f1c', accent: '#ff5d3b', belly: '#ffe0b0' },
  { body: '#80ed99', accent: '#38a3a5', belly: '#e3f9e5' },
  { body: '#ff5d8f', accent: '#ffb3c6', belly: '#ffe5ec' }
];
const DEEP = [
  { body: '#6c8ead', accent: '#4f6d89', belly: '#e8f1f8' },
  { body: '#5b7083', accent: '#3d4f5e', belly: '#dfe7ee' },
  { body: '#7aa5b8', accent: '#587f92', belly: '#eef6f9' }
];
const rulesOf = typeof require === 'function' ? require('./rules.js').classify : classify;
// animals by size slot; rare and legendary copies get special animals
const POOLS = [
  ['tropical', 'seahorse', 'jellyfish', 'starfish'],
  ['angelfish', 'puffer', 'crab', 'turtle'],
  ['shark', 'whale']
];
const RARE_POOL = ['ray', 'squid', 'angler'];
const LEGENDARY_POOL = ['octopus', 'whale'];
const SIZES = [0.5, 0.8, 1.2];
const NAMES = {
  tropical: 'Tropical fish', angelfish: 'Angelfish', puffer: 'Pufferfish', seahorse: 'Seahorse',
  starfish: 'Starfish', crab: 'Crab', jellyfish: 'Jellyfish', shark: 'Shark', ray: 'Manta ray',
  turtle: 'Sea turtle', whale: 'Whale', squid: 'Squid', angler: 'Anglerfish', octopus: 'Octopus'
};

function rand32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// the same text always gives the same animal; different text gives a different one
function makeFish(seed, length) {
  const rnd = rand32(seed);
  const { slot, rarity } = rulesOf(length);
  const pool = rarity === 'legendary' ? LEGENDARY_POOL : rarity === 'rare' ? RARE_POOL : POOLS[slot];
  const sp = pool[Math.floor(rnd() * pool.length)];
  const pals = ['shark', 'ray', 'whale'].includes(sp) ? DEEP : BRIGHT;
  return {
    seed, sp, slot, rarity,
    pal: pals[Math.floor(rnd() * pals.length)],
    p: { a: 0.85 + rnd() * 0.3, b: 0.8 + rnd() * 0.4, n: 1 + Math.floor(rnd() * 3), c: rnd() },
    scale: SIZES[slot] * (0.9 + rnd() * 0.2) * (rarity === 'legendary' ? 1.25 : 1),
    floor: sp === 'crab' || sp === 'starfish'
  };
}

function eye(c, x, y, r, color) {
  c.fillStyle = NAVY; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.fillStyle = color; c.beginPath(); c.arc(x, y, r * 0.4, 0, TAU); c.fill();
}
function oval(c, x, y, rx, ry, rot = 0) {
  c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fill();
}

// Each animal is drawn in parts (body, tail, flippers...) so every part can move on its own.
// With no part given, the whole animal is drawn.
const DRAW = {
  tropical(c, f, t, P) {
    const { body, accent, belly } = f.pal, p = f.p, h = 21 * p.a, on = (n) => !P || P === n;
    if (on('tail')) {
      c.fillStyle = accent;
      c.beginPath(); c.moveTo(-24, 0); c.lineTo(-48, -17 * p.b); c.lineTo(-41, 0); c.lineTo(-48, 17 * p.b); c.fill();
    }
    if (on('body')) {
      c.fillStyle = accent;
      c.beginPath(); c.moveTo(-10, -h + 3); c.quadraticCurveTo(4, -h - 15 * p.b, 18, -h + 5); c.fill();
      c.fillStyle = body; oval(c, 0, 0, 32, h);
      c.save(); c.clip(); c.fillStyle = belly;
      for (let i = 0; i < p.n; i++) c.fillRect(-14 + i * 13, -h, 5, h * 2);
      c.restore();
      eye(c, 20, -4, 5.5, body);
    }
  },
  angelfish(c, f, t, P) {
    const { body, accent } = f.pal, p = f.p, on = (n) => !P || P === n;
    c.fillStyle = accent;
    if (on('tail')) {
      c.beginPath(); c.moveTo(-24, -3); c.bezierCurveTo(-40, -6, -52, -18, -70, -27);
      c.bezierCurveTo(-60, -10, -58, 10, -72, 29); c.bezierCurveTo(-52, 18, -38, 8, -24, 4); c.fill();
    }
    if (on('dorsal')) { c.beginPath(); c.moveTo(12, -19); c.quadraticCurveTo(0, -45 * p.b, -26, -58 * p.b); c.quadraticCurveTo(-20, -34, -10, -16); c.fill(); }
    if (on('belly')) { c.beginPath(); c.moveTo(6, 17); c.quadraticCurveTo(-4, 42 * p.b, -26, 60 * p.b); c.quadraticCurveTo(-20, 36, -12, 15); c.fill(); }
    if (on('body')) {
      c.fillStyle = body;
      c.beginPath(); c.moveTo(34, 3); c.bezierCurveTo(30, -12, 14, -22, -4, -20); c.bezierCurveTo(-18, -14, -24, -4, -26, 0);
      c.bezierCurveTo(-24, 6, -18, 14, -4, 18); c.bezierCurveTo(14, 22, 30, 14, 34, 3); c.fill();
      c.strokeStyle = NAVY; c.lineWidth = 2.5; c.lineCap = 'round'; c.beginPath();
      for (let i = 0; i < p.n; i++) { const x = -2 - i * 7; c.moveTo(x, -19); c.bezierCurveTo(x - 8, -6, x - 8, 6, x, 17); }
      c.stroke();
      eye(c, 20, -4, 6, body);
    }
  },
  puffer(c, f, t, P) {
    const { body, accent, belly } = f.pal, r = 24 * f.p.a, on = (n) => !P || P === n;
    if (on('tail')) { c.fillStyle = accent; c.beginPath(); c.moveTo(-r + 2, 0); c.lineTo(-r - 16, -9); c.lineTo(-r - 16, 9); c.fill(); }
    if (on('body')) {
      c.fillStyle = body; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
      c.save(); c.clip(); c.fillStyle = belly; c.fillRect(-r, r * 0.25, r * 2, r); c.restore();
      c.strokeStyle = accent; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath();
      for (let k = 0; k < 9; k++) { const a = -Math.PI * 0.95 + k * 0.38; c.moveTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(a) * (r + 6), Math.sin(a) * (r + 6)); }
      c.stroke();
      eye(c, r * 0.5, -r * 0.28, 5.5, body);
      c.strokeStyle = NAVY; c.lineWidth = 2; c.beginPath(); c.moveTo(r * 0.85, r * 0.2); c.lineTo(r * 0.85 + 5, r * 0.28); c.stroke();
    }
    if (on('fin')) { c.fillStyle = accent; oval(c, 2, 8, 8, 4); }
  },
  seahorse(c, f, t, P) {
    const { body, accent } = f.pal, on = (n) => !P || P === n;
    c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = body;
    if (on('body')) {
      c.lineWidth = 17; c.beginPath(); c.moveTo(8, -26); c.bezierCurveTo(0, -16, 16, -4, 6, 8); c.stroke();
      c.fillStyle = body; c.beginPath(); c.arc(9, -33, 9, 0, TAU); c.fill();
      c.lineWidth = 5; c.beginPath(); c.moveTo(15, -34); c.lineTo(29, -30); c.stroke();
      c.fillStyle = accent;
      for (const [x, y] of [[2, -42], [-3, -37], [-2, -29]]) { c.beginPath(); c.arc(x, y, 3, 0, TAU); c.fill(); }
      eye(c, 11, -35, 3.2, body);
    }
    if (on('tail')) { c.lineWidth = 8; c.beginPath(); c.moveTo(6, 8); c.bezierCurveTo(-4, 22, 14, 30, 6, 40); c.quadraticCurveTo(-4, 46, -8, 38); c.stroke(); }
    if (on('dorsal')) { c.fillStyle = accent; oval(c, -7, -6, 4, 9, 0.3); }
  },
  starfish(c, f) {
    const { body, accent } = f.pal, R = 27 * f.p.a, r = 11, o = (f.seed % 9) * 0.3;
    c.fillStyle = body; c.strokeStyle = body; c.lineWidth = 6; c.lineJoin = 'round';
    c.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5 + o, d = i % 2 ? r : R; c.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
    c.closePath(); c.fill(); c.stroke();
    c.fillStyle = accent;
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5 + o; c.beginPath(); c.arc(Math.cos(a) * R * 0.55, Math.sin(a) * R * 0.55, 2.4, 0, TAU); c.fill(); }
    c.beginPath(); c.arc(0, 0, 4, 0, TAU); c.fill();
  },
  crab(c, f, t, P) {
    const { body, accent } = f.pal, on = (n) => !P || P === n;
    c.strokeStyle = body; c.lineCap = 'round';
    if (on('legs')) {
      c.lineWidth = 3.5; c.beginPath();
      for (let i = 0; i < 3; i++) { const x = -14 + i * 11; c.moveTo(x, 6); c.lineTo(x - 6, 18); }
      c.stroke();
    }
    if (on('claw')) {
      c.lineWidth = 3.5; c.beginPath(); c.moveTo(22, -2); c.lineTo(34, -12); c.stroke();
      c.fillStyle = body; c.beginPath(); c.arc(37, -15, 8, 0, TAU); c.fill();
      c.fillStyle = NAVY; c.beginPath(); c.moveTo(38, -15); c.lineTo(48, -20); c.lineTo(44, -11); c.fill();
    }
    if (on('body')) {
      c.lineWidth = 3.5; c.beginPath(); c.moveTo(20, 4); c.lineTo(32, 6); c.stroke();
      c.fillStyle = body; oval(c, 0, 0, 24 * f.p.a, 15);
      c.beginPath(); c.arc(36, 4, 6, 0, TAU); c.fill();
      c.lineWidth = 2; c.beginPath(); c.moveTo(10, -10); c.lineTo(12, -19); c.moveTo(16, -9); c.lineTo(20, -17); c.stroke();
      c.fillStyle = NAVY; for (const [x, y] of [[12, -20], [20, -18]]) { c.beginPath(); c.arc(x, y, 2.6, 0, TAU); c.fill(); }
      c.fillStyle = accent; for (const [x, y] of [[-8, -4], [2, -7], [8, -1]]) { c.beginPath(); c.arc(x, y, 2.8, 0, TAU); c.fill(); }
    }
  },
  jellyfish(c, f, t, P) {
    const { body, accent } = f.pal, R = 25 * f.p.a, ph = f.seed % 9, on = (n) => !P || P === n;
    if (on('tent')) {
      c.strokeStyle = accent; c.lineWidth = 2.5; c.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        const x0 = -R * 0.7 + i * R * 0.35; c.beginPath(); c.moveTo(x0, 4);
        for (let k = 1; k <= 7; k++) c.lineTo(x0 + Math.sin(k * 0.8 + i + ph) * 3, 4 + k * 6);
        c.stroke();
      }
      c.strokeStyle = body; c.lineWidth = 4; c.beginPath();
      for (const x0 of [-R * 0.2, R * 0.2]) { c.moveTo(x0, 4); for (let k = 1; k <= 4; k++) c.lineTo(x0 + Math.sin(k + ph) * 4, 4 + k * 6); }
      c.stroke();
    }
    if (on('body')) {
      c.fillStyle = body; c.beginPath(); c.moveTo(-R, 2); c.bezierCurveTo(-R, -R * 1.5, R, -R * 1.5, R, 2);
      c.quadraticCurveTo(R * 0.66, 9, R * 0.33, 2); c.quadraticCurveTo(0, 9, -R * 0.33, 2); c.quadraticCurveTo(-R * 0.66, 9, -R, 2); c.fill();
      c.strokeStyle = accent; c.lineWidth = 2.2; c.beginPath(); c.arc(0, 2, R * 0.62, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
    }
  },
  shark(c, f, t, P) {
    const { body, accent, belly } = f.pal, k = f.p.a, on = (n) => !P || P === n;
    c.fillStyle = body;
    if (on('tail')) { c.beginPath(); c.moveTo(-38, 0); c.lineTo(-58, -26); c.lineTo(-48, 0); c.lineTo(-54, 18); c.fill(); }
    if (on('body')) {
      c.beginPath(); c.moveTo(8, -13 * k); c.lineTo(-8, -40 * f.p.b); c.lineTo(-14, -10 * k); c.fill();
      c.beginPath(); c.moveTo(18, 9 * k); c.lineTo(2, 28); c.lineTo(-2, 9 * k); c.fill();
      c.beginPath(); c.moveTo(50, 4); c.bezierCurveTo(36, -10 * k, 10, -16 * k, -18, -10 * k); c.bezierCurveTo(-30, -6, -36, -2, -40, 0);
      c.bezierCurveTo(-36, 4, -30, 8, -18, 10 * k); c.bezierCurveTo(8, 16 * k, 36, 14 * k, 50, 4); c.fill();
      c.save(); c.clip(); c.fillStyle = belly; c.fillRect(-50, 3, 110, 30); c.restore();
      c.strokeStyle = accent; c.lineWidth = 1.8; c.beginPath();
      for (let i = 0; i < 3; i++) { c.moveTo(20 - i * 4, -4); c.lineTo(18 - i * 4, 4); }
      c.stroke();
      eye(c, 37, -1, 2.8, belly);
    }
  },
  ray(c, f) {
    const { body, accent } = f.pal, p = f.p;
    c.strokeStyle = body; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(-22, 0);
    for (let x = -30; x >= -66; x -= 6) c.lineTo(x, Math.sin(x * 0.2) * 2.5);
    c.stroke();
    c.fillStyle = body; c.beginPath(); c.moveTo(46, 0); c.quadraticCurveTo(20, -34 * p.a, -14, -40 * p.a);
    c.quadraticCurveTo(-10, -14, -22, 0); c.quadraticCurveTo(-10, 14, -14, 40 * p.a); c.quadraticCurveTo(20, 34 * p.a, 46, 0); c.fill();
    c.fillStyle = accent;
    for (let i = 0; i < p.n + 2; i++) { const x = 18 - i * 11, y = (i % 2 ? 1 : -1) * (6 + (i % 3) * 3); c.beginPath(); c.arc(x, y, 3, 0, TAU); c.fill(); }
    c.fillStyle = NAVY; for (const y of [-7, 7]) { c.beginPath(); c.arc(32, y, 2.6, 0, TAU); c.fill(); }
  },
  turtle(c, f, t, P) {
    const { body, accent, belly } = f.pal, on = (n) => !P || P === n;
    c.fillStyle = accent;
    if (on('fl_up')) { c.save(); c.translate(16, -16); c.rotate(-0.9); oval(c, 14, 0, 16, 5); c.restore(); }
    if (on('fl_dn')) { c.save(); c.translate(16, 16); c.rotate(0.9); oval(c, 14, 0, 16, 5); c.restore(); }
    if (on('rear')) {
      for (const s of [-1, 1]) oval(c, -24, s * 15, 9, 4, -s * 0.4);
      c.beginPath(); c.moveTo(-28, 0); c.lineTo(-40, -3); c.lineTo(-40, 3); c.fill();
    }
    if (on('body')) {
      c.fillStyle = belly; oval(c, 36, 0, 11, 9);
      c.fillStyle = body; oval(c, 0, 0, 30 * f.p.a, 22);
      c.strokeStyle = accent; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 0, 17, 12, 0, 0, TAU);
      c.moveTo(0, -22); c.lineTo(0, 22); c.moveTo(-17, 0); c.lineTo(-28, -12); c.moveTo(-17, 0); c.lineTo(-28, 12);
      c.moveTo(17, 0); c.lineTo(28, -10); c.moveTo(17, 0); c.lineTo(28, 10); c.stroke();
      eye(c, 40, -4, 2.4, belly); eye(c, 40, 4, 2.4, belly);
    }
  },
  whale(c, f, t, P) {
    const { body, accent, belly } = f.pal, on = (n) => !P || P === n;
    const shape = () => {
      c.beginPath(); c.moveTo(62, 6); c.bezierCurveTo(56, -20, 14, -30, -22, -14);
      c.bezierCurveTo(-36, -8, -44, -4, -50, -4); c.lineTo(-62, -26); c.quadraticCurveTo(-56, -10, -52, 0);
      c.quadraticCurveTo(-56, 10, -62, 24); c.lineTo(-50, 4); c.bezierCurveTo(-44, 6, -36, 10, -22, 14);
      c.bezierCurveTo(10, 26, 52, 22, 62, 6);
    };
    const region = (x0, x1, draw) => { c.save(); c.beginPath(); c.rect(x0, -80, x1 - x0, 160); c.clip(); draw(); c.restore(); };
    if (on('tail')) region(-80, -46, () => { c.fillStyle = body; shape(); c.fill(); });
    if (on('body')) region(-46, 80, () => {
      c.fillStyle = body; shape(); c.fill();
      c.save(); shape(); c.clip(); c.fillStyle = belly; c.fillRect(-70, 6, 140, 40);
      c.strokeStyle = accent; c.lineWidth = 1.4; c.beginPath();
      for (let i = 0; i < 5; i++) { c.moveTo(36 - i * 9, 9); c.lineTo(34 - i * 9, 22); }
      c.stroke(); c.restore();
      if (f.p.c > 0.6) { c.fillStyle = '#ffffff'; oval(c, 30, -7, 9, 4, -0.3); }
      eye(c, 46, 2, 2.8, belly);
    });
    if (on('flipper')) { c.fillStyle = accent; c.beginPath(); c.moveTo(20, 12); c.quadraticCurveTo(10, 34, -4, 36); c.quadraticCurveTo(6, 20, 6, 10); c.fill(); }
  },
  squid(c, f, t, P) {
    const { body, accent } = f.pal, on = (n) => !P || P === n;
    if (on('fins')) {
      c.fillStyle = accent;
      c.beginPath(); c.moveTo(-52, 0); c.lineTo(-36, -22); c.quadraticCurveTo(-22, -16, -16, -10); c.lineTo(-16, 10); c.quadraticCurveTo(-22, 16, -36, 22); c.fill();
    }
    if (on('body')) {
      c.fillStyle = body;
      c.beginPath(); c.moveTo(-52, 0); c.quadraticCurveTo(-30, -17, 8, -12); c.lineTo(8, 12); c.quadraticCurveTo(-30, 17, -52, 0); c.fill();
      eye(c, 8, -8, 4, body);
    }
    if (on('arms')) {
      c.strokeStyle = body; c.lineWidth = 3.5; c.lineCap = 'round'; c.beginPath();
      for (let i = 0; i < 6; i++) { const y = -10 + i * 4; c.moveTo(8, y); c.lineTo(34, y * 1.4); c.lineTo(52 + (i % 2) * 4, y * 2); }
      c.stroke();
    }
  },
  angler(c, f, t, P) {
    const { body, accent, belly } = f.pal, on = (n) => !P || P === n;
    if (on('tail')) { c.fillStyle = accent; c.beginPath(); c.moveTo(-26, 0); c.lineTo(-48, -14); c.lineTo(-48, 14); c.fill(); }
    if (on('body')) {
      c.fillStyle = body; oval(c, 0, 0, 34, 27);
      c.fillStyle = belly; c.beginPath();
      for (let i = 0; i < 6; i++) { const x = 30 - i * 7; c.moveTo(x, -1); c.lineTo(x - 3, 8); c.lineTo(x - 6, -1); }
      c.fill();
      eye(c, 16, -9, 5, body);
    }
    if (on('lure')) {
      c.strokeStyle = body; c.lineWidth = 2.5; c.beginPath(); c.moveTo(14, -24); c.quadraticCurveTo(30, -50, 46, -34); c.stroke();
      c.fillStyle = accent; c.beginPath(); c.arc(46, -34, 5, 0, TAU); c.fill();
    }
  },
  octopus(c, f, t, P) {
    const { body } = f.pal, ph = f.seed % 9, on = (n) => !P || P === n;
    if (on('arms')) {                       // the arms trail behind the head
      c.strokeStyle = body; c.lineWidth = 7; c.lineCap = 'round';
      for (let i = 0; i < 7; i++) {
        const y0 = -4 + i * 4;
        c.beginPath(); c.moveTo(4, y0 * 1.2 + 4);
        for (let k = 1; k <= 8; k++) c.lineTo(4 - k * 7, y0 * 1.2 + 4 + k * (i - 3) * 1.6 + Math.sin(k * 0.9 + i + ph) * 4);
        c.stroke();
      }
    }
    if (on('body')) { c.fillStyle = body; oval(c, 14, -8, 26, 24); eye(c, 0, -10, 4.5, body); eye(c, 12, -3, 4.5, body); }
  }
};

// How each animal really swims. move() gives the position of one part at a moment:
// rot = turn about the part's pivot, sx/sy = squash or stretch, dx/dy = shift (in animal units),
// wave = a wave running through the part. 'root' moves the whole animal. boost() is how fast
// it travels now: turtles, squid and octopus move in bursts and glide in between.
const pulse = (t, period, ph, share = 0.3) => {       // 0 -> 1 -> 0 once per period
  const p = (t / period + ph / 9) % 1;
  return p < share ? Math.sin(p / share * Math.PI / 2) : Math.cos((p - share) / (1 - share) * Math.PI / 2);
};
const burst = (t, period, ph, share) => {            // a push during the first part of each period
  const p = (t / period + ph / 9) % 1;
  return p < share ? Math.sin(p / share * Math.PI) : 0;
};
const S = Math.sin;
const RIGS = {
  tropical: {      // darts and pauses, quick tail flicks
    parts: [['body'], ['tail', [-24, 0]]],
    move(part, t, ph) {
      const d = burst(t, 1100, ph, 0.5);
      if (part === 'tail') return { rot: S(t / 75 + ph) * (0.15 + 0.4 * d) };
      if (part === 'root') return { rot: S(t / 150 + ph) * 0.03 * d };
    },
    boost: (t, ph) => 0.3 + 1.6 * burst(t, 1100, ph, 0.5)
  },
  angelfish: {     // slow, stately tail sweeps and waving fins
    parts: [['body'], ['tail', [-24, 0]], ['dorsal', [10, -18]], ['belly', [6, 17]]],
    move(part, t, ph) {
      if (part === 'tail') return { rot: S(t / 450 + ph) * 0.2 };
      if (part === 'dorsal') return { rot: S(t / 450 + ph - 1) * 0.06 };
      if (part === 'belly') return { rot: -S(t / 450 + ph - 1) * 0.07 };
      if (part === 'root') return { dy: S(t / 1100 + ph) * 1.5 };
    },
    boost: (t, ph) => 0.6 + 0.4 * S(t / 1200 + ph)
  },
  puffer: {        // rigid body, rapidly fluttering side fins, the tail only steers
    parts: [['body'], ['tail', [-22, 0]], ['fin', [2, 8]]],
    move(part, t, ph) {
      if (part === 'fin') return { rot: S(t / 65 + ph) * 0.55 };
      if (part === 'tail') return { rot: S(t / 320 + ph) * 0.18 };
      if (part === 'root') return { dy: S(t / 700 + ph) * 1.2 };
    },
    boost: (t, ph) => 0.35 + 0.2 * S(t / 900 + ph)
  },
  seahorse: {      // upright, a blur of a dorsal fin, a slowly curling tail
    parts: [['body'], ['dorsal', [-7, -6]], ['tail', [6, 8]]],
    move(part, t, ph) {
      if (part === 'dorsal') return { rot: S(t / 55 + ph) * 0.3 };
      if (part === 'tail') return { rot: S(t / 800 + ph) * 0.1 };
      if (part === 'root') return { rot: S(t / 1300 + ph) * 0.04, dy: S(t / 900 + ph) * 1.5 };
    },
    boost: () => 0.25
  },
  starfish: {      // crawls very slowly along the sea floor
    parts: [['body']],
    move(part, t, ph) {
      if (part === 'root') return { rot: S(t / 3000 + ph) * 0.04 };
      if (part === 'body') return { sx: 1 + 0.03 * S(t / 1000 + ph), sy: 1 + 0.03 * S(t / 1000 + ph) };
    },
    boost: () => 0.12
  },
  crab: {          // walks on its legs, waves a claw
    parts: [['body'], ['legs', [0, 8]], ['claw', [22, -2]]],
    move(part, t, ph) {
      if (part === 'legs') return { sy: 1 + 0.18 * S(t / 100 + ph) };
      if (part === 'claw') return { rot: S(t / 450 + ph) * 0.18 - 0.08 };
      if (part === 'root') return { dy: S(t / 100 + ph) * 0.8 };
    },
    boost: (t, ph) => 0.2 + 1.2 * Math.abs(S(t / 800 + ph))
  },
  jellyfish: {     // the bell squeezes and relaxes, the tentacles trail
    parts: [['body', [0, 2]], ['tent', [0, 4]]],
    move(part, t, ph) {
      const s = pulse(t, 1500, ph);
      if (part === 'body') return { sx: 1 - 0.22 * s, sy: 1 + 0.14 * s };
      if (part === 'tent') return { sy: 1 - 0.1 * s, wave: { axis: 'y', amp: 3 + 3 * (1 - s), speed: 1 / 240, k: 5 } };
      if (part === 'root') return { dy: -3 * s };
    },
    boost: (t, ph) => 0.1 + 1.4 * pulse(t, 1500, ph)
  },
  squid: {         // jets in bursts, fins ripple in between
    parts: [['body', [8, 0]], ['fins'], ['arms', [8, 0]]],
    move(part, t, ph) {
      const s = pulse(t, 1600, ph);
      if (part === 'body') return { sy: 1 - 0.18 * s, sx: 1 + 0.03 * s };
      if (part === 'fins') return { wave: { amp: 2.2, speed: 1 / 110, k: 6 } };
      if (part === 'arms') return { sy: 1 - 0.3 * s, wave: { amp: 2.5 * (1 - 0.6 * s), speed: 1 / 170, k: 5, rev: true } };
      if (part === 'root') return { dy: S(t / 900 + ph) * 1.5 };
    },
    boost: (t, ph) => 0.25 + 2.6 * pulse(t, 1600, ph)
  },
  octopus: {       // jet propulsion, the arms trail behind and gather on every jet
    parts: [['body', [14, -8]], ['arms', [4, 0]]],
    move(part, t, ph) {
      const s = pulse(t, 2400, ph);
      if (part === 'body') return { sx: 1 - 0.14 * s, sy: 1 + 0.1 * s };
      if (part === 'arms') return { sy: 1 - 0.4 * s, wave: { amp: 6 * (1 - 0.7 * s), speed: 1 / 230, k: 4 } };
    },
    boost: (t, ph) => 0.1 + 2.2 * pulse(t, 2400, ph)
  },
  ray: {           // flaps its wings in a wave from front to back, like flying
    parts: [['body']],
    move(part, t, ph) {
      if (part === 'body') return { wave: { wing: 0.16, speed: 1 / 700, k: 3 } };
      if (part === 'root') return { dy: S(t / 700 + ph - 0.6) * 1.6 };
    },
    boost: (t, ph) => 0.55 + 0.35 * S(t / 700 + ph)
  },
  shark: {         // stiff front body, the tail sweeps side to side
    parts: [['body'], ['tail', [-38, 0]]],
    move(part, t, ph) {
      if (part === 'tail') return { rot: S(t / 280 + ph) * 0.28 };
      if (part === 'body') return { wave: { amp: 2, speed: 1 / 280, k: 5, from: 0.45 } };
      if (part === 'root') return { rot: S(t / 280 + ph - 1) * 0.02 };
    },
    boost: () => 1
  },
  turtle: {        // rigid shell, front flippers flap together in strong strokes, then glide
    parts: [['body'], ['fl_up', [16, -16]], ['fl_dn', [16, 16]], ['rear', [-22, 0]]],
    move(part, t, ph) {
      const p = (t / 3400 + ph / 9) % 1;
      const a = p < 0.3 ? (p / 0.3) ** 2 * (3 - 2 * p / 0.3) : 1 - ((p - 0.3) / 0.7) ** 2 * (3 - 2 * (p - 0.3) / 0.7);
      if (part === 'fl_up') return { rot: -(a - 0.35) };
      if (part === 'fl_dn') return { rot: a - 0.35 };
      if (part === 'rear') return { rot: S(t / 900 + ph) * 0.15 };
      if (part === 'root') return { dy: -2 * a };
    },
    boost: (t, ph) => { const p = (t / 3400 + ph / 9) % 1; return 0.12 + (p < 0.3 ? 1.6 * S(p / 0.3 * Math.PI) : 0); }
  },
  whale: {         // slow powerful strokes, the tail moves up and down
    parts: [['body'], ['flipper', [20, 12]], ['tail', [-46, 0]]],
    move(part, t, ph) {
      if (part === 'tail') return { rot: S(t / 1100 + ph) * 0.2 };
      if (part === 'body') return { wave: { amp: 3.2, speed: 1 / 1100, k: 4, from: 0.4 } };
      if (part === 'flipper') return { rot: S(t / 1800 + ph) * 0.12 };
      if (part === 'root') return { dy: S(t / 1100 + ph - 1.2) * 2.5 };
    },
    boost: (t, ph) => 0.8 + 0.2 * S(t / 1100 + ph)
  },
  angler: {        // slow, with a swinging lure
    parts: [['body'], ['tail', [-26, 0]], ['lure', [14, -24]]],
    move(part, t, ph) {
      if (part === 'tail') return { rot: S(t / 350 + ph) * 0.35 };
      if (part === 'lure') return { rot: S(t / 600 + ph) * 0.22 };
      if (part === 'root') return { dy: S(t / 900 + ph) * 1.5 };
    },
    boost: (t, ph) => 0.3 + 0.5 * burst(t, 1800, ph, 0.4)
  }
};
const boostOf = (f, time) => RIGS[f.sp].boost(time, f.seed % 9);

// The animal drawn as vectors with every part moving (used by the swim diagram in the book).
function drawRig(c, f, time) {
  const rig = RIGS[f.sp], ph = f.seed % 9, root = rig.move('root', time, ph, f) || {};
  c.save();
  c.translate(f.x, f.y);
  c.rotate(root.rot || 0);
  c.scale(f.scale, f.scale);
  c.translate(root.dx || 0, root.dy || 0);
  for (const [part, pivot = [0, 0]] of rig.parts) {
    const m = rig.move(part, time, ph, f) || {};
    let rot = m.rot || 0, sy = m.sy || 1;
    if (m.wave && m.wave.wing) sy *= 1 + m.wave.wing * Math.sin(time * m.wave.speed + ph);
    else if (m.wave) rot += Math.sin(time * m.wave.speed + ph) * 0.1;
    c.save();
    c.translate(pivot[0] + (m.dx || 0), pivot[1] + (m.dy || 0));
    c.rotate(rot);
    c.scale(m.sx || 1, sy);
    c.translate(-pivot[0], -pivot[1]);
    DRAW[f.sp](c, f, time, part);
    c.restore();
  }
  c.restore();
}

// y lets the caller bob the animal without changing its stored depth
function drawCreature(c, f, time, y = f.y, part) {
  c.save();
  c.translate(f.x, y);
  if (f.rot) c.rotate(f.rot);
  c.scale((f.dir || 1) * f.scale, f.scale);
  if (f.alpha !== undefined) c.globalAlpha *= f.alpha;
  DRAW[f.sp](c, f, time, part);
  c.restore();
}

if (typeof module !== 'undefined') module.exports = { makeFish, NAMES };