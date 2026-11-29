// Figures for the airfoil note. Shared helpers draw plain SVG at the real width.
import { C, rad, deg, fx, el, label, line, path, arrow, canvas, legend, plot, range, sample, figure } from "../../assets/series.js";

/* ---------- four-digit geometry (S Eqs. 6.2, 6.5, 6.8) ---------- */
// half-thickness for full thickness t
const yt = (x, t) => t * (1.4845 * Math.sqrt(x) - 0.63 * x - 1.758 * x * x + 1.4215 * x ** 3 - 0.5075 * x ** 4);
// camber height and slope
function camber(x, m, p) {
  if (!m) return [0, 0];
  const aft = x > p, den = aft ? (1 - p) ** 2 : p * p;
  const z = (m / den) * ((aft ? 1 - 2 * p : 0) + 2 * p * x - x * x);
  return [z, (2 * m * (p - x)) / den];
}
const cosine = (n) => Array.from({ length: n + 1 }, (_, i) => (1 - Math.cos((Math.PI * i) / n)) / 2);
function section(m, p, t, n = 120) {
  const out = { up: [], lo: [], cam: [], vup: [], vlo: [] };
  for (const x of cosine(n)) {
    const [z, dz] = camber(x, m, p), th = Math.atan(dz), h = yt(x, t);
    out.up.push([x - h * Math.sin(th), z + h * Math.cos(th)]);
    out.lo.push([x + h * Math.sin(th), z - h * Math.cos(th)]);
    out.cam.push([x, z]);
    out.vup.push([x, z + h]);
    out.vlo.push([x, z - h]);
  }
  return out;
}
const mapPts = (pts, X, Y) => pts.map(([x, z]) => [X(x), Y(z)]);
const outline = (s) => [...s.up, ...[...s.lo].reverse()];

/* ---------- section quantities ---------- */
figure("fig-anatomy", (host) => {
  legend(host, [["Surface", C.primary], ["Mean camber line", C.amber, true], ["Chord line", C.text], ["Leading-edge circle", C.blue], ["Maximum thickness", C.violet]]);
  const w0 = Math.max(220, host.clientWidth);
  const s = Math.min(900, w0 - 24);
  const H = 0.19 * s + 64;
  const { svg, width } = canvas(host, H, "Airfoil section with chord line, camber line, thickness and leading-edge radius");
  const x0 = (width - s) / 2;
  const X = (x) => x0 + x * s, Y = (z) => 30 + (0.13 - z) * s;
  const sec = section(0.04, 0.4, 0.12);
  path(svg, mapPts(outline(sec), X, Y), { fill: "rgba(0,220,130,0.08)", close: true });
  line(svg, X(0), Y(0), X(1), Y(0), C.text, 1.25);
  path(svg, mapPts(sec.cam, X, Y), { stroke: C.amber, width: 1.75, dash: "6 4" });
  // leading-edge circle: centre one radius along the camber tangent
  const r = 1.1019 * 0.12 ** 2, th = Math.atan(camber(0, 0.04, 0.4)[1]);
  el("circle", { cx: X(r * Math.cos(th)), cy: Y(r * Math.sin(th)), r: Math.max(1.5, r * s), fill: "none", stroke: C.blue, "stroke-width": 1.5 }, svg);
  // thickness measured along the normal at x = 0.3
  const [z, dz] = camber(0.3, 0.04, 0.4), a = Math.atan(dz), h = yt(0.3, 0.12);
  line(svg, X(0.3 - h * Math.sin(a)), Y(z + h * Math.cos(a)), X(0.3 + h * Math.sin(a)), Y(z - h * Math.cos(a)), C.violet, 2);
  label(svg, X(0.3) + 6, Y(z + h) - 8, "t max", { fill: C.violet, size: 12 });
  label(svg, X(0), H - 10, "leading edge", { fill: C.text, size: 12 });
  label(svg, X(1), H - 10, "trailing edge", { fill: C.text, size: 12, anchor: "end" });
  line(svg, X(0), Y(0) + 4, X(0), H - 26, C.axis, 1, "3 3");
  line(svg, X(1), Y(0) + 4, X(1), H - 26, C.axis, 1, "3 3");
});

