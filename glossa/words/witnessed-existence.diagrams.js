// window.DIAGRAMS['witnessed-existence/<id>'] = { phone: '<svg>', desktop: '<svg>' }
// Drawn 1:1 with the page: 350 wide on a phone, 896 on desktop. No ids, so both can sit in the DOM.
// Each picture is modelled as carved stone, lit, and Bayer dithered like the entry images. Words are SVG text on clear ground.
window.DIAGRAMS ||= {};
(() => {
  const PI = Math.PI;
  const n = (v) => +v.toFixed(2);
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const svg = (w, h, label, body) =>
    `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}" style="overflow:visible${w > 400 ? `;max-width:${w}px` : ''}" fill="none" stroke-width="1" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const line = (x1, y1, x2, y2, color = 'node', extra = '') => `<path d="M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}" style="stroke:var(--${color})" ${extra}/>`;
  const dot = (x, y, color = 'node', r = 2.5) => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" style="fill:var(--${color})"/>`;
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

  /* The workshop. A picture is a field of tone, 0 to 1. Stone is laid on it as rounded limbs with depth and a surface
     direction, then lit by whatever light the scene has. */
  function picture(W, H) {
    const tone = new Float32Array(W * H);
    const depth = new Float32Array(W * H).fill(-1e5);
    const nx = new Float32Array(W * H);
    const ny = new Float32Array(W * H);
    const nz = new Float32Array(W * H);
    const mat = new Float32Array(W * H);
    let [bx0, by0, bx1, by1] = [W, H, 0, 0];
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
      const end = dz * dz > len2 ? (dz > 0 ? 1 : 0) : -1;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const [ax, ay] = [x + 0.5 - p[0], y + 0.5 - p[1]];
        for (let pass = end < 0 ? 1 : 0; pass < 2; pass++) {
          const t = pass ? clamp((ax * dx + ay * dy) / len2) : end;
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
    }
    // A figure modelled in its own space (y up, facing x, 100 tall), turned by yaw and seen from above by pitch.
    function figure(model, { x, y, k, yaw = 0, pitch = 0.12, z = 0, m = 1 }) {
      const [c, s, u, v] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
      const at = (a, b, d) => { const f = a * s + d * c; return [x + k * (a * c - d * s), y - k * (b * u - f * v), z + k * (f * u + b * v)]; };
      model.forEach(([a, b, d, r, a2, b2, d2, r2, m1 = 1, folds = 0], i) => limb(at(a, b, d), at(a2, b2, d2), r * k, r2 * k, m * m1, folds, i * 1.7));
    }
    // Light the stone laid so far and set it into the picture, with a dark line round it.
    function carve(light, { outline = 1, keep } = {}) {
      const [x0, y0, x1, y1] = [Math.max(1, bx0 - 2), Math.max(1, by0 - 2), Math.min(W - 2, bx1 + 2), Math.min(H - 2, by1 + 2)];
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i = y * W + x;
        const z = depth[i];
        const top = Math.max(depth[i - 1], depth[i + 1], depth[i - W], depth[i + W]);
        if (z < -9e4) { if (outline && top > -9e4 && (!keep || keep(x, y))) tone[i] *= 0.12; continue; }
        if (keep && !keep(x, y)) continue;
        tone[i] = clamp(light(nx[i], ny[i], nz[i], x, y, z) * mat[i]) * (top - z > 3 ? 0.3 : 1);
      }
      for (let y = y0; y <= y1; y++) depth.fill(-1e5, y * W + x0, y * W + x1 + 1);
      [bx0, by0, bx1, by1] = [W, H, 0, 0];
    }
    const each = (x0, y0, x1, y1, f) => {
      for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, y1); y++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, x1); x++) {
        const v = f(x + 0.5, y + 0.5, tone[y * W + x]);
        if (v !== undefined) tone[y * W + x] = v;
      }
    };
    const glow = (x, y, rx, ry, power, fall = 1.6) => each(x - rx, y - ry, x + rx, y + ry, (a, b, old) => old + power * clamp(1 - Math.hypot((a - x) / rx, (b - y) / ry)) ** fall);
    // Dark for the words, with a soft edge so no box shows.
    const clear = (x0, y0, x1, y1, soft = 24) => each(x0 - soft, y0 - soft, x1 + soft, y1 + soft, (x, y, old) =>
      old * smooth(0.15, 1, Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)) / soft + (noise(x / 9, y / 7, 41) - 0.5) * 0.5));
    // Bayer dither in a few greys between the page's black and its ink.
    const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22,
      3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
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
    return { W, H, tone, limb, figure, carve, each, glow, clear, print };
  }
  // Light from one side and a little from the front.
  const sun = (x, y, z, power = 1, base = 0.1) => { const l = Math.hypot(x, y, z); return (a, b, c) => base + power * Math.max(0, (a * x + b * y + c * z) / l); };

  /* People. Robed, like the figures in the entry images. [x, y, z, r, x, y, z, r, lightness, folds] */
  const HEAD = (x, y) => [[x + 1, y, 0, 6, x + 1.6, y - 2.5, 0, 5.2], [x - 2.5, y + 1, 0, 7.2, x - 4.5, y - 8, 0, 6.6, 0.85, 0.7], [x - 4, y - 9, 0, 5.5, x - 4, y - 13, 0, 8, 0.95]];
  const ROBE = [[0, 78, -8, 6, 0, 78, 8, 6], [0, 76, 0, 10.5, -1, 56, 0, 9.5, 1, 1]];
  const WALKER = [...HEAD(4, 91), ...ROBE, [-1, 56, 0, 10, 6, 11, 3, 10, 1, 1], [-1, 56, 0, 10, -8, 10, -3, 10, 0.95, 1], [-1, 50, 0, 10, -1, 9, 0, 11, 1, 1],
    [10, 4, 3, 3, 18, 2.6, 3, 2.4, 0.9], [-12, 4, -3, 3, -5, 2.6, -3, 2.4, 0.8],
    [1, 77, 10, 5, 8, 62, 13, 4.6, 1, 0.8], [8, 62, 13, 4.4, 20, 66, 10, 2.8], [20, 66, 10, 2.6, 22, 67, 9, 2.4], [1, 77, -10, 5, -4, 60, -12, 4.4, 1, 0.8], [-4, 60, -12, 4, 2, 50, -11, 2.6],
    [24, 0, 9, 1.4, 20, 106, 9, 1.6, 0.9]];
  const SKIRT = [[-1, 56, 0, 10, 0, 9, 7, 9.5, 1, 1], [-1, 56, 0, 10, 0, 9, -7, 9.5, 1, 1], [-1, 50, 0, 10, 0, 8, 0, 11, 1, 1], [6, 3.5, 5, 3, 13, 2.6, 6, 2.6, 0.9], [6, 3.5, -5, 3, 13, 2.6, -6, 2.6, 0.9]];
  const PERSON = [...HEAD(3, 91), ...ROBE, ...SKIRT, [0, 77, 11, 5, 1, 59, 15, 4.6, 1, 0.8], [1, 59, 15, 4.4, 9, 48, 12, 3], [0, 77, -11, 5, 2, 60, -15, 4.6, 1, 0.8], [2, 60, -15, 4.4, 12, 67, -3, 2.8]];
  const RISEN = [...HEAD(4, 92), ...ROBE, ...SKIRT, ...[-1, 1].flatMap((s) => [[0, 77, 11 * s, 5, 3, 68, 24 * s, 4.6, 1, 0.8], [3, 68, 24 * s, 4.6, 5, 90, 30 * s, 3, 1, 0.8], [5, 90, 30 * s, 2.5, 5, 99, 31 * s, 2.6]])];
  const WITNESS = [...HEAD(9, 90), [4, 77, -8, 6, 4, 77, 8, 6], [4, 76, 0, 10.5, -1, 56, 0, 9.5, 1, 1], ...SKIRT,
    [5, 76, 10, 5, 17, 65, 13, 4.4, 1, 0.8], [17, 65, 13, 4.2, 33, 70, 10, 2.8], [33, 70, 10, 2.4, 39, 71, 9, 1.8], [5, 76, -10, 5, 13, 62, -12, 4.4, 1, 0.8], [13, 62, -12, 4, 15, 71, -2, 2.8]];
  const SUFFERER = [[20, 46, 0, 6, 23, 42, 0, 5], [15, 50, 0, 7.4, 20, 49, 0, 7.2, 0.85, 0.7], [-6, 15, 0, 12, 0, 32, 0, 12, 1, 1], [0, 32, 0, 12, 9, 43, 0, 10, 1, 1], [9, 43, -9, 6, 9, 43, 9, 6],
    ...[-1, 1].flatMap((s) => [[-4, 15, 6 * s, 9, 18, 31, 7 * s, 7, 1, 1], [18, 31, 7 * s, 6.8, 12, 7, 7 * s, 7, 1, 1], [12, 3, 7 * s, 3, 21, 2.4, 7 * s, 2.5, 0.9], [9, 43, 11 * s, 5, 19, 31, 12 * s, 4.4, 1, 0.8], [19, 32, 12 * s, 3.8, 24, 44, 5 * s, 2.8]]),
    [-14, 6, 0, 7, 8, 6, 0, 7, 0.9, 1]];
  const LYING = [[-45, 8, 0, 6.4, -42, 9, 0, 5.6], [-47, 7, 0, 7, -38, 6, 0, 6, 0.8, 0.7], [-32, 7, -8, 6, -32, 7, 8, 6], [-32, 8, 0, 9.5, -8, 7, 0, 9, 1, 1], [-8, 7, 3, 9, 38, 5, 4, 6, 1, 1], [-8, 7, -3, 9, 38, 5, -4, 6, 1, 1], [40, 5, 4, 3, 42, 13, 4, 2.6], [40, 5, -4, 3, 42, 13, -4, 2.6],
    [-32, 10, 11, 4.6, -20, 12, 12, 4, 1, 0.8], [-20, 12, 12, 3.6, -14, 17, 1, 2.8], [-32, 10, -11, 4.6, -20, 12, -12, 4, 1, 0.8]];

  /* 1. The circle of St Dorotheos. A stone rose window laid flat like a floor, its spokes the roads people walk, with the only light at its hub.
        The same two roads are measured twice, near the centre and out at the rim. */
  const SPOKE = PI / 6;
  function wheelStone(px, py) {
    const r = Math.hypot(px, py);
    if (r > 0.93) return r > 0.975 ? 0.8 : 1;
    const a = Math.atan2(py, px) / SPOKE + 24.5;
    const near = Math.abs(a - Math.round(a)) * SPOKE; // angle from the nearest road
    const road = r * Math.sin(near);
    if (road < 0.03) return 1 - 0.35 * smooth(0.45, 0.5, Math.abs(((r * 15) % 1) - 0.5)) - 0.3 * smooth(0.022, 0.03, road);
    if (road < 0.045) return 0.15;
    const mid = SPOKE / 2 - near;
    const [u, v] = [r * Math.cos(mid), r * Math.sin(mid)]; // along and across the bay between two roads
    let bar = Math.min(Math.abs(r - 0.56) - 0.006, Math.abs(r - 0.915) - 0.004);
    const q = Math.hypot(u - 0.735, v);
    bar = Math.min(bar, Math.abs(q - 0.138));
    if (q < 0.138) for (let j = 0; j < 4; j++) bar = Math.min(bar, Math.abs(Math.hypot(u - 0.735 - 0.068 * Math.cos(j * PI / 2), v - 0.068 * Math.sin(j * PI / 2)) - 0.052) + 0.004);
    const wide = u * 0.268 - 0.056;
    const arch = u < 0.42 ? wide : wide * Math.sqrt(clamp(1 - ((u - 0.42) / 0.12) ** 2));
    if (r < 0.56) bar = Math.min(bar, Math.abs(v - arch), Math.abs(v - arch * 0.45) + 0.004);
    return 0.55 * smooth(0.016, 0.005, bar);
  }
  function wheel(g, { cx, cy, rx, ry, k, hub, people, thick }) {
    const e = 1 / rx;
    const pitch = Math.asin(ry / rx);
    const spots = people.map(([i, r, way]) => { const t = (i + 0.5) * SPOKE; return { t, r, way, c: Math.cos(t), s: Math.sin(t) }; });
    g.each(cx - rx, cy - ry, cx + rx, cy + ry + thick, (x, y) => {
      const [px, py] = [(x - cx) / rx, (y - cy) / ry];
      const r = Math.hypot(px, py);
      if (r > 1) {
        // The edge of the great stone, seen from the front.
        const rim = cy + ry * Math.sqrt(Math.max(0, 1 - px * px));
        const t = (y - rim) / thick;
        if (py < 0 || t < 0 || t > 1) return undefined;
        const turn = Math.acos(Math.max(-1, Math.min(1, px)));
        const tooth = Math.abs(((turn / PI) * 48) % 1 - 0.5) < 0.3;
        return (t < 0.22 ? 0.42 : t > 0.84 ? 0.2 : tooth ? 0.2 : 0.05) * (0.35 + 0.65 * Math.sin(turn));
      }
      const h = wheelStone(px, py);
      const gx = (wheelStone(px + e, py) - h) * 1.5;
      const gy = (wheelStone(px, py + e) - h) * 1.5;
      const d = Math.hypot(r, 0.3);
      const facing = (gx * px + gy * py + 0.3) / (d * Math.hypot(gx, gy, 1));
      const fall = 0.27 + 1.2 / (1 + (r / 0.36) ** 2.1);
      const grit = 0.86 + 0.28 * hash(x >> 1, y >> 1, 3);
      let v = (0.2 + 0.9 * h) * (0.3 + 1.1 * Math.max(0, facing)) * fall * grit;
      // Each walker throws a shadow away from the light.
      for (const p of spots) {
        const along = px * p.c + py * p.s;
        if (along < p.r) continue;
        const off = Math.abs(px * p.s - py * p.c);
        const w = (0.1 * k * 100 / rx) * (along / p.r) * (1 - 0.3 * (along - p.r));
        v *= 1 - 0.82 * smooth(w, w * 0.7, off) * smooth(p.r + 0.62, p.r + 0.1, along);
      }
      return v;
    });
    // The hub: light itself, with no figure in it.
    g.each(cx - rx, cy - ry, cx + rx, cy + ry, (x, y, old) => {
      const q = Math.hypot((x - cx) / (hub * rx), (y - cy) / (hub * ry));
      if (q < 1) return 1;
      const ray = 0.6 + 0.4 * Math.cos(Math.atan2((y - cy) / ry, (x - cx) / rx) * 36);
      return old + 1.1 * Math.exp(-(q - 1) * 2.2) * ray;
    });
    for (const p of spots.sort((a, b) => a.s * a.r - b.s * b.r)) {
      const [x, y] = [cx + rx * p.r * p.c, cy + ry * p.r * p.s];
      g.figure(WALKER, { x, y, k, pitch, yaw: p.t + (p.way < 0 ? PI : 0) });
      const near = 1.25 / (1 + (p.r / 0.55) ** 2);
      const [lx, ly, lz] = [-p.c * 0.85, -0.25 - p.s * 0.45, -p.s * 0.75 + 0.1];
      const own = p.way > 0 ? 0.85 : 0.2; // those walking out are seen only by a little night light
      g.carve((a, b, c) => 0.07 + own * Math.max(0, c * 0.6 - b * 0.55 - a * 0.4) + (0.35 + near) * Math.max(0, a * lx + b * ly + c * lz));
    }
    return (i, r) => [cx + rx * r * Math.cos((i + 0.5) * SPOKE), cy + ry * r * Math.sin((i + 0.5) * SPOKE)];
  }
  // How far apart two people are, measured on the ground between them.
  const apart = (a, b) => line(...a, ...b, 'bg', 'stroke-width="5"') + dot(...a, 'bg', 5.5) + dot(...b, 'bg', 5.5) + line(...a, ...b, 'ink', 'stroke-width="1.5"') + dot(...a, 'ink', 3.5) + dot(...b, 'ink', 3.5);
  const circleLabel =
    'After St Dorotheos of Gaza. The world is a great stone wheel seen from above, with God as the light at its centre. Its spokes are ways of life, and people walk along them. ' +
    'Those walking in are near the light and near one another. Those walking out are far from the light and far from one another. The gap between the same two roads is short by the centre and long at the rim.';
  const CROWD = [[0, 0.4, -1], [1, 0.38, -1], [2, 0.38, -1], [3, 0.38, -1], [4, 0.38, -1], [5, 0.4, -1], [8, 0.38, -1], [9, 0.38, -1], [6, 0.63, -1], [7, 0.6, -1], [10, 0.6, -1], [11, 0.63, -1],
    [2, 0.86, 1], [3, 0.86, 1], [0, 0.86, 1], [5, 0.86, 1], [7, 0.95, 1], [10, 0.95, 1]];
  const CLOSER = ['closer to God,', 'closer to each other'];
  const FURTHER = ['further from God,', 'further from each other'];
  function circleDesktop() {
    const g = picture(896, 606);
    const [cx, cy, ry] = [448, 300, 232];
    const at = wheel(g, { cx, cy, rx: 436, ry, k: 0.78, hub: 0.115, people: CROWD, thick: 24 });
    const [near, far] = [at(8, 0.38)[1] + 5, at(2, 0.86)[1] + 6];
    return svg(896, 606, circleLabel, g.print() + text(cx, cy + 8, 'GOD', 'bg', 22) +
      text(cx, 16, CLOSER.join(' '), 'ink') + line(cx, 30, cx, near, 'bg', 'stroke-width="5"') + line(cx, 30, cx, near, 'ink-dim') + apart([at(8, 0.38)[0], near], [at(9, 0.38)[0], near]) +
      apart([at(3, 0.86)[0], far], [at(2, 0.86)[0], far]) + line(cx, far, cx, 576, 'bg', 'stroke-width="5"') + line(cx, far, cx, 576, 'ink-dim') + text(cx, 598, FURTHER.join(' '), 'ink'));
  }
  function circlePhone() {
    const g = picture(350, 408);
    const [cx, cy] = [175, 194];
    const at = wheel(g, { cx, cy, rx: 173, ry: 134, k: 0.44, hub: 0.16, people: CROWD, thick: 12 });
    const [near, far] = [at(8, 0.38)[1] + 3, at(2, 0.86)[1] + 4];
    return svg(350, 408, circleLabel, g.print() + text(cx, cy + 6, 'GOD', 'bg', 16.5) +
      lines(cx, 14, CLOSER, 'ink', 'middle') + line(cx, 46, cx, near, 'bg', 'stroke-width="4"') + line(cx, 46, cx, near, 'ink-dim') + apart([at(8, 0.38)[0], near], [at(9, 0.38)[0], near]) +
      apart([at(3, 0.86)[0], far], [at(2, 0.86)[0], far]) + line(cx, far, cx, 360, 'bg', 'stroke-width="4"') + line(cx, far, cx, 360, 'ink-dim') + lines(cx, 380, FURTHER, 'ink', 'middle'));
  }

  /* 2. Death. One person, carved and lit from within. At death the light goes up and the stone goes down; at the end they meet again.
        Body is always carved stone, soul is always light, and a person is both. The ground is cut open to show the grave. */
  const HAND = [...[-13, -4.5, 4.5, 13].flatMap((z, i) => {
    const l = [0.86, 1, 1.05, 0.95][i];
    return [[36, -7, z * 0.8, 9, 4, -9, z, 7.6], [4, -9, z, 7, 4 - 23 * l, -10, z * 1.15, 6], [4 - 23 * l, -10, z * 1.15, 5.9, 4 - 39 * l, -4, z * 1.15, 5], [4 - 39 * l, -4, z * 1.15, 4.9, 4 - 48 * l, 7, z * 1.05, 3.6]];
  }), [32, -6, 14, 8, 20, 4, 24, 6], [20, 4, 24, 5.8, 7, 12, 25, 4.8], [7, 12, 25, 4.7, -3, 19, 21, 3.6], [34, -6, 0, 14, 58, -3, 0, 12], [58, -3, 0, 12, 125, 5, 0, 18]];
  const along = ([a, b, c, d], t) => [0, 1].map((i) => (1 - t) ** 3 * a[i] + 3 * (1 - t) ** 2 * t * b[i] + 3 * (1 - t) * t * t * c[i] + t ** 3 * d[i]);
  // The body's road: grains. The soul's road: an unbroken thread of light.
  function grains(g, curve, count, spread, seed, size = 1, fade = () => 1) {
    const r = random(seed);
    for (let i = 0; i < count; i++) {
      const t = r();
      const [x, y] = along(curve, t);
      const [a, d] = [r() * PI * 2, spread(t) * Math.sqrt(-2 * Math.log(r() + 1e-4)) * 0.6];
      const o = (0.35 + 0.65 * r()) * fade(t);
      const w = r() > 0.75 ? size + 1 : size;
      const [px, py] = [Math.floor(x + Math.cos(a) * d), Math.floor(y + Math.sin(a) * d)];
      g.each(px, py, px + w, py + w, (u, v, old) => Math.max(old, o));
    }
  }
  function thread(g, curve, wide, fade = () => 1) {
    for (let i = 0; i <= 160; i++) {
      const [x, y] = along(curve, i / 160);
      const o = fade(i / 160);
      g.each(x - wide, y - wide, x + wide, y + wide, (a, b, old) => Math.max(old, o * (1.05 * Math.exp(-(Math.hypot(a - x, b - y) ** 2) / 1.6) + 0.34 * clamp(1 - Math.hypot(a - x, b - y) / wide) ** 1.5)));
    }
  }
  function death(g, { gy, left, right, k, hand: [hx, hy, hk], sk, tomb: [tx, ty, tw, th], bk, size, up, back }) {
    const { W, H } = g;
    // The earth in section: beds of soil with stones in it, darker as it goes down.
    g.each(0, gy, W, H, (x, y) => {
      const d = (y - gy) / (H - gy);
      const bed = noise(x / 46, (y + 9 * noise(x / 60, 0, 31)) / 7, 32);
      const edge = gy + 3 + 3 * noise(x / 9, 0, 33);
      if (y < edge) return 0.75;
      return (0.05 + 0.3 * smooth(0.45, 0.9, bed) + 0.14 * hash(x >> 1, y >> 1, 34)) * (1 - 0.85 * d) * smooth(0, 30, x) * smooth(W, W - 30, x) + 0.3 * Math.exp(-(y - edge) / 5);
    });
    const r = random(71);
    for (let i = 0; i < W * (H - gy) / 2600; i++) {
      const [x, y, q] = [r() * W, gy + 12 + r() * (H - gy - 20), (2 + 5 * r()) * size];
      g.limb([x, y, 0], [x + q * 1.5, y + q * (r() - 0.5), 0], q, q * 0.8, 0.55 * (1 - 0.7 * (y - gy) / (H - gy)));
    }
    g.carve(sun(-0.4, -0.8, 0.5, 0.8, 0.05));
    // The grave: a vaulted chamber, its stones dressed.
    g.each(tx - tw - 16, ty - th - 16, tx + tw + 16, ty + 22 * size, (x, y, old) => {
      const u = Math.abs(x - tx) / tw;
      const roof = ty - th * (0.42 + 0.58 * Math.sqrt(clamp(1 - u * u)));
      const [ox, oy] = [Math.abs(x - tx) - tw, roof - y];
      if (y > ty) return Math.abs(x - tx) < tw + 10 * size ? (y < ty + 3 ? 0.75 : y < ty + 13 * size ? (Math.abs(((x - tx) / (26 * size) + 40) % 1 - 0.5) > 0.46 ? 0.06 : 0.36 - 0.02 * (y - ty)) : old * 0.3) : undefined;
      if (ox < 0 && oy < 0) return 0.03 + 0.1 * clamp(1 - (y - roof) / 14) * hash(x >> 1, y >> 1, 35);
      const out = Math.max(ox, oy);
      if (out > 11 * size) return undefined;
      const joint = Math.abs(((Math.atan2(y - ty + th * 0.2, (x - tx) * th / tw * 1.6) / PI) * 22 + 44) % 1 - 0.5) > 0.44;
      return out < 1.5 ? 0.65 : joint ? 0.05 : 0.4 - 0.022 * out / size;
    });
    // The body, going back to dust from the feet upward.
    const gone = (x) => smooth(tx - 20 * bk, tx + 46 * bk, x);
    g.figure(LYING, { x: tx - 6 * bk, y: ty - 2, k: bk, pitch: 0.3 });
    g.carve(sun(-0.45, -0.8, 0.45, 0.85, 0.06), { keep: (x, y) => hash(x, y, 36) * 0.5 + noise(x / 4, y / 3, 37) * 0.5 > gone(x) * 0.92 });
    const dust = [[tx + 2 * bk, ty - 6 * bk], [tx + 60 * bk, ty - 4 * bk], [right - 46 * k, ty + 6], [right - 4 * k, gy + 2]];
    grains(g, dust, 900 * size, (t) => (3 + 13 * Math.sin(t * PI) ** 0.8) * size, 72, 1, (t) => 0.75 + 0.25 * t);
    // The road down.
    grains(g, [[left + 6 * k, gy + 4], [left + 26 * k, ty - 8], [tx - tw * 0.9, ty - th * 0.3], [tx - 52 * bk, ty - 8 * bk]], 300 * size, () => 3.5 * size, 73, 1, (t) => 0.8 - 0.3 * t);
    // The hand out of the cloud, holding the soul.
    const soul = [hx - 2 * hk, hy - 1 * hk];
    g.glow(soul[0], soul[1] - 46 * sk, 150 * sk, 120 * sk, 0.5, 1.7);
    g.figure(HAND, { x: hx, y: hy, k: hk, pitch: 0.5 });
    g.carve((a, b, f, x, y) => {
      const [dx, dy] = [soul[0] - x, soul[1] - 34 * sk - y];
      const d = Math.hypot(dx, dy, 22 * sk);
      return (0.1 + 0.34 * Math.max(0, f * 0.6 - b * 0.7) + 1.5 * Math.max(0, (a * dx + b * dy + f * 22 * sk) / d) / (1 + (d / (62 * sk)) ** 2)) * (1 - smooth(hx + 52 * hk, hx + 98 * hk, x + 8 * noise(x / 5, y / 4, 42)));
    }, { keep: (x) => x < hx + 92 * hk });
    g.figure(PERSON, { ...{ x: soul[0], y: soul[1] + 4 * hk, k: sk }, yaw: PI * 0.5 });
    g.carve((a, b, f) => 0.72 + 0.4 * f, { outline: 0 });
    // The soul's road, up and back.
    const heart = [left + 4 * k, gy - 70 * k];
    thread(g, [heart, ...up, [soul[0] - 14 * sk, soul[1] - 52 * sk]], 7 * size, (t) => smooth(0, 0.16, t));
    thread(g, [[soul[0] + 14 * sk, soul[1] - 56 * sk], ...back, [right, gy - 112 * k]], 7 * size, (t) => 1);
    // The person, before and after.
    g.glow(left, gy - 56 * k, 62 * k, 84 * k, 0.42);
    g.figure(PERSON, { x: left, y: gy + 2, k, yaw: PI * 0.42 });
    g.carve(sun(0.5, -0.55, 0.7, 0.95, 0.12));
    g.each(right - 90 * k, gy - 150 * k, right + 90 * k, gy + 2, (x, y, old) => {
      const [dx, dy] = [x - right, y - gy + 62 * k];
      const q = Math.hypot(dx / 72, dy / 96) / k;
      return old + 0.95 * clamp(1 - q) ** 1.3 * (0.62 + 0.38 * Math.cos(Math.atan2(dy, dx) * 32));
    });
    g.each(0, 0, W, gy, (x, y, old) => old * smooth(0, 16, x) * smooth(W, W - 16, x));
    g.figure(RISEN, { x: right, y: gy + 2, k, yaw: PI * 0.5 });
    g.carve(sun(-0.3, -0.55, 0.8, 1.05, 0.2));
  }
  const deathLabel =
    'One human person, body and soul together, stands at the left. At death they separate. The body is laid in the earth and returns to dust. The soul lives: it is shown as a figure of light held in a great hand reaching out of a cloud. ' +
    'The souls of the just are in the hand of God, Wisdom 3:1. At the right, at the final Resurrection, dust and light meet again in the same person, standing with raised hands.';
  function deathDesktop() {
    const g = picture(896, 600);
    const gy = 362;
    death(g, { gy, left: 92, right: 800, k: 1.45, hand: [440, 190, 1.9], sk: 1.05, tomb: [448, 528, 170, 88], bk: 2.5, size: 1, up: [[150, 170], [290, 142]], back: [[560, 60], [790, 60]] });
    g.clear(0, gy + 28, 132, gy + 62);
    g.clear(412, gy + 30, 484, gy + 46, 20);
    g.clear(326, 570, 570, 584, 18);
    return svg(896, 600, deathLabel, g.print() +
      lines(0, gy + 42, ['one person', 'body and soul'], 'ink', 'start') + text(448, gy + 46, 'death', 'ink', 22) +
      text(708, gy - 42, 'Resurrection', 'ink', 22, 'end') + text(708, gy - 17, 'body and soul reunited', 'ink', 16.5, 'end') +
      text(330, 74, 'the soul lives', 'ink', 16.5, 'end') + text(448, 582, 'the body returns to dust', 'ink') +
      lines(448, 262, ['the souls of the just', 'are in the hand of God', 'Wisdom 3:1'], 'scripture', 'middle'));
  }
  function deathPhone() {
    const g = picture(350, 580);
    const gy = 354;
    death(g, { gy, left: 42, right: 300, k: 0.96, hand: [160, 138, 1.2], sk: 0.74, tomb: [175, 510, 108, 62], bk: 1.6, size: 0.75, up: [[10, 190], [36, 104]], back: [[240, 30], [346, 50]] });
    g.clear(0, gy + 22, 134, gy + 54, 16);
    g.clear(152, gy + 66, 198, gy + 74, 14);
    g.clear(58, 190, 286, 240, 14);
    g.clear(128, gy - 50, 254, gy - 20, 12);
    g.clear(48, 544, 302, 558, 14);
    return svg(350, 580, deathLabel, g.print() +
      lines(0, gy + 34, ['one person', 'body and soul'], 'ink', 'start') + text(175, gy + 76, 'death', 'ink') +
      lines(254, gy - 36, ['Resurrection', 'reunited'], 'ink', 'end') +
      text(0, 16, 'the soul lives', 'ink', 16.5, 'start') + text(175, 556, 'the body returns to dust', 'ink') +
      lines(172, 200, ['the souls of the just', 'are in the hand of God', 'Wisdom 3:1'], 'scripture', 'middle'));
  }

  /* 3. The roots. Bare trees standing apart, and the ground cut open beneath them: no root ends alone.
        Deep down, where nobody looks, are lights, and what they give climbs the roots into the tree marked you. */
  function bough(g, x, y, z, a, len, r, level, rand, m, sway, open = 1) {
    const parts = 5;
    for (let i = 0; i < parts; i++) {
      a += (rand() - 0.5) * sway;
      const [x2, y2, r2] = [x + Math.cos(a) * len / parts, y + Math.sin(a) * len / parts, r * 0.9];
      g.limb([x, y, z], [x2, y2, z], r, r2, m, r > 2.5 ? 0.9 : 0, level);
      [x, y, r] = [x2, y2, r2];
      if (level > 0 && i > 0 && i < parts - 1 && rand() > 0.45) bough(g, x, y, z + (rand() - 0.5) * r * 2, a + (rand() > 0.5 ? 1 : -1) * (0.45 + 0.5 * rand()) * open, len * (0.45 + 0.25 * rand()), r * 0.62, level - 1, rand, m, sway, open);
    }
    if (level > 0) for (const s of [-1, 1]) bough(g, x, y, z + s * r, a + s * (0.25 + 0.4 * rand()) * open, len * (0.62 + 0.2 * rand()), r * 0.8, level - 1, rand, m, sway, open);
  }
  // A root between two places, thick where it leaves them, with hair roots along it.
  function root(g, curve, r0, r1, thin, rand, m = () => 0.8, hairs = 5, size = 1) {
    const [s1, s2, z] = [rand() * 99, rand() * 99, rand() * 14];
    const at = (t) => { const [x, y] = along(curve, t); const w = 9 * size * Math.sin(t * PI); return [x + w * (noise(t * 7, s1, 51) - 0.5) * 2, y + w * (noise(t * 8, s2, 52) - 0.5) * 2, z]; };
    const wide = (t) => thin + (r0 - thin) * (1 - t) ** 3.2 + (r1 - thin) * t ** 3.2;
    for (let i = 0; i < 48; i++) g.limb(at(i / 48), at((i + 1) / 48), wide(i / 48), wide((i + 1) / 48), m(i / 48), 0.8, s1);
    for (let i = 0; i < hairs; i++) { const t = 0.15 + 0.7 * rand(); const [x, y] = at(t); bough(g, x, y, z - 4, PI / 2 + (rand() - 0.5) * 2, 34 * size, Math.min(1.5, wide(t) * 0.5), 1, rand, m(t) * 0.75, 0.9); }
  }
  function roots(g, { gy, trees, lights, size, seed, open }) {
    const { W, H } = g;
    g.each(0, gy - 4, W, H, (x, y) => {
      const edge = gy - 1 + 5 * (noise(x / 23, 0, 53) - 0.5) + 2 * (hash(x >> 1, 0, 54) - 0.5);
      if (y < edge) return undefined;
      const d = (y - gy) / (H - gy);
      const bed = noise(x / 50, (y + 12 * noise(x / 70, 0, 55)) / 8, 56);
      const v = (0.03 + 0.15 * smooth(0.5, 0.95, bed) + 0.08 * hash(x >> 1, y >> 1, 57)) * (1 - smooth(0.3, 0.85, d));
      return (v + 0.7 * Math.exp(-(y - edge) / 1.6)) * smooth(0, 24, x) * smooth(W, W - 24, x);
    });
    // Above: what stands apart.
    g.glow(trees[1].x, gy - trees[1].h * 0.6, trees[1].h * 0.5, trees[1].h * 0.62, 0.34);
    for (const t of trees) {
      const rand = random(t.seed);
      const r = t.h * 0.042;
      const m = t === trees[1] ? 1.2 : 0.85;
      g.limb([t.x, gy + 7 * size, 16], [t.x + 1, gy - t.h * 0.1, 0], r * 1.6, r * 1.08, m, 0.9, 4);
      g.limb([t.x, gy + 7 * size, 16], [t.x + 3 * size, gy + 62 * size, 8], r * 1.6, 1.4 * size, m, 0.9, 4);
      bough(g, t.x + 1, gy - t.h * 0.1, 0, -PI / 2, t.h * 0.34, r * 1.1, 4, rand, m, 0.34, open);
    }
    // Below: what joins them. Trunk and root are one piece of stone.
    const rand = random(seed);
    const base = (i, k) => [trees[i].x + k * 6 * size, gy - 5 * size];
    const links = [];
    for (let i = 0; i < trees.length - 1; i++) for (const [deep, lean] of [[58, 0.1], [104, 0.24], [150, 0.04]]) links.push([i, i + 1, deep * size * (0.85 + 0.3 * rand()), lean]);
    links.push([0, 2, 178 * size, 0.2], [1, 3, 190 * size, 0.2]);
    for (const [i, j, deep, lean] of links) {
      const [p, q] = [base(i, 1), base(j, -1)];
      const d = q[0] - p[0];
      root(g, [p, [p[0] + d * lean, gy + deep * 1.25], [q[0] - d * lean, gy + deep * 1.25], q], 7 * size, 7 * size, 2.3 * size, rand, () => 0.75, 4, size);
    }
    root(g, [base(0, -1), [trees[0].x - 30 * size, gy + 50 * size], [trees[0].x - 60 * size, gy + 60 * size], [-10, gy + 120 * size]], 7 * size, 1.5, 1.6 * size, rand, () => 0.7, 4, size);
    root(g, [base(3, 1), [trees[3].x + 30 * size, gy + 50 * size], [trees[3].x + 60 * size, gy + 60 * size], [W + 10, gy + 130 * size]], 7 * size, 1.5, 1.6 * size, rand, () => 0.7, 4, size);
    lights.forEach(([x, y], i) => {
      // A dimmer root to each other tree, a bright one to you.
      trees.forEach((t, j) => {
        if (j === 1 || Math.abs(t.x - x) > W * 0.42) return;
        root(g, [[x, y], [x + (t.x - x) * 0.1, y - 60 * size], [t.x - (t.x - x) * 0.2, gy + 110 * size], base(j, 0)], 2.2 * size, 6.5 * size, 2 * size, rand, (k) => 0.95 - 0.35 * k, 3, size);
      });
    });
    const lamp = (a, b, c, x, y) => {
      let v = 0.16 + 0.72 * Math.max(0, c * 0.6 - b * 0.7 - a * 0.35) * (1 - 0.5 * smooth(gy, H, y));
      for (const [lx, ly] of lights) { const [dx, dy] = [lx - x, ly - y]; const d = Math.hypot(dx, dy, 14); v += 1.3 * Math.max(0, (a * dx + b * dy + c * 14) / d) / (1 + (d / (46 * size)) ** 2); }
      return v;
    };
    const day = sun(-0.55, -0.45, 0.6, 0.95, 0.12);
    g.carve((a, b, c, x, y) => { const t = smooth(gy - 8 * size, gy + 46 * size, y); return day(a, b, c) * (1 - t) + lamp(a, b, c, x, y) * t; });
    for (const [x, y] of lights) {
      const t = trees[1];
      const bend = x < t.x ? -1 : 1;
      root(g, [[x, y], [x - bend * 6 * size, y - 70 * size], [t.x + bend * 34 * size, gy + 130 * size], base(1, bend * 0.5)], 2.6 * size, 7.5 * size, 2.7 * size, rand, () => 1, 0, size);
    }
    g.carve((a, b, c) => 0.38 + 0.75 * Math.max(0, c * 0.8 - b * 0.4), { keep: (x, y) => y > gy + 3 * size });
    for (const [x, y] of lights) {
      g.glow(x, y, 62 * size, 62 * size, 0.75, 2);
      g.each(x - 40 * size, y - 40 * size, x + 40 * size, y + 40 * size, (a, b, old) => { const q = Math.hypot(a - x, b - y) / size; return old + 1.3 * Math.exp(-q / 5) + 0.5 * Math.exp(-q / 14) * (0.5 + 0.5 * Math.cos(Math.atan2(b - y, a - x) * 12)); });
    }
  }
  const rootsLabel =
    'Four bare trees stand apart on a line of ground: family, you, friends, neighbours. This is what we see. The ground is cut away beneath them, and their roots run into one another. ' +
    'Deep among the roots, where we do not see, are three lights: a stranger’s sacrifice, a monk’s prayer, a saint’s prayer. Bright roots climb from them into the tree marked you. Members one of another, Ephesians 4:25.';
  function rootsDesktop() {
    const g = picture(896, 690);
    const gy = 300;
    roots(g, { gy, size: 1.15, seed: 81, open: 0.72, trees: [{ x: 142, h: 218, seed: 3 }, { x: 352, h: 240, seed: 47 }, { x: 572, h: 214, seed: 12 }, { x: 778, h: 226, seed: 17 }], lights: [[170, 556], [448, 572], [726, 556]] });
    const names = [[170, 'a stranger’s sacrifice'], [448, 'a monk’s prayer'], [726, 'a saint’s prayer']];
    g.clear(0, 452, 92, 484, 20);
    g.clear(724, 16, 832, 34, 6);
    g.clear(330, 14, 374, 36, 6);
    return svg(896, 690, rootsLabel, g.print() + text(0, gy - 16, 'what we see', 'ink-faint', 16.5, 'start') + lines(0, 464, ['what we', 'do not see'], 'ink-faint', 'start') + names.map(([x, t], i) => text(x, i === 1 ? 622 : 606, t, 'ink')).join('') +
      text(142, 30, 'family', 'ink') + text(352, 30, 'you', 'ink', 22) + text(572, 30, 'friends', 'ink') + text(778, 30, 'neighbours', 'ink') +
      text(448, 662, 'members one of another', 'scripture', 22) + text(448, 685, 'Ephesians 4:25', 'scripture'));
  }
  function rootsPhone() {
    const g = picture(350, 640);
    const gy = 240;
    roots(g, { gy, size: 0.72, seed: 83, open: 0.5, trees: [{ x: 42, h: 138, seed: 3 }, { x: 128, h: 158, seed: 47 }, { x: 214, h: 136, seed: 12 }, { x: 300, h: 146, seed: 17 }], lights: [[63, 452], [175, 466], [292, 452]] });
    g.clear(178, 72, 250, 88, 5);
    g.clear(244, 48, 350, 64, 5);
    g.clear(106, 38, 150, 62, 5);
    return svg(350, 640, rootsLabel, g.print() + text(175, 14, 'what we see', 'ink-faint') + text(38, 82, 'family', 'ink') + text(128, 56, 'you', 'ink', 22) + text(214, 84, 'friends', 'ink') + text(297, 60, 'neighbours', 'ink') +
      lines(63, 492, ['a stranger’s', 'sacrifice'], 'ink', 'middle') + lines(175, 506, ['a monk’s', 'prayer'], 'ink', 'middle') + lines(292, 492, ['a saint’s', 'prayer'], 'ink', 'middle') +
      text(175, 562, 'what we do not see', 'ink-faint') + text(175, 604, 'members one of another', 'scripture') + text(175, 626, 'Ephesians 4:25', 'scripture'));
  }

  /* 4. The ripple. Black water at night. Faint rings go out from someone bowed down on a rock and reach someone who sees.
        From the one who sees, the rings are light, and they carry on to people far off. */
  function ripple(g, { hy, F, size, sufferer: [ax, ay], witness: [bx, by], people, k: tall }) {
    const { W, H } = g;
    const mid = W / 2;
    const ground = (x, y) => { const s = y - hy; return [(x - mid) / s, F / s]; };
    const screen = (X, Z) => [mid + (X * F) / Z, hy + F / Z];
    const [A, B] = [ground(ax, ay), ground(bx, by)];
    const reach = Math.hypot(A[0] - B[0], A[1] - B[1]);
    const dim = [0.2, 0.34, 0.52, 0.76].map((q) => q * reach * 1.22);
    const step = 1.42;
    const bright = Array.from({ length: 15 }, (_, i) => 0.24 * step ** i);
    const far = people.map(([x, y]) => {
      const [X, Z] = ground(x, y);
      const d = Math.hypot(X - B[0], Z - B[1]);
      const snap = 0.24 * step ** Math.round(Math.log(d / 0.24) / Math.log(step)) / d;
      return screen(B[0] + (X - B[0]) * snap, B[1] + (Z - B[1]) * snap);
    });
    g.each(0, hy - 26 * size, W, H, (x, y) => {
      if (y < hy) return 0.2 * Math.exp((y - hy) / (7 * size)) * Math.sin((x / W) * PI);
      const s = y - hy;
      const [X, Z] = ground(x, y);
      const foot = F / (s * s);
      let v = 0.03 + 0.14 * smooth(0.55, 1, noise(x / 26, y / 2.6, 61)) + 0.16 * Math.exp(-s / 5);
      const slant = (dZ, d) => Math.hypot(1 / s, (foot * dZ) / d) * 0.75; // how much ground one pixel covers across the ring
      const d1 = Math.hypot(X - A[0], Z - A[1]);
      for (const r of dim) { const w = 0.012 + slant(Z - A[1], d1); v += 0.34 * Math.exp(-(((d1 - r) / w) ** 2)); }
      const d2 = Math.hypot(X - B[0], Z - B[1]);
      bright.forEach((r, i) => {
        const w = 0.01 + 0.012 * r + slant(Z - B[1], d2);
        const q = (d2 - r) / w;
        if (q > 3 || q < -9) return;
        const broken = 0.55 + 0.45 * smooth(0.25, 0.6, noise(x / 22, y / 3 + i * 7, 62));
        v += (1.05 / (1 + i * 0.07)) * broken * (Math.exp(-q * q) + (q < 0 ? 0.2 * Math.exp(q / 2.6) : 0));
      });
      return v * smooth(0, 46 * size, x) * smooth(W, W - 46 * size, x) * smooth(H, H - 40 * size, y);
    });
    const rock = (x, y, w, seed, light) => {
      const r = random(seed);
      for (let i = 0; i < 9; i++) { const u = (i / 8 - 0.5) * 2; g.limb([x + u * w, y + w * 0.1 * r(), 0], [x + u * w * 0.8 + 2, y + w * 0.16, 2], w * (0.2 + 0.12 * r()) * (1.1 - 0.5 * u * u), w * 0.2, 0.8); }
      g.carve(light);
      g.each(x - w * 1.3, y + w * 0.2, x + w * 1.3, y + w * 0.75, (a, b, old) => old * (0.25 + 0.75 * smooth(0.7, 1.2, Math.hypot((a - x) / w, (b - y - w * 0.2) / (w * 0.5)))));
    };
    const shine = (x, y, w, len, power) => g.each(x - w, y, x + w, y + len, (a, b, old) => old + power * (1 - (b - y) / len) * clamp(1 - Math.abs(a - x) / w) * (hash(0, b >> 1, x) > 0.35 ? 1 : 0.2));
    // Far off: small, and each one reached by the light.
    for (const [x, y] of far.sort((p, q) => p[1] - q[1])) {
      const k = (y - hy) * tall * 1.3;
      g.glow(x, y - 50 * k, 60 * k + 7, 75 * k + 7, 0.5, 1.5);
      shine(x, y + 1, 9 * k + 2, 55 * k + 5, 0.8);
      g.figure(PERSON, { x, y, k, yaw: Math.atan2(1, bx - x) });
      g.carve((a, b, c) => 0.5 + 0.6 * Math.max(0, c * 0.7 - b * 0.4 + a * Math.sign(bx - x) * 0.4));
    }
    // The one who sees.
    const kb = (by - hy) * tall;
    const from = Math.sign(bx - ax);
    g.glow(bx - 6 * kb, by - 68 * kb, 74 * kb, 74 * kb, 0.55, 1.7);
    shine(bx, by + 10 * kb, 16 * kb, 50 * kb, 0.5);
    rock(bx, by + 2 * kb, 30 * kb, 64, sun(-0.1, -0.8, 0.5, 0.7, 0.05));
    g.figure(WITNESS, { x: bx, y: by, k: kb, yaw: PI * 0.86, pitch: 0.2 });
    g.carve(sun(-0.75, -0.35, 0.45, 0.8, 0.1));
    g.glow(bx - 8 * kb, by - 70 * kb, 20 * kb, 20 * kb, 1.2, 1.3);
    // The one who suffers, lit only from the side of the one who sees.
    const ka = (ay - hy) * tall;
    rock(ax, ay + 4 * ka, 40 * ka, 65, sun(from * 0.5, -0.7, 0.4, 0.5, 0.04));
    g.figure(SUFFERER, { x: ax - 4 * ka, y: ay, k: ka, yaw: -0.35, pitch: 0.2 });
    g.carve(sun(from * 0.65, -0.55, 0.5, 0.85, 0.08));
  }
  const rippleLabel =
    'Dark water at night. One person sits bowed in suffering on a rock. Faint rings spread from there to a second person, who stands and sees, a hand held out and a light woken at the breast. ' +
    'From this second person bright rings of compassion travel on across the water, out to small figures near the horizon: people neither of the first two will ever meet.';
  function rippleDesktop() {
    const g = picture(896, 540);
    ripple(g, { hy: 92, F: 900, size: 1, k: 0.0044, sufferer: [170, 424], witness: [392, 352], people: [[132, 132], [300, 118], [452, 140], [560, 116], [664, 168], [716, 124], [838, 142], [800, 232]] });
    g.clear(112, 474, 228, 488, 20);
    g.clear(352, 396, 436, 410, 18);
    g.clear(610, 330, 714, 344, 20);
    return svg(896, 540, rippleLabel, g.print() + text(170, 487, 'one suffers', 'ink') + text(394, 409, 'one sees', 'ink') + text(662, 343, 'compassion', 'ink') +
      text(896, 30, 'people they will never meet', 'ink', 16.5, 'end'));
  }
  function ripplePhone() {
    const g = picture(350, 560);
    ripple(g, { hy: 96, F: 820, size: 0.7, k: 0.0031, sufferer: [82, 462], witness: [190, 356], people: [[62, 150], [122, 124], [186, 158], [246, 128], [304, 150], [286, 222]] });
    g.clear(26, 504, 138, 518, 14);
    g.clear(150, 388, 232, 402, 12);
    g.clear(232, 300, 332, 314, 12);
    return svg(350, 560, rippleLabel, g.print() + text(82, 517, 'one suffers', 'ink') + text(191, 401, 'one sees', 'ink') + text(282, 313, 'compassion', 'ink') +
      lines(350, 16, ['people they will', 'never meet'], 'ink', 'end'));
  }

  // Drawn when the entry is opened, so the other pages do not wait for the dither.
  const lazy = (phone, desktop) => { let [p, d] = []; return { get phone() { return (p ??= phone()); }, get desktop() { return (d ??= desktop()); } }; };
  window.DIAGRAMS['witnessed-existence/circle'] = lazy(circlePhone, circleDesktop);
  window.DIAGRAMS['witnessed-existence/death'] = lazy(deathPhone, deathDesktop);
  window.DIAGRAMS['witnessed-existence/roots'] = lazy(rootsPhone, rootsDesktop);
  window.DIAGRAMS['witnessed-existence/ripple'] = lazy(ripplePhone, rippleDesktop);
})();

