// One banner animation per topic. Each draws a single frame:
// (g, { w, h, t, a, b }) with t in seconds. Illustrative, not to scale.
const TAU = Math.PI * 2;
const { sin, cos, abs, min, max, sqrt, PI, hypot, exp } = Math;

const poly = (g, pts, color, width = 1.5, fill) => {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  if (fill) { g.closePath(); g.fillStyle = fill; g.fill(); }
  if (width) { g.strokeStyle = color; g.lineWidth = width; g.stroke(); }
};
const dot = (g, x, y, r, color) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = color; g.fill(); };
const alpha = (g, v, fn) => { const o = g.globalAlpha; g.globalAlpha = o * v; fn(); g.globalAlpha = o; };
const seq = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n, i));
const tag = (g, text, x, y, color) => { g.fillStyle = color; g.font = "600 14px 'JetBrains Mono', monospace"; g.fillText(text, x, y); };
// Drawing centre and size: right of the title on wide screens.
const stage = (w, h) => ({ cx: w > 700 ? w * 0.66 : w * 0.5, cy: h * 0.42, s: min(w * (w > 700 ? 0.5 : 0.85), h * 1.5) });

// NACA 00xx half thickness.
const naca = (x, t) => 5 * t * (0.2969 * sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1015 * x ** 4);
// Section with its leading edge at (x0, y0), nose-up angle ang (positive lowers the trailing edge).
function section(g, x0, y0, c, ang, color, t = 0.12, camber = 0.03) {
  const rot = (x, y) => [x0 + c * (x * cos(ang) - y * sin(ang)), y0 + c * (x * sin(ang) + y * cos(ang))];
  const yc = (x) => -4 * camber * x * (1 - x);
  const up = seq(40, (u) => { const x = u * u; return rot(x, yc(x) - naca(x, t)); });
  const lo = seq(40, (u) => { const x = (1 - u) ** 2; return rot(x, yc(x) + naca(x, t)); });
  poly(g, [...up, ...lo], color, 2, "rgba(8,12,22,0.85)");
}

// Potential flow about a Joukowski airfoil: mapped streamlines of a lifting cylinder.
function joukowski(g, { w, h, t, a, b }) {
  const { cx, cy, s } = stage(w, h);
  const al = 0.12 + 0.08 * sin(t * 0.5), k = s / 5.2;
  const mx = -0.1, my = 0.1, R = hypot(1 - mx, my), beta = Math.asin(my / R);
  const map = (x, y) => { // circle plane -> airfoil plane, then pitch nose up
    const d = x * x + y * y, X = x + x / d, Y = y - y / d;
    return [cx + k * (X * cos(al) + Y * sin(al)), cy - k * (-X * sin(al) + Y * cos(al))];
  };
  const G = 2 * R * sin(al + beta); // Kutta condition; positive is clockwise
  const vel = (x, y) => {
    const dx = x - mx, dy = y - my, r2 = dx * dx + dy * dy, c = cos(al), sn = sin(al);
    const ax = dx * c + dy * sn, ay = -dx * sn + dy * c, ra = (R * R) / (r2 * r2);
    const u = 1 - ra * (ax * ax - ay * ay), v = -ra * 2 * ax * ay;
    return [u * c - v * sn + (G * dy) / r2, u * sn + v * c - (G * dx) / r2];
  };
  for (let j = -9; j <= 9; j++) {
    let x = -6 * cos(al) - j * 0.28 * sin(al), y = -6 * sin(al) + j * 0.28 * cos(al) + 0.07;
    const pts = [];
    for (let i = 0; i < 360; i++) {
      const [u, v] = vel(x, y), n = hypot(u, v) || 1, step = 0.04;
      x += (u / n) * step;
      y += (v / n) * step;
      const r = hypot(x - mx, y - my);
      if (r < R * 1.002) { x = mx + ((x - mx) / r) * R * 1.002; y = my + ((y - my) / r) * R * 1.002; }
      pts.push(map(x, y));
    }
    alpha(g, 0.28, () => poly(g, pts, j > 0 ? a : b, 1));
    g.setLineDash([14, 60]);
    g.lineDashOffset = -t * (j > 0 ? 90 : 65);
    poly(g, pts, j > 0 ? a : b, 2);
    g.setLineDash([]);
  }
  poly(g, seq(90, (u) => map(mx + R * cos(u * TAU), my + R * sin(u * TAU))), "#e2e8f0", 2, "#0b1120");
}

