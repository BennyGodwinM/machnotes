// Figures for the requirements note. Shared helpers draw plain SVG at the real width.
import { C, rad, deg, fx, el, label, line, path, arrow, canvas, legend, plot, range, sample, figure } from "../../assets/series.js";

const RHO0 = 0.002377; // slug/ft3, sea level (AG p. 9-10)
const KT = 1.68781; // ft/s per knot
const fmtInt = (v) => v.toLocaleString("en-US");
const fix = (d) => (v) => v.toFixed(d);

/* ---------- phase durations (T §1.3), months ---------- */
figure("fig-phases", (host) => {
  const rows = [
    ["Concept, business: 4 to 6", 4, 6],
    ["Concept, airliner: 9 to 12", 9, 12],
    ["Preliminary: 12 to 16", 12, 16],
    ["Detail: 24 to 36", 24, 36]
  ];
  const { svg, width, height } = canvas(host, rows.length * 52 + 48, "Typical duration of each design phase in months");
  const sx = (m) => 12 + (m / 38) * (width - 24);
  const base = height - 40;
  for (const m of [0, 12, 24, 36]) {
    line(svg, sx(m), 8, sx(m), base, C.grid);
    label(svg, sx(m), base + 18, String(m), { anchor: m ? "middle" : "start" });
  }
  label(svg, width / 2, height - 4, "Months", { anchor: "middle", fill: C.text });
  rows.forEach(([name, lo, hi], i) => {
    const y = 8 + i * 52;
    label(svg, sx(0) + 4, y + 16, name, { fill: C.ink });
    el("rect", { x: sx(0), y: y + 24, width: sx(lo) - sx(0), height: 18, fill: C.primary, rx: 3 }, svg);
    el("rect", { x: sx(lo), y: y + 24, width: sx(hi) - sx(lo), height: 18, fill: C.primary, opacity: 0.4 }, svg);
  });
});

/* ---------- stall speed and wing loading (R Eq. 5.6) ---------- */
figure("fig-stall", (host, { cl, vs, rho }) => {
  const r = rho * 1e-5;
  const ws = (v, c) => 0.5 * r * (v * KT) ** 2 * c;
  legend(host, [["Your CL max", C.primary], ["1.6", C.blue, true], ["2.0", C.amber, true], ["2.4", C.violet, true]]);
  const p = plot(host, { x: [40, 140], y: [0, 160], xticks: range(40, 140, 20), yticks: range(0, 160, 40), xlabel: "Stall speed, kt", ylabel: "W/S, lb/ft²", title: "Permitted wing loading against stall speed" });
  [[1.6, C.blue], [2.0, C.amber], [2.4, C.violet]].forEach(([c, color]) => p.curve(sample(40, 140, 100, (v) => ws(v, c)), { stroke: color, width: 1.5, dash: "6 5" }));
  p.curve(sample(40, 140, 100, (v) => ws(v, cl)), { width: 3 });
  line(p.g, p.sx(61), p.sy(0), p.sx(61), p.sy(160), C.muted, 1, "3 4");
  p.dot(vs, ws(vs, cl), C.primary);
  const q = 0.5 * r * (vs * KT) ** 2;
  return [
    ["Permitted W/S", `${fx(ws(vs, cl), 1)} lb/ft²`],
    ["Dynamic pressure at stall", `${fx(q, 1)} lb/ft²`],
    ["W/S per 0.1 of C<sub>L max</sub>", `${fx(q / 10, 2)} lb/ft²`],
    ["Civil approach, 1.3 V<sub>s</sub>", `${fx(1.3 * vs, 0)} kt`],
    ["Military approach, 1.2 V<sub>s</sub>", `${fx(1.2 * vs, 0)} kt`]
  ];
});