// Witnessed Existence, second part: communion, plaza, thread.
// Drawn 1:1: 350 wide on a phone, 896 on desktop. Each picture is carved as a height map, lit, then set in a Bayer dither in the page's own ink.
window.DIAGRAMS ||= {};
(() => {
  const n = (v) => +v.toFixed(2);
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const svg = (w, h, label, body) =>
    `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}" style="overflow:visible${w > 400 ? `;max-width:${w}px` : ''}" fill="none" stroke-width="1" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const line = (x1, y1, x2, y2, color = 'node', extra = '') => `<path d="M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}" style="stroke:var(--${color})" ${extra}/>`;
  const dot = (x, y, color = 'node', r = 2.5) => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" style="fill:var(--${color})"/>`;
  // Departure Mono: 16.5 for labels, 22 for names. Scripture is blood red and glows.
  const text = (x, y, str, color = 'ink-dim', size = 16.5, anchor = 'middle') =>
    `<text x="${n(x)}" y="${n(y)}" text-anchor="${anchor}" style="font-family:var(--font-label);font-size:${size}px;fill:var(--${color})${color === 'scripture' ? ';text-shadow:var(--scripture-glow)' : ''}">${str}</text>`;
  const lines = (x, y, list, color, anchor, size = 16.5, gap = 21) => list.map((t, i) => text(x, y + i * gap, t, color, size, anchor)).join('');
  // A label's line to the thing it names, cut clean through the picture.
  const leader = (x1, y1, x2, y2) => line(x1, y1, x2, y2, 'bg', 'stroke-width="5"') + line(x1, y1, x2, y2, 'ink') + dot(x2, y2, 'bg', 5) + dot(x2, y2, 'ink', 3);

  const hash = (x, y, k = 0) => {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(k + 11, 974634777);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const noise = (x, y, k) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [f, g] = [x - i, y - j].map((t) => t * t * (3 - 2 * t));
    return (hash(i, j, k) * (1 - f) + hash(i + 1, j, k) * f) * (1 - g) + (hash(i, j + 1, k) * (1 - f) + hash(i + 1, j + 1, k) * f) * g;
  };
  const cloud = (x, y, k) => noise(x, y, k) * 0.55 + noise(x * 2.1, y * 2.1, k + 1) * 0.3 + noise(x * 4.3, y * 4.3, k + 2) * 0.15;

  const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22,
    3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
  // A tone map, 0 to 1, as an image: five greys between the page and its ink, mixed by Bayer.
  function print(W, H, tone) {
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
      const level = Math.min(5, Math.floor(clamp(tone[i]) * 5 + (BAYER[(y & 7) * 8 + (x & 7)] + 0.5) / 66)) / 5;
      for (let c = 0; c < 3; c++) img.data[i * 4 + c] = bg[c] + (ink[c] - bg[c]) * level;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return `<image width="${W}" height="${H}" href="${canvas.toDataURL()}" style="image-rendering:pixelated"/>`;
  }

  /* Carving. z is the height of the stone towards us, lum how much light it gives back. */
  function block(W, H) {
    const z = new Float32Array(W * H).fill(-99);
    const lum = new Float32Array(W * H).fill(1);
    const each = (x0, y0, x1, y1, f, light = 1) => {
      for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, y1); y++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, x1); x++) {
        const i = y * W + x;
        const v = f(x + 0.5, y + 0.5, z[i]);
        if (v !== undefined && v !== z[i]) { z[i] = v; lum[i] = typeof light === 'number' ? light : light(x, y); }
      }
    };
    // A tapered limb, with folds of cloth running along it.
    const limb = (x1, y1, r1, x2, y2, r2, d, light = 1, fold = 0, count = 5) => {
      const m = Math.max(r1, r2);
      const [dx, dy] = [x2 - x1, y2 - y1];
      const len = dx * dx + dy * dy || 1;
      const root = Math.sqrt(len);
      each(Math.min(x1, x2) - m, Math.min(y1, y2) - m, Math.max(x1, x2) + m + 1, Math.max(y1, y2) + m + 1, (x, y, old) => {
        const t = clamp(((x - x1) * dx + (y - y1) * dy) / len);
        const r = r1 + (r2 - r1) * t;
        const [ex, ey] = [x - x1 - dx * t, y - y1 - dy * t];
        const q = r * r - ex * ex - ey * ey;
        if (q <= 0) return old;
        const s = (ex * dy - ey * dx) / root / r;
        return Math.max(old, d + Math.sqrt(q) * 0.9 + (fold ? fold * Math.sin(s * count + t * 1.4 + x1) * (0.35 + 0.65 * t) : 0));
      }, light);
    };
    const dent = (x, y, r, depth) => each(x - r * 2, y - r * 2, x + r * 2 + 1, y + r * 2 + 1, (px, py, old) => old - depth * Math.exp(-((px - x) ** 2 + (py - y) ** 2) / (r * r)));
    // Light it: slope, a soft shade in the hollows, and cast shadow.
    function shade(from, steep = 1, reach = 22) {
      const tone = new Float32Array(W * H);
      const sum = new Float64Array((W + 1) * (H + 1));
      for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { row += Math.max(-30, z[y * W + x]); sum[(y + 1) * (W + 1) + x + 1] = sum[y * (W + 1) + x + 1] + row; } }
      const mean = (x, y, r) => {
        const [a, b, c, e] = [Math.max(0, x - r), Math.max(0, y - r), Math.min(W, x + r + 1), Math.min(H, y + r + 1)];
        return (sum[e * (W + 1) + c] - sum[b * (W + 1) + c] - sum[e * (W + 1) + a] + sum[b * (W + 1) + a]) / ((c - a) * (e - b));
      };
      const at = (x, y) => z[clamp(y, 0, H - 1) * W + clamp(x, 0, W - 1)];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const h = z[i];
        if (h < -90) continue;
        const gx = clamp((at(x + 1, y) - at(x - 1, y)) / 2, -3, 3) * steep;
        const gy = clamp((at(x, y + 1) - at(x, y - 1)) / 2, -3, 3) * steep;
        const [lx, ly, lz] = from(x, y);
        const size = Math.hypot(gx, gy, 1);
        const lit = Math.max(0, (-gx * lx - gy * ly + lz) / size);
        const flat = Math.hypot(lx, ly) || 1;
        let open = 1;
        for (let s = 2; s < reach; s += 2) {
          const over = at(Math.round(x + (lx / flat) * s), Math.round(y + (ly / flat) * s)) - h - (lz / flat) * s;
          if (over > 0) open = Math.min(open, 1 - clamp(over / 4));
          if (!open) break;
        }
        const hollow = clamp(1 - (mean(x, y, 5) - h) * 0.07, 0.15, 1.15);
        tone[i] = lum[i] * hollow * (0.1 + 0.92 * lit * (0.18 + 0.82 * open));
      }
      return tone;
    }
    return { z, lum, each, limb, dent, shade };
  }
  // How far inside a pointed arch of half-span s a point is (negative outside).
  const within = (x, y, ax, spring, foot, s, tall) => {
    if (y > foot) return -99;
    const dx = Math.abs(x - ax);
    if (y > spring) return s - dx;
    const h = s * tall;
    const R = (s * s + h * h) / (2 * s);
    return R - Math.hypot(dx + R - s, spring - y);
  };

  // Carved people, 100 tall, feet at the origin. d is the way they turn: 1 right, -1 left.
  function person(b, { x, y, k, d = 1, pose = 'joined', veil = 0, halo = 0, light = 1, z = 0, beard = 0, seed = 0 }) {
    const limb = (x1, y1, r1, x2, y2, r2, h, fold = 0, count = 5, l = light) =>
      b.limb(x + x1 * d * k, y - y1 * k, r1 * k, x + x2 * d * k, y - y2 * k, r2 * k, z + h * k, l, fold * k, count);
    const head = (hx, hy, r = 7.4) => {
      if (halo) b.each(x + hx * d * k - 15 * k, y - hy * k - 15 * k, x + hx * d * k + 15 * k, y - hy * k + 15 * k, (px, py, old) => {
        const q = Math.hypot(px - x - hx * d * k, py - y + hy * k) / k;
        return q > 14 ? old : Math.max(old, z + (q > 11.6 ? 4 : 1.5 + 0.7 * Math.cos(Math.atan2(py - y + hy * k, px - x - hx * d * k) * 16)) * k);
      }, light * 1.1);
      if (veil) { limb(hx - 1.4, hy + 1, r + 1.5, hx - 2.5, hy - 8, r + 1.5, -0.5, 0.5, 5); limb(hx - 3, hy - 8, r + 1, hx - 7, hy - 22, r - 1, -1, 0.8, 5); } else limb(hx - 1.3, hy + 1.6, r + 0.6, hx - 2, hy - 3, r - 0.6, -0.6, 0.5, 9, light * 0.7);
      limb(hx, hy, r - 1.2, hx + 0.6, hy - 3.6, r - 2.6, 2.6, 0, 5, light * 1.15);
      limb(hx, hy - 10, 3.4, hx, hy - 6, 3.4, 0);
      if (beard) limb(hx + 0.8, hy - 5, 3.9, hx + 1.2, hy - 9, 1.8, 4.6, 0.5, 8, light * 0.75);
      if (k > 0.75) limb(hx + 1, hy + 0.2, 0.7, hx + 1.4, hy - 2.4, 1, 6.6, 0, 5, light * 1.15);
    };
    const hands = (hx, hy) => limb(hx - 1, hy - 3, 2.3, hx + 1, hy + 4, 1.5, 10, 0, 5, light * 1.15);
    if (pose === 'kneel') {
      limb(-20, 4, 4, -2, 7, 8, 0, 0.8, 6);
      limb(1, 38, 9.5, 1, 11, 13.5, 1, 1.5, 8);
      limb(-5, 42, 7, -11, 12, 8, 0, 1.2, 6);
      limb(1, 57, 9, 1, 38, 9.6, 2, 0.9, 6);
      limb(-7, 58, 5, 8, 58, 4.8, 2);
      limb(7, 57, 4.7, 11, 43, 4.4, 5, 0.6, 4);
      limb(11, 43, 4.2, 17, 54, 3, 7, 0.4, 4);
      hands(18, 58);
      head(3.5, 75);
      return;
    }
    // Skirts and mantle.
    limb(0, 50, 11.6, 0, 9, 16.5 + seed, 0, 2.3, 8);
    limb(-4, 62, 9, -10, 14, 10, 1.5, 2, 6);
    limb(0, 74, 9.4, 0, 48, 11.6, 1.5, 1, 7);
    limb(-9.5, 74, 5.4, 9.5, 74, 5.2, 1);
    limb(-8, 73, 5.6, 9, 46, 6.5, 4, 1.1, 5);
    if (pose === 'raise') {
      limb(10, 73, 4.8, 19, 66, 4.2, 4, 0.6, 4); limb(19, 66, 4.2, 25, 84, 2.7, 6, 0.5, 4); limb(25, 84, 2.3, 27, 91, 1.5, 7, 0, 5, light * 1.15);
      limb(-10, 73, 4.8, -14, 61, 4.2, 3, 0.6, 4); limb(-14, 61, 4, 2, 66, 2.8, 8, 0.5, 4);
    } else if (pose === 'orant') {
      for (const s of [-1, 1]) { limb(10 * s, 73, 4.8, 19 * s, 62, 4.3, 3, 0.6, 4); limb(19 * s, 62, 4.2, 24 * s, 82, 2.7, 5, 0.5, 4); limb(24 * s, 82, 2.3, 25 * s, 89, 1.5, 6, 0, 5, light * 1.15); }
    } else {
      limb(10.5, 72, 4.8, 13, 57, 4.4, 3, 0.6, 4); limb(13, 57, 4.2, 6, 65, 3, 8, 0.4, 4);
      limb(-10.5, 72, 4.8, -13, 57, 4.4, 3, 0.6, 4); limb(-13, 57, 4.2, 3, 65, 3, 8, 0.4, 4);
      hands(5, 69);
    }
    head(2, 92);
  }
  // Christ in Majesty: enthroned, blessing, the Gospel book on his knee. Feet at the origin, head at 95.
  function christ(b, x, y, k) {
    const limb = (x1, y1, r1, x2, y2, r2, h, fold = 0, count = 5, l = 1) => b.limb(x + x1 * k, y - y1 * k, r1 * k, x + x2 * k, y - y2 * k, r2 * k, 6 + h * k, l, fold * k, count);
    // Flat work in his own measure: f(u, v) gives a height, or nothing.
    const slab = (u0, v0, u1, v1, f, l = 1) => b.each(x + u0 * k, y - v1 * k, x + u1 * k, y - v0 * k, (px, py, old) => {
      const h = f((px - x) / k, (y - py) / k);
      return h === undefined ? old : Math.max(old, 6 + h * k);
    }, l);
    // Colour laid on the stone, for what is too small to carve.
    const paint = (u, v, ru, rv, l) => b.each(x + (u - ru) * k, y - (v + rv) * k, x + (u + ru) * k, y - (v - rv) * k, (px, py, old) => (Math.hypot((px - x - u * k) / ru, (py - y + v * k) / rv) < k ? old + 0.01 : old), l);

    // The throne: a round-headed back, two posts, a seat and a footstool.
    slab(-25, 0, 25, 84, (u, v) => {
      const q = v > 60 ? 24 - Math.hypot(u, v - 60) : 24 - Math.abs(u);
      if (q < 0) return undefined;
      return q < 3 ? 1.5 : q < 4.5 ? -2.5 : -1 + 0.8 * Math.cos(u * 1.1) * Math.cos(v * 1.1);
    }, 0.5);
    for (const s of [-1, 1]) {
      limb(27 * s, 2, 2.6, 27 * s, 56, 2.4, 2, 0, 5, 0.8);
      limb(27 * s, 60, 3.6, 27 * s, 60.1, 3.6, 2, 0, 5, 0.95);
      for (const v of [3, 20, 38, 54]) limb(25 * s, v, 1.5, 29 * s, v, 1.5, 4, 0, 5, 0.95);
    }
    slab(-26, 34, 26, 40, (u, v) => (Math.abs(v - 37) > 2 ? 6 : 4.5), 0.8);
    slab(-21, 0, 21, 4.5, (u, v) => (v > 3 ? 15 : 13), 0.85);

    // The halo, with its cross.
    slab(-19, 76, 19, 114, (u, v) => {
      const q = Math.hypot(u, v - 95);
      if (q > 18) return undefined;
      const bar = (Math.abs(u) < 1.7 + q * 0.08 && v > 95) || Math.abs(v - 95) < 1.7 + q * 0.08;
      return q > 15.8 ? 5 : bar ? 4.5 : 1;
    }, 1.1);

    // The tunic: from the lap it falls over the knees to the feet.
    limb(0, 42, 11, 0, 9, 12, -1, 1.1, 9, 0.7);
    for (const s of [-1, 1]) {
      limb(6 * s, 46, 8, 11.5 * s, 39, 7.6, 5, 0.5, 5, 0.85);
      limb(11.5 * s, 39, 7.6, 10.5 * s, 9, 7.8, 5, 1, 8, 0.85);
      limb(6.5 * s, 5.5, 2.5, 7.5 * s, 2.8, 2.3, 14, 0, 5, 1.25);
    }
    limb(0, 74, 11.5, 0, 50, 11.5, 2, 0.8, 9, 0.8);
    limb(-11, 75, 5.6, 11, 75, 5.6, 3, 0, 5, 0.85);
    // The mantle: over his left shoulder, across the breast, and gathered over the lap.
    limb(11, 76, 5.4, -8, 52, 6, 7.5, 1, 6, 1.1);
    slab(-18, 16, 17, 50, (u, v) => { // swags hanging from knee to knee, deeper as they go down
      const t = clamp((49 - v) / 22);
      const p = v + (4 + 6 * t) * (1 - ((u + 1) / 17) ** 2);
      if (p > 50 || p < 32) return undefined;
      return 15.5 - 0.022 * (u + 1) ** 2 + 1.3 * Math.sin(p * 1.25) - 2 * smooth(35, 32, p);
    }, 1.05);
    limb(13, 43, 6.5, 15, 15, 4.5, 8.5, 1.1, 7, 1.1);

    // His right hand, raised in blessing.
    limb(-14, 74, 5.4, -21, 59, 5, 4, 0.7, 5, 0.9);
    limb(-21, 59, 5, -22, 71, 3.9, 8, 0.6, 5, 0.9);
    limb(-22, 73, 2.3, -22, 78, 2.7, 10, 0, 5, 1.3);
    limb(-22.9, 79, 1.1, -23.3, 86, 0.9, 11, 0, 5, 1.3);
    limb(-20.9, 79, 1.1, -20.7, 86, 0.9, 11, 0, 5, 1.3);
    limb(-19.6, 76, 1, -18.2, 79.5, 0.9, 11, 0, 5, 1.3);
    // His left arm, and the book it holds.
    limb(14, 74, 5.4, 21, 58, 5.2, 4, 0.8, 5, 1.05);
    limb(21, 58, 5, 17, 50, 4, 9, 0.7, 5, 1.05);
    slab(4, 47, 18, 66, (u, v) => {
      const [p, q] = [Math.abs(u - 11), Math.abs(v - 56.5)];
      return 18 - 1.2 * clamp(Math.max(p - 5.8, q - 8.3));
    }, 1.05);
    slab(4, 47, 5.6, 66, () => 18.2, 0.35); // its spine
    paint(11.6, 57, 0.8, 5, 0.25);
    paint(11.6, 58.6, 3.2, 0.8, 0.25);
    limb(18.5, 51, 2.2, 14, 50, 1.7, 17.5, 0, 5, 1.3);

    // The head: long hair parted at the middle, beard, and a face left smooth, without features.
    limb(0, 98, 8, 0, 92, 7.8, 3, 0.4, 9, 0.5);
    for (const s of [-1, 1]) limb(6.3 * s, 95, 3, 8 * s, 80, 2.8, 7, 0.4, 6, 0.5);
    limb(0, 84, 3.4, 0, 80, 4, 8, 0, 5, 0.9);
    slab(-6, 84, 6, 103, (u, v) => { // the face in low relief, so no side of it is lost in shadow
      const q = Math.hypot(u / 5.4, (v - 94) / 7.6);
      return q > 1 ? undefined : 12.5 + 1.6 * (1 - q * q);
    }, 1.15);
    limb(0, 88, 4.2, 0, 83.5, 2.2, 10.4, 0.3, 8, 0.5);
  }

  /* 1. Communion. One portal, three rows of people, Christ at its head.
        Smoke goes up from the altar on earth, through the dead being purified and past the saints, to him; his light comes down on all three. */
  function portal({ W, H, cx, half, rim, spring, tall, foot, lord, saints, dead, living, rows, panels, altar, smoke, k }) {
    const b = block(W, H);
    const inner = half - rim;
    const top = spring - half * tall;
    // The arch: orders of moulding, then the field cut back behind it.
    b.each(cx - half - 1, top - 2, cx + half + 1, foot, (x, y) => {
      const q = within(x, y, cx, spring, foot, half, tall);
      if (q < 0) return undefined;
      if (q >= rim) return -14;
      const t = q / rim;
      const along = y > spring ? y : spring - Math.atan2(spring - y, Math.abs(x - cx) + half * 0.5) * half * 1.3;
      if (t < 0.24) return 12 + 5 * Math.sin((t / 0.24) * Math.PI);
      if (t < 0.62) { // a running leaf
        const u = (t - 0.43) / 0.19;
        const v = ((along / (11 * k)) % 1 + 1) % 1 - 0.5;
        return 4 + 7 * Math.max(0, 1 - Math.hypot(u * 1.05, v * 2.1 + u * 0.5)) + (Math.abs(u) > 0.86 ? 3 : 0);
      }
      return 8 - 14 * ((t - 0.62) / 0.38) + 4 * Math.abs(Math.sin(((t - 0.62) / 0.38) * Math.PI * 2));
    }, 0.72);
    // Sills: each row stands on one, and its words are cut into it.
    for (const [y0, y1] of rows) b.each(cx - half * 1.02, y0, cx + half * 1.02, y1, (x, y, old) => {
      if (within(x, Math.min(y, foot - 1), cx, spring, foot, half * 1.02, tall) < 0) return undefined;
      const e = Math.min(y - y0, y1 - y);
      return Math.max(old, e < 3 * k ? 15 : e < 6 * k ? 6 : 9);
    }, (x, y) => (Math.min(y + 0.5 - y0, y1 - y - 0.5) < 3 * k ? 0.7 : 0));
    // The altar and its censer.
    const { x: ax, y: ay, s } = altar;
    b.each(ax - 25 * s, ay - 36 * s, ax + 25 * s, ay, (x, y, old) => {
      const v = (ay - y) / s;
      const u = Math.abs(x - ax) / s;
      if (v > 31) return Math.max(old, 15);
      if (u > 21) return old;
      const arch = within(((u + 7) % 14) - 7, -v, 0, -17, 0, 4.6, 1.5);
      return Math.max(old, v > 28 || v < 4 ? 12 : arch > 0 ? 3 : 10);
    }, 0.95);
    b.limb(ax, ay - 41 * s, 5.5 * s, ax, ay - 41 * s, 5.5 * s, 8, 1.2);
    b.limb(ax - 3 * s, ay - 37.5 * s, 1.6 * s, ax + 3 * s, ay - 37.5 * s, 1.6 * s, 10, 1.1);
    b.each(ax - 7 * s, ay - 43 * s, ax + 7 * s, ay - 41 * s, (x, y, old) => Math.max(old, 8 + 7 * s), 1.4);

    for (const p of saints) person(b, { halo: 1, light: 1, ...p });
    for (const p of dead) person(b, { light: 0.62, ...p });
    for (const p of living) person(b, { light: 0.9, ...p });
    const head = [lord.x, lord.y - 78 * lord.k];
    christ(b, lord.x, lord.y, lord.k);
    // The sills again, where robes hang over them.
    for (const [y0, y1] of rows) b.each(cx - inner, y0, cx + inner, y1, (x, y) => { const e = Math.min(y - y0, y1 - y); return e < 3 * k ? 15 : e < 6 * k ? 6 : 9; }, (x, y) => (Math.min(y + 0.5 - y0, y1 - y - 0.5) < 3 * k ? 0.7 : 0));

    // Every light in the picture comes from him.
    const tone = b.shade((x, y) => {
      const [dx, dy] = [head[0] - x, head[1] - y];
      const far = Math.hypot(dx, dy) || 1;
      const a = smooth(40 * k, 130 * k, far) * 0.85;
      return [(dx / far) * a - 0.62 * (1 - a), (dy / far) * a - 0.5 * (1 - a) - 0.08, 0.5];
    }, 1, Math.round(16 + 8 * k));

    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const [dx, dy] = [x + 0.5 - head[0], y + 0.5 - head[1]];
      const far = Math.hypot(dx, dy);
      const inside = within(x, y, cx, spring, foot, inner, tall);
      const field = b.z[i] < -10 && inside > 0;
      // The light falling: rays that fan out and reach the ground.
      const a = Math.atan2(dy, dx);
      const beam = 0.45 * noise(a * 17, 0, 31) + 0.55 * noise(a * 43, 0, 32);
      const sill = rows.some(([a, c]) => y >= a && y < c);
      const fall = inside > 0 && !sill ? (1.1 * clamp(1 - far / (150 * k)) ** 1.6 + 0.3 * smooth(0.42, 0.8, beam) * clamp(1.15 - far / (H * 0.95))) * (0.5 + 0.9 * beam) : 0;
      const glow = sill ? 0.9 : 0.6 + 0.45 * clamp(1 - far / (H * 0.62)) + 0.35 * smooth(0.5, 0.8, beam) * smooth(40 * k, 150 * k, far);
      tone[i] = tone[i] * glow * (field ? 0.55 : 1) + (field ? fall : fall * 0.16);
      // The dead are half in the dark still, and clearer towards him.
      for (const row of [dead.row]) if (inside > 0 && y > row[0] && y < row[1]) {
        const v = (y - row[0]) / (row[1] - row[0]);
        const veil = smooth(0.35, 1, v + (cloud(x / (9 * k), y / (34 * k), 41) - 0.5) * 0.8);
        tone[i] *= 1 - 0.9 * veil;
      }
      tone[i] *= 0.9 + 0.2 * hash(x >> 1, y >> 1, 6);
      if (tone[i] > 0.55) tone[i] = 0.55 + 0.45 * (1 - Math.exp(-(tone[i] - 0.55) / 0.45));
    }
    // Smoke: threads drawn up along a path, turning on themselves.
    const puff = new Float32Array(W * H);
    for (const { path: pts, wide, power = 1, seed } of smoke) {
      const total = pts.length - 1;
      const at = (t) => {
        const f = clamp(t) * total;
        const i = Math.min(total - 1, Math.floor(f));
        const u = f - i;
        const g = (j, c) => pts[clamp(i + j, 0, total)][c];
        return [0, 1].map((c) => 0.5 * (2 * g(0, c) + (g(1, c) - g(-1, c)) * u + (2 * g(-1, c) - 5 * g(0, c) + 4 * g(1, c) - g(2, c)) * u * u + (3 * g(0, c) - g(-1, c) - 3 * g(1, c) + g(2, c)) * u ** 3));
      };
      const strands = Math.round(16 + 12 * k);
      for (let s = 0; s < strands; s++) {
        const o = (s + 0.5) / strands * 2 - 1;
        const steps = Math.round(1500 * k + 300);
        for (let j = 0; j <= steps; j++) {
          const t = j / steps;
          const [px, py] = at(t);
          const w = wide * (0.12 + 0.88 * smooth(0, 0.3, t)) * (1 - 0.45 * smooth(0.75, 1, t));
          const turn = Math.sin(t * 9 + o * 2.2 + seed) * 0.55 + Math.sin(t * 21 + o * 3.7 + seed * 2) * 0.22;
          const x = px + w * (o * 0.55 + turn * 0.75) + (noise(t * 16, s * 0.35, 51 + seed) - 0.5) * w * 1.3;
          const y = py + w * 0.35 * Math.cos(t * 17 + o * 3 + seed);
          const i = Math.round(y) * W + Math.round(x);
          if (x < 0 || x >= W || y < 0 || y >= H) continue;
          puff[i] += power * 0.16 * (0.35 + 0.65 * noise(t * 11, s * 0.7, 61 + seed)) * (1 - 0.35 * t) * smooth(1, 0.93, t);
        }
      }
    }
    // Soften the smoke once, then lay it over the stone.
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      const behind = y < rows[0][0] && b.z[i] > -10 ? 0.25 : 1; // it passes behind the saints
      const v = puff[i] * 0.34 + (puff[i - 1] + puff[i + 1] + puff[i - W] + puff[i + W]) * 0.115 + (puff[i - W - 1] + puff[i - W + 1] + puff[i + W - 1] + puff[i + W + 1]) * 0.05;
      const s = 1 - Math.exp(-v * 3.2 * behind);
      tone[i] = tone[i] * (1 - 0.55 * s) + 0.95 * s;
    }
    // Words sit on clear ground.
    for (const [x0, y0, x1, y1] of panels) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) tone[y * W + x] = 0;
    return print(W, H, tone);
  }
  const communionLabel =
    'One great carved portal with three rows of people, one Church in three states, and Christ enthroned at its head. At the top, saints in glory stand on either side of him and intercede for us. In the middle, the dead being purified, whom our prayer can help. ' +
    'At the foot, the faithful on earth gather at an altar; they pray for the dead and ask the saints to intercede. Smoke rises from a censer on the altar through all three rows to Christ, Apocalypse 8:3-4, and light comes down from him on everyone.';
  function communionDesktop() {
    const [W, H, cx] = [896, 936, 448];
    const two = (list) => list.flatMap(({ dx, ...p }) => [{ x: cx - dx, d: 1, ...p }, { x: cx + dx, d: -1, ...p, veil: p.pair ?? p.veil }]);
    const dead = Object.assign(two([{ dx: 268, y: 590, k: 1.02, pose: 'joined', veil: 1, pair: 0 }, { dx: 196, y: 578, k: 1.06, pose: 'raise', veil: 0, pair: 1, z: 3 }, { dx: 122, y: 592, k: 1.02, pose: 'joined', pair: 0, z: 1 }, { dx: 54, y: 578, k: 1.04, pose: 'raise', veil: 1, pair: 0, z: 4 }]), { row: [452, 566] });
    const art = portal({
      W, H, cx, half: 344, rim: 34, spring: 400, tall: 1.1, foot: 850, k: 1, lord: { x: cx, y: 384, k: 1.95 },
      saints: two([{ dx: 284, y: 384, k: 0.82, pose: 'joined', veil: 1, pair: 0 }, { dx: 232, y: 384, k: 1.02, pose: 'raise', veil: 0, pair: 1, z: 2, beard: 0 }, { dx: 172, y: 384, k: 1.14, pose: 'joined', veil: 0, pair: 0, z: 3, beard: 1 }, { dx: 112, y: 384, k: 1.22, pose: 'raise', veil: 1, pair: 0, z: 5 }]),
      dead,
      living: two([{ dx: 276, y: 764, k: 1.2, pose: 'joined', veil: 0, pair: 1 }, { dx: 236, y: 764, k: 0.72, pose: 'joined', veil: 1, pair: 0, z: 6 }, { dx: 192, y: 764, k: 1.24, pose: 'raise', veil: 1, pair: 0, z: 2, beard: 0 }, { dx: 104, y: 764, k: 1.26, pose: 'kneel', veil: 0, pair: 1, z: 6 }]),
      rows: [[384, 448], [566, 630], [764, 850]], altar: { x: cx, y: 764, s: 1.25 },
      panels: [[cx - 104, 392, cx + 104, 441], [cx - 130, 578, cx + 130, 621], [cx - 160, 774, cx + 160, 842]],
      smoke: [
        { path: [[448, 708], [446, 680], [404, 648], [306, 638], [264, 590], [284, 528], [330, 470], [312, 410], [352, 330], [404, 268]], wide: 17, seed: 1 },
        { path: [[449, 708], [452, 676], [494, 646], [594, 636], [634, 584], [620, 522], [572, 466], [588, 404], [546, 328], [494, 262]], wide: 17, seed: 4 },
      ],
    });
    return svg(W, H, communionLabel, art +
      text(0, 201, 'Christ', 'ink', 22, 'start') + text(0, 224, 'the one head', 'ink-dim', 16.5, 'start') + leader(137, 194, cx - 38, 194) +
      text(cx, 412, 'Saints in glory', 'ink') + text(cx, 433, 'intercede for us') +
      text(cx, 594, 'The dead being purified', 'ink') + text(cx, 615, 'our prayer can help them') +
      text(cx, 793, 'The faithful on earth', 'ink') + lines(cx, 814, ['pray for the dead, and ask', 'the saints to intercede'], 'ink-dim', 'middle') +
      text(104, 888, 'Smoke: prayer rising', 'ink', 16.5, 'start') + text(104, 911, 'Apocalypse 8:3-4', 'scripture', 16.5, 'start') +
      text(792, 888, 'Light: grace descending', 'ink', 16.5, 'end'));
  }
  function communionPhone() {
    const [W, H, cx] = [350, 760, 175];
    const two = (list) => list.flatMap(({ dx, ...p }) => [{ x: cx - dx, d: 1, ...p }, { x: cx + dx, d: -1, ...p, veil: p.pair ?? p.veil }]);
    const dead = Object.assign(two([{ dx: 122, y: 442, k: 0.84, pose: 'joined', veil: 1, pair: 0 }, { dx: 76, y: 434, k: 0.9, pose: 'raise', veil: 0, pair: 1, z: 3 }, { dx: 26, y: 440, k: 0.86, pose: 'joined', veil: 1, pair: 0, z: 1 }]), { row: [332, 428] });
    const art = portal({
      W, H, cx, half: 174, rim: 17, spring: 270, tall: 1.18, foot: 650, k: 0.62, lord: { x: cx, y: 272, k: 1.29 },
      saints: two([{ dx: 134, y: 272, k: 0.66, pose: 'joined', veil: 1, pair: 0 }, { dx: 100, y: 272, k: 0.8, pose: 'joined', veil: 0, pair: 1, z: 2 }, { dx: 66, y: 272, k: 0.88, pose: 'raise', veil: 1, pair: 0, z: 4 }]),
      dead,
      living: two([{ dx: 130, y: 574, k: 0.8, pose: 'joined', veil: 0, pair: 1 }, { dx: 102, y: 574, k: 0.48, pose: 'joined', veil: 1, pair: 0, z: 5 }, { dx: 62, y: 574, k: 0.92, pose: 'kneel', veil: 1, pair: 0, z: 5 }]),
      rows: [[272, 330], [428, 486], [574, 650]], altar: { x: cx, y: 574, s: 0.86 },
      panels: [[cx - 88, 277, cx + 88, 326], [cx - 128, 438, cx + 128, 479], [cx - 142, 579, cx + 142, 646]],
      smoke: [
        { path: [[175, 535], [173, 515], [140, 499], [56, 492], [24, 450], [38, 404], [64, 360], [66, 300], [110, 236], [146, 196]], wide: 9, seed: 1 },
        { path: [[175, 535], [178, 513], [214, 498], [298, 490], [326, 444], [310, 396], [286, 356], [284, 298], [240, 232], [206, 192]], wide: 9, seed: 4 },
      ],
    });
    return svg(W, H - 20, communionLabel, art +
      text(cx, 20, 'Christ', 'ink', 22) + text(cx, 43, 'the one head') +
      text(cx, 297, 'Saints in glory', 'ink') + text(cx, 318, 'intercede for us') +
      text(cx, 453, 'The dead being purified', 'ink') + text(cx, 474, 'our prayer can help them') +
      text(cx, 597, 'The faithful on earth', 'ink') + lines(cx, 618, ['pray for the dead, and ask', 'the saints to intercede'], 'ink-dim', 'middle') +
      text(0, 682, 'Smoke: prayer rising', 'ink', 16.5, 'start') + text(0, 704, 'Apocalypse 8:3-4', 'scripture', 16.5, 'start') +
      text(0, 732, 'Light: grace descending', 'ink', 16.5, 'start'));
  }

  /* 2. The plaza. A town laid out as a clock: seven streets for seven days, the church and its bell at the centre.
        A height map of the town, seen from a hill to the south. */
  function town({ W, H, cx, oy, k, R, S, rows, fade, soft, groups }) {
    const C = Math.sqrt(1 - S * S); // S is how high the eye stands
    const near = Math.round(fade * 1.02);
    const far = Math.round(fade * 1.02);
    const D = near + far;
    const ht = new Float32Array(W * D);
    const id = new Int16Array(W * D).fill(-1);
    const all = [];
    const cell = (x, y) => (Math.round(y) + near) * W + Math.round(x + cx);
    const safe = (x, y) => { const [i, j] = [Math.round(x + cx), Math.round(y) + near]; return i < 0 || j < 0 || i >= W || j >= D ? 0 : ht[j * W + i]; };
    // A building: x, y, turn, width, depth, wall height, and a roof over local (u, v).
    function build(o) {
      const index = all.push(o) - 1;
      [o.c, o.s] = [Math.cos(o.a || 0), Math.sin(o.a || 0)];
      const r = Math.hypot(o.w, o.d) / 2 + 2;
      for (let y = Math.floor(o.y - r); y <= o.y + r; y++) for (let x = Math.floor(o.x - r); x <= o.x + r; x++) {
        if (x + cx < 0 || x + cx >= W || y + near < 0 || y + near >= D) continue;
        const u = (x - o.x) * o.c + (y - o.y) * o.s;
        const v = -(x - o.x) * o.s + (y - o.y) * o.c;
        if (o.round ? Math.hypot(u, v) > o.w / 2 : Math.abs(u) > o.w / 2 || Math.abs(v) > o.d / 2) continue;
        const h = o.h + (o.roof ? o.roof(u, v) : 0);
        const i = cell(x, y);
        if (h > ht[i]) { ht[i] = h; id[i] = index; }
      }
    }
    const gable = (half, rise) => (u, v) => rise * (1 - Math.abs(v) / half);
    const gableU = (half, rise) => (u) => rise * (1 - Math.abs(u) / half);
    const DAY = (Math.PI * 2) / 7;
    // Houses in rings, leaving a street for every day. The angle runs clockwise from the south.
    rows.forEach((r, j) => {
      let a = 0.01 + j * 0.13;
      let c = 0;
      while (a < Math.PI * 2) {
        const w = (25 + 17 * hash(j, c, 71)) * k;
        const mid = a + w / 2 / r;
        a += (w + (hash(j, c, 72) > 0.7 ? 5 : 1) * k) / r;
        c++;
        const off = Math.abs(mid - Math.round(mid / DAY) * DAY) * r;
        const wide = (Math.round(mid / DAY) % 7 ? 9 : 17) * k;
        if (off < wide + w * 0.42) continue;
        if (hash(j, c, 73) > 1.12 - j * 0.1) continue;
        const front = Math.cos(mid) > 0.35 ? 0.72 : 1;
        const d = (22 + 7 * hash(j, c, 74)) * k;
        const turned = hash(j, c, 75) > 0.72;
        const rise = (7 + 5 * hash(j, c, 76)) * k;
        build({ x: -Math.sin(mid) * (r + (hash(j, c, 78) - 0.5) * 5 * k), y: -Math.cos(mid) * (r + (hash(j, c, 78) - 0.5) * 5 * k), a: -mid, w, d, h: (17 + 15 * hash(j, c, 77)) * k * front, roof: turned ? gableU(w / 2, rise) : gable(d / 2, rise), kind: 'house', seed: j * 100 + c });
      }
    });
    // The church: bell tower over the door, nave, transept and dome.
    const [fy, t] = [-4 * k, 17 * k];
    build({ x: 0, y: fy + 46 * k, w: 62 * k, d: 72 * k, h: 26 * k, roof: gableU(31 * k, 8 * k), kind: 'nave' });
    build({ x: 0, y: fy + 46 * k, w: 38 * k, d: 72 * k, h: 42 * k, roof: gableU(19 * k, 14 * k), kind: 'nave' });
    build({ x: 0, y: fy + 60 * k, w: 96 * k, d: 30 * k, h: 38 * k, roof: gable(15 * k, 12 * k), kind: 'nave' });
    for (const q of [-1, 1]) build({ x: q * 24 * k, y: fy + 8 * k, w: 12 * k, d: 12 * k, h: 46 * k, roof: (u, v) => 20 * k * (1 - Math.max(Math.abs(u), Math.abs(v)) / (6 * k)), kind: 'pier' });
    build({ x: 0, y: fy + 4 * k, w: t * 2 + 5 * k, d: t * 2, h: 62 * k, kind: 'porch' });
    build({ x: 0, y: fy + 4 * k, w: t * 2, d: t * 2 - 4 * k, h: 112 * k, kind: 'tower' });
    build({ x: 0, y: fy + 4 * k, w: t * 2 + 5 * k, d: t * 2, h: 0, kind: 'cornice' });
    for (const u of [-1, 1]) for (const v of [-1, 1]) build({ x: u * (t - 3 * k), y: fy + 4 * k + v * (t - 5 * k), w: 6 * k, d: 6 * k, h: 114 * k, roof: (a, b) => 15 * k * (1 - Math.max(Math.abs(a), Math.abs(b)) / (3 * k)), kind: 'spire' });
    build({ x: 0, y: fy + 4 * k, w: 25 * k, d: 25 * k, h: 112 * k, round: 1, roof: (u, v) => 52 * k * (1 - Math.hypot(u, v) / (12.5 * k)), kind: 'spire' });
    // Stalls in an arc on the east side, trees on the west.
    const stalls = [];
    for (const [i, [u, v]] of [[0.4, 0.5], [0.68, 0.3], [0.52, 0.02], [0.8, -0.14]].entries()) {
      const [x, y] = [u * R, v * R];
      stalls.push([x, y]);
      build({ x, y, w: 30 * k, d: 17 * k, h: 16 * k, roof: (g, w) => 8 * k * (0.5 + w / (17 * k)), kind: 'stall', seed: i });
    }
    for (const [a, q] of [[0.36, 0.84], [0.5, 0.86], [0.64, 0.86], [0.78, 0.84]]) {
      const [x, y] = [-Math.sin(a * Math.PI) * R * q, -Math.cos(a * Math.PI) * R * q];
      build({ x, y, w: 21 * k, d: 21 * k, h: 11 * k, round: 1, roof: (u, v) => Math.sqrt(Math.max(0, (10.5 * k) ** 2 - u * u - v * v)) * 1.1 + (hash(u >> 1, v >> 1, 79) - 0.5) * 5 * k, kind: 'tree' });
    }

    // Evening light from the south-west; the church and the stalls give their own.
    const L = [-0.66, -0.36, 0.62];
    const shadow = (x, y, z) => {
      for (let s = 2; s < 74 * k; s += 2 + s * 0.06) if (safe(x + L[0] * s * 1.2, y + L[1] * s * 1.2) > z + L[2] * s * 1.2 + 0.6) return 0;
      return 1;
    };
    const lamps = [[0, fy - 24 * k, 44 * k, 0.75], ...stalls.map(([x, y]) => [x - 2 * k, y - 15 * k, 21 * k, 0.6])];
    const tone = new Float32Array(W * H);
    const depth = new Float32Array(W * H).fill(1e9);
    const arch = (u, z, half, spring) => Math.abs(u) < half && z > 0 && (z < spring || Math.hypot(u, z - spring) < half);
    const ringing = (d) => { // the bell, going out over everything
      let v = 0;
      for (let i = 1; i < 9; i++) { const q = (d - (28 + i * (19 + i * 2.4)) * k) / (1.1 + i * 0.12); v += Math.exp(-q * q) * (1 - i * 0.085); }
      return v;
    };
    const street = (x, y) => {
      const r = Math.hypot(x, y);
      const a = Math.atan2(-x, -y);
      const day = Math.round(a / DAY);
      return { r, a, day: (day + 7) % 7, off: Math.abs(a - day * DAY) * r };
    };
    for (let i = 0; i < W; i++) {
      const x = i - cx;
      let cur = H;
      for (let j = 0; j < D && cur > 0; j++) {
        const y = j - near;
        const h = ht[j * W + i];
        const top = Math.ceil(oy - y * S - h * C);
        if (top >= cur) continue;
        const o = all[id[j * W + i]];
        const before = j ? ht[(j - 1) * W + i] : 0;
        const { r, day, off, a } = street(x, y);
        const gone = fade * (0.9 + 0.22 * (cloud(a * 5 + 9, r / 60, 81) - 0.5) + 0.08 * (hash(x >> 2, y >> 2, 82) - 0.5));
        const seen = smooth(gone, gone * soft, r);
        const ring = ringing(Math.hypot(x, y)) * smooth(1, 0.7, r / fade);
        let warm = 0;
        for (const [lx, ly, lr, p] of lamps) warm += p / (1 + ((x - lx) ** 2 + (y - ly) ** 2) / (lr * lr)) ** 1.8;
        let surface;
        for (let p = cur - 1; p >= Math.max(0, top); p--) {
          const z = (oy - y * S - p) / C;
          let v;
          if (o && h - before > 2 && z < h - 0.8) {
            // A wall. Which face, and how far along it?
            const [u, w] = [(x - o.x) * o.c + (y - o.y) * o.s, -(x - o.x) * o.s + (y - o.y) * o.c];
            const side = o.round ? 2 : Math.abs(u) / o.w > Math.abs(w) / o.d ? 1 : 0;
            const nor = side === 2 ? [u / (o.w / 2), w / (o.w / 2)] : side ? [Math.sign(u) * o.c, Math.sign(u) * o.s] : [Math.sign(w) * -o.s, Math.sign(w) * o.c];
            const face = Math.max(0, nor[0] * L[0] + nor[1] * L[1]);
            const lit = face * 1.15 * shadow(x + nor[0] * 1.5, y + nor[1] * 1.5, z);
            const e = side === 1 ? w : u;
            v = 0.1 + 0.85 * lit + warm * 0.5 * Math.exp(-z / (26 * k));
            const q = z / k;
            const g = e / k;
            if (o.kind === 'house') {
              const win = ((g + 50 + o.seed * 3) % 9) - 4.5;
              if (Math.abs(win) < 1.5 && ((q > 5 && q < 10) || (q > 15 && q < 20 && h > 23 * k))) v = hash(Math.floor((g + 50 + o.seed * 3) / 9), o.seed + (q > 12 ? 50 : 0), 83) > 0.55 ? 0.95 : 0.02;
              if (h - z < 1.6 * k) v *= 0.3;
            } else if (o.kind === 'porch') {
              if (Math.hypot(g, q - 47) < 8.6) { const m = Math.hypot(g, q - 47); const b = Math.cos(Math.atan2(q - 47, g) * 8); v = m > 7.2 ? 0.95 : m < 2 || b > 0.72 || Math.abs(m - 4.6) < 0.5 ? 0.25 : 1; }
              else if (arch(g, q, 11, 19)) v = arch(g, q, 6.4, 17) ? 1.15 : arch(g, q, 8.6, 18) ? 0.25 : 0.72;
              else if (Math.abs(q - 34) < 1 || q > 59) v = 0.9;
              else if (Math.abs(Math.abs(g) - 16) < 1.4) v *= 1.5;
            } else if (o.kind === 'tower') {
              if (arch(g, q - 77, 8.4, 17)) { // the bell
                const bq = q - 79;
                const half = bq < 2 ? 6 : 3.3 + 1.9 * clamp(1 - (bq - 2) / 11) ** 2;
                v = bq > 0 && bq < 14 && Math.abs(g) < half ? 1.05 - Math.abs(g + 1.5) * 0.07 : Math.abs(g) < 1 && bq > -2 && bq < 0 ? 1 : 0.02;
              } else if (arch(g, q - 75, 10.6, 19)) v = 0.95;
              else if (Math.abs(q - 72) < 1.1 || q > 108.5) v = 0.95;
              else if (Math.abs(Math.abs(g) - 14.5) < 1.2) v *= 1.45;
            } else if (o.kind === 'nave') {
              if (side === 0 && nor[1] < 0) v *= 0.9;
              if (h - z < 2 * k) v = Math.max(v, 0.6);
            } else if (o.kind === 'stall') {
              const post = Math.abs(Math.abs(g) - 14) < 1;
              if (q > 12) v = Math.floor((g + 30) / 5) % 2 ? 1 : 0.22; // the awning's edge
              else if (q < 5.5) v = 0.75 - 0.2 * (Math.floor(g + 40) % 4 === 0);
              else v = post ? 0.9 : Math.hypot(g - 2, q - 8.6) < 1.9 || (Math.abs(g - 2) < 2.4 && q < 7) ? 0.04 : 0.55 + 0.35 * Math.exp(-Math.abs(g + 6) / 5);
            } else if (o.kind === 'tree') v = q < 7 ? (Math.abs(g) < 1.4 ? 0.5 : 0.03) : 0.25 + 0.4 * lit;
            v = v * seen + ring * 0.22 * seen;
          } else {
            if (surface === undefined) {
              const gx = clamp((safe(x + 1, y) - safe(x - 1, y)) / 2, -2, 2);
              const gy = clamp((safe(x, y + 1) - safe(x, y - 1)) / 2, -2, 2);
              const lit = Math.max(0, (-gx * L[0] - gy * L[1] + L[2]) / Math.hypot(gx, gy, 1)) * (0.12 + 0.88 * shadow(x, y, h + 1));
              if (!o) {
                // The ground: paving in courses, parted into the seven days.
                surface = 0.07 + 0.2 * lit;
                if (r < R * 1.02) {
                  const course = Math.abs((r / (11 * k)) % 1 - 0.5) > 0.44 || Math.abs(off) < 0.7;
                  surface = (0.1 + 0.2 * lit) * (course ? 0.35 : 0.9 + 0.25 * hash(Math.floor(r / (11 * k)), Math.floor((a * r) / (9 * k)), 84));
                } else surface *= 1.1;
                if (day === 0 && y < 0) surface += 0.34 * smooth(20 * k, 12 * k, off) * (0.55 + 0.45 * smooth(fade, R * 0.4, r)); // Sunday
                surface += warm * 0.55;
              } else {
                const [u, w] = [(x - o.x) * o.c + (y - o.y) * o.s, -(x - o.x) * o.s + (y - o.y) * o.c];
                surface = 0.06 + 0.78 * lit;
                if (o.kind === 'house' || o.kind === 'nave') surface *= Math.floor((Math.abs(gx * o.c + gy * o.s) > 0.25 ? w : u) / (1.6 * k) + 400) % 2 ? 1.06 : 0.74;
                if (o.kind === 'stall') surface = Math.abs(u) > o.w / 2 - 1.2 || w > o.d / 2 - 1.5 ? 0.02 : Math.floor((u / k + 30) / 5) % 2 ? 1 : 0.22;
                if (o.kind === 'tree') surface = (0.05 + 0.75 * lit) * (0.6 + 0.7 * hash(x, y, 85));
              }
              surface = (surface * (1 - 0.35 * ring) + ring * (o ? 0.3 : 0.5)) * seen;
            }
            v = surface;
          }
          tone[p * W + i] = v;
          depth[p * W + i] = y;
        }
        cur = top;
      }
    }
    // People, standing in it. Each is [x, y, turn, kind] on the ground.
    const plot = (px, py, y, v) => {
      const [i, j] = [Math.round(px), Math.round(py)];
      if (i < 0 || j < 0 || i >= W || j >= H || depth[j * W + i] < y - 1.5) return;
      tone[j * W + i] = v;
    };
    const capsule = (x1, y1, r1, x2, y2, r2, y, v, pad) => {
      const m = Math.max(r1, r2) + pad;
      const [dx, dy] = [x2 - x1, y2 - y1];
      const len = dx * dx + dy * dy || 1;
      for (let py = Math.floor(Math.min(y1, y2) - m); py <= Math.max(y1, y2) + m; py++) for (let px = Math.floor(Math.min(x1, x2) - m); px <= Math.max(x1, x2) + m; px++) {
        const q = clamp(((px - x1) * dx + (py - y1) * dy) / len);
        const r = r1 + (r2 - r1) * q + pad;
        const ex = px - x1 - dx * q;
        if (ex * ex + (py - y1 - dy * q) ** 2 < r * r) plot(px, py, y, pad ? v : clamp(v * (0.98 - 0.42 * (ex / r)), 0, 1.1));
      }
    };
    const people = groups({ R, k, fy, stalls }).sort((p, q) => q[1] - p[1]);
    const size = Math.max(k, 0.66);
    for (const [x, y, d, kind = 'man'] of people) {
      const s = size * (kind === 'child' ? 0.62 : 1);
      const [px, py] = [cx + x, oy - y * S];
      const at = (u, v) => [px + u * d * s, py - v * s];
      // The shadow lies to the north-east.
      for (let q = 0; q < 15 * s; q += 0.5) for (const o of [-1, 0, 1]) { const i = Math.round(py - q * 0.3) * W + Math.round(px + q * 0.9 + o * 0.6); if (depth[i] < 1e8) tone[i] *= 0.45; }
      const parts = kind === 'woman' ? [[0, 9, 2, 0, 1, 3.9], [0, 13, 1.9, 0, 9, 2], [0, 17.2, 2.1, -0.6, 15.5, 2.4]]
        : [[0, 8, 2.1, 1.4, 0.6, 1.2], [0, 8, 2.1, -1.6, 0.6, 1.2], [0, 13, 2.6, 0, 8, 2.2], [0, 17.4, 2.1, 0, 17.3, 2.1]];
      if (kind === 'greet') parts.push([1, 13, 1, 6.4, 12.4, 0.8]);
      if (kind === 'hand') parts.push([1, 12, 0.9, 5.4, 7.6, 0.7]);
      if (kind === 'hat') parts.push([-2.6, 18.5, 0.6, 2.6, 18.5, 0.6]);
      if (kind === 'basket') parts.push([1, 12, 0.9, 4, 8.5, 0.8], [3, 7, 1.7, 6, 7, 1.7]);
      for (const pad of [1, 0]) for (const [a, b2, r1, c, e, r2] of parts) capsule(...at(a, b2), r1 * s, ...at(c, e), r2 * s, y, pad ? 0.02 : 1.05, pad);
    }
    for (let i = 0; i < W * H; i++) if (tone[i] > 0.6) tone[i] = 0.6 + 0.4 * (1 - Math.exp(-(tone[i] - 0.6) / 0.35));
    return { art: print(W, H, tone), at: (x, y, z = 0) => [cx + x, oy - y * S - z * C], stalls };
  }
  const gathering = (many, reach) => ({ R, k, fy, stalls }) => {
    const s = Math.max(k, 0.66);
    const out = [];
    // Up Sunday's street, to the door.
    for (let i = 0; i < many; i++) {
      const y = mix(fy - 30 * k, -R * reach, i / (many - 1));
      const q = (hash(i, 1, 91) - 0.5) * 20 * k;
      out.push([q - 6 * s, y, q > 0 ? -1 : 1, ['man', 'woman', 'hat', 'woman'][i % 4]]);
      if (i % 3) out.push([q + 5 * s, y - 3 * k, -1, ['woman', 'child', 'man'][i % 3]]);
    }
    const family = (x, y) => out.push([x - 9 * s, y, 1, 'hand'], [x - 1.5 * s, y - 2, 1, 'child'], [x + 6 * s, y, -1, 'woman'], [x + 13 * s, y - 3, -1, 'child']);
    family(-R * 0.52, -R * 0.42);
    family(-R * 0.62, R * 0.1);
    // Neighbours who did not plan to meet.
    const meet = (x, y, a = 'greet', b = 'greet') => out.push([x - 6.5 * s, y, 1, a], [x + 6.5 * s, y, -1, b]);
    meet(R * 0.42, -R * 0.62);
    if (k > 1) meet(-R * 0.3, -R * 0.78, 'hat', 'greet');
    for (const [i, [x, y]] of stalls.entries()) out.push([x - 9 * s, y - 15 * k, 1, i % 2 ? 'woman' : 'basket'], ...(i % 2 ? [] : [[x - 1 * s, y - 16 * k, 1, 'child']]));
    out.push([-R * 0.4, R * 0.36, 1, 'basket'], [-R * 0.84, -R * 0.14, 1, 'hat']);
    return out;
  };
  const plazaLabel =
    'A town seen from a hill at evening, laid out like a clock. At the centre stands a church with its bell ringing; the sound goes out in rings over the plaza and the roofs. Seven streets, one for each day of the week, run out from the plaza, and Sunday’s street is lit and full of people walking to Mass. ' +
    'Around the church, in the plaza, there are food stands with customers, families with children, and neighbours meeting by chance.';
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const days = (cx, oy, rx, ry) => DAYS.map((d, i) => { const a = ((i + 1) * Math.PI * 2) / 7; return text(cx - Math.sin(a) * rx, oy + Math.cos(a) * ry + 6, d, 'ink-faint'); }).join('');
  // A bent line from a word on clear ground to the thing in the picture.
  const bent = (...pts) => {
    const d = 'M' + pts.map(([x, y]) => `${n(x)} ${n(y)}`).join('L');
    const [x, y] = pts[pts.length - 1];
    return `<path d="${d}" style="stroke:var(--bg)" stroke-width="5"/><path d="${d}" style="stroke:var(--ink)"/>` + dot(x, y, 'bg', 5) + dot(x, y, 'ink', 3);
  };
  function plazaDesktop() {
    const [W, H, cx, oy, k, R] = [896, 742, 448, 398, 1.56, 214];
    const t = town({ W, H, cx, oy, k, R, S: 0.6, rows: [246, 293, 341, 388], fade: 408, soft: 0.76, groups: gathering(11, 1.75) });
    const at = (u, v, z) => t.at(u * R, v * R, z * k);
    const [fam, met, sale, floor, tip] = [at(-0.52, -0.42, 24), at(0.42, -0.62, 24), at(0.68, 0.3, 26), at(-0.42, 0.12, 0), t.at(0, 0, 168 * k)];
    return svg(W, H, plazaLabel, t.art + days(cx, oy, 424, 276) +
      text(cx, 26, 'Mass', 'ink', 22) + text(cx, 50, 'a social clock') + line(cx, 62, cx, tip[1] - 6, 'ink') +
      text(floor[0] - 60, 50, 'the plaza', 'ink', 16.5, 'end') + bent([floor[0] - 50, 44], [floor[0], 44], floor) +
      text(sale[0] + 60, 50, 'food stands', 'ink', 16.5, 'start') + bent([sale[0] + 50, 44], [sale[0], 44], sale) +
      text(fam[0] - 60, H - 24, 'families', 'ink', 16.5, 'end') + bent([fam[0] - 50, H - 30], [fam[0], H - 30], fam) +
      text(met[0] + 60, H - 24, 'neighbours', 'ink', 16.5, 'start') + bent([met[0] + 50, H - 30], [met[0], H - 30], met) +
      text(cx, H - 24, 'Sunday', 'ink'));
  }
  function plazaPhone() {
    const [W, H, cx, oy, k, R] = [350, 440, 175, 244, 0.8, 98];
    const t = town({ W, H, cx, oy, k, R, S: 0.74, rows: [113, 133], fade: 152, soft: 0.9, groups: gathering(6, 1.42) });
    const at = (u, v, z) => t.at(u * R, v * R, z * k);
    const [fam, met, sale, floor, tip] = [at(-0.52, -0.42, 25), at(0.42, -0.62, 31), at(0.8, -0.14, 26), at(-0.3, -0.03, 0), t.at(0, 0, 168 * k)];
    return svg(W, H, plazaLabel, t.art + days(cx, oy, 159, 134) +
      text(cx, 22, 'Mass', 'ink', 22) + text(cx, 46, 'a social clock') + line(cx, 56, cx, tip[1] - 4, 'ink') +
      text(0, 84, 'the plaza', 'ink', 16.5, 'start') + bent([48, 92], [48, floor[1]], floor) +
      text(350, 84, 'food stands', 'ink', 16.5, 'end') + bent([300, 92], [300, sale[1]], sale) +
      text(0, H - 8, 'families', 'ink', 16.5, 'start') + bent([42, H - 24], [42, H - 36], [fam[0], H - 36], fam) +
      text(350, H - 8, 'neighbours', 'ink', 16.5, 'end') + bent([met[0] + 40, H - 24], [met[0] + 40, met[1]], met) +
      text(cx, H - 8, 'Sunday', 'ink'));
  }

  /* 3. The thread. A great hanging, woven whole: a ring of people joined hand to hand round one light, by a single thread.
        Only the patch where you stand is lit. The cartoon is drawn flat, then every stitch of it is woven. */
  function weave({ W, H, cell, cols, count, tree, cy, R, you, glow, top, bottom, side }) {
    const rowsOf = Math.floor((bottom - top) / cell);
    const canvas = document.createElement('canvas');
    canvas.width = cols;
    canvas.height = rowsOf;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    const grey = (v) => `rgb(${Math.round(v * 255)},0,0)`; // red is the cloth, green is the thread
    const mx = cols / 2;
    const fill = (v, f) => { g.fillStyle = grey(v); g.beginPath(); f(); g.fill(); };
    const ink = (v, w, f) => { g.strokeStyle = grey(v); g.lineWidth = w; g.beginPath(); f(); g.stroke(); };
    g.lineCap = g.lineJoin = 'round';
    g.fillStyle = grey(0.2);
    g.fillRect(0, 0, cols, rowsOf);
    // Ground: small stars in a lattice.
    for (let y = 3; y < rowsOf; y += 6) for (let x = 3 + (y % 12 === 3 ? 0 : 5); x < cols; x += 10) fill(0.42, () => { g.rect(x, y - 1, 1, 3); g.rect(x - 1, y, 3, 1); });
    // Border: a vine between two bands.
    const edge = 9;
    for (const [q, v, w] of [[1, 0.75, 1], [edge + 1, 0.75, 1], [edge - 1.5, 0.4, 1]]) ink(v, w, () => g.rect(q + 0.5, q + 0.5, cols - 2 * q - 1, rowsOf - 2 * q - 1));
    const along = (len, place) => { for (let i = 0; i < Math.round(len / 8); i++) { const a = ((i + 0.5) * len) / Math.round(len / 8); place(a, i % 2 ? 1 : -1); } };
    const leaf = (x, y, r) => fill(0.68, () => g.ellipse(x, y, 2.6, 1.3, r, 0, 7));
    along(cols - 2 * edge, (a, s) => { leaf(edge + a, 4.8 + s, s * 0.7); leaf(edge + a, rowsOf - 4.8 + s, s * 0.7); });
    along(rowsOf - 2 * edge, (a, s) => { leaf(4.8 + s, edge + a, 1.57 + s * 0.7); leaf(cols - 4.8 + s, edge + a, 1.57 + s * 0.7); });
    // Corners: a tree with birds in it.
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      g.save();
      g.translate(mx + sx * (mx - edge - 2 - 15 * tree), sy < 0 ? edge + 3 + 26 * tree : rowsOf - edge - 4);
      g.scale(tree, tree);
      ink(0.6, 1.8, () => { g.moveTo(0, 0); g.lineTo(0, -12); });
      for (let i = 0; i < 34; i++) { // leaves, filling a round crown
        const [a, q] = [i * 2.4, Math.sqrt((i + 0.5) / 34)];
        fill(0.5 + 0.45 * hash(i, 3, 102), () => g.ellipse(Math.cos(a) * q * 9.5, -16 + Math.sin(a) * q * 8.5, 1.9, 1, hash(i, 4, 102) * 3.1, 0, 7));
      }
      for (const q of [-1, 1]) fill(0.95, () => { g.ellipse(q * 13, -3, 3.2, 1.9, -q * 0.3, 0, 7); g.arc(q * 10.4, -5.4, 1.3, 0, 7); });
      g.restore();
    }
    // The medallion and the light at its centre.
    fill(0.1, () => g.arc(mx, cy, R + 17, 0, 7));
    for (const [q, v, w] of [[R + 17, 0.85, 1.3], [R + 8.5, 0.6, 1]]) ink(v, w, () => g.arc(mx, cy, q, 0, 7));
    const core = R * 0.3;
    for (let i = 0; i < count * 2; i++) {
      const a = (i * Math.PI) / count;
      const far = core * (i % 2 ? 1.25 : 1.65);
      fill(i % 2 ? 0.55 : 0.95, () => { g.moveTo(mx + Math.cos(a - 0.11) * core * 0.72, cy + Math.sin(a - 0.11) * core * 0.72); g.lineTo(mx + Math.cos(a) * far, cy + Math.sin(a) * far); g.lineTo(mx + Math.cos(a + 0.11) * core * 0.72, cy + Math.sin(a + 0.11) * core * 0.72); });
    }
    fill(1, () => g.arc(mx, cy, core * 0.55, 0, 7));
    ink(0.9, 1, () => g.arc(mx, cy, core * 0.72, 0, 7));
    // The people, heads to the light. Figure height is f stitches.
    const f = R * 0.52;
    const turn = (Math.PI * 2) / count;
    const hand = R - f * 0.1; // how far out the hands meet
    for (let i = 0; i < count; i++) {
      g.save();
      g.translate(mx, cy);
      g.rotate(i * turn);
      const base = R + 5.5;
      const shade = [0.72, 0.95, 0.6, 0.85][i % 4];
      const w = f * 0.24;
      const reach = Math.sin(turn / 2) * hand;
      const join = Math.cos(turn / 2) * hand;
      for (const q of [-1, 1]) ink(shade, Math.max(1.5, f * 0.09), () => { g.moveTo(q * w * 0.5, base - f * 0.66); g.lineTo(q * reach * 0.62, base - f * 0.5); g.lineTo(q * reach, join); });
      fill(shade, () => { g.moveTo(-w * 0.62, base - f * 0.7); g.lineTo(w * 0.62, base - f * 0.7); g.lineTo(w * (i % 2 ? 1.3 : 0.85), base); g.lineTo(-w * (i % 2 ? 1.3 : 0.85), base); });
      ink(shade * 0.35, 1, () => { g.moveTo(0, base - f * 0.5); g.lineTo(0, base); if (i % 2) { g.moveTo(-w, base - f * 0.16); g.lineTo(w, base - f * 0.16); } });
      fill(1, () => g.arc(0, base - f * 0.83, f * 0.125, 0, 7));
      g.restore();
    }
    // One thread through all of them: hand to hand, then out into the plait.
    g.strokeStyle = 'rgb(0,255,0)';
    g.globalCompositeOperation = 'lighter';
    g.lineWidth = 1.1;
    g.beginPath();
    for (let j = 0; j <= count * 40; j++) {
      const a = Math.PI / 2 + (j / 40) * turn;
      const u = (j % 40) / 40;
      const q = mix(hand, R + 5.5 - f * 0.56, Math.sin(u * Math.PI * 2 + Math.PI / 2) * 0.5 + 0.5);
      g[j ? 'lineTo' : 'moveTo'](mx + Math.cos(a) * q, cy + Math.sin(a) * q);
    }
    g.stroke();
    g.globalCompositeOperation = 'source-over';
    for (const q of [0, 1]) ink(q ? 0.8 : 0.5, 1.3, () => { for (let j = 0; j <= 720; j++) { const a = (j / 360) * Math.PI; const w = R + 12.8 + 2.6 * Math.sin(a * count * 2 + q * Math.PI); g[j ? 'lineTo' : 'moveTo'](mx + Math.cos(a) * w, cy + Math.sin(a) * w); } });
    const px = g.getImageData(0, 0, cols, rowsOf).data;

    const tone = new Float32Array(W * H);
    const left = Math.round((W - cols * cell) / 2);
    const [yx, yy] = [left + you[0] * cell, top + you[1] * cell];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const q = Math.hypot(x - yx, y - yy);
      const lamp = smooth(glow, glow * 0.62, q + (cloud(x / 26, y / 26, 101) - 0.5) * 22);
      const halo = 0.16 * Math.exp(-((q / (glow * 1.5)) ** 2));
      // The cloth hangs in soft folds.
      const sway = Math.sin(x / (W * 0.032) + Math.sin(y / 150) * 0.6) * 0.5 + Math.sin(x / (W * 0.013) + 2) * 0.2;
      const drop = Math.round((1 - Math.abs(Math.sin((x / W) * Math.PI * 4))) * 5 * smooth(top + 90, top, y) * -1);
      const cx2 = Math.floor((x - left) / cell);
      const cy2 = Math.floor((y - top - drop) / cell);
      const [fx, fy] = [((x - left) % cell + 0.5) / cell, (((y - top - drop) % cell + cell) % cell + 0.5) / cell];
      const worn = Math.abs(x - W / 2) / (W / 2) + (cloud(x / 40, y / 60, 103) - 0.5) * 0.35;
      const dim = (0.66 + 0.24 * sway) * smooth(1.06, 0.66, worn * side);
      const bare = y > bottom - (4 + 9 * hash(cx2, 1, 104)) * cell * 0.6;
      if (cx2 < 0 || cx2 >= cols || cy2 < 0) continue;
      if (cy2 >= rowsOf || bare) { // the warp, hanging loose
        const end = bottom + (10 + 26 * hash(cx2, 2, 105));
        if (y < end && Math.abs(fx - 0.5) < 0.3) tone[y * W + x] = (0.5 * dim + 0.6 * lamp) * (1 - clamp((y - bottom) / (end - bottom)) * 0.7);
        continue;
      }
      const i = (cy2 * cols + cx2) * 4;
      const thread = px[i + 1] / 255;
      const v = Math.max(px[i] / 255, 0);
      const over = (cx2 + cy2) & 1;
      const bump = Math.sin(fx * Math.PI) ** 0.6 * Math.sin(fy * Math.PI) ** 0.9;
      const twist = 0.85 + 0.3 * (((fx + fy * (over ? 1 : -1)) % 1 + 1) % 1);
      const knit = (0.28 + 0.85 * bump * (over ? 1 : 0.78)) * twist;
      let t = v * knit * (dim * 0.95 + halo + 0.72 * lamp);
      if (thread > 0.25) t = Math.max(t, thread * (0.5 + 0.6 * bump) * (0.62 * smooth(1.06, 0.66, worn * side) + 0.75 * lamp));
      tone[y * W + x] = t;
    }
    // The rod it hangs from.
    for (let y = top - 9; y < top - 2; y++) for (let x = left - 10; x < W - left + 10; x++) if (x >= 0 && x < W) {
      const v = (y - top + 9) / 7;
      tone[y * W + x] = (0.75 - 0.65 * v) * smooth(1.2, 0.5, Math.abs(x - W / 2) / (W / 2));
    }
    for (let x = left + 4; x < W - left; x += cell * 6) for (let y = top - 11; y < top + 3; y++) for (let q = 0; q < 3; q++) if (x + q < W) tone[y * W + x + q] = 0.5 * smooth(1.2, 0.5, Math.abs(x - W / 2) / (W / 2));
    return { art: print(W, H, tone), you: [yx, yy] };
  }
  const threadLabel =
    'A great tapestry hangs in the dark. Woven in it, faintly, a ring of people stand hand in hand around a central light, and one thread runs through all of them. Only one patch is lit, where a single figure, you, stands; the hands it holds go off into the dark. From inside one life we see our own stretch of thread. God sees the whole weave. ' +
    'Now I know in part, 1 Corinthians 13:12.';
  function threadDesktop() {
    const [W, H] = [896, 700];
    const [cell, cols, cy, R] = [4, 212, 70, 42];
    const t = weave({ W, H, cell, cols, count: 12, tree: 1.15, cy, R, you: [106, cy + R - 6], glow: 84, top: 14, bottom: 582, side: 1 });
    return svg(W, H, threadLabel, t.art + text(448, 660, 'you', 'ink', 22) + text(448, 684, 'your own stretch of thread') + bent([448, 638], [448, t.you[1] + 52]) +
      text(0, 660, 'Now I know in part', 'scripture', 22, 'start') + text(0, 684, '1 Corinthians 13:12', 'scripture', 16.5, 'start') +
      text(896, 660, 'God sees', 'ink', 22, 'end') + text(896, 684, 'the whole weave', 'ink-dim', 16.5, 'end'));
  }
  function threadPhone() {
    const [W, H] = [350, 680];
    const [cell, cols, cy, R] = [3, 114, 75, 34];
    const t = weave({ W, H, cell, cols, count: 10, tree: 0.66, cy, R, you: [57, cy + R - 5], glow: 52, top: 50, bottom: 500, side: 0.9 });
    return svg(W, H, threadLabel, t.art + text(175, 20, 'God sees the whole weave', 'ink') +
      text(175, 568, 'you', 'ink', 22) + text(175, 592, 'your own stretch of thread') + bent([175, 546], [175, t.you[1] + 34]) +
      text(175, 642, 'Now I know in part', 'scripture', 22) + text(175, 667, '1 Corinthians 13:12', 'scripture'));
  }

  // Drawn when the entry is opened, so the other pages do not wait.
  const lazy = (phone, desktop) => ({ get phone() { return phone(); }, get desktop() { return desktop(); } });
  window.DIAGRAMS['witnessed-existence/communion'] = lazy(communionPhone, communionDesktop);
  window.DIAGRAMS['witnessed-existence/plaza'] = lazy(plazaPhone, plazaDesktop);
  window.DIAGRAMS['witnessed-existence/thread'] = lazy(threadPhone, threadDesktop);
})();