// Wing bending and twisting a quarter cycle apart, as in classical flutter.
function flutter(g, { w, h, t, a, b }) {
  const { cx, cy, s } = stage(w, h);
  const x0 = cx - s * 0.5;
  for (let ghost = 6; ghost >= 0; ghost--) {
    const tt = t - ghost * 0.09;
    const at = (u) => {
      const bend = sin(tt * 3.4) * u * u * h * 0.16, twist = sin(tt * 3.4 - PI / 2) * u * 0.55;
      const c = s * 0.2 * (1 - 0.5 * u), x = x0 + u * s, y = cy + u * s * 0.06 - bend;
      return [[x, y - c * 0.45 - twist * c * 0.35], [x + c * 0.25, y + c * 0.45 + twist * c * 0.55]];
    };
    const le = seq(30, (u) => at(u)[0]), te = seq(30, (u) => at(1 - u)[1]);
    alpha(g, ghost ? 0.09 : 1, () => {
      poly(g, [...le, ...te, le[0]], a, ghost ? 1 : 2);
      if (!ghost) for (let i = 1; i < 12; i++) poly(g, at(i / 12), b, 1);
    });
  }
}

// Vortex lattice on a swept wing, control points pulsing with the span loading.
function lattice(g, { w, h, t, a, b }) {
  const { cx, cy, s } = stage(w, h);
  const P = (u, v) => { // u: -1..1 span, v: 0..1 chord
    const c = s * 0.24 * (1 - 0.6 * abs(u));
    return [cx + u * s * 0.5, cy + (abs(u) * s * 0.16 - s * 0.14 + v * c) * 0.9];
  };
  for (let i = -14; i <= 14; i++) poly(g, [P(i / 14, 0), P(i / 14, 1)], b, 1);
  for (let j = 0; j <= 5; j++) poly(g, seq(28, (u) => P(u * 2 - 1, j / 5)), b, 1);
  for (let i = -14; i < 14; i++) for (let j = 0; j < 5; j++) {
    const u = (i + 0.5) / 14, load = sqrt(1 - u * u) * (1 - j / 6);
    const [x, y] = P(u, (j + 0.75) / 5);
    dot(g, x, y, 1.2 + 2.8 * load * (0.65 + 0.35 * sin(t * 2.5 - abs(u) * 5 - j)), a);
  }
  g.setLineDash([8, 14]);
  g.lineDashOffset = -t * 40;
  for (let i = -14; i <= 14; i += 2) {
    const [x, y] = P(i / 14, 1);
    alpha(g, 0.45, () => poly(g, [[x, y], [x, h]], a, 1));
  }
  g.setLineDash([]);
}

// Boundary layer along a plate: laminar, then turbulent and much thicker.
function boundaryLayer(g, { w, h, t, a, b }) {
  const y0 = h * 0.52, x0 = w * 0.08, L = w * 0.86, tr = 0.45;
  const delta = (u) => (u < tr ? 0.14 * sqrt(u) : 0.14 * sqrt(tr) + 0.28 * max(0, u - tr) ** 0.8) * h;
  poly(g, [[x0, y0], [x0 + L, y0]], "#e2e8f0", 3);
  poly(g, seq(120, (u) => [x0 + u * L, y0 - delta(u) - (u > tr ? sin(u * 90 - t * 5) * 4 + sin(u * 37 - t * 3) * 3 : 0)]), a, 2);
  for (let i = 1; i <= 7; i++) {
    const u = i / 7.5, d = delta(u), x = x0 + u * L;
    const prof = seq(16, (v) => [x + 46 * (u < tr ? sin((v * PI) / 2) : v ** (1 / 7)), y0 - v * d]);
    alpha(g, 0.8, () => { poly(g, [[x, y0], [x, y0 - d]], b, 1); poly(g, prof, b, 1.5); });
  }
  for (let i = 0; i < 170; i++) {
    const v = (i * 0.618) % 1, u = (t * (0.03 + 0.09 * v) + i * 0.137) % 1, d = delta(u);
    const wob = u > tr ? sin(t * 9 + i) * d * 0.15 : 0;
    dot(g, x0 + u * L, y0 - 3 - v * d * 0.8 + wob, 1.6, u > tr ? b : a);
  }
}

