// Interactive figures for the high-speed design note. Plain SVG, no libraries.
import { C, rad, deg, fx, el, label, line, path, arrow, canvas, legend, plot, range, sample, figure } from "../../assets/series.js";

const G = 1.4;
const niceTop = (v, step) => Math.max(step, Math.ceil(v / step) * step);
const fifths = (top) => [0, 1, 2, 3, 4, 5].map((i) => (top * i) / 5);

// NASA Glenn atmosphere model (feet, deg F, lb/ft^2, slug/ft^3).
function atmos(h) {
  let tf, p;
  if (h < 36152) { tf = 59 - 0.00356 * h; p = 2116 * Math.pow((tf + 459.7) / 518.6, 5.256); }
  else if (h < 82345) { tf = -70; p = 473.1 * Math.exp(1.73 - 0.000048 * h); }
  else { tf = -205.05 + 0.00164 * h; p = 51.97 * Math.pow((tf + 459.7) / 389.98, -11.388); }
  const tr = tf + 459.7;
  return { tr, p, rho: p / (1718 * tr), a: Math.sqrt(G * 1718 * tr) };
}

/* ---------- normal shock ---------- */
const m2sq = (m) => ((G - 1) * m * m + 2) / (2 * G * m * m - (G - 1));
const ptRatio = (m) => {
  const r = ((G + 1) * m * m) / ((G - 1) * m * m + 2), p = (2 * G * m * m - (G - 1)) / (G + 1);
  return Math.pow(r, G / (G - 1)) * Math.pow(p, -1 / (G - 1));
};
figure("fig-shock", (host) => {
  legend(host, [["Total pressure ratio", C.primary], ["Downstream Mach", C.blue]]);
  const P = plot(host, { x: [1, 4], y: [0, 1], xlabel: "Upstream Mach number", ylabel: "Ratio or Mach", xticks: range(1, 4, 0.5), yticks: range(0, 1, 0.2), height: 320, title: "Normal shock total pressure ratio and downstream Mach number" });
  P.curve(sample(1, 4, 90, ptRatio), { stroke: C.primary });
  P.curve(sample(1, 4, 90, (m) => Math.sqrt(m2sq(m))), { stroke: C.blue });
  P.dot(2, ptRatio(2), C.primary);
});

/* ---------- transonic stages (schematic) ---------- */
figure("fig-stages", (host) => {
  legend(host, [["Supersonic region", C.amber], ["Shock", C.red], ["Separated flow", C.muted, true]]);
  const w = Math.max(220, host.clientWidth), cols = w >= 640 ? 4 : 2, rows = 4 / cols, ch = 130;
  const { svg } = canvas(host, rows * ch, "Supersonic regions and shocks about a section at four Mach numbers");
  const cases = [
    { m: "Mach 0.72", up: [0.22, 0.28, 0.03], lo: null },
    { m: "Mach 0.77", up: [0.16, 0.52, 0.17], lo: null, sep: 0.52 },
    { m: "Mach 0.82", up: [0.12, 0.70, 0.24], lo: [0.22, 0.48, 0.12], sep: 0.70 },
    { m: "Mach 0.95", up: [0.10, 0.98, 0.27], lo: [0.14, 0.98, 0.20] }
  ];
  const cw = w / cols;
  cases.forEach((s, i) => {
    const x0 = (i % cols) * cw + cw * 0.08, c = cw * 0.8, y0 = Math.floor(i / cols) * ch + 72;
    const th = Math.min(c * 0.14, 18);
    const prof = (u) => th * 2.6 * Math.sqrt(u) * (1 - u) * (1 - 0.15 * u);
    const X = (u) => x0 + u * c;
    const upper = (u) => y0 - prof(u), lower = (u) => y0 + prof(u) * 0.7;
    const region = (spec, surf, dir) => {
      const [a, b, hh] = spec, h = hh * Math.min(c, 130) * 0.9 + 3;
      const pts = range(0, 20, 1).map((k) => { const u = a + ((b - a) * k) / 20; return [X(u), surf(u) + dir * h * Math.sin((Math.PI / 2) * Math.min(1, k / 8))]; });
      for (let k = 20; k >= 0; k--) { const u = a + ((b - a) * k) / 20; pts.push([X(u), surf(u)]); }
      path(svg, pts, { stroke: "none", fill: "rgba(245,158,11,0.28)", width: 0, close: true });
      line(svg, X(b), surf(b), X(b), surf(b) + dir * h * 1.1, C.red, 2.5);
    };
    region(s.up, upper, -1);
    if (s.lo) region(s.lo, lower, 1);
    const outline = sample(0, 1, 40, upper).map(([u, y]) => [X(u), y]);
    for (let k = 40; k >= 0; k--) outline.push([X(k / 40), lower(k / 40)]);
    path(svg, outline, { stroke: C.text, fill: C.panel, width: 1.5, close: true });
    if (s.sep) path(svg, [[X(s.sep), upper(s.sep) - 3], [X(0.85), upper(0.85) - 9], [X(1.04), y0 - 10]], { stroke: C.muted, dash: "4 3", width: 1.5 });
    label(svg, (i % cols) * cw + cw / 2, Math.floor(i / cols) * ch + 122, s.m, { anchor: "middle", fill: C.text });
  });
});

