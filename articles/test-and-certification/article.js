// Interactive figures for the test and certification note.
import { C, deg, fx, label, line, path, canvas, legend, plot, range, sample, figure, el } from "../../assets/series.js";

const G = 32.174, RHO = 0.002377, KT = 1.6878;
const dot = (svg, x, y, color, r = 5) => el("circle", { cx: x, cy: y, r, fill: color, stroke: "#000", "stroke-width": 2 }, svg);

/* Figure 2: flat-plate skin friction, tunnel against flight */
const cfT = (re) => 0.455 / Math.log10(re) ** 2.58;
const cfL = (re) => 1.328 / Math.sqrt(re);
figure("fig-cf", (host, v) => {
  const p = plot(host, {
    x: [5.5, 8], y: [0, 6], xticks: [6, 6.5, 7, 7.5, 8], yticks: range(0, 6, 1),
    xlabel: "log₁₀ Reynolds number", ylabel: "Cf × 1000", title: "Flat-plate skin friction against Reynolds number"
  });
  p.curve(sample(5.5, 8, 80, (x) => 1000 * cfT(10 ** x)), { stroke: C.primary });
  p.curve(sample(5.5, 8, 80, (x) => 1000 * cfL(10 ** x)), { stroke: C.blue, dash: "6 4" });
  const rt = v.rt * 1e6, rf = v.rf * 1e6;
  p.dot(Math.log10(rt), 1000 * cfT(rt), C.amber);
  p.dot(Math.log10(rf), 1000 * cfT(rf), C.red);
  legend(host, [["Turbulent", C.primary], ["Laminar", C.blue, true], ["Tunnel point", C.amber], ["Flight point", C.red]]);
  return [
    ["Cf at tunnel Re", fx(cfT(rt), 5)],
    ["Cf at flight Re", fx(cfT(rf), 5)],
    ["Tunnel / flight", fx(cfT(rt) / cfT(rf), 2)]
  ];
});

/* Figure 3: wall corrections */
figure("fig-wall", (host, v) => {
  const k = v.d * v.sc;
  const top = Math.max(100, Math.ceil((k * 1.6 * 1.6 * 1e4) / 100) * 100);
  const p = plot(host, {
    x: [0, 1.6], y: [0, top], xticks: [0, 0.4, 0.8, 1.2, 1.6], yticks: [0, 1, 2, 3, 4].map((i) => (i * top) / 4),
    xlabel: "Lift coefficient", ylabel: "Drag correction, counts", title: "Lift-interference drag correction against lift coefficient", height: 340
  });
  p.curve(sample(0, 1.6, 60, (cl) => k * cl * cl * 1e4), { stroke: C.primary });
  p.dot(v.cl, k * v.cl * v.cl * 1e4, C.amber);
  const eps = (0.25 * v.fa) / 100;
  return [
    ["Angle correction", fx(deg(k * v.cl), 3) + "°"],
    ["Drag correction", fx(k * v.cl * v.cl * 1e4, 1) + " counts"],
    ["Blockage ε", fx(eps, 4)],
    ["Corrected / uncorrected q", fx((1 + eps) ** 2, 4)]
  ];
});

/* Figure 4: grid convergence */
const GRID = [[638976, 267, 9.8], [2156544, 256, 4.6], [5111808, 253, 3.2], [17252352, 251, 2.7], [40894464, 250, 2.3], [138018816, 250, 2.1]]
  .map(([n, cd, sd]) => ({ g: 1e4 * n ** (-2 / 3), cd, sd }));