// Wave fronts from a source whose Mach number rises and falls through 1.
function machCone(g, { w, h, t, a, b }) {
  const y = h * 0.42, M = 1.05 + 0.55 * sin(t * 0.35), x = w > 700 ? w * 0.74 : w * 0.7, c = min(w, h * 2) * 0.12;
  for (let i = 0; i < 14; i++) {
    const age = i * 0.35 + ((t * 1.1) % 0.35);
    alpha(g, max(0, 1 - age / 5), () => { g.beginPath(); g.arc(x - M * c * age, y, c * age, 0, TAU); g.strokeStyle = b; g.lineWidth = 1.4; g.stroke(); });
  }
  if (M > 1) {
    const mu = Math.asin(1 / M);
    for (const s of [-1, 1]) poly(g, [[x, y], [x - w * 0.6 * cos(mu), y + s * w * 0.6 * sin(mu)]], a, 2.5);
  }
  poly(g, [[x + 26, y], [x - 20, y - 6], [x - 12, y], [x - 20, y + 6]], "#fff", 1, "#fff");
  tag(g, `M ${M.toFixed(2)}`, x - 24, y - 18, a);
}

// Plan views morphing between configurations.
function morph(g, { w, h, t, a, b }) {
  const { cx, cy, s } = stage(w, h);
  const k = s * 0.5;
  // half outlines [x aft, y out]: conventional, blended wing body, canard, flying wing
  const shapes = [
    [[-.9,0],[-.78,.07],[-.12,.08],[.16,.95],[.3,.95],[.16,.09],[.62,.07],[.78,.36],[.88,.36],[.82,.05],[.92,0]],
    [[-.7,0],[-.52,.16],[-.18,.3],[.26,.95],[.42,.95],[.3,.42],[.36,.28],[.5,.18],[.44,.1],[.56,.05],[.58,0]],
    [[-.95,0],[-.6,.07],[-.52,.38],[-.42,.38],[-.4,.08],[.14,.09],[.42,.95],[.6,.95],[.62,.09],[.84,.06],[.9,0]],
    [[-.42,0],[-.28,.12],[-.05,.38],[.34,.95],[.46,.95],[.34,.6],[.38,.42],[.26,.28],[.36,.14],[.24,.07],[.3,0]],
  ];
  const p = t / 4, i = Math.floor(p) % 4, f = min(1, max(0, ((p % 1) - 0.55) / 0.45)), e = f * f * (3 - 2 * f);
  const pts = shapes[i].map((q, n) => q.map((v, d) => v + (shapes[(i + 1) % 4][n][d] - v) * e));
  const out = [...pts.map(([x, y]) => [cx + x * k, cy - y * k * 0.55]), ...[...pts].reverse().map(([x, y]) => [cx + x * k, cy + y * k * 0.55])];
  poly(g, out, a, 2, "rgba(59,130,246,0.12)");
  for (const [x, y] of out) dot(g, x, y, 2.5, b);
}

// Two-term drag polar with an operating point and its ray from the origin.
function polar(g, { w, h, t, a, b }) {
  const x0 = w > 700 ? w * 0.45 : w * 0.08, y0 = h * 0.66, sx = w > 700 ? w * 0.45 : w * 0.84, sy = h * 0.56;
  const P = (cl, cd0 = 0.025) => [x0 + ((cd0 + 0.055 * cl * cl) / 0.16) * sx, y0 - (cl / 1.5) * sy];
  for (let i = 0; i <= 8; i++) alpha(g, 0.18, () => { poly(g, [[x0 + (i / 8) * sx, y0], [x0 + (i / 8) * sx, y0 - sy]], b, 1); poly(g, [[x0, y0 - (i / 8) * sy], [x0 + sx, y0 - (i / 8) * sy]], b, 1); });
  poly(g, [[x0, y0 - sy], [x0, y0], [x0 + sx, y0]], "#94a3b8", 1.5);
  for (const c of [0.018, 0.034, 0.045]) alpha(g, 0.3, () => poly(g, seq(50, (u) => P(u * 1.4, c)), b, 1));
  const shown = min(1, t / 2.5);
  poly(g, seq(60, (u) => P(u * 1.45 * shown)), a, 3);
  const cl = 0.68 + 0.55 * sin(t * 0.7), [px, py] = P(cl);
  poly(g, [[x0, y0], [x0 + (px - x0) * 1.35, y0 + (py - y0) * 1.35]], b, 1.5);
  dot(g, px, py, 6, "#fff");
  tag(g, `L/D ${(cl / (0.025 + 0.055 * cl * cl)).toFixed(1)}`, px + 12, py + 4, b);
}

