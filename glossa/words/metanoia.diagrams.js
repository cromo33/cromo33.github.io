// window.DIAGRAMS['metanoia/<id>'] = { phone: '<svg>', desktop: '<svg>' }
// Drawn 1:1 with the page: 350 wide on a phone, 896 on desktop. No ids, so both can sit in the DOM.
// Each picture is carved as a height map, lit, then Bayer dithered like the entry images. Words are SVG text on clear ground.
// Every person is a real mosaic or fresco (see WORKS), cropped and toned from a photograph, never drawn. Code draws only ground, trees, water, light and objects.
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
    const i = Math.floor(x);
    const j = Math.floor(y);
    let f = x - i;
    let g = y - j;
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
        const gx = (at(j * w + i + 1) - at(j * w + i - 1)) / 2;
        const gy = (at((j + 1) * w + i) - at((j - 1) * w + i)) / 2;
        const d = Math.sqrt(gx * gx + gy * gy + 1);
        // Walk toward the light; anything taller on the way throws a shadow.
        let shade = 1;
        for (let s = 2; s < 46; s += 2) {
          const a = Math.round(i + sx * s);
          const b = Math.round(j + sy * s);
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


  /* The works, two dots a pixel so that small faces survive. */
  const WORKS = {
    ambrose: ['assets/images/metanoia-ambrose.png', 'assets/images/metanoia-ambrose-phone.png'],
    denial: ['assets/images/metanoia-denial.png', 'assets/images/metanoia-denial.png'],
    weeping: ['assets/images/metanoia-weeping.png', 'assets/images/metanoia-weeping-phone.png'],
    shore: ['assets/images/metanoia-shore.png', 'assets/images/metanoia-shore-phone.png'],
    anastasis: ['assets/images/metanoia-anastasis.png', 'assets/images/metanoia-anastasis-phone.png'],
  };
  // A work centred on cx with its top at y.
  const work = (name, phone, cx, y, w, h) => {
    const at = `x="${n(cx - w / 2)}" y="${n(y)}" width="${w}" height="${h}"`;
    return `<rect ${at} style="fill:var(--bg)"/><image ${at} href="${WORKS[name][phone]}" preserveAspectRatio="none"/>`;
  };

  const stars = (g, x0, y0, x1, y1, count, seed, fade = () => 1) => {
    for (let i = 0; i < count; i++) {
      const [x, y, p] = [mix(x0, x1, hash(i, seed, 1)), mix(y0, y1, hash(i, seed, 2)), hash(i, seed, 3)];
      const o = (0.35 + 0.65 * p) * fade(x, y);
      const s = p > 0.93 ? 2 : 1;
      g.each(x, y, x + s, y + s, (a, b, old) => Math.max(old, o));
    }
  };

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
  // A smooth line through points, as [x, y, angle, t] about every `step` pixels.
  function through(points, step = 2) {
    const p = [points[0], ...points, points.at(-1)];
    const raw = [];
    for (let i = 1; i < p.length - 2; i++) for (let k = 0; k < 60; k++) {
      const t = k / 60;
      raw.push([0, 1].map((c) => 0.5 * (2 * p[i][c] + (p[i + 1][c] - p[i - 1][c]) * t + (2 * p[i - 1][c] - 5 * p[i][c] + 4 * p[i + 1][c] - p[i + 2][c]) * t * t + (3 * p[i][c] - p[i - 1][c] - 3 * p[i + 1][c] + p[i + 2][c]) * t ** 3)));
    }
    raw.push(points.at(-1));
    const out = [[...raw[0], 0]];
    let run = 0;
    for (let i = 1; i < raw.length; i++) {
      run += Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]);
      if (run >= step) { out.push([...raw[i], Math.atan2(raw[i][1] - out.at(-1)[1], raw[i][0] - out.at(-1)[0])]); run = 0; }
    }
    out[0][2] = out[1][2];
    return out.map((q, i) => [...q, i / (out.length - 1)]);
  }
  // For every pixel near the line: its distance, which side it is on, and how far along it lies.
  function field(W, H, pts, reach) {
    const [d, t] = [new Float32Array(W * H).fill(1e4), new Float32Array(W * H)];
    for (let i = 0; i < pts.length - 1; i += 4) {
      const [p, q] = [pts[i], pts[Math.min(i + 4, pts.length - 1)]];
      const [ex, ey] = [q[0] - p[0], q[1] - p[1]];
      const len2 = ex * ex + ey * ey + 1e-6;
      for (let y = Math.max(0, Math.floor(Math.min(p[1], q[1]) - reach)); y < Math.min(H, Math.max(p[1], q[1]) + reach); y++) for (let x = Math.max(0, Math.floor(Math.min(p[0], q[0]) - reach)); x < Math.min(W, Math.max(p[0], q[0]) + reach); x++) {
        const dx = x + 0.5 - p[0];
        const dy = y + 0.5 - p[1];
        const u = Math.max(0, Math.min(1, (dx * ex + dy * ey) / len2));
        const rx = dx - ex * u;
        const ry = dy - ey * u;
        const r = Math.sqrt(rx * rx + ry * ry);
        const k = y * W + x;
        if (r < Math.abs(d[k])) { d[k] = dy * ex - dx * ey < 0 ? -r : r; t[k] = mix(p[3], q[3], u); }
      }
    }
    const at = (x, y) => Math.max(0, Math.min(H - 1, Math.floor(y))) * W + Math.max(0, Math.min(W - 1, Math.floor(x)));
    return { d: (x, y) => d[at(x, y)], t: (x, y) => t[at(x, y)] };
  }
  // Let the picture fade out under a label.
  const clear = (g, x0, y0, x1, y1, m = 14) => g.each(x0 - m, y0 - m, x1 + m, y1 + m, (x, y, old) => old * (1 - smooth(-m, 0, Math.min(x - x0, x1 - x, y - y0, y1 - y))));
  const edges = (W, H, m) => (x, y) => smooth(0, m, x) * smooth(W, W - m, x) * smooth(0, m, y) * smooth(H, H - m, y);

  /* 1. The compass. Nothing on it is broken. The needle has swung round from the dark to the light that draws it. */
  function compass(g, { cx, cy, R, top, away }) {
    const turn = (x, y, a) => [(x - cx) * Math.sin(a) - (y - cy) * Math.cos(a), (x - cx) * Math.cos(a) + (y - cy) * Math.sin(a)]; // along, across
    // The light, and the line of it that reaches the needle.
    g.glow(cx, top, R * 0.95, R * 0.5, 0.75, 2.2);
    g.glow(cx, top, R * 0.17, R * 0.17, 1, 1);
    const star = (x, y) => {
      const r = Math.hypot(x - cx, y - cy);
      const a = Math.atan2(x - cx, cy - y);
      let h = 0;
      for (const [count, off, len, wide] of [[4, PI / 4, 0.34, 0.07], [4, 0, 0.5, 0.1]]) {
        const u = a - off - Math.round((a - off) / ((2 * PI) / count)) * ((2 * PI) / count);
        const [along, across] = [r * Math.cos(u), r * Math.sin(u)];
        const w = wide * R * (1 - along / (len * R));
        if (along > 0 && Math.abs(across) < w) h = Math.max(h, (w - Math.abs(across)) * 0.3 + 0.6);
      }
      return h;
    };
    g.relief(cx - R - 2, cy - R - 2, cx + R + 2, cy + R + 2, (x, y) => {
      const r = Math.hypot(x - cx, y - cy);
      if (r > R) return NaN;
      const a = Math.atan2(y - cy, x - cx);
      if (r > R * 0.87) {
        const u = (r - R * 0.935) / (R * 0.065);
        const near = (count) => Math.abs(a - Math.round(a / ((2 * PI) / count)) * ((2 * PI) / count)) * r;
        const cut = Math.abs(u) < 0.62 && (near(8) < 2.2 || (Math.abs(u) < 0.42 && near(72) < 0.9)) ? 3 : 0;
        return 12 + Math.sqrt(Math.max(0, 1 - u * u)) * R * 0.065 - cut;
      }
      const groove = [0.8, 0.77, 0.56].some((k) => Math.abs(r - R * k) < 0.9) ? 1.6 : 0;
      return star(x, y) - groove + 0.5 * noise(x / 3, y / 3, 101);
    }, (a, b, c, shade, x, y) => (0.05 + 0.72 * shade * Math.max(0, -a * 0.28 - b * 0.72 + c * 0.42)) * mix(1, 0.42, smooth(cy - R, cy + R, y)), [-0.2, -0.8, 0.7]);
    g.each(cx - R, top, cx + R, cy, (x, y, old) => {
      const w = 5 + (y - top) * 0.1;
      const off = (x - cx) / w;
      return Math.abs(off) > 1 ? undefined : old + 0.42 * (1 - off * off) ** 1.5 * mix(1, 0.25, smooth(top, cy, y));
    });
    const needle = (angle, alpha) => {
      const [L, w] = [R * 0.74, R * 0.072];
      const half = (x, y) => { const [u, v] = turn(x, y, angle); return [u, v, w * (1 - Math.abs(u) / L)]; };
      g.relief(cx - L, cy - L, cx + L, cy + L, (x, y) => {
        const [, v, h] = half(x, y);
        return Math.abs(v) < h ? 16 + (h - Math.abs(v)) * 0.9 : NaN;
      }, (a, b, c, shade, x, y, old) => {
        const [u] = half(x, y);
        const tone = (0.3 + 0.95 * Math.max(0, -a * 0.5 - b * 0.35 + c * 0.55)) * (u > 0 ? (angle === away ? 0.8 : 1.25) : 0.3);
        return mix(old * (1 - 0.5 * alpha), tone, alpha);
      });
    };
    for (let i = 1; i < 7; i++) needle(away * (1 - i / 7), 0.07 + 0.025 * i);
    needle(away, 0.62);
    // The shadow of the needle, then the needle and its cap.
    g.each(cx - R * 0.2, cy - R * 0.8, cx + R * 0.2, cy + R * 0.8, (x, y, old) => { const w = R * 0.1 * (1 - Math.abs(y - cy - 3) / (R * 0.76)); return Math.abs(x - cx - 4) < w ? old * 0.35 : undefined; });
    needle(0, 1);
    g.limb([cx, cy, 20], [cx, cy, 20], R * 0.062, R * 0.062, 1);
    g.carve(sun(-0.3, -0.7, 0.5, 0.95, 0.1));
  }
  const compassLabel =
    'A compass, whole and unbroken. A faint needle points down into the dark: turned away. Traces of it swing round to a bright needle that points up to a single light: turned back. A line of light runs down from that light to the needle, so the pull comes from the light. Convert me, and I shall be converted. Jeremias 31:18.';
  function compassDesktop() {
    const g = picture(896, 560);
    compass(g, { cx: 448, cy: 334, R: 212, top: 46, away: -2.4 });
    return svg(896, 618, compassLabel, g.print() + text(292, 522, 'turned away', 'ink-dim', 22, 'end') + text(524, 54, 'turned back', 'ink', 22, 'start') +
      lines(448, 590, ['Convert me, and I shall be converted', 'Jeremias 31:18'], 'scripture', 'middle', 16.5, 23));
  }
  function compassPhone() {
    const g = picture(350, 420);
    compass(g, { cx: 175, cy: 238, R: 158, top: 32, away: -2.4 });
    return svg(350, 516, compassLabel, g.print() + text(4, 428, 'turned away', 'ink-dim', 16.5, 'start') + text(226, 32, 'turned back', 'ink', 16.5, 'start') +
      lines(175, 464, ['Convert me, and I shall', 'be converted', 'Jeremias 31:18'], 'scripture', 'middle', 16.5, 22));
  }

  /* 2. Two paths. A field: one track worn deep by years of walking, and one that is only footprints yet, with light under it from the first step. */
  function house(g, x, y, s) {
    g.glow(x, y - 20 * s, 190 * s, 130 * s, 0.5, 1.8);
    const [w, h, roof] = [46 * s, 46 * s, 40 * s];
    g.relief(x - w - 9 * s, y - h - roof, x + w + 9 * s, y, (a, b) => {
      const [dx, up] = [Math.abs(a - x), y - b];
      const slope = h + roof * (1 - dx / (w + 9 * s));
      if (up > slope || (up < h && dx > w)) return NaN;
      if (up > slope - 7 * s) return 14 + 2 * Math.cos((a - x) * 0.9);
      const row = Math.floor(up / (7 * s));
      const joint = (up % (7 * s)) < 1 || ((a + row * 6.5 * s) % (13 * s) + 13 * s) % (13 * s) < 1;
      return 8 - (joint ? 1.6 : 0) + 1.2 * noise(a / 3, b / 3, 120);
    }, (a, b, c, shade) => 0.1 + 0.6 * shade * Math.max(0, -a * 0.5 - b * 0.45 + c * 0.5));
    // Door and window, open and lit.
    g.each(x - w, y - h - roof, x + w, y, (a, b, old) => {
      const [dx, up] = [a - x, y - b];
      const door = Math.abs(dx) < 10 * s && up < 22 * s + Math.sqrt(Math.max(0, 100 * s * s - dx * dx));
      const win = Math.abs(Math.abs(dx) - 29 * s) < 6 * s && up > 15 * s && up < 30 * s && Math.abs(Math.abs(dx) - 29 * s) > 0.8 && Math.abs(up - 22 * s) > 0.8;
      const loft = Math.hypot(dx, up - h - 13 * s) < 5.5 * s;
      return door || win || loft ? 1 : old;
    });
  }
  function gate(g, x, y, s) {
    const wood = sun(-0.6, -0.5, 0.5, 0.85, 0.08);
    for (const k of [-1, 1]) {
      for (let i = 1; i < 6; i++) {
        const [a, b] = [x + k * (34 + 17 * (i - 1)) * s, x + k * (34 + 17 * i) * s];
        for (const up of [10, 22]) g.limb([a, y - up * s, 0], [b, y - up * s - 1, 0], 2 * s, 2 * s, 0.62 - i * 0.07);
        g.limb([b, y, 2], [b, y - 29 * s, 2], 2.4 * s, 2.2 * s, 0.7 - i * 0.08);
      }
      g.limb([x + k * 34 * s, y + 3 * s, 4], [x + k * 34 * s, y - 50 * s, 4], 6 * s, 5.4 * s, 1);
      g.limb([x + k * 34 * s, y - 54 * s, 6], [x + k * 34 * s, y - 56 * s, 6], 7.6 * s, 6 * s, 1);
    }
    g.carve(wood);
  }
  function paths(g, { old, fresh, home, door, k }) {
    const { W, H } = g;
    const [a, b] = [through(old), through(fresh)];
    const [A, B] = [field(W, H, a, 80 * k), field(W, H, b, 80 * k)];
    const fade = edges(W, H, 26 * k);
    const near = (y) => mix(0.62, 1, y / H);
    // Single footprints along the new line, left and right, closer and firmer as they go on.
    const steps = [];
    for (let i = 4, left = 0; i < b.length; left = 1 - left) {
      const [x, y, angle, t] = b[i];
      const s = 15 * k * near(y);
      const side = (left ? -1 : 1) * 8.5 * k * near(y);
      steps.push({ x: x - Math.sin(angle) * side, y: y + Math.cos(angle) * side, s, c: Math.cos(angle + PI / 2), d: Math.sin(angle + PI / 2), left, t });
      i += Math.max(4, Math.round((mix(29, 15, t) * k * near(y)) / 2));
    }
    // What each pixel is: worn earth, firm new path, pressed foot.
    const [worn, firm, pressed] = [0, 0, 0].map(() => new Float32Array(W * H));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const [o, f] = [Math.abs(A.d(x, y)), Math.abs(B.d(x, y))];
      if (o < 50 * k) {
        const w = 25 * k * near(y) * (0.94 + 0.2 * noise(x / (13 * k), y / (13 * k), 113));
        const back = smooth(0.98, 0.86, noise(x / (8 * k), y / (10 * k), 114) + 0.3 * smooth(0.15, 1, o / w)); // grass starting to close over it
        worn[i] = smooth(w, w * 0.7, o) * mix(0.15, 1, back);
      }
      if (f < 30 * k) firm[i] = smooth(0.42, 0.95, B.t(x, y)) * smooth(15 * k * near(y), 8 * k * near(y), f + 5 * k * noise(x / 6, y / 6, 115) * (1 - B.t(x, y)));
    }
    for (const p of steps) for (let y = Math.max(0, Math.floor(p.y - p.s * 1.3)); y < Math.min(H, p.y + p.s * 1.3); y++) for (let x = Math.max(0, Math.floor(p.x - p.s * 1.3)); x < Math.min(W, p.x + p.s * 1.3); x++) {
      const [dx, dy] = [(x + 0.5 - p.x) / p.s, (y + 0.5 - p.y) / p.s];
      pressed[y * W + x] = Math.max(pressed[y * W + x], foot(dx * p.c + dy * p.d, -dx * p.d + dy * p.c, p.left));
    }
    const at = (x, y) => Math.max(0, Math.min(H - 1, Math.floor(y))) * W + Math.max(0, Math.min(W - 1, Math.floor(x)));
    g.relief(0, 0, W, H, (x, y) => {
      const i = at(x, y);
      let h = 9 * noise(x / (70 * k), y / (50 * k), 112);
      if (worn[i] < 1) h += (1 - worn[i]) * (5 * noise(x / (2 * k), y / (5 * k), 110) + 3 * noise(x / (5 * k), y / (9 * k), 111));
      if (worn[i]) h -= worn[i] * k * (4 + 5 * bell(Math.abs(A.d(x, y)) - 10 * k * near(y), 3.4 * k) - 1.6 * noise(x / 4, y / 4, 116));
      if (firm[i]) h = mix(h, 7, firm[i] * 0.9);
      return pressed[i] ? mix(h, -4 * k, smooth(0, 0.5, pressed[i])) : h;
    }, (p, q, c, shade, x, y) => {
      const lit = shade * Math.max(0, -p * 0.6 - q * 0.5 + c * 0.45);
      const i = at(x, y);
      const t = A.t(x, y);
      const close = clamp(1 - Math.hypot(x - home[0], (y - home[1]) * 1.2) / (W * 0.62));
      const night = mix(0.42, 0.9, smooth(0, 0.5, y / H)) * (0.55 + 0.7 * close);
      // Bare earth near the gate; the further the old track goes, the darker.
      let v = (0.02 + 0.4 * lit) * night * mix(1, 2.3 - 2.2 * smooth(0.35, 1, t), worn[i]);
      v *= 1 - 0.85 * smooth(0.5, 1, t) * smooth(78 * k, 20 * k, Math.abs(A.d(x, y)));
      // Light lies under the new path from its first step.
      v += (0.13 + 0.16 * B.t(x, y)) * bell(B.d(x, y), 15 * k * near(y)) * (0.65 + 0.7 * lit);
      return (v + 0.25 * firm[i] + 0.8 * smooth(0.05, 0.5, pressed[i])) * fade(x, y);
    }, [-0.7, -0.5, 0.5]);
    house(g, home[0], home[1], home[2]);
    gate(g, door[0], door[1], door[2]);
  }
  const pathsLabel =
    'A field from above with one gate at the bottom. From the gate a deep worn track curves away into the dark, with grass beginning to close over it: old habit. A line of single footprints leaves it, with light under every step, and grows into a firm path that reaches a lit house: new habit.';
  function pathsDesktop() {
    const g = picture(896, 540);
    paths(g, { old: [[404, 528], [396, 470], [338, 404], [236, 352], [168, 280], [172, 196], [120, 118], [30, 66]], fresh: [[392, 458], [452, 408], [540, 384], [612, 330], [640, 258], [706, 208], [740, 158]], home: [744, 152, 1.15], door: [404, 524, 1.15], k: 1.15 });
    return svg(896, 596, pathsLabel, g.print() + text(180, 572, 'old habit', 'ink-dim', 22) + text(700, 566, 'new habit', 'ink', 22) + text(700, 591, 'grace under every step', 'ink-dim'));
  }
  function pathsPhone() {
    const g = picture(350, 520);
    paths(g, { old: [[150, 512], [146, 462], [104, 410], [54, 344], [62, 262], [40, 180], [6, 120]], fresh: [[142, 452], [196, 408], [246, 362], [236, 292], [206, 230], [244, 172], [262, 128]], home: [264, 122, 0.95], door: [150, 508, 0.9], k: 0.92 });
    return svg(350, 602, pathsLabel, g.print() + text(66, 550, 'old', 'ink-dim', 22) + text(66, 574, 'habit', 'ink-dim', 22) + text(236, 550, 'new habit', 'ink', 22) + text(236, 574, 'grace under', 'ink-dim') + text(236, 594, 'every step', 'ink-dim'));
  }


  /* 3. The tree, cut through the ground. Water, root, trunk, fruit: the life goes one way only. */
  function tree(g, { x0, ground, pool, k, limbs, roots, fruits, cut, open }) {
    const { W, H } = g;
    const fade = edges(W, H, 24 * k);
    // The soil in section: packed earth, stones, and the lip of grass.
    const lip = (x) => ground + 5 * k * noise(x / (40 * k), 1, 130) + 2 * k * noise(x / (6 * k), 2, 131);
    const shore = (x) => pool + 9 * k * noise(x / (46 * k), 3, 132) + 3 * k * noise(x / (9 * k), 4, 133);
    g.relief(0, ground - 2, W, H, (x, y) => {
      if (y < lip(x) || y > shore(x)) return NaN;
      const stone = noise(x / (17 * k), y / (12 * k), 134);
      return 7 * k * noise(x / (30 * k), y / (18 * k), 135) + 2.5 * noise(x / 3, y / 2.5, 136) + (stone > 0.72 ? (stone - 0.72) * 42 * k : 0);
    }, (a, b, c, shade, x, y) => (0.03 + 0.34 * shade * Math.max(0, -a * 0.5 - b * 0.6 + c * 0.35)) * mix(1, 0.55, smooth(ground, pool, y)) * smooth(0, 40 * k, x) * smooth(W, W - 40 * k, x));
    for (let i = 0; i < W / (2.4 * k); i++) {
      const x = i * 2.4 * k + 2 * hash(i, 1, 137);
      const tall = (4 + 9 * hash(i, 2, 137)) * k;
      const lean = (hash(i, 3, 137) - 0.5) * 6 * k;
      const o = (0.25 + 0.4 * hash(i, 4, 137)) * smooth(0, 40 * k, x) * smooth(W, W - 40 * k, x);
      for (let s = 0; s < tall; s += 0.7) { const [a, b] = [x + lean * (s / tall) ** 2, lip(x) + 1 - s]; g.each(a - 0.5, b - 0.5, a + 0.5, b + 0.5, (p, q, old) => Math.max(old, o * (1 - 0.5 * s / tall))); }
    }
    // The water, and the light in it. Grace comes first.
    g.each(0, pool - 2, W, H, (x, y) => {
      const s = shore(x);
      if (y < s) return undefined;
      const d = (y - s) / (H - s);
      const wave = Math.sin((y - s) / (2.2 + 4 * d) / k + 2.6 * noise(x / (44 * k), y / (10 * k), 138) * 2);
      const shine = bell((x - x0) / (W * 0.3), 1);
      return (0.16 + 0.5 * shine + 0.3 * shine * wave * (1 - 0.4 * d) + (y - s < 2 ? 0.5 * shine : 0)) * smooth(H, H - 18 * k, y) * smooth(0, 30 * k, x) * smooth(W, W - 30 * k, x);
    });
    g.glow(x0, pool + 20 * k, W * 0.36, 74 * k, 0.5, 1.7);
    // Wood: every limb is a line with its two widths. The sap is kept and drawn last.
    const sap = [];
    const grow = (pts, r1, r2, m, lit) => {
      const line = through(pts, 3);
      line.forEach(([x, y, , t], i) => {
        if (!i) return;
        const [a, b] = [line[i - 1], line[i]];
        const r = (u) => mix(r1, r2, u ** 0.8) * k;
        const knot = 1 + 0.07 * (noise(t * 14, r1, 139) - 0.5);
        g.limb([a[0], a[1], r(a[3])], [b[0], b[1], r(t)], r(a[3]) * knot, r(t) * knot, m, r1 > 8 ? 0.3 : 0, t * 3);
        if (lit) sap.push([x, y, Math.max(1, r(t) * 0.13), lit * (1 - 0.6 * t * (r1 > 20 ? 0 : 1))]);
      });
      return line;
    };
    roots.forEach((p, i) => grow(p, i < 3 ? 13 : 8, 1.6, 0.8, 0.9));
    const bark = (a, b, c, x, y) => (0.06 + 0.8 * Math.max(0, -a * 0.72 - b * 0.35 + c * 0.35)) * (0.78 + 0.44 * noise(x / (2.6 * k), y / (15 * k), 140));
    g.carve(bark);
    const tips = [];
    limbs.forEach(([p, r1, r2]) => { const line = grow(p, r1, r2, 0.95, r1 > 7 ? 1 : 0); tips.push(...line.filter((q, i) => q[3] > 0.4 && i % 6 === 0), line.at(-1)); });
    // Twigs and leaves.
    tips.forEach(([x, y, a], i) => {
      for (let j = 0; j < 4; j++) {
        const b = a + (hash(i, j, 141) - 0.5) * 3.2;
        const len = (18 + 26 * hash(i, j, 142)) * k;
        const e = [x + Math.cos(b) * len, y + Math.sin(b) * len, 2];
        g.limb([x, y, 2], e, 1.5 * k, 0.7 * k, 0.7);
        for (let l = 0; l < 11; l++) {
          const [u, c] = [0.3 + 0.75 * hash(i * 9 + j, l, 143), b + (hash(i * 9 + j, l, 144) - 0.5) * 2.6];
          const [p, q] = [mix(x, e[0], u), mix(y, e[1], u)];
          g.limb([p, q, 3 + 6 * hash(l, i, 145)], [p + Math.cos(c) * 9 * k, q + Math.sin(c) * 9 * k, 4], 3.3 * k, 0.6 * k, 0.5 + 0.5 * hash(i, l, 146));
        }
      }
    });
    g.carve(sun(-0.6, -0.65, 0.4, 0.85, 0.08));
    // The sap: light from the water, through root and trunk, out to the branches.
    for (const [x, y, r, o] of sap) g.each(x - r * 2 - 1, y - r * 2 - 1, x + r * 2 + 1, y + r * 2 + 1, (a, b, old) => Math.max(old, o * smooth(r * 1.9, r * 0.6, Math.hypot(a - x, b - y))));
    // Fruit, hung among the leaves.
    for (const [x, y, r] of fruits) {
      g.each(x - r - 3, y - r - 3, x + r + 3, y + r + 3, (a, b, old) => (Math.hypot(a - x, b - y) < r + 2 ? old * 0.15 : old));
      g.limb([x + 2, y - r * 2.7, 6], [x, y - r * 0.8, 6], 1.1 * k, 1.1 * k, 0.8);
      g.limb([x - r * 0.1, y, 10], [x + r * 0.1, y, 10], r, r, 1);
    }
    g.carve(sun(-0.5, -0.6, 0.6, 1.1, 0.16));
    // One fruit is open: flesh, core and a seed.
    const [ox, oy, or] = open;
    g.limb([ox, oy - or * 1.5, 6], [ox, oy - or * 0.8, 6], 1.5 * k, 1.5 * k, 0.9);
    g.carve(sun(-0.5, -0.6, 0.6));
    g.each(ox - or - 3, oy - or - 3, ox + or + 3, oy + or + 3, (x, y, old) => {
      const [u, v] = [(x - ox) / or, (y - oy) / or];
      const q = Math.hypot(u, v * (1 + 0.1 * u * u)) + 0.17 * bell(u, 0.17) * (v < 0 ? 1 : 0.45);
      if (q > 1.07) return old;
      if (q > 0.98) return 0.04;
      if (q > 0.88) return 0.42;
      // The seed: a drop with its point up.
      const w = 0.2 * Math.sqrt(clamp((v + 0.34) / 0.5)) * Math.sqrt(clamp((0.44 - v) / 0.3));
      if (Math.abs(u) < w) return 0.04 + 0.6 * bell(u + w * 0.45, 0.035) * bell(v - 0.16, 0.12);
      if (Math.abs(u) < w + 0.07 && v > -0.4 && v < 0.5) return 0.6;
      return 0.97 - 0.14 * noise(x / 2, y / 2, 147) - 0.25 * smooth(0.6, 0.88, q);
    });
    // The bare branch, cut off and lying on the ground.
    const [bx, by, bs] = cut;
    const twig = (pts, r1, r2) => pts.slice(1).forEach((p, i) => g.limb([bx + pts[i][0] * bs, by + pts[i][1] * bs, 4], [bx + p[0] * bs, by + p[1] * bs, 4], mix(r1, r2, i / (pts.length - 1)) * bs, mix(r1, r2, (i + 1) / (pts.length - 1)) * bs, 0.62));
    twig([[-62, 0], [-30, -5], [8, -3], [44, -12], [74, -10]], 5.5, 1);
    twig([[-22, -5], [-4, -22], [16, -30]], 2.6, 0.7);
    twig([[14, -4], [34, 2], [56, 1]], 2.2, 0.7);
    twig([[36, -10], [50, -26], [64, -30]], 1.9, 0.6);
    twig([[-4, -22], [-8, -34]], 1.3, 0.5);
    g.carve(bark);
    g.each(bx - 70 * bs, by - 8 * bs, bx - 54 * bs, by + 8 * bs, (x, y, old) => { const q = Math.hypot((x - bx + 62 * bs) / (2.6 * bs), (y - by) / (5.6 * bs)); return q < 1 ? 0.5 + 0.25 * Math.cos(q * 11) : old; });
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) g.tone[y * W + x] *= fade(x, y);
  }
  const treeLabel =
    'A tree, with the ground cut away. Light and water lie below everything: the grace of Christ. The roots reach down into it: faith. Life rises through the trunk: charity. It spreads into the branches: ethos. Then comes the fruit: charity, joy, peace, patience, Galatians 5:22. One fruit is open and shows its seed. A bare branch lies cut off on the ground: without me you can do nothing, John 15:5.';
  function treeDesktop() {
    const g = picture(896, 660);
    const [x, y] = [430, 436];
    tree(g, { x0: x, ground: y, pool: 584, k: 1.1,
      roots: [[[x - 8, y - 6], [x - 34, y + 34], [x - 52, y + 88], [x - 96, y + 168]], [[x + 6, y - 6], [x + 16, y + 50], [x + 4, y + 106], [x + 18, y + 178]], [[x + 12, y - 6], [x + 54, y + 30], [x + 84, y + 84], [x + 122, y + 166]],
        [[x - 20, y - 4], [x - 78, y + 26], [x - 148, y + 54], [x - 206, y + 112], [x - 218, y + 160]], [[x + 24, y - 4], [x + 92, y + 24], [x + 164, y + 56], [x + 212, y + 158]], [[x - 50, y + 84], [x - 30, y + 126], [x - 38, y + 170]]],
      limbs: [[[[x, y + 4], [x - 3, y - 60], [x + 6, y - 118], [x - 2, y - 176]], 27, 17], [[[x + 2, y - 160], [x - 40, y - 214], [x - 104, y - 246], [x - 168, y - 262]], 13, 3], [[[x, y - 168], [x - 12, y - 236], [x - 40, y - 300], [x - 52, y - 352]], 12, 3],
        [[[x, y - 164], [x + 36, y - 230], [x + 66, y - 290], [x + 72, y - 344]], 12, 3], [[[x + 2, y - 154], [x + 62, y - 196], [x + 130, y - 222], [x + 196, y - 226]], 13, 3], [[[x - 84, y - 238], [x - 120, y - 292], [x - 128, y - 326]], 6, 2], [[[x + 100, y - 212], [x + 142, y - 268], [x + 150, y - 306]], 6, 2],
        [[[x - 2, y - 132], [x - 54, y - 158], [x - 118, y - 164]], 8, 2], [[[x + 6, y - 122], [x + 60, y - 142], [x + 108, y - 138]], 8, 2]],
      fruits: [[x - 176, y - 214, 13], [x - 108, y - 128, 13], [x - 66, y - 214, 12], [x - 104, y - 286, 12], [x - 26, y - 292, 12], [x + 42, y - 252, 12], [x + 92, y - 308, 12], [x + 150, y - 240, 12], [x + 202, y - 186, 13], [x - 48, y - 350, 11]],
      open: [x + 112, y - 96, 27], cut: [x + 292, y - 6, 1.15] });
    clear(g, 62, 498, 140, 526, 26);
    const mark = (x1, y1, x2, c = 'node') => line(x1, y1, x2, y1, c) + dot(x2, y1, c);
    return svg(896, 700, treeLabel, g.print() +
      text(96, 196, 'ethos', 'ink', 22) + mark(140, 189, 262) + text(96, 350, 'charity', 'ink', 22) + mark(150, 343, 408) +
      text(100, 520, 'faith', 'ink', 22) + mark(142, 513, 268, 'ink-dim') +
      text(430, 690, 'the grace of Christ', 'ink', 22) +
      lines(760, 92, ['charity, joy,', 'peace, patience', 'Galatians 5:22'], 'scripture', 'middle', 16.5, 22) +
      lines(746, 336, ['without me you', 'can do nothing', 'John 15:5'], 'scripture', 'middle', 16.5, 22));
  }
  function treePhone() {
    const g = picture(350, 560);
    const [x, y] = [166, 356];
    const q = 0.72;
    const at = (list) => list.map(([a, b]) => [x + a * q, y + b * q]);
    tree(g, { x0: x, ground: y, pool: 478, k: 0.84,
      roots: [[[-8, -6], [-34, 34], [-52, 88], [-86, 190]], [[6, -6], [16, 50], [4, 106], [14, 200]], [[12, -6], [54, 30], [84, 84], [108, 188]], [[24, -4], [92, 24], [150, 60], [186, 184]]].map(at),
      limbs: [[[[0, 4], [-3, -60], [6, -118], [-2, -176]], 25, 16], [[[2, -160], [-40, -214], [-104, -246], [-160, -256]], 12, 3], [[[0, -168], [-12, -236], [-40, -300], [-52, -352]], 11, 3], [[[0, -164], [36, -230], [66, -290], [72, -344]], 11, 3],
        [[[2, -154], [62, -196], [130, -222], [180, -224]], 12, 3], [[[-84, -238], [-120, -292], [-128, -326]], 6, 2], [[[100, -212], [142, -268], [150, -306]], 6, 2], [[[-2, -132], [-54, -158], [-112, -160]], 8, 2], [[[6, -122], [60, -142], [104, -134]], 8, 2]].map(([p, a, b]) => [at(p), a, b]),
      fruits: [[-160, -206, 9], [-106, -118, 9], [-66, -204, 9], [-116, -270, 9], [-34, -280, 9], [46, -236, 9], [88, -296, 9], [140, -226, 9], [184, -176, 9]].map(([a, b, r]) => [x + a * q, y + b * q, r]),
      open: [x + 108 * q, y - 84 * q, 20], cut: [x + 128, y - 4, 0.72] });
    clear(g, 2, 412, 72, 436, 16);
    return svg(350, 714, treeLabel, g.print() +
      text(6, 20, 'ethos', 'ink', 22, 'start') + line(34, 30, 90, 106) + dot(90, 106) + text(4, 318, 'charity', 'ink', 22, 'start') + line(106, 311, 156, 311) + dot(156, 311) +
      text(4, 432, 'faith', 'ink', 22, 'start') + line(74, 425, 128, 425, 'ink-dim') + dot(128, 425, 'ink-dim') + text(175, 584, 'the grace of Christ', 'ink', 22) +
      lines(86, 622, ['charity, joy,', 'peace,', 'patience', 'Gal 5:22'], 'scripture', 'middle', 16.5, 22) + lines(266, 622, ['without me', 'you can do', 'nothing', 'John 15:5'], 'scripture', 'middle', 16.5, 22));
  }


  /* 4. Two ditches. A road from high above it, lit from its far end, with a trench along each side. The ground is walked by a ray for every dot. */
  function ditches(g, { cx, far, eye, lens, bend }) {
    const { W, H } = g;
    const mid = (z) => bend * (Math.sin(z / 9 + 0.5) - Math.sin(0.9)) * smooth(5, 16, z) * 1.2;
    const ground = (x, z) => {
      const u = Math.abs(x - mid(z));
      if (u < 1.62) return 0.1 - 0.05 * u * u;
      const dip = smooth(1.66, 2.3, u) * smooth(3.45, 2.75, u);
      return -1.55 * dip + 0.16 * smooth(3.1, 3.7, u) + (u > 3.3 ? 0.35 * noise(x / 3, z / 3, 151) : 0);
    };
    const rough = (x, z, fine) => {
      if (fine < 0.01) return 0;
      const u = Math.abs(x - mid(z));
      if (u > 1.62) return fine * (0.1 * noise(x * 9, z * 5, 152) + 0.06 * noise(x * 22, z * 10, 153));
      // Worn flagstones.
      const row = Math.floor(z / 0.62);
      const [a, b] = [(x - mid(z)) / 0.8 + 0.5 * (row % 2) + 0.3 * hash(row, 1, 154), z / 0.62];
      const [p, q] = [Math.abs(a - Math.floor(a) - 0.5), Math.abs(b - row - 0.5)];
      return fine * (0.05 * smooth(0.5, 0.42, p) * smooth(0.5, 0.4, q) + 0.025 * hash(Math.floor(a), row, 155) + 0.015 * noise(x * 14, z * 14, 156));
    };
    const end = cx + (mid(60) * lens) / 60;
    g.each(0, far + 2, W, H, (x, y) => {
      const [dx, dy] = [(x - cx) / lens, (y - far) / lens];
      let [a, b] = [(eye - 0.6) / dy, (eye + 1.7) / dy];
      let [z, hit] = [b, a];
      for (let i = 0; i <= 10; i++) {
        const t = mix(a, b, i / 10);
        if (eye - dy * t < ground(dx * t, t)) { z = t; break; }
        hit = t;
      }
      for (let i = 0; i < 5; i++) { const t = (z + hit) / 2; if (eye - dy * t < ground(dx * t, t)) z = t; else hit = t; }
      const X = dx * z;
      const e = 0.012 + z * 0.0022;
      const fine = smooth(34, 7, z);
      const top = (p, q) => ground(p, q) + rough(p, q, fine);
      const here = top(X, z);
      const gx = (top(X + e, z) - here) / e;
      const gz = (top(X, z + e) - here) / e;
      const d = Math.sqrt(gx * gx + gz * gz + 1);
      const u = Math.abs(X - mid(z));
      const deep = clamp(-ground(X, z) / 1.5);
      // The light stands at the end of the road, low.
      const lit = Math.max(0, (-gx * 0.1 - gz * 0.75 + 0.5) / d);
      const road = smooth(1.7, 1.55, u);
      const reach = mix(0.42, 1, smooth(4, 26, z));
      const v = road * (0.1 + 0.95 * lit) * reach + (1 - road) * (0.03 + 0.42 * lit) * (0.45 + 0.6 * reach) * (1 - deep) ** 1.5 + (deep ? 0.05 * deep * (0.5 + noise(X * 3, z * 2, 157)) * smooth(40, 8, z) : 0);
      return v * smooth(0, 30, x) * smooth(W, W - 30, x) * smooth(H, H - 30, y) * (0.3 + 0.7 * smooth(W * 0.56, W * 0.2, Math.abs(x - mix(end, cx, clamp((y - far) / (H - far))))));
    });
    g.each(0, far, W, far + 26, (x, y, old) => old * smooth(far, far + 26, y));
    g.glow(end, far, W * 0.34, (H - far) * 0.3, 0.75, 2);
    g.glow(end, far, 46, 34, 1, 1);
  }
  const ditchesLabel =
    'A paved road from high above, lit by a light at its far end, with a deep dark ditch along each side. No one is in either ditch. Beside the left one: “I can save myself”. Beside the right one: “I said the words, so I am done”. Under the road: faith that worketh by charity, Galatians 5:6.';
  function ditchesDesktop() {
    const g = picture(896, 480);
    ditches(g, { cx: 448, far: 62, eye: 4.5, lens: 470, bend: 2.6 });
    return svg(896, 566, ditchesLabel, g.print() + lines(150, 512, ['“I can', 'save myself”'], 'ink', 'middle', 16.5, 23) + lines(448, 512, ['faith that worketh', 'by charity', 'Galatians 5:6'], 'scripture', 'middle', 16.5, 23) + lines(746, 512, ['“I said the words,', 'so I am done”'], 'ink', 'middle', 16.5, 23));
  }
  function ditchesPhone() {
    const g = picture(350, 420);
    ditches(g, { cx: 175, far: 46, eye: 7.9, lens: 420, bend: 2.2 });
    return svg(350, 568, ditchesLabel, g.print() + lines(78, 452, ['“I can', 'save', 'myself”'], 'ink', 'middle', 16.5, 22) + lines(264, 452, ['“I said the', 'words, so', 'I am done”'], 'ink', 'middle', 16.5, 22) +
      lines(175, 528, ['faith that worketh by charity', 'Galatians 5:6'], 'scripture', 'middle', 16.5, 23));
  }

  /* 5. Water and tears. The font pours once, at the head of the stream. Tears fall into the same stream all the way to the light. */
  function drop(g, x, y, r, power = 1) {
    g.each(x - r - 1, y - r * 2.7, x + r + 1, y + r + 1, (a, b, old) => {
      const up = y - b;
      const w = up <= 0 ? Math.sqrt(Math.max(0, r * r - up * up)) : r * clamp(1 - up / (2.6 * r)) ** 1.15;
      const u = (a - x) / Math.max(w, 0.4);
      if (w <= 0 || Math.abs(u) > 1) return undefined;
      return Math.max(old, power * (0.34 + 0.3 * u * u + 0.75 * bell(u + 0.35, 0.22) * bell((up - r * 0.1) / r, 0.5) + 0.35 * bell(u - 0.5, 0.25)));
    });
  }
  function font(g, x, y, s, base) {
    // y is the rim, base the foot.
    const stone = sun(-0.6, -0.5, 0.5, 0.9, 0.08);
    g.limb([x - 30 * s, base, 0], [x + 30 * s, base, 0], 7 * s, 7 * s, 0.85);
    g.limb([x - 21 * s, base - 11 * s, 2], [x + 21 * s, base - 11 * s, 2], 7 * s, 7 * s, 0.92);
    g.limb([x, base - 14 * s, 0], [x, y + 40 * s, 0], 15 * s, 12 * s, 0.95, 0.9);
    g.limb([x - 13 * s, mix(base, y + 30 * s, 0.55), 8], [x + 13 * s, mix(base, y + 30 * s, 0.55), 8], 6 * s, 6 * s, 1);
    g.carve(stone);
    bowl(g, x, y, 74 * s, 48 * s);
    // A plain cross cut in the bowl, and the water standing in it.
    g.each(x - 9 * s, y + 13 * s, x + 9 * s, y + 38 * s, (a, b, old) => (Math.abs(a - x) < 1.8 * s || (Math.abs(b - y - 21 * s) < 1.8 * s) ? 0.03 : 0.42));
    g.each(x - 74 * s, y - 13 * s, x + 74 * s, y + 13 * s, (a, b, old) => {
      const q = Math.hypot((a - x) / (72 * s), (b - y) / (b < y ? 12 * s : 5.5 * s));
      if (q > 1) return undefined;
      return q > 0.9 ? 0.55 : 0.4 + 0.35 * Math.sin(q * 15 + noise(a / 9, b / 3, 161) * 3);
    });
  }
  function water(g, { line: pts, wide, source, light, drops, k }) {
    const { W, H } = g;
    const line = through(pts);
    const S = field(W, H, line, wide * 2.1);
    const width = (t) => wide * mix(1, 0.1, t ** 0.72);
    const fade = edges(W, H, 24 * k);
    const at = (t) => line[Math.round(clamp(t) * (line.length - 1))];
    g.glow(light[0], light[1], light[2], light[2] * 0.62, 0.75, 1.9);
    g.glow(light[0], light[1], 30 * k, 22 * k, 1, 1);
    // Stony banks, then the water between them.
    g.relief(0, 0, W, H, (x, y) => {
      const d = Math.abs(S.d(x, y));
      const w = width(S.t(x, y));
      if (d > w * 2.1 + 6 || d < w * 0.94) return NaN;
      const s = mix(1, 0.3, S.t(x, y)) * k;
      const stones = noise(x / (11 * s), y / (7 * s), 162);
      return 12 * s * smooth(w * 0.9, w * 1.15, d) * smooth(w * 2.1 + 6, w * 1.2, d) * (0.4 + stones) + 2 * noise(x / 3, y / 2, 163);
    }, (a, b, c, shade, x, y, old) => {
      const w = width(S.t(x, y));
      return mix(old, (0.03 + 0.55 * shade * Math.max(0, -a * 0.3 - b * 0.65 + c * 0.35)) * smooth(w * 2.1 + 6, w * 1.25, Math.abs(S.d(x, y))) * fade(x, y), smooth(0.97, 0.72, S.t(x, y)));
    }, [-0.3, -0.7, 0.5]);
    g.each(0, 0, W, H, (x, y, old) => {
      const [d, t] = [S.d(x, y), S.t(x, y)];
      const w = width(t);
      if (Math.abs(d) > w) return undefined;
      const u = d / w;
      const flow = noise(u * 5 + 3, t * line.length / (16 * k), 164) * 0.6 + noise(u * 13, t * line.length / (9 * k), 165) * 0.4;
      return (0.16 + 0.5 * t ** 1.5 + 0.75 * smooth(0.48, 0.72, flow) * (0.6 + 0.4 * t)) * (1 - 0.55 * Math.abs(u) ** 4) * fade(x, y);
    });
    // Each tear: where it lands a ring opens, and it hangs above, still falling.
    for (const [t, side, high] of drops) {
      const [x, y, a] = at(t);
      const s = mix(1, 0.34, t ** 0.8) * k;
      const [px, py] = [x - Math.sin(a) * side * width(t), y + Math.cos(a) * side * width(t) * 0.7];
      for (const [r, o] of [[15, 0.75], [8, 0.95]]) g.each(px - r * s - 2, py - r * s, px + r * s + 2, py + r * s, (p, q, old) => { const e = Math.hypot((p - px) / (r * s), (q - py) / (r * 0.4 * s)); return Math.abs(e - 0.86) < 0.16 ? mix(old, 1, o) : e < 0.7 ? old * 0.8 : old; });
      g.each(px - 1, py - high - 46 * s, px + 1, py - high - 12 * s, (p, q, old) => old + 0.35 * smooth(py - high - 46 * s, py - high - 14 * s, q));
      drop(g, px, py - high, 6.4 * s);
    }
    // The font pours once.
    const [fx, fy, fs, foot0, land] = source;
    const [lx, ly] = [fx + 66 * fs, fy + 4 * fs];
    g.each(lx - 6, ly - 4, land + 22 * fs, foot0 + 16 * fs, (x, y, old) => {
      const t = clamp((y - ly) / (foot0 + 8 * fs - ly));
      const c = mix(lx, land, Math.sqrt(t));
      const w = (7 + 5 * t) * fs;
      const u = (x - c) / w;
      return Math.abs(u) < 1 ? Math.max(old, (0.5 + 0.5 * Math.cos(u * 9 + noise(u * 3, y / (20 * fs), 166) * 5)) * (1 - 0.3 * u * u) + 0.12) : undefined;
    });
    g.glow(land, foot0 + 10 * fs, 34 * fs, 13 * fs, 0.9, 1.4);
    font(g, fx, fy, fs, foot0);
    g.each(0, 0, W, H, (x, y, old) => old * fade(x, y));
  }
  const waterLabel =
    'A stone font pours once into the head of a stream: the water of Baptism. Tears fall into the same stream all along its length, until it reaches the light: the tears of repentance. Beside it stands St Ambrose, from a twelfth-century mosaic in the Palatine Chapel, Palermo, whose words these are: aquam baptismatis, lacrymas poenitentiae.';
  function waterDesktop() {
    const g = picture(896, 420);
    water(g, { line: [[392, 352], [470, 372], [556, 330], [640, 282], [716, 246], [764, 198], [800, 148], [826, 100]], wide: 46, source: [312, 176, 1, 344, 398], light: [830, 84, 190], k: 1,
      drops: [[0.13, 0.2, 86], [0.24, -0.3, 142], [0.31, 0.35, 60], [0.4, -0.1, 108], [0.5, 0.3, 54], [0.58, -0.3, 92], [0.67, 0.2, 46], [0.76, -0.1, 70], [0.84, 0.2, 38], [0.92, 0, 48]] });
    return svg(896, 498, waterLabel, g.print() + work('ambrose', 0, 108, 72, 216, 243) + label(108, 350, 'St Ambrose', []) + lines(108, 376, ['aquam', 'baptismatis,', 'lacrymas', 'poenitentiae'], 'ink-dim') +
      label(374, 446, 'the water of Baptism', ['once']) + label(724, 446, 'the tears of repentance', ['all the way']));
  }
  function waterPhone() {
    const g = picture(350, 440);
    water(g, { line: [[150, 388], [214, 402], [276, 366], [262, 310], [216, 262], [222, 206], [266, 158], [284, 112], [286, 76]], wide: 36, source: [84, 232, 0.86, 380, 158], light: [286, 56, 120], k: 0.86,
      drops: [[0.16, 0.2, 70], [0.27, -0.2, 120], [0.36, 0.2, 60], [0.46, -0.2, 96], [0.55, 0.2, 46], [0.65, 0, 78], [0.75, 0.1, 40], [0.85, 0, 50]] });
    return svg(350, 770, waterLabel, g.print() + text(88, 466, 'the water', 'ink') + text(88, 488, 'of Baptism', 'ink') + text(88, 510, 'once', 'ink-dim') + text(262, 466, 'the tears', 'ink') + text(262, 488, 'of repentance', 'ink') + text(262, 510, 'all the way', 'ink-dim') +
      work('ambrose', 1, 98, 540, 196, 221) + text(206, 614, 'St Ambrose', 'ink', 16.5, 'start') + lines(206, 642, ['aquam', 'baptismatis,', 'lacrymas', 'poenitentiae'], 'ink-dim', 'start'));
  }


  /* 6. The look. Three works of Peter: he denies, he weeps, he swims to Christ. The light falls before the tears. */
  function lamp(g, x, y, s, lit) {
    const clay = sun(-0.5, -0.6, 0.5, lit ? 0.9 : 0.55, lit ? 0.14 : 0.07);
    g.limb([x - 7 * s, y, 0], [x + 7 * s, y, 0], 8.5 * s, 8 * s, 1);
    g.limb([x + 9 * s, y, 1], [x + 22 * s, y - 4.5 * s, 1], 6 * s, 3.2 * s, 1);
    for (let i = 0; i < 9; i++) { const [a, b] = [1.3 + i * 0.42, 1.3 + (i + 1) * 0.42]; g.limb([x - 19 * s + Math.cos(a) * 6 * s, y - 2 * s - Math.sin(a) * 6 * s, 0], [x - 19 * s + Math.cos(b) * 6 * s, y - 2 * s - Math.sin(b) * 6 * s, 0], 1.8 * s, 1.8 * s, 0.9); }
    g.limb([x - 7 * s, y + 8 * s, 2], [x + 7 * s, y + 8 * s, 2], 2.4 * s, 2.4 * s, 0.8);
    g.carve(clay);
    g.each(x - 6 * s, y - 8 * s, x + 6 * s, y - 2 * s, (a, b, old) => (Math.hypot((a - x) / (4.6 * s), (b - y + 5.4 * s) / (1.9 * s)) < 1 ? 0.03 : old));
    const [fx, fy] = [x + 22 * s, y - 8 * s];
    if (lit) {
      g.glow(fx, fy - 7 * s, 34 * s, 34 * s, 0.6, 1.8);
      g.each(fx - 6 * s, fy - 24 * s, fx + 6 * s, fy + 2, (a, b, old) => { const up = (fy - b) / (21 * s); const w = 5 * s * Math.sqrt(clamp(up + 0.08)) * clamp(1 - up) * 1.9; return Math.abs(a - fx - Math.sin(up * 3) * s) < w ? 1 : old; });
    } else g.each(fx - 16 * s, fy - 42 * s, fx + 16 * s, fy, (a, b, old) => { const up = (fy - b) / (42 * s); return old + 0.34 * bell(a - fx - Math.sin(up * 7) * 5 * s * up, (0.9 + 3 * up) * s) * (1 - up); });
  }
  function shaft(g, x, y, x1, y1, w0, w1, power) {
    g.each(Math.min(x - w0, x1 - w1), y, Math.max(x + w0, x1 + w1), y1, (a, b, old) => {
      const t = (b - y) / (y1 - y);
      const u = (a - mix(x, x1, t)) / mix(w0, w1, t);
      return Math.abs(u) > 1 ? undefined : old + power * (1 - u * u) ** 1.3 * (0.65 + 0.35 * Math.cos(u * 15 + 2 * noise(u * 4, 1, 171))) * (1 - t) ** 0.8;
    });
  }
  const lookLabel =
    'Three works show one man, St Peter. On the left, in the sixth-century mosaic of Sant’Apollinare Nuovo, Ravenna, he denies Christ before a servant woman; under it three lamps are out. In the middle a shaft of light falls, the look of the Lord, and under it Peter weeps, in a fresco of 1317 at Staro Nagoričane. On the right, in the twelfth-century mosaic of Monreale, he swims to the risen Christ on the shore; under it three lamps burn. ' +
    'Woman, I know him not. The Lord turning looked on Peter. Thou knowest that I love thee.';
  function lookDesktop() {
    const g = picture(896, 560);
    g.glow(448, 66, 150, 60, 0.9, 2);
    g.glow(448, 66, 30, 20, 1, 1);
    shaft(g, 448, 66, 448, 556, 16, 232, 0.95);
    g.glow(448, 130, 130, 26, 0.5, 1.6);
    g.glow(742, 290, 210, 210, 0.2, 1.5);
    for (const i of [-1, 0, 1]) { lamp(g, 158 + i * 76 - 4, 506, 1, false); lamp(g, 742 + i * 76 - 4, 506, 1, true); }
    return svg(896, 646, lookLabel, `<g transform="translate(0 30)">${g.print()}` + work('denial', 0, 158, 192, 316, 184) + work('weeping', 0, 448, 130, 200, 338) + work('shore', 0, 742, 142, 300, 275) + '</g>' +
      lines(448, 14, ['the Lord turning looked on Peter', 'Luke 22:61'], 'scripture', 'middle', 16.5, 22) + text(448, 590, 'then the tears', 'ink-dim') +
      text(158, 590, 'three denials', 'ink-dim') + lines(158, 616, ['Woman, I know him not', 'Luke 22:57'], 'scripture', 'middle', 16.5, 22) + text(742, 590, 'three answers', 'ink-dim') + lines(742, 616, ['thou knowest that I love thee', 'John 21:17'], 'scripture', 'middle', 16.5, 22));
  }
  function lookPhone() {
    const g = picture(350, 1096);
    for (const i of [-1, 0, 1]) { lamp(g, 171 + i * 76, 222, 0.86, false); lamp(g, 171 + i * 76, 1058, 0.86, true); }
    g.glow(175, 408, 130, 40, 0.9, 2);
    g.glow(175, 408, 24, 15, 1, 1);
    shaft(g, 175, 408, 175, 746, 12, 168, 0.95);
    g.glow(175, 438, 110, 20, 0.5, 1.6);
    g.glow(175, 890, 175, 160, 0.2, 1.5);
    return svg(350, 1168, lookLabel, g.print() + work('denial', 1, 175, 0, 316, 184) + text(175, 260, 'three denials', 'ink-dim') + lines(175, 284, ['Woman, I know him not', 'Luke 22:57'], 'scripture', 'middle', 16.5, 22) +
      lines(175, 350, ['the Lord turning looked on Peter', 'Luke 22:61'], 'scripture', 'middle', 16.5, 22) + work('weeping', 1, 175, 436, 168, 284) + text(175, 746, 'then the tears', 'ink-dim') + work('shore', 1, 175, 782, 270, 248) +
      text(175, 1096, 'three answers', 'ink-dim') + lines(175, 1120, ['thou knowest that I love thee', 'John 21:17'], 'scripture', 'middle', 16.5, 22));
  }

  /* 7. The way out. A ring worn by feet going round; the cross breaks it once; one road runs from there to the risen Christ. */
  function wayOut(g, { ring: [cx, cy, R], open, road, cross: [kx, ky, ks], glow, walk, k }) {
    const { W, H } = g;
    const fade = edges(W, H, 22 * k);
    const gap = (x, y) => { const a = Math.atan2(y - cy, x - cx) - open; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * R; };
    const line = through(road);
    const S = field(W, H, line, 60 * k);
    const cut = (x, y) => smooth(15 * k, 25 * k, gap(x, y) + 7 * k * noise(x / (5 * k), y / (5 * k), 181));
    const inRing = (x, y) => smooth(17 * k, 12 * k, Math.abs(Math.hypot(x - cx, y - cy) - R) + 3 * k * noise(x / (7 * k), y / (7 * k), 182)) * cut(x, y);
    const onRoad = (x, y) => smooth(15 * k, 10.5 * k, Math.abs(S.d(x, y)) + 2.5 * k * noise(x / (6 * k), y / (6 * k), 183));
    // Feet, going round and round.
    const prints = [];
    const count = Math.round((2 * PI * R) / (13 * k));
    for (let i = 0; i < count; i++) {
      const a = (i / count) * 2 * PI;
      const r = R + (i % 2 ? 5.2 : -5.2) * k;
      const p = [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
      if (gap(...p) > 27 * k) prints.push({ x: p[0], y: p[1], s: 8.6 * k, c: Math.cos(a + PI), d: Math.sin(a + PI), left: i % 2 === 0 });
    }
    // The same feet, going out by the one road.
    for (let i = Math.round(walk[0] * k), left = 0; i < walk[1] * line.length; i += Math.round(8.5 * k), left = 1 - left) {
      const [x, y, a] = line[i];
      const s = (left ? -5 : 5) * k;
      prints.push({ x: x - Math.sin(a) * s, y: y + Math.cos(a) * s, s: 8.6 * k, c: Math.cos(a + PI / 2), d: Math.sin(a + PI / 2), left });
    }
    const pressed = new Float32Array(W * H);
    for (const p of prints) for (let y = Math.floor(p.y - p.s * 1.3); y < p.y + p.s * 1.3; y++) for (let x = Math.floor(p.x - p.s * 1.3); x < p.x + p.s * 1.3; x++) {
      const [dx, dy] = [(x + 0.5 - p.x) / p.s, (y + 0.5 - p.y) / p.s];
      pressed[y * W + x] = Math.max(pressed[y * W + x], foot(dx * p.c + dy * p.d, -dx * p.d + dy * p.c, p.left));
    }
    const near = (x, y) => Math.max(smooth(33 * k, 16 * k, Math.abs(Math.hypot(x - cx, y - cy) - R)) * smooth(8 * k, 20 * k, gap(x, y)), smooth(46 * k, 14 * k, Math.abs(S.d(x, y))));
    g.relief(0, 0, W, H, (x, y) => {
      if (!near(x, y)) return NaN;
      const [r, p] = [inRing(x, y), onRoad(x, y)];
      let h = 5 * k * noise(x / (9 * k), y / (7 * k), 184) + 2.5 * noise(x / 2.6, y / 2.6, 185);
      h = mix(h, -5 * k + 1.2 * noise(x / 3, y / 3, 186), r);
      h = mix(h, 4 * k + noise(x / 4, y / 4, 187), p);
      const f = pressed[Math.max(0, Math.min(H - 1, Math.floor(y))) * W + Math.max(0, Math.min(W - 1, Math.floor(x)))];
      return f ? h - 3.5 * k * smooth(0, 0.5, f) : h;
    }, (a, b, c, shade, x, y) => {
      const lit = shade * Math.max(0, -a * 0.6 - b * 0.55 + c * 0.45);
      const f = pressed[Math.floor(y) * W + Math.floor(x)] || 0;
      const p = onRoad(x, y);
      return ((0.02 + 0.44 * lit) * near(x, y) * mix(0.8, 1.9, inRing(x, y)) * (1 - 0.88 * smooth(0, 0.4, f)) + p * (0.16 + 0.62 * lit + 0.3 * S.t(x, y)) * (0.7 + 0.6 * noise(x / (5 * k), y / (4 * k), 189)) * (1 - 0.85 * smooth(0, 0.4, f)) + 0.14 * bell(S.d(x, y), 22 * k)) * fade(x, y);
    }, [-0.65, -0.6, 0.45]);
    for (const [x, y, rx, ry, p] of glow) g.glow(x, y, rx, ry, p, 1.6);
    // The cross stands in the break.
    g.glow(kx, ky - 74 * ks, 74 * ks, 88 * ks, 0.42, 1.5);
    const beam = (x0, y0, x1, y1) => g.relief(x0, y0, x1, y1, (x, y) => {
      const e = Math.min(x - x0, x1 - x, y - y0, y1 - y);
      return 14 + Math.min(4, e) * 1.1 + 1.3 * noise(x / (y1 - y0 > x1 - x0 ? 2.4 : 16), y / (y1 - y0 > x1 - x0 ? 16 : 2.4), 188);
    }, (a, b, c, shade) => 0.14 + 0.85 * Math.max(0, -a * 0.6 - b * 0.5 + c * 0.5));
    const t = 6.2 * ks;
    g.each(kx - t - 3, ky - 138 * ks - 3, kx + t + 3, ky + 3, (x, y, old) => old * 0.15);
    g.each(kx - 40 * ks - 3, ky - 104 * ks - 3, kx + 40 * ks + 3, ky - 92 * ks + 3, (x, y, old) => old * 0.15);
    beam(kx - t, ky - 138 * ks, kx + t, ky);
    beam(kx - 40 * ks, ky - 104 * ks, kx + 40 * ks, ky - 92 * ks);
  }
  const wayOutLabel =
    'A round track worn by feet going in a circle: forgetting, slavery, crying out, rescue, rest, forgetting again. Nothing under the sun is new, Ecclesiastes 1:10. At one point a cross breaks the ring: he died once, Romans 6:10. From the break one bright road runs out: I am the way, John 14:6. It reaches the risen Christ, in the fourteenth-century Anastasis fresco of the Chora church, pulling Adam and Eve from their tombs: behold, I make all things new, Apocalypse 21:5.';
  function wayOutDesktop() {
    const g = picture(896, 400);
    wayOut(g, { ring: [230, 212, 130], open: 0, road: [[352, 214], [420, 214], [500, 206], [580, 202]], cross: [360, 222, 0.92], glow: [[718, 190, 200, 190, 0.55]], walk: [14, 0.86], k: 1 });
    return svg(896, 420, wayOutLabel, g.print() + work('anastasis', 0, 718, 67, 340, 246) +
      text(334, 352, 'forgetting', 'ink-dim', 16.5, 'start') + text(230, 398, 'slavery', 'ink-dim') + text(106, 320, 'crying out', 'ink-dim', 16.5, 'end') + text(74, 152, 'rescue', 'ink-dim', 16.5, 'end') + text(222, 44, 'rest', 'ink-dim') + text(312, 74, 'forgetting again', 'ink-dim', 16.5, 'start') +
      lines(230, 184, ['Nothing', 'under the', 'sun is new', 'Eccl 1:10'], 'scripture', 'middle', 16.5, 22) + lines(464, 264, ['he died once', 'Romans 6:10'], 'scripture', 'middle', 16.5, 22) + lines(474, 150, ['I am the way', 'John 14:6'], 'scripture', 'middle', 16.5, 22) +
      lines(718, 348, ['Behold, I make all things new', 'Apocalypse 21:5'], 'scripture', 'middle', 16.5, 22));
  }
  function wayOutPhone() {
    const g = picture(350, 700);
    wayOut(g, { ring: [175, 572, 82], open: -PI / 2, road: [[175, 492], [174, 420], [180, 350], [175, 270]], cross: [175, 494, 0.84], glow: [[175, 170, 175, 160, 0.5]], walk: [64, 0.97], k: 0.84 });
    return svg(350, 712, wayOutLabel, g.print() + work('anastasis', 1, 175, 54, 310, 224) + lines(175, 14, ['Behold, I make all things new', 'Apocalypse 21:5'], 'scripture', 'middle', 16.5, 22) +
      lines(282, 322, ['I am the way', 'John 14:6'], 'scripture', 'middle', 16.5, 22) + lines(68, 400, ['he died once', 'Romans 6:10'], 'scripture', 'middle', 16.5, 22) +
      text(294, 486, 'forgetting', 'ink-dim') + text(275, 590, 'slavery', 'ink-dim', 16.5, 'start') + text(175, 694, 'crying out', 'ink-dim') + text(76, 628, 'rescue', 'ink-dim', 16.5, 'end') + text(76, 566, 'rest', 'ink-dim', 16.5, 'end') + text(56, 480, 'forgetting', 'ink-dim') + text(56, 500, 'again', 'ink-dim') +
      lines(175, 546, ['Nothing', 'under the', 'sun is new', 'Eccl 1:10'], 'scripture', 'middle', 16.5, 20));
  }

  // Drawn when the page asks, once.
  const lazy = (phone, desktop) => { let [p, d] = []; return { get phone() { return (p ??= phone()); }, get desktop() { return (d ??= desktop()); } }; };
  window.DIAGRAMS['metanoia/compass'] = lazy(compassPhone, compassDesktop);
  window.DIAGRAMS['metanoia/paths'] = lazy(pathsPhone, pathsDesktop);
  window.DIAGRAMS['metanoia/tree'] = lazy(treePhone, treeDesktop);
  window.DIAGRAMS['metanoia/ditches'] = lazy(ditchesPhone, ditchesDesktop);
  window.DIAGRAMS['metanoia/water'] = lazy(waterPhone, waterDesktop);
  window.DIAGRAMS['metanoia/look'] = lazy(lookPhone, lookDesktop);
  window.DIAGRAMS['metanoia/way-out'] = lazy(wayOutPhone, wayOutDesktop);
})();
