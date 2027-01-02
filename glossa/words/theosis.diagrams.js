// window.DIAGRAMS['theosis/<id>'] = { phone: '<svg>', desktop: '<svg>' }
// Drawn 1:1 with the page: 350 wide on a phone, 896 on desktop. No ids, so both can sit in the DOM.
window.DIAGRAMS ||= {};
(() => {
  const n = (v) => +v.toFixed(2);
  const svg = (w, h, label, body) =>
    `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}" fill="none" stroke-width="1" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const path = (d, color = 'node', extra = '') => `<path d="${d}" style="stroke:var(--${color})" ${extra}/>`;
  const line = (x1, y1, x2, y2, color = 'node', extra = '') => path(`M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}`, color, extra);
  const ring = (x, y, r, color = 'node', extra = '') =>
    `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" style="stroke:var(--${color})" ${extra}/>`;
  const dot = (x, y, color = 'node', r = 2.5) => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" style="fill:var(--${color})"/>`;
  // Departure Mono: 16.5 for labels, 22 for names.
  const text = (x, y, str, color = 'ink-dim', size = 16.5, anchor = 'middle') =>
    `<text x="${x}" y="${n(y)}" text-anchor="${anchor}" style="font-family:var(--font-label);font-size:${size}px;fill:var(--${color})${color === 'scripture' ? ';text-shadow:var(--scripture-glow)' : ''}">${str}</text>`;
  const chevron = (x, y, deg, color = 'ink', s = 5) =>
    `<path d="M${-s} ${-s}L0 0L${-s} ${s}" transform="translate(${n(x)} ${n(y)}) rotate(${n(deg)})" style="stroke:var(--${color})" stroke-width="1.5"/>`;
  const cross = (x, y, r, color = 'ink') =>
    path(`M${n(x)} ${n(y - r)}V${n(y + r)}M${n(x - r * 0.68)} ${n(y - r * 0.28)}H${n(x + r * 0.68)}`, color, 'stroke-width="1.5"');

  // Pointed arch of half-span s and height h. dir 1 rises from y, -1 hangs from y. inset keeps it concentric.
  function arch(cx, y, s, h, { dir = 1, inset = 0, leg = 0 } = {}) {
    const R = (s * s + h * h) / (2 * s);
    const c = R - s;
    const r = R - inset;
    const half = r - c;
    const top = Math.sqrt(r * r - c * c);
    const sweep = dir === 1 ? 1 : 0;
    const spring = y - dir * leg;
    return {
      d: `M${n(cx - half)} ${n(y)}V${n(spring)}A${n(r)} ${n(r)} 0 0 ${sweep} ${n(cx)} ${n(spring - dir * top)}A${n(r)} ${n(r)} 0 0 ${sweep} ${n(cx + half)} ${n(spring)}V${n(y)}`,
      // Point on the curve at height k; side -1 left, 1 right. deg points towards the apex.
      at(k, side) {
        const x = Math.sqrt(r * r - k * k) - c;
        const deg = (Math.atan2(-dir * (x + c), -side * k) * 180) / Math.PI;
        return { x: cx + side * x, y: spring - dir * k, deg };
      },
    };
  }

  /* 1. The exchange. A hanging arch (the Son, solid) and a rising arch (by grace, dashed) meet in Christ.
     Neither reaches the other's line: God stays God, man stays man. */
  function exchange({ cx, s, h, top, lens, x0, x1, inset }) {
    const base = top + 2 * h - lens;
    const mid = (top + base) / 2;
    const down = arch(cx, top, s, h, { dir: -1 });
    const up = arch(cx, base, s, h);
    const dash = 'stroke-dasharray="5 5"';
    let out = line(x0, top, x1, top) + line(x0, base, x1, base);
    for (const i of [inset, inset * 2]) {
      const color = i === inset ? 'node' : 'rule';
      out += path(arch(cx, top, s, h, { dir: -1, inset: i }).d, color);
      out += path(arch(cx, base, s, h, { inset: i }).d, color, dash);
    }
    out += path(down.d, 'ink', 'stroke-width="1.5"') + path(up.d, 'ink', `stroke-width="1.5" ${dash}`);
    for (const a of [down, up]) {
      for (const side of [-1, 1]) {
        const p = a.at(h * 0.5, side);
        out += chevron(p.x, p.y, p.deg);
      }
    }
    for (const side of [-1, 1]) {
      const p = up.at(h - lens / 2, side);
      out += dot(p.x, p.y, 'ink') + dot(cx + side * s, top, 'ink') + dot(cx + side * s, base, 'ink');
    }
    out += dot(x0, top) + dot(x1, top) + dot(x0, base) + dot(x1, base);
    out += ring(cx, mid - 25, 17, 'ink') + cross(cx, mid - 25, 10);
    out += text(cx, mid + 16, 'Christ', 'ink', 22);
    out += text(cx, top - 38, 'God', 'ink', 22) + text(cx, top - 15, 'the Son, divine by nature');
    out += text(cx, base + 31, 'humanity', 'ink', 22) + text(cx, base + 54, 'raised by grace, still human');
    return { out, down, up, base };
  }
  const exchangeLabel =
    'The divine exchange. An arch hangs down from God: the Son, divine by nature, comes down into our nature in the Incarnation. ' +
    'An arch rises from humanity: by grace we are raised into his life. They meet in Christ. Humanity remains human.';

  function exchangePhone() {
    const e = exchange({ cx: 175, s: 166, h: 320, top: 64, lens: 160, x0: 3, x1: 347, inset: 8 });
    return svg(350, e.base + 62, exchangeLabel, e.out +
      text(175, 116, 'Incarnation', 'ink') + text(175, 139, 'the Son comes') + text(175, 161, 'into our nature') +
      text(175, e.base - 90, 'Theosis', 'ink') + text(175, e.base - 67, 'by grace, raised') + text(175, e.base - 45, 'into his life'));
  }
  function exchangeDesktop() {
    const e = exchange({ cx: 448, s: 210, h: 290, top: 64, lens: 164, x0: 148, x1: 748, inset: 10 });
    const a = e.down.at(104, -1);
    const b = e.up.at(104, 1);
    return svg(896, e.base + 62, exchangeLabel, e.out +
      line(3, a.y, a.x, a.y) + dot(3, a.y) + dot(a.x, a.y, 'ink') +
      text(0, a.y - 14, 'Incarnation', 'ink', 22, 'start') +
      text(0, a.y + 28, 'the Son comes down', 'ink-dim', 16.5, 'start') + text(0, a.y + 50, 'into our nature', 'ink-dim', 16.5, 'start') +
      line(b.x, b.y, 893, b.y) + dot(893, b.y) + dot(b.x, b.y, 'ink') +
      text(896, b.y - 14, 'Theosis', 'ink', 22, 'end') +
      text(896, b.y + 28, 'by grace, raised', 'ink-dim', 16.5, 'end') + text(896, b.y + 50, 'into his life', 'ink-dim', 16.5, 'end'));
  }

  /* 2. Iron in the fire. The same wrought-iron spear three times; only its light changes. */
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function bar(cx, base, w, h, color, heat) {
    const r = w / 2;
    const top = base - h;
    const neck = top + h * 0.3; // foot of the spearhead
    const wide = top + h * 0.19; // its broadest point
    const c1 = neck + w * 0.6; // foot of the upper collar
    const c2 = base - h * 0.16; // foot of the lower collar
    const collar = w * 0.6;
    const blade = w * 1.15;
    const halfAt = (y) => {
      if (y < wide) return blade * ((y - top) / (wide - top));
      if (y < neck) return r * 0.7 + (blade - r * 0.7) * ((neck - y) / (neck - wide));
      if (y < c1 || (y > c2 - collar && y < c2)) return r * 1.5;
      return r;
    };
    const head = `M${cx} ${n(top)}L${n(cx + blade)} ${n(wide)}L${n(cx + r * 0.7)} ${n(neck)}H${n(cx - r * 0.7)}L${n(cx - blade)} ${n(wide)}Z`;
    const box = (y0, y1, half) => `M${n(cx - half)} ${n(y0)}H${n(cx + half)}V${n(y1)}H${n(cx - half)}Z`;
    const shape = head + box(neck, c1, r * 1.5) + box(c1, c2 - collar, r) + box(c2 - collar, c2, r * 1.5) + box(c2, base, r);
    let out = `<path d="${shape}" style="fill:var(--bg)"/>`;
    // Dither, like the carved images. heat(t) is its density at height t (0 foot, 1 tip).
    if (heat) {
      let d = '';
      for (let j = 1; j * 2 < h; j++) {
        const y = base - j * 2;
        const half = Math.min(halfAt(y), halfAt(y + 2));
        for (let i = -w; i < w; i++) {
          const x = cx + i * 2;
          if (Math.abs(x + 1 - cx) > half - 1.5) continue;
          if (heat((j * 2) / h) * 16 > BAYER[(j % 4) * 4 + ((i + w * 4) % 4)]) d += `M${n(x)} ${n(y)}h2v2h-2z`;
        }
      }
      out += `<path d="${d}" style="fill:var(--ink-dim)" shape-rendering="crispEdges"/>`;
    }
    // Ridge of the blade, then the twist in the shaft.
    let d = `${shape}M${cx} ${n(top)}V${n(neck)}`;
    const t0 = c1 + w * 0.5;
    const t1 = c2 - collar - w * 0.5;
    const turns = Math.round((t1 - t0) / (w * 0.7));
    const step = (t1 - t0) / turns;
    for (let i = 0; i < turns; i++) {
      const y = t0 + i * step;
      d += `M${n(cx - r)} ${n(y + step)}C${n(cx - r * 0.2)} ${n(y + step)} ${n(cx + r * 0.2)} ${n(y)} ${n(cx + r)} ${n(y)}`;
    }
    return out + path(d, color, 'stroke-width="1.5"');
  }
  function flame(cx, base, w, h, lean, color) {
    const p = (x, y) => `${n(cx + x * w + lean * y * y)} ${n(base - y * h)}`;
    return path(
      `M${p(0, 0)}C${p(-0.9, 0.02)} ${p(-1.25, 0.34)} ${p(-0.62, 0.58)}C${p(-0.3, 0.7)} ${p(-0.06, 0.82)} ${p(0, 1)}` +
      `C${p(0.06, 0.82)} ${p(0.3, 0.7)} ${p(0.62, 0.58)}C${p(1.25, 0.34)} ${p(0.9, 0.02)} ${p(0, 0)}`, color);
  }
  function iron({ xs, x0, x1, base, s, leg, w, h, names, messageY, H, W }) {
    let out = line(x0, base, x1, base) + dot(x0, base) + dot(x1, base);
    const head = s * 1.75;
    for (const x of xs) {
      out += path(arch(x, base, s, head, { leg }).d) + path(arch(x, base, s, head, { leg, inset: 6 }).d, 'rule');
      out += dot(x - s, base) + dot(x + s, base) + dot(x, base - leg - head);
    }
    const [a, b, c] = xs;
    out += bar(a, base, w, h, 'ink-faint');
    // Fire: flame tracery around the bar.
    const f = s - 12;
    for (const side of [-1, 1]) {
      out += flame(b + side * f * 0.6, base, f * 0.34, h * 0.62, side * f * 0.08, 'node');
      out += flame(b + side * f * 0.6, base, f * 0.17, h * 0.36, side * f * 0.05, 'node');
    }
    out += flame(b, base, f * 0.92, h * 1.24, 0, 'ink-dim') + flame(b, base, f * 0.68, h * 1.16, 0, 'ink-faint');
    out += bar(b, base, w, h, 'ink', (t) => 0.8 - t * 0.85);
    // Glow: rays, and the bar full of light.
    const cy = base - h * 0.52;
    for (let i = 0; i < 28; i++) {
      const a = (i / 14) * Math.PI;
      const [ux, uy] = [Math.cos(a), Math.sin(a)];
      const q = (kx, ky) => [c + ux * kx, cy + uy * ky];
      const far = i % 2 ? 0.8 : 1;
      const from = q(w * 2.1, h * 0.58);
      const to = q(w * 2.1 + (s - 14 - w * 2.1) * far, h * 0.58 + h * 0.2 * far);
      if (to[1] < base - 6) out += line(...from, ...to, i % 2 ? 'node' : 'ink-dim');
    }
    out += bar(c, base, w, h, 'ink', () => 0.82);
    xs.forEach((x, i) => {
      out += text(x, base + 33, 'iron', 'ink', 22);
      names[i].forEach((t, j) => { out += text(x, base + 57 + j * 21, t); });
      if (i) out += chevron((xs[i - 1] + x) / 2 + 2, base, 0, 'ink-dim', 4);
    });
    out += text(W / 2, messageY, 'union without absorption', 'ink');
    return svg(W, H, 'Iron in the fire, in three states: cold iron; iron in the fire; glowing iron, still iron. The bar keeps the same shape throughout. Union without absorption.', out);
  }

  /* 3. The road. Arches that grow from Baptism to glory. */
  function font(x, base, k) {
    const p = (a, b) => `${n(x + a * k)} ${n(base - b * k)}`;
    const wave = (y, w) => {
      let d = `M${p(-w, y)}`;
      for (let a = -w; a < w; a += w / 2) d += `Q${p(a + w / 8, y + 3)} ${p(a + w / 4, y)}Q${p(a + (w * 3) / 8, y - 3)} ${p(a + w / 2, y)}`;
      return d;
    };
    return path(
      `M${p(-30, 42)}H${n(x + 30 * k)}M${p(-28, 42)}C${p(-26, 26)} ${p(-14, 21)} ${p(-7, 20)}H${n(x + 7 * k)}C${p(14, 21)} ${p(26, 26)} ${p(28, 42)}` +
      `M${p(-7, 20)}L${p(-7, 6)}M${p(7, 20)}L${p(7, 6)}M${p(-16, 0)}L${p(-16, 6)}H${n(x + 16 * k)}L${p(16, 0)}`, 'ink-dim') +
      path(wave(50, 24) + wave(58, 24) + wave(66, 24), 'ink');
  }
  function seven(x, y, r) {
    let out = ring(x, y, r * 0.4, 'ink-dim') + cross(x, y, r * 0.24);
    for (let i = 0; i < 7; i++) {
      const a = ((i / 7) * 2 - 0.5) * Math.PI;
      const q = (k) => [x + Math.cos(a) * r * k, y + Math.sin(a) * r * k];
      out += line(...q(0.4), ...q(0.57), 'ink-dim') + ring(...q(0.78), r * 0.21, 'ink-dim') + dot(...q(0.78), 'ink', 2);
    }
    return out;
  }
  function rose(x, y, r) {
    let out = ring(x, y, r, 'ink', 'stroke-width="1.5"') + ring(x, y, r * 0.26, 'ink') + dot(x, y, 'ink', 3);
    const w = Math.PI / 12;
    for (let i = 0; i < 12; i++) {
      const a = (i / 6) * Math.PI;
      const q = (k, da = 0) => `${n(x + Math.cos(a + da) * r * k)} ${n(y + Math.sin(a + da) * r * k)}`;
      out += path(`M${q(0.26)}L${q(0.66, -w)}A${n(r * 0.19)} ${n(r * 0.19)} 0 0 1 ${q(0.66, w)}Z`, 'ink');
      out += ring(x + Math.cos(a + w) * r * 0.87, y + Math.sin(a + w) * r * 0.87, r * 0.075, 'ink-dim');
    }
    return out;
  }
  // One arch with its sign inside. i: 0 Baptism, 1 sacraments, 2 glory to glory, 3 glory.
  function station(i, x, base, s, h) {
    const head = s * 1.6;
    const leg = h - head;
    const shade = ['node', 'ink-faint', 'ink-dim', 'ink'][i]; // brighter along the road
    let out = path(arch(x, base, s, head, { leg }).d, shade, i === 3 ? 'stroke-width="1.5"' : '');
    if (i !== 2) out += path(arch(x, base, s, head, { leg, inset: 5 }).d, i === 3 ? 'node' : 'rule');
    if (i === 0) out += font(x, base, s / 46);
    if (i === 1) out += seven(x, base - leg * 0.98, s * 0.74);
    if (i === 2) {
      ['node', 'node', 'ink-faint', 'ink-faint'].forEach((c, j) => {
        const k = 0.2 + j * 0.2;
        out += path(arch(x, base, s * k, head * k, { leg: leg * k }).d, c);
      });
    }
    if (i === 3) {
      const r = s * 0.66;
      const y = base - leg - s * 0.28;
      out += rose(x, y, r);
      for (let j = -3; j <= 3; j++) {
        const a = Math.PI / 2 - j * 0.2;
        out += line(x + Math.cos(a) * (r + 7), y + Math.sin(a) * (r + 7), x + j * s * 0.25, base, j % 2 ? 'node' : 'ink-dim');
      }
    }
    return out + dot(x - s, base, shade) + dot(x + s, base, shade) + dot(x, base - h, shade);
  }
  const STOPS = [
    ['Baptism', ['deifying grace', 'received'], 'CCC 1999'],
    ['Sacraments', ['conform us', 'to the Son'], 'CCC 1129'],
    ['Glory to glory', ['transformed into', 'the same image'], '2 Cor 3:18'],
    ['Glory', ['resurrection and', 'beatific vision'], 'CCC 556, 1023-1028'],
  ];
  const roadLabel =
    'The road from Baptism to glory, as four arches that grow. Baptism: deifying grace received, CCC 1999. Sacraments: conform us to the Son, CCC 1129. ' +
    'Glory to glory: transformed into the same image, 2 Corinthians 3:18. Glory: resurrection and beatific vision, CCC 556 and 1023 to 1028.';

  function roadDesktop() {
    const base = 340;
    const xs = [112, 336, 560, 784];
    const size = [[50, 138], [62, 190], [74, 250], [92, 326]];
    let out = line(3, base, 893, base) + dot(3, base) + dot(893, base);
    xs.forEach((x, i) => {
      out += station(i, x, base, ...size[i]);
      if (i) out += chevron((xs[i - 1] + size[i - 1][0] + x - size[i][0]) / 2 + 2, base, 0);
      const [name, lines, cite] = STOPS[i];
      const red = i === 2 ? 'scripture' : null; // the Scripture stop
      out += text(x, base + 35, name, 'ink', 22) + text(x, base + 62, lines[0], red || 'ink-dim') + text(x, base + 84, lines[1], red || 'ink-dim') + text(x, base + 112, cite, red || 'ink-faint');
    });
    return svg(896, base + 120, roadLabel, out);
  }
  // Phone: a tower climbed from the bottom.
  function roadPhone() {
    const size = [[40, 112], [47, 142], [54, 172], [66, 226]];
    const gap = 26;
    const x = 69;
    let y = size.reduce((t, [, h]) => t + h + gap, 0) - gap + 6;
    const H = y + 6;
    let out = '';
    size.forEach(([s, h], i) => {
      const [name, lines, cite] = STOPS[i];
      out += line(3, y, 347, y, 'rule') + station(i, x, y, s, h);
      if (i < 3) out += line(x, y - h, x, y - h - gap) + chevron(x, y - h - gap / 2 - 3, -90);
      const parts = i === 3 ? ['CCC 556,', '1023-1028'] : [cite];
      const t = y - 72 - (i === 3 ? 22 : 0);
      out += text(150, t - 14, name, 'ink', 22, 'start');
      const red = i === 2 ? 'scripture' : null;
      lines.forEach((l, j) => { out += text(150, t + 12 + j * 21, l, red || 'ink-dim', 16.5, 'start'); });
      parts.forEach((l, j) => { out += text(150, t + 58 + j * 21, l, red || 'ink-faint', 16.5, 'start'); });
      y -= h + gap;
    });
    return svg(350, H, roadLabel, out);
  }

  window.DIAGRAMS['theosis/exchange'] = { phone: exchangePhone(), desktop: exchangeDesktop() };
  window.DIAGRAMS['theosis/iron'] = {
    phone: iron({ W: 350, H: 408, xs: [58, 175, 292], x0: 3, x1: 347, base: 270, s: 50, leg: 172, w: 12, h: 172, names: [['cold'], ['in fire'], ['glowing,', 'still iron']], messageY: 396 }),
    desktop: iron({ W: 896, H: 480, xs: [148, 448, 748], x0: 3, x1: 893, base: 356, s: 96, leg: 180, w: 20, h: 236, names: [['cold'], ['in the fire'], ['glowing, still iron']], messageY: 466 }),
  };
  window.DIAGRAMS['theosis/road'] = { phone: roadPhone(), desktop: roadDesktop() };
})();