// Damped short-period pitch response of an airplane with an aft tail (nose to the left).
function pitch(g, { w, h, t, a, b }) {
  const { cx, cy, s } = stage(w, h);
  const resp = (tt) => { const u = ((tt % 6) + 6) % 6; return exp(-0.75 * u) * sin(4.2 * u); };
  poly(g, seq(160, (u) => [w * u, h * 0.55 - resp(t - (1 - u) * 6) * h * 0.14]), b, 1.5);
  g.save();
  g.translate(cx, cy);
  g.rotate(resp(t) * 0.28);
  const k = s * 0.45;
  poly(g, [[-k, 0], [-k * .86, -k * .09], [k * .3, -k * .1], [k * .82, -k * .06], [k, -k * .36], [k * 1.1, -k * .36], [k * 1.02, 0], [k * .4, k * .06], [-k * .82, k * .09], [-k, 0]], a, 2, "rgba(8,12,22,0.8)");
  section(g, -k * .22, k * .02, k * .42, 0.03, "#e2e8f0");
  section(g, k * .78, -k * .04, k * .2, resp(t + 0.2) * 0.4, b, 0.1, 0);
  g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.strokeStyle = "#fff"; g.stroke(); dot(g, 0, 0, 2, "#fff");
  g.restore();
}

// Bezier control polygons reshaping a section, as an optimizer would.
function spline(g, { w, h, t, a, b }) {
  const { cx, cy, s } = stage(w, h);
  const c = s * 0.95, x0 = cx - c / 2;
  const wob = (i) => sin(t * 1.1 + i * 1.7) * 0.025 * exp(-t / 30) + sin(t * 0.7 + i) * 0.012;
  for (const side of [-1, 1]) {
    const ctrl = [[0, 0], [0, 0.075], [0.18, 0.13], [0.45, 0.12], [0.72, 0.07], [1, 0]]
      .map(([x, y], i) => [x0 + x * c, cy + side * (y * (side < 0 ? 1 : 0.55) + (i && i < 5 ? wob(i * side) : 0)) * c]);
    g.setLineDash([4, 5]); poly(g, ctrl, b, 1); g.setLineDash([]);
    const bez = (u) => { let p = ctrl; while (p.length > 1) p = p.slice(1).map((q, i) => [p[i][0] + (q[0] - p[i][0]) * u, p[i][1] + (q[1] - p[i][1]) * u]); return p[0]; };
    poly(g, seq(70, bez), a, 2.5);
    g.fillStyle = b;
    ctrl.forEach(([x, y]) => g.fillRect(x - 4, y - 4, 8, 8));
    const [px, py] = bez((t * 0.18) % 1);
    dot(g, px, py, 4, "#fff");
  }
}

// Slat and flap extending and retracting, with the flow turning behind them.
function flaps(g, { w, h, t, a, b }) {
  const { cx, cy, s } = stage(w, h);
  const c = s * 0.6, f = 0.5 - 0.5 * cos(t * 0.7), x0 = cx - c * 0.55;
  for (let j = -6; j <= 6; j++) {
    const pts = seq(90, (u) => {
      const x = x0 - c * 0.7 + u * c * 2.6, near = exp(-((j / 3.2) ** 2)), q = (x - x0) / c;
      return [x, cy + j * c * 0.085 + (j > 0 ? c * 0.04 : -c * 0.06) * near * exp(-((q - 0.4) ** 2) * 3) + near * f * c * 0.3 * (q > 0.6 ? min(1.4, (q - 0.6) ** 1.4 * 2) : 0)];
    });
    g.setLineDash([20, 26]); g.lineDashOffset = -t * (j < 0 ? 85 : 55);
    alpha(g, 0.5, () => poly(g, pts, j < 0 ? a : b, 1.5)); g.setLineDash([]);
  }
  section(g, x0, cy, c * 0.8, 0.02, "#e2e8f0", 0.13);
  section(g, x0 - c * (0.02 + 0.13 * f), cy + c * 0.07 * f, c * 0.16, -0.05 - 0.42 * f, a, 0.22, 0.06);
  section(g, x0 + c * (0.74 + 0.12 * f), cy + c * 0.06 * f, c * 0.28, 0.02 + 0.68 * f, a, 0.13, 0.05);
}