/* ---------- landing distance (R Eq. 5.11) ---------- */
const CLASSES = { airliner: { sa: 1000, F: 1.67 }, ga: { sa: 600, F: 1 }, stol: { sa: 450, F: 1 } };
let cls = "airliner";
const field = figure("fig-field", (host, { sf, cl, wr, sig }) => {
  const { sa, F } = CLASSES[cls];
  const land = (s) => Math.max(0, ((s / F - sa) * sig * cl) / 80);
  legend(host, [["Takeoff W/S limit", C.primary], ["At landing weight", C.blue, true]]);
  const p = plot(host, { x: [1500, 10000], y: [0, 200], xticks: range(2000, 10000, 2000), yticks: range(0, 200, 40), xlabel: "Required field length, ft", ylabel: "W/S, lb/ft²", title: "Wing loading allowed by landing distance", xfmt: fmtInt });
  p.curve(sample(1500, 10000, 170, (s) => land(s)), { stroke: C.blue, width: 1.75, dash: "6 5" });
  p.curve(sample(1500, 10000, 170, (s) => land(s) / wr), { width: 3 });
  const w = land(sf);
  p.dot(sf, w / wr, C.primary);
  const ground = sf / F - sa;
  return [
    ["Obstacle term S<sub>a</sub>", `${fmtInt(sa)} ft`],
    ["Field factor", fx(F, 2)],
    ["W/S at landing weight", ground > 0 ? `${fx(w, 1)} lb/ft²` : "Not possible"],
    ["W/S at takeoff weight", ground > 0 ? `${fx(w / wr, 1)} lb/ft²` : "Not possible"],
    ["Approach speed from 0.3 V²", `${fx(Math.sqrt(sf / F / 0.3), 0)} kt`]
  ];
});
if (field) {
  const buttons = [...field.root.querySelectorAll("[data-preset]")];
  const mark = () => buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.preset === cls)));
  buttons.forEach((b) => b.addEventListener("click", () => { cls = b.dataset.preset; mark(); field.render(); }));
  mark();
}

/* ---------- constraint lines (R Eqs. 5.6, 5.24) ---------- */
figure("fig-constraint", (host, { cd0, A, e, q, n, G, vs, cl }) => {
  const k = 1 / (Math.PI * A * e);
  const qs = 0.5 * RHO0 * (vs * KT) ** 2, wsStall = qs * cl, qClimb = 1.69 * qs;
  const tw = (x, qq, nn, g) => g + (qq * cd0) / x + (x * nn * nn * k) / qq;
  const lines = [
    ["Level cruise", C.primary, (x) => tw(x, q, 1, 0)],
    ["Sustained turn", C.amber, (x) => tw(x, q, n, 0)],
    ["Climb", C.blue, (x) => tw(x, qClimb, 1, G)]
  ];
  legend(host, [...lines.map(([name, color]) => [name, color]), ["Stall limit", C.red, true]]);
  const p = plot(host, { x: [20, 200], y: [0, 0.5], height: 420, xticks: range(20, 200, 30), yticks: range(0, 0.5, 0.1), xlabel: "Wing loading W/S, lb/ft²", ylabel: "T/W required", title: "Thrust loading required against wing loading", yfmt: fix(2) });
  if (wsStall < 200) el("rect", { x: p.sx(Math.max(20, wsStall)), y: p.sy(0.5), width: p.sx(200) - p.sx(Math.max(20, wsStall)), height: p.sy(0) - p.sy(0.5), fill: "rgba(248,113,113,0.10)" }, p.g);
  lines.forEach(([, color, f]) => p.curve(sample(20, 200, 180, f), { stroke: color }));
  line(p.g, p.sx(wsStall), p.sy(0), p.sx(wsStall), p.sy(0.5), C.red, 2, "6 5");
  const at = Math.min(200, Math.max(20, wsStall));
  const vals = lines.map(([name, color, f]) => [name, color, f(at)]);
  vals.forEach(([, color, v]) => p.dot(at, v, color, 4));
  const worst = vals.reduce((a, b) => (b[2] > a[2] ? b : a));
  return [
    ["Stall-limited W/S", `${fx(wsStall, 1)} lb/ft²`],
    ["Evaluated at W/S", `${fx(at, 1)} lb/ft²`],
    ["Cruise T/W there", fx(vals[0][2], 3)],
    ["Turn T/W there", fx(vals[1][2], 3)],
    ["Climb T/W there", fx(vals[2][2], 3)],
    ["Largest demand", worst[0]],
    ["Cruise minimum at W/S", `${fx(q / Math.sqrt(k) * Math.sqrt(cd0), 0)} lb/ft²`]
  ];
});