/* ---------- five-point drag rise ---------- */
figure("fig-rise", (host, v) => {
  const sh = (9 * Math.PI) / 2 * (v.am / v.len) ** 2;
  const fm = (M) => 1 - v.k * Math.pow(M - 1.2, 0.57) * (1 - (Math.PI * Math.pow(v.sw, 0.77)) / 100);
  const wave = (M) => (v.e * fm(M) * sh) / v.s;
  const A = wave(1.2), B = A, Cc = B / 2, D = 0.002, Md = v.mdd, E = Md - 0.08;
  const ok = Cc > D;
  const s1 = D / 0.08, s2 = (Cc - D) / (1 - Md);
  const sD = ok ? Math.min(0.06, 3 * s1, 3 * s2) : 0, sC = ok ? Math.min(B / 0.1, 3 * s2) : 0;
  const herm = (x0, y0, m0, x1, y1, m1) => {
    const h = x1 - x0;
    return sample(x0, x1, 30, (x) => {
      const t = (x - x0) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * m1;
    });
  };
  const top = niceTop(Math.max(A, D) * 1.2, 0.0025);
  legend(host, [["Faired rise", C.primary], ["Eq. 12.45 branch", C.blue], ["Line through B and C", C.muted, true]]);
  const P = plot(host, { x: [0.65, 2], y: [0, top], xlabel: "Mach number", ylabel: "Wave drag, counts", xticks: [0.8, 1, 1.2, 1.4, 1.6, 1.8, 2], yticks: fifths(top), yfmt: (y) => String(Math.round(y * 1e4)), height: 340, title: "Transonic and supersonic wave drag rise" });
  P.curve([[0.65, 0], [E, 0]], { stroke: C.primary });
  P.curve(herm(E, 0, 0, Md, D, sD), { stroke: C.primary });
  P.curve(herm(Md, D, sD, 1, Cc, sC), { stroke: C.primary });
  P.curve([[1, Cc], [1.05, B], [1.2, A]], { stroke: C.primary });
  P.curve([[0.953, Cc * 0.06], [1.05, B]], { stroke: C.muted, dash: "5 4", width: 1.5 });
  P.curve(sample(1.2, 2, 60, wave), { stroke: C.blue });
  [[E, 0, "E"], [Md, D, "D"], [1, Cc, "C"], [1.05, B, "B"], [1.2, A, "A"]].forEach(([x, y, n]) => {
    P.dot(x, y, C.amber, 4);
    const dx = n === "B" ? -4 : n === "A" ? 6 : -9, dy = n === "E" ? -8 : n === "A" || n === "B" ? -8 : -3;
    label(P.svg, P.sx(x) + dx, Math.max(12, P.sy(y) + dy), n, { anchor: "middle", fill: C.ink, size: 12 });
  });
  return [["Sears-Haack D/q", `${fx(sh, 2)} ft²`], ["D/q at Mach 1.2", `${fx(v.e * sh, 2)} ft²`], ["Points A, B", `${fx(A * 1e4, 0)} counts`], ["Mach term at 2.0", fx(fm(2), 3)], ["Critical Mach E", fx(E, 2)], ["Rule applies?", ok ? "yes" : "no: C below D"]];
});

