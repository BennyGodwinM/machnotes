// Figures for the propulsion integration note. Plain SVG at the real width.
import { C, rad, deg, fx, el, label, line, path, arrow, canvas, legend, plot, range, sample, figure } from "../../assets/series.js";

const RHO = 0.002377; // sea level, slug/ft3
const niceTop = (v, steps) => steps.find((s) => v <= s) ?? steps[steps.length - 1];

/* ---------- pod placement (R Eq. 10.6, K Eq. 6.6, two-diameter rule) ---------- */
figure("fig-place", (host, v) => {
  const De = 0.033 * Math.sqrt(v.T) * Math.exp(0.04 * v.bpr);
  const d = 0.8 * De, Dn = 1.5 * d, Ln = 2.5 * Dn;
  const clear = v.h - d - Dn / 2;
  const need = 2.25 * d;
  legend(host, [["Nacelle", C.primary], ["Wing and pylon", C.blue], ["Rule distances", C.amber, true], ["Ground", C.muted]]);
  const chord = 6.5 * d; // drawn chord only; the rules do not use it
  const xmin = -2.35 * d, xmax = Math.max(chord, -2 * d + Ln) + 0.2 * d;
  const ymin = Math.min(0, clear - 0.15 * d), ymax = v.h + 0.45 * d;
  const w0 = Math.max(220, host.clientWidth);
  const s = Math.min((w0 - 16) / (xmax - xmin), 320 / (ymax - ymin));
  const H = (ymax - ymin) * s + 44;
  const { svg, width } = canvas(host, H, "Side view of an underwing pod placed by the two diameter rule");
  const x0 = (width - (xmax - xmin) * s) / 2;
  const X = (x) => x0 + (x - xmin) * s, Y = (y) => 18 + (ymax - y) * s;
  line(svg, 4, Y(0), width - 4, Y(0), C.muted, 2);
  label(svg, width - 6, Y(0) + 16, "ground", { anchor: "end", size: 12 });
  // wing section behind the leading edge at (0, h)
  const wing = Array.from({ length: 41 }, (_, i) => {
    const u = i / 40;
    return [u, 0.6 * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1015 * u ** 4)];
  });
  path(svg, [...wing.map(([u, t]) => [X(u * chord), Y(v.h + t * chord)]), ...[...wing].reverse().map(([u, t]) => [X(u * chord), Y(v.h - t * chord)])], { stroke: C.blue, width: 1.5, fill: "rgba(96,165,250,0.12)", close: true });
  // nacelle, nose down 3 deg about the inlet centre
  const cx = -2 * d, cy = v.h - d, a = rad(3);
  const P = (u, r) => [X(cx + u * Math.cos(a) - r * Math.sin(a)), Y(cy + u * Math.sin(a) + r * Math.cos(a))];
  // pylon, kept below and behind the leading edge
  path(svg, [P(0.45 * Ln, Dn * 0.46), [X(0.07 * chord), Y(v.h - 0.025 * chord)], [X(0.3 * chord), Y(v.h - 0.05 * chord)], P(0.75 * Ln, Dn * 0.4)], { stroke: C.blue, width: 1.5, close: true });
  const prof = [[0, 0.5 * d], [0.02, 0.4], [0.06, 0.455], [0.12, 0.49], [0.22, 0.5], [0.45, 0.5], [0.62, 0.47], [0.78, 0.42], [0.9, 0.36], [1, 0.3]].map(([u, r], i) => (i ? [u * Ln, r * Dn] : [u, r]));
  path(svg, [...prof.map(([u, r]) => P(u, r)), ...[...prof].reverse().map(([u, r]) => P(u, -r))], { stroke: clear < 0.5 * d ? C.red : C.primary, width: 2, fill: "rgba(0,220,130,0.12)", close: true });
  // rule distances
  line(svg, X(0), Y(v.h), X(cx), Y(v.h), C.amber, 1.5, "5 4");
  line(svg, X(cx), Y(v.h), X(cx), Y(cy), C.amber, 1.5, "5 4");
  label(svg, X(-d), Y(v.h) - 6, "2 d", { anchor: "middle", fill: C.amber, size: 12 });
  label(svg, X(cx) - 4, Y(v.h - d / 2) + 4, "d", { anchor: "end", fill: C.amber, size: 12 });
  if (clear > 0) line(svg, X(cx + 0.4 * Ln), Y(clear), X(cx + 0.4 * Ln), Y(0), C.muted, 1, "3 3");
  return [
    ["Engine diameter, ft", fx(De, 2)],
    ["Inlet diameter used, ft", fx(d, 2)],
    ["Nacelle diameter, ft", fx(Dn, 2)],
    ["Clearance under pod, ft", fx(clear, 2)],
    ["Wing height needed, ft", fx(need, 2)],
    ["Half-diameter check", clear < 0 ? "strikes" : v.h < need - 1e-9 ? "too low" : "clears"]
  ];
});