/* ---------- four-digit builder ---------- */
function verticalGap(sec, m, p, t) {
  let worst = 0;
  for (const [pts, sign] of [[sec.up, 1], [sec.lo, -1]]) {
    for (const [x, z] of pts) {
      if (x < 0.02 || x > 0.98) continue;
      worst = Math.max(worst, Math.abs(z - (camber(x, m, p)[0] + sign * yt(x, t))));
    }
  }
  return worst;
}
const naca = figure("fig-naca", (host, v) => {
  const m = v.m / 100, p = v.p, t = v.t / 100;
  legend(host, [["Thickness along the normal", C.primary], ["Added vertically (wrong)", C.red, true], ["Camber line", C.amber, true], ["Chord line", C.muted]]);
  const w0 = Math.max(220, host.clientWidth);
  const s = Math.min(960, (w0 - 12) / 1.05);
  const H = 0.38 * s + 24;
  const { svg, width } = canvas(host, H, "Computed NACA four-digit section");
  const x0 = (width - s) / 2;
  const X = (x) => x0 + x * s, Y = (z) => 12 + (0.23 - z) * s;
  const sec = section(m, p, t);
  line(svg, X(0), Y(0), X(1), Y(0), C.axis, 1);
  path(svg, mapPts(outline(sec), X, Y), { fill: "rgba(0,220,130,0.08)", close: true, width: 2 });
  path(svg, mapPts(sec.vup, X, Y), { stroke: C.red, width: 1.25, dash: "4 3" });
  path(svg, mapPts(sec.vlo, X, Y), { stroke: C.red, width: 1.25, dash: "4 3" });
  path(svg, mapPts(sec.cam, X, Y), { stroke: C.amber, width: 1.5, dash: "7 4" });
  const whole = Number.isInteger(v.m) && Math.abs(v.p * 10 - Math.round(v.p * 10)) < 1e-6;
  const tt = String(v.t).padStart(2, "0");
  const name = v.m === 0 ? `00${tt}` : whole ? `${v.m}${Math.round(v.p * 10)}${tt}` : "not a 4-digit name";
  const r = 1.1019 * t * t;
  const dy = (yt(0.06, t) - yt(0.0015, t)) * 100;
  return [
    ["Designation", name],
    ["Nose radius, % chord", fx(r * 100, 2)],
    ["Δy computed, % chord", fx(dy, 2)],
    ["Δy table, 26 t/c", fx(26 * t, 2)],
    ["Zero-lift angle, rough", v.m ? `${fx(-v.m, 1)} deg` : "0 deg"],
    ["Largest vertical-add error, % chord", fx(verticalGap(sec, m, p, t) * 100, 2)]
  ];
});
if (naca) {
  const presets = { "0012": [0, 0.4, 12], "2412": [2, 0.4, 12], "4412": [4, 0.4, 12], strong: [9, 0.3, 18] };
  naca.root.querySelectorAll("[data-preset]").forEach((b) => b.addEventListener("click", () => {
    presets[b.dataset.preset].forEach((val, i) => { naca.inputs[i].value = val; });
    naca.render();
  }));
}