/* ---------- peak drag against sweep ---------- */
figure("fig-peak", (host) => {
  legend(host, [["1.2 / √cos", C.primary], ["1.2 / cos", C.blue], ["Peak height ratio", C.amber]]);
  const a = plot(host, { x: [0, 60], y: [1, 2.5], xlabel: "Max-thickness sweep, deg", ylabel: "Mach at drag peak", xticks: range(0, 60, 10), yticks: range(1, 2.5, 0.5), yfmt: (y) => y.toFixed(1), height: 260, title: "Mach number of peak zero-lift drag against sweep" });
  a.curve(sample(0, 60, 60, (s) => 1.2 / Math.sqrt(Math.cos(rad(s)))), { stroke: C.primary });
  a.curve(sample(0, 60, 60, (s) => 1.2 / Math.cos(rad(s))), { stroke: C.blue });
  const b = plot(host, { x: [0, 60], y: [0, 1], xlabel: "Max-thickness sweep, deg", ylabel: "Peak / unswept", xticks: range(0, 60, 10), yticks: range(0, 1, 0.25), height: 240, title: "Peak drag relative to unswept wing" });
  b.curve(sample(0, 60, 60, (s) => Math.pow(Math.cos(rad(s)), 2.5)), { stroke: C.amber });
});

/* ---------- Mach cut planes (schematic) ---------- */
figure("fig-planes", (host) => {
  const w = Math.max(220, host.clientWidth), cols = w >= 600 ? 2 : 1, ph = 160;
  const { svg } = canvas(host, (2 / cols) * ph, "Cutting planes at Mach 1 and Mach 2");
  [["Mach 1: square cuts", 90], ["Mach 2: cuts at 30 deg", 30]].forEach(([name, mu], i) => {
    const pw = w / cols, x0 = (i % cols) * pw, y0 = Math.floor(i / cols) * ph, cy = y0 + 78;
    const L = pw - 24, X = (u) => x0 + 12 + u * L;
    const body = sample(0, 1, 40, (u) => cy - 13 * Math.pow(Math.sin(Math.PI * u), 0.8)).map(([u, y]) => [X(u), y]);
    for (let k = 40; k >= 0; k--) body.push([X(k / 40), cy + 13 * Math.pow(Math.sin(Math.PI * (k / 40)), 0.8)]);
    path(svg, body, { stroke: C.text, fill: "#1e293b", width: 1.5, close: true });
    path(svg, [[X(0.42), cy - 11], [X(0.66), cy - 46], [X(0.72), cy - 46], [X(0.64), cy - 12]], { stroke: C.text, fill: "#1e293b", width: 1.5, close: true });
    path(svg, [[X(0.42), cy + 11], [X(0.66), cy + 46], [X(0.72), cy + 46], [X(0.64), cy + 12]], { stroke: C.text, fill: "#1e293b", width: 1.5, close: true });
    const half = 52, run = mu === 90 ? 0 : half / Math.tan(rad(mu));
    const lo = run / L + 0.02, hi = 1 - run / L - 0.02;
    for (let k = 0; k < 5; k++) {
      const u = lo + ((hi - lo) * k) / 4;
      line(svg, X(u) - run, cy + half, X(u) + run, cy - half, C.primary, 1.25, "5 3");
    }
    label(svg, x0 + pw / 2, y0 + 152, name, { anchor: "middle", fill: C.text });
    arrow(svg, x0 + 12, y0 + 12, x0 + 52, y0 + 12, C.muted, 1.5);
    label(svg, x0 + 58, y0 + 16, "flow", { size: 12 });
  });
});

