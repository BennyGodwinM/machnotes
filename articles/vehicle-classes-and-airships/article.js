// Figures for the vehicle classes and airships note.
import { C, rad, fx, el, label, line, path, arrow, canvas, legend, plot, range, sample, figure } from "../../assets/series.js";

const RHO0 = 0.002377; // slug/ft3, sea level
const KT = 1.6878; // ft/s per knot
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// A round upper limit and its ticks, starting at zero.
function axis(max, n = 5) {
  const raw = max / n, p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * p >= raw) * p;
  const top = Math.ceil(max / step - 1e-9) * step;
  return { top, ticks: range(0, top, step) };
}
const ellipse = (svg, cx, cy, rx, ry, stroke = C.axis, fill = C.panel, width = 1.5) =>
  el("ellipse", { cx, cy, rx, ry, stroke, fill, "stroke-width": width }, svg);
const circle = (svg, cx, cy, r, fill) => el("circle", { cx, cy, r, fill, stroke: "#000", "stroke-width": 1.5 }, svg);

/* ---------- Figure 3: aft-end treatment and lift ---------- */
figure("fig-kutta", (host) => {
  const { svg, width } = canvas(host, 390, "Flow past a blunt hull, a coned hull and a hull with tails");
  const w = Math.min(width, 620), x0 = (width - w) / 2;
  const L = w * 0.62, cx = x0 + w * 0.46;
  const cases = [
    ["Blunt end: moment, little lift", 0],
    ["Pointed cone: weak lift", 1],
    ["Cone and tails: more lift", 2]
  ];
  cases.forEach(([name, kind], i) => {
    const cy = 76 + i * 130;
    label(svg, x0 + 2, cy - 63, name, { fill: C.text, size: 12 });
    const g = el("g", { transform: `rotate(7 ${cx} ${cy})` }, svg);
    const a = L / 2, b = L / 10;
    ellipse(g, cx, cy, a, b);
    if (kind > 0) path(g, [[cx + a * 0.72, cy - b * 0.7], [cx + a * 1.18, cy], [cx + a * 0.72, cy + b * 0.7]], { stroke: C.axis, fill: C.panel, width: 1.5 });
    if (kind > 1) path(g, [[cx + a * 0.78, cy - 3], [cx + a * 1.02, cy - 3], [cx + a * 1.14, cy + 3], [cx + a * 0.9, cy + 3]], { stroke: C.primary, fill: C.primary, width: 2, close: true });
    // Streamlines are drawn in the hull's frame, so they follow the surface.
    // Catmull-Rom spline through the guide points.
    const smooth = (pts, stroke) => {
      let d = `M${pts[0]}`;
      for (let k = 0; k < pts.length - 1; k++) {
        const p0 = pts[k - 1] ?? pts[k], p1 = pts[k], p2 = pts[k + 1], p3 = pts[k + 2] ?? p2;
        d += `C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2}`;
      }
      el("path", { d, stroke, fill: "none", "stroke-width": 1.6, "stroke-linecap": "round" }, g);
    };
    const X = (u) => cx + u * a;
    // where the two streams leave the body: ahead of the tip when blunt, aft when coned or tailed
    const meet = kind === 0 ? [X(0.8), cy - b * 0.95] : kind === 1 ? [X(1.2), cy - 1] : [X(1.22), cy + 6];
    const nose = [X(-1.2), cy + b * 0.55];
    const front = [X(-1.05), cy + 3];
    smooth([nose, front, [X(-0.8), cy - b * 0.85], [X(-0.35), cy - b - 8], [X(0.15), cy - b - 9], [X(0.55), cy - b - 5], meet], C.blue);
    const lower = [nose, [X(-0.9), cy + b * 0.85], [X(-0.45), cy + b + 7], [X(0.15), cy + b + 9], [X(0.65), cy + b + 4]];
    if (kind === 0) lower.push([X(1.07), cy + b * 0.45], [X(1.06), cy - b * 0.55], meet);
    else lower.push([X(0.98), cy + b * 0.55], meet);
    smooth(lower, C.amber);
    const out = [Math.min(X(1.42), x0 + w - 8), meet[1] + (kind === 2 ? 10 : kind === 1 ? 2 : -8)];
    arrow(g, meet[0], meet[1], out[0], out[1], C.muted, 1.4);
  });
});

