// window.DIAGRAMS['capax-dei/<id>'] = { phone: '<svg>', desktop: '<svg>' }
// Drawn 1:1 with the page: 350 wide on a phone, 896 on desktop. No ids, so both can sit in the DOM.
// Each picture is a field of light and stone, Bayer dithered like the entry images. Words are SVG text on clear ground.
window.DIAGRAMS ||= {};
(() => {
  const PI = Math.PI;
  const n = (v) => +v.toFixed(2);
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const svg = (w, h, label, body) =>
    `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}" style="overflow:visible${w > 400 ? `;max-width:${w}px` : ''}" fill="none" stroke-width="1" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const line = (x1, y1, x2, y2, color = 'ink-dim', extra = '') => `<path d="M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}" style="stroke:var(--${color})" ${extra}/>`;
  const dot = (x, y, color = 'ink', r = 2.5) => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" style="fill:var(--${color})"/>`;
  // A line from a word to the thing it names, edged in black so it reads over the stone.
  const lead = (x1, y1, x2, y2) => line(x1, y1, x2, y2, 'bg', 'stroke-width="5"') + line(x1, y1, x2, y2) + dot(x2, y2, 'bg', 5) + dot(x2, y2);
  // Departure Mono: 16.5 for labels, 22 for names. Scripture is blood red and glows.
  const text = (x, y, str, color = 'ink-dim', size = 16.5, anchor = 'middle') =>
    `<text x="${n(x)}" y="${n(y)}" text-anchor="${anchor}" style="font-family:var(--font-label);font-size:${size}px;fill:var(--${color})${color === 'scripture' ? ';text-shadow:var(--scripture-glow)' : ''}">${str}</text>`;
  const lines = (x, y, list, color, anchor, size = 16.5, gap = 21) => list.map((t, i) => text(x, y + i * gap, t, color, size, anchor)).join('');

  const hash = (x, y, k = 0) => {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(k + 11, 974634777);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const noise = (x, y, k) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    let [f, g] = [x - i, y - j];
    f *= f * (3 - 2 * f);
    g *= g * (3 - 2 * g);
    return (hash(i, j, k) * (1 - f) + hash(i + 1, j, k) * f) * (1 - g) + (hash(i, j + 1, k) * (1 - f) + hash(i + 1, j + 1, k) * f) * g;
  };
  const random = (seed) => { let i = 0; return () => hash(i++, seed, 5); };
  const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22,
    3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];

  // A picture is a field of tone, 0 to 1. Rounded stone is laid on with depth, lit, and printed in four greys.
  function picture(W, H) {
    const tone = new Float32Array(W * H);
    const each = (x0, y0, x1, y1, f) => {
      for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, y1); y++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, x1); x++) {
        const v = f(x + 0.5, y + 0.5, tone[y * W + x]);
        if (v !== undefined) tone[y * W + x] = v;
      }
    };
    const glow = (x, y, rx, ry, power, fall = 1.6) => each(x - rx, y - ry, x + rx, y + ry, (a, b, old) => old + power * clamp(1 - Math.hypot((a - x) / rx, (b - y) / ry)) ** fall);
    // Limbs are [x, y, depth, r, x, y, depth, r, lightness, folds]. They hide one another by depth, and carry a thin dark edge.
    function stone(limbs, light) {
      const near = new Map();
      for (const [x1, y1, z1, r1, x2, y2, z2, r2, m = 1, folds = 0] of limbs) {
        const R = Math.max(r1, r2) + 1;
        const [dx, dy] = [x2 - x1, y2 - y1];
        const len2 = dx * dx + dy * dy + 1e-6;
        each(Math.min(x1, x2) - R, Math.min(y1, y2) - R, Math.max(x1, x2) + R, Math.max(y1, y2) + R, (x, y) => {
          const t = clamp(((x - x1) * dx + (y - y1) * dy) / len2);
          const r = r1 + (r2 - r1) * t;
          const [ex, ey] = [(x - x1 - dx * t) / r, (y - y1 - dy * t) / r];
          const q = ex * ex + ey * ey;
          const i = Math.floor(y) * W + Math.floor(x);
          if (q > (1 + 1 / r) ** 2) return undefined;
          const c = Math.sqrt(Math.max(0, 1 - q));
          const z = z1 + (z2 - z1) * t + c * r;
          if (near.has(i) && near.get(i) > z) return undefined;
          near.set(i, z);
          return q > 1 ? 0 : clamp(light(ex, ey, c, x, y) * m * (folds ? 0.78 + 0.34 * Math.cos(ex * folds + t * 1.3) : 1));
        });
      }
    }
    function print() {
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      const css = getComputedStyle(document.documentElement);
      const rgb = (name) => { ctx.fillStyle = css.getPropertyValue(name); ctx.fillRect(0, 0, 1, 1); return ctx.getImageData(0, 0, 1, 1).data; };
      const [bg, ink] = [rgb('--bg'), rgb('--ink')];
      const img = ctx.createImageData(W, H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const level = Math.min(3, Math.floor(clamp(tone[i]) * 3 + (BAYER[(y & 7) * 8 + (x & 7)] + 0.5) / 64)) / 3;
        for (let c = 0; c < 3; c++) img.data[i * 4 + c] = bg[c] + (ink[c] - bg[c]) * level;
        img.data[i * 4 + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      return `<image width="${W}" height="${H}" href="${canvas.toDataURL()}" style="image-rendering:pixelated"/>`;
    }
    return { W, H, each, glow, stone, print };
  }
  const sun = (x, y, z, power = 0.95, base = 0.08) => { const l = Math.hypot(x, y, z); return (a, b, c) => base + power * Math.max(0, (a * x + b * y + c * z) / l); };

  // A robed figure, feet at x, y, h tall. way: 1 faces right, -1 left, 0 the viewer. arm: where the near hand reaches, in parts of h.
  function person(x, y, h, way = 1, arm) {
    const k = h / 100;
    const at = (a, b, z, r, c, d, z2, r2, m, folds) => [x + a * k * (way || 1), y - b * k, z * k, r * k, x + c * k * (way || 1), y - d * k, z2 * k, r2 * k, m, folds];
    const [hx, hy] = arm ? [arm[0] * 100, arm[1] * 100] : [3, 50];
    const [ex, ey] = arm ? [(9 + hx) / 2 + 2, (72 + hy) / 2 - 8] : [14, 58];
    return [
      ...(way ? [at(-1, 93, 0, 6.2, -2.5, 88, 0, 6, 0.75), at(-3, 88, -1, 5.5, -5, 76, -1, 5, 0.65, 7), at(2.2, 92, 3, 4.6, 2.6, 88, 3, 3.9, 1.1)]
        : [at(0, 93, 0, 6.4, 0, 90, 0, 6.6, 0.6), at(-4, 88, 0, 3.6, -5, 78, 0, 3, 0.55), at(4, 88, 0, 3.6, 5, 78, 0, 3, 0.55), at(0, 92, 4, 4.4, 0, 89, 4, 4, 1.25), at(0, 86.5, 4.2, 3.6, 0, 83.5, 4.2, 2.4, 0.6)]),
      at(0, 84, 0, 3.6, 0, 78, 0, 4), at(-7.5, 74, 0, 5.4, 7.5, 74, 0, 5.4), at(0, 72, 1, 9.6, 0, 50, 1, 8.4, 1, 6),
      at(-2, 50, 2, 8.6, -6, 5, 2, 9.4, 0.9, 7), at(2, 50, 3, 8.6, 6, 5, 3, 9.4, 1, 7), at(0, 48, 4, 8, 0, 5, 5, 8.6, 0.95, 8), at(-3, 1.6, 5, 2.4, -3, 1.4, 9, 2.2, 0.8), at(4, 1.6, 5, 2.4, 5, 1.4, 9, 2.2, 0.8),
      at(-9, 73, 3, 4.6, -12, 57, 4, 4.8, 0.85, 5), at(-12, 57, 4, 4.6, -3, 50, 9, 4, 0.85, 5),
      at(9, 73, 4, 4.6, ex, ey, 8, 5, 1, 5), at(ex, ey, 8, 4.8, ex + (hx - ex) * 0.72, ey + (hy - ey) * 0.72, 10, 4.2, 1, 5), at(ex + (hx - ex) * 0.7, ey + (hy - ey) * 0.7, 11, 2, hx, hy, 11, 2.1, 1.15),
    ];
  }

  /* 1. Weight, after Confessions 13.9. A stone has gone down and is at rest, oil let go under the water comes up,
        fire goes up from it, and the burning heart goes up further, to the light it was made for. */
  const heartShape = (u, v) => { const q = u * u + v * v - 1; return q * q * q - u * u * v * v * v; }; // below 0 inside; v is up
  function flame(g, x, y, w, h, seed, power = 1) {
    g.each(x - w * 1.5, y - h, x + w * 1.5, y, (a, b, old) => {
      const t = (y - b) / h;
      const sway = (noise(t * 3.2, seed, 51) - 0.5) * w * 1.1 * t + (noise(t * 9, seed, 52) - 0.5) * w * 0.3 * t;
      const half = w * Math.sin(PI * Math.min(1, t ** 0.62)) ** 0.9 * (1 - 0.45 * t) + 0.3;
      const d = Math.abs(a - x - sway) / half;
      return d > 1 ? old : Math.max(old, power * (0.34 + 0.9 * smooth(1, 0.25, d + 0.35 * t)));
    });
  }
  function weight({ W, H, cx, top, sea, bed, k, stoneX, oilX }) {
    const g = picture(W, H);
    const reach = W * 0.5;
    const edge = (x) => smooth(reach, reach * 0.45, Math.abs(x - cx));
    // The light above, in rays.
    g.each(0, 0, W, sea, (x, y) => {
      const [dx, dy] = [x - cx, y - top];
      const r = Math.hypot(dx, dy) / k;
      const a = Math.atan2(dx, dy + 30 * k);
      const ray = noise(a * 22 + 50, 1, 53) * 0.7 + noise(a * 60 + 90, 2, 54) * 0.3;
      return (1.25 * Math.exp(-r / 26) + 0.62 * ray * Math.exp(-r / 150) * smooth(1.6, 0.2, Math.abs(a))) * smooth(0, top * 0.8, y);
    });
    // The water, lit from the surface, darker as it goes down.
    g.each(0, sea - 4, W, H, (x, y, old) => {
      const wave = sea + 1.6 * Math.sin(x / (17 * k)) + 1.2 * Math.sin(x / (7.3 * k) + 2);
      if (y < wave) return old;
      const d = (y - wave) / (bed - sea);
      const shaft = noise((x - cx) / (9 * k) + d * (x - cx) / (40 * k), 0, 55) ** 2;
      const net = Math.abs(noise(x / (11 * k), y / (5 * k), 56) - 0.5) < 0.06 ? 0.22 : 0;
      return edge(x) * (1.0 * Math.exp(-d * 26) + (0.13 + 0.5 * shaft + net * Math.exp(-d * 5)) * Math.exp(-d * 2.1));
    });
    // The bed, and the stone at rest in the dust it raised.
    g.each(0, bed - 16 * k, W, H, (x, y, old) => {
      const floor = bed + 7 * k * (noise(x / (30 * k), 3, 57) - 0.5) + 3 * k * (noise(x / (6 * k), 4, 58) - 0.5);
      return y < floor ? old : edge(x) * (0.5 * Math.exp(-(y - floor) / (5 * k)) + 0.2 * hash(x >> 1, y >> 1, 59) * Math.exp(-(y - floor) / (26 * k)));
    });
    const rock = (x, y) => 0.75 + 0.5 * noise(x / (5 * k), y / (4 * k), 61);
    const side = sun(-0.25, -0.9, 0.45);
    g.stone([[stoneX - 15 * k, bed - 14 * k, 0, 20 * k, stoneX + 14 * k, bed - 12 * k, 0, 17 * k], [stoneX - 2 * k, bed - 24 * k, 2, 17 * k, stoneX + 7 * k, bed - 20 * k, 2, 15 * k]], (a, b, c, x, y) => side(a, b, c) * rock(x, y));
    // Oil: beads that swell as they rise, and a lit film where they arrive.
    const beads = [];
    for (let i = 0; i < 11; i++) {
      const t = (i + 0.5) / 11;
      const r = (2.2 + 7 * t ** 1.4) * k;
      const x = oilX + Math.sin(i * 1.9) * 9 * k * (1 - t * 0.4);
      const y = bed - 26 * k - (bed - sea - 40 * k) * t;
      beads.push([x, y, i, r, x, y + r * 0.35 * t, i, r * 0.94]);
    }
    g.stone(beads, (a, b, c) => 0.3 + 0.55 * (1 - c) + 1.2 * Math.max(0, -a * 0.45 - b * 0.7 + c * 0.45) ** 9);
    g.each(cx - 120 * k, sea - 4 * k, cx + 120 * k, sea + 6 * k, (x, y, old) => {
      const f = 1 - ((x - cx) / (118 * k)) ** 2;
      return f > 0 && Math.abs(y - sea + 1) < 4.5 * k * Math.sqrt(f) ? 0.95 - 0.35 * smooth(-1, 4 * k, y - sea) : old;
    });
    for (let i = -7; i <= 7; i++) flame(g, cx + i * 13 * k, sea, (15 - Math.abs(i) * 0.9) * k, (74 - Math.abs(i) * 8 + 26 * (hash(i + 9, 2) - 0.5)) * k, i + 20, i % 2 ? 0.62 : 0.9);
    // The heart, carved, on fire, going up.
    const hy = top + (sea - top) * 0.52;
    const s = 35 * k;
    flame(g, cx - 9 * k, hy - s * 0.5, 9 * k, 58 * k, 8, 0.8);
    flame(g, cx + 10 * k, hy - s * 0.5, 9 * k, 64 * k, 11, 0.8);
    flame(g, cx, hy - s * 0.45, 13 * k, 92 * k, 3, 1);
    const rise = (u, v) => clamp(-heartShape(u, v)) ** 0.36 + 0.22 * Math.sqrt(u * u + 0.01) * smooth(0.2, 0.9, v); // full in the lobes, with a cleft
    g.each(cx - s * 1.5, hy - s * 1.5, cx + s * 1.5, hy + s * 1.5, (x, y, old) => {
      const [u, v] = [(x - cx) / s, (hy - y) / s];
      if (heartShape(u, v) > 0) return heartShape(u * 0.93, v * 0.93 + 0.01) < 0 ? 0 : old;
      const e = 0.07;
      const [gx, gy] = [(rise(u + e, v) - rise(u - e, v)) / (2 * e), (rise(u, v + e) - rise(u, v - e)) / (2 * e)];
      return 0.14 + 0.92 * Math.max(0, (gx * 0.45 - gy * 0.62 + 0.64) / Math.hypot(gx, gy, 1));
    });
    return g;
  }
  const weightLabel =
    'After St Augustine, Confessions 13. A pool seen from the side. A stone has sunk and rests on the bottom. Oil let go under the water rises to the top. ' +
    'Fire burns upward from it. Above, a burning heart rises toward a light. Each is carried by its own weight to its own place, and my weight is my love.';
  function weightDesktop() {
    const o = { W: 896, H: 690, cx: 448, top: 34, sea: 408, bed: 652, k: 1.25, stoneX: 388, oilX: 508 };
    const g = weight(o);
    return svg(896, 690, weightLabel, g.print() +
      lead(250, 226, 404, 226) + lines(240, 222, ['My weight', 'is my love'], 'ink', 'end', 22, 27) +
      text(656, 40, 'our rest is our place', 'ink-dim', 16.5, 'start') + lead(646, 35, 486, 35) +
      lead(656, 350, 530, 372) + text(666, 355, 'fire tends upwards', 'ink', 16.5, 'start') +
      lead(656, 506, 511, 506) + lines(666, 505, ['oil under the water', 'is raised above it'], 'ink', 'start') +
      lead(250, 625, 360, 625) + text(240, 630, 'a stone downwards', 'ink', 16.5, 'end'));
  }
  function weightPhone() {
    const g = weight({ W: 350, H: 600, cx: 118, top: 26, sea: 350, bed: 566, k: 1, stoneX: 78, oilX: 158 });
    return svg(350, 600, weightLabel, g.print() +
      lead(204, 27, 146, 27) + lines(210, 22, ['our rest', 'is our place'], 'ink-dim', 'start') +
      lead(204, 190, 154, 190) + lines(210, 186, ['My weight', 'is my love'], 'ink', 'start', 22, 26) +
      lead(204, 306, 176, 318) + lines(210, 301, ['fire tends', 'upwards'], 'ink', 'start') +
      lead(204, 436, 174, 436) + lines(210, 431, ['oil is raised', 'above', 'the water'], 'ink', 'start') +
      lead(204, 547, 104, 547) + lines(210, 542, ['a stone', 'downwards'], 'ink', 'start'));
  }

  /* 2. The room. A dark hall traced with real light: two windows throw their glass on the floor, and the door is open.
        Windows from the Catechism (the world, the human person), window and door together from St Ambrose. */
  // Distance outside a pointed arch: below 0 is inside.
  const lancet = (x, y, half, sill, spring) => {
    const a = Math.abs(x);
    if (y > spring) return Math.hypot(a + half, y - spring) - 2 * half;
    return Math.max(a - half, sill - y);
  };
  // The glass. u runs -1 to 1, v 0 at the sill to 1 at the point. Lead is dark.
  function glass(which, u, v) {
    const lead = (d, w = 0.045) => smooth(w * 0.4, w, Math.abs(d));
    let t = 0.5 + 0.32 * hash(Math.floor(u * 3.2 + 9), Math.floor(v * 11), 70 + which);
    t *= lead(((u * 1.6 + 8) % 0.8) - 0.4, 0.05) * lead(((v * 11) % 1) - 0.5, 0.06);
    const y = v * 2.27; // v in the same units as u
    if (which === 0) { // the world: sun, hills, sea
      const q = Math.hypot(u, y - 1.42);
      const a = Math.atan2(y - 1.42, u);
      if (q < 0.27) t = 1;
      else if (q < 0.66) t = (Math.abs(((a / PI) * 8 + 16) % 1 - 0.5) < 0.27 ? 1 : 0.35);
      t *= lead(q - 0.29, 0.05);
      const hill = 0.62 + 0.24 * Math.cos(u * 3.1 + 0.6);
      if (y < hill) t = y < 0.34 ? (Math.abs(((y * 9 + 0.3 * Math.sin(u * 7)) % 1) - 0.5) < 0.3 ? 0.85 : 0.3) : 0.62;
      t *= lead(y - hill, 0.05) * (y < hill ? lead(y - 0.34, 0.05) : 1);
    } else { // the human person, hands raised, under a star
      const body = Math.min(Math.hypot(u, y - 1.2) - 0.16, Math.max(Math.abs(u) - 0.16 - 0.14 * clamp((1 - y) / 0.9), y - 1.02, 0.08 - y));
      const arm = (s) => { const [dx, dy] = [0.42 * s, 0.42]; const k = clamp(((u - 0.12 * s) * dx + (y - 0.9) * dy) / (dx * dx + dy * dy)); return Math.hypot(u - 0.12 * s - dx * k, y - 0.9 - dy * k) - 0.075; };
      const d = Math.min(body, arm(1), arm(-1));
      if (d < 0) t = 1;
      t *= lead(d - 0.03, 0.055);
      const [p, q] = [Math.abs(u), Math.abs(y - 1.68)];
      if (Math.sqrt(p) + Math.sqrt(q) < 0.5) t = 1;
    }
    return t;
  }
  function room({ W, H, F, cx, hy, D, wx, half, R, swing }) {
    const g = picture(W, H);
    const eye = 1.9;
    const [back, out] = [Math.cos(swing), Math.sin(swing)]; // how far the door leaves stand open
    const [sill, spring] = [1.55, 3.1 + (0.75 - half) * 1.5];
    const point = spring + half * Math.sqrt(3);
    const door = { half: 0.98, spring: 2.45 };
    const [fall, lean, low] = [1.1, 0.06, 0.2]; // how the window light drops and drifts inward, and how the door light drops
    const shine = (x, y, z) => { // light arriving at a point in the room
      let v = 0;
      const [a, b] = [Math.abs(x) + lean * z, y + fall * z];
      if (b > sill && b < point && Math.abs(a - wx) < half && lancet(a - wx, b, half, sill, spring) < 0) v += 0.8 * glass(x < 0 ? 0 : 1, (x < 0 ? wx - a : a - wx) / half, (b - sill) / (point - sill));
      const [p, q] = [x / (1 + z * 0.1), y + low * z];
      if (lancet(p, q, door.half, 0, door.spring) < -0.05) v += 1.15;
      return v;
    };
    g.each(0, 0, W, H, (sx, sy) => {
      const [dx, dy] = [(sx - cx) / F, (hy - sy) / F];
      let t = D;
      let hit = 0;
      if (dy < 0 && -eye / dy < t) { t = -eye / dy; hit = 1; }
      if (dx && R / Math.abs(dx) < t) { t = R / Math.abs(dx); hit = 2; }
      // The two leaves of the door, swung in and back.
      const p = (Math.abs(dx) * D - door.half - 0.02) / (out + Math.abs(dx) * back);
      const [lt, over] = [D - p * back, door.half - p];
      const ly = eye + dy * lt;
      if (p > 0 && p < door.half && ly > 0 && ly < door.spring + Math.sqrt(4 * door.half ** 2 - (over + door.half) ** 2)) { t = lt; hit = 3; }
      const [x, y, z] = [dx * t, eye + dy * t, D - t];
      let v = 0;
      if (hit === 0) {
        const wd = lancet(Math.abs(x) - wx, y, half, sill, spring);
        const dd = lancet(x, y, door.half, 0, door.spring);
        if (wd < 0) return glass(x < 0 ? 0 : 1, (x < 0 ? x + wx : x - wx) / half, (y - sill) / (point - sill)) * (wd > -0.05 ? 0.3 : 1);
        if (dd < 0) return dd > -0.05 ? 0.5 : 0.72 + 0.4 * Math.exp(-Math.hypot(x, y - 2.1) * 1.1);
        const course = y / 0.42;
        const joint = Math.min(Math.abs(((course + 20) % 1) - 0.5) * 0.42, Math.abs((((x + (Math.floor(course) % 2) * 0.45) / 0.9 + 20) % 1) - 0.5) * 0.9);
        const block = joint > 0.5 * 0.42 - 0.018 || Math.abs((((x + (Math.floor(course) % 2) * 0.45) / 0.9 + 20) % 1) - 0.5) > 0.48;
        v = (0.1 + 0.07 * hash(Math.floor(course), Math.floor((x + (Math.floor(course) % 2) * 0.45) / 0.9), 73)) * (block ? 0.35 : 1) * (1.25 - 0.13 * y);
        const ring = (d, w) => (d < w ? 0.25 + 0.5 * (0.5 + 0.5 * Math.cos((d / w) * 5 * PI)) : 0);
        v = Math.max(v, ring(wd, 0.24) * 0.75, ring(dd, 0.42));
        v += 0.25 * Math.exp(-dd * 2.2) + 0.1 * Math.exp(-wd * 3);
      } else if (hit === 1) {
        const [tx, tz] = [Math.abs((((x / 0.8) + 40) % 1) - 0.5), Math.abs((((z / 0.8) + 40) % 1) - 0.5)];
        const slab = (tx > 0.475 || tz > 0.47 ? 0.3 : 1) * (0.8 + 0.3 * hash(Math.floor(x / 0.8), Math.floor(z / 0.8), 74));
        v = (0.1 + shine(x, 0, z) * 0.95) * slab;
      } else if (hit === 2) v = 0.06 * (Math.abs(((y / 0.42 + 20) % 1) - 0.5) > 0.46 || Math.abs(((z / 0.9 + 20) % 1) - 0.5) > 0.47 ? 0.3 : 1);
      else {
        const grain = noise(p * 30, y * 2.2, 77) * 0.12;
        v = (Math.abs(((p / 0.245 + 9) % 1) - 0.5) > 0.45 ? 0.05 : 0.2 + grain + 0.28 * (1 - p)) + (Math.abs(y - 0.55) < 0.06 || Math.abs(y - 2.15) < 0.06 ? 0.4 : 0);
        if (p > door.half - 0.05) v = 0.75;
      }
      // Light seen in the air between here and there.
      let air = 0;
      for (let i = 0; i < 16; i++) { const s = D - 7.5 + (t - D + 7.5) * ((i + hash(sx, sy, 75)) / 16); if (s > 0) air += shine(dx * s, eye + dy * s, D - s); }
      return v + 0.2 * air / 16 * (0.8 + 0.4 * hash(sx, sy, 76));
    });
    const at = (x, y, z) => [cx + (F * x) / (D - z), hy - (F * (y - eye)) / (D - z), F / (D - z)];
    // He stands in the doorway. Someone inside has opened.
    const [jx, jy, js] = at(0, 0, 0.1);
    const h = 1.95 * js;
    g.each(jx - h * 0.2, jy - h * 1.14, jx + h * 0.2, jy - h * 0.7, (x, y, old) => { const q = Math.hypot(x - jx, y - jy + h * 0.91) / h; const arm = Math.min(Math.abs(x - jx), Math.abs(y - jy + h * 0.91)) / h; return q < 0.155 ? (q > 0.138 || (arm < 0.018 && q < 0.125) ? 0.08 : 1) : old; });
    g.stone(person(jx, jy, h, 0, [0.2, 0.8]), (a, b, c) => 0.18 + 0.56 * c);
    const [px, py, ps] = at(-1.5, 0, 2.35);
    g.stone(person(px, py, 1.72 * ps, 1, [0.33, 0.66]), (a, b, c) => 0.06 + 1.05 * Math.max(0, a * 0.82 - b * 0.3 + c * 0.2));
    return { g, at, sill, point };
  }
  const roomLabel =
    'A dark stone room. Light comes through two windows: one shows the world, sun and hills and sea; the other shows a human person with raised hands. Their colours fall on the floor. ' +
    'Between them a door stands open and Christ waits on the threshold in full light, while someone inside turns to him. Reason can know that God is. At the door he comes in himself. Revelation 3:20.';
  function roomDesktop() {
    const r = room({ W: 896, H: 600, F: 760, cx: 448, hy: 270, D: 8.6, wx: 2.95, half: 0.78, R: 4.7, swing: 0.93 });
    const [wl] = r.at(-2.95, 0, 0);
    const [wr] = r.at(2.95, 0, 0);
    return svg(896, 686, roomLabel, r.g.print() +
      [[wl, 'the world'], [wr, 'the human person']].map(([x, t]) => text(x, 630, t, 'ink', 22) + lines(x, 656, ['reason can know', 'that God is'], 'ink-dim', 'middle')).join('') +
      text(448, 630, 'he comes in', 'ink', 22) + lines(448, 656, ['I stand at the gate,', 'and knock'], 'scripture', 'middle'));
  }
  function roomPhone() {
    const r = room({ W: 350, H: 400, F: 470, cx: 175, hy: 212, D: 8.6, wx: 2.36, half: 0.64, R: 3.25, swing: 0.45 });
    return svg(350, 566, roomLabel, r.g.print() +
      text(0, 430, 'the world', 'ink', 16.5, 'start') + text(350, 430, 'the human person', 'ink', 16.5, 'end') +
      text(175, 458, 'reason can know that God is', 'ink-dim') +
      text(175, 502, 'he comes in himself', 'ink', 22) + lines(175, 530, ['I stand at the gate,', 'and knock'], 'scripture', 'middle'));
  }

  /* 3. Seed and rain, after St Irenaeus. One stretch of ground in section. On one side it is cracked and the seed lies in it;
        on the other the rain has come, and there is a tree with fruit. */
  function branch(out, x, y, a, len, r, depth, rnd, bend, tips) {
    const [x2, y2] = [x + Math.cos(a) * len, y + Math.sin(a) * len];
    out.push([x, y, depth, r, x2, y2, depth, r * 0.72, 0.9]);
    if (depth <= 0 || len < 3) { tips.push([x2, y2]); return; }
    const count = depth > 3 ? 2 : 2 + (rnd() > 0.6);
    for (let i = 0; i < count; i++) branch(out, x2, y2, a + (i - (count - 1) / 2) * (0.75 + 0.35 * rnd()) + bend * Math.cos(a) * 0.12 + (rnd() - 0.5) * 0.25, len * (0.68 + 0.2 * rnd()), r * 0.68, depth - 1, rnd, bend, tips);
  }
  function rain({ W, H, land, k, seedX, sproutX, treeX, turn, cloud }) {
    const g = picture(W, H);
    const wet = (x) => smooth(turn - 60 * k, turn + 60 * k, x);
    const ground = (x) => land + 7 * k * (noise(x / (70 * k), 0, 80) - 0.5) + 2 * (noise(x / (7 * k), 0, 81) - 0.5);
    const side = (x) => smooth(0, 26 * k, x) * smooth(W, W - 26 * k, x);
    // Cracks: the borders between shrinking cells of clay.
    const cell = (x, y) => {
      const [i, j] = [Math.floor(x), Math.floor(y)];
      let [a, b] = [9, 9];
      for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) {
        const d = Math.hypot(i + p + 0.15 + 0.7 * hash(i + p, j + q, 82) - x, j + q + 0.15 + 0.7 * hash(i + p, j + q, 83) - y);
        if (d < a) { b = a; a = d; } else if (d < b) b = d;
      }
      return b - a;
    };
    g.each(0, 0, W, H, (x, y) => {
      const top = ground(x);
      const w = wet(x);
      if (y < top) {
        const low = Math.exp(-(top - y) / (60 * k));
        return side(x) * (0.34 * low * (1 - w) + 0.1 * low * w) * (0.7 + 0.6 * noise(x / (40 * k), y / (4 * k), 84));
      }
      const d = (y - top) / (H - top);
      const crack = cell(x / (34 * k), (y - top) / (46 * k) + 0.25);
      const open = (0.2 * (1 - w)) * (1 - d * 1.05);
      if (crack < open && w < 0.95) return 0.02;
      const clay = (0.34 + 0.3 * noise(x / (9 * k), y / (4 * k), 85) + 0.14 * hash(x >> 1, y >> 1, 86)) * (1 - 0.5 * w);
      const lip = crack < open + 0.07 && w < 0.95 ? 0.25 : 0;
      return side(x) * ((clay + lip) * (1 - 0.95 * d) ** 1.4 + 0.5 * Math.exp(-(y - top) / 2.4));
    });
    // Cloud and rain.
    g.each(cloud, 0, W, land, (x, y, old) => {
      const f = smooth(cloud, cloud + 120 * k, x) * smooth(W, W - 40 * k, x);
      const puff = noise(x / (34 * k), y / (17 * k), 87) * 0.6 + noise(x / (13 * k), y / (8 * k), 88) * 0.3 + noise(x / (5 * k), y / (4 * k), 89) * 0.15;
      const c = smooth(0.34, 0.75, puff + 0.42 * f - y / (78 * k)) * f;
      return old + 0.75 * c * (1.1 - y / (80 * k)) * smooth(-4, 34 * k, y);
    });
    const r = random(90);
    for (let i = 0; i < 620 * (W > 500 ? 1 : 0.42); i++) {
      const x = cloud + 30 * k + r() * (W - cloud - 40 * k);
      const y = 40 * k + r() * (land - 52 * k);
      const len = (8 + 20 * r()) * k;
      const o = (0.3 + 0.6 * r()) * wet(x + 40 * k);
      for (let j = 0; j < len; j++) g.each(x - j * 0.16, y + j, x - j * 0.16 + 1, y + j + 1, (a, b, old) => Math.max(old, o * (0.35 + 0.65 * j / len)));
    }
    for (let i = 0; i < 46 * k; i++) { const x = turn + r() * (W - turn - 20); const y = ground(x); for (const s of [-1, 1]) for (let j = 1; j < 5; j++) g.each(x + s * j, y - 4 * Math.sin(j * 0.8), x + s * j + 1, y - 4 * Math.sin(j * 0.8) + 1, () => 0.9 * wet(x)); }
    // The seed in dry ground: whole, and waiting.
    const lit = sun(-0.5, -0.7, 0.5);
    const sy = land + 62 * k;
    const husk = (x, y, s) => [[x - 6 * s, y, 0, 7 * s, x + 7 * s, y - 1 * s, 0, 4 * s]];
    g.each(seedX - 30 * k, sy - 22 * k, seedX + 30 * k, sy + 22 * k, (x, y, old) => { const q = Math.hypot((x - seedX) / (26 * k), (y - sy) / (17 * k)); return q < 1 ? 0.03 : q < 1.14 ? 0.6 : old; });
    g.stone(husk(seedX, sy, 1.35 * k), (a, b, c) => 0.2 + lit(a, b, c));
    // The same seed after rain: it opens.
    const q = ground(sproutX);
    const shoot = [...husk(sproutX, land + 34 * k, 0.9 * k)];
    for (let i = 0; i < 12; i++) { const f = (t) => [sproutX + 5 * k * Math.sin(t * 3) * t, land + 30 * k - t * 76 * k]; const [a, b] = [f(i / 12), f((i + 1) / 12)]; shoot.push([...a, 2, 2.2 * k, ...b, 2, 1.8 * k]); }
    for (let i = 0; i < 5; i++) { const a = PI / 2 + (i - 2) * 0.42; shoot.push([sproutX, land + 36 * k, 1, 1.5 * k, sproutX + Math.cos(a) * 20 * k, land + 36 * k + Math.sin(a) * (22 + 7 * hash(i, 3)) * k, 1, 0.7 * k]); }
    const tip = land - 46 * k;
    for (const s of [-1, 1]) shoot.push([sproutX + 1 * k, tip, 3, 2 * k, sproutX + s * 13 * k, tip - 8 * k, 3, 4.6 * k], [sproutX + s * 13 * k, tip - 8 * k, 3, 4.6 * k, sproutX + s * 23 * k, tip - 7 * k, 3, 0.8 * k]);
    g.stone(shoot, (a, b, c) => 0.2 + lit(a, b, c));
    // The tree.
    const [limbs, roots, tips, ends] = [[], [], [], []];
    const gy = ground(treeX);
    for (let i = 0; i < 5; i++) branch(roots, treeX, gy, PI / 2 + (i - 2) * 0.55, (26 + 9 * r()) * k, (6.5 - Math.abs(i - 2)) * k, 4, r, 0, ends);
    limbs.push([treeX - 2 * k, gy + 3 * k, 6, 13 * k, treeX + 1 * k, gy - 44 * k, 6, 9 * k], [treeX + 1 * k, gy - 44 * k, 6, 9 * k, treeX, gy - 70 * k, 6, 9 * k]);
    for (let i = 0; i < 4; i++) branch(limbs, treeX, gy - 64 * k, -PI / 2 + (i - 1.5) * 0.58, (34 + 8 * r()) * k, 6 * k, 4, r, 0, tips);
    g.stone(roots.filter((l) => Math.min(l[1], l[5]) > ground(l[0]) - 1 || l[3] > 3.5 * k), (a, b, c, x, y) => (0.16 + 0.75 * lit(a, b, c)) * (1 - 0.75 * clamp((y - gy) / (H - gy))));
    g.stone(limbs, (a, b, c, x, y) => lit(a, b, c) * (0.7 + 0.5 * noise(x / (2 * k), y / (9 * k), 91)));
    const leaves = [];
    for (const [x, y] of tips) for (let i = 0; i < 5; i++) { const [a, b, s] = [x + (r() - 0.5) * 24 * k, y + (r() - 0.5) * 20 * k, r() * PI]; leaves.push([a, b, 8 + r() * 6, 3.3 * k, a + Math.cos(s) * 6 * k, b + Math.sin(s) * 4 * k, 8, 1 * k, 0.55 + 0.5 * r()]); }
    g.stone(leaves, lit);
    const fruit = tips.filter((t, i) => i % 9 === 4).map(([x, y]) => [x, y + 8 * k, 30, 6.4 * k, x, y + 8.5 * k, 30, 6.4 * k]);
    g.stone(fruit, (a, b, c) => 0.3 + 0.85 * Math.max(0, -a * 0.45 - b * 0.6 + c * 0.66));
    return { g, sy, fruit: fruit.map((f) => [f[0], f[1]]), tip, q };
  }
  const rainLabel =
    'After St Irenaeus. One stretch of earth, cut open. On the left it is dry and cracked, and a seed lies whole inside it. On the right rain falls from a cloud, the same seed has opened, ' +
    'and a tree stands with deep roots and fruit. Dry ground can hold the seed. The rain comes from above. Psalm 142:6, my soul is as earth without water unto thee.';
  function rainDesktop() {
    const o = rain({ W: 896, H: 520, land: 326, k: 1.15, seedX: 170, sproutX: 452, treeX: 700, turn: 372, cloud: 330 });
    return svg(896, 584, rainLabel, o.g.print() +
      lines(0, 176, ['dry earth', 'can hold the seed'], 'ink', 'start', 22, 28) + lead(170, 218, 170, o.sy - 12) +
      lines(0, 550, ['my soul is as earth', 'without water unto thee'], 'scripture', 'start') +
      text(448, 550, 'the seed opens', 'ink-dim') +
      lines(896, 550, ['the rain comes', 'from above'], 'ink', 'end', 22, 27));
  }
  function rainPhone() {
    const o = rain({ W: 350, H: 430, land: 268, k: 0.82, seedX: 52, sproutX: 142, treeX: 252, turn: 112, cloud: 62 });
    return svg(350, 560, rainLabel, o.g.print() +
      lead(52, 452, 52, o.sy + 10) +
      lines(0, 470, ['dry earth', 'can hold', 'the seed'], 'ink', 'start') + lines(350, 470, ['the rain', 'comes', 'from above'], 'ink', 'end') +
      lines(175, 534, ['my soul is as earth', 'without water unto thee'], 'scripture', 'middle'));
  }

  /* 4. The caverns, after St John of the Cross. A mountain in section with three shafts. What is dropped in is lost in the dark;
        the light goes all the way down, and there is no floor. */
  function caverns({ W, H, ledge, xs, half, k }) {
    const g = picture(W, H);
    const wall = (i, y, s) => half * (1 + 0.16 * (noise(y / (34 * k), i * 7 + s, 101) - 0.5) + 0.1 * (noise(y / (9 * k), i * 7 + s, 102) - 0.5)) * (1 + 0.22 * Math.exp(-(y - ledge) / (16 * k)));
    const inside = (x, y) => {
      for (let i = 0; i < xs.length; i++) { const d = x - xs[i]; const w = wall(i, y, d < 0 ? 0 : 1); if (Math.abs(d) < w) return [i, d / w]; }
      return null;
    };
    // Light falling in threads, more of them over each shaft.
    const thread = (x) => noise(x / 1.7, 0, 103) ** 2.2 * 0.75 + noise(x / (7 * k), 0, 104) ** 2 * 0.5;
    const top = (x) => ledge + 5 * k * (noise(x / (22 * k), 1, 105) - 0.5) + 2 * (noise(x / (4 * k), 2, 106) - 0.5);
    g.each(0, 0, W, H, (x, y) => {
      const side = smooth(0, 30 * k, x) * smooth(W, W - 30 * k, x);
      const deep = (y - ledge) / (H - ledge);
      let over = 0;
      for (const c of xs) over = Math.max(over, smooth(half * 0.8, half * 0.12, Math.abs(x - c)));
      const beam = over * (0.35 + thread(x)) * (0.9 + 0.2 * noise(x / 3, y / (40 * k), 107));
      const hole = y > top(x) ? inside(x, y) : null;
      if (y < top(x)) return beam * smooth(-20, ledge * 0.9, y) * 0.9;
      if (hole) {
        // Curved rock behind the light, ledge after ledge.
        const [i, u] = hole;
        const step = ((y / (23 * k)) + 0.5 * u * u + noise(x / (16 * k), y / (20 * k), 108 + i) * 0.9) % 1;
        const rock = (0.12 + 0.6 * Math.abs(u) ** 2.5) * (step < 0.16 ? 1.7 : 0.55 + 0.4 * step) * (0.7 + 0.5 * noise(x / 3, y / 3, 109));
        return rock * Math.exp(-deep * 2.3) * (Math.abs(u) > 0.97 ? 0.2 : 1) + beam * (1 - 0.62 * deep) * smooth(1.02, 0.94, deep);
      }
      const bed = noise(x / (60 * k), (y + 12 * k * noise(x / (50 * k), 3, 110)) / (8 * k), 111);
      const grain = 0.75 + 0.5 * hash(x >> 1, y >> 1, 112);
      const near = inside(x - 3, y) || inside(x + 3, y) ? 0.3 : 0;
      return side * grain * ((0.12 + 0.34 * smooth(0.35, 0.8, bed)) * (1 - 0.92 * clamp(deep)) ** 1.2 + near * Math.exp(-deep * 2) + 0.65 * Math.exp(-(y - top(x)) / (3 * k)));
    });
    // Trifles, going down and out of sight: coins, a ring, a cup, a crown.
    const lit = sun(-0.3, -0.85, 0.45, 1, 0.12);
    const r = random(113);
    const trifle = (x, y, s, kind) => {
      if (kind === 0) return [[x - 4 * s, y, 0, 2 * s, x + 4 * s, y - 1.5 * s, 0, 2 * s]];
      if (kind === 1) return Array.from({ length: 10 }, (_, i) => [x + Math.cos(i * 0.628) * 5 * s, y + Math.sin(i * 0.628) * 4 * s, 0, 1.3 * s, x + Math.cos(i * 0.628 + 0.628) * 5 * s, y + Math.sin(i * 0.628 + 0.628) * 4 * s, 0, 1.3 * s]);
      if (kind === 2) return [[x - 4.5 * s, y - 6 * s, 2, 1.5 * s, x + 4.5 * s, y - 6 * s, 2, 1.5 * s], [x - 2.6 * s, y - 3.4 * s, 1, 2.6 * s, x + 2.6 * s, y - 3.4 * s, 1, 2.6 * s], [x, y - 1 * s, 0, 2 * s, x, y + 6 * s, 0, 1.1 * s], [x - 3.6 * s, y + 7 * s, 1, 1.3 * s, x + 3.6 * s, y + 7 * s, 1, 1.3 * s]];
      const rim = [[-7, 5], [-9, -5], [-4, 1], [0, -7], [4, 1], [9, -5], [7, 5], [-7, 5]];
      return rim.slice(1).map(([a, b], i) => [x + rim[i][0] * s, y + rim[i][1] * s, 0, 1.5 * s, x + a * s, y + b * s, 0, 1.5 * s]);
    };
    xs.forEach((c, i) => {
      for (let j = 0; j < 7; j++) {
        const t = j / 7;
        const s = (1.7 - 1.45 * t ** 0.7) * k;
        const y = ledge + (26 + 250 * t ** 1.25 + 14 * r()) * k;
        const limbs = trifle(c + (r() - 0.5) * half * 0.8, y, s, (j * 3 + i) % 4);
        g.each(limbs[0][0] - 12 * s, y - 10 * s, limbs[0][0] + 14 * s, y + 11 * s, (x, b, old) => old * (0.35 + 0.65 * smooth(6 * s, 13 * s, Math.hypot(x - limbs[0][0], b - y))));
        g.stone(limbs, (a, b, z) => lit(a, b, z) * (1 - 0.6 * t));
      }
    });
    // Someone at the edge, letting something go.
    const px = (xs[0] + xs[1]) / 2 + 2 * k;
    g.stone(person(px, top(px) + 1, 54 * k, 1, [0.36, 0.6]), (a, b, c) => 0.1 + 0.95 * Math.max(0, a * 0.5 - b * 0.55 + c * 0.5));
    return g;
  }
  const cavernsLabel =
    'After St John of the Cross. A mountain cut open to show three deep shafts: memory, understanding and will. Coins, a ring, a cup and a crown are dropped in and disappear into the dark. ' +
    'Light from above goes down through all three, past the bottom of the picture. Understanding thirsts, Psalm 41:2; will hungers, Psalm 83:3; memory languishes, Lamentations 3:20.';
  function cavernsDesktop() {
    const xs = [150, 448, 746];
    const g = caverns({ W: 896, H: 660, ledge: 150, xs, half: 86, k: 1.3 });
    return svg(896, 748, cavernsLabel, g.print() +
      ['memory', 'understanding', 'will'].map((t, i) => text(xs[i], 690, t, 'ink', 22)).join('') +
      ['languishes', 'thirsts', 'hungers'].map((t, i) => text(xs[i], 716, t, 'ink-dim')).join('') +
      ['Lam 3:20', 'Ps 41:2', 'Ps 83:3'].map((t, i) => text(xs[i], 740, t, 'scripture')).join(''));
  }
  function cavernsPhone() {
    const xs = [56, 175, 294];
    const g = caverns({ W: 350, H: 500, ledge: 96, xs, half: 36, k: 0.9 });
    return svg(350, 610, cavernsLabel, g.print() +
      text(56, 524, 'memory', 'ink') + text(175, 548, 'understanding', 'ink') + text(294, 524, 'will', 'ink') +
      text(56, 581, 'languishes', 'ink-dim') + text(294, 581, 'hungers', 'ink-dim') + text(175, 581, 'thirsts', 'ink-dim') +
      text(56, 604, 'Lam 3:20', 'scripture') + text(175, 604, 'Ps 41:2', 'scripture') + text(294, 604, 'Ps 83:3', 'scripture'));
  }

  /* 5. The eye, after St Gregory of Nyssa. A human eye in carved stone, turned up to a sun it is not. Its iris is a rose window,
        and the light that comes down into it makes a small sun inside. */
  function eye({ W, H, cx, cy, sx, sy, k }) {
    const g = picture(W, H);
    const w = 250;
    const upper = (x) => -112 * clamp(1 - Math.abs(x / w) ** 2.3) ** 0.9 * (1 - 0.1 * (x / w));
    const lower = (x) => 74 * clamp(1 - Math.abs(x / w) ** 2.2) * (1 + 0.16 * (x / w));
    const edge = Array.from({ length: 41 }, (_, i) => -w + (i * w) / 20).map((x) => [x, upper(x), lower(x)]);
    const gap = (x, y) => { // distance from the opening, below 0 inside it
      let d = 1e9;
      for (let i = 0; i < 40; i++) for (let j = 1; j < 3; j++) {
        const [a, b] = [edge[i], edge[i + 1]];
        const [dx, dy] = [b[0] - a[0], b[j] - a[j]];
        const t = clamp(((x - a[0]) * dx + (y - a[j]) * dy) / (dx * dx + dy * dy + 1e-6));
        d = Math.min(d, (x - a[0] - dx * t) ** 2 + (y - a[j] - dy * t) ** 2);
      }
      return Math.sqrt(d) * (Math.abs(x) < w && y > upper(x) && y < lower(x) ? -1 : 1);
    };
    const [ix, iy, iris, pupil] = [26, -24, 92, 30];
    const brow = (x) => -206 + 0.0007 * (x + 30) ** 2 + 0.05 * x;
    function height(x, y) {
      const q = gap(x, y);
      if (q < 0) {
        const r = Math.hypot(x - ix, y - iy);
        const ball = 54 * Math.sqrt(clamp(1 - (x * x + y * y * 1.5) / 74000));
        if (r > iris) return ball;
        if (r < pupil) return ball - 8;
        const a = Math.atan2(y - iy, x - ix);
        const petal = (a / PI) * 8;
        const off = (Math.abs(petal - Math.round(petal)) / 8) * PI * r; // distance from a spoke
        const mid = (PI / 16) * r - off;
        let bar = Math.min(off, iris - r - 1, r - pupil - 1);
        bar = Math.min(bar, Math.abs(Math.hypot(r - pupil - (iris - pupil) * 0.72, mid) - 10.5));
        bar = Math.min(bar, Math.abs(r - pupil - (iris - pupil) * 0.44 + (mid * mid) / 13) + 1);
        return ball - 10 + 10 * smooth(4.4, 1.2, bar);
      }
      const over = smooth(30, -30, y - 0.05 * x); // the upper lid folds into the lower at the corners
      const soft = smooth(w + 90, w - 30, Math.abs(x));
      let h = 30 - 34 * Math.exp(-((x / 300) ** 2) - ((y + 60) / 120) ** 2);
      h += 84 * smooth(-250, -430, x + 0.35 * y); // the side of the nose
      h += 50 * Math.exp(-(((y - brow(x)) / 52) ** 2)) * smooth(-400, -280, x) * smooth(420, 200, x);
      h += soft * over * (24 * Math.sqrt(clamp(1 - ((q - 21) / 21) ** 2)) - 13 * Math.exp(-(((q - 47) / 6) ** 2)));
      h += soft * (1 - over) * (13 * Math.sqrt(clamp(1 - ((q - 8) / 8) ** 2)) + 9 * Math.exp(-(((q - 42) / 20) ** 2)) - 7 * Math.exp(-(((q - 76) / 7) ** 2)));
      return h;
    }
    const frame = (x, y) => smooth(0, 34 * k, x) * smooth(W, W - 34 * k, x) * smooth(H, H - 34 * k, y) * smooth(0, 26 * k, y);
    const top = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) top[y * W + x] = k * height((x + 0.5 - cx) / k, (y + 0.5 - cy) / k);
    g.each(1, 1, W - 1, H - 1, (px, py) => {
      const [x, y] = [(px - cx) / k, (py - cy) / k];
      const fade = frame(px, py) * smooth(1.05, 0.5, Math.hypot(x / 445, (y + 24) / (y < -24 ? 262 : 300)) + 0.2 * (noise(px / (16 * k), py / (12 * k), 120) - 0.5));
      if (!fade) return 0;
      const i = Math.floor(py) * W + Math.floor(px);
      const [gx, gy] = [(top[i + 1] - top[i - 1]) / 2, (top[i + W] - top[i - W]) / 2];
      const [lx, ly, lz] = [sx - px, sy - py, 190 * k - top[i]];
      const facing = Math.max(0, (-gx * lx - gy * ly + lz) / (Math.hypot(lx, ly, lz) * Math.hypot(gx, gy, 1)));
      const open = Math.abs(x) < w && y > upper(x) && y < lower(x);
      const r = Math.hypot(x - ix, y - iy);
      let v = 0.04 + 1.05 * facing ** 1.5;
      if (open) v = (r > iris ? 0.16 + 0.8 * facing : 0.1 + 1.25 * facing ** 2) * (0.35 + 0.65 * smooth(upper(x), upper(x) + 30, y));
      if (open && r < pupil) v = 0;
      // Eyebrow, cut in strokes.
      const b = (y - brow(x)) / (19 * smooth(-330, -230, x) * smooth(330, 120, x) + 0.01);
      if (Math.abs(b) < 1 && !open) v *= noise((x + y * 0.9) / 5, y / 16 + x / 60, 123) > 0.45 ? 0.3 : 1.15;
      return fade * v * (0.88 + 0.22 * hash(px >> 1, py >> 1, 121));
    });
    // The sun, and its light coming down into the pupil.
    const [tx, ty] = [cx + ix * k, cy + iy * k];
    const [dx, dy] = [tx - sx, ty - sy];
    const far = Math.hypot(dx, dy);
    g.each(0, 0, W, H, (x, y, old) => {
      const q = Math.hypot(x - sx, y - sy) / k;
      if (q < 27) return 1;
      const t = ((x - sx) * dx + (y - sy) * dy) / (far * far);
      const off = ((x - sx) * dy - (y - sy) * dx) / far;
      const ray = noise(Math.atan2(y - sy, x - sx) * 14 + 60, 1, 124);
      let v = 1.1 * Math.exp(-(q - 27) / 16) + 0.5 * ray * Math.exp(-(q - 27) / 70);
      const wide = k * (30 * (1 - clamp(t)) + 24);
      if (t > 0 && t < 1.04 && Math.abs(off) < wide) v += (0.16 + 0.55 * noise((off / wide) * 8 + 20, 0, 122)) * smooth(wide, wide * 0.4, Math.abs(off)) * smooth(1.04, 0.96, t);
      const p = Math.hypot(x - tx, y - ty) / k;
      if (p < 28) return p < 8 ? 1 : 1.1 * Math.exp(-(p - 8) / 6) + 0.25 * noise(Math.atan2(y - ty, x - tx) * 10 + 60, 2, 125) * smooth(28, 10, p);
      return old + v * frame(x, y) * (1 - 0.45 * clamp(old));
    });
    return g;
  }
  const eyeLabel =
    'A human eye carved in stone, looking up at a sun above and to one side. The sun is the source and has light of itself. Its light comes down into the eye, whose iris is a rose window, ' +
    'and a small sun shines in the pupil. The eye receives light: a share in it, not the sun itself. After St Gregory of Nyssa and St Thomas Aquinas.';
  function eyeDesktop() {
    const g = eye({ W: 896, H: 640, cx: 420, cy: 400, sx: 742, sy: 74, k: 1.08 });
    return svg(896, 690, eyeLabel, g.print() +
      lead(606, 74, 704, 74) + text(594, 72, 'the source', 'ink', 22, 'end') + text(594, 97, 'has light', 'ink-dim', 16.5, 'end') +
      text(448, 656, 'the eye receives light', 'ink', 22) + text(448, 682, 'a share in the light, not the sun itself', 'ink-dim'));
  }
  function eyePhone() {
    const g = eye({ W: 350, H: 330, cx: 166, cy: 208, sx: 302, sy: 42, k: 0.56 });
    return svg(350, 404, eyeLabel, g.print() +
      text(232, 32, 'the source', 'ink', 16.5, 'end') + text(232, 53, 'has light', 'ink-dim', 16.5, 'end') +
      text(175, 352, 'the eye receives light', 'ink', 22) + lines(175, 377, ['a share in the light,', 'not the sun itself'], 'ink-dim', 'middle'));
  }

  // Drawn only when the entry is opened.
  const add = (id, phone, desktop) => {
    const made = {};
    window.DIAGRAMS[`capax-dei/${id}`] = { get phone() { return (made.phone ||= phone()); }, get desktop() { return (made.desktop ||= desktop()); } };
  };
  add('weight', weightPhone, weightDesktop);
  add('room', roomPhone, roomDesktop);
  add('rain', rainPhone, rainDesktop);
  add('caverns', cavernsPhone, cavernsDesktop);
  add('eye', eyePhone, eyeDesktop);
})();