/* ---------- area rule: harmonic wave drag ---------- */
figure("fig-area", (host, v) => {
  const L = 60, Af = 25, N = 720, NH = 80;
  const Aw = (v.aw / 100) * Af, c = v.c / 100, w = v.w / 100, f = v.f / 100, off = v.off / 100;
  const bump = (x, mid) => (Math.abs(x - mid) < w / 2 ? Math.cos((Math.PI * (x - mid)) / w) ** 2 : 0);
  const dbump = (x, mid) => (Math.abs(x - mid) < w / 2 ? -(Math.PI / (w * L)) * Math.sin((2 * Math.PI * (x - mid)) / w) : 0);
  const body = (x) => Af * Math.pow(Math.max(0, 1 - (2 * x - 1) ** 2), 1.5);
  const total = (x) => body(x) + Aw * (bump(x, c) - f * bump(x, c + off));
  const slope = (x) => {
    const u = 2 * x - 1;
    return Af * 1.5 * Math.sqrt(Math.max(0, 1 - u * u)) * (-2 * u) * (2 / L) + Aw * (dbump(x, c) - f * dbump(x, c + off));
  };
  const An = new Array(NH + 1).fill(0);
  let vol = 0, amax = 0;
  for (let i = 0; i < N; i++) {
    const th = (Math.PI * (i + 0.5)) / N, x = (1 - Math.cos(th)) / 2, d = slope(x), s = total(x);
    for (let n = 1; n <= NH; n++) An[n] += (2 / N) * d * Math.sin(n * th);
    vol += s * (L / 2) * Math.sin(th) * (Math.PI / N);
    amax = Math.max(amax, s);
  }
  let dq = 0;
  for (let n = 1; n <= NH; n++) dq += (Math.PI / 4) * n * An[n] ** 2;
  const shMin = (128 * vol * vol) / (Math.PI * L ** 4);
  const shA = (16 * vol) / (3 * Math.PI * L);
  legend(host, [["Current plot", C.primary], ["Body alone", C.muted, true], ["Sears-Haack, same volume", C.blue]]);
  const P = plot(host, { x: [0, 1], y: [0, 40], xlabel: "Station, fraction of length", ylabel: "Area S, ft²", xticks: range(0, 1, 0.2), yticks: range(0, 40, 10), height: 320, title: "Cross-sectional area distribution" });
  P.curve(sample(0, 1, 160, body), { stroke: C.muted, dash: "5 4", width: 1.5 });
  P.curve(sample(0, 1, 160, (x) => shA * Math.pow(Math.max(0, 1 - (2 * x - 1) ** 2), 1.5)), { stroke: C.blue, width: 1.75 });
  P.curve(sample(0, 1, 240, total), { stroke: C.primary });
  return [["Wave D/q", `${fx(dq, 2)} ft²`], ["Sears-Haack floor", `${fx(shMin, 2)} ft²`], ["Ratio to floor", fx(dq / shMin, 2)], ["Maximum area", `${fx(amax, 1)} ft²`], ["Volume", `${fx(vol, 0)} ft³`]];
});