/* ---------- Figure 4: reference points ---------- */
figure("fig-points", (host) => {
  const { svg, width } = canvas(host, 210, "Aerodynamic center, center of buoyancy and center of gravity on a hull");
  const w = Math.min(width - 16, 560), x0 = (width - w) / 2, cy = 100, ry = Math.min(w / 8, 48);
  ellipse(svg, x0 + w / 2, cy, w / 2, ry);
  line(svg, x0, cy, x0 + w, cy, C.grid, 1);
  const ac = x0 + 0.365 * w, cb = x0 + 0.45 * w, cg = x0 + 0.42 * w;
  line(svg, ac, 34, ac, cy, C.amber, 1, "3 3");
  circle(svg, ac, cy, 5, C.amber);
  label(svg, ac, 26, "a.c. 0.37", { anchor: "end", fill: C.amber, size: 12 });
  line(svg, cb, 34, cb, cy, C.blue, 1, "3 3");
  circle(svg, cb, cy, 5, C.blue);
  label(svg, cb + 4, 26, "c.b. 0.45", { anchor: "start", fill: C.blue, size: 12 });
  line(svg, cg, cy + ry * 0.65, cg, 180, C.primary, 1, "3 3");
  circle(svg, cg, cy + ry * 0.65, 5, C.primary);
  label(svg, cg, 196, "c.g. (below, ahead)", { anchor: "middle", fill: C.primary, size: 12 });
  arrow(svg, cb, cy - 6, cb, cy - ry - 24, C.blue, 1.8);
  arrow(svg, cg, cy + ry * 0.65 + 6, cg, cy + ry + 30, C.primary, 1.8);
  label(svg, x0, cy + ry + 20, "nose", { size: 12 });
  label(svg, x0 + w, cy + ry + 20, "tail", { anchor: "end", size: 12 });
});

/* ---------- Figure 5: hull shape and envelope friction drag area ---------- */
figure("fig-hull", (host, v) => {
  const rho = 0.00211, mu = 3.657e-7, V = v.kt * KT, vol = v.vol * 1000;
  const hull = (fr) => {
    const d = Math.cbrt((6 * vol) / (Math.PI * fr)), len = fr * d;
    const swet = 3.88 * vol ** (2 / 3) * fr ** (1 / 3);
    const re = (rho * V * len) / mu;
    const cf = 0.455 / Math.log10(re) ** 2.58;
    const ff = 1 + 1.5 / fr ** 1.5 + 7 / fr ** 3;
    return { d, len, swet, re, cf, ff, area: cf * ff * swet };
  };
  const h = hull(v.fr);
  {
    const { svg, width } = canvas(host, 130, "Side view of the spheroidal hull to scale");
    const scale = Math.min((width - 12) / h.len, 100 / h.d);
    ellipse(svg, width / 2, 56, (h.len * scale) / 2, (h.d * scale) / 2, C.primary);
    label(svg, width / 2, 124, `${fx(h.len, 0)} ft by ${fx(h.d, 0)} ft`, { anchor: "middle", fill: C.text, size: 12 });
  }
  const pts = sample(3, 8, 100, (fr) => hull(fr).area);
  const best = pts.reduce((a, b) => (b[1] < a[1] ? b : a));
  const lo = Math.min(...pts.map((p) => p[1])), hi = Math.max(...pts.map((p) => p[1]));
  const y0 = Math.floor(lo * 0.9 / 10) * 10, y1 = Math.ceil(hi * 1.05 / 10) * 10;
  const p = plot(host, { x: [3, 8], y: [y0, y1], xlabel: "fineness ratio", ylabel: "drag area, ft²", xticks: [3, 4, 5, 6, 7, 8], yticks: range(0, 4, 1).map((i) => y0 + ((y1 - y0) * i) / 4), yfmt: (y) => fx(y, 0), height: 300, title: "Envelope friction drag area against fineness ratio" });
  p.curve(pts);
  p.dot(v.fr, h.area, C.primary, 6);
  p.dot(best[0], best[1], C.amber, 4);
  return [["Reynolds number", `${fx(h.re / 1e6, 0)} million`], ["Wetted area, ft²", fx(h.swet, 0)], ["Friction coefficient", fx(h.cf, 5)], ["Form factor", fx(h.ff, 3)], ["Drag area, ft²", fx(h.area, 1)], ["Share of C_D on Vol^2/3", fx(h.area / vol ** (2 / 3), 4)], ["Lowest on curve at FR", fx(best[0], 2)]];
});