// Attached shocks and expansion fans on a diamond section.
function shocks(g, { w, h, t, a, b }) {
  const { cx, cy, s } = stage(w, h);
  const c = s * 0.5, th = c * 0.09, L = [cx - c / 2, cy], T = [cx + c / 2, cy], U = [cx, cy - th], D = [cx, cy + th];
  const mu = 0.62 + 0.1 * sin(t * 0.6), R = max(w, h);
  const ray = (p, ang, color, wd, al = 1) => alpha(g, al, () => poly(g, [p, [p[0] + R * cos(ang), p[1] + R * sin(ang)]], color, wd));
  for (const d of [-1, 1]) {
    ray(L, d * mu, a, 3); ray(T, d * mu * 0.9, a, 2.5);
    for (let i = 0; i < 7; i++) ray(d < 0 ? U : D, d * (mu * 1.15 - i * 0.07), b, 1, 0.55);
  }
  for (let i = 0; i < 90; i++) {
    const y = ((i * 0.618) % 1) * h, x = ((i * 0.37 + t * 0.28) % 1) * w, dy = y - cy;
    const inside = x > L[0] + abs(dy) / Math.tan(mu);
    alpha(g, 0.55, () => poly(g, [[x, y], [x + 26, y + (inside ? Math.sign(dy) * 5 : 0)]], inside ? a : "#94a3b8", 1));
  }
  poly(g, [L, U, T, D, L], "#fff", 2, "#0b1120");
}

// Nozzle exhaust with shock diamonds behind a turning propulsor.
function jet(g, { w, h, t, a, b }) {
  const y = h * 0.42, x0 = w > 700 ? w * 0.52 : w * 0.34, r = h * 0.09, L = w - x0;
  for (let i = 0; i < 260; i++) {
    const v = ((i * 0.618) % 1) * 2 - 1, u = (t * (0.5 - 0.2 * abs(v)) + i * 0.0731) % 1;
    const spread = r * (0.85 + u * 2.2);
    alpha(g, (1 - u) * 0.9, () => poly(g, [[x0 + u * L, y + v * spread], [x0 + u * L + 22, y + v * spread * 1.015]], abs(v) < 0.5 ? a : b, 2));
  }
  for (let i = 0; i < 6; i++) {
    const x = x0 + r * 1.2 + i * r * 2.1 + sin(t * 12) * 1.5, k = r * (0.62 - i * 0.07);
    alpha(g, 0.85 - i * 0.12, () => poly(g, [[x - r, y], [x, y - k], [x + r, y], [x, y + k], [x - r, y]], "#fff", 1.5, a));
  }
  poly(g, [[x0 - r * 5.2, y - r * 1.5], [x0 - r * 1.4, y - r * 1.6], [x0, y - r], [x0, y + r], [x0 - r * 1.4, y + r * 1.6], [x0 - r * 5.2, y + r * 1.5], [x0 - r * 5.6, y], [x0 - r * 5.2, y - r * 1.5]], "#e2e8f0", 2, "#0b1120");
  for (let i = 0; i < 5; i++) { const ang = t * 7 + (i * TAU) / 5; poly(g, [[x0 - r * 5, y], [x0 - r * 5, y + sin(ang) * r * 1.3]], b, 3); }
}

// Constraint diagram: boundaries sweep in and the design point moves along the edge.
function constraints(g, { w, h, t, a, b }) {
  const x0 = w > 700 ? w * 0.46 : w * 0.06, y0 = h * 0.66, sx = w > 700 ? w * 0.46 : w * 0.88, sy = h * 0.58;
  const P = (x, y) => [x0 + x * sx, y0 - y * sy];
  for (let i = 0; i <= 10; i++) alpha(g, 0.16, () => { poly(g, [P(i / 10, 0), P(i / 10, 1)], b, 1); poly(g, [P(0, i / 10), P(1, i / 10)], b, 1); });
  const k = (n) => min(1, max(0, (t - n * 0.5) / 1.4));
  const turn = (x) => 0.1 / (x + 0.1) + 0.42 * x, climb = () => 0.34, take = (x) => 0.12 + 0.62 * x, land = 0.74;
  const edge = (x) => max(turn(x), climb(), take(x));
  if (t > 2) alpha(g, 0.18, () => poly(g, [...seq(50, (u) => { const x = 0.04 + u * (land - 0.04); return P(x, min(1, edge(x))); }), P(land, 1), P(0.04, 1)], a, 0, a));
  [turn, climb, take].forEach((f, n) => poly(g, seq(60, (u) => { const x = 0.03 + u * 0.95 * k(n); return P(x, min(1, f(x))); }), [a, b, "#a78bfa"][n], 2.5));
  poly(g, [P(land, 0), P(land, k(3))], "#f87171", 2.5);
  const x = 0.52 + 0.19 * sin(t * 0.6), [px, py] = P(x, edge(x) + 0.03);
  dot(g, px, py, 6, "#fff");
  g.beginPath(); g.arc(px, py, 8 + ((t * 14) % 16), 0, TAU); g.strokeStyle = "rgba(255,255,255,0.4)"; g.lineWidth = 1; g.stroke();
}

