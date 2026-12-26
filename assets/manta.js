// Manta rays viewed from above. Positive local y runs from the head to the tail.
(() => {
  'use strict';
  const water = document.querySelector('#manta-water');
  const ctx = water.getContext('2d');
  if (!ctx) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const contrast = matchMedia('(forced-colors: active)');
  const tau = Math.PI * 2;
  const clamp = x => Math.max(0, Math.min(1, x));
  const ripples = [];
  const letters = '·:~+xoS8MW#%●°';
  const cell = 32;
  const atlas = document.createElement('canvas');
  atlas.width = letters.length * cell;
  atlas.height = cell;
  const brush = atlas.getContext('2d');
  let w, h, margin, mobile, rays, dust, frame, previous, time = 0;
  let seed = 83;
  function random() {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  // A reusable glyph sheet avoids drawing hundreds of strings on every frame.
  function colorGlyphs() {
    brush.clearRect(0, 0, atlas.width, cell);
    brush.fillStyle = document.documentElement.dataset.theme === 'dark' ? '#89d5ff' : '#216589';
    brush.font = 'bold 26px monospace';
    brush.textAlign = 'center';
    brush.textBaseline = 'middle';
    for (let i = 0; i < letters.length; i++) {
      brush.fillText(letters[i], (i + .5) * cell, cell * .52);
    }
  }
  function stamp(id, x, y, size, strength) {
    if (x < -size || x > w + size || y < -size || y > h + size) return;
    const edge = Math.min(x, w - x);
    const shade = mobile ? .072 + .17 * clamp(1 - edge / (w * .28))
      : .047 + .38 * clamp((margin + 54 - edge) / 108);
    ctx.globalAlpha = Math.min(1, strength * shade);
    ctx.drawImage(atlas, id * cell, 0, cell, cell, x - size / 2, y - size / 2, size, size);
  }

  // Sample the dorsal outline, rolled cephalic fins and contrasting shoulder
  // patches once per viewport size. Brightness selects density, not hue.
  const mask = document.createElement('canvas');
  mask.width = 420;
  mask.height = 260;
  const pen = mask.getContext('2d', { willReadFrequently: true });
  pen.translate(210, 142);
  pen.scale(2, 2);
  function paint(d, tone) {
    pen.fillStyle = 'rgb(' + tone + ',' + tone + ',' + tone + ')';
    pen.fill(new Path2D(d));
  }
  for (const side of [1, -1]) {
    pen.save();
    pen.scale(side, 1);
    paint('M-1 -43 Q9 -43 16 -41 C22 -43 24 -37 29 -34 C55 -21 78 -18 100 20 Q103 25 97 22 C70 9 56 13 34 27 Q19 37 12 37 Q8 46 -1 45Z', 190);
    paint('M0 -42 Q14 -41 22 -37 C38 -24 75 -15 98 19 Q66 -3 39 -6 C24 5 19 28 5 42 L0 43Z', 215);
    paint('M5 -31 Q14 -36 25 -31 L52 -14 Q24 -24 9 -2 Q15 -23 5 -31Z', 64);
    paint('M20 30 Q30 14 51 9 Q30 19 20 30Z', 96);
    paint('M3 29 Q15 34 10 43 L4 47 L0 43Z', 216);
    pen.restore();
  }
  const pixels = pen.getImageData(0, 0, mask.width, mask.height).data;
  function makeRay(span, side, offset) {
    const unit = span / 200;
    const step = Math.min(5, Math.max(3.4, 4.5 / unit));
    const dots = [];
    for (let line = -14; line <= 14; line++) {
      const y = step * line;
      if (y < -66 || y > 48) continue;
      for (let col = -Math.ceil(101 / step); col <= Math.ceil(101 / step); col++) {
        const x = step * (col + (line % 2) * .28);
        const i = 4 * (Math.round(142 + 2 * y) * mask.width + Math.round(210 + 2 * x));
        if (pixels[i+3] < 95) continue;
        const tone = pixels[i];
        const id = (tone < 110 ? 0 : tone < 200 ? 4 : 7) + Math.floor(random() * (tone < 110 ? 3 : 5));
        dots.push({ x, y, id, alpha: .68 + random() * .37, delay: (y + 30) * .018 });
      }
    }
    return { unit, side, offset, dots, size: Math.max(6.4, step * unit * 2.03) };
  }

  // Direction of travel. On a narrow screen a single ray crosses diagonally.
  function course(ray, t) {
    if (mobile) {
      const distance = w + 330 * ray.unit;
      const u = ((t * 19 + .18 * w + 165 * ray.unit) % distance) / distance;
      return { x: u * distance - 165 * ray.unit, y: h * (.82 - .52 * u + .05 * Math.sin(tau * u)),
        angle: Math.atan2(distance, h * (.52 - .05 * tau * Math.cos(tau * u))), bank: .17 * Math.sin(u * tau) };
    }
    const left = ray.side === 1;
    const a = t * (left ? .172 : .203) + (left ? 1.93 : 3.96);
    const lane = Math.max(107, margin);
    const x = lane * (.49 + .12 * Math.sin(a));
    return { x: left ? x : w - x, y: h * (.51 + .268 * Math.cos(a)),
      angle: Math.atan2(ray.side * .54 * Math.cos(a), Math.sin(a)), bank: -ray.side * .32 * Math.cos(a) };
  }

  function swim(ray) {
    const { unit, size, dots, offset } = ray;
    const { x, y, angle, bank } = course(ray, time);
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const beat = time * 2.05 + offset;
    const pitch = .43 + .09 * Math.cos(beat);
    const forward = Math.cos(pitch), lift = Math.sin(pitch);
    function place(id, across, aft, scale, alpha) {
      stamp(id, x + unit * (across * cos - aft * sin),
        y + unit * (across * sin + aft * cos), scale, alpha);
    }

    // Integrate the tail along recent headings so the tip follows each turn.
    let tx = x - 40 * unit * sin * forward;
    let ty = y + 40 * unit * cos * forward;
    const segments = 28;
    for (let i = 0; i < segments; i++) {
      const f = i / segments;
      const heading = course(ray, time - f * 2.7).angle + .32 * Math.sin(beat * .71 - f * 5) * f;
      tx -= 3.45 * unit * Math.sin(heading);
      ty += 3.45 * unit * Math.cos(heading);
      stamp(12, tx, ty, size * (.76 - .36 * f), 1.12 - .4 * f);
    }

    // A wave travels outwards and aft. Integrating each fin's local angle
    // preserves its arc length as the tips curl, bank and lift in depth.
    for (const p of dots) {
      const side = Math.sign(p.x);
      const width = Math.max(0, Math.abs(p.x) - 17);
      let span = Math.abs(p.x) - width, height = 0;
      const phase = beat - p.delay;
      for (let j = 0; j < 5; j++) {
        const r = width * (j + .5) / 415;
        const bend = (.27 + .93 * r) * Math.sin(phase - r * 1.85) + side * bank;
        span += width * Math.cos(bend) / 5;
        height += width * Math.sin(bend) / 5;
      }
      const aft = p.y * forward + height * lift + 1.3 * Math.sin(phase);
      place(p.id, side * span, aft, size, p.alpha * (1 + height * .004));
    }
    for (const sign of [-1, 1]) {
      // The two rolled fins project beyond the mouth on either side.
      for (let n = 0; n <= 7; n++) {
        const f = n / 7;
        const cx = 17 - 3 * Math.sin(f * Math.PI) + f * (3 + 1.4 * Math.sin(beat * .48));
        const cy = (-40 - 23 * f) * forward + Math.sin(beat);
        place(n % 2 ? 9 : 10, sign * cx, cy, size * (1.17 - .42 * f), 1.12);
        if (n < 5) place(8, sign * (cx + 4), cy + 1, size * .9, .87);
      }
      place(12, sign * 21, -37 * forward + Math.sin(beat), size * 1.08, 1.5);
    }
    for (let i = 0; i < 6; i++) {
      const age = (time * .21 + offset + i / 6) % 1;
      const px = x + unit * (15 * cos - 40 * sin) + 7 * Math.sin(9 * age + i);
      const py = y + unit * (15 * sin + 40 * cos) - 85 * age;
      stamp(13, px, py, 9 + age * 6, .74 * Math.sin(Math.PI * age));
    }
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    for (const d of dust) {
      stamp(d.id, d.x + 7 * Math.sin(d.speed + time * .42), (d.y - time * d.speed % h + h) % h, d.size, .48);
    }
    for (const ray of rays) swim(ray);
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i], age = (time - r.start) / 1.3;
      if (age >= 1) { ripples.splice(i, 1); continue; }
      const radius = 115 * Math.sqrt(age);
      ctx.globalAlpha = .34 * (1 - age) ** 2;
      for (let j = 0; j < 36; j++) {
        const a = tau * j / 36;
        ctx.drawImage(atlas, j % 4 ? 0 : cell * 13, 0, cell, cell,
          r.x + radius * Math.cos(a) - 6, r.y + radius * .68 * Math.sin(a) - 6, 12, 12);
      }
    }
  }
  function tick(now) {
    if (now - previous >= 39) {
      time += Math.min(.1, (now - previous) / 1000);
      previous = now;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function update() {
    cancelAnimationFrame(frame);
    if (document.hidden || contrast.matches || document.querySelector('dialog[open]')) return;
    colorGlyphs();
    draw();
    if (!reduced.matches) {
      previous = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function resize() {
    w = innerWidth;
    h = innerHeight;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    water.width = Math.round(w * ratio);
    water.height = Math.round(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    mobile = w < 760;
    margin = Math.max(78, (w - 800) / 2);
    seed = 83;
    const span = mobile ? Math.min(216, w * .51) : Math.min(350, Math.max(186, margin * .73));
    rays = [makeRay(span, 1, 0)];
    if (!mobile) rays.push(makeRay(span * .84, -1, 2.5));
    dust = Array.from({length: Math.min(120, Math.floor(w * h / 11200))}, () => ({
      x: random() * w, y: random() * h, speed: 3 + 8 * random(), id: random() < .78 ? 0 : 13, size: 10 + random() * 4
    }));
    update();
  }
  window.addEventListener('pointerdown', e => {
    if (reduced.matches || e.button !== 0 || e.target.closest('a,button,dialog,input,select,textarea,footer')) return;
    if (ripples.length === 4) ripples.shift();
    ripples.push({x: e.clientX, y: e.clientY, start: time});
  }, {passive:true});
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', update);
  reduced.addEventListener('change', update);
  contrast.addEventListener('change', update);
  const observer = new MutationObserver(update);
  observer.observe(document.documentElement, {attributes:true, attributeFilter:['data-theme']});
  document.querySelectorAll('dialog').forEach(dialog =>
    observer.observe(dialog, {attributes:true, attributeFilter:['open']}));
  resize();
})();
