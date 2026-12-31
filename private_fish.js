// Private fish: a pelican eel. Its body is filled with small copies of its name.
const MAX_LETTERS = 15;
const eelClamp01 = (v) => Math.max(0, Math.min(1, v));
const eelClamp = (v, a, b) => Math.max(a, Math.min(b, v));

class PrivateFish {
  constructor(target, onSwallow) {
    Object.assign(this, { target, onSwallow, x: target.x, y: target.y, home: target.y,
      dir: 1, t: Math.random() * 100, frames: 0, state: 'coming', title: '', size: 0.55, started: false, angle: 0, cruise: false, rise: 0 });
  }

  name(text) {                       // gets its name, then goes back down
    this.title = text.trim().slice(0, MAX_LETTERS);
    if (this.title) this.state = 'diving';
  }

  update(width, height) {
    this.t++;
    const px = this.x, py = this.y;
    if (this.state === 'coming') {   // a slow rise from the deep, body swaying
      if (!this.started) { this.started = true; this.x = this.target.x - 160; this.y = height + 60; }
      this.x += (this.target.x - 45 - this.x) * 0.022 + Math.sin(this.t / 18) * 0.5;
      this.y += eelClamp((this.target.y - this.y) * 0.022, -3, 3);
      if (Math.abs(this.y - this.target.y) < 4) { this.state = 'biting'; this.frames = 0; }
    } else if (this.state === 'biting') {
      this.frames++;                 // hover, then lunge with the mouth ballooning, then close
      if (this.frames > 30 && this.frames < 58) this.x += 1.4;
      if (this.frames > 95) { this.state = 'waiting'; this.onSwallow(this.target); }
    } else if (this.state === 'diving') {
      const floor = this.depth ?? height + 60;
      this.x += 0.7;
      this.y += eelClamp((floor - this.y) * 0.025, 0.5, 2.4);
      if (this.y >= floor - 1) { this.state = 'swimming'; this.y = this.home; }
    } else if (this.state === 'swimming') {
      if (this.cruise) {             // left to right, then round again
        this.x += 0.8;
        if (this.x > width + 220) this.x = -20;
      } else {
        this.x += this.dir * 0.45;
        if (this.x > width - 90) this.dir = -1;
        if (this.x < 110) this.dir = 1;
      }
    }
    // the nose points where the eel is heading
    const moved = Math.hypot(this.x - px, this.y - py);
    const aim = this.state === 'biting' || this.state === 'waiting' || moved < 0.2 || moved > 40 ? 0
      : eelClamp(Math.atan2(this.y - py, Math.abs(this.x - px) + 0.3), -1.1, 1.1);
    this.angle += (aim - this.angle) * 0.08;
  }

  draw(ctx) {
    const d = this.dir, t = this.t;
    const f = this.frames, biting = this.state === 'biting';
    // mouth: nearly shut while travelling, wide open in the lunge
    const gape = biting ? (f < 30 ? 0.2 : f < 45 ? 0.2 + (f - 30) / 19 : eelClamp01(1 - (f - 55) / 20))
      : this.state === 'swimming' ? 0.18 + Math.sin(t / 45) * 0.08 : 0.12;
    const balloon = biting ? eelClamp01((f - 34) / 16) * eelClamp01(1 - (f - 58) / 32) : 0;   // the pouch fills with water
    ctx.save();
    ctx.translate(this.x, this.y + Math.sin(t / 30) * 3);
    ctx.rotate(this.angle * d);
    ctx.scale(this.size, this.size);
    const X = (v) => v * d;          // mirrors the shape, never the letters

    // whip tail: points that wave more the further they are from the head
    const spine = [];
    for (let i = 0; i <= 36; i++) {
      const u = i / 36;
      spine.push([X(-5 - u * 190), Math.sin(t / 14 - i * 0.22) * 18 * u, 15 * (1 - u) ** 1.3 + 1]);
    }

    const body = new Path2D();
    spine.forEach(([x, y, r], i) => (i ? body.lineTo(x, y - r) : body.moveTo(x, y - r)));
    for (let i = spine.length - 1; i >= 0; i--) body.lineTo(spine[i][0], spine[i][1] + spine[i][2]);
    body.closePath();

    const mouth = new Path2D();      // the huge loose pelican-like mouth
    mouth.moveTo(X(-12), -13);
    mouth.quadraticCurveTo(X(30), -34, X(72), -18);                    // upper jaw
    mouth.quadraticCurveTo(X(30), -8, X(4), 2);
    mouth.quadraticCurveTo(X(35), 4 + gape * 20, X(66), 2 + gape * 40);  // lower jaw
    mouth.quadraticCurveTo(X(30 + balloon * 25), 34 + gape * 40 + balloon * 75, X(-16), 13);   // pouch
    mouth.closePath();

    ctx.shadowColor = '#6fd8ff';
    ctx.shadowBlur = 10;
    for (const path of [body, mouth]) {
      ctx.fillStyle = '#0a0d1c';
      ctx.fill(path);
      ctx.strokeStyle = 'rgba(130, 205, 255, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.stroke(path);
    }
    ctx.shadowBlur = 0;

    if (this.title) {                // small words, like the normal fish
      const word = this.title.toUpperCase() + ' · ';
      ctx.font = 'bold 9px Segoe UI, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#9fe8ff';
      const line = word.repeat(Math.ceil(320 / ctx.measureText(word).width) + 1);
      for (const path of [body, mouth]) {
        ctx.save();
        ctx.clip(path);
        for (let row = -40, n = 0; row < 110; row += 9.5, n++) ctx.fillText(line, -220 - (n % 3) * 17, row);
        ctx.restore();
      }
    }

    ctx.fillStyle = '#ffffff';       // tiny eye near the snout
    ctx.beginPath(); ctx.arc(X(52), -19, 3.5, 0, Math.PI * 2); ctx.fill();
    const [tx, ty] = spine[spine.length - 1];
    ctx.shadowColor = '#ff5c8a';     // glowing tail light
    ctx.shadowBlur = 14 + Math.sin(t / 12) * 6;
    ctx.fillStyle = '#ff8fb0';
    ctx.beginPath(); ctx.arc(tx, ty, 4.5, 0, Math.PI * 2); ctx.fill();
    if (biting && f > 62) {          // the extra water leaves through the gills
      ctx.fillStyle = 'rgba(200, 235, 255, 0.6)';
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(X(-14 - (f - 62) * (1 + i * 0.3)), 8 - i * 5, 2 + i % 3, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
  }

  hit(px, py) {
    const along = (px - this.x) * this.dir;
    return along > -110 * this.size * 2 && along < 75 * this.size && Math.abs(py - this.y) < 40 * this.size;
  }
}