/* ---------- Figure 6: total lift-to-drag ratio ---------- */
figure("fig-ld", (host, v) => {
  const lb = v.lb * 1000, A = v.a * 1000;
  const at = (kt) => {
    const q = 0.5 * RHO0 * (kt * KT) ** 2, b = lb / (q * A);
    // Positive root written to avoid cancellation when b is large.
    const cl = v.cd0 / v.K / (b + Math.sqrt(b * b + v.cd0 / v.K));
    return { q, b, cl, ld: 1 / (2 * v.K * cl) };
  };
  const aero = 1 / (2 * Math.sqrt(v.K * v.cd0));
  const lg = Math.log10;
  legend(host, [["Best total L/D", C.primary], ["Aerodynamic maximum", C.amber, true]]);
  const p = plot(host, { x: [20, 140], y: [0, 3], xlabel: "equivalent airspeed, kt", ylabel: "lift / drag", xticks: [20, 40, 60, 80, 100, 120, 140], yticks: [0, lg(3), 1, lg(30), 2, lg(300), 3], yfmt: (y) => String(Math.round(10 ** y)), height: 340, title: "Total lift to drag ratio against airspeed" });
  p.curve(sample(20, 140, 120, (k) => lg(at(k).ld)));
  p.curve([[20, lg(aero)], [140, lg(aero)]], { stroke: C.amber, dash: "7 5", width: 2 });
  const m = at(v.v);
  p.dot(v.v, clamp(lg(m.ld), 0, 3), C.primary, 6);
  return [["Total L/D at marker", fx(m.ld, 1)], ["Aerodynamic L/D max", fx(aero, 2)], ["Optimum aero C_L", fx(m.cl, 3)], ["Aero lift, lb", fx(m.cl * m.q * A, 0)], ["Buoyancy ratio there", fx((100 * lb) / (lb + m.cl * m.q * A), 0) + " %"]];
});

/* ---------- Figure 7: Lamb added-mass factors ---------- */
function lamb(fr) {
  const e2 = 1 - 1 / (fr * fr), e = Math.sqrt(e2), lnr = Math.log((1 + e) / (1 - e));
  const a0 = ((2 * (1 - e2)) / (e2 * e)) * (0.5 * lnr - e);
  const b0 = 1 / e2 - ((1 - e2) / (2 * e2 * e)) * lnr;
  const d = b0 - a0;
  return { k1: a0 / (2 - a0), k2: b0 / (2 - b0), kr: (e2 * e2 * d) / ((2 - e2) * (2 * e2 - (2 - e2) * d)) };
}
const MUNK = [[1.5, 0.305, 0.621, 0.094], [2, 0.209, 0.702, 0.24], [2.99, 0.122, 0.803, 0.465], [3.99, 0.082, 0.86, 0.608], [4.99, 0.059, 0.895, 0.701], [6.97, 0.036, 0.933, 0.805], [9.97, 0.021, 0.96, 0.883]];
figure("fig-added", (host, v) => {
  legend(host, [["Lateral k₂", C.primary], ["Rotary k′", C.violet, true], ["Axial k₁", C.amber]]);
  const p = plot(host, { x: [1, 10], y: [0, 1], xlabel: "fineness ratio", ylabel: "factor", xticks: [1, 2, 4, 6, 8, 10], yticks: range(0, 1, 0.2), yfmt: (y) => fx(y, 1), height: 330, title: "Added mass factors of a prolate spheroid" });
  const curve = (key) => sample(1.05, 10, 140, (f) => lamb(f)[key]);
  p.curve(curve("k2"));
  p.curve(curve("kr"), { stroke: C.violet, dash: "7 5", width: 2 });
  p.curve(curve("k1"), { stroke: C.amber });
  for (const [f, k1, k2, kr] of MUNK) { p.dot(f, k2, C.primary, 3.5); p.dot(f, kr, C.violet, 3.5); p.dot(f, k1, C.amber, 3.5); }
  const k = lamb(v.fr);
  line(p.svg, p.sx(v.fr), p.m.t, p.sx(v.fr), p.height - p.m.b, C.muted, 1, "3 4");
  const air = v.vol * 1000 * 0.07647;
  return [["k₁ axial", fx(k.k1, 3)], ["k₂ lateral", fx(k.k2, 3)], ["k′ rotary", fx(k.kr, 3)], ["Displaced air, lb", fx(air, 0)], ["Added along axis, lb", fx(k.k1 * air, 0)], ["Added sideways, lb", fx(k.k2 * air, 0)]];
});

