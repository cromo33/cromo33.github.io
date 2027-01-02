// window.DIAGRAMS['epektasis/<id>'] = { phone: '<svg>', desktop: '<svg>' }
// Drawn 1:1 with the page: 350 wide on a phone, 896 on desktop (capped there, so the dither stays even). No ids, so both can sit in the DOM.
window.DIAGRAMS ||= {};
(() => {
  const n = (v) => +v.toFixed(2);
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const svg = (w, h, label, body) =>
    `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}" style="overflow:visible${w > 400 ? `;max-width:${w}px` : ''}" fill="none" stroke-width="1" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const path = (d, color = 'node', extra = '') => `<path d="${d}" style="stroke:var(--${color})" ${extra}/>`;
  const line = (x1, y1, x2, y2, color = 'node', extra = '') => path(`M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}`, color, extra);
  const ring = (x, y, r, color = 'node', extra = '') =>
    `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" style="stroke:var(--${color})" ${extra}/>`;
  const dot = (x, y, color = 'node', r = 2.5) => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" style="fill:var(--${color})"/>`;
  const chevron = (x, y, deg, color = 'ink', s = 5) =>
    `<path d="M${-s} ${-s}L0 0L${-s} ${s}" transform="translate(${n(x)} ${n(y)}) rotate(${n(deg)})" style="stroke:var(--${color})" stroke-width="1.5"/>`;
  // Departure Mono: 16.5 for labels, 22 for names. Scripture is blood red and glows.
  const glyphs = (x, y, str, color, size, anchor) =>
    `<text x="${n(x)}" y="${n(y)}" text-anchor="${anchor}" style="font-family:var(--font-label);font-size:${size}px;fill:var(--${color})${color === 'scripture' ? ';text-shadow:var(--scripture-glow)' : ''}">${str}</text>`;
  // The font has no ἐ, so its breathing is drawn over ε on the font's own pixel grid. Glyphs are 7 pixels wide, 11 to the em.
  function text(x, y, str, color = 'ink-dim', size = 16.5, anchor = 'middle') {
    const px = size / 11;
    const x0 = x - { start: 0, middle: 0.5, end: 1 }[anchor] * str.length * 7 * px;
    let d = '';
    [...str].forEach((c, i) => {
      if (c === 'ἐ') for (const [a, b, w] of [[3, 10, 2], [4, 9, 1], [3, 8, 1]]) d += `M${n(x0 + (i * 7 + a) * px)} ${n(y - b * px)}h${w * px}v${px}h${-w * px}z`;
    });
    const glow = color === 'scripture' ? ';filter:drop-shadow(0 0 3px var(--scripture))' : '';
    return glyphs(x, y, str.replace(/ἐ/g, 'ε'), color, size, anchor) + (d && `<path d="${d}" style="fill:var(--${color})${glow}"/>`);
  }
  const lines = (x, y, list, color, anchor, size = 16.5, gap = 21) =>
    list.map((t, i) => text(x, y + i * gap, t, color, size, anchor)).join('');

  // Ordered dither on a 2px grid, like the carved images. tone(x, y) is the density, 0 to 1.
  const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22,
    3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
  function dither(x0, y0, x1, y1, tone, color = 'ink-dim') {
    let d = '';
    for (let j = Math.floor(y0 / 2); j * 2 < y1; j++) {
      let run = 0;
      for (let i = Math.floor(x0 / 2); i * 2 <= x1 + 2; i++) {
        const on = i * 2 <= x1 && tone(i * 2 + 1, j * 2 + 1) * 64 > BAYER[(j & 7) * 8 + (i & 7)] + 0.5;
        if (on) run++;
        else if (run) { d += `M${(i - run) * 2} ${j * 2}h${run * 2}v2h${-run * 2}z`; run = 0; }
      }
    }
    return `<path d="${d}" style="fill:var(--${color})" shape-rendering="crispEdges"/>`;
  }
  // A curve given as points, drawn in short pieces so its light can change along the way.
  function fading(pts, light, color = 'ink', width = 1, step = 6) {
    let out = '';
    for (let i = 0; i < pts.length - 1; i += step) {
      const part = pts.slice(i, i + step + 1);
      const o = clamp(light(...part[part.length >> 1]));
      if (o > 0.02) out += path('M' + part.map(([x, y]) => `${n(x)} ${n(y)}`).join('L'), color, `stroke-width="${width}" stroke-opacity="${n(o)}" stroke-linecap="butt"`);
    }
    return out;
  }
  const sample = (f, count = 60) => Array.from({ length: count + 1 }, (_, i) => f(i / count));

  /* 1. The stretch. A runner whose body has gone ahead of his feet, on strings drawn taut:
        loose and broken behind him, gathered in him, tight on the mark. */
  // Limbs as tapered capsules [x1, y1, r1, x2, y2, r2, depth, light, folds], feet at the origin, y up.
  const BODY = [
    // far side: pushing leg and one arm
    [-9, 11, 3.2, 3, 2.5, 2.4, -9, 0.7], [-7, 13, 3.4, 33, 42, 5.6, -8, 0.7], [33, 42, 6, 74, 80, 9.5, -7, 0.7],
    [124, 124, 5.5, 155, 121, 4.2, -9, 0.6], [155, 121, 4.2, 187, 134, 2.8, -9, 0.6], [187, 134, 2.8, 198, 139, 1.8, -9, 0.6],
    // trunk
    [76, 84, 11.5, 98, 101, 10.5, 0, 1], [98, 101, 10.5, 121, 122, 12.5, 0, 1], [124, 126, 6, 139, 139, 5, 0, 1],
    [142, 143, 8.6, 147, 145, 8, 2, 1], [150, 139, 4.5, 151, 138, 3.6, 2, 1],
    // tunic and the cloth flying back from the shoulder
    [84, 92, 12, 68, 70, 12, 8, 1, 1], [84, 90, 12, 99, 73, 11.5, 8, 1, 1], [80, 84, 12, 82, 68, 12, 7, 1, 1],
    [116, 124, 8, 96, 122, 11, -3, 0.9, 1], [96, 122, 11, 76, 108, 11, -3, 0.85, 1], [76, 108, 11, 54, 106, 8, -3, 0.8, 1], [58, 110, 6, 40, 114, 2, -4, 0.75, 1], [58, 102, 5, 42, 98, 1.5, -4, 0.7, 1],
    // near side: driving leg and the other arm
    [77, 80, 11, 117, 66, 7.4, 6, 1], [117, 66, 6.6, 94, 32, 3.8, 6, 1], [93, 30, 3.2, 107, 26, 2.4, 6, 1],
    [122, 126, 7.5, 158, 135, 5, 9, 1], [158, 135, 4.8, 193, 153, 3, 9, 1], [193, 153, 3.2, 205, 159, 1.8, 9, 1],
  ];
  const LIMBS = BODY.map(([x1, y1, r1, x2, y2, r2, z, light, folds]) => {
    const m = Math.max(r1, r2);
    return { x1, y1, r1, x2, y2, r2, z, light, folds, left: Math.min(x1, x2) - m, right: Math.max(x1, x2) + m, low: Math.min(y1, y2) - m, high: Math.max(y1, y2) + m };
  });
  function bodyAt(x, y) {
    let best = null;
    let top = -1e9;
    for (const limb of LIMBS) {
      if (x < limb.left || x > limb.right || y < limb.low || y > limb.high) continue;
      const { x1, y1, r1, x2, y2, r2, z, light, folds } = limb;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const t = clamp(((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy));
      const r = r1 + (r2 - r1) * t;
      const ex = x - x1 - dx * t;
      const ey = y - y1 - dy * t;
      const q = r * r - ex * ex - ey * ey;
      if (q <= 0) continue;
      const h = z + Math.sqrt(q);
      if (h > top) { top = h; best = [ex / r, ey / r, Math.sqrt(q) / r, folds ? light * (0.72 + 0.38 * Math.sin(((ex * dy - ey * dx) / Math.hypot(dx, dy)) * 1.25 + t * 2)) : light]; }
    }
    return best;
  }
  const figure = (ox, oy, k, tone, color) =>
    dither(ox - 16 * k, oy - 168 * k, ox + 210 * k, oy, (x, y) => { const b = bodyAt((x - ox) / k, (oy - y) / k); return b ? tone(b, (x - ox) / k) : 0; }, color);
  // Lit from ahead and above.
  const lit = (b) => (0.16 + 1.0 * Math.max(0, b[0] * 0.5 + b[1] * 0.45 + b[2] * 0.55)) * b[3];
  const mark = (x, y, r) =>
    ring(x, y, r, 'ink', 'stroke-width="1.5"') + ring(x, y, r * 0.62, 'ink-dim') + ring(x, y, r * 0.28, 'ink') + dot(x, y, 'ink', 2.5);
  function stretch({ ox, oy, k, mx, my, r, glow, ghosts, x0, x1 }) {
    const at = (x, y) => [ox + x * k, oy - y * k];
    const tip = at(205, 159);
    let out = line(x0, oy, x1, oy) + dot(x0, oy) + dot(x1, oy);
    // What is behind: where he was a moment ago, already going.
    ghosts.forEach((g, i) => { out += figure(ox - g, oy, k, (b, x) => (x < 156 ? lit(b) * [0.1, 0.2, 0.36][i] : 0), 'ink-faint'); });
    out += figure(ox, oy, k, () => 1, 'bg');
    // What is ahead: a light, with strings drawn taut from both hands.
    out += dither(mx - glow, my - glow, mx + glow, my + glow, (x, y) => { const d = Math.hypot(x - mx, y - my); return 0.42 * clamp(1 - d / glow) ** 1.5; }, 'ink-dim');
    for (const [hx, hy] of [at(199, 139), at(204, 158)]) {
      for (const v of [-0.55, 0, 0.55]) out += line(hx, hy, mx, my + v * r, v ? 'node' : 'ink');
    }
    out += `<circle cx="${mx}" cy="${my}" r="${r}" style="fill:var(--bg)"/>` + mark(mx, my, r);
    // The stretch itself, measured on the ground: from the feet to the hands.
    out += line(tip[0], tip[1] + 10, tip[0], oy - 6, 'node', 'stroke-dasharray="2 5"');
    out += line(ox, oy, tip[0], oy, 'ink', 'stroke-width="1.5"') + line(ox, oy - 5, ox, oy + 5, 'ink', 'stroke-width="1.5"') + line(tip[0], oy - 5, tip[0], oy + 5, 'ink', 'stroke-width="1.5"');
    return out + ring(...at(145, 145), 17 * k, 'ink-dim') + figure(ox, oy, k, lit, 'ink');
  }
  const stretchLabel =
    'The Greek participle epekteinomenos, Philippians 3:13, is built from epi, toward, ek, out, and teino, to stretch. A runner leans so far forward that his hands and body have gone ahead of his feet. ' +
    'Three movements. Out: forgetting the things that are behind. Stretched: the body outstrips the feet, as St John Chrysostom says. Toward: those that are before; I press towards the mark, Philippians 3:14.';

  function stretchDesktop() {
    const oy = 404;
    const ox = 236;
    const k = 1.5;
    const tip = ox + 205 * k;
    let out = stretch({ ox, oy, k, mx: 800, my: 112, r: 30, glow: 84, ghosts: [186, 124, 62], x0: 3, x1: 893 });
    out += text(0, 44, 'ἐπεκτεινόμενος', 'scripture', 44, 'start') + text(0, 76, 'Philippians 3:13', 'scripture', 16.5, 'start');
    const cols = [[0, 'start', 'ἐκ', 'out', ['forgetting the', 'things that are', 'behind'], 'scripture'],
      [(ox + tip) / 2, 'middle', 'τείνω', 'to stretch', ['the body outstrips', 'the feet'], 'ink-dim'],
      [896, 'end', 'ἐπί', 'toward', ['those that are', 'before'], 'scripture']];
    for (const [x, a, root, sense, body, color] of cols) {
      out += text(x, oy + 42, root, 'ink', 22, a) + text(x, oy + 66, sense, 'ink', 16.5, a) + lines(x, oy + 98, body, color, a);
    }
    out += text((ox + tip) / 2, oy + 143, 'St John Chrysostom', 'ink-faint');
    out += lines(800, 222, ['I press towards', 'the mark', '3:14'], 'scripture', 'middle');
    return svg(896, oy + 148, stretchLabel, out);
  }
  function stretchPhone() {
    const oy = 306;
    let out = stretch({ ox: 66, oy, k: 0.94, mx: 308, my: 116, r: 17, glow: 40, ghosts: [57, 38, 19], x0: 3, x1: 347 });
    out += text(175, 34, 'ἐπεκτεινόμενος', 'scripture', 33) + text(175, 62, 'Philippians 3:13', 'scripture');
    const rows = [['ἐκ', 'out', [['scripture', 'forgetting the things', 'that are behind']]],
      ['τείνω', 'to stretch', [['ink-dim', 'the body outstrips', 'the feet'], ['ink-faint', 'St John Chrysostom']]],
      ['ἐπί', 'toward', [['scripture', 'those that are before'], ['scripture', 'I press towards', 'the mark'], ['scripture', '3:14']]]];
    let y = oy + 44;
    rows.forEach(([root, sense, groups], i) => {
      if (i) out += line(3, y - 34, 347, y - 34, 'rule') + dot(3, y - 34) + dot(347, y - 34);
      out += text(0, y, root, 'ink', 22, 'start') + text(0, y + 24, sense, 'ink', 16.5, 'start');
      let t = y - 1;
      for (const [color, ...body] of groups) { out += lines(128, t, body, color, 'start'); t += body.length * 21 + 7; }
      y = t + 34;
    });
    return svg(350, y - 54, stretchLabel, out);
  }

  /* 2. The vessel. A hanging-chain bowl, full to the brim every time; the dark lines inside are the sizes it had before. */
  function bowl(cx, rim, w, d) {
    // Catenary through the rim, deepest at d.
    const c = 1.55;
    const at = (v) => rim + d * (1 - (Math.cosh(c * v) - 1) / (Math.cosh(c) - 1));
    return { at, half: (y) => (w * Math.acosh(1 + (1 - clamp((y - rim) / d)) * (Math.cosh(c) - 1))) / c, pts: sample((t) => [cx + (t * 2 - 1) * w, at(t * 2 - 1)], 64) };
  }
  const trace = (pts) => 'M' + pts.map(([x, y]) => `${n(x)} ${n(y)}`).join('L');
  function vessel({ cx, rim, w, d, foot, top, before }) {
    const b = bowl(cx, rim, w, d);
    const e = w * 0.13; // the brim seen a little from above
    let out = '';
    // Gift from above, across the whole brim.
    const count = Math.round(w / 9);
    for (let i = -count; i <= count; i++) {
      const x = cx + (i / count) * w * 0.86;
      const y = rim - e * Math.sqrt(1 - (0.86 * i / count) ** 2) - 5;
      out += fading(sample((t) => [x, top + (y - top) * t], 12), (px, py) => 0.12 + 0.78 * clamp((py - top) / (y - top)), i % 2 ? 'node' : 'ink-dim', 1, 2);
    }
    // Full: light from the floor of the bowl to the very brim.
    out += dither(cx - w, rim - e, cx + w, rim + d, (x, y) => {
      const u = (x - cx) / w;
      const v = (y - rim) / e;
      if (u * u + v * v < 1) return 1.1;
      if (y < rim || Math.abs(x - cx) > b.half(y) - 2) return 0;
      return 0.34 + 0.44 * clamp(1 - Math.hypot(u, ((y - rim) / d) * 0.95));
    }, 'ink');
    // The stone: rim, wall, ribs and foot.
    out += `<ellipse cx="${cx}" cy="${rim}" rx="${w}" ry="${n(e)}" style="stroke:var(--ink)" stroke-width="1.5"/>` + path(trace(b.pts), 'ink', 'stroke-width="1.5"');
    const f = w * 0.34;
    const y0 = b.at(0.2);
    out += path(`M${n(cx - w * 0.2)} ${n(y0)}Q${n(cx - w * 0.2)} ${n(rim + d + foot * 0.7)} ${n(cx - f)} ${n(rim + d + foot)}H${n(cx + f)}Q${n(cx + w * 0.2)} ${n(rim + d + foot * 0.7)} ${n(cx + w * 0.2)} ${n(y0)}`, 'ink', 'stroke-width="1.5"');
    for (const o of before) {
      const pe = o.w * 0.13;
      const back = `A${o.w} ${n(pe)} 0 0 1 `;
      out += path(`${trace(bowl(cx, rim, o.w, o.d).pts)}M${n(cx - o.w)} ${n(rim)}${back}${n(cx + o.w)} ${n(rim)}${back}${n(cx - o.w)} ${n(rim)}`, 'bg', `stroke-width="${w > 120 ? 3 : 2.5}"`);
    }
    return out + dot(cx - w, rim, 'ink') + dot(cx + w, rim, 'ink');
  }
  const vesselLabel =
    'One vessel at three moments, larger each time and full to the brim each time. Light falls into it from above across its whole width. Inside the second and third, dark outlines show the sizes it had before. ' +
    'St Augustine: God satisfies the seeker to the utmost of his capacity, and makes the finder still more capable, to be filled anew. St Thomas Aquinas: no limit can be set to the increase of charity in this life.';
  function vesselDesktop() {
    const base = 356;
    const v = [{ cx: 92, w: 58, d: 78 }, { cx: 346, w: 98, d: 132 }, { cx: 700, w: 150, d: 202 }];
    let out = line(3, base, 893, base) + dot(3, base) + chevron(893, base, 0);
    const names = [['to the utmost', 'of his capacity'], ['made still more capable,', 'and filled anew'], ['made still more capable,', 'and filled anew']];
    v.forEach((o, i) => {
      const foot = o.w * 0.24;
      out += vessel({ ...o, rim: base - foot - o.d, foot, top: 4, before: v.slice(0, i) });
      out += text(o.cx, base + 35, 'full', 'ink', 22) + lines(o.cx, base + 62, names[i], 'ink-dim', 'middle');
      if (i) out += chevron((v[i - 1].cx + v[i - 1].w * 0.34 + o.cx - o.w * 0.34) / 2 + 2, base, 0);
    });
    out += text(0, base + 116, 'St Augustine', 'ink-faint', 16.5, 'start') + line(3, base + 136, 893, base + 136, 'rule') + dot(3, base + 136) + dot(893, base + 136);
    return svg(896, base + 176, vesselLabel, out + text(0, base + 168, 'no limit can be set to the growth of charity in this life', 'ink', 16.5, 'start') + text(896, base + 168, 'St Thomas Aquinas', 'ink-faint', 16.5, 'end'));
  }
  function vesselPhone() {
    const v = [{ w: 42, d: 56 }, { w: 68, d: 92 }, { w: 102, d: 138 }];
    const names = [['to the', 'utmost of', 'his capacity'], ['made still', 'more capable,', 'filled anew'], ['made still', 'more capable,', 'filled anew']];
    let out = '';
    let y = 0;
    v.forEach((o, i) => {
      const foot = o.w * 0.24;
      const rim = y + 56 + o.w * 0.13;
      out += vessel({ ...o, cx: 105, rim, foot, top: y + 6, before: v.slice(0, i) });
      const base = rim + o.d + foot;
      out += line(3, base, 347, base) + dot(3, base) + dot(347, base);
      const t = base - 84;
      out += text(213, t, 'full', 'ink', 22, 'start') + lines(213, t + 26, names[i], 'ink-dim', 'start');
      out += chevron(105, base + 15, 90, 'ink', 4);
      y = base + 22;
    });
    out += text(0, y + 24, 'St Augustine', 'ink-faint', 16.5, 'start') + line(3, y + 44, 347, y + 44, 'rule') + dot(3, y + 44) + dot(347, y + 44);
    return svg(350, y + 130, vesselLabel, out + lines(0, y + 74, ['no limit can be set to the', 'growth of charity in this life'], 'ink', 'start') + text(0, y + 122, 'St Thomas Aquinas', 'ink-faint', 16.5, 'start'));
  }

  /* 3. The spiral of sanctification. A stone stair climbed round and round: each turn comes back to the same side, higher up.
        It widens as it rises, and goes out of sight into the light still climbing. */
  function stair({ cx, ground, pitch, r0, r1, flare, wide, thick, depth, from, to, steps, fade }) {
    // a is the angle climbed: 0 is the left side, a quarter turn is the front, a half turn is the right side.
    const TURN = Math.PI * 2;
    const radius = (a) => r0 + (r1 - r0) * ((a - from) / (to - from)) ** flare;
    const rise = (a) => (pitch * (a - from)) / TURN;
    const unit = TURN / steps;
    const stepped = (a) => rise(from + (Math.floor((a - from) / unit + 1e-6) + 1) * unit);
    // Seen from above: depth is how far the front of a turn hangs below its sides. Kept small, so the far side of a turn is never hidden by the near side.
    const spot = (a, r, z) => [cx - r * Math.cos(a), ground - z + (r / radius(a)) * depth * Math.sin(a), r * Math.sin(a) + z * 0.2];
    // Nearest surface in each 2px cell, so the near turns hide the far ones.
    const cells = new Map();
    const key = (x, y) => (y >> 1) * 2048 + (x >> 1);
    const plot = ([x, y, z], tone) => {
      const k = key(x, y);
      const old = cells.get(k);
      if (!old || z > old[0]) cells.set(k, [z, tone]);
    };
    const near = (a) => (Math.sin(a) + 1) / 2;
    for (let a = from; a < to; a += 0.9 / radius(a)) {
      const r = radius(a);
      const w = wide * (r / r1) ** 0.6;
      const top = stepped(a);
      const low = rise(a) - thick;
      const fog = 0.28 + 0.72 * Math.min(1, near(a) * 1.15) ** 1.5;
      const grow = 0.62 + 0.38 * ((a - from) / (to - from)); // more light on every turn
      const part = ((a - from) / unit) % 1;
      for (let q = r - w; q <= r; q += 1) plot(spot(a, q, top), (1.3 - 0.4 * part) * fog * grow);
      for (let z = low; z < top; z += 1.4) {
        const t = (top - z) / (top - low);
        plot(spot(a, r, z), (0.85 - 0.6 * t) * (0.65 + 0.4 * Math.sin(a + 0.5)) * fog * grow);
        plot(spot(a, r - w, z), (0.6 - 0.3 * t) * fog);
      }
    }
    const tone = (x, y) => { const c = cells.get(key(x, y)); return c ? c[1] * fade(y) : 0; };
    const box = [cx - r1 - 2, 0, cx + r1 + 2, ground + depth + thick + 4];
    let out = dither(...box, (x, y) => (cells.has(key(x, y)) && fade(y) > 0.5 ? 1 : 0), 'bg') + dither(...box, tone, 'ink');
    // Hairlines along the edges, hidden where a nearer turn passes in front.
    const edge = (f, strength, width) => {
      const pts = [];
      for (let a = from; a <= to; a += unit / 6) pts.push([...f(a), a]);
      let d = [];
      let light = 0;
      const flush = () => { if (d.length > 1 && light > 0.03) out += path('M' + d.join('L'), 'ink', `stroke-width="${width}" stroke-opacity="${n(light)}"`); };
      for (const [x, y, z, a] of pts) {
        const c = cells.get(key(x, y));
        const o = c && c[0] > z + 6 ? 0 : Math.round(strength * (0.3 + 0.7 * near(a) ** 1.5) * fade(y) * 10) / 10;
        const at = `${n(x)} ${n(y)}`;
        if (o !== light) { if (o) d.push(at); flush(); d = []; light = o; }
        if (o) d.push(at);
      }
      flush();
    };
    edge((a) => spot(a, radius(a), stepped(a)), 1, 1);
    edge((a) => spot(a, radius(a), rise(a) - thick), 0.6, 1);
    const side = (a) => { const [x, y] = spot(a, radius(a), stepped(a)); return [x, y + thick * 0.4]; };
    return { out, side, foot: spot(from, radius(from) - wide * 0.2, 0) };
  }
  // Light above, open on every side: no ring and no edge.
  const light = (cx, cy, rx, ry, hole) => dither(cx - rx, Math.max(0, cy - ry), cx + rx, cy + ry, (x, y) => {
    const [dx, dy] = [(x - cx) / rx, (y - cy) / ry];
    const v = Math.hypot((x - cx) / hole[0], (y - cy) / hole[1]);
    const ray = 0.55 + 0.45 * Math.cos(Math.atan2(dy, dx) * 24);
    const u = Math.hypot(dx, dy);
    return 0.95 * clamp(1 - u) ** 1.35 * clamp((v - 1) * 2.5) * (1 - u + u * ray);
  }, 'ink');
  // Still water, in the same perspective as the stair.
  const water = (cx, y, radii, tilt) => radii.map((r, i) =>
    `<ellipse cx="${n(cx)}" cy="${n(y)}" rx="${r}" ry="${n(r * tilt)}" style="stroke:var(--${['ink-dim', 'ink-faint', 'node', 'grid'][i]})"/>`).join('');
  const leader = (x, y, to) => line(x, y, to, y) + dot(x, y, 'ink', 3) + dot(to, y);
  // The fall: off the edge of a higher turn, down to the one below.
  const fall = ([x1, y1], [x2, y2], out) =>
    path(`M${n(x1)} ${n(y1 + 8)}C${n(x1 + out)} ${n(y1 + (y2 - y1) * 0.35)} ${n(x1 + out * 0.9)} ${n(y2 - (y2 - y1) * 0.3)} ${n(x2 + 9)} ${n(y2 - 9)}`, 'ink', 'stroke-width="1.5" stroke-dasharray="5 6"') +
    chevron(x2 + 8, y2 - 8, 140, 'ink', 6);
  const spiralLabel =
    'The spiral of sanctification. A stone stair begins in the water of Baptism and winds upward, wider with every turn. On each turn it passes grace on one side and repentance on the other: the same struggle, met again from higher up. ' +
    'A dashed line drops from a higher turn to a lower one: one can fall through sin, and return by grace and repentance. The stair has no top. It fades from sight still rising toward God. ' +
    'Each turn can mean greater charity and closer communion with God. Theosis is the share in God that grace gives; Epektasis is how that share keeps growing.';
  const PI = Math.PI;
  function spiral({ cx, ground, god, glow, hole, water: pools, xl, xr, gap, out: far, fade, ...shape }) {
    const s = stair({ cx, ground, from: PI * 0.3, to: PI * 8.9, fade, ...shape });
    const L = [1, 2, 3].map((k) => s.side(PI * 2 * k));
    const R = [0, 1, 2, 3].map((k) => s.side(PI * (2 * k + 1)));
    let out = water(s.foot[0], s.foot[1] + 2, pools, 0.2) + light(cx, god, ...glow, hole) + s.out + text(cx, god + 8, 'God', 'ink', 22);
    for (const p of L) out += leader(...p, xl) + text(xl - gap, p[1] + 6, 'Repentance', 'ink', 16.5, 'end');
    [R[0], R[1], R[2]].forEach((p, i) => { out += leader(...p, xr) + text(xr + gap, p[1] + 6, i === 1 ? 'Return' : 'Grace', 'ink', 16.5, 'start'); });
    return { out: out + fall(R[2], R[1], far), L, R, foot: s.foot };
  }
  function spiralDesktop() {
    const ground = 716;
    const [cx, xl, xr, gap] = [448, 214, 690, 12];
    const s = spiral({
      cx, ground, xl, xr, gap, god: 84, glow: [210, 92], hole: [34, 20], water: [46, 72, 100, 130], out: 44,
      pitch: 142, r0: 64, r1: 178, flare: 1, wide: 46, thick: 15, depth: 11, steps: 20, fade: (y) => clamp((y - 92) / 130),
    });
    const t = ground + 68;
    return svg(896, t + 62, spiralLabel, s.out +
      lines(xl - gap, s.L[1][1] + 29, ['the same struggle,', 'from higher up'], 'ink-dim', 'end') +
      text(xl - gap, s.L[0][1] + 29, 'CCC 1427-1429', 'ink-faint', 16.5, 'end') +
      text(xr + gap, (s.R[2][1] + s.R[1][1]) / 2 - 6, 'Fall', 'ink', 16.5, 'start') + text(xr + gap, (s.R[2][1] + s.R[1][1]) / 2 + 17, 'through sin', 'ink-dim', 16.5, 'start') +
      lines(xr + gap, s.R[1][1] + 29, ['through grace', 'and repentance'], 'ink-dim', 'start') +
      leader(...s.R[3], xr) + lines(xr + gap, s.R[3][1] - 36, ['each turn can mean', 'greater charity,', 'closer communion', 'with God'], 'ink-dim', 'start') +
      text(s.foot[0], t, 'Baptism', 'ink', 22) +
      text(0, t, 'Theosis', 'ink', 22, 'start') + lines(0, t + 26, ['the share in God', 'that grace gives'], 'ink-dim', 'start') +
      text(896, t, 'Epektasis', 'ink', 22, 'end') + lines(896, t + 26, ['how that share', 'keeps growing'], 'ink-dim', 'end'));
  }
  function spiralPhone() {
    const ground = 660;
    const [cx, xl, xr, gap] = [175, 113, 237, 7];
    const s = spiral({
      cx, ground, xl, xr, gap, god: 66, glow: [130, 72], hole: [32, 18], water: [26, 42, 60, 80], out: 24,
      pitch: 132, r0: 34, r1: 100, flare: 2.2, wide: 30, thick: 11, depth: 9, steps: 16, fade: (y) => clamp((y - 74) / 110),
    });
    const mid = (s.R[2][1] + s.R[1][1]) / 2;
    let out = s.out +
      lines(xl - gap, s.L[1][1] + 29, ['the same', 'struggle,', 'higher up'], 'ink-dim', 'end') +
      text(xr + gap + 8, mid - 18, 'Fall', 'ink', 16.5, 'start') + lines(xr + gap + 8, mid + 4, ['through', 'sin'], 'ink-dim', 'start') +
      lines(xr + gap, s.R[1][1] + 29, ['through', 'grace and', 'repentance'], 'ink-dim', 'start') +
      text(s.foot[0], ground + 50, 'Baptism', 'ink', 22);
    let y = ground + 80;
    const rows = [['Each turn', ['can mean greater', 'charity, closer', 'communion with God']], ['Theosis', ['the share in God', 'that grace gives']], ['Epektasis', ['how that share', 'keeps growing']]];
    for (const [name, body] of rows) {
      out += line(3, y, 347, y, 'rule') + dot(3, y) + dot(347, y) + text(0, y + 33, name, 'ink', name === 'Each turn' ? 16.5 : 22, 'start') + lines(146, y + 32, body, 'ink-dim', 'start');
      y += body.length * 21 + 28;
    }
    return svg(350, y + 4, spiralLabel, out);
  }

  /* 4. The deep. A drowned cathedral in section. Light falls through the water; at each depth the soul has reached, something is lit.
        Every vault is larger than the one above, and the lowest in view runs on below the picture: no floor.
        Painted pixel by pixel (too dense for shapes), then set in the SVG as an image in the page's own ink. */
  const hash = (x, y, k = 0) => {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(k + 11, 974634777);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  // Smooth noise along one axis or two.
  const noise = (x, y, k) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [f, g] = [x - i, y - j].map((t) => t * t * (3 - 2 * t));
    return (hash(i, j, k) * (1 - f) + hash(i + 1, j, k) * f) * (1 - g) + (hash(i, j + 1, k) * (1 - f) + hash(i + 1, j + 1, k) * f) * g;
  };
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

  function deep({ W, H, cx, half, top, surface, tiers, lamps, clear, dusk }) {
    const relief = new Float32Array(W * H).fill(-40); // height of the stone, towards us
    const each = (x0, y0, x1, y1, f) => {
      for (let y = Math.max(0, Math.floor(y0)); y < Math.min(H, y1); y++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(W, x1); x++) {
        const v = f(x + 0.5, y + 0.5, relief[y * W + x]);
        if (v !== undefined) relief[y * W + x] = v;
      }
    };
    // How far inside a pointed arch of half-span s a point is (negative outside). It stands on foot and springs at spring.
    const within = (x, y, ax, spring, foot, s, tall = 1.5) => {
      if (y > foot) return -99;
      const dx = Math.abs(x - ax);
      if (y > spring) return s - dx;
      const h = s * tall;
      const R = (s * s + h * h) / (2 * s);
      return R - Math.hypot(dx + R - s, spring - y);
    };
    const column = (x, y0, y1, r, z) => {
      each(x - r, y0, x + r, y1, (px, py, old) => Math.max(old, z + Math.sqrt(Math.max(0, r * r - (px - x) ** 2)) * 1.3));
      for (const [y, h] of [[y0, r], [y1 - r * 1.2, r * 1.2], [(y0 + y1) / 2, r * 0.6]]) each(x - r * 1.5, y, x + r * 1.5, y + h, (px, py, old) => Math.max(old, z + r * 1.7));
    };
    const pinnacle = (x, foot, w, h, z) => each(x - w, foot - h, x + w, foot, (px, py, old) => {
      const t = (foot - py) / h;
      const crocket = ((foot - py) % (w * 0.9)) < w * 0.35 ? 1.45 : 1;
      const r = t < 0.3 ? w * 0.72 : w * 0.72 * (1 - (t - 0.3) / 0.7) * crocket;
      return Math.abs(px - x) < r ? Math.max(old, z + (r - Math.abs(px - x)) * 1.4) : undefined;
    });
    const window = (x, spring, foot, s, z) => each(x - s - 4, spring - s * 2, x + s + 4, foot, (px, py, old) => {
      const q = within(px, py, x, spring, foot, s);
      if (q < -3.5) return undefined;
      if (q < 0) return z + 4 + q * 0.6;
      if (q < 2) return z;
      // Two lights and an eye.
      const eye = Math.abs(Math.hypot(px - x, py - spring + s * 0.55) - s * 0.33);
      const sub = within(px, py, x + (px < x ? -1 : 1) * s * 0.46, spring + s * 0.35, foot, s * 0.42);
      return eye < 1.1 || (py > spring && Math.abs(px - x) < 1.2) || (sub > -1 && sub < 0.9) ? z - 1 : z - 26;
    });
    const rose = (x, y, r, z) => each(x - r - 5, y - r - 5, x + r + 5, y + r + 5, (px, py, old) => {
      const q = Math.hypot(px - x, py - y) / r;
      if (q > 1.14) return undefined;
      if (q > 0.96) return z + 6 - Math.abs(q - 1.05) * 40;
      const a = Math.atan2(py - y, px - x);
      const petal = Math.abs(((a / Math.PI) * 6 + 12) % 1 - 0.5) * 2; // 1 on a spoke
      const wheel = Math.abs(q - 0.34) < 0.045 || Math.abs(q - 0.72 - 0.1 * (1 - petal)) < 0.04 || (q > 0.34 && petal > 1 - 0.13 / q) || q < 0.12;
      return wheel ? z + 2 : z - 30;
    });

    tiers.forEach(({ y0, y1, s, k, eye }, i) => {
      const h = y1 - y0;
      const spring = y0 + h * 0.5;
      each(cx - half, y0, cx + half, y1, (x, y, old) => Math.max(old, -Math.abs(x - cx) * 0.02));
      // Side bays, outwards: a clustered pier, then windows over blind arcades.
      for (const side of [-1, 1]) {
        let x = s + 9 * k;
        let bay = 0;
        while (x < half + 10) {
          const w = (11 + hash(i, bay, side) * 7) * k;
          const at = cx + side * (x + w + 7 * k);
          window(at, y0 + h * 0.3, y0 + h * 0.56, w * 0.8, 1);
          for (const q of [-0.66, 0, 0.66]) window(at + q * w, y0 + h * 0.68, y0 + h * 0.78, w * 0.24, 1);
          for (const q of [-0.45, 0.45]) window(at + q * w, y0 + h * 0.86, y0 + h * 0.98, w * 0.34, 0);
          x += w * 2 + 14 * k;
          for (const q of [-3.6, 3.6, 0]) column(cx + side * x + q * k, y0 + h * 0.06, y1, (q ? 2 : 3.2) * k, q ? 4 : 7);
          pinnacle(cx + side * x, y0 + h * 0.1, 6 * k, h * 0.36, 8);
          bay++;
        }
        for (const q of [0, 5.4, -5.4]) column(cx + side * (s + 9 * k) + q * k, spring - s * 0.2, y1, (q ? 2.2 : 3.6) * k, q ? 6 : 9);
        pinnacle(cx + side * (s + 9 * k), spring - s * 0.1, 7 * k, h * 0.5, 10);
      }
      // String courses with dentils.
      for (const [t, b] of [[0.6, 4], [0.81, 3], [0.995, 7]]) each(cx - half, y0 + h * t, cx + half, y0 + h * t + b * k, (x, y, old) => {
        if (Math.abs(x - cx) < s) return undefined;
        const v = (y - y0 - h * t) / (b * k);
        return Math.max(old, v < 0.5 ? 13 : Math.floor(x / (2.5 * k)) % 2 ? 11 : 4);
      });
      // The portal: orders of moulding stepping back into a vault, with a rose over it on some depths and lancets on others.
      const peak = spring - s * 1.5;
      if (eye) rose(cx, y0 + h * 0.5 - s * 1.5 - s * eye * 1.15, s * eye, 3);
      else for (const q of [-1.5, -0.5, 0.5, 1.5]) window(cx + q * s * 0.5, peak - s * 0.3, peak + s * (Math.abs(q) > 1 ? 0.5 : -0.06), s * 0.19, 4);
      const orders = s * 0.42;
      each(cx - s * 1.2, peak - s * 0.3, cx + s * 1.2, y1, (x, y) => {
        const q = within(x, y, cx, spring, y1, s);
        if (q < -4 * k) return undefined;
        if (q < 0) return 14 + q;
        if (q < orders) return 9 - (q / orders) * 16 + 4 * Math.abs(Math.sin((q / orders) * PI * 5));
        // The vault beyond, ribbed, losing light as it goes back.
        return -12 - 20 * ((q - orders) / (s - orders)) + (Math.floor(Math.log(1 + (q - orders) / (s * 0.2)) * 7) % 2 ? 3 : 0);
      });
    });

    // Light the stone from above, break it, and let the water have it.
    const tone = new Float32Array(W * H);
    const at = (x, y) => relief[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))];
    for (let y = surface; y < H; y++) {
      for (let x = 0; x < W; x++) {
        // Slabs slipped sideways.
        const row = y >> 2;
        const slip = hash(x >> 5, row, 1) > 0.78 ? (hash(x >> 5, row, 2) - 0.5) * 44 : 0;
        const out = Math.abs(x - cx) / half;
        const px = Math.round(x + slip * smooth(0.25, 1, out));
        const edge = out + (noise(x / 26, y / 34, 3) - 0.5) * 0.55 + (hash(x >> 3, y >> 2, 4) - 0.5) * 0.3 + (hash(x >> 4, y >> 1, 5) - 0.5) * 0.16;
        if (edge > 0.93) continue;
        const z = at(px, y);
        if (z < -39) continue;
        const crust = (hash(px >> 1, y >> 1, 6) - 0.5) * 2.4 + (hash(px >> 2, y >> 3, 7) - 0.5) * 3;
        const dy = z - at(px, y - 1);
        const dx = z - at(px - 1, y);
        let v = 0.36 + z * 0.02 + Math.max(-0.35, Math.min(0.6, dy * 0.075)) + Math.max(-0.2, Math.min(0.25, dx * 0.03)) + crust * 0.07;
        let lightHere = 0.1 * (1 - (0.6 * y) / H) + 0.95 * Math.exp(-(y - surface) / (H * 0.2)) * (1 - out * 0.35);
        for (const [lx, ly, r, power] of lamps) lightHere += power / (1 + ((x - lx) ** 2 + (y - ly) ** 2 * 0.8) / (r * r)) ** 1.6;
        v = 1.08 * (1 - Math.exp(-(Math.max(0, v) ** 1.25) * lightHere * 1.75));
        tone[y * W + x] = v * smooth(0.93, 0.8, edge + 0.04) * (1 + 1.1 * smooth(0.6, 0.9, edge) * (hash(px >> 4, y >> 1, 21) > 0.7 ? 1 : 0));
      }
    }
    // Streaks: each column drags its brightest pixels down, and daylight pours in from above.
    for (let x = 0; x < W; x++) {
      const out = Math.abs(x - cx) / half;
      const grain = hash(x, 0, 8);
      const band = noise(x / 9, 0, 9) * 0.5 + noise(x / 31, 0, 10) * 0.5;
      const beam = clamp((0.25 * grain + 1.15 * band - 0.18) * 1.35) * smooth(1.02, 0.55, out + (hash(x >> 1, 0, 11) - 0.5) * 0.35);
      const reach = (0.1 + 0.5 * hash(x >> 1, 0, 12) ** 2 * band + 0.18 * band) * H;
      const deepReach = hash(x, 0, 13) > 0.9 ? 1 : 0;
      const start = top + hash(x >> 1, 0, 14) ** 2 * (surface - top) * 0.9;
      let drag = 0;
      for (let y = 0; y < H; y++) {
        const i = y * W + x;
        const hold = noise(x / 14, y / 60, 15) > 0.56 ? 0.955 + 0.04 * hash(x, y >> 6, 16) : 0.72;
        drag = Math.max(Math.min(tone[i], 0.8), drag * (Math.abs(x - cx) < half * 0.26 ? Math.min(hold, 0.8) : hold));
        tone[i] = Math.max(tone[i], drag * 0.8);
        if (y < start) continue;
        const t = (y - surface) / reach;
        const pour = y < surface ? beam * 0.85 : beam * (1 - smooth(0.25, 1, t));
        tone[i] = tone[i] * (1 - 0.85 * pour) + pour * 0.95;
        if (deepReach && out < 0.95) tone[i] = Math.max(tone[i], 0.34 * grain * (1 - out) * (0.35 + noise(x, y / 50, 17)) * (1 - 0.5 * (y / H)));
      }
    }
    // The surface, seen edge on.
    for (let x = 0; x < W; x++) {
      const wave = surface + Math.round(Math.sin(x / 17) * 1.6 + Math.sin(x / 7.3 + 1) * 0.9);
      for (let j = 0; j < 9; j++) {
        const i = (wave + j) * W + x;
        const near = 1 - 0.65 * clamp(Math.abs(x - cx) / (half * 1.9));
        tone[i] = j < 2 ? near : Math.max(tone[i] * 0.45, hash(x >> 3, j, 18) > 0.45 + j * 0.06 ? near * (0.7 - j * 0.07) : 0);
      }
    }
    // What has been found shines. The soul is the lowest light, still going down.
    const soul = lamps[lamps.length - 1];
    const put = (x, y, v) => { if (y >= 0 && y < H) tone[y * W + x] = Math.max(tone[y * W + x], v); };
    for (let y = surface; y < H; y++) {
      if (y < soul[1]) { put(cx, y, 0.9); put(cx - 1, y, 0.3); put(cx + 1, y, 0.3); } else if (y > soul[1] + 40 * soul[5] && y % 10 < 5) put(cx, y, 1 * (1 - 0.6 * ((y - soul[1]) / (H - soul[1]))));
    }
    for (const [lx, ly, r, , core] of lamps) {
      const calm = lx === soul[0] && ly === soul[1];
      for (let y = Math.floor(ly - r * 1.6); y < Math.min(H, ly + r * 1.6); y++) for (let x = Math.floor(lx - r); x < lx + r; x++) {
        const q = Math.hypot((x - lx) / core, (y - ly) / (core * 1.5));
        put(x, y, Math.exp(-q * (calm ? 0.62 : 1.05)) * (calm ? 0.62 : 1.3) * (q < 1 ? 1 : 0.6 + 0.4 * hash(x, 0, 19)));
      }
    }
    // Head down, arms reaching, robe and feet trailing upward.
    const DIVER = [[0, 13.5, 3.3, 0, 14.5, 3.1], [0, 8, 1.8, 0, 11, 1.8], [-4.6, 5, 2.4, -8.6, 15, 1.7], [-8.6, 15, 1.7, -3.4, 30, 0.9], [4.6, 5, 2.4, 8.4, 16, 1.7], [8.4, 16, 1.7, 2.6, 32, 0.9],
      [-3, 4.5, 3, 3, 4.5, 3], [0, 4, 4.8, 0.5, -9, 3.9], [1.5, -10, 3.3, 3.5, -25, 2.1], [3.5, -25, 2, 8, -42, 0.9], [-1.5, -10, 3.3, -7, -23, 2.1], [-7, -23, 1.9, -3, -38, 0.9], [-7, -2, 1.2, -13, -24, 0.6], [-3, -2, 2.6, -7, -2, 1.2]];
    const m = soul[5];
    for (let y = Math.floor(-46 * m); y < 36 * m; y++) for (let x = Math.floor(-16 * m); x < 16 * m; x++) {
      let inside = -9;
      for (const [x1, y1, r1, x2, y2, r2] of DIVER) {
        const [dx, dy] = [x2 - x1, y2 - y1];
        const t = clamp(((x / m - x1) * dx + (y / m - y1) * dy) / (dx * dx + dy * dy));
        inside = Math.max(inside, r1 + (r2 - r1) * t - Math.hypot(x / m - x1 - dx * t, y / m - y1 - dy * t));
      }
      if (inside > -1.6) tone[(soul[1] + y) * W + soul[0] + x] = inside > 0 ? 1 : 0.06;
    }
    // Ragged clearings for the words, and the dark at the foot of the picture.
    for (const [x0, y0, x1, y1] of clear) for (let y = Math.max(0, y0 - 12); y < Math.min(H, y1 + 12); y++) for (let x = Math.max(0, x0); x < Math.min(W, x1 + 1); x++) tone[y * W + x] = 0;
    for (let y = H - dusk; y < H; y++) for (let x = 0; x < W; x++) tone[y * W + x] *= 1 - 0.85 * smooth(H - dusk, H, y);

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
      const v = clamp(tone[i]);
      const grit = (BAYER[(y & 7) * 8 + (x & 7)] / 64) * 0.5 + hash(x, y, 20) * 0.5;
      const level = Math.min(5, Math.floor(v * 5 + grit * 0.98)) / 5;
      for (let c = 0; c < 3; c++) img.data[i * 4 + c] = bg[c] + (ink[c] - bg[c]) * level;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return `<image width="${W}" height="${H}" href="${canvas.toDataURL()}" style="image-rendering:pixelated"/>`;
  }
  const depthLabel =
    'A deep sea in section. Light streams down from the surface into a drowned cathedral. A soul goes down through it. At each depth vaults and windows are lit, and below it a greater vault opens into the dark, past the bottom of the picture. No floor is shown. ' +
    'St Catherine of Siena: You, oh eternal Trinity, are a deep Sea, into which the deeper I enter the more I find, and the more I find the more I seek. ' +
    'St Gregory of Nyssa: more will be always being grasped, and yet something beyond that which has been grasped will always be discovered.';
  // A word's line out to the light it names, cut clean through the picture.
  const sounding = (x, y, to) => line(x, y, to, y, 'bg', 'stroke-width="5"') + line(x, y, to, y, 'ink') + dot(x, y, 'ink');
  function depthDesktop() {
    const [W, H, cx] = [896, 1050, 448];
    const [a, b, c, below] = [246, 458, 672, 926];
    const art = deep({
      W, H, cx, half: 252, top: 0, surface: 74, dusk: 150,
      tiers: [{ y0: 96, y1: 292, s: 44, k: 0.8, eye: 0 }, { y0: 292, y1: 520, s: 60, k: 1, eye: 0.36 }, { y0: 520, y1: 812, s: 84, k: 1.3, eye: 0 }, { y0: 812, y1: 1310, s: 124, k: 1.8, eye: 0.42 }],
      lamps: [[cx, a, 74, 0.6, 7], [cx, b, 108, 0.95, 9], [cx, c, 175, 2.1, 15, 1.4]],
      clear: [[0, 104, 200, 168], [0, a - 8, 200, a + 30], [0, b - 8, 200, b + 30], [0, c - 8, 200, c + 30], [0, below - 8, 200, below + 30], [0, 0, 226, 50], [680, 0, 896, 50],
        [696, 104, 896, 190], [696, b - 8, 896, b + 50], [696, below - 8, 896, below + 92]],
    });
    const says = (x, y, list, anchor) => lines(x, y + 6, list, 'ink', anchor);
    return svg(W, H, depthLabel, art +
      text(0, 36, 'St Catherine of Siena', 'ink-dim', 16.5, 'start') + text(W, 36, 'St Gregory of Nyssa', 'ink-dim', 16.5, 'end') +
      lines(0, 116, ['You, oh eternal Trinity,', 'are a deep Sea,', 'into which'], 'ink-dim', 'start', 11, 15) +
      lines(W, 116, ['The First Good is in its', 'nature infinite, and so it', 'follows of necessity that', 'the participation in the', 'enjoyment of it will be', 'infinite also, for'], 'ink-dim', 'end', 11, 15) +
      says(0, a, ['the deeper', 'I enter'], 'start') + sounding(118, a, cx - 14) +
      says(0, b, ['the more', 'I find,'], 'start') + sounding(97, b, cx - 18) +
      says(0, c, ['and the more', 'I find'], 'start') + sounding(139, c, cx - 24) +
      says(0, below, ['the more', 'I seek'], 'start') + sounding(97, below, cx - 8) +
      says(W, b, ['more will be', 'always being', 'grasped,'], 'end') + sounding(W - 139, b, cx + 18) +
      says(W, below, ['and yet something', 'beyond that which', 'has been grasped', 'will always be', 'discovered'], 'end') + sounding(W - 192, below, cx + 8));
  }
  function depthPhone() {
    const [W, H, cx] = [350, 860, 236];
    const [a, b, c, below] = [236, 392, 548, 746];
    const art = deep({
      W, H, cx, half: 126, top: 62, surface: 112, dusk: 110,
      tiers: [{ y0: 130, y1: 270, s: 32, k: 0.62, eye: 0 }, { y0: 270, y1: 434, s: 43, k: 0.75, eye: 0.36 }, { y0: 434, y1: 650, s: 60, k: 0.95, eye: 0 }, { y0: 650, y1: 1016, s: 88, k: 1.3, eye: 0.42 }],
      lamps: [[cx, a, 54, 0.6, 5], [cx, b, 78, 0.95, 7], [cx, c, 122, 2.1, 11, 1]],
      clear: [[0, 0, 350, 46], [0, a - 8, 114, a + 30], [0, b - 8, 114, b + 30], [0, c - 8, 130, c + 30], [0, below - 8, 114, below + 30]],
    });
    const says = (y, list, to) => lines(0, y + 6, list, 'ink', 'start') + sounding(list[0].length * 10.5 + 12, y, to);
    return svg(W, H + 148, depthLabel, art +
      text(0, 18, 'St Catherine of Siena', 'ink-dim', 16.5, 'start') + lines(0, 38, ['You, oh eternal Trinity, are a deep Sea,', 'into which'], 'ink-dim', 'start', 11, 15) +
      says(a, ['the deeper', 'I enter'], cx - 11) + says(b, ['the more', 'I find,'], cx - 14) + says(c, ['and the', 'more I find'], cx - 18) + says(below, ['the more', 'I seek'], cx - 7) +
      text(0, H + 26, 'St Gregory of Nyssa', 'ink-dim', 16.5, 'start') +
      lines(0, H + 54, ['more will be always being', 'grasped, and yet something', 'beyond that which has been', 'grasped will always be', 'discovered'], 'ink', 'start'));
  }

  // Drawn when the entry is opened, so the other pages do not wait for the dither.
  const lazy = (phone, desktop) => ({ get phone() { return phone(); }, get desktop() { return desktop(); } });
  window.DIAGRAMS['epektasis/stretch'] = lazy(stretchPhone, stretchDesktop);
  window.DIAGRAMS['epektasis/depth'] = lazy(depthPhone, depthDesktop);
  window.DIAGRAMS['epektasis/vessel'] = lazy(vesselPhone, vesselDesktop);
  window.DIAGRAMS['epektasis/spiral'] = lazy(spiralPhone, spiralDesktop);
})();