/* ---------- cruise optima (R Eq. 5.24; N Table 3.2) ---------- */
figure("fig-cruise", (host, { q, cd0, A, e }) => {
  const k = 1 / (Math.PI * A * e);
  const tw = (x) => (q * cd0) / x + (x * k) / q;
  const ws = (m) => q * Math.sqrt(cd0 / (m * k));
  const xmax = Math.max(240, Math.ceil((ws(1) * 1.1) / 60) * 60);
  const pts = [["Maximum L/D", C.ink, 1], ["Cruise climb", C.amber, 2], ["Constant altitude", C.blue, 3]];
  legend(host, [["Level flight T/W", C.primary], ...pts.map(([name, color]) => [name, color, true])]);
  const p = plot(host, { x: [40, xmax], y: [0, 0.2], xticks: range(60, xmax, 60), yticks: range(0, 0.2, 0.04), xlabel: "W/S at cruise, lb/ft²", ylabel: "T/W at cruise", title: "Cruise thrust ratio against wing loading", yfmt: fix(2) });
  p.curve(sample(40, xmax, 200, tw), { width: 3 });
  pts.forEach(([, color, m]) => {
    line(p.g, p.sx(ws(m)), p.sy(0), p.sx(ws(m)), p.sy(tw(ws(m))), color, 1.25, "4 4");
    p.dot(ws(m), tw(ws(m)), color);
  });
  return [
    ...pts.map(([name, , m]) => [name, `${fx(ws(m), 0)} lb/ft², ${fx(tw(ws(m)), 4)}`]),
    ["(L/D) maximum", fx(1 / (2 * Math.sqrt(cd0 * k)), 1)]
  ];
});

/* ---------- tank volume (T Eq. 10.30) ---------- */
figure("fig-tank", (host, { S, A, tc, eta }) => {
  const vol = (a, t = tc) => (0.9 * eta * t * S ** 1.5) / Math.sqrt(a);
  const top = vol(5) / 1000;
  const step = top > 8 ? 4 : top > 4 ? 2 : top > 2 ? 1 : 0.5;
  const ymax = Math.ceil((top * 1.05) / step) * step;
  legend(host, [["Volume at your inputs", C.primary]]);
  const p = plot(host, { x: [5, 14], y: [0, ymax], xticks: range(5, 14, 1), yticks: range(0, ymax, step), xlabel: "Aspect ratio", ylabel: "Volume, 1,000 ft³", title: "Wing tank volume against aspect ratio" });
  p.curve(sample(5, 14, 120, (a) => vol(a) / 1000), { width: 3 });
  p.dot(A, vol(A) / 1000, C.primary);
  return [
    ["Tank volume", `${fmtInt(Math.round(vol(A)))} ft³`],
    ["Change with A + 2", `${fx((Math.sqrt(A / (A + 2)) - 1) * 100, 1)} %`],
    ["Gain per 0.01 of t/c", `${fmtInt(Math.round(vol(A, 0.01)))} ft³`],
    ["Aspect ratio exponent", "−0.5"]
  ];
});