/* ---------- induced drag above elliptical (T Fig. 4.4) ---------- */
figure("fig-ev", (host) => {
  const rows = [["Elliptical loading", 1], ["Trapezoidal wing", 0.976], ["Fuselage added", 0.948], ["Fuselage and wing engines", 0.884], ["Fuselage-mounted engines", 0.925]];
  const rowH = 46;
  const { svg, width } = canvas(host, rows.length * rowH + 8, "Induced drag above elliptical loading for five configurations");
  const full = width - 64;
  rows.forEach(([name, e], i) => {
    const ex = (1 / e - 1) * 100, y = i * rowH + 16, w = Math.max(2, (ex / 14) * full);
    label(svg, 2, y, name, { fill: C.text, size: 13 });
    el("rect", { x: 2, y: y + 8, width: w, height: 12, rx: 2, fill: i > 2 ? C.amber : C.primary }, svg);
    label(svg, w + 10, y + 19, `+${fx(ex, 1)}%`, { fill: C.ink, size: 12 });
  });
});

/* ---------- shock systems (NACA 1135 relations) ---------- */
const G = 1.4;
const pt = (mn) => Math.pow(((G + 1) * mn * mn) / ((G - 1) * mn * mn + 2), G / (G - 1)) * Math.pow((G + 1) / (2 * G * mn * mn - (G - 1)), 1 / (G - 1));
const mAfter = (mn) => Math.sqrt(((G - 1) * mn * mn + 2) / (2 * G * mn * mn - (G - 1)));
const wedgeOf = (M, b) => Math.atan((2 / Math.tan(b)) * (M * M * Math.sin(b) ** 2 - 1) / (M * M * (G + Math.cos(2 * b)) + 2));
function oblique(M, th) {
  if (M <= 1) return null;
  const lo = Math.asin(1 / M);
  // find the shock angle of largest turning, then bisect the weak branch
  let a = lo, b = Math.PI / 2;
  for (let i = 0; i < 80; i++) {
    const p = a + (b - a) / 3, q = b - (b - a) / 3;
    if (wedgeOf(M, p) < wedgeOf(M, q)) a = p; else b = q;
  }
  if (wedgeOf(M, a) < th) return null;
  let l = lo, h = a;
  for (let i = 0; i < 60; i++) { const m = (l + h) / 2; if (wedgeOf(M, m) < th) l = m; else h = m; }
  const beta = (l + h) / 2, mn = M * Math.sin(beta);
  const M2 = mAfter(mn) / Math.sin(beta - th);
  const r1 = pt(mn), r2 = M2 > 1 ? pt(M2) : 1;
  return { beta, M2, r1, r2, total: r1 * r2 };
}
const milRef = (M) => (M <= 1 ? 1 : 1 - 0.075 * Math.pow(M - 1, 1.35));
figure("fig-shock", (host, v) => {
  const th = rad(v.th), o = oblique(v.M, th);
  legend(host, [["Normal shock only", C.red], ["Wedge then normal", C.primary], ["MIL-E-5008B", C.muted, true]]);
  const g = plot(host, { x: [1, 3], y: [0.3, 1], xlabel: "Mach number", ylabel: "recovery", xticks: range(1, 3, 0.5), yticks: range(0.3, 1, 0.1), height: 340, title: "Total pressure recovery against Mach number", xfmt: (x) => x.toFixed(1), yfmt: (y) => y.toFixed(1) });
  g.curve(sample(1, 3, 120, pt), { stroke: C.red });
  g.curve(sample(1, 3, 200, (M) => oblique(M, th)?.total ?? NaN));
  g.curve(sample(1, 3, 120, milRef), { stroke: C.muted, width: 1.5, dash: "6 4" });
  g.dot(v.M, pt(v.M), C.red);
  if (o) g.dot(v.M, o.total, C.primary);
  return [
    ["Shock angle", o ? `${fx(deg(o.beta), 1)} deg` : "detached"],
    ["Mach behind wedge shock", o ? fx(o.M2, 2) : "n/a"],
    ["Wedge-shock recovery", o ? fx(o.r1, 3) : "n/a"],
    ["Two-shock recovery", o ? fx(o.total, 3) : "n/a"],
    ["Normal shock only", fx(pt(v.M), 3)],
    ["MIL-E-5008B reference", fx(milRef(v.M), 3)]
  ];
});