/* ---------- Figure 8: tail volume data and fits ---------- */
const TAILS = [ // volume ft3, C_HT, C_VT
  [527000, 0.063, 0.0517], [725000, 0.061, 0.055], [975000, 0.058, 0.058], [2290000, 0.064, 0.056], [456000, 0.0632, 0.0522], [202700, null, 0.036],
  [648000, 0.0614, 0.054], [235400, null, 0.0424], [353146, null, 0.0586], [40500000, 0.08, 0.061], [8542981, 0.062, 0.06], [875000, 0.063, 0.063],
  [120000, 0.029, 0.0235], [5858597, 0.069, 0.069], [1610000, 0.0638, 0.06], [425000, 0.0664, 0.055]
];
figure("fig-tailvol", (host) => {
  legend(host, [["Horizontal", C.primary], ["Vertical", C.amber, true]]);
  const p = plot(host, { x: [5, 8], y: [0, 0.1], xlabel: "envelope volume, ft³", ylabel: "coefficient", xticks: [5, 6, 7, 8], xfmt: (x) => `10${"⁵⁶⁷⁸"[x - 5]}`, yticks: range(0, 0.1, 0.02), yfmt: (y) => fx(y, 2), height: 340, title: "Airship tail volume coefficients against volume" });
  const fit = (a, b) => sample(5, 8, 120, (lx) => a - b * (1e6 / 10 ** lx));
  p.curve(fit(0.0717, 0.0051));
  p.curve(fit(0.0641, 0.0049), { stroke: C.amber, dash: "7 5" });
  for (const [vol, h, vt] of TAILS) {
    if (h !== null) p.dot(Math.log10(vol), h, C.primary, 3.5);
    p.dot(Math.log10(vol), vt, C.amber, 3.5);
  }
});

/* ---------- Figure 9: tail arrangements ---------- */
figure("fig-tails", (host) => {
  const { svg, width } = canvas(host, 190, "Rear views of plus, X and Y tail arrangements");
  const w = Math.min(width, 640), x0 = (width - w) / 2, cell = w / 3;
  const R = Math.min(cell * 0.22, 36), span = Math.min(cell * 0.46, 76);
  const ground = 80 + span + 6;
  [["+ tail", [-90, 0, 90, 180]], ["X tail", [45, 135, 225, 315]], ["Y tail", [90, 210, 330]]].forEach(([name, angles], i) => {
    const cx = x0 + cell * (i + 0.5), cy = 80;
    for (const a of angles) line(svg, cx + R * Math.cos(rad(a)), cy + R * Math.sin(rad(a)), cx + span * Math.cos(rad(a)), cy + span * Math.sin(rad(a)), C.primary, 4);
    el("circle", { cx, cy, r: R, stroke: C.axis, fill: C.panel, "stroke-width": 1.5 }, svg);
    const low = cy + Math.max(R, ...angles.map((a) => span * Math.sin(rad(a))));
    line(svg, cx, low + 2, cx, ground, C.amber, 1.5, "3 3");
    label(svg, cx, ground + 22, name, { anchor: "middle", fill: C.text, size: 13 });
  });
  line(svg, x0 + 4, ground, x0 + w - 4, ground, C.muted, 1.5);
});

