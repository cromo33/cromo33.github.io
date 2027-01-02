// window.DIAGRAMS['imago-dei/<id>'] = { phone: '<svg>', desktop: '<svg>' }
// Drawn 1:1 with the page: 350 wide on a phone, 896 on desktop. No ids, so both can sit in the DOM.
// Each picture is carved as a height map, lit, then Bayer dithered like the entry images. Words are SVG text on clear ground.
// Every face is a real work (see WORKS), cropped and dithered from a photograph, never drawn. Only landscape, light and scales are code.
window.DIAGRAMS ||= {};
(() => {
  const PI = Math.PI;
  const n = (v) => +v.toFixed(2);
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  const bell = (v, s) => Math.exp(-(v * v) / (2 * s * s));
  const svg = (w, h, label, body) =>
    `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}" style="overflow:visible${w > 400 ? `;max-width:${w}px` : ''}" fill="none" stroke-width="1" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const line = (x1, y1, x2, y2, color = 'node', extra = '') => `<path d="M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}" style="stroke:var(--${color})" ${extra}/>`;
  const dot = (x, y, color = 'node', r = 2.5) => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" style="fill:var(--${color})"/>`;
  // Departure Mono: 16.5 for labels, 22 for names. Scripture is blood red and glows.
  const text = (x, y, str, color = 'ink-dim', size = 16.5, anchor = 'middle') =>
    `<text x="${n(x)}" y="${n(y)}" text-anchor="${anchor}" style="font-family:var(--font-label);font-size:${size}px;fill:var(--${color})${color === 'scripture' ? ';text-shadow:var(--scripture-glow)' : ''}">${str}</text>`;
  const lines = (x, y, list, color, anchor, size = 16.5, gap = 21) => list.map((t, i) => text(x, y + i * gap, t, color, size, anchor)).join('');
  // A name with its explanation under it.
  const label = (x, y, name, list, anchor = 'middle') => text(x, y, name, 'ink', 22, anchor) + lines(x, y + 25, list, 'ink-dim', anchor);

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

  /* The workshop. A picture is a field of tone, 0 to 1. */
  function picture(W, H) {
    const tone = new Float32Array(W * H);
    const depth = new Float32Array(W * H).fill(-1e5);
    const [nx, ny, nz, mat] = [0, 0, 0, 0].map(() => new Float32Array(W * H));
    let [bx0, by0, bx1, by1] = [W, H, 0, 0];
    const each = (x0, y0, x1, y1, f) => {
      for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, y1); y++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, x1); x++) {
        const v = f(x + 0.5, y + 0.5, tone[y * W + x]);
        if (v !== undefined) tone[y * W + x] = v;
      }
    };
    const glow = (x, y, rx, ry, power, fall = 1.6) => each(x - rx, y - ry, x + rx, y + ry, (a, b, old) => old + power * clamp(1 - Math.hypot((a - x) / rx, (b - y) / ry)) ** fall);
    // A surface given by its height in pixels (NaN where there is none). light(a, b, c, shade, x, y, old) gives its tone.
    function relief(x0, y0, x1, y1, height, light, sun = [-0.6, -0.55, 0.6]) {
      [x0, y0, x1, y1] = [Math.max(0, Math.floor(x0)), Math.max(0, Math.floor(y0)), Math.min(W, Math.ceil(x1)), Math.min(H, Math.ceil(y1))];
      const w = x1 - x0 + 2;
      const h = y1 - y0 + 2;
      const z = new Float32Array(w * h);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) z[j * w + i] = height(x0 + i - 0.5, y0 + j - 0.5);
      const flat = Math.hypot(sun[0], sun[1]);
      const [sx, sy, rise] = [sun[0] / flat, sun[1] / flat, sun[2] / flat];
      for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
        const c = z[j * w + i];
        if (Number.isNaN(c)) continue;
        const at = (k) => (Number.isNaN(z[k]) ? c : z[k]);
        const [gx, gy] = [(at(j * w + i + 1) - at(j * w + i - 1)) / 2, (at((j + 1) * w + i) - at((j - 1) * w + i)) / 2];
        const d = Math.hypot(gx, gy, 1);
        // Walk toward the light; anything taller on the way throws a shadow.
        let shade = 1;
        for (let s = 2; s < 46; s += 2) {
          const [a, b] = [Math.round(i + sx * s), Math.round(j + sy * s)];
          if (a < 0 || b < 0 || a >= w || b >= h) break;
          const over = z[b * w + a] - c - s * rise;
          if (over > 0) shade = Math.min(shade, 1 - clamp(over / 3) * 0.75);
        }
        const k = (y0 + j - 1) * W + x0 + i - 1;
        tone[k] = clamp(light(-gx / d, -gy / d, 1 / d, shade, x0 + i - 0.5, y0 + j - 0.5, tone[k]));
      }
    }
    // A tapered limb from p to q ([x, y, depth]), optionally pleated along its length.
    function limb(p, q, r1, r2, m = 1, folds = 0, seed = 0) {
      const R = Math.max(r1, r2);
      const x0 = Math.max(0, Math.floor(Math.min(p[0], q[0]) - R));
      const x1 = Math.min(W - 1, Math.ceil(Math.max(p[0], q[0]) + R));
      const y0 = Math.max(0, Math.floor(Math.min(p[1], q[1]) - R));
      const y1 = Math.min(H - 1, Math.ceil(Math.max(p[1], q[1]) + R));
      if (x1 < x0 || y1 < y0) return;
      bx0 = Math.min(bx0, x0); by0 = Math.min(by0, y0); bx1 = Math.max(bx1, x1); by1 = Math.max(by1, y1);
      const [dx, dy, dz] = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      const len2 = dx * dx + dy * dy + 1e-6;
      const len = Math.sqrt(len2);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const [ax, ay] = [x + 0.5 - p[0], y + 0.5 - p[1]];
        const t = clamp((ax * dx + ay * dy) / len2);
        const r = r1 + (r2 - r1) * t;
        const [ex, ey] = [ax - dx * t, ay - dy * t];
        const s = r * r - ex * ex - ey * ey;
        if (s <= 0) continue;
        const c = Math.sqrt(s);
        const z = p[2] + dz * t + c;
        const i = y * W + x;
        if (z <= depth[i]) continue;
        let [a, b] = [ex / r, ey / r];
        if (folds) {
          const e = (ex * dy - ey * dx) / (len * r);
          const w = folds * 0.55 * Math.cos(Math.asin(Math.max(-1, Math.min(1, e))) * 5.5 + seed + t * 1.6);
          a += (w * dy) / len;
          b -= (w * dx) / len;
        }
        depth[i] = z; nx[i] = a; ny[i] = b; nz[i] = c / r; mat[i] = m;
      }
    }
    // Light the limbs laid so far and set them into the picture, with a dark line round them.
    function carve(light) {
      const [x0, y0, x1, y1] = [Math.max(1, bx0 - 2), Math.max(1, by0 - 2), Math.min(W - 2, bx1 + 2), Math.min(H - 2, by1 + 2)];
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i = y * W + x;
        const z = depth[i];
        const top = Math.max(depth[i - 1], depth[i + 1], depth[i - W], depth[i + W]);
        if (z < -9e4) { if (top > -9e4) tone[i] *= 0.12; continue; }
        tone[i] = clamp(light(nx[i], ny[i], nz[i], x, y, z) * mat[i]) * (top - z > 3 ? 0.3 : 1);
      }
      for (let y = y0; y <= y1; y++) depth.fill(-1e5, y * W + x0, y * W + x1 + 1);
      [bx0, by0, bx1, by1] = [W, H, 0, 0];
    }
    // Bayer dither in a few greys between the page's black and its ink.
    const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22,
      3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
    // clear leaves untouched ground transparent, so that a layer can lie over a work.
    function print(clear) {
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
        img.data[i * 4 + 3] = clear && !tone[i] ? 0 : 255;
      }
      ctx.putImageData(img, 0, 0);
      return `<image width="${W}" height="${H}" href="${canvas.toDataURL()}" style="image-rendering:pixelated"/>`;
    }
    return { W, H, tone, each, glow, relief, limb, carve, print };
  }
  const sun = (x, y, z, power = 1, base = 0.1) => { const l = Math.hypot(x, y, z); return (a, b, c) => base + power * Math.max(0, (a * x + b * y + c * z) / l); };

  /* The works. Desktop files hold one dot a pixel; phone files hold two, for small faces. */
  const WORKS = {
    sinai: ['assets/images/imago-dei-christ-sinai.png', 'assets/images/imago-dei-christ-sinai-phone.png'],
    solidus: ['assets/images/imago-dei-solidus.png', 'assets/images/imago-dei-solidus-phone.png'],
    theotokos: ['assets/images/imago-dei-theotokos.png', 'assets/images/imago-dei-theotokos-phone.png'],
    ambrose: ['assets/images/imago-dei-ambrose.png', 'assets/images/imago-dei-ambrose-phone.png'],
    panel: ['assets/images/imago-dei-not-made-by-hands.png', 'assets/images/imago-dei-not-made-by-hands-phone.png'],
    dark: ['assets/images/imago-dei-not-made-by-hands-dark.png', 'assets/images/imago-dei-not-made-by-hands-dark-phone.png'],
    deesis: ['assets/images/imago-dei-christ-deesis.png', 'assets/images/imago-dei-christ-deesis-phone.png'],
    kyrikos: ['assets/images/imago-dei-kyrikos.png', 'assets/images/imago-dei-kyrikos-phone.png'],
  };
  // A work centred on cx with its top at y. Less light is the same file, dimmed over black.
  const work = (name, phone, cx, y, w, h, light = 1, ground = true) => {
    const at = `x="${n(cx - w / 2)}" y="${n(y)}" width="${w}" height="${h}"`;
    return (ground ? `<rect ${at} style="fill:var(--bg)"/>` : '') +
      `<image ${at} href="${WORKS[name][phone ? 1 : 0]}" preserveAspectRatio="none" style="image-rendering:${phone ? 'auto' : 'pixelated'}" opacity="${light}"/>`;
  };
  const stars = (g, x0, y0, x1, y1, count, seed, fade = () => 1) => {
    for (let i = 0; i < count; i++) {
      const [x, y, p] = [mix(x0, x1, hash(i, seed, 1)), mix(y0, y1, hash(i, seed, 2)), hash(i, seed, 3)];
      const o = (0.35 + 0.65 * p) * fade(x, y);
      const s = p > 0.93 ? 2 : 1;
      g.each(x, y, x + s, y + s, (a, b, old) => Math.max(old, o));
    }
  };

  /* 1. Trace and image. Mountain, tree and star; a line of footprints over the sand; and at its end an icon, a face that says who. */
  function foot(px, py, left) {
    // A bare sole, heel at y = 1, toes at y = -1. Returns how deep the sand is pressed.
    const x = left ? -px : px;
    let d = 0;
    const press = (cx, cy, rx, ry, p) => { d = Math.max(d, p * clamp(1.25 - Math.hypot((x - cx) / rx, (py - cy) / ry) * 1.25) ** 0.6); };
    press(0.02, 0.66, 0.3, 0.32, 1);
    press(0.14, 0.22, 0.2, 0.44, 0.9);
    press(0.02, -0.28, 0.44, 0.32, 1);
    press(-0.3, -0.84, 0.17, 0.2, 1);
    press(-0.03, -0.92, 0.115, 0.15, 1);
    press(0.18, -0.85, 0.105, 0.14, 1);
    press(0.35, -0.73, 0.1, 0.13, 1);
    press(0.49, -0.57, 0.09, 0.12, 1);
    return d;
  }
  function trace(g, { sky, star, peaks, tree, steps, panel, k }) {
    const { W, H } = g;
    const edge = (x) => smooth(0, W * 0.07, x) * smooth(W, W * 0.93, x);
    g.each(0, 0, W, sky, (x, y) => (0.02 + 0.1 * (y / sky) ** 3 + 0.035 * noise(x / 70, y / 24, 11)) * edge(x));
    stars(g, 0, 0, W, sky - 30, Math.round(W * sky / 620), 5);
    // The star.
    g.glow(star[0], star[1], 70 * k, 70 * k, 0.4, 2.2);
    g.each(star[0] - 46 * k, star[1] - 46 * k, star[0] + 46 * k, star[1] + 46 * k, (x, y, old) => {
      const [dx, dy] = [Math.abs(x - star[0]), Math.abs(y - star[1])];
      return Math.max(old, clamp(1.3 - dx / (44 * k)) * bell(dy, 0.5 + 1.6 * k * clamp(1 - dx / (30 * k))), clamp(1.3 - dy / (44 * k)) * bell(dx, 0.5 + 1.6 * k * clamp(1 - dy / (30 * k))));
    });
    // The mountain: ridges folding down from its peaks, lit from the left.
    const ridge = (x, y) => {
      let h = -1e4;
      for (const [px, py, s] of peaks) {
        const fall = Math.abs(x - px) * s + 9 * k * (noise(x / (17 * k), py, 12) - 0.5) + 4 * k * (noise(x / (5 * k), py, 13) - 0.5);
        const top = py + fall;
        if (y < top) continue;
        const spine = px + (y - py) * 0.3 * Math.sin((y - py) / (34 * k)) * 0.5;
        h = Math.max(h, 60 * k - 0.55 * Math.abs(x - spine) + 16 * k * noise(x / (15 * k), y / (26 * k), 14) + 6 * k * noise(x / (5 * k), y / (8 * k), 15) - py * 0.1);
      }
      return h === -1e4 ? NaN : h;
    };
    g.relief(0, Math.min(...peaks.map((p) => p[1])) - 12 * k, W, sky + 2, ridge, (a, b, c, shade, x, y) => (0.04 + 0.85 * shade * Math.max(0, -a * 0.75 - b * 0.35 + c * 0.35)) * edge(x) * mix(1, 0.35, smooth(sky - 50 * k, sky, y)));
    // The sand, rippled, with the prints pressed into it. far is 0 at the horizon and 1 at the front.
    const far = (y) => (y - sky) / (H - sky);
    const prints = steps.map(([x, y, turn], i) => ({ x, y, left: i % 2, s: (10 + 40 * far(y)) * k, c: Math.cos(turn), d: Math.sin(turn) }));
    const pressed = new Float32Array(W * H);
    g.relief(0, sky, W, H, (x, y) => {
      const f = far(y);
      const scale = 0.12 + 0.9 * f;
      let h = 3.2 * scale * k * Math.sin((y - sky) / (1.5 + 7.5 * f * k) + 2.4 * noise(x / (60 * scale), y / (26 * scale), 17) * 2) + 1.3 * noise(x / 2.5, y / 2, 18);
      for (const p of prints) {
        const [dx, dy] = [(x - p.x) / p.s, (y - p.y) / (p.s * 0.8)];
        if (Math.abs(dx) > 1.4 || Math.abs(dy) > 1.5) continue;
        const [fx, fy] = [dx * p.c + dy * p.d, -dx * p.d + dy * p.c];
        const d = foot(fx, -fy, p.left); // toes toward the pool
        h = mix(h, -0.2 * p.s, smooth(0, 0.5, d));
        if (d > 0.12 && y > sky) pressed[Math.floor(y) * W + Math.floor(x)] = 1;
      }
      return h;
    }, (a, b, c, shade, x, y) => (0.05 + 0.62 * shade * Math.max(0, -a * 0.72 - b * 0.25 + c * 0.5)) * mix(0.5, 1, far(y)) * (pressed[Math.floor(y) * W + Math.floor(x)] ? 0.32 : 1) * edge(x) * smooth(H, H - 26 * k, y), [-0.8, -0.3, 0.42]);
    // The tree.
    const [tx, ty, ts] = tree;
    const branch = (x, y, angle, len, r, depth, seed) => {
      const [x1, y1] = [x + Math.cos(angle) * len, y + Math.sin(angle) * len];
      g.limb([x, y, 0], [x1, y1, (hash(seed, depth, 20) - 0.5) * len * 0.5], r, r * 0.68, 0.75);
      if (depth === 0) {
        for (let i = 0; i < 6; i++) g.limb([x1 + (hash(seed, i, 21) - 0.5) * 20 * ts, y1 + (hash(seed, i, 22) - 0.5) * 14 * ts, 6 * hash(seed, i, 23)], [x1 + (hash(seed, i, 24) - 0.5) * 22 * ts, y1 + (hash(seed, i, 25) - 0.5) * 14 * ts, 4], 4.2 * ts, 3.4 * ts, 0.6 + 0.4 * hash(seed, i, 26));
        return;
      }
      for (const turn of [-0.5, 0.06, 0.52]) branch(x1, y1, angle + turn * (0.8 + 0.5 * hash(seed, depth, 27)), len * 0.72, r * 0.64, depth - 1, seed * 3 + Math.round(turn * 2) + 1);
    };
    branch(tx, ty, -PI / 2 - 0.06, 34 * ts, 5.4 * ts, 3, 3);
    g.limb([tx, ty, 0], [tx - 10 * ts, ty + 5 * ts, 0], 4 * ts, 2 * ts, 0.7);
    g.limb([tx, ty, 0], [tx + 11 * ts, ty + 4 * ts, 0], 4 * ts, 2 * ts, 0.6);
    g.carve(sun(-0.75, -0.5, 0.35, 0.95, 0.06));
    // The icon stands in the sand: a little light behind it, and its shadow away from the sun.
    const [px, py, pw, ph] = panel;
    g.glow(px, py + ph * 0.5, pw * 1.05, ph * 0.85, 0.3, 1.4);
    g.each(px - pw / 2, py + ph - 3, px + pw * 0.95, py + ph + 24 * k, (x, y, old) => {
      const d = (y - py - ph) / (24 * k);
      return x > px - pw / 2 + 30 * k * d && x < px + pw / 2 + 40 * k * (1 - 0.3 * d) ? old * mix(0.12, 1, clamp(d) ** 1.5) : undefined;
    });
  }
  const traceLabel =
    'Trace and image. Under a star, a mountain and a tree, a line of bare footprints crosses the sand: a trace, someone passed. They end at an icon, the face of the Mother of God from the Deesis mosaic in Hagia Sophia: an image, which shows who.';
  function traceDesktop() {
    const g = picture(896, 520);
    const panel = [694, 128, 268, 347];
    trace(g, { sky: 208, star: [150, 56], peaks: [[300, 52, 0.95], [180, 118, 0.7], [448, 112, 0.72], [40, 152, 0.5]], tree: [478, 232, 1.15], k: 1, panel,
      steps: [[50, 400], [92, 452], [166, 394], [206, 446], [280, 392], [320, 442], [394, 392], [434, 440], [504, 396]].map(([x, y]) => [x, y, PI + 1.35]) });
    return svg(896, 604, traceLabel, g.print() + work('theotokos', 0, ...panel) + label(250, 546, 'a trace', ['someone passed here']) + label(694, 546, 'an image', ['this is who:', 'Mary, Mother of God']));
  }
  function tracePhone() {
    const g = picture(350, 520);
    const panel = [246, 226, 186, 241];
    trace(g, { sky: 176, star: [64, 44], peaks: [[150, 46, 1.1], [60, 112, 0.7], [236, 104, 0.8]], tree: [300, 194, 0.86], k: 0.72, panel,
      steps: [[28, 478], [76, 482], [32, 424], [82, 422], [42, 370], [90, 364], [62, 318], [106, 308]].map(([x, y]) => [x, y, PI + 0.3]) });
    return svg(350, 604, traceLabel, g.print() + work('theotokos', 1, ...panel) + label(74, 546, 'a trace', ['someone', 'passed']) + label(246, 546, 'an image', ['this is who:', 'Mary']));
  }

  /* 2. The king, his son and his coin. The King is not drawn: he is the invisible God, and only light stands for him. */
  function light(g, x, y, targets, size) {
    for (const [tx, ty, wide, reach] of targets) {
      const [dx, dy] = [tx - x, ty - y];
      const len = Math.hypot(dx, dy);
      g.each(0, y - 4, g.W, g.H, (a, b, old) => {
        const along = ((a - x) * dx + (b - y) * dy) / len;
        if (along < 0 || along > len * reach) return undefined;
        const off = ((a - x) * dy - (b - y) * dx) / len / (4 + (wide * along) / len);
        if (Math.abs(off) > 1) return undefined;
        const ray = 0.55 + 0.45 * Math.cos(off * 19 + 2 * noise(off * 5, 1, 36));
        return old + 0.3 * (1 - off * off) ** 1.5 * ray * (1 - along / (len * reach)) ** 1.2;
      });
    }
    g.glow(x, y, 120 * size, 60 * size, 0.9, 2);
    g.glow(x, y, 34 * size, 20 * size, 1, 1);
  }
  const kingLabel =
    'The invisible God is shown only as light. It falls on two likenesses of one face. On one side Christ, from the sixth-century icon at Sinai: the Son, the Image, of one nature with the Father. ' +
    'On the other the same Christ struck on a gold coin of Justinian II: it stands for a human being, made to the image, of another nature.';
  function kingDesktop() {
    const g = picture(896, 486);
    light(g, 448, 46, [[232, 262, 210, 1.5], [664, 262, 210, 1.5]], 1);
    g.each(0, 0, 896, 486, (x, y, old) => old * smooth(486, 420, y));
    return svg(896, 572, kingLabel, g.print() + text(448, 2, 'the invisible God', 'scripture', 22) + work('sinai', 0, 232, 52, 340, 423) + work('solidus', 0, 664, 98, 330, 330, 1, false) +
      label(232, 512, 'the Son', ['the Image', 'of one nature with the King']) + label(664, 512, 'a human being', ['to the image', 'the same face, on metal']));
  }
  function kingPhone() {
    const g = picture(350, 690);
    light(g, 175, 48, [[175, 200, 150, 3.6]], 0.8);
    g.each(0, 350, 350, 412, () => 0);
    g.each(0, 412, 350, 690, (x, y, old) => old * 0.9 * smooth(690, 600, y));
    return svg(350, 738, kingLabel, g.print() + text(175, 6, 'the invisible God', 'scripture', 22) + work('sinai', 1, 175, 46, 236, 294) + work('solidus', 1, 175, 424, 216, 216, 1, false) +
      label(175, 370, 'the Son', ['the Image, of one nature']) + label(175, 670, 'a human being', ['to the image', 'the same face, on metal']));
  }

  /* 3. The mind. A single cord, tied so that it makes three loops: one strand, no beginning, each loop running into the others. */
  function knot(g, { cx, cy, s, r }) {
    const at = (t) => [cx + s * (Math.sin(t) + 2 * Math.sin(2 * t)), cy + s * (Math.cos(t) - 2 * Math.cos(2 * t)), -Math.sin(3 * t) * r * 1.5];
    const steps = 300;
    for (let i = 0; i < steps; i++) {
      const [p, q] = [at((i / steps) * 2 * PI), at(((i + 1) / steps) * 2 * PI)];
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      g.limb(p, q, r, r, 1, 0.9, ((i * 2 * PI * 84) / steps) + 0 * len);
    }
  }
  function mind(g, { cx, cy, s, r, top, size }) {
    // Light from above, and the cord turned toward it.
    g.each(0, 0, g.W, g.H, (x, y) => {
      const w = 26 * size + (y - top) * 0.52;
      const off = (x - cx) / w;
      if (y < top || Math.abs(off) > 1) return 0;
      return 0.34 * (1 - off * off) ** 1.6 * (0.6 + 0.4 * Math.cos(off * 24 + 3 * noise(off * 4, 0, 41))) * (1 - smooth(top, g.H, y) * 0.92);
    });
    g.glow(cx, top, 110 * size, 46 * size, 0.9, 1.8);
    knot(g, { cx, cy, s, r });
    g.carve((a, b, c, x, y) => {
      const d = (y - top) / (g.H - top);
      return 0.07 + 0.25 * Math.max(0, -a * 0.6 - b * 0.4 + c * 0.6) + 1.15 * Math.max(0, -b * 0.8 + c * 0.45) * (1.05 - 0.55 * d);
    });
  }
  const mindLabel =
    'One cord tied so that it makes three loops, in light that falls from God above. The loops are memory, understanding and will; the single cord is one mind. Each loop runs into the other two.';
  function mindDesktop() {
    const g = picture(896, 520);
    mind(g, { cx: 448, cy: 286, s: 67, r: 19, top: 26, size: 1 });
    return svg(896, 530, mindLabel, g.print() + text(448, 14, 'GOD', 'ink', 22) + text(448, 276, 'one', 'ink', 22) + text(448, 300, 'mind', 'ink', 22) +
      label(636, 126, 'memory', ['memoria'], 'start') + label(206, 470, 'understanding', ['intelligentia'], 'end') + label(690, 470, 'will, or love', ['voluntas'], 'start') +
      line(560, 119, 626, 119) + dot(560, 119) + line(216, 463, 262, 447) + dot(262, 447) + line(634, 447, 680, 463) + dot(634, 447));
  }
  function mindPhone() {
    const g = picture(350, 400);
    mind(g, { cx: 175, cy: 220, s: 48, r: 13.5, top: 30, size: 0.7 });
    return svg(350, 466, mindLabel, g.print() + text(175, 16, 'GOD', 'ink', 22) + text(175, 214, 'one', 'ink') + text(175, 234, 'mind', 'ink') +
      label(262, 92, 'memory', [], 'start') + label(78, 400, 'under-', [], 'middle') + text(78, 424, 'standing', 'ink', 22) + label(272, 400, 'will,', [], 'middle') + text(272, 424, 'or love', 'ink', 22));
  }

  /* 4. The portrait. One real panel three times: as painted, under soot, and clear again when the one it shows comes back. */
  const portraitLabel =
    'After St Athanasius. One wooden icon three times, the Saviour Not Made by Hands from Novgorod. First clear: the image, created. Then dark under soot: the image, wounded. Then Christ himself comes, from the Deesis mosaic in Hagia Sophia, and the same panel is clear again: the image, restored.';
  function portraitDesktop() {
    const g = picture(896, 320);
    g.glow(566, 150, 190, 180, 0.62, 1.3);
    g.glow(790, 150, 150, 150, 0.3, 1.4);
    g.each(0, 0, 896, 320, (x, y, old) => old * smooth(0, 16, y) * smooth(320, 296, y) * smooth(896, 880, x));
    return svg(896, 374, portraitLabel, g.print() + work('panel', 0, 103, 38, 206, 224) + work('dark', 0, 327, 38, 206, 224) + work('deesis', 0, 558, 13, 226, 274) + work('panel', 0, 790, 38, 206, 224) +
      label(103, 322, 'Imago', ['created']) + label(327, 322, 'Obscuratio', ['wounded']) + label(558, 322, 'the Image', ['comes himself']) + label(790, 322, 'Renovatio', ['on the same wood']));
  }
  function portraitPhone() {
    const g = picture(350, 540);
    g.glow(84, 400, 130, 140, 0.62, 1.3);
    g.glow(266, 400, 110, 120, 0.3, 1.4);
    g.each(0, 260, 350, 540, (x, y, old) => old * smooth(276, 296, y) * smooth(0, 6, x) * smooth(350, 342, x));
    return svg(350, 592, portraitLabel, g.print() + work('panel', 1, 84, 0, 164, 179) + work('dark', 1, 266, 0, 164, 179) + work('deesis', 1, 84, 300, 164, 199) + work('panel', 1, 266, 310, 164, 179) +
      label(84, 212, 'Imago', ['created']) + label(266, 212, 'Obscuratio', ['wounded']) + label(84, 532, 'the Image', ['comes himself']) + label(266, 532, 'Renovatio', ['on the same', 'wood']));
  }

  /* 5. Nature, grace, glory. One face, the same file three times: by starlight, at dawn, in full day. */
  function sky(g, x0, y0, x1, y1, day, cx, cy) {
    const [w, h] = [x1 - x0, y1 - y0];
    const fade = (x, y) => smooth(x0, x0 + 14, x) * smooth(x1, x1 - 14, x) * smooth(y0, y0 + 14, y) * smooth(y1, y1 - 14, y);
    if (day === 0) stars(g, x0, y0, x1, y1, Math.round((w * h) / 480), 8, fade);
    if (day === 1) g.each(x0, y0, x1, y1, (x, y) => (0.03 + 0.42 * smooth(y0 + h * 0.1, y1, y) ** 1.6) * (0.85 + 0.3 * noise(x / 40, y / 7, 62)) * fade(x, y));
    if (day === 2) g.each(x0, y0, x1, y1, (x, y) => (0.42 + 0.34 * Math.cos(Math.atan2(y - cy, x - cx) * 40)) * fade(x, y) * 1.1);
  }
  const dawnLabel =
    'One face under three lights: St Ambrose, from the fifth-century mosaic in Milan. Under the stars it is all there but hard to see: nature, in everyone. At dawn it is clearer: grace, in the just. In full day nothing is hidden: glory, in the blessed.';
  const LIGHTS = [0.27, 0.55, 1];
  function dawnDesktop() {
    const g = picture(896, 380);
    const at = [149, 448, 747];
    at.forEach((x, i) => sky(g, x - 149, 0, x + 149, 380, i, x, 190));
    return svg(896, 440, dawnLabel, g.print() + at.map((x, i) => work('ambrose', 0, x, 34, 272, 311, LIGHTS[i])).join('') +
      label(149, 402, 'nature', ['in everyone']) + label(448, 402, 'grace', ['in the just']) + label(747, 402, 'glory', ['in the blessed']));
  }
  function dawnPhone() {
    const g = picture(350, 744);
    const at = [0, 248, 496];
    at.forEach((y, i) => sky(g, 0, y, 226, y + 248, i, 113, y + 124));
    const names = [['nature', ['in everyone']], ['grace', ['in the just']], ['glory', ['in the', 'blessed']]];
    return svg(350, 744, dawnLabel, g.print() + at.map((y, i) => work('ambrose', 1, 113, y + 15, 190, 217, LIGHTS[i]) + label(236, y + 116, ...names[i], 'start')).join(''));
  }

  /* 6. The price. A balance: coins and the whole world in one pan, one child in the other, and the child's pan is down. */
  function globe(g, cx, cy, R) {
    g.relief(cx - R - 1, cy - R - 1, cx + R + 1, cy + R + 1, (x, y) => {
      const [dx, dy] = [(x - cx) / R, (y - cy) / R];
      const q = 1 - dx * dx - dy * dy;
      if (q <= 0) return NaN;
      const z = Math.sqrt(q);
      const [lat, lon] = [Math.asin(dy * 0.94 - z * 0.34), Math.atan2(dx, z * 0.94 + dy * 0.34)];
      const land = noise(lon * 1.7 + 7.3, lat * 2 + 3.2, 71) * 0.65 + noise(lon * 4.5 + 2, lat * 5, 72) * 0.35;
      return z * R + (land > 0.52 ? R * 0.05 * smooth(0.52, 0.56, land) + R * 0.03 * noise(lon * 13, lat * 13, 73) : 0);
    }, (a, b, c, shade, x, y) => {
      const [dx, dy] = [(x - cx) / R, (y - cy) / R];
      const z = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy));
      const [lat, lon] = [Math.asin(Math.max(-1, Math.min(1, dy * 0.94 - z * 0.34))), Math.atan2(dx, z * 0.94 + dy * 0.34)];
      const land = noise(lon * 1.7 + 7.3, lat * 2 + 3.2, 71) * 0.65 + noise(lon * 4.5 + 2, lat * 5, 72) * 0.35;
      return (0.06 + 0.95 * shade * Math.max(0, -a * 0.58 - b * 0.55 + c * 0.45)) * (land > 0.52 ? 1 : 0.5);
    });
  }
  function bowl(g, cx, y, w, d) {
    g.relief(cx - w - 2, y - 7, cx + w + 2, y + d + 2, (x, yy) => {
      const u = (x - cx) / w;
      if (Math.abs(u) > 1) return NaN;
      const low = y + d * Math.sqrt(1 - u * u) ** 0.9;
      const front = y + 5 * Math.sqrt(1 - u * u);
      if (yy < front || yy > low) return NaN;
      const t = (yy - y) / d;
      return 0.5 * w * Math.sqrt(clamp(1 - u * u - t * t * 0.9)) + (yy < front + 4 ? 4 : 0) + 1.2 * Math.cos(Math.asin(u) * 34) * smooth(0.15, 0.4, t);
    }, (a, b, c, shade) => 0.05 + 0.85 * shade * Math.max(0, -a * 0.6 - b * 0.35 + c * 0.55));
  }
  function balance(g, { cx, top, arm, tilt, drop, pan, deep, base, r, k, load }) {
    const ends = [-1, 1].map((s) => [cx + s * arm * Math.cos(tilt), top + s * arm * Math.sin(tilt)]);
    const pans = ends.map(([x, y]) => [x, y + drop]);
    // The far chains, the loads, the pans, then the near chains.
    const chain = (x0, y0, x1, y1, m) => {
      const count = Math.round(Math.hypot(x1 - x0, y1 - y0) / (5.5 * k));
      for (let i = 0; i < count; i++) {
        const [p, q] = [[i / count, 0], [(i + 0.72) / count, 0]].map(([t]) => [mix(x0, x1, t), mix(y0, y1, t), i % 2 ? 0 : 1]);
        g.limb(p, q, (i % 2 ? 1.5 : 2.3) * k, (i % 2 ? 1.5 : 2.3) * k, m);
      }
    };
    const stone = sun(-0.6, -0.55, 0.5, 0.95, 0.08);
    ends.forEach(([x, y], i) => { chain(x, y, pans[i][0], pans[i][1] - 4, 0.45); if (i) for (const s of [-1, 1]) chain(x, y, pans[i][0] + s * (pan - 3), pans[i][1] + 2, 1); });
    g.carve(stone);
    load(pans);
    pans.forEach(([x, y]) => bowl(g, x, y, pan, deep));
    for (const s of [-1, 1]) chain(...ends[0], pans[0][0] + s * (pan - 3), pans[0][1] + 2, 1);
    g.carve(stone);
    // The post on its steps, and the beam.
    g.limb([cx, top, 0], [cx, base - 26 * k, 0], r, r * 1.25, 0.9, 0.7);
    for (const [h, w] of [[22, 2.6], [12, 4], [2, 5.6]]) g.limb([cx - w * r, base - h * k, 2], [cx + w * r, base - h * k, 2], 5 * k, 5 * k, 0.85);
    for (const h of [0.12, 0.5]) g.limb([cx - r * 0.7, mix(top, base, h), 6], [cx + r * 0.7, mix(top, base, h), 6], r * 0.9, r * 0.9, 0.95);
    g.limb([cx, top, 9], ends[0].concat(4), r * 0.95, r * 0.5, 1);
    g.limb([cx, top, 9], ends[1].concat(4), r * 0.95, r * 0.5, 1);
    for (const e of ends) g.limb(e.concat(8), e.concat(8), r * 0.78, r * 0.78, 1);
    g.limb([cx, top, 16], [cx, top + 1, 16], r * 1.7, r * 1.7, 1);
    g.limb([cx, top - r * 2, 8], [cx, top - r * 4.2, 8], r * 0.7, r * 0.12, 1);
    g.carve(stone);
    return pans;
  }
  // A heap of coins: flat discs, tipped a little each way.
  function heap(g, cx, y, w, count, s) {
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / 9);
      const x = cx + (((i % 9) / 8) * 2 - 1) * w * (1 - row * 0.16) + (hash(i, 1, 81) - 0.5) * 8 * s;
      const yy = y - row * 4.5 * s - 3 * s * hash(i, 2, 81);
      const t = (hash(i, 3, 81) - 0.5) * 0.9;
      const R = 9 * s;
      g.relief(x - R - 1, yy - R - 1, x + R + 1, yy + R + 1, (a, b) => {
        const [dx, dy] = [a - x, b - yy];
        const [p, q] = [dx * Math.cos(t) + dy * Math.sin(t), (-dx * Math.sin(t) + dy * Math.cos(t)) / 0.42];
        const d = Math.hypot(p, q);
        const e = Math.hypot(p, q - 5 * s);
        return d < R ? 6 + (d > R * 0.78 ? 1.6 : 0) + (d < R * 0.4 ? 1 : 0) : e < R ? 2 : NaN;
      }, (a, b, c, shade, px, py) => (Math.hypot((px - x) * Math.cos(t) + (py - yy) * Math.sin(t), (-(px - x) * Math.sin(t) + (py - yy) * Math.cos(t)) / 0.42) < R ? 0.12 + 0.72 * shade * Math.max(0, -a * 0.6 - b * 0.55 + c * 0.6) : 0.14));
    }
  }
  // The child's icon stands in the pan: behind its front edge, before its chains.
  function price(g, { pan, deep, w, h, phone }, opts) {
    const [, [x, y]] = balance(g, { pan, deep, ...opts });
    const edge = picture(g.W, g.H);
    bowl(edge, x, y, pan, deep);
    return g.print() + work('kyrikos', phone, x, y + 8 - h, w, h) + edge.print(true);
  }
  const priceLabel =
    'A stone balance. In the pan on the left, high in the air, are a heap of coins and the whole world. In the pan on the right, weighed down, stands one child: St Kyrikos, a martyr at three years old, from a Cretan icon. What shall a man give in exchange for his soul? Mark 8:37.';
  function priceDesktop() {
    const g = picture(896, 552);
    g.glow(701, 330, 230, 220, 0.24, 1.4);
    const art = price(g, { pan: 116, deep: 46, w: 196, h: 262, phone: 0 }, { cx: 448, top: 84, arm: 262, tilt: 0.26, drop: 292, base: 542, r: 10, k: 1.1, load: ([a]) => {
      globe(g, a[0] + 8, a[1] - 62, 66);
      heap(g, a[0], a[1] + 2, 92, 26, 1.45);
    } });
    return svg(896, 622, priceLabel, art + label(196, 392, 'every coin', ['and the whole world']) + label(701, 524, 'one child', ['Kyrikos, aged three']) +
      lines(448, 592, ['what shall a man give in exchange for his soul?', 'Mark 8:37'], 'scripture', 'middle', 16.5, 23));
  }
  function pricePhone() {
    const g = picture(350, 424);
    g.glow(271, 210, 120, 130, 0.24, 1.4);
    const art = price(g, { pan: 74, deep: 30, w: 128, h: 171, phone: 1 }, { cx: 175, top: 56, arm: 101, tilt: 0.3, drop: 196, base: 416, r: 6, k: 0.75, load: ([a]) => {
      globe(g, a[0] + 3, a[1] - 38, 39);
      heap(g, a[0], a[1] + 1, 54, 24, 0.84);
    } });
    return svg(350, 500, priceLabel, art + text(78, 276, 'every coin', 'ink') + lines(78, 297, ['and the', 'whole world'], 'ink-dim') + text(268, 340, 'one child', 'ink') + lines(268, 361, ['Kyrikos,', 'aged three'], 'ink-dim') +
      lines(175, 450, ['what shall a man give', 'in exchange for his soul?', 'Mark 8:37'], 'scripture', 'middle', 16.5, 22));
  }

  // Drawn when the page asks, once.
  const lazy = (phone, desktop) => { let [p, d] = []; return { get phone() { return (p ??= phone()); }, get desktop() { return (d ??= desktop()); } }; };
  window.DIAGRAMS['imago-dei/trace'] = lazy(tracePhone, traceDesktop);
  window.DIAGRAMS['imago-dei/mind'] = lazy(mindPhone, mindDesktop);
  window.DIAGRAMS['imago-dei/king'] = lazy(kingPhone, kingDesktop);
  window.DIAGRAMS['imago-dei/portrait'] = lazy(portraitPhone, portraitDesktop);
  window.DIAGRAMS['imago-dei/light'] = lazy(dawnPhone, dawnDesktop);
  window.DIAGRAMS['imago-dei/price'] = lazy(pricePhone, priceDesktop);
})();