/* ---------- supersonic section polar ---------- */
figure("fig-section", (host, v) => {
  const beta = Math.sqrt(v.M ** 2 - 1), t = v.tc / 100, K = beta / 4;
  const wedge = (4 / beta) * t * t, bic = (16 / (3 * beta)) * t * t;
  const cd = (cl, th) => v.cf + th + K * cl * cl;
  const top = niceTop(cd(0.4, bic) * 1.05, 0.025);
  legend(host, [["Flat plate", C.muted, true], ["Double wedge", C.primary], ["Biconvex", C.blue]]);
  const P = plot(host, { x: [0, 0.4], y: [0, top], xlabel: "Section lift coefficient", ylabel: "Drag, thousandths", xticks: range(0, 0.4, 0.1), yticks: fifths(top), yfmt: (y) => String(Math.round(y * 1000)), height: 320, title: "Supersonic section drag against lift" });
  [[0, C.muted, "5 4"], [wedge, C.primary], [bic, C.blue]].forEach(([th, col, dash]) => {
    P.curve(sample(0, 0.4, 60, (cl) => cd(cl, th)), { stroke: col, dash });
    P.dot(v.cl, cd(v.cl, th), col, 4);
  });
  const ld = (th) => 1 / (2 * Math.sqrt(K * (v.cf + th)));
  return [["β", fx(beta, 3)], ["K = β/4", fx(K, 3)], ["α for this lift", `${fx(deg((beta * v.cl) / 4), 2)}°`], ["Wedge thickness drag", fx(wedge, 4)], ["Biconvex thickness drag", fx(bic, 4)], ["Max L/D, wedge", fx(ld(wedge), 1)], ["Max L/D, biconvex", fx(ld(bic), 1)]];
});

/* ---------- leading edge and drag due to lift ---------- */
figure("fig-edge", (host, v) => {
  const beta = Math.sqrt(v.M ** 2 - 1), mu = Math.asin(1 / v.M), L = rad(v.sw);
  const mn = v.M * Math.cos(L), sup = mn > 1;
  legend(host, [["Leading edge", C.primary], ["Mach line", C.amber, true]]);
  const { svg, width } = canvas(host, 220, "Leading edge sweep compared with the Mach line");
  const ax = 36, ay = 112, H = 90, room = Math.min(width - ax - 16, 420);
  const le = Math.min(H / Math.max(Math.cos(L), 1e-3), room / Math.max(Math.sin(L), 1e-3));
  const ml = Math.min(H / Math.sin(mu), room / Math.cos(mu));
  const ex = ax + le * Math.sin(L), eh = le * Math.cos(L);
  path(svg, [[ax, ay], [ex, ay - eh], [ex + 18, ay - eh], [ax + 46, ay], [ex + 18, ay + eh], [ex, ay + eh]], { stroke: "none", fill: "rgba(0,220,130,0.14)", width: 0, close: true });
  [-1, 1].forEach((s) => {
    line(svg, ax, ay, ex, ay + s * eh, C.primary, 3);
    line(svg, ax, ay, ax + ml * Math.cos(mu), ay + s * ml * Math.sin(mu), C.amber, 1.75, "6 4");
  });
  arrow(svg, 4, 14, 44, 14, C.muted, 1.5);
  label(svg, 50, 18, "flow", { size: 12 });
  const k51 = (M) => (v.A * (M * M - 1) * Math.cos(L)) / (4 * v.A * Math.sqrt(M * M - 1) - 2);
  const k100 = 1 / (Math.PI * v.A), sonic = 1 / Math.cos(L);
  legend(host, [["Eq. 12.51", C.primary], ["β/4, zero suction", C.blue], ["1/(πA)", C.muted, true], ["Sonic edge", C.red, true]]);
  const P = plot(host, { x: [1.2, 3.5], y: [0, 1], xlabel: "Mach number", ylabel: "K", xticks: [1.5, 2, 2.5, 3, 3.5], yticks: range(0, 1, 0.2), height: 300, title: "Drag-due-to-lift factor against Mach number" });
  P.curve(sample(1.2, 3.5, 90, k51), { stroke: C.primary });
  P.curve(sample(1.2, 3.5, 90, (M) => Math.sqrt(M * M - 1) / 4), { stroke: C.blue });
  P.curve([[1.2, k100], [3.5, k100]], { stroke: C.muted, dash: "5 4", width: 1.5 });
  if (sonic >= 1.2 && sonic <= 3.5) P.curve([[sonic, 0], [sonic, 1]], { stroke: C.red, dash: "3 3", width: 1.5 });
  P.dot(v.M, k51(v.M), C.primary);
  return [["Mach angle", `${fx(deg(mu), 1)}°`], ["Normal Mach", fx(mn, 2)], ["Leading edge", sup ? "supersonic" : "subsonic"], ["Sonic-edge Mach", fx(sonic, 2)], ["K, Eq. 12.51", fx(k51(v.M), 3)], ["K, β/4", fx(beta / 4, 3)], ["K, 1/(πA)", fx(k100, 3)]];
});