/* ---------- thrust loss from recovery (R Eqs. 13.5 to 13.7) ---------- */
const cram = (M) => (M <= 1 ? 1.35 : 1.35 - 0.15 * (M - 1));
const loss = (M, act) => cram(M) * (milRef(M) - act) * 100;
figure("fig-recovery", (host, v) => {
  legend(host, [["Your Mach number", C.primary], ["Mach 2", C.blue, true], ["Mach 3", C.violet, true]]);
  const g = plot(host, { x: [0.7, 1], y: [0, 45], xlabel: "actual recovery", ylabel: "thrust loss, %", xticks: range(0.7, 1, 0.05), yticks: range(0, 45, 5), height: 340, title: "Percent thrust loss against actual inlet recovery", xfmt: (x) => x.toFixed(2) });
  for (const [M, color, dash, w] of [[2, C.blue, "6 4", 1.75], [3, C.violet, "6 4", 1.75], [v.M, C.primary, undefined, 2.75]]) {
    const end = Math.min(1, milRef(M));
    g.curve([[0.7, loss(M, 0.7)], [end, loss(M, end)]], { stroke: color, width: w, dash });
  }
  const L = loss(v.M, v.act);
  if (L >= 0) g.dot(v.act, L, C.primary);
  return [
    ["Reference recovery", fx(milRef(v.M), 3)],
    ["Ram factor", fx(cram(v.M), 3)],
    ["Thrust loss", `${fx(L, 1)} %`]
  ];
});

/* ---------- subsonic stream tube (R Eqs. 10.16, 10.17) ---------- */
const aas = (M) => Math.pow((1 + 0.2 * M * M) / 1.2, 3) / M;
figure("fig-capture", (host, v) => {
  const mt = (v.m0 + v.me) / 2;
  const d0 = v.d * Math.sqrt(aas(v.m0) / aas(v.me)), dt = v.d * Math.sqrt(aas(mt) / aas(v.me));
  const H = Math.min(320, Math.max(230, host.clientWidth * 0.42));
  const { svg, width } = canvas(host, H, "Stream tube widening from far upstream to the engine face");
  // one scale for every diameter, so the engine size changes the drawing
  const mid = H / 2, k = (H - 84) / 10.5;
  const xs = [width * 0.1, width * 0.52, width * 0.9];
  const ds = [d0, dt, v.d];
  const ease = (a, b, u) => a + (b - a) * (1 - Math.cos(Math.PI * u)) / 2;
  const top = [];
  for (let i = 0; i < 2; i++) for (let j = 0; j <= 20; j++) {
    const u = j / 20;
    top.push([xs[i] + (xs[i + 1] - xs[i]) * u, ease(ds[i], ds[i + 1], u) * k / 2]);
  }
  path(svg, [...top.map(([x, h]) => [x, mid - h]), ...[...top].reverse().map(([x, h]) => [x, mid + h])], { stroke: C.primary, fill: "rgba(0,220,130,0.12)", close: true, width: 2 });
  for (const s of [-1, 1]) path(svg, [[xs[2], mid + s * (v.d * k / 2 + 8)], [xs[1] + 14, mid + s * (dt * k / 2 + 10)], [xs[1], mid + s * (dt * k / 2 + 2)]], { stroke: C.blue, width: 3 });
  const names = ["far ahead", "inlet face", "engine"], machs = [v.m0, mt, v.me];
  xs.forEach((x, i) => {
    line(svg, x, mid - ds[i] * k / 2, x, mid + ds[i] * k / 2, C.amber, 1.5, "4 3");
    const anchor = i === 0 ? "start" : i === 2 ? "end" : "middle";
    const lx = i === 0 ? 2 : i === 2 ? width - 2 : x;
    label(svg, lx, 16, names[i], { anchor, fill: C.text, size: 12 });
    label(svg, lx, H - 10, `M ${machs[i].toFixed(2)}`, { anchor, fill: C.amber, size: 12 });
  });
  return [
    ["Inlet-face Mach", fx(mt, 2)],
    ["Inlet face area, ft²", fx(Math.PI * dt * dt / 4, 2)],
    ["Engine face area, ft²", fx(Math.PI * v.d * v.d / 4, 2)],
    ["Area ratio, inlet to engine", fx((dt / v.d) ** 2, 3)],
    ["Diameter ratio", fx(dt / v.d, 3)],
    ["Freestream tube area, ft²", fx(Math.PI * d0 * d0 / 4, 2)]
  ];
});