/* ---------- buffet margin (T §10.7.2) ---------- */
// q/M² in lb/ft², 20,000 to 45,000 ft in 1,000 ft steps (AG pp. 9-10, 9-11)
const QM2 = [681.2, 653.1, 626.1, 599.9, 574.6, 550.2, 526.6, 503.8, 481.8, 460.7, 440.2, 420.6, 401.6, 383.4, 365.8, 348.8, 332.6, 317.0, 302.1, 287.9, 274.4, 261.5, 249.2, 237.5, 226.4, 215.8];
figure("fig-buffet", (host, { ws, M, cb, n }) => {
  const cl = QM2.map((v, i) => [20 + i, ws / (v * M * M)]);
  legend(host, [["1 g cruise CL", C.primary], ["Times load factor", C.amber], ["Buffet onset", C.red, true]]);
  const p = plot(host, { x: [20, 45], y: [0, 1.2], xticks: range(20, 45, 5), yticks: range(0, 1.2, 0.2), xlabel: "Altitude, 1,000 ft", ylabel: "Lift coefficient", title: "Cruise and manoeuvre lift coefficient against altitude", yfmt: fix(1) });
  p.curve(cl, { width: 3 });
  p.curve(cl.map(([h, c]) => [h, n * c]), { stroke: C.amber });
  line(p.g, p.sx(20), p.sy(cb), p.sx(45), p.sy(cb), C.red, 2, "7 5");
  const limit = cb / n;
  let ceiling = null;
  if (cl[0][1] <= limit) {
    ceiling = 45;
    for (let i = 1; i < cl.length; i++) if (cl[i][1] > limit) {
      const [h0, c0] = cl[i - 1], [h1, c1] = cl[i];
      ceiling = h0 + ((limit - c0) / (c1 - c0)) * (h1 - h0);
      break;
    }
    if (ceiling < 45) p.dot(ceiling, cb, C.amber);
  }
  const c36 = cl[16][1];
  p.dot(36, c36, C.primary);
  return [
    ["C<sub>L</sub> at 36,000 ft", fx(c36, 3)],
    ["Load factor to buffet there", fx(cb / c36, 2)],
    ["Largest cruise C<sub>L</sub> allowed", fx(limit, 3)],
    ["Highest altitude with margin", ceiling === null ? "Below 20,000 ft" : ceiling >= 45 ? "45,000 ft or more" : `${fmtInt(Math.round(ceiling * 10) * 100)} ft`]
  ];
});

/* ---------- force resolution schematic ---------- */
figure("fig-forces", (host) => {
  const w0 = Math.max(220, host.clientWidth);
  const { svg, width } = canvas(host, 280, "Lift, drag and resultant force on a section at angle of attack");
  const s = Math.min(380, w0 * 0.6), a = rad(12);
  const px = width * 0.44, py = 200;
  const world = (x, h) => [px + (x - 0.25) * s * Math.cos(a) + h * s * Math.sin(a), py + (x - 0.25) * s * Math.sin(a) - h * s * Math.cos(a)];
  const yt = (x) => 0.12 * (1.4845 * Math.sqrt(x) - 0.63 * x - 1.758 * x * x + 1.4215 * x ** 3 - 0.5075 * x ** 4);
  const xs = Array.from({ length: 61 }, (_, i) => (1 - Math.cos((Math.PI * i) / 60)) / 2);
  path(svg, [...xs.map((x) => world(x, yt(x))), ...[...xs].reverse().map((x) => world(x, -yt(x)))], { stroke: C.text, width: 1.75, fill: "rgba(148,163,184,0.10)", close: true });
  const nose = world(0, 0), tail = world(1, 0);
  const reach = Math.max(30, Math.min(70, nose[0] - 8));
  line(svg, nose[0] - reach, nose[1] - reach * Math.tan(a), tail[0], tail[1], C.muted, 1, "5 4");
  line(svg, nose[0] - reach, nose[1], nose[0], nose[1], C.muted, 1);
  label(svg, nose[0] - reach + 2, nose[1] - 3, "α", { fill: C.ink, size: 14 });
  arrow(svg, 8, 60, 68, 60, C.ink, 2.5);
  label(svg, 8, 48, "V, relative wind", { fill: C.ink });
  const L = 150, D = Math.min(80, width * 0.2);
  arrow(svg, px, py, px, py - L, C.primary, 2.5);
  arrow(svg, px, py, px + D, py, C.amber, 2.5);
  arrow(svg, px, py, px + D, py - L, C.blue, 2);
  line(svg, px, py - L, px + D, py - L, C.muted, 1, "3 4");
  line(svg, px + D, py, px + D, py - L, C.muted, 1, "3 4");
  label(svg, px - 8, py - L + 14, "L", { anchor: "end", fill: C.primary, size: 15, weight: 600 });
  label(svg, px + D + 8, py + 5, "D", { fill: C.amber, size: 15, weight: 600 });
  label(svg, px + D + 8, py - L + 6, "R", { fill: C.blue, size: 15, weight: 600 });
  label(svg, width / 2, 272, "chord line dashed", { anchor: "middle", size: 12 });
});