/* ---------- planform sketches ---------- */
figure("fig-plan", (host) => {
  const w = Math.max(220, host.clientWidth), cols = w >= 700 ? 5 : w >= 420 ? 3 : 2, ch = 150;
  const rows = Math.ceil(5 / cols);
  const { svg } = canvas(host, rows * ch, "Planform sketches: thin straight, swept, delta, double delta, cranked arrow");
  // right half outline in unit coordinates: [spanwise, aft]
  const shapes = [
    ["Thin straight", [[0.08, 0.40], [0.80, 0.42], [0.80, 0.56], [0.08, 0.64]]],
    ["Swept", [[0.08, 0.28], [0.95, 0.74], [0.95, 0.86], [0.08, 0.60]]],
    ["Delta", [[0.04, 0.12], [0.90, 0.84], [0.90, 0.88], [0.04, 0.88]]],
    ["Double delta", [[0.04, 0.04], [0.32, 0.50], [0.92, 0.82], [0.92, 0.87], [0.04, 0.87]]],
    ["Cranked arrow", [[0.04, 0.06], [0.52, 0.68], [0.94, 0.88], [0.94, 0.96], [0.50, 0.84], [0.04, 0.86]]]
  ];
  const cw = w / cols;
  shapes.forEach(([name, half], i) => {
    const cx = (i % cols) * cw + cw / 2, y0 = Math.floor(i / cols) * ch + 6;
    const s = Math.min(cw * 0.44, 62), h = 112;
    const right = half.map(([x, y]) => [cx + x * s, y0 + y * h]);
    const left = half.map(([x, y]) => [cx - x * s, y0 + y * h]).reverse();
    path(svg, [...right, ...left], { stroke: C.primary, fill: "rgba(0,220,130,0.14)", width: 1.75, close: true });
    path(svg, [[cx, y0], [cx + 5, y0 + 12], [cx + 5, y0 + h], [cx - 5, y0 + h], [cx - 5, y0 + 12]], { stroke: C.muted, fill: C.panel, width: 1, close: true });
    label(svg, cx, y0 + 134, name, { anchor: "middle", fill: C.text, size: 12 });
  });
});

/* ---------- sonic boom ---------- */
figure("fig-boom", (host, v) => {
  const pg = atmos(v.g).p;
  const dp = (alt, M = v.M) => v.kp * 2 * Math.sqrt(atmos(alt).p * pg) * Math.pow(M * M - 1, 0.125) * Math.pow(v.len / (alt - v.g), 0.75) * v.ks;
  const now = dp(v.alt);
  const top = niceTop(dp(36500) * 1.15, 1);
  legend(host, [["Overpressure", C.primary], ["Proposed 0.11 lb/ft² limit", C.amber, true]]);
  const P = plot(host, { x: [36500, 65000], y: [0, top], xlabel: "Altitude, thousand ft", ylabel: "Overpressure, lb/ft²", xticks: [40000, 45000, 50000, 55000, 60000, 65000], yticks: fifths(top), xfmt: (x) => String(x / 1000), yfmt: (y) => y.toFixed(1), height: 320, title: "Sonic boom overpressure against altitude" });
  P.curve(sample(36500, 65000, 60, (a) => dp(a)), { stroke: C.primary });
  P.curve([[36500, 0.11], [65000, 0.11]], { stroke: C.amber, dash: "6 4", width: 1.75 });
  P.dot(v.alt, now, C.primary);
  return [["Overpressure", `${fx(now, 2)} lb/ft²`], ["Times 0.11", fx(now / 0.11, 1)], ["Pressure at aircraft", `${fx(atmos(v.alt).p, 0)} lb/ft²`], ["Pressure at ground", `${fx(pg, 0)} lb/ft²`], ["Height above ground", `${fx(v.alt - v.g, 0)} ft`]];
});