/* ---------- spillage schematic ---------- */
figure("fig-spill", (host) => {
  const H = 250;
  const { svg, width: W } = canvas(host, H, "Inlet with a capture stream tube smaller than the capture area and spilled air passing over the lip");
  const mid = 132, lip = 52, tube = 30, xl = W * 0.56;
  for (const s of [-1, 1]) {
    path(svg, [[4, mid + s * tube], [W * 0.3, mid + s * (tube + 3)], [W * 0.45, mid + s * (lip - 10)], [xl, mid + s * (lip - 6)]], { stroke: C.primary, width: 2, dash: "6 4" });
    path(svg, [[W - 4, mid + s * (lip + 14)], [xl + 22, mid + s * (lip + 9)], [xl, mid + s * lip], [xl + 22, mid + s * (lip - 8)], [W - 4, mid + s * (lip - 6)]], { stroke: C.blue, width: 2.5 });
    path(svg, [[4, mid + s * (tube + 14)], [W * 0.32, mid + s * (tube + 20)], [xl - 8, mid + s * (lip + 16)], [xl + 22, mid + s * (lip + 22)]], { stroke: C.amber, width: 1.5 });
    arrow(svg, xl + 22, mid + s * (lip + 22), xl + 46, mid + s * (lip + 25), C.amber, 1.5);
  }
  line(svg, 18, mid - tube, 18, mid + tube, C.text, 1.5);
  line(svg, xl, mid - lip, xl, mid + lip, C.text, 1.5, "4 3");
  arrow(svg, xl + 4, mid - lip - 3, xl - 24, mid - lip - 22, C.red, 2);
  label(svg, 24, mid + 5, "A∞", { fill: C.ink, size: 14 });
  label(svg, xl - 6, mid + 5, "Ac", { fill: C.ink, size: 14, anchor: "end" });
  label(svg, 4, 22, "spilled air", { fill: C.amber, size: 12 });
  label(svg, W - 4, 22, "lip suction", { fill: C.red, size: 12, anchor: "end" });
  arrow(svg, xl + 16, mid - 10, Math.min(W - 8, xl + 76), mid - 10, C.primary, 2);
  label(svg, W - 4, mid + 18, "to engine", { fill: C.primary, size: 12, anchor: "end" });
});

/* ---------- boattail drag (N Fig. 16.11) ---------- */
const cdb = (b, M, r) => (1.4 * Math.tan(rad(b)) * (1 - r * r)) / Math.pow(M, 1.53);
figure("fig-boattail", (host, v) => {
  legend(host, [["Your Mach number", C.primary], ["Mach 1.2", C.blue, true], ["Mach 2.0", C.violet, true]]);
  const top = niceTop(Math.max(cdb(20, v.M, v.r), cdb(20, 1.2, v.r)), [0.05, 0.1, 0.2, 0.3, 0.4, 0.5]);
  const g = plot(host, { x: [0, 20], y: [0, top], xlabel: "boattail chord angle, deg", ylabel: "boattail CD", xticks: range(0, 20, 5), yticks: range(0, top, top / 5), height: 340, title: "Boattail drag coefficient against angle", yfmt: (y) => y.toFixed(2) });
  g.curve(sample(0, 20, 60, (b) => cdb(b, 1.2, v.r)), { stroke: C.blue, width: 1.75, dash: "6 4" });
  g.curve(sample(0, 20, 60, (b) => cdb(b, 2, v.r)), { stroke: C.violet, width: 1.75, dash: "6 4" });
  g.curve(sample(0, 20, 60, (b) => cdb(b, v.M, v.r)));
  const cd = cdb(v.b, v.M, v.r);
  g.dot(v.b, cd, C.primary);
  return [
    ["Boattail CD", fx(cd, 3)],
    ["Drag area on 10 ft², ft²", fx(cd * 10, 2)],
    ["Closure guide", v.b < 15 ? "below 15 deg" : "15 deg or more"]
  ];
});