/* ---------- Figure 10: turn stability graph (invented curves) ---------- */
figure("fig-turn", (host) => {
  legend(host, [["Critical line", C.red], ["No rudder", C.primary], ["Rudder into turn", C.amber, true], ["Opposite rudder", C.violet, true]]);
  const p = plot(host, { x: [0, 1], y: [0, 1], xlabel: "side force coefficient", ylabel: "yaw moment", xticks: [0, 0.25, 0.5, 0.75, 1], xfmt: () => "", yticks: [0, 0.25, 0.5, 0.75, 1], yfmt: () => "", height: 320, title: "Schematic static yaw curves against the critical turn line" });
  const crit = (x) => 0.7 * x;
  const base = (x) => 1.25 * x - 1.38 * x * x;
  p.curve([[0, 0], [1, crit(1)]], { stroke: C.red });
  p.curve(sample(0, 1, 80, base));
  p.curve(sample(0, 1, 80, (x) => 0.2 + base(x)), { stroke: C.amber, dash: "7 5" });
  p.curve(sample(0, 1, 80, (x) => base(x) - 0.2), { stroke: C.violet, dash: "3 4" });
  const x1 = (1.25 - 0.7) / 1.38;
  const x2 = (0.55 + Math.sqrt(0.55 ** 2 + 4 * 1.38 * 0.2)) / (2 * 1.38);
  p.dot(x1, crit(x1), C.primary, 5);
  p.dot(x2, crit(x2), C.amber, 5);
});

/* ---------- Figure 11: ballonet fraction ---------- */
figure("fig-ballonet", (host, v) => {
  const f = { min: (s) => 1 - s, nom: (s) => 1 - s + 0.13, con: (s) => 1 / s - 1 };
  legend(host, [["Minimum", C.primary], ["Nominal", C.amber, true], ["Conservative", C.violet]]);
  const p = plot(host, { x: [0.5, 1], y: [0, 1], xlabel: "density ratio at ceiling", ylabel: "ballonet / envelope", xticks: [0.5, 0.6, 0.7, 0.8, 0.9, 1], xfmt: (x) => fx(x, 1), yticks: range(0, 1, 0.2), yfmt: (y) => fx(y, 1), height: 330, title: "Ballonet volume fraction against density ratio" });
  p.curve(sample(0.5, 1, 80, f.min));
  p.curve(sample(0.5, 1, 80, f.nom), { stroke: C.amber, dash: "7 5" });
  p.curve(sample(0.5, 1, 80, f.con), { stroke: C.violet });
  p.dot(v.s, f.min(v.s), C.primary, 6);
  p.dot(v.s, f.nom(v.s), C.amber, 4);
  p.dot(v.s, Math.min(1, f.con(v.s)), C.violet, 4);
  const env = v.W / (0.065 * v.s);
  return [["Envelope, ft³", fx(env, 0)], ["Gas at sea level, ft³", fx(v.W / 0.065, 0)], ["Minimum ballonet, ft³", fx(env * f.min(v.s), 0)], ["Minimum fraction", fx(f.min(v.s), 3)], ["Nominal fraction", fx(f.nom(v.s), 3)], ["Conservative fraction", fx(f.con(v.s), 3)]];
});

/* ---------- Figure 12: sustained load factor ---------- */
figure("fig-gload", (host, v) => {
  const k = 1 - 0.5 * v.mf;
  const simple = (ws) => Math.sqrt((v.T * v.xi * Math.PI * v.e * v.A * v.q) / (k * k * ws));
  const full = (ws) => {
    const n2 = ((Math.PI * v.e * v.A * v.q) / (k * k * ws)) * (v.T * v.xi - (v.q * v.cd0) / ws);
    return n2 > 0 ? Math.sqrt(n2) : 0;
  };
  const a = axis(Math.max(simple(40), 2));
  legend(host, [["With zero-lift drag", C.primary], ["Drag term dropped", C.amber, true]]);
  const p = plot(host, { x: [40, 140], y: [0, a.top], xlabel: "wing loading, lb/ft²", ylabel: "load factor", xticks: [40, 60, 80, 100, 120, 140], yticks: a.ticks, height: 330, title: "Sustained load factor against wing loading" });
  p.curve(sample(40, 140, 100, full));
  p.curve(sample(40, 140, 100, simple), { stroke: C.amber, dash: "7 5" });
  p.dot(75, full(75), C.primary, 5);
  return [["At 75 lb/ft², full", fx(full(75), 2)], ["At 75 lb/ft², simplified", fx(simple(75), 2)], ["Thrust left for lift, T/W", fx(v.T * v.xi - (v.q * v.cd0) / 75, 3)]];
});