/* ---------- reference area conventions ---------- */
figure("fig-area", (host) => {
  legend(host, [["Edges extended to centreline", C.blue], ["Side-of-body chord carried", C.amber, true], ["Fuselage", C.muted]]);
  const w0 = Math.max(220, host.clientWidth);
  const half = Math.min(420, (w0 - 24) / 2);
  const root = 0.46 * half, tip = 0.14 * half, sweep = 0.42 * half, fw = 0.18 * half;
  const H = Math.max(sweep + tip, root) + 56;
  const { svg, width } = canvas(host, H, "Two conventions for wing reference area inside the fuselage");
  const cx = width / 2, top = 28;
  const le = (y) => top + (sweep * y) / half;
  const te = (y) => top + root + ((sweep + tip - root) * y) / half;
  path(svg, [[cx, le(0)], [cx + half, le(half)], [cx + half, te(half)], [cx, te(0)], [cx - half, te(half)], [cx - half, le(half)]], { stroke: C.blue, width: 2, fill: "rgba(96,165,250,0.12)", close: true });
  path(svg, [[cx - fw, le(fw)], [cx + fw, le(fw)], [cx + fw, te(fw)], [cx - fw, te(fw)]], { stroke: C.amber, width: 2, dash: "6 4", close: true });
  for (const s of [-1, 1]) line(svg, cx + s * fw, 6, cx + s * fw, H - 22, C.muted, 1.5);
  line(svg, cx, 6, cx, H - 22, C.axis, 1, "10 4 2 4");
  label(svg, cx, H - 6, "centreline", { anchor: "middle", size: 12 });
});

/* ---------- lift-curve slope (R Eq. 12.6, N Eq. 2.13) ---------- */
figure("fig-slope", (host, { M, sw, eta, A }) => {
  const slope = (a, m, s, h) => {
    const b2 = 1 - m * m, t = Math.tan(rad(s));
    return (2 * Math.PI * a) / (2 + Math.sqrt(4 + ((a * a * b2) / (h * h)) * (1 + (t * t) / b2)));
  };
  legend(host, [["Your wing", C.primary], ["Unswept, M 0, η 1", C.blue, true], ["Slender, πA/2", C.amber, true]]);
  const p = plot(host, { x: [1, 12], y: [0, 7], xticks: range(2, 12, 2), yticks: range(0, 7, 1), xlabel: "Aspect ratio", ylabel: "Slope, per radian", title: "Wing lift-curve slope against aspect ratio" });
  p.curve(sample(1, 12, 120, (a) => (Math.PI * a) / 2), { stroke: C.amber, width: 1.5, dash: "4 4" });
  p.curve(sample(1, 12, 120, (a) => slope(a, 0, 0, 1)), { stroke: C.blue, width: 1.75, dash: "7 5" });
  p.curve(sample(1, 12, 120, (a) => slope(a, M, sw, eta)), { width: 3 });
  const v = slope(A, M, sw, eta);
  p.dot(A, v, C.primary);
  return [
    ["Slope per radian", fx(v, 3)],
    ["Slope per degree", fx((v * Math.PI) / 180, 4)],
    ["Ratio to unswept, M 0", fx(v / slope(A, 0, 0, 1), 3)],
    ["Incidence for C<sub>L</sub> = 0.5", `${fx(deg(0.5 / v), 2)} deg`]
  ];
});