const fitLS = (() => {
  const d = GRID.slice(2), n = d.length;
  const mx = d.reduce((a, q) => a + q.g, 0) / n, my = d.reduce((a, q) => a + q.cd, 0) / n;
  const s = d.reduce((a, q) => a + (q.g - mx) * (q.cd - my), 0) / d.reduce((a, q) => a + (q.g - mx) ** 2, 0);
  return { s, c0: my - s * mx };
})();
figure("fig-grid", (host, v) => {
  const a = v.a, b = v.b <= a ? a + 1 : v.b;
  const p1 = GRID[a - 1], p2 = GRID[b - 1];
  const slope = (p1.cd - p2.cd) / (p1.g - p2.g);
  const c0 = p2.cd - slope * p2.g;
  const p = plot(host, {
    x: [0, 1.4], y: [240, 280], xticks: [0, 0.35, 0.7, 1.05, 1.4], yticks: range(240, 280, 10),
    xlabel: "Grid factor, ×10⁻⁴", ylabel: "CD, counts", title: "Median drag against grid factor"
  });
  p.curve([[0, fitLS.c0], [1.4, fitLS.c0 + fitLS.s * 1.4]], { stroke: C.blue, width: 1.8 });
  p.curve([[0, c0], [1.4, c0 + slope * 1.4]], { stroke: C.amber, width: 1.8, dash: "6 4" });
  GRID.forEach((q, i) => {
    line(p.g, p.sx(q.g), p.sy(q.cd - q.sd), p.sx(q.g), p.sy(q.cd + q.sd), C.muted, 1.5);
    p.dot(q.g, q.cd, i === a - 1 || i === b - 1 ? C.amber : C.primary, 4.5);
  });
  legend(host, [["Median ± one sigma", C.primary], ["Fit L3 to L6", C.blue], [`Pair L${a}, L${b}`, C.amber, true]]);
  return [
    ["Pair used", `L${a} and L${b}`],
    ["Pair extrapolation", fx(c0, 1) + " counts"],
    ["Fit L3 to L6", fx(fitLS.c0, 1) + " counts"]
  ];
});

/* Figure 5: stall test schematic */
figure("fig-trace", (host) => {
  const { svg, width } = canvas(host, 300, "Schematic airspeed and load factor against time in a stall test");
  const l = 20, r = width - 12;
  const X = (t) => l + t * (r - l);
  // SVG y of the airspeed trace: speed falls (y rises), then the airplane accelerates in the recovery.
  const speed = (t) => (t < 0.72 ? 50 + 80 * t : t < 0.84 ? 107.6 + 30 * Math.sin((((t - 0.72) / 0.12) * Math.PI) / 2) : 137.6 - 420 * (t - 0.84) ** 1.3);
  line(svg, l, 20, l, 170); line(svg, l, 170, r, 170);
  path(svg, sample(0, 1, 160, speed).map(([t, y]) => [X(t), y]), { stroke: C.primary });
  label(svg, l + 8, 30, "Airspeed", { fill: C.primary });
  line(svg, X(0.72), speed(0.72), X(0.72), 270, C.amber, 1, "4 4");
  dot(svg, X(0.72), speed(0.72), C.amber);
  label(svg, X(0.72) - 8, speed(0.72) + 20, "1-g speed", { anchor: "end", fill: C.amber });
  dot(svg, X(0.84), speed(0.84), C.red);
  label(svg, X(0.84), speed(0.84) + 22, "Minimum", { anchor: "middle", fill: C.red });
  line(svg, l, 190, l, 270); line(svg, l, 270, r, 270);
  const nz = (t) => (t < 0.72 ? 218 : t < 0.86 ? 218 + 300 * (t - 0.72) : 260 - 260 * (t - 0.86));
  path(svg, sample(0, 1, 160, nz).map(([t, y]) => [X(t), y]), { stroke: C.blue });
  label(svg, l + 8, 206, "Load factor", { fill: C.blue });
  label(svg, X(0.72) - 8, 248, "g-break", { anchor: "end", fill: C.text });
  label(svg, (l + r) / 2, 292, "Time", { anchor: "middle", fill: C.text });
});

/* Figure 7: speed ladder */
figure("fig-speeds", (host, v) => {
  const vs1 = Math.sqrt((2 * v.ws) / (RHO * v.cl)) / KT;
  const vsOld = v.r * vs1;
  const rows = [
    ["Control speed, max", 1.2, 1.13],
    ["V2, minimum", 1.2, 1.13],
    ["Final takeoff, min", 1.25, 1.18],
    ["Landing, minimum", 1.3, 1.23],
    ["Approach climb, max", 1.5, 1.4],
    ["Power-on stall setting", 1.6, 1.5]
  ];
  const rowH = 54, top = 8, h = top + rows.length * rowH + 4;
  const { svg, width } = canvas(host, h, "Certification speeds in knots from older and current factors");
  const x0 = 8, max = Math.max(...rows.map((q) => Math.max(q[1] * vsOld, q[2] * vs1)));
  const w = (s) => (s / max) * (width - x0 - 66);
  rows.forEach(([name, fo, fn], i) => {
    const y = top + i * rowH;
    label(svg, x0, y + 13, name, { fill: C.ink });
    [[fo * vsOld, C.blue, y + 19], [fn * vs1, C.primary, y + 35]].forEach(([s, color, by]) => {
      el("rect", { x: x0, y: by, width: Math.max(1, w(s)), height: 12, fill: color, rx: 2 }, svg);
      label(svg, x0 + w(s) + 6, by + 11, `${fx(s, 0)} kt`, { size: 12, fill: color });
    });
  });
  legend(host, [["Older factor on minimum speed", C.blue], ["Current factor on 1-g speed", C.primary]]);
  return [
    ["1-g stall speed", fx(vs1, 1) + " kt"],
    ["Minimum stall speed", fx(vsOld, 1) + " kt"],
    ["V2: old minus current", fx(1.2 * vsOld - 1.13 * vs1, 1) + " kt"],
    ["Landing: old minus current", fx(1.3 * vsOld - 1.23 * vs1, 1) + " kt"]
  ];
});

