// Turns a copied text into a fish made only of its own words, like a word cloud.
// Each body part (body, tail, flippers...) gets its own word cloud so it can move alone.
const FORM = 4;     // the word fish is built this much bigger than it swims
const CLOUD_FONT = 'Impact, "Arial Narrow", sans-serif';
const CLOUD_COLORS = {
  common: ['#d81bb7', '#1fb82f', '#2f5bff', '#ff2d2d', '#ffe600', '#ff9f1c', '#9b3bd6', '#19d3e0'],
  rare: ['#4cc9f0', '#7df9ff', '#a0e7ff', '#ffffff', '#5b8cff', '#3ddbd9'],
  legendary: ['#ffd700', '#ffb300', '#fff3b0', '#ffffff', '#ff9100', '#ffe066'],
  private: ['#9b7bff', '#c7b8ff', '#6b4fe0', '#e6deff', '#b08cff']
};
const RARITY_COLOR = { common: '#ffffff', rare: '#4cc9f0', legendary: '#ffd700', private: '#9b7bff' };

function buildCloud(fish, text, scale) {
  const words = [...new Set(text.split(/\s+/).filter(Boolean).slice(0, 150))]
    .sort((a, b) => b.length - a.length);              // long words get the big sizes
  const half = Math.ceil(80 * scale / 2) * 2;
  const size = half * 2;
  const CELL = 2, n = size / CELL;
  const make = () => { const cv = document.createElement('canvas'); cv.width = cv.height = size; return cv; };
  const colors = CLOUD_COLORS[fish.rarity];

  function packPart(part, pivot, index) {
    const rnd = rand32(fish.seed ^ 0x9e3779b9 ^ (index * 7919));
    // 1) the outline of this part, used only to decide where words may go
    const canvas = make(), c = canvas.getContext('2d');
    drawCreature(c, { ...fish, x: half, y: half, dir: 1, scale }, 0, undefined, part);
    const alpha = c.getImageData(0, 0, size, size).data;
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = 'rgba(2, 38, 66, 0.95)';             // a dark shadow so words stay readable (almost solid, so slices never show seams)
    c.fillRect(0, 0, size, size);
    c.globalCompositeOperation = 'source-over';
    const plate = make();
    plate.getContext('2d').drawImage(canvas, 0, 0);

    const free = new Uint8Array(n * n);
    const freeList = [];
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++)
        if (alpha[((y * CELL + 1) * size + (x * CELL + 1)) * 4 + 3] > 90) { free[y * n + x] = 1; freeList.push(y * n + x); }
    if (!freeList.length) return null;

    const cellsOf = (cx, cy, bw, bh) => [
      Math.floor((cx - bw / 2) / CELL), Math.ceil((cx + bw / 2) / CELL),
      Math.floor((cy - bh / 2) / CELL), Math.ceil((cy + bh / 2) / CELL)
    ];
    const fits = (cx, cy, bw, bh) => {
      const [x0, x1, y0, y1] = cellsOf(cx, cy, bw, bh);
      if (x0 < 0 || y0 < 0 || x1 > n || y1 > n) return false;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (!free[y * n + x]) return false;
      return true;
    };

    // 2) words from big to small, each one where it fits
    const placed = [];
    let next = index * 5;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let s = Math.max(14, scale * 26); s >= 5 && placed.length < 600; s *= 0.86) {
      c.font = `${s}px ${CLOUD_FONT}`;
      let misses = 0;
      while (misses < 150 && placed.length < 600) {
        const word = words[(next + misses) % words.length];   // after a miss, try a shorter word
        const rot = rnd() < 0.25;
        const w = c.measureText(word).width + 2, h = s * 0.9;
        const bw = rot ? h : w, bh = rot ? w : h;
        const spot = freeList[Math.floor(rnd() * freeList.length)];   // only try places inside the part
        const cx = (spot % n) * CELL + CELL / 2, cy = Math.floor(spot / n) * CELL + CELL / 2;
        if (!fits(cx, cy, bw, bh)) { misses++; continue; }
        const [x0, x1, y0, y1] = cellsOf(cx, cy, bw, bh);
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) free[y * n + x] = 0;
        const color = colors[Math.floor(rnd() * colors.length)];
        c.save();
        c.translate(cx, cy);
        if (rot) c.rotate(-Math.PI / 2);
        c.fillStyle = color;
        c.fillText(word, 0, 0);
        c.restore();
        placed.push({ word, x: cx - half, y: cy - half, size: s, rot, color });
        next++;
        misses = 0;
      }
    }
    return { part, pivot: [pivot[0] * scale, pivot[1] * scale], canvas, plate, placed };
  }

  const layers = RIGS[fish.sp].parts.map(([part, pivot = [0, 0]], i) => packPart(part, pivot, i)).filter(Boolean);
  // one picture of the whole animal, for the glow and for still moments
  const canvas = make(), plate = make();
  for (const L of layers) { canvas.getContext('2d').drawImage(L.canvas, 0, 0); plate.getContext('2d').drawImage(L.plate, 0, 0); }
  return { canvas, plate, half, unit: scale, layers, placed: layers.flatMap((L) => L.placed), rarity: fish.rarity };
}

