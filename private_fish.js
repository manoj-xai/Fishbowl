// Private fish only. Your normal fish code stays unchanged.
const MAX_LETTERS = 15;

// Whole silhouette (faces right): head, back fin, tail, belly fin.
const PATH = [[150,8],[125,-45,70,-50],[30,-92,-35,-95],[-20,-65,-30,-52],[-65,-42,-92,-20],
  [-120,-55,-155,-72],[-132,-30,-128,0],[-132,30,-155,72],[-120,55,-92,20],[-60,45,-20,52],
  [-25,70,-42,88],[0,82,28,55],[110,52,150,8]];

// Points along the outline, used to find how tall each letter must be.
const OUTLINE = [];
for (let i = 1, p = PATH[0]; i < PATH.length; i++) {
  const [cx, cy, x, y] = PATH[i];
  for (let u = 0; u <= 1; u += 0.02)
    OUTLINE.push([(1-u)**2*p[0] + 2*(1-u)*u*cx + u*u*x, (1-u)**2*p[1] + 2*(1-u)*u*cy + u*u*y]);
  p = [x, y];
}

class PrivateFish {
  // target = the normal fish being swallowed (only needs x and y)
  constructor(target, onSwallow) {
    Object.assign(this, { target, onSwallow, x: -200, y: target.y, dir: 1, t: 0,
      state: 'coming', title: '' });
    this.buf = document.createElement('canvas');
    this.buf.width = 720; this.buf.height = 440;
  }

  name(text) {                       // call after the user types the name
    this.title = text.trim().slice(0, MAX_LETTERS);
    if (this.title) this.state = 'swimming';
  }

  update(canvasWidth) {
    this.t++;
    if (this.state === 'coming') {   // swim to the normal fish
      const goal = this.target.x - 110;
      this.x += Math.min(5, goal - this.x);
      if (goal - this.x < 1) { this.state = 'biting'; this.t = 0; }
    } else if (this.state === 'biting' && this.t > 20) {
      this.state = 'waiting';        // normal fish is now hidden inside
      this.onSwallow(this.target);
    } else if (this.state === 'swimming') {
      this.x += this.dir * 0.6;
      if (this.x > canvasWidth - 160) this.dir = -1;
      if (this.x < 160) this.dir = 1;
    }
  }

  draw(ctx) {
    const g = this.buf.getContext('2d'), d = this.dir;
    const open = this.state === 'coming' ? 1 : this.state === 'biting' ? 1 - this.t / 20 : 0;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, 720, 440);
    g.setTransform(2, 0, 0, 2, 360, 220);

    // 1. the fish shape
    g.fillStyle = '#ffd45a';
    const shape = () => {
      g.beginPath();
      g.moveTo(PATH[0][0] * d, PATH[0][1]);
      PATH.slice(1).forEach(([cx, cy, x, y]) => g.quadraticCurveTo(cx * d, cy, x * d, y));
      g.fill();
    };
    shape();

    // 2. keep only the parts of the shape covered by letters
    if (this.title) {
      const letters = document.createElement('canvas');
      letters.width = 720; letters.height = 440;
      const l = letters.getContext('2d');
      l.setTransform(2, 0, 0, 2, 360, 220);
      l.font = '900 100px "Arial Black", Impact, sans-serif';
      const chars = [...this.title.toUpperCase()];
      // wide letters get wide columns, so every letter stays readable
      const sizes = chars.map(c => Math.max(40, l.measureText(c).width));
      const unit = 305 / sizes.reduce((a, b) => a + b, 0);
      let next = -155;
      chars.forEach((ch, i) => {
        const left = next, w = sizes[i] * unit;
        next += w;
        if (ch === ' ') return;
        // shape is mirrored when facing left, so mirror the column too
        const ys = OUTLINE.filter(([x]) => x * d >= left - 3 && x * d <= left + w + 3).map(p => p[1]);
        const top = Math.min(...ys), bottom = Math.max(...ys);
        const m = l.measureText(ch);
        const inkW = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
        const inkH = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
        l.save();
        l.translate(left + 0.8, top);
        l.scale((w - 1.6) / inkW, (bottom - top) / inkH);
        l.fillText(ch, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent);
        l.restore();
      });
      g.globalCompositeOperation = 'destination-in';
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.drawImage(letters, 0, 0);
      g.setTransform(2, 0, 0, 2, 360, 220);
      // soft body behind the letters keeps the head and tail clear
      g.globalCompositeOperation = 'destination-over';
      g.globalAlpha = 0.3;
      shape();
      g.globalAlpha = 1;
    }

    // 3. mouth and eye
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    g.moveTo(90 * d, 8);
    g.lineTo(175 * d, 8 - 45 * open);
    g.lineTo(175 * d, 8 + 45 * open);
    g.fill();
    g.beginPath(); g.arc(112 * d, -18, 10, 0, 7); g.fill();
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(112 * d, -18, 5, 0, 7); g.fill();

    ctx.save();
    ctx.shadowColor = '#ffd45a'; ctx.shadowBlur = 14;
    ctx.drawImage(this.buf, this.x - 180, this.y - 110 + Math.sin(this.t / 30) * 4, 360, 220);
    ctx.restore();
  }

  hit(px, py) { return Math.abs(px - this.x) < 155 && Math.abs(py - this.y) < 80; }
}