/* ---------- stagnation temperature ---------- */
figure("fig-t0", (host) => {
  const f = (k) => (M) => 414 * (1 + k * M * M) - 459.7;
  legend(host, [["0.2: stagnation", C.red], ["0.17: insulated wall", C.primary], ["Pogosyan table", C.ink], ["Al 250 and 400 °F", C.blue, true], ["Ti 800 °F", C.violet, true], ["Inconel 1,300 °F", C.amber, true]]);
  const P = plot(host, { x: [1, 5], y: [0, 2000], xlabel: "Mach number", ylabel: "Temperature, °F", xticks: range(1, 5, 0.5), yticks: range(0, 2000, 400), height: 360, title: "Stagnation temperature against Mach number with material limits" });
  [[250, C.blue], [400, C.blue], [800, C.violet], [1300, C.amber]].forEach(([t, col]) => P.curve([[1, t], [5, t]], { stroke: col, dash: "6 4", width: 1.5 }));
  P.curve(sample(1, 5, 80, f(0.2)), { stroke: C.red });
  P.curve(sample(1, 5, 80, f(0.17)), { stroke: C.primary });
  [[1, 1], [1.2, 30], [1.3, 46], [1.5, 86], [1.7, 126], [2, 201], [2.2, 255], [2.5, 345], [2.7, 410], [3, 520]].forEach(([m, t]) => P.dot(m, t, C.ink, 3.5));
});

/* ---------- radiation equilibrium ---------- */
figure("fig-heat", (host, v) => {
  const at = atmos(v.h), sig = 0.481e-12;
  const q = (V) => 15 * Math.sqrt(at.rho / v.r) * Math.pow(V / 1000, 3) * Math.pow(Math.cos(rad(v.sw)), 1.5);
  const wallR = (V) => Math.pow(q(V) / (v.eps * sig), 0.25);
  const wallF = (V) => wallR(V) - 459.7;
  const M = v.V / at.a, t0 = at.tr * (1 + 0.2 * M * M);
  legend(host, [["Wall temperature", C.primary], ["Al 400 °F", C.blue, true], ["Ti 800 °F", C.violet, true], ["Inconel 1,300 °F", C.amber, true]]);
  const P = plot(host, { x: [6000, 24000], y: [0, 8000], xlabel: "Speed, thousand ft/s", ylabel: "Wall temperature, °F", xticks: range(6000, 24000, 3000), yticks: range(0, 8000, 2000), xfmt: (x) => String(x / 1000), height: 340, title: "Radiation equilibrium wall temperature against speed" });
  [[400, C.blue], [800, C.violet], [1300, C.amber]].forEach(([t, col]) => P.curve([[6000, t], [24000, t]], { stroke: col, dash: "6 4", width: 1.5 }));
  P.curve(sample(6000, 24000, 90, wallF), { stroke: C.primary });
  P.dot(v.V, wallF(v.V), C.primary);
  return [["Mach number", fx(M, 1)], ["Density", `${at.rho.toExponential(2)} slug/ft³`], ["Heat flux", `${fx(q(v.V), 1)} Btu/ft²·s`], ["Wall temperature", `${fx(wallF(v.V), 0)} °F`], ["Ideal-gas stagnation", `${fx(t0 - 459.7, 0)} °F`], ["Wall below stagnation?", wallR(v.V) < t0 ? "yes" : "no: out of range"]];
});