// Smoke streaks over a section pitching through the stall and back.
function stall(g, { w, h, t, a, b }) {
  const { cx, cy, s } = stage(w, h);
  const c = s * 0.55, al = 0.05 + 0.36 * (0.5 - 0.5 * cos(t * 0.55)), sep = max(0, (al - 0.2) / 0.21);
  for (let j = -7; j <= 7; j++) {
    const pts = seq(110, (u) => {
      const x = cx - c * 1.4 + u * c * 3.2, q = (x - cx) / c, near = exp(-((j / 3) ** 2));
      let y = cy + j * c * 0.085 - near * c * 0.14 * exp(-q * q * 4) + near * al * c * 0.5 * (q > 0 ? min(1, q) : 0);
      if (j <= 0 && j > -5 && q > -0.15) y += sep * near * (-c * 0.13 * min(1, (q + 0.15) * 1.5) + sin(q * 13 - t * 7 + j) * c * 0.05 * min(1.4, q + 0.15) - al * c * 0.2 * max(0, q));
      return [x, y];
    });
    g.setLineDash([26, 20]); g.lineDashOffset = -t * 70;
    alpha(g, 0.6, () => poly(g, pts, sep > 0.15 && j <= 0 && j > -5 ? b : a, 1.5)); g.setLineDash([]);
  }
  section(g, cx - c * 0.5 * cos(al), cy - c * 0.5 * sin(al), c, al, "#e2e8f0", 0.13);
  tag(g, `α ${((al * 180) / PI).toFixed(0)}°${sep > 0.15 ? "  separated" : ""}`, cx - c * 0.5, cy + c * 0.42, sep > 0.15 ? b : a);
}

// Wind tunnel: test section walls, smoke rake and a model on its strut.
function tunnel(g, { w, h, t, a, b }) {
  const { cx, cy, s } = stage(w, h);
  const top = h * 0.1, bot = h * 0.72, c = s * 0.34;
  for (const y of [top, bot]) {
    poly(g, [[0, y], [w, y]], "#475569", 2);
    for (let x = 20; x < w; x += 60) dot(g, x, y + (y === top ? -7 : 7), 2, "#475569");
  }
  for (let j = 0; j < 13; j++) {
    const y0 = top + ((j + 0.5) / 13) * (bot - top), d = (y0 - cy) / c;
    const pts = seq(120, (u) => { const x = u * w, q = (x - cx) / c; return [x, y0 + Math.sign(d || 1) * c * 0.2 * exp(-q * q * 3 - d * d * 4) + (q > 0.5 ? sin(q * 7 - t * 6) * 5 * exp(-d * d * 14) : 0)]; });
    alpha(g, 0.2, () => poly(g, pts, a, 3));
    g.setLineDash([60, 40]); g.lineDashOffset = -t * 120 - j * 23; poly(g, pts, a, 1.2); g.setLineDash([]);
  }
  poly(g, [[cx, cy], [cx + c * 0.1, bot]], b, 5);
  section(g, cx - c * 0.5, cy, c, 0.1 + 0.07 * sin(t * 0.8), "#fff", 0.14);
}

// Counter-rotating wake vortices trailing from the two tips.
function vortices(g, { w, h, t, a, b }) {
  const y = h * 0.42, x0 = w * 0.83, span = h * 0.5;
  for (const side of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const pts = seq(220, (u) => {
        const r = 4 + 38 * sqrt(u), ph = side * (u * 30 - t * 5) + (k * TAU) / 5;
        return [x0 - u * x0 + cos(ph) * r * 0.35, y + side * (span * 0.5 - u * span * 0.08) + sin(ph) * r];
      });
      alpha(g, 0.55, () => poly(g, pts, side < 0 ? a : b, 1.3));
    }
  }
  poly(g, [[x0 + 40, y], [x0 - 8, y - span * 0.5], [x0 - 22, y - span * 0.5], [x0 - 6, y], [x0 - 22, y + span * 0.5], [x0 - 8, y + span * 0.5], [x0 + 40, y]], "#fff", 2, "#0b1120");
  poly(g, [[x0 - 8, y - span * 0.5], [x0 - 30, y - span * 0.58]], "#fff", 3);
  poly(g, [[x0 - 8, y + span * 0.5], [x0 - 30, y + span * 0.58]], "#fff", 3);
}