/* ---------- smooth schematic curves ---------- */
// Monotone-friendly Catmull-Rom through the given points.
function spline(pts, n = 12) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((d) => 0.5 * (2 * p1[d] + (p2[d] - p0[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t2 + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * t3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
function axes(host, height, title, ylab, xlab, yr, xr = [0, 1]) {
  const { svg, width } = canvas(host, height, title);
  const m = { l: 30, r: 12, t: 22, b: 30 };
  const X = (x) => m.l + ((x - xr[0]) / (xr[1] - xr[0])) * (width - m.l - m.r);
  const Y = (y) => height - m.b - ((y - yr[0]) / (yr[1] - yr[0])) * (height - m.t - m.b);
  arrow(svg, m.l, height - m.b, m.l, 8, C.axis, 1.25);
  arrow(svg, m.l, height - m.b, width - 4, height - m.b, C.axis, 1.25);
  label(svg, 14, height / 2, ylab, { anchor: "middle", fill: C.text, size: 12, rotate: -90 });
  label(svg, width - 12, height - 10, xlab, { anchor: "end", fill: C.text, size: 12 });
  return { svg, width, height, X, Y };
}

/* ---------- pressure distribution schematic ---------- */
figure("fig-cp", (host) => {
  legend(host, [["Upper surface", C.primary], ["Lower surface", C.blue], ["Area = lift", "rgba(0,220,130,0.35)"]]);
  const H = Math.min(360, Math.max(250, host.clientWidth * 0.5));
  const a = axes(host, H, "Schematic pressure distribution along a section", "−Cp (suction up)", "x/c", [-0.7, 1.5]);
  const up = spline([[0, -0.4], [0.03, 0.85], [0.1, 1.15], [0.2, 1.1], [0.35, 0.95], [0.55, 0.65], [0.75, 0.4], [0.9, 0.2], [1, 0.08]]);
  const lo = spline([[0, -0.4], [0.03, -0.5], [0.12, -0.35], [0.3, -0.25], [0.55, -0.18], [0.75, -0.1], [0.9, 0], [1, 0.08]]);
  const P = (pts) => pts.map(([x, y]) => [a.X(x), a.Y(y)]);
  path(a.svg, P([...up, ...[...lo].reverse()]), { stroke: "none", fill: "rgba(0,220,130,0.14)", close: true });
  line(a.svg, a.X(0), a.Y(0), a.X(1), a.Y(0), C.grid, 1);
  path(a.svg, P(up));
  path(a.svg, P(lo), { stroke: C.blue });
  label(a.svg, a.X(0.14), a.Y(1.15) - 10, "suction peak", { fill: C.text, size: 12 });
  label(a.svg, a.X(0.98), a.Y(1.1), a.width < 420 ? "recovery" : "adverse-gradient recovery", { fill: C.amber, size: 12, anchor: "end" });
  arrow(a.svg, a.X(0.45), a.Y(1.0), a.X(0.8), a.Y(0.55), C.amber, 1.5);
});

/* ---------- Stratford recovery (L-O 1970 Eqs. 2, 3) ---------- */
function stratford(Re) {
  const K = Re ** 0.2;
  const g = (4 / (7 * 0.49)) ** 3;
  const X1 = (1 + g / K) ** 5;
  const S1 = (0.49 / 3) * g ** (-2 / 3) * (K / 5) * X1 ** -0.8;
  const b = 3 / (14 * S1) - X1;
  const a = (3 / 7) * Math.sqrt(3 / (14 * S1));
  const cp = (X) => (X <= X1 ? 0.49 * Math.cbrt(K * (Math.max(1, X) ** 0.2 - 1)) : 1 - a / Math.sqrt(X + b));
  const station = (c) => (c <= 4 / 7 ? (1 + (c / 0.49) ** 3 / K) ** 5 : (a / (1 - c)) ** 2 - b);
  return { X1, a, b, cp, station };
}
figure("fig-stratford", (host, v) => {
  const s = stratford(v.re * 1e6);
  const Xt = s.station(v.cp);
  const end = Math.max(3, Math.ceil(Xt * 1.15));
  const step = end <= 4 ? 0.5 : end <= 8 ? 1 : 2;
  const xmax = 1 + Math.ceil((end - 1) / step) * step;
  legend(host, [["First branch", C.primary], ["Second branch", C.blue], ["Your pressure rise", C.amber, true]]);
  const g = plot(host, { x: [1, xmax], y: [0, 1], xlabel: "x / x₀", ylabel: "canonical Cp", xticks: range(1, xmax, step), yticks: range(0, 1, 0.2), height: 340, title: "Stratford recovery pressure rise against distance", yfmt: (y) => y.toFixed(1) });
  // dense near the start where the curve is steep
  const first = sample(0, 1, 80, (u) => 0).map(([u]) => { const X = 1 + (s.X1 - 1) * u ** 3; return [X, s.cp(X)]; });
  g.curve(first);
  g.curve(sample(s.X1, xmax, 100, s.cp), { stroke: C.blue });
  line(g.g, g.sx(1), g.sy(v.cp), g.sx(Xt), g.sy(v.cp), C.amber, 1.5, "5 4");
  line(g.g, g.sx(Xt), g.sy(v.cp), g.sx(Xt), g.sy(0), C.amber, 1.5, "5 4");
  g.dot(Xt, v.cp, C.amber);
  g.dot(s.X1, 4 / 7, C.ink, 3.5);
  label(g.svg, g.width - g.m.r - 4, g.sy(4 / 7) + 18, "junction at 4/7", { anchor: "end", size: 12 });
  return [
    ["Distance needed, x / x₀", fx(Xt, 2)],
    ["Junction station X₁", fx(s.X1, 3)],
    ["Constant a", fx(s.a, 3)],
    ["Constant b", fx(s.b, 3)]
  ];
});

/* ---------- design lift coefficient (R Eq. 4.5) ---------- */
figure("fig-cl", (host, v) => {
  const burn = v.burn / 100;
  const cl = v.ws / v.q, q2 = v.q * (1 - burn), ws2 = v.ws * (1 - burn);
  legend(host, [["Your wing loading", C.primary], ["After fuel burn", C.amber, true], ["10, 40, 100 lb/ft²", C.muted], ["0.3 to 0.5 band", "rgba(96,165,250,0.5)"]]);
  const g = plot(host, { x: [40, 300], y: [0, 1.6], xlabel: "dynamic pressure q, lb/ft²", ylabel: "section cl", xticks: range(50, 300, 50), yticks: range(0, 1.6, 0.4), height: 360, title: "Section lift coefficient against dynamic pressure", yfmt: (y) => y.toFixed(1) });
  el("rect", { x: g.sx(40), y: g.sy(0.5), width: g.sx(300) - g.sx(40), height: g.sy(0.3) - g.sy(0.5), fill: "rgba(96,165,250,0.14)" }, g.g);
  for (const ws of [10, 40, 100]) g.curve(sample(40, 300, 120, (q) => ws / q), { stroke: C.axis, width: 1.5 });
  g.curve(sample(40, 300, 160, (q) => v.ws / q));
  g.curve(sample(40, 300, 160, (q) => ws2 / q), { stroke: C.amber, width: 2, dash: "6 4" });
  g.dot(v.q, cl, C.primary);
  g.dot(q2, cl, C.amber);
  return [
    ["Design cl at start", fx(cl, 2)],
    ["6-series camber, 5.5 cl", `${fx(5.5 * cl, 1)} %`],
    ["q to hold cl at end, lb/ft²", fx(q2, 0)],
    ["cl at end if q is held", fx(cl * (1 - burn), 2)]
  ];
});

/* ---------- drag bucket (TR-824 width rule) ---------- */
figure("fig-bucket", (host, v) => {
  const w = 0.2 + (0.2 * (v.t - 12)) / 3;
  const lo = v.cld - w / 2, hi = v.cld + w / 2;
  legend(host, [["Smooth: with bucket", C.primary], ["Rough: bucket lost", C.muted, true], ["Cruise cl", C.amber]]);
  const g = plot(host, { x: [-0.5, 1.1], y: [0, 2.4], xlabel: "section lift coefficient", ylabel: "drag (schematic)", xticks: [-0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.8, 1.0], yticks: [], height: 330, title: "Schematic drag polar with the computed bucket width", xfmt: (x) => x.toFixed(1) });
  el("rect", { x: g.sx(lo), y: g.m.t, width: g.sx(hi) - g.sx(lo), height: g.height - g.m.t - g.m.b, fill: "rgba(0,220,130,0.10)" }, g.g);
  const base = (cl) => 1 + 0.8 * (cl - v.cld) ** 2;
  const edge = 0.04;
  const drop = (cl) => 0.45 * Math.min(1, Math.max(0, (w / 2 + edge - Math.abs(cl - v.cld)) / edge));
  g.curve(sample(-0.5, 1.1, 160, base), { stroke: C.muted, width: 1.75, dash: "5 4" });
  g.curve(sample(-0.5, 1.1, 640, (cl) => base(cl) - drop(cl)));
  line(g.g, g.sx(v.cl), g.m.t, g.sx(v.cl), g.height - g.m.b, C.amber, 2);
  const inside = v.cl >= lo - 1e-9 && v.cl <= hi + 1e-9;
  return [
    ["Theoretical width", fx(w, 2)],
    ["Lower edge cl", fx(lo, 2)],
    ["Upper edge cl", fx(hi, 2)],
    ["Cruise point", inside ? "inside bucket" : "outside bucket"]
  ];
});

/* ---------- peaky and supercritical schematic ---------- */
figure("fig-super", (host) => {
  legend(host, [["Peaky, upper", C.amber], ["Supercritical, upper", C.primary], ["Supercritical, lower", C.blue], ["Sonic Cp", C.red, true]]);
  const H = Math.min(380, Math.max(260, host.clientWidth * 0.52));
  const a = axes(host, H, "Schematic comparison of peaky and supercritical pressure distributions", "−Cp (suction up)", "x/c", [-0.7, 1.6]);
  const P = (pts) => pts.map(([x, y]) => [a.X(x), a.Y(y)]);
  line(a.svg, a.X(0), a.Y(0.6), a.X(1), a.Y(0.6), C.red, 1.25, "6 4");
  path(a.svg, P(spline([[0, -0.4], [0.02, 0.8], [0.07, 1.42], [0.13, 0.95], [0.2, 0.68], [0.3, 0.58], [0.45, 0.48], [0.65, 0.32], [0.85, 0.18], [1, 0.08]])), { stroke: C.amber, width: 2 });
  path(a.svg, P(spline([[0, -0.4], [0.03, 0.65], [0.1, 0.9], [0.25, 0.9], [0.45, 0.9], [0.62, 0.9], [0.66, 0.62], [0.75, 0.5], [0.88, 0.28], [1, 0.08]])));
  path(a.svg, P(spline([[0, -0.4], [0.04, -0.5], [0.2, -0.3], [0.4, -0.25], [0.55, -0.22], [0.65, 0.05], [0.75, -0.4], [0.85, -0.55], [0.93, -0.32], [1, 0.08]])), { stroke: C.blue });
  label(a.svg, a.X(0.99), a.Y(0.9) - 4, "weak shock", { size: 12, fill: C.text, anchor: "end" });
  arrow(a.svg, a.X(0.78), a.Y(0.86), a.X(0.665), a.Y(0.74), C.text, 1.25);
  label(a.svg, a.X(0.98), a.Y(-0.68), "aft loading", { size: 12, fill: C.text, anchor: "end" });
});

/* ---------- stall types schematic ---------- */
figure("fig-stalltypes", (host) => {
  legend(host, [["Trailing-edge", C.primary], ["Leading-edge", C.amber], ["Thin-airfoil", C.blue, true]]);
  const H = Math.min(340, Math.max(250, host.clientWidth * 0.5));
  const a = axes(host, H, "Schematic lift curves for three stall types", "lift coefficient", "angle of attack", [0, 1.15]);
  const P = (pts) => pts.map(([x, y]) => [a.X(x), a.Y(y)]);
  path(a.svg, P(spline([[0, 0], [0.2, 0.3], [0.4, 0.6], [0.55, 0.81], [0.68, 0.95], [0.78, 0.99], [0.9, 0.94], [1, 0.86]])));
  path(a.svg, P([[0, 0], ...spline([[0.4, 0.6], [0.5, 0.75], [0.58, 0.84], [0.62, 0.86]]), [0.65, 0.55], [0.8, 0.52], [1, 0.54]]), { stroke: C.amber, width: 2 });
  path(a.svg, P(spline([[0, 0], [0.2, 0.3], [0.3, 0.44], [0.4, 0.52], [0.52, 0.62], [0.65, 0.68], [0.75, 0.65], [0.88, 0.54], [1, 0.45]])), { stroke: C.blue, width: 2, dash: "7 4" });
});

/* ---------- leading-edge sharpness ---------- */
figure("fig-dy", (host) => {
  const w0 = Math.max(220, host.clientWidth);
  const s = Math.min(7000, (w0 - 16) / 0.092);
  const H = 0.048 * s + 56;
  const { svg, width } = canvas(host, H, "Nose of a 12 percent section with the two sharpness stations");
  const x0 = (width - 0.09 * s) / 2;
  const X = (x) => x0 + x * s, Y = (z) => 16 + (0.044 - z) * s;
  const xs = cosine(240).map((x) => x * 0.09);
  path(svg, xs.map((x) => [X(x), Y(yt(x, 0.12))]));
  line(svg, X(0), Y(0), X(0.09), Y(0), C.axis, 1, "6 4");
  const z1 = yt(0.0015, 0.12), z2 = yt(0.06, 0.12);
  for (const [x, z] of [[0.0015, z1], [0.06, z2]]) {
    line(svg, X(x), Y(z), X(x), Y(0), C.amber, 1.25);
    el("circle", { cx: X(x), cy: Y(z), r: 4, fill: C.amber }, svg);
  }
  line(svg, X(0.0015), Y(z1), X(0.078), Y(z1), C.muted, 1, "3 3");
  line(svg, X(0.06), Y(z2), X(0.078), Y(z2), C.muted, 1, "3 3");
  line(svg, X(0.074), Y(z1), X(0.074), Y(z2), C.violet, 2);
  label(svg, X(0.074) + 6, (Y(z1) + Y(z2)) / 2 + 4, "Δy", { fill: C.violet, size: 14, weight: 600 });
  label(svg, X(0), Y(0) + 20, "0.15% c", { fill: C.text, size: 12 });
  label(svg, X(0.06), Y(0) + 20, "6% c", { fill: C.text, size: 12, anchor: "middle" });
  return [
    ["Half-thickness at 0.15% c", `${fx(z1 * 100, 3)} %`],
    ["Half-thickness at 6% c", `${fx(z2 * 100, 3)} %`],
    ["Δy computed", `${fx((z2 - z1) * 100, 2)} %`],
    ["Δy from 26 t/c", `${fx(26 * 0.12, 2)} %`]
  ];
});

/* ---------- wing weight against thickness ---------- */
figure("fig-weight", (host, v) => {
  const rel = (t) => Math.sqrt(v.t0 / t);
  const r = rel(v.t1);
  const g = plot(host, { x: [0.04, 0.2], y: [0, 2.4], xlabel: "thickness ratio t/c", ylabel: "relative wing weight", xticks: range(0.04, 0.2, 0.02), yticks: range(0, 2.4, 0.4), height: 340, title: "Relative wing weight against thickness ratio", xfmt: (x) => x.toFixed(2), yfmt: (y) => y.toFixed(1) });
  g.curve(sample(0.04, 0.2, 160, rel));
  line(g.g, g.sx(0.04), g.sy(1), g.sx(0.2), g.sy(1), C.muted, 1, "5 4");
  g.dot(v.t0, 1, C.ink);
  g.dot(v.t1, r, C.amber);
  const share = v.f * (r - 1);
  const lb = (v.we * v.f * (r - 1)) / 100;
  return [
    ["Wing weight ratio", fx(r, 3)],
    ["Change in wing weight", `${fx((r - 1) * 100, 1)} %`],
    ["Change as share of empty weight", `${fx(share, 1)} %`],
    ["Change in wing weight, lb", fx(lb, 0)]
  ];
});

/* ---------- Korn relation, swept (T Eqs. 10.49, 10.50) ---------- */
const MSTAR = 0.935;
const group = (L, mdd, cl) => { const k = Math.cos(rad(L)); return k ** 3 * (MSTAR - mdd * k) - 0.115 * cl ** 1.5; };
const limit = (L, mdd, cl) => group(L, mdd, cl) / Math.cos(rad(L)) ** 2;
figure("fig-korn", (host, v) => {
  legend(host, [["Thickness limit t/c", C.primary], ["Group (t/c) cos² Λ", C.blue], ["Sweep of Eq. 10.50", C.amber, true]]);
  const g = plot(host, { x: [0, 45], y: [0, 0.35], xlabel: "mid-chord sweep, deg", ylabel: "thickness ratio", xticks: range(0, 45, 5), yticks: range(0, 0.35, 0.05), height: 380, title: "Thickness limit and cos-squared group against sweep", yfmt: (y) => y.toFixed(2) });
  g.curve(sample(0, 45, 180, (L) => limit(L, v.mdd, v.cl)));
  g.curve(sample(0, 45, 180, (L) => group(L, v.mdd, v.cl)), { stroke: C.blue, width: 2 });
  const k = (0.75 * MSTAR) / v.mdd;
  const opt = k <= 1 ? deg(Math.acos(k)) : null;
  if (opt !== null) {
    line(g.g, g.sx(opt), g.m.t, g.sx(opt), g.height - g.m.b, C.amber, 1.5, "5 4");
    if (group(opt, v.mdd, v.cl) > 0) g.dot(opt, group(opt, v.mdd, v.cl), C.amber);
  }
  g.dot(v.sw, limit(v.sw, v.mdd, v.cl), C.primary);
  g.dot(v.sw, group(v.sw, v.mdd, v.cl), C.blue);
  const show = (t) => (t > 0 ? fx(t, 3) : "none (negative)");
  return [
    ["t/c limit at your sweep", show(limit(v.sw, v.mdd, v.cl))],
    ["Group at your sweep", show(group(v.sw, v.mdd, v.cl))],
    ["Sweep of Eq. 10.50", opt === null ? "not needed" : `${fx(opt, 1)} deg`],
    ["t/c limit at that sweep", opt === null ? "n/a" : show(limit(opt, v.mdd, v.cl))],
    ["Section t/c, Eq. 10.47, cl = CL", show(MSTAR - v.mdd - 0.1 * v.cl ** 1.5)]
  ];
});

/* ---------- laminar bubble length ---------- */
function regime(Re) {
  if (Re < 40000) return "below tabulated ranges";
  if (Re < 70000) return "below critical value";
  if (Re < 80000) return "lift plateau range";
  if (Re <= 100000) return "plateau and hysteresis";
  if (Re <= 150000) return "hysteresis range";
  if (Re <= 500000) return "trip ahead of recovery";
  return "bubble usually avoidable";
}
figure("fig-bubble", (host, v) => {
  const Re = 780 * v.v * v.c, lb = 50000 / Re, end = v.xs + lb, fits = end <= 1;
  legend(host, [["Section", C.text], ["Bubble or separated flow", fits ? C.amber : C.red], ["Separation point", C.ink, true]]);
  const w0 = Math.max(220, host.clientWidth);
  const s = Math.min(900, w0 - 24);
  const H = 0.22 * s + 62;
  const { svg, width } = canvas(host, H, "Section outline with the estimated bubble extent");
  const x0 = (width - s) / 2;
  const X = (x) => x0 + x * s, Y = (z) => 16 + (0.15 - z) * s;
  const sec = section(0, 0.4, 0.12);
  path(svg, mapPts(outline(sec), X, Y), { stroke: C.text, width: 1.75, fill: "rgba(148,163,184,0.10)", close: true });
  const surf = (x) => yt(x, 0.12);
  const stop = Math.min(1, end);
  const base = sample(v.xs, stop, 60, surf);
  // schematic height: closes at reattachment, stays open if it cannot reattach
  const top = base.map(([x, z]) => {
    const u = (x - v.xs) / (stop - v.xs || 1);
    return [x, z + 0.04 * (fits ? Math.sin(Math.PI * u) : Math.sin((Math.PI / 2) * u))];
  });
  path(svg, mapPts([...top, ...[...base].reverse()], X, Y), { stroke: fits ? C.amber : C.red, width: 2, fill: fits ? "rgba(245,158,11,0.22)" : "rgba(248,113,113,0.22)", close: true });
  line(svg, X(v.xs), Y(surf(v.xs)) - 0.06 * s, X(v.xs), H - 24, C.ink, 1, "4 3");
  label(svg, X(0), H - 8, fits ? "reattaches on section" : "cannot reattach", { fill: fits ? C.amber : C.red, size: 13, weight: 600 });
  return [
    ["Chord Reynolds number", fx(Re, 0)],
    ["Bubble length, % chord", lb <= 1 ? fx(lb * 100, 1) : "over 100"],
    ["Reattachment station x/c", fits ? fx(end, 2) : "past trailing edge"],
    ["Regime note", regime(Re)]
  ];
});