/* ---------- Figure 13: tandem span and ground effect ---------- */
figure("fig-induced", (host, v) => {
  const tandem = (r) => 0.5 / (r * r);
  const ge = (h) => { const t = 33 * h ** 1.5; return t / (1 + t); };
  legend(host, [["Tandem / single wing", C.primary]]);
  const a = plot(host, { x: [0.6, 1.2], y: [0, 1.5], xlabel: "tandem span / single span", ylabel: "induced drag ratio", xticks: [0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2], xfmt: (x) => fx(x, 1), yticks: [0, 0.5, 1, 1.5], yfmt: (y) => fx(y, 1), height: 270, title: "Tandem wing induced drag ratio against span ratio" });
  a.curve(sample(0.6, 1.2, 80, tandem));
  a.curve([[0.6, 1], [1.2, 1]], { stroke: C.axis, dash: "3 4", width: 1.2 });
  a.dot(v.bt, tandem(v.bt), C.primary, 6);
  legend(host, [["Ground effect on K", C.amber]]);
  const b = plot(host, { x: [0, 0.5], y: [0, 1], xlabel: "height / span", ylabel: "K near ground / K", xticks: [0, 0.1, 0.2, 0.3, 0.4, 0.5], xfmt: (x) => fx(x, 1), yticks: [0, 0.25, 0.5, 0.75, 1], yfmt: (y) => fx(y, 2), height: 270, title: "Ground effect factor against height over span" });
  b.curve(sample(0, 0.5, 100, ge), { stroke: C.amber });
  b.dot(v.hb, ge(v.hb), C.amber, 6);
  return [["Tandem induced drag ratio", fx(tandem(v.bt), 2)], ["Equal-drag span ratio", fx(Math.SQRT1_2, 3)], ["Ground-effect factor on K", fx(ge(v.hb), 2)]];
});

/* ---------- Figure 14: model stall speed ---------- */
figure("fig-model", (host) => {
  const mph = (oz, cl) => Math.sqrt((2 * (oz / 16)) / (RHO0 * cl)) * (3600 / 5280);
  legend(host, [["C_Lmax 1.0", C.primary], ["C_Lmax 1.3", C.amber, true]]);
  const p = plot(host, { x: [4, 40], y: [0, 35], xlabel: "wing loading, oz/ft²", ylabel: "stall speed, mph", xticks: [4, 12, 20, 28, 36], yticks: range(0, 35, 5), height: 310, title: "Stall speed against wing loading for model aircraft" });
  p.curve(sample(4, 40, 90, (o) => mph(o, 1)));
  p.curve(sample(4, 40, 90, (o) => mph(o, 1.3)), { stroke: C.amber, dash: "7 5" });
  p.dot(16, mph(16, 1), C.primary, 4);
  p.dot(36, mph(36, 1), C.primary, 4);
});

/* ---------- Figure 15: hover power loading ---------- */
figure("fig-hover", (host, v) => {
  const tp = (dl, M) => 550 * M * Math.sqrt((2 * RHO0) / (1.03 * dl));
  legend(host, [["Ideal", C.amber, true], ["Chosen merit", C.primary]]);
  const p = plot(host, { x: [0, 50], y: [0, 30], xlabel: "disk loading, lb/ft²", ylabel: "thrust, lb per hp", xticks: [0, 10, 20, 30, 40, 50], yticks: range(0, 30, 5), height: 320, title: "Hover thrust per horsepower against disk loading" });
  p.curve(sample(2, 50, 140, (d) => tp(d, 1)), { stroke: C.amber, dash: "7 5" });
  p.curve(sample(2, 50, 140, (d) => tp(d, v.M)));
  p.dot(v.dl, tp(v.dl, v.M), C.primary, 6);
  const T = 1.03 * v.W, S = v.W / v.dl;
  const vi = Math.sqrt((T / S) / (2 * RHO0));
  return [["Disk area, ft²", fx(S, 0)], ["Induced speed, ft/s", fx(vi, 1)], ["Thrust per hp, lb", fx(tp(v.dl, v.M), 2)], ["Rotor hover power, hp", fx(T / tp(v.dl, v.M), 0)], ["Autorotation descent, ft/min", fx(60 * Math.sqrt((2 * v.dl) / RHO0), 0)]];
});