/* ---------- Newtonian plate and crossrange ---------- */
figure("fig-newton", (host, v) => {
  const ld = (a, cf = v.cf) => { const s = Math.sin(rad(a)); return (2 * s * s * Math.cos(rad(a))) / (2 * s ** 3 + cf); };
  let best = 1, bestA = 1;
  for (let a = 1; a <= 45; a += 0.05) { const r = ld(a); if (r > best) { best = r; bestA = a; } }
  const r0 = 6371250 / 1609.344, y = (r0 * Math.PI ** 2 * best * best) / 48;
  legend(host, [["With friction", C.primary], ["No friction, cot α", C.muted, true]]);
  const P = plot(host, { x: [0, 45], y: [0, 6], xlabel: "Angle of attack, deg", ylabel: "L/D", xticks: range(0, 45, 5), yticks: range(0, 6, 1), height: 320, title: "Newtonian flat plate lift to drag ratio" });
  P.curve(sample(8, 45, 80, (a) => 1 / Math.tan(rad(a))), { stroke: C.muted, dash: "5 4", width: 1.5 });
  P.curve(sample(0, 45, 180, (a) => ld(a)), { stroke: C.primary });
  P.dot(v.a, ld(v.a), C.primary);
  P.dot(bestA, best, C.amber, 4);
  return [["L/D at this angle", fx(ld(v.a), 2)], ["Maximum L/D", fx(best, 2)], ["Angle at maximum", `${fx(bestA, 1)}°`], ["Small-angle estimate", fx((2 / 3) * Math.pow(v.cf, -1 / 3), 2)], ["Crossrange, Eq. 51", `${fx(y, 0)} mi`], ["Within a quarter circle?", y < (Math.PI / 2) * r0 ? "yes" : "no: formula fails"]];
});

/* ---------- waverider (schematic) ---------- */
figure("fig-wave", (host) => {
  legend(host, [["Body", C.primary], ["Shock", C.amber, true]]);
  const w = Math.max(220, host.clientWidth), cols = w >= 560 ? 2 : 1, ph = 180;
  const { svg } = canvas(host, (2 / cols) * ph, "Waverider cross section and plan view");
  const pw = w / cols;
  const hw = Math.min(pw * 0.42, 130), cx = pw / 2, ty = 55;
  const bow = (u, depth) => ty + depth * (1 - u * u);
  const upper = sample(-1, 1, 30, () => ty).map(([u, y]) => [cx + u * hw, y]);
  const lower = sample(1, -1, 40, (u) => bow(u, 42) - 16 * Math.exp(-8 * u * u)).map(([u, y]) => [cx + u * hw, y]);
  path(svg, [...upper, ...lower], { stroke: C.primary, fill: "rgba(0,220,130,0.18)", width: 2, close: true });
  path(svg, sample(-1, 1, 40, (u) => bow(u, 70)).map(([u, y]) => [cx + u * hw, y]), { stroke: C.amber, dash: "6 4", width: 1.75 });
  label(svg, cx, 160, "Cross section", { anchor: "middle", fill: C.text });
  const px = (cols === 2 ? pw : 0) + pw / 2, py = cols === 2 ? 0 : ph;
  const side = sample(0, 1, 30, (t) => 48 * Math.pow(t, 0.6)).map(([t, x]) => [x, py + 14 + t * 118]);
  const plan = [...side.map(([x, y]) => [px + x, y]), ...side.slice().reverse().map(([x, y]) => [px - x, y])];
  path(svg, plan, { stroke: C.primary, fill: "rgba(0,220,130,0.18)", width: 2, close: true });
  label(svg, px, py + 160, "Plan view", { anchor: "middle", fill: C.text });
});