/* Figure 9: second-segment thrust */
const tw = (n, gam, cl, A) => (n / (n - 1)) * (gam + 0.025 + cl / (Math.PI * A * 0.85));
figure("fig-climb", (host, v) => {
  const p = plot(host, {
    x: [1.2, 1.8], y: [0, 0.4], xticks: [1.2, 1.35, 1.5, 1.65, 1.8], yticks: [0, 0.1, 0.2, 0.3, 0.4],
    xlabel: "Lift coefficient at V2", ylabel: "T/W at V2", title: "Required thrust-to-weight ratio against lift coefficient"
  });
  const cases = [[2, 0.024, C.primary], [3, 0.027, C.blue], [4, 0.030, C.amber]];
  cases.forEach(([n, gam, color]) => {
    p.curve(sample(1.2, 1.8, 40, (cl) => tw(n, gam, cl, v.A)), { stroke: color });
    p.dot(v.cl, tw(n, gam, v.cl, v.A), color);
  });
  legend(host, [["Two engines", C.primary], ["Three engines", C.blue], ["Four engines", C.amber]]);
  return cases.map(([n, gam]) => [`T/W, ${n} engines`, fx(tw(n, gam, v.cl, v.A), 3)]);
});

/* Figure 10: landing field length */
const lfl = (kt, a) => 820 + ((kt * KT) ** 2 / (2 * G)) * (1.56 / a + 1.07);
figure("fig-landing", (host, v) => {
  const p = plot(host, {
    x: [100, 170], y: [0, 12], xticks: [100, 120, 140, 160], yticks: range(0, 12, 2),
    xlabel: "Approach speed, kt", ylabel: "Field length, 1000 ft", title: "Factored landing field length against approach speed"
  });
  p.curve(sample(100, 170, 40, (k) => lfl(k, v.a) / 1000), { stroke: C.primary });
  p.dot(v.v, lfl(v.v, v.a) / 1000, C.amber);
  const ws = 0.335 * RHO * (v.v * KT) ** 2 * v.cl;
  return [
    ["Factored field length", fx(lfl(v.v, v.a), 0) + " ft"],
    ["Times 0.6", fx(0.6 * lfl(v.v, v.a), 0) + " ft"],
    ["Max landing W/S", fx(ws, 1) + " lb/ft²"],
    ["Implied 1-g stall speed", fx(v.v / 1.222, 1) + " kt"]
  ];
});

/* Figure 11: decision matrix sensitivity */
figure("fig-matrix", (host, v) => {
  const k = (w) => (100 - w) / 65;
  const series = [["Spiral flexures", (w) => w + 45 * k(w), C.primary], ["Cantilevered beam", (w) => 55 * k(w), C.blue], ["Hub switchbacks", (w) => 45 * k(w), C.amber]];
  const p = plot(host, {
    x: [0, 100], y: [0, 100], xticks: range(0, 100, 20), yticks: range(0, 100, 20),
    xlabel: "Weight on mass efficiency, %", ylabel: "Weighted total", title: "Weighted totals against the weight on one criterion"
  });
  line(p.g, p.sx(1000 / 75), p.sy(0), p.sx(1000 / 75), p.sy(100), C.muted, 1, "4 4");
  series.forEach(([, f, color]) => {
    p.curve(sample(0, 100, 20, f), { stroke: color });
    p.dot(v.w, f(v.w), color);
  });
  legend(host, series.map(([n, , c]) => [n, c]));
  const best = series.reduce((a, b) => (b[1](v.w) > a[1](v.w) ? b : a));
  return [...series.map(([n, f]) => [n, fx(f(v.w), 1)]), ["Leader", best[0]]];
});