// Airship drifting through cloud, with buoyancy arrows breathing.
function airship(g, { w, h, t, a, b }) {
  const { cx, cy, s } = stage(w, h);
  for (let i = 0; i < 9; i++) {
    const x = w + 120 - ((t * (8 + (i % 3) * 9) + i * w * 0.173) % (w + 240)), y = h * (0.12 + ((i * 0.39) % 0.6));
    alpha(g, 0.06, () => { for (let k = 0; k < 4; k++) dot(g, x + k * 30, y + (k % 2) * 8, 28 - k * 3, "#cbd5e1"); });
  }
  const x = cx + sin(t * 0.3) * 20, y = cy + sin(t * 0.8) * 9, L = s * 0.36, r = L * 0.3;
  const hull = (th, k = 1) => [x + L * cos(th), y + k * r * sin(th) * (1 + 0.16 * cos(th))];
  poly(g, seq(100, (u) => hull(u * TAU)), a, 2, "rgba(8,12,22,0.85)");
  for (const k of [-0.5, 0, 0.5]) alpha(g, 0.45, () => poly(g, seq(50, (u) => hull(PI - u * PI, k)), a, 1));
  // nose to the right (blunt), fins at the tapered left end
  for (const d of [-1, 1]) poly(g, [[x - L * .72, y + d * r * .45], [x - L * 1.08, y + d * r * 1.05], [x - L * 1.12, y + d * r * .3], [x - L * .93, y + d * r * .1]], b, 2, "#0b1120");
  poly(g, [[x - L * .12, y + r * .98], [x + L * .2, y + r * .98], [x + L * .15, y + r * 1.22], [x - L * .07, y + r * 1.22]], "#e2e8f0", 1.5, "#0b1120");
  const len = 26 + 6 * sin(t * 1.6);
  for (const dx of [-0.4, 0, 0.4]) {
    const ax = x + dx * L, ay = y - r - 14;
    poly(g, [[ax, ay], [ax, ay - len]], b, 2);
    poly(g, [[ax - 6, ay - len + 8], [ax, ay - len], [ax + 6, ay - len + 8]], b, 2);
  }
}

// Planform sweeping and tapering under its elliptic span loading.
function planform(g, { w, h, t, a, b }) {
  const { cx, cy, s } = stage(w, h);
  const half = s * (0.44 + 0.06 * sin(t * 0.5)), sweep = 0.28 + 0.2 * sin(t * 0.45), lam = 0.45 + 0.28 * sin(t * 0.7), cr = s * 0.2;
  const y0 = cy - s * 0.02, tip = y0 + half * sweep;
  poly(g, [[cx, y0], [cx + half, tip], [cx + half, tip + cr * lam], [cx, y0 + cr], [cx - half, tip + cr * lam], [cx - half, tip], [cx, y0]], a, 2, "rgba(0,220,130,0.07)");
  poly(g, [[cx - half, tip + cr * lam * 0.25], [cx, y0 + cr * 0.25], [cx + half, tip + cr * lam * 0.25]], b, 1);
  const base = y0 - s * 0.06, load = (u) => base - sqrt(max(0, 1 - u * u)) * s * 0.17;
  poly(g, seq(80, (u) => [cx + (u * 2 - 1) * half, load(u * 2 - 1)]), b, 2.5);
  for (let i = -10; i <= 10; i++) {
    const u = i / 10.5, x = cx + u * half;
    alpha(g, 0.3 + 0.5 * (0.5 + 0.5 * sin(t * 3 - abs(i) * 0.6)), () => poly(g, [[x, base], [x, load(u)]], b, 1.2));
  }
}

export const motifs = { joukowski, flutter, lattice, boundaryLayer, machCone, morph, polar, pitch, spline, flaps, shocks, jet, constraints, stall, tunnel, vortices, airship, planform };