/* ---------- slipstream (N Eqs. 17.4, 17.6) ---------- */
figure("fig-slip", (host, v) => {
  const A = (Math.PI * v.D * v.D) / 4;
  const at = (V) => { const T = (v.eta * v.P * 550) / V, q = 0.5 * RHO * V * V; return { T, q, k: T / (q * A) }; };
  const now = at(v.V);
  const vi = -v.V / 2 + Math.sqrt((v.V * v.V) / 4 + now.T / (2 * RHO * A));
  legend(host, [["Dynamic pressure ratio", C.primary], ["Speed ratio", C.blue, true]]);
  const top = niceTop(1 + at(100).k, [2, 4, 8, 12, 16, 20, 24]);
  const g = plot(host, { x: [100, 400], y: [0, top], xlabel: "flight speed, ft/s", ylabel: "far wake / freestream", xticks: range(100, 400, 50), yticks: range(0, top, top / 4), height: 320, title: "Slipstream dynamic pressure ratio against flight speed" });
  g.curve(sample(100, 400, 120, (V) => 1 + at(V).k));
  g.curve(sample(100, 400, 120, (V) => Math.sqrt(1 + at(V).k)), { stroke: C.blue, width: 1.75, dash: "6 4" });
  g.dot(v.V, 1 + now.k, C.primary);
  return [
    ["Thrust per propeller, lbf", fx(now.T, 0)],
    ["T / (q Ap)", fx(now.k, 2)],
    ["Induced velocity at disk, ft/s", fx(vi, 1)],
    ["q ratio far downstream", fx(1 + now.k, 2)],
    ["Wake area / disk area", fx((v.V + vi) / (v.V + 2 * vi), 3)],
    ["Lift coefficient increment", fx(v.sp * v.cl * now.k, 3)],
    ["Ideal efficiency", fx(v.V / (v.V + vi), 3)]
  ];
});

/* ---------- engine-out balance (R Eqs. 16.35, 12.40) ---------- */
figure("fig-oei", (host, v) => {
  const f = 0.3 * (Math.PI * v.d * v.d) / 4;
  const need = (V) => ((v.T + 0.5 * RHO * V * V * f) * v.y) / v.l;
  const have = (V) => 0.5 * RHO * V * V * v.S * v.cf;
  const den = v.S * v.cf * v.l - f * v.y;
  const Vmin = den > 0 ? Math.sqrt((2 * v.T * v.y) / (den * RHO)) : NaN;
  const q = 0.5 * RHO * v.V * v.V;

  // plan view: both arms to one scale
  const PH = 240;
  const { svg, width } = canvas(host, PH, "Plan view of a twin with one engine out showing thrust, dead engine drag and fin side force");
  const s = Math.min(130 / v.l, (width / 2 - 30) / v.y);
  const cx = width / 2, cg = 66, tail = cg + v.l * s, ye = v.y * s;
  line(svg, cx, 28, cx, tail + 10, C.muted, 6);
  line(svg, Math.max(4, cx - ye - 18), cg + 6, Math.min(width - 4, cx + ye + 18), cg + 6, C.blue, 5);
  for (const sgn of [-1, 1]) el("rect", { x: cx + sgn * ye - 5, y: cg - 8, width: 10, height: 24, rx: 3, fill: sgn < 0 ? C.red : C.primary }, svg);
  el("circle", { cx, cy: cg, r: 5, fill: C.ink }, svg);
  arrow(svg, cx + ye, cg - 10, cx + ye, 26, C.primary, 2.5);
  arrow(svg, cx - ye, cg + 20, cx - ye, cg + 54, C.red, 2.5);
  arrow(svg, cx, tail, cx + 54, tail, C.amber, 2.5);
  label(svg, cx + ye, 18, "T", { fill: C.primary, size: 13, anchor: "middle" });
  label(svg, cx - ye, cg + 70, "D", { fill: C.red, size: 13, anchor: "middle" });
  label(svg, cx + 60, tail + 4, "Fv", { fill: C.amber, size: 13 });
  label(svg, 4, PH - 6, "dead engine in red", { size: 12 });

  legend(host, [["Fin force needed", C.red], ["Fin force available", C.primary]]);
  const top = niceTop(Math.min(Math.max(need(400), have(400)), need(400) * 3) / 1000, [5, 10, 20, 40, 60, 100, 160, 240, 400, 600, 800]);
  const g = plot(host, { x: [100, 400], y: [0, top], xlabel: "speed, ft/s", ylabel: "side force, 1000 lbf", xticks: range(100, 400, 50), yticks: range(0, top, top / 5), height: 300, title: "Fin side force needed and available against speed" });
  g.curve(sample(100, 400, 90, (V) => need(V) / 1000), { stroke: C.red });
  g.curve(sample(100, 400, 90, (V) => have(V) / 1000));
  g.dot(v.V, need(v.V) / 1000, C.red);
  g.dot(v.V, have(v.V) / 1000, C.primary);
  return [
    ["Dead-engine drag, lbf", fx(q * f, 0)],
    ["Fin force needed, lbf", fx(need(v.V), 0)],
    ["Fin coefficient needed", fx(need(v.V) / (q * v.S), 2)],
    ["Balance speed, ft/s", Number.isFinite(Vmin) ? fx(Vmin, 0) : "none"],
    ["At this speed", need(v.V) <= have(v.V) ? "balanced" : "fin short"]
  ];
});