// a still picture; rare and legendary word fish glow
function drawCloud(c, cloud, x, y, ratio, rot = 0, alpha = 1) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(ratio, ratio);
  c.globalAlpha *= alpha;
  if (cloud.rarity !== 'common') {
    c.shadowColor = RARITY_COLOR[cloud.rarity];
    c.shadowBlur = 16;
  }
  c.drawImage(cloud.canvas, -cloud.half, -cloud.half);
  c.restore();
}

// a wave running through one part: slices of the picture move up and down
// (or left and right with axis 'y'), or are stretched like a wing flapping
function drawWave(c, img, half, size, w, unit, time, ph) {
  const SLICE = 6, amp = (w.amp || 0) * unit, k = w.k || 5;
  for (let i = 0; i < size; i += SLICE) {
    let t = 1 - (i + SLICE / 2) / size;                       // 0 at the head, 1 at the tail
    if (w.axis === 'y') t = (i + SLICE / 2) / size;           // 0 at the top, 1 at the bottom
    if (w.rev) t = 1 - t;
    const weight = w.from === undefined ? 0.2 + 0.8 * t : Math.max(0, (t - w.from) / (1 - w.from));
    const s = Math.sin(time * w.speed - t * k + ph);
    if (w.axis === 'y') {
      c.drawImage(img, 0, i, size, SLICE + 1, -half + s * amp * weight, i - half, size, SLICE + 1);
    } else if (w.wing) {
      const sy = 1 + w.wing * s;
      c.drawImage(img, i, 0, SLICE + 1, size, i - half, -half * sy, SLICE + 1, size * sy);
    } else {
      c.drawImage(img, i, 0, SLICE + 1, size, i - half, -half + s * amp * weight, SLICE + 1, size);
    }
  }
}

// Draws the word animal alive. Every part moves the way that animal really swims (see RIGS).
function drawSwimmer(c, cloud, x, y, ratio, time, fish, rot = 0, alpha = 1) {
  const rig = RIGS[fish.sp], half = cloud.half, size = half * 2, u = cloud.unit, ph = fish.seed % 9;
  const root = rig.move('root', time, ph, fish) || {};
  c.save();
  c.translate(x, y);
  c.rotate(rot + (root.rot || 0));
  c.scale(ratio, ratio);
  c.translate((root.dx || 0) * u, (root.dy || 0) * u);
  c.globalAlpha *= alpha;
  if (cloud.rarity !== 'common') {      // the glow: draw the picture far off screen, keep only its shadow
    c.save();
    c.shadowColor = RARITY_COLOR[cloud.rarity];
    c.shadowBlur = 16;
    c.shadowOffsetX = 4000;
    c.drawImage(cloud.canvas, -half - 4000, -half);
    c.restore();
  }
  for (const L of cloud.layers) {
    const m = rig.move(L.part, time, ph, fish) || {};
    c.save();
    c.translate(L.pivot[0] + (m.dx || 0) * u, L.pivot[1] + (m.dy || 0) * u);
    c.rotate(m.rot || 0);
    c.scale(m.sx || 1, m.sy || 1);
    c.translate(-L.pivot[0], -L.pivot[1]);
    if (m.wave) drawWave(c, L.canvas, half, size, m.wave, u, time, ph);
    else c.drawImage(L.canvas, -half, -half);
    c.restore();
  }
  c.restore();
}

// The Big Fish, who swallows private copies. It is built from the names you gave your secrets
// (never from the secrets themselves).
function makeBigFish(keywords, scale = 1.5) {
  const fish = Object.assign(makeFish(99, 3000), { sp: 'whale', rarity: 'private', scale, id: 0 });
  const text = (keywords.length ? keywords.join(' ') + ' ' : '') + 'secret private hush locked quiet safe';
  return { fish, cloud: buildCloud(fish, text, scale * FORM) };
}