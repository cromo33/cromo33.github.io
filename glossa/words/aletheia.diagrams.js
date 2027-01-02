// window.DIAGRAMS['aletheia/<id>'] = { phone: '<svg>', desktop: '<svg>' }
// Drawn 1:1 with the page: 350 wide on a phone, 896 on desktop. No ids, so both can sit in the DOM.
window.DIAGRAMS ||= {};
(() => {
  const n = (v) => +v.toFixed(2);
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const svg = (w, h, label, body) =>
    `<svg viewBox="0 0 ${w} ${n(h)}" role="img" aria-label="${label}" style="overflow:visible${w > 400 ? `;max-width:${w}px` : ''}" fill="none" stroke-width="1" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const path = (d, color = 'node', extra = '') => `<path d="${d}" style="stroke:var(--${color})" ${extra}/>`;
  const solid = (d, color = 'node', fill = 'bg', extra = '') => `<path d="${d}" style="stroke:var(--${color});fill:var(--${fill})" ${extra}/>`;
  const line = (x1, y1, x2, y2, color = 'node', extra = '') => path(`M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}`, color, extra);
  const ring = (x, y, r, color = 'node', extra = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" style="stroke:var(--${color})" ${extra}/>`;
  const dot = (x, y, color = 'node', r = 2.5) => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" style="fill:var(--${color})"/>`;
  const chevron = (x, y, deg, color = 'ink', s = 5) =>
    `<path d="M${-s} ${-s}L0 0L${-s} ${s}" transform="translate(${n(x)} ${n(y)}) rotate(${n(deg)})" style="stroke:var(--${color})" stroke-width="1.5"/>`;
  const cross = (x, y, r, color = 'ink') => path(`M${n(x)} ${n(y - r)}V${n(y + r)}M${n(x - r * 0.68)} ${n(y - r * 0.28)}H${n(x + r * 0.68)}`, color, 'stroke-width="1.5"');
  // Departure Mono: 16.5 for labels, 22 for names. Scripture is blood red and glows.
  const text = (x, y, str, color = 'ink-dim', size = 16.5, anchor = 'middle') =>
    `<text x="${n(x)}" y="${n(y)}" text-anchor="${anchor}" style="font-family:var(--font-label);font-size:${size}px;fill:var(--${color})${color === 'scripture' ? ';text-shadow:var(--scripture-glow)' : ''}">${str}</text>`;
  const lines = (x, y, list, color, anchor, size = 16.5) => list.map((t, i) => text(x, y + i * 21, t, color, size, anchor)).join('');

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
  // Pointed arch standing on y: half-span s, straight leg, head rise h.
  function arch(x, y, s, leg, h, inset = 0) {
    const R = (s * s + h * h) / (2 * s);
    const c = R - s;
    const r = R - inset;
    const half = r - c;
    const top = Math.sqrt(r * r - c * c);
    return {
      d: `M${n(x - half)} ${n(y)}V${n(y - leg)}A${n(r)} ${n(r)} 0 0 1 ${n(x)} ${n(y - leg - top)}A${n(r)} ${n(r)} 0 0 1 ${n(x + half)} ${n(y - leg)}V${n(y)}`,
      has(px, py) {
        if (py > y || Math.abs(px - x) > half) return false;
        return py > y - leg || Math.hypot(Math.abs(px - x) + c, y - leg - py) < r;
      },
    };
  }

  // A robed figure, h tall, feet at (x, y). arms: 'down', 'up', 'reach' (towards dir). lit: dither density on the robe.
  function person(x, y, h, { color = 'ink', lit = 0, arms = 'down', dir = 1, lean = 0 } = {}) {
    const k = h / 100;
    const p = (a, b) => `${n(x + dir * (a + lean * b * 0.01) * k)} ${n(y - b * k)}`;
    const robe = `M${p(-20, 0)}C${p(-17, 30)} ${p(-15, 52)} ${p(-13, 72)}Q${p(0, 82)} ${p(13, 72)}C${p(15, 52)} ${p(17, 30)} ${p(20, 0)}Z`;
    let out = solid(robe, color, 'bg', 'stroke-width="1.5"');
    if (lit) {
      out += dither(x - 24 * k, y - 78 * k, x + 24 * k, y, (px, py) => {
        const b = (y - py) / k;
        const a = Math.abs((px - x) / k - dir * lean * b * 0.01);
        const half = b > 72 ? 12 - (b - 72) * 1.6 : 20 - b * 0.1;
        return a < half - 1 ? lit : 0;
      }, 'ink-dim');
    }
    out += path(`M${p(-5, 62)}C${p(-7, 40)} ${p(-9, 20)} ${p(-9, 2)}M${p(4, 58)}C${p(6, 38)} ${p(8, 20)} ${p(8, 2)}`, 'node');
    if (arms === 'up') out += path(`M${p(-12, 70)}L${p(-26, 86)}L${p(-23, 104)}M${p(12, 70)}L${p(26, 86)}L${p(23, 104)}`, color, 'stroke-width="1.5"');
    if (arms === 'reach') out += path(`M${p(10, 68)}L${p(28, 64)}L${p(40, 72)}`, color, 'stroke-width="1.5"');
    return out + `<circle cx="${n(x + dir * lean * 0.89 * k)}" cy="${n(y - 90 * k)}" r="${n(9 * k)}" style="stroke:var(--${color});fill:var(--${lit > 0.5 ? 'ink-dim' : 'bg'})" stroke-width="1.5"/>`;
  }
  // The same man crouched, arms round his knees.
  function crouch(x, y, h, color = 'ink') {
    const k = h / 60;
    const p = (a, b) => `${n(x + a * k)} ${n(y - b * k)}`;
    return solid(`M${p(-24, 0)}C${p(-30, 20)} ${p(-22, 42)} ${p(-2, 42)}C${p(8, 42)} ${p(12, 36)} ${p(13, 30)}L${p(22, 2)}L${p(26, 0)}Z`, color, 'bg', 'stroke-width="1.5"') +
      path(`M${p(-8, 32)}C${p(0, 22)} ${p(10, 18)} ${p(18, 17)}M${p(-12, 4)}C${p(-4, 14)} ${p(4, 24)} ${p(13, 30)}`, color) +
      `<circle cx="${n(x + 8 * k)}" cy="${n(y - 44 * k)}" r="${n(9 * k)}" style="stroke:var(--${color});fill:var(--bg)" stroke-width="1.5"/>`;
  }
  // The glory: a round of rays with an open centre.
  function glory(x, y, r, from = 0, to = 2 * Math.PI, count = 36) {
    let out = ring(x, y, r * 0.3, 'ink', 'stroke-width="1.5"') + ring(x, y, r * 0.24, 'ink-dim');
    for (let i = 0; i < count; i++) {
      const a = from + ((to - from) * (i + 0.5)) / count;
      const q = (k) => [x + Math.cos(a) * r * k, y + Math.sin(a) * r * k];
      out += line(...q(0.36), ...q(i % 2 ? 0.66 : 0.96), i % 2 ? 'node' : 'ink-dim');
    }
    return out;
  }

  /* 1. The lamp. Christ between two niches; the same light reaches both. */
  function niche(x, y, s, leg, h, inside, toX, toY) {
    const a = arch(x, y, s, leg, h);
    const b = arch(x, y, s, leg, h, 7);
    const d0 = Math.hypot(toX - x, toY - (y - leg));
    return solid(a.d, 'ink', 'bg', 'stroke-width="1.5"') +
      dither(x - s, y - leg - h, x + s, y, (px, py) => (b.has(px, py) ? clamp(0.62 - (Math.hypot(px - toX, py - toY) - d0 + s) / (s * 3.6)) : 0), 'ink-faint') +
      path(b.d, 'node') + inside + line(x - s - 8, y, x + s + 8, y, 'ink-dim') + dot(x - s, y, 'ink') + dot(x + s, y, 'ink');
  }
  // Three circles, one shape: the mystery of God, not a portrait.
  const trefoil = (x, y, r) => [[-90], [30], [150]].map(([a]) => {
    const t = (a * Math.PI) / 180;
    return `<circle cx="${n(x + Math.cos(t) * r * 0.58)}" cy="${n(y + Math.sin(t) * r * 0.58)}" r="${n(r * 0.7)}" style="stroke:var(--ink);fill:var(--bg);fill-opacity:0.55" stroke-width="1.5"/>`;
  }).join('');
  function flame(x, y, r) {
    return glory(x, y, r) + `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.24)}" style="fill:var(--bg)"/>` + ring(x, y, r * 0.3, 'ink', 'stroke-width="1.5"') + cross(x, y, r * 0.17);
  }
  const lampLabel = 'One light, Christ, stands between two niches and lights both. In one: God, who he is, John 1:18. In the other: man, who we are called to be, Gaudium et Spes 22.';
  function beam(x0, y0, x1, y1, w0, w1) {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const [ux, uy] = [(x1 - x0) / len, (y1 - y0) / len];
    const pad = Math.max(w0, w1);
    return dither(Math.min(x0, x1) - pad, Math.min(y0, y1) - pad, Math.max(x0, x1) + pad, Math.max(y0, y1) + pad, (px, py) => {
      const t = ((px - x0) * ux + (py - y0) * uy) / len;
      if (t < 0 || t > 1) return 0;
      const off = Math.abs((px - x0) * uy - (py - y0) * ux);
      const w = w0 + (w1 - w0) * t;
      return off < w ? 0.34 * (1 - t * 0.55) * (1 - off / w * 0.5) : 0;
    }, 'ink-faint');
  }
  function lampDesktop() {
    const [cy, y, L, C, R] = [170, 290, 130, 448, 766];
    const body = beam(C - 74, cy, L + 84, cy, 20, 92) + beam(C + 74, cy, R - 84, cy, 20, 92) +
      niche(L, y, 84, 130, 116, trefoil(L, y - 112, 44), C, cy) + niche(R, y, 84, 130, 116, person(R, y - 1, 150, { lit: 0.3 }), C, cy) + flame(C, cy, 104) +
      text(C, y + 32, 'Christ', 'ink', 22) + text(C, y + 57, 'the Word made flesh', 'scripture') +
      text(L, y + 32, 'God', 'ink', 22) + text(L, y + 57, 'who he is') + text(L, y + 79, 'John 1:18', 'scripture') +
      text(R, y + 32, 'man', 'ink', 22) + text(R, y + 57, 'who we are called to be') + text(R, y + 79, 'GS 22', 'ink-faint');
    return svg(896, y + 88, lampLabel, body);
  }
  function lampPhone() {
    const x = 92;
    const [y1, cy, y2] = [196, 312, 600];
    const body = beam(x, cy - 50, x, y1 + 4, 14, 62) + beam(x, cy + 50, x, y2 - 180, 14, 62) +
      niche(x, y1, 72, 104, 86, trefoil(x, y1 - 90, 36), x, cy) + niche(x, y2, 72, 104, 86, person(x, y2 - 1, 126, { lit: 0.3 }), x, cy) + flame(x, cy, 74) +
      text(186, y1 - 100, 'God', 'ink', 22, 'start') + text(186, y1 - 75, 'who he is', 'ink-dim', 16.5, 'start') + text(186, y1 - 53, 'John 1:18', 'scripture', 16.5, 'start') +
      text(186, cy - 10, 'Christ', 'ink', 22, 'start') + lines(186, cy + 15, ['the Word', 'made flesh'], 'scripture', 'start') +
      text(186, y2 - 110, 'man', 'ink', 22, 'start') + lines(186, y2 - 85, ['who we are', 'called to be'], 'ink-dim', 'start') + text(186, y2 - 41, 'GS 22', 'ink-faint', 16.5, 'start');
    return svg(350, y2 + 6, lampLabel, body);
  }

  /* 2. The leaves. Fig leaves one over another on one stem, with the man inside; the question goes through all of them. */
  // [angle from up, length, half-width]: a long middle lobe, two beside it, two low ones, and the rounded base with its notch.
  const LOBES = [[0, 1, 0.37], [0.8, 0.92, 0.36], [-0.8, 0.92, 0.36], [1.62, 0.74, 0.4], [-1.62, 0.74, 0.4], [2.45, 0.5, 0.42], [-2.45, 0.5, 0.42]];
  function leafAt(a, tilt) { // radius of a fig leaf round its stem point, a = 0 up
    const t = Math.atan2(Math.sin(a + tilt), Math.cos(a + tilt));
    const notch = 1 - 0.8 * Math.pow(clamp((Math.abs(t) - 2.5) / (Math.PI - 2.5)), 1.5);
    return notch * Math.max(0.5, ...LOBES.map(([m, len, w]) => {
      const u = Math.abs(t - m) / w;
      return u < 1 ? 0.5 + (len - 0.5) * Math.pow(1 - u * u, 0.75) : 0;
    }));
  }
  function veins(x, y, r, tilt) {
    return LOBES.slice(0, 5).map(([m, len]) => {
      const a = m - tilt;
      const q = (k) => [x + Math.sin(a) * r * k, y - Math.cos(a) * r * k];
      return line(...q(len * 0.58), ...q(len - 0.05), 'ink-dim');
    }).join('');
  }
  function leaf(x, y, r, tilt, color, width) {
    const pts = [];
    for (let i = 0; i < 300; i++) {
      const a = (i / 300) * 2 * Math.PI - Math.PI;
      const q = r * leafAt(a, tilt);
      pts.push(`${n(x + Math.sin(a) * q)} ${n(y - Math.cos(a) * q)}`);
    }
    return path(`M${pts.join('L')}Z`, color, `stroke-width="${width}"`);
  }
  const LEAVES = [[0.5, 0.04, 'the sin'], [0.67, -0.07, 'the hiding'], [0.84, 0.06, 'the excuse'], [1.02, -0.03, 'blindness']];
  const EDGE = [1.05, 1.0, 1.5, 1.62]; // where each label meets its leaf
  function leavesArt(x, y, R) { // (x, y) is the stem point
    const inside = (px, py, [k, tilt]) => Math.hypot(px - x, py - y) < R * k * leafAt(Math.atan2(px - x, y - py), tilt);
    let out = dither(x - R * 1.1, y - R * 1.1, x + R * 1.1, y + R * 0.6, (px, py) => {
      const i = LEAVES.findIndex((l) => inside(px, py, l));
      return i < 1 ? 0 : 0.04 + i * 0.13;
    }, 'ink-faint');
    LEAVES.forEach(([k, tilt], i) => { out += leaf(x, y, R * k, tilt, i === 3 ? 'ink' : 'ink-dim', i === 3 ? 1.5 : 1); });
    return out + veins(x, y, R * LEAVES[3][0], LEAVES[3][1]) +
      path(`M${x} ${n(y + R * 0.03)}C${n(x + R * 0.02)} ${n(y + R * 0.3)} ${n(x - R * 0.05)} ${n(y + R * 0.45)} ${n(x - R * 0.02)} ${n(y + R * 0.66)}`, 'ink', 'stroke-width="4"');
  }
  function leafPoint(x, y, R, i) {
    const q = R * LEAVES[i][0] * leafAt(EDGE[i], LEAVES[i][1]);
    return [x + Math.sin(EDGE[i]) * q, y - Math.cos(EDGE[i]) * q];
  }
  const leavesLabel = 'A man crouches inside fig leaves that grow one over another from one stem, pride. From the inside out: the sin, the hiding, the excuse, blindness. ' +
    'A ray with the words Where art thou, Genesis 3:9, passes through every leaf and reaches him.';
  function ray(x0, y0, x1, y1) {
    return line(x0, y0, x1, y1, 'scripture', 'stroke-width="2" style="stroke:var(--scripture);filter:drop-shadow(0 0 4px var(--scripture))"') + chevron(x1, y1, (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI, 'scripture', 6);
  }
  function leavesDesktop() {
    const [x, y, R] = [372, 290, 264];
    let out = leavesArt(x, y, R) + crouch(x - 2, y - 20, 60) + ray(112, 66, x - 30, y - 74);
    out += text(0, 30, 'Where art thou?', 'scripture', 22, 'start') + text(0, 54, 'Genesis 3:9', 'scripture', 16.5, 'start');
    const notes = ['what was done', 'so that no one sees', 'someone else did it', 'he stops seeing it'];
    notes.forEach((b, i) => {
      const ly = 84 + i * 84;
      const [px, py] = leafPoint(x, y, R, i);
      out += line(px, py, 666, ly - 6, 'ink-dim') + dot(px, py, 'ink', 3) + text(676, ly, LEAVES[i][2], 'ink', 22, 'start') + text(676, ly + 24, b, 'ink-dim', 16.5, 'start');
    });
    out += text(x + 20, y + R * 0.64, 'pride', 'ink', 22, 'start') + text(x + 102, y + R * 0.64, 'the stem', 'ink-dim', 16.5, 'start');
    return svg(896, y + R * 0.66 + 10, leavesLabel, out);
  }
  function leavesPhone() {
    const [x, y, R] = [126, 236, 150];
    let out = leavesArt(x, y, R) + crouch(x - 1, y - 12, 34) + ray(34, 62, x - 18, y - 42);
    out += text(0, 24, 'Where art thou?', 'scripture', 22, 'start') + text(0, 47, 'Genesis 3:9', 'scripture', 16.5, 'start');
    LEAVES.forEach(([, , name], i) => {
      const ly = 92 + i * 66;
      const [px, py] = leafPoint(x, y, R, i);
      out += line(px, py, 344 - name.length * 10.5, ly - 5, 'ink-dim') + dot(px, py, 'ink', 2.5) + text(350, ly, name, 'ink', 16.5, 'end');
    });
    out += text(x + 14, y + R * 0.64, 'pride, the stem', 'ink', 16.5, 'start');
    return svg(350, y + R * 0.66 + 8, leavesLabel, out);
  }

  /* 3. The light above both. Two people under one opening in a dome. */
  const lightLabel = 'Two people stand under a dome with one opening at the top. Light falls through it on both. Each looks up at the same light: not in me, not in you, but above our minds.';
  function dome(cx, base, r, wall, hole, gap, h, names) {
    const spring = base - wall;
    const top = spring - Math.sqrt(r * r - hole * hole);
    let out = '';
    // beam
    out += dither(cx - r, top - 6, cx + r, base, (px, py) => {
      const t = (py - top) / (base - top);
      const half = hole + (gap * 1.45 - hole) * Math.max(0, t);
      const off = Math.abs(px - cx);
      return off < half ? 0.5 - 0.26 * clamp(t) - 0.16 * (off / half) : 0;
    }, 'ink-faint');
    // dome: two shells, with coffers between
    const a0 = Math.asin(hole / r);
    for (const side of [-1, 1]) {
      const pt = (rad, a) => `${n(cx + side * Math.sin(a) * rad)} ${n(spring - Math.cos(a) * rad)}`;
      const sweep = side === 1 ? 1 : 0;
      const R2 = r + 18;
      out += solid(`M${pt(r, a0)}A${r} ${r} 0 0 ${sweep} ${pt(r, Math.PI / 2)}V${base}H${n(cx + side * R2)}V${spring}A${R2} ${R2} 0 0 ${1 - sweep} ${pt(R2, a0)}Z`, 'ink', 'bg', 'stroke-width="1.5"');
      out += dither(Math.min(cx + side * r, cx + side * R2) - r, top - 20, Math.max(cx + side * r, cx + side * R2) + r, base, (px, py) => {
        const rad = py < spring ? Math.hypot(px - cx, py - spring) : Math.abs(px - cx);
        if ((px - cx) * side < 0 || rad < r + 3 || rad > R2 - 3 || (py < spring && Math.abs(px - cx) < hole + 3)) return 0;
        return side === 1 ? 0.14 : 0.34;
      }, 'ink-faint');
      for (let i = 1; i < 7; i++) {
        const a = a0 + ((Math.PI / 2 - a0) * i) / 7;
        out += path(`M${pt(r, a)}L${pt(r - 9, a)}`, 'node');
      }
      out += path(`M${pt(r - 9, a0 + 0.1)}A${r - 9} ${r - 9} 0 0 ${sweep} ${pt(r - 9, Math.PI / 2)}`, 'rule');
    }
    out += line(cx - r - 26, base, cx + r + 26, base, 'ink-dim') + `<ellipse cx="${cx}" cy="${base}" rx="${n(gap * 1.45)}" ry="7" style="stroke:var(--ink-dim);fill:var(--bg)"/>`;
    [-1, 1].forEach((side, i) => {
      const x = cx + side * gap;
      const hy = base - h * 0.92;
      out += line(x - side * 6, hy - 10, cx + side * hole * 0.35, top + 8, 'ink', 'stroke-dasharray="2 6"');
      out += person(x, base + 2, h, { dir: -side, lit: 0.42 }) + text(x, base + 34, names[i], 'ink', 22);
    });
    return { out, top };
  }
  function lightDesktop() {
    const d = dome(448, 372, 250, 40, 42, 92, 112, ['I', 'you']);
    return svg(896, 436, lightLabel, d.out +
      text(448, d.top - 30, 'the unchangeable light', 'ink', 22) +
      lines(0, 250, ['not I in you,', 'nor you in me'], 'ink-dim', 'start') +
      lines(896, 250, ['above', 'our minds'], 'ink-dim', 'end') + text(448, 428, 'Confessions XII.25', 'ink-faint'));
  }
  function lightPhone() {
    const d = dome(175, 318, 150, 70, 28, 58, 92, ['I', 'you']);
    return svg(350, 426, lightLabel, d.out + text(175, d.top - 30, 'the unchangeable light', 'ink', 16.5) +
      text(175, 380, 'not I in you, nor you in me:', 'ink-dim') + text(175, 401, 'above our minds', 'ink-dim') + text(175, 424, 'Confessions XII.25', 'ink-faint'));
  }

  /* 4. The measure. One rose: planned, built, seen. */
  function rose(x, y, r, { color = 'ink', detail = true, width = 1 } = {}) {
    let out = ring(x, y, r, color, `stroke-width="${width}"`) + ring(x, y, r * 0.24, color);
    const w = Math.PI / 12;
    for (let i = 0; i < 12; i++) {
      const a = (i / 6) * Math.PI;
      const q = (k, da = 0) => `${n(x + Math.cos(a + da) * r * k)} ${n(y + Math.sin(a + da) * r * k)}`;
      out += path(`M${q(0.24)}L${q(0.66, -w)}A${n(r * 0.175)} ${n(r * 0.175)} 0 0 1 ${q(0.66, w)}Z`, color, `stroke-width="${width}"`);
      if (detail) out += ring(x + Math.cos(a + w) * r * 0.86, y + Math.sin(a + w) * r * 0.86, r * 0.075, color);
    }
    return out;
  }
  function plan(x, y, r) {
    let out = '';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 2 * Math.PI;
      out += line(x - Math.cos(a) * r * 1.16, y - Math.sin(a) * r * 1.16, x + Math.cos(a) * r * 1.16, y + Math.sin(a) * r * 1.16, 'rule');
    }
    out += ring(x, y, r * 0.66, 'rule') + ring(x, y, r * 0.86, 'rule') + rose(x, y, r, { color: 'ink-dim' });
    // compass: point at the centre, pencil on the rim
    const a = -0.5;
    const tip = [x + Math.cos(a) * r, y + Math.sin(a) * r];
    const head = [x + r * 0.62, y - r * 1.28];
    out += line(x, y, ...head, 'ink', 'stroke-width="2"') + line(...tip, ...head, 'ink', 'stroke-width="2"') + dot(x, y, 'ink', 3) + dot(...tip, 'ink', 3) +
      `<circle cx="${n(head[0])}" cy="${n(head[1])}" r="5" style="stroke:var(--ink);fill:var(--bg)" stroke-width="2"/>`;
    return out;
  }
  function stone(x, y, r) {
    const R = r * 1.14;
    const holes = (px, py) => {
      const d = Math.hypot(px - x, py - y) / r;
      let a = Math.atan2(py - y, px - x) / (Math.PI / 6);
      a = Math.abs(a - Math.round(a)) * (Math.PI / 6);
      if (d < 0.19) return true;
      if (d > 0.3 && d < 0.66) return a < (Math.PI / 12) * 0.78 * ((d - 0.1) / 0.56);
      if (d >= 0.66 && d < 0.8) return Math.hypot(d - 0.66, a * d) < 0.145;
      const b = Math.PI / 12 - a;
      return Math.hypot(d * Math.cos(b) - 0.86, d * Math.sin(b)) < 0.06;
    };
    return dither(x - R, y - R, x + R, y + R, (px, py) => {
      const d = Math.hypot(px - x, py - y);
      if (d > R || holes(px, py)) return 0;
      return 0.6 - ((px - x) * 0.55 + (py - y) * 0.25) / R * 0.5;
    }, 'ink-dim') + ring(x, y, R, 'ink', 'stroke-width="2"') + rose(x, y, r, { color: 'ink', width: 1 });
  }
  function eye(x, y, r) {
    const w = r * 1.72;
    const h = r * 1.5;
    return path(`M${n(x - w)} ${n(y)}Q${n(x)} ${n(y - h)} ${n(x + w)} ${n(y)}Q${n(x)} ${n(y + h)} ${n(x - w)} ${n(y)}Z`, 'ink', 'stroke-width="1.5"') +
      path(`M${n(x - w)} ${n(y - r * 0.22)}Q${n(x)} ${n(y - h * 1.32)} ${n(x + w)} ${n(y - r * 0.22)}`, 'node') +
      dither(x - w, y - r, x + w, y + r, (px, py) => {
        const u = (px - x) / w;
        const edge = (h / 2) * (1 - u * u);
        const d = Math.hypot(px - x, py - y);
        return Math.abs(py - y) < edge - 2 && d > r * 0.62 ? 0.16 : 0;
      }, 'ink-faint') + rose(x, y, r * 0.6, { color: 'ink', detail: false }) + dot(x, y, 'ink', r * 0.1);
  }
  const measureLabel = 'The same rose window three times. God’s mind, where a compass draws it: measures, and is not measured. The thing, built in stone: measures, and is measured. Our mind, an eye with the rose in it: is measured.';
  const MEASURE = [['God’s mind', ['measures,', 'is not measured']], ['the thing', ['measures,', 'and is measured']], ['our mind', ['is measured']]].map(([a, b]) => [a.replace('’', "'"), b]);
  function measureDesktop() {
    const [y, r] = [158, 84];
    const xs = [124, 448, 772];
    let out = plan(xs[0], y, r) + stone(xs[1], y, r) + eye(xs[2], y, r * 0.9 * 0.8);
    out += line(236, y, 334, y, 'ink-dim') + chevron(336, y, 0, 'ink') + line(560, y, 632, y, 'ink-dim') + chevron(634, y, 0, 'ink');
    xs.forEach((x, i) => { out += text(x, 302, MEASURE[i][0], 'ink', 22) + lines(x, 328, MEASURE[i][1], 'ink-dim', 'middle'); });
    return svg(896, 356, measureLabel, out);
  }
  function measurePhone() {
    const r = 62;
    const ys = [104, 292, 466];
    const x = 88;
    let out = plan(x, ys[0], r) + stone(x, ys[1], r) + eye(x, ys[2], 50);
    out += line(x, 180, x, 206, 'ink-dim') + chevron(x, 210, 90, 'ink') + line(x, 372, x, 404, 'ink-dim') + chevron(x, 408, 90, 'ink');
    ys.forEach((y, i) => { out += text(188, y - 14, MEASURE[i][0], 'ink', 22, 'start') + lines(188, y + 12, MEASURE[i][1], 'ink-dim', 'start'); });
    return svg(350, 512, measureLabel, out);
  }

  /* 5. The stairs. One staircase through one landing: down into the dark, up into the light. */
  const DOWN = ['false judgment', 'bent desire', 'sin', 'habit', 'slavery'];
  const UP = ['clear judgment', 'ordered desire', 'good act', 'virtue', 'freedom'];
  const stairsLabel = 'One staircase with a man on the landing in the middle. Going down into the dark: false judgment, bent desire, sin, habit, slavery, with a chain. ' +
    'Going up into the light: clear judgment, ordered desire, good act, virtue, freedom, by grace.';
  function stairs({ W, x0, w, land, rise, top, fig, size }) {
    // step 0 is the lowest (slavery), 5 the landing, 10 the top (freedom)
    const xs = [];
    let x = x0;
    for (let i = 0; i < 11; i++) { xs.push(x); x += i === 5 ? land : w; }
    xs.push(x);
    const yOf = (i) => top + (10 - i) * rise;
    const floor = yOf(0) + 34;
    let d = `M${xs[0]} ${floor}`;
    for (let i = 0; i < 11; i++) d += `V${yOf(i)}H${xs[i + 1]}`;
    d += `V${floor}`;
    let out = '';
    // light falling from the top right over the upper flight
    out += dither(xs[5], 0, xs[11], floor, (px, py) => {
      const i = Math.min(10, xs.findIndex((v, k) => px < xs[k + 1]));
      const under = py - yOf(i);
      if (under < 0 || i < 6) return 0;
      return clamp((i - 4) / 6) * 0.62 * clamp(1 - under / (rise * 1.7));
    }, 'ink-dim');
    out += path(d, 'ink-dim', 'stroke-width="1.5"');
    for (let i = 6; i < 11; i++) out += path(`M${xs[i]} ${yOf(i)}H${xs[i + 1]}`, 'ink', 'stroke-width="2.5"');
    for (let i = 0; i < 5; i++) out += path(`M${xs[i]} ${yOf(i)}H${xs[i + 1]}`, 'node', 'stroke-width="2.5"');
    DOWN.forEach((name, j) => {
      const i = 4 - j;
      out += text(xs[i + 1] + 8, yOf(i) + 20, name, j === 4 ? 'ink' : 'ink-dim', size, 'start');
    });
    UP.forEach((name, j) => {
      const i = 6 + j;
      out += text(j ? xs[i] - 8 : (xs[5] + xs[6]) / 2 - fig * 0.3, yOf(i) + 14, name, j === 4 ? 'ink' : 'ink-dim', size, 'end');
    });
    const cx = (xs[5] + xs[6]) / 2;
    // the chain, from his ankle down the lower flight
    const from = [cx - fig * 0.2, yOf(5) - 8];
    const to = [xs[0] + w * 0.5, yOf(0) - 10];
    const count = Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 13);
    const ang = (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI;
    for (let k = 0; k <= count; k++) {
      const t = k / count;
      const sag = Math.sin(t * Math.PI) * -6;
      out += `<ellipse cx="${n(from[0] + (to[0] - from[0]) * t)}" cy="${n(from[1] + (to[1] - from[1]) * t - sag - 8)}" rx="8" ry="${k % 2 ? 1.5 : 4}" transform="rotate(${n(ang)} ${n(from[0] + (to[0] - from[0]) * t)} ${n(from[1] + (to[1] - from[1]) * t - sag - 8)})" style="stroke:var(--${t < 0.5 ? 'ink-faint' : 'node'})"/>`;
    }
    out += person(cx, yOf(5), fig, { lit: 0.25, arms: 'reach' });
    return { out, xs, yOf, floor, cx };
  }
  function stairsDesktop() {
    const s = stairs({ W: 896, x0: 8, w: 76, land: 112, rise: 40, top: 92, fig: 62, size: 16.5 });
    const gx = (s.xs[10] + s.xs[11]) / 2;
    return svg(896, s.floor + 8, stairsLabel, glory(gx, 40, 40, 0, Math.PI * 2, 24) + s.out +
      text(s.xs[10] - 18, 36, 'free indeed', 'scripture', 22, 'end') + text(s.xs[10] - 18, 60, 'John 8:36', 'scripture', 16.5, 'end') +
      text(8, s.yOf(0) - 130, 'the servant of sin', 'scripture', 16.5, 'start') + text(8, s.yOf(0) - 108, 'John 8:34', 'scripture', 16.5, 'start') +
      text(s.xs[11] - 16, s.floor - 12, 'the climb is by grace', 'ink-dim', 16.5, 'end'));
  }
  function stairsPhone() {
    const s = stairs({ W: 350, x0: 3, w: 29, land: 54, rise: 40, top: 92, fig: 58, size: 16.5 });
    return svg(350, s.floor + 8, stairsLabel, glory(330, 42, 34, 0, Math.PI * 2, 20) + s.out +
      text(3, 24, 'free indeed', 'scripture', 22, 'start') + text(3, 48, 'John 8:36', 'scripture', 16.5, 'start') +
      text(s.xs[11] - 12, s.floor - 34, 'the servant of sin', 'scripture', 16.5, 'end') + text(s.xs[11] - 12, s.floor - 12, 'John 8:34', 'scripture', 16.5, 'end'));
  }

  /* 6. The window. One sun, three panes: the light is the same, the glass is not. */
  const windowLabel = 'One sun shines on three windows. The first is covered in grime, pride, and the floor behind it is dark. The second is half clean, repentance. The third is clear, a clean heart, and the light comes through whole. The light does not change.';
  function pane(x, y, s, leg, h, clear, drop, slant) {
    const a = arch(x, y, s, leg, h);
    const b = arch(x, y, s, leg, h, 6);
    const noise = (px, py) => { const v = Math.sin(px * 12.9898 + py * 78.233) * 43758.5453; return v - Math.floor(v); };
    const blotch = (px, py) => 0.5 + 0.5 * Math.sin(px * 0.11 + Math.sin(py * 0.07) * 2.2) * Math.cos(py * 0.09 + Math.sin(px * 0.05) * 2);
    const grime = (px, py) => clamp((1 - clear) * 1.35 - blotch(px, py) * (0.3 + clear * 0.9) + (noise(px >> 2, py >> 2) - 0.5) * 0.2);
    let out = solid(a.d + 'Z', 'ink', 'bg', 'stroke-width="1.5"');
    // light in the glass where there is no grime
    out += dither(x - s, y - leg - h, x + s, y, (px, py) => (b.has(px, py) ? 0.1 + 0.72 * (1 - clamp(grime(px, py) * 1.6)) : 0), 'ink-dim');
    // tracery
    out += path(b.d, 'ink-faint') + line(x, y, x, y - leg - h + 8, 'bg', 'stroke-width="3"') + line(x, y, x, y - leg - h + 8, 'ink-faint');
    for (let k = 1; k < 4; k++) out += line(x - s + 6, y - (leg * k) / 3.4, x + s - 6, y - (leg * k) / 3.4, 'ink-faint');
    out += line(x - s - 7, y, x + s + 7, y, 'ink', 'stroke-width="2"');
    // light on the floor behind
    out += dither(x - s, y + 4, x + s + slant, y + drop, (px, py) => {
      const t = (py - y) / drop;
      const u = px - x - slant * t;
      if (Math.abs(u) > (s - 6) * (1 + t * 0.15) || Math.abs(u) < 2) return 0;
      return Math.pow(clear, 1.3) * (0.78 - t * 0.4);
    }, 'ink-dim');
    return out;
  }
  function windowArt({ W, sun, r, xs, y, s, leg, h, drop, slant, names, size, H, all }) {
    let out = '';
    xs.forEach((x) => {
      for (const k of [-0.5, 0, 0.5]) {
        const [tx, ty] = [x + k * s, y - leg - h * (1.06 - Math.abs(k) * 0.56)];
        const len = Math.hypot(tx - sun[0], ty - sun[1]);
        const q = r * 1.12 / len;
        out += line(sun[0] + (tx - sun[0]) * q, sun[1] + (ty - sun[1]) * q, tx, ty, k ? 'node' : 'ink-dim');
      }
    });
    out += `<circle cx="${sun[0]}" cy="${sun[1]}" r="${r}" style="fill:var(--bg)"/>` + glory(...sun, r, 0, Math.PI * 2, 32) + dither(sun[0] - r * 0.3, sun[1] - r * 0.3, sun[0] + r * 0.3, sun[1] + r * 0.3, (px, py) => (Math.hypot(px - sun[0], py - sun[1]) < r * 0.28 ? 0.8 : 0), 'ink');
    xs.forEach((x, i) => {
      out += pane(x, y, s, leg, h, [0, 0.52, 1][i], drop, slant);
      names[i].forEach((t, j) => { out += text(x + slant * 0.4, y + drop + 30 + j * 23, t, j && !all ? 'ink-dim' : 'ink', j ? 16.5 : size); });
    });
    return svg(W, H, windowLabel, out);
  }
  const windowDesktop = () => windowArt({ W: 896, sun: [448, 52], r: 52, xs: [140, 448, 756], y: 372, s: 78, leg: 120, h: 112, drop: 62, slant: 26, size: 22, H: 496,
    names: [['pride', 'keeps the grime'], ['repentance', 'cleans it'], ['a clean heart', 'lets the light in']] }) ;
  const windowPhone = () => windowArt({ W: 350, sun: [175, 42], r: 42, xs: [55, 172, 289], y: 306, s: 46, leg: 92, h: 76, drop: 46, slant: 12, size: 16.5, H: 410,
    names: [['pride'], ['repentance'], ['clean', 'heart']], all: true });

  /* 7. The arch. Two halves and a keystone; beside it, what each half does alone. */
  const archLabel = 'An arch of cut stones. Truth is one half, charity the other, and Christ is the keystone where they meet. Mercy and truth have met each other, Psalm 84:11. ' +
    'Beside it each half stands alone and has fallen: truth without love is cold, love without truth is sentimental.';
  function voussoir(cx, cy, r0, r1, a0, a1, shift = [0, 0], turn = 0) {
    const p = (r, a) => [cx + Math.cos(a) * r, cy - Math.sin(a) * r];
    const pts = [p(r0, a0), p(r1, a0), p(r1, a1), p(r0, a1)];
    const mx = pts.reduce((t, q) => t + q[0], 0) / 4;
    const my = pts.reduce((t, q) => t + q[1], 0) / 4;
    return pts.map(([x, y]) => {
      const [dx, dy] = [x - mx, y - my];
      return [mx + dx * Math.cos(turn) - dy * Math.sin(turn) + shift[0], my + dx * Math.sin(turn) + dy * Math.cos(turn) + shift[1]];
    });
  }
  const inPoly = (pts, x, y) => {
    let hit = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i];
      const [xj, yj] = pts[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  };
  function block(pts, tone, color = 'ink-dim', stroke = 'ink') {
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    return solid(`M${pts.map((p) => `${n(p[0])} ${n(p[1])}`).join('L')}Z`, stroke, 'bg', 'stroke-width="1.5"') +
      dither(x0, y0, x1, y1, (x, y) => (inPoly(pts, x, y) ? tone * (1.25 - 0.5 * ((x - x0) / (x1 - x0 || 1))) : 0), color);
  }
  function wholeArch(cx, cy, r0, r1, pier) {
    let out = '';
    const N = 13;
    const step = Math.PI / N;
    for (let i = 0; i < N; i++) {
      const key = i === 6;
      const gap = 0.012;
      const pts = voussoir(cx, cy, key ? r0 - 5 : r0, key ? r1 + 12 : r1, i * step + gap, (i + 1) * step - gap);
      out += block(pts, key ? 0.02 : i < 6 ? 0.18 : 0.46);
    }
    for (const side of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        const [a, b] = [cx + side * r0, cx + side * r1];
        const [x0, x1] = [Math.min(a, b), Math.max(a, b)];
        const y0 = cy + 2 + (k * pier) / 2;
        out += block([[x0, y0], [x1, y0], [x1, y0 + pier / 2 - 2], [x0, y0 + pier / 2 - 2]], side < 0 ? 0.46 : 0.18);
      }
    }
    return out + cross(cx, cy - (r0 + r1) / 2 - 3, (r1 - r0) * 0.42) + line(cx - r1 - 14, cy + pier, cx + r1 + 14, cy + pier, 'ink-dim');
  }
  // Half an arch with no keystone: the lower stones stand, the upper ones lie on the ground.
  function fallen(cx, cy, r0, r1, pier, side, tone) {
    let out = '';
    const N = 13;
    const step = Math.PI / N;
    const base = cy + pier;
    const put = (i, shift, turn) => {
      const j = side < 0 ? N - 1 - i : i;
      const s = side < 0 ? 1 : -1;
      return block(voussoir(cx, cy, r0, r1, j * step + 0.02, (j + 1) * step - 0.02, [s * shift[0], shift[1]], s * turn), tone, 'ink-faint', 'ink-faint');
    };
    const [a, b] = [cx + side * r0, cx + side * r1];
    out += block([[Math.min(a, b), cy + 2], [Math.max(a, b), cy + 2], [Math.max(a, b), base], [Math.min(a, b), base]], tone, 'ink-faint', 'ink-faint');
    out += put(0, [0, 0], 0) + put(1, [0, 0], 0) + put(2, [3, 2], 0.1);
    const w = r1 - r0;
    const low = (i) => base - w * 0.42 - (cy - Math.sin((i + 0.5) * step) * ((r0 + r1) / 2));
    out += put(3, [w * 0.1, low(3)], 0.9) + put(4, [w * 0.35, low(4)], 0.3) + put(5, [w * 0.75, low(5)], 1.35);
    return out + line(cx - (side < 0 ? r1 + 8 : -4), base, cx + (side < 0 ? 4 + w : r1 + 8), base, 'node');
  }
  function archDesktop() {
    const [cx, cy, r0, r1, pier] = [448, 218, 116, 170, 92];
    const base = cy + pier;
    return svg(896, base + 88, archLabel, wholeArch(cx, cy, r0, r1, pier) +
      text(cx, 20, 'Christ', 'ink', 22) + text(cx, cy - 20, 'Mercy and truth', 'scripture') + text(cx, cy + 2, 'have met', 'scripture') + text(cx, cy + 24, 'each other', 'scripture') + text(cx, cy + 52, 'Psalm 84:11', 'scripture') +
      text(cx - 143, base + 32, 'truth', 'ink', 22) + text(cx + 143, base + 32, 'charity', 'ink', 22) +
      fallen(154, cy + 20, 70, 104, 72, -1, 0.3) + fallen(742, cy + 20, 70, 104, 72, 1, 0.16) +
      text(108, base + 34, 'truth alone', 'ink') + text(108, base + 57, 'cold, oppressive') + text(108, base + 79, 'Lumen Fidei 27', 'ink-faint') +
      text(788, base + 34, 'love alone', 'ink') + text(788, base + 57, 'sentimentality') + text(788, base + 79, 'CiV 3', 'ink-faint'));
  }
  function archPhone() {
    const [cx, cy, r0, r1, pier] = [175, 192, 104, 150, 76];
    const base = cy + pier;
    const y2 = 404;
    return svg(350, y2 + 138, archLabel, wholeArch(cx, cy, r0, r1, pier) +
      text(cx, 18, 'Christ', 'ink', 22) + text(cx, cy - 22, 'Mercy and truth', 'scripture') + text(cx, cy, 'have met', 'scripture') + text(cx, cy + 22, 'each other', 'scripture') + text(cx, cy + 48, 'Psalm 84:11', 'scripture') +
      text(52, base + 30, 'truth', 'ink', 22) + text(298, base + 30, 'charity', 'ink', 22) +
      fallen(112, y2, 56, 84, 58, -1, 0.3) + fallen(238, y2, 56, 84, 58, 1, 0.16) +
      text(0, y2 + 86, 'truth alone', 'ink', 16.5, 'start') + lines(0, y2 + 108, ['cold (LF 27)'], 'ink-dim', 'start') +
      text(350, y2 + 86, 'love alone', 'ink', 16.5, 'end') + lines(350, y2 + 108, ['sentimentality', '(CiV 3)'], 'ink-dim', 'end'));
  }

  /* 8. Out of the trees, towards the face. Grace runs under the whole road. */
  const faceLabel = 'A road from the trees of the garden to the glory of God. Genesis 3:8: a man hides among the trees. Aletheia: he stands in the light, seen. Metanoia: he turns and walks. Theosis: he shines. ' +
    'Revelation 22:4: they shall see his face. A stream of grace runs beneath the whole road.';
  function tree(x, y, h, color = 'ink-faint', tone = 0.3) {
    const r = h * 0.3;
    const cy = y - h + r;
    const blobs = [[0, 0, 1], [-0.72, 0.5, 0.72], [0.72, 0.5, 0.72], [-0.3, 0.95, 0.6], [0.36, 0.95, 0.6]];
    const inside = (px, py) => blobs.some(([a, b, k]) => Math.hypot(px - x - a * r, py - cy - b * r) < k * r);
    return solid(`M${n(x - h * 0.045)} ${n(y)}L${n(x - h * 0.025)} ${n(y - h * 0.5)}H${n(x + h * 0.025)}L${n(x + h * 0.045)} ${n(y)}Z`, color, 'bg') +
      blobs.map(([a, b, k]) => `<circle cx="${n(x + a * r)}" cy="${n(cy + b * r)}" r="${n(k * r)}" style="stroke:var(--${color});fill:var(--bg)"/>`).join('') +
      blobs.map(([a, b, k]) => `<circle cx="${n(x + a * r)}" cy="${n(cy + b * r)}" r="${n(k * r - 1)}" style="fill:var(--bg)"/>`).join('') +
      dither(x - r * 1.5, y - h, x + r * 1.5, y - h * 0.2, (px, py) => (inside(px, py) ? tone * (1.3 - (py - y + h) / (r * 3)) * (1.1 + (px - x) / (r * 2.6)) : 0), color);
  }
  function stream(x0, y0, x1, y1, amp, width) {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const [ux, uy] = [(x1 - x0) / len, (y1 - y0) / len];
    let out = '';
    for (let k = -2; k <= 2; k++) {
      let d = '';
      for (let t = 0; t <= len; t += 6) {
        const o = k * width * 0.22 + Math.sin(t / 17 + k * 0.9) * amp;
        d += `${d ? 'L' : 'M'}${n(x0 + ux * t - uy * o)} ${n(y0 + uy * t + ux * o)}`;
      }
      out += path(d, k % 2 ? 'ink-faint' : 'ink-dim');
    }
    return out;
  }
  function faceDesktop() {
    const y = 268;
    const gx = 776;
    let out = dither(380, 0, 896, y, (px, py) => 0.5 * clamp(1 - Math.hypot((px - gx) * (px < gx ? 0.34 : 1), py - 130) / 116), 'ink-faint');
    out += glory(gx, 130, 112, 0, Math.PI * 2, 48);
    out += tree(80, y, 184) + tree(214, y, 170) + tree(146, y, 212, 'ink-dim', 0.36) + crouch(146, y, 46) + tree(96, y + 2, 92, 'ink-faint', 0.42) + tree(194, y + 2, 84, 'ink-faint', 0.42);
    out += person(338, y, 96, { lit: 0.14 }) + person(484, y, 102, { lit: 0.34, arms: 'reach', lean: 10 }) + person(632, y, 110, { lit: 0.72, arms: 'up' });
    for (const x of [296, 410, 562]) out += chevron(x, y - 30, 0, 'ink-dim');
    out += line(0, y, 896, y, 'ink-dim') + stream(0, y + 22, 896, y + 22, 3, 22) + `<rect x="402" y="${y + 9}" width="92" height="27" style="fill:var(--bg)"/>` + text(448, y + 28, 'grace', 'ink', 22);
    const t = y + 76;
    out += text(146, t, 'hiding', 'ink', 22) + lines(146, t + 25, ['from the face', 'Genesis 3:8'], 'scripture', 'middle');
    out += text(338, t, 'Aletheia', 'ink', 22) + text(338, t + 25, 'seen');
    out += text(484, t, 'Metanoia', 'ink', 22) + text(484, t + 25, 'turned');
    out += text(632, t, 'Theosis', 'ink', 22) + text(632, t + 25, 'transformed');
    out += text(gx, t, 'seeing', 'ink', 22) + lines(gx, t + 25, ['his face', 'Apoc. 22:4'], 'scripture', 'middle');
    return svg(896, t + 54, faceLabel, out);
  }
  function facePhone() {
    const X = 92;
    const ys = [690, 524, 386, 244];
    let out = dither(0, 0, 184, 420, (px, py) => 0.5 * clamp(1 - Math.hypot(px - X, (py - 84) * (py > 84 ? 0.3 : 1)) / 88), 'ink-faint');
    out += glory(X, 84, 84, 0, Math.PI * 2, 40);
    out += tree(54, ys[0], 120) + tree(130, ys[0], 116) + tree(92, ys[0], 144, 'ink-dim', 0.36) + crouch(92, ys[0], 38) + tree(58, ys[0] + 2, 58, 'ink-faint', 0.42) + tree(128, ys[0] + 2, 54, 'ink-faint', 0.42);
    out += person(X, ys[1], 84, { lit: 0.14 }) + person(X, ys[2], 84, { lit: 0.34, arms: 'reach', lean: 10 }) + person(X, ys[3], 78, { lit: 0.72, arms: 'up' });
    ys.slice(1).forEach((y) => { out += line(X - 46, y, X + 46, y, 'ink-dim'); });
    out += line(0, ys[0], 184, ys[0], 'ink-dim');
    for (const y of [412, 270]) out += chevron(X, y, -90, 'ink-dim');
    // the stream climbs beside the road
    out += stream(197, ys[0], 197, 30, 3, 20);
    const L = 222;
    const put = (y, name, rest, color) => text(L, y, name, 'ink', 22, 'start') + lines(L, y + 24, rest, color, 'start');
    out += put(66, 'seeing', ['his face', 'Apoc. 22:4'], 'scripture') + put(206, 'Theosis', ['transformed'], 'ink-dim') + put(346, 'Metanoia', ['turned'], 'ink-dim') +
      put(482, 'Aletheia', ['seen'], 'ink-dim') + put(620, 'hiding', ['from', 'his face', 'Gen 3:8'], 'scripture');
    out += `<rect x="162" y="${ys[0] + 6}" width="70" height="26" style="fill:var(--bg)"/>` + text(197, ys[0] + 24, 'grace', 'ink', 22);
    return svg(350, ys[0] + 32, faceLabel, out);
  }

  const D = window.DIAGRAMS;
  D['aletheia/lamp'] = { phone: lampPhone(), desktop: lampDesktop() };
  D['aletheia/leaves'] = { phone: leavesPhone(), desktop: leavesDesktop() };
  D['aletheia/light'] = { phone: lightPhone(), desktop: lightDesktop() };
  D['aletheia/measure'] = { phone: measurePhone(), desktop: measureDesktop() };
  D['aletheia/stairs'] = { phone: stairsPhone(), desktop: stairsDesktop() };
  D['aletheia/window'] = { phone: windowPhone(), desktop: windowDesktop() };
  D['aletheia/arch'] = { phone: archPhone(), desktop: archDesktop() };
  D['aletheia/face'] = { phone: facePhone(), desktop: faceDesktop() };
})();
