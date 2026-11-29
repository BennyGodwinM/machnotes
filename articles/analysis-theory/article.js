// Figures for the analysis theory note: small solvers run in the page, drawn as plain SVG.
import { C, rad, deg, fx, el, label, line, path, arrow, canvas, legend, plot, range, sample, figure } from "../../assets/series.js";

const PI = Math.PI;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Gaussian elimination with partial pivoting.
function solve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let k = 0; k < n; k++) {
    let p = k;
    for (let i = k + 1; i < n; i++) if (Math.abs(M[i][k]) > Math.abs(M[p][k])) p = i;
    [M[k], M[p]] = [M[p], M[k]];
    for (let i = k + 1; i < n; i++) {
      const f = M[i][k] / M[k][k];
      if (f) for (let j = k; j <= n; j++) M[i][j] -= f * M[k][j];
    }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = M[i][n];
    for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j];
    x[i] = s / M[i][i];
  }
  return x;
}

/* ---------- four-digit geometry (S Eqs. 6.2, 6.5, 6.8) ---------- */
function camber(x, m, p) {
  if (!m) return [0, 0];
  const aft = x > p, den = aft ? (1 - p) ** 2 : p * p;
  return [(m / den) * ((aft ? 1 - 2 * p : 0) + 2 * p * x - x * x), (2 * m * (p - x)) / den];
}
// half-thickness; the last coefficient is adjusted from 0.5075 to close the trailing edge
const yt = (x, t) => t * (1.4845 * Math.sqrt(x) - 0.63 * x - 1.758 * x * x + 1.4215 * x ** 3 - 0.518 * x ** 4);

/* ---------- thin airfoil theory ---------- */
// A0 offset and A1, A2... of the camber slope, by midpoint integration in theta.
function coefficients(m, p, nTerms, nQuad = 800) {
  const sum = new Array(nTerms + 1).fill(0);
  for (let i = 0; i < nQuad; i++) {
    const th = ((i + 0.5) * PI) / nQuad;
    const dz = camber((1 - Math.cos(th)) / 2, m, p)[1];
    for (let n = 0; n <= nTerms; n++) sum[n] += dz * Math.cos(n * th);
  }
  return sum.map((s, n) => (n === 0 ? s / nQuad : (2 * s) / nQuad));
}
function thin(m, p, nTerms = 2) {
  const k = coefficients(m, p, nTerms);
  return { k, a0l: k[0] - k[1] / 2, cm: (PI / 4) * (k[2] - k[1]) };
}

/* ---------- Kutta condition schematic ---------- */
figure("fig-kutta", (host) => {
  const w0 = Math.max(220, host.clientWidth);
  const narrow = w0 < 520;
  const H = narrow ? 340 : 190;
  const { svg, width } = canvas(host, H, "Rejected and accepted flow at a sharp trailing edge");
  const panelW = narrow ? width : width / 2;
  [false, true].forEach((good, i) => {
    const ox = narrow ? 0 : i * panelW, oy = narrow ? i * 170 : 0;
    const s = Math.min(260, panelW * 0.62);
    const te = ox + panelW / 2 + s * 0.3, y = oy + 92;
    const nose = te - s;
    // simple wedge-like section ending in a sharp edge
    el("path", {
      d: `M${te},${y} C${te - s * 0.35},${y - s * 0.13} ${nose + s * 0.05},${y - s * 0.19} ${nose},${y - s * 0.02} C${nose},${y + s * 0.09} ${te - s * 0.5},${y + s * 0.06} ${te},${y}Z`,
      fill: C.panel, stroke: C.text, "stroke-width": 1.5
    }, svg);
    const col = good ? C.primary : C.red;
    const flow = (d) => el("path", { d, fill: "none", stroke: col, "stroke-width": 2 }, svg);
    const up = s * 0.15;
    if (good) {
      flow(`M${nose + s * 0.2},${y - up - 14} C${te - s * 0.4},${y - up - 10} ${te - s * 0.1},${y - 9} ${te + s * 0.25},${y + 7}`);
      flow(`M${nose + s * 0.2},${y + 32} C${te - s * 0.4},${y + 24} ${te - s * 0.1},${y + 8} ${te + s * 0.25},${y + 15}`);
      arrow(svg, te + s * 0.16, y + 4, te + s * 0.27, y + 8, col);
      arrow(svg, te + s * 0.16, y + 13, te + s * 0.27, y + 15.5, col);
    } else {
      flow(`M${nose + s * 0.2},${y + 32} C${te - s * 0.3},${y + 28} ${te + s * 0.2},${y + 26} ${te + s * 0.14},${y - 2} C${te + s * 0.1},${y - 22} ${te - s * 0.05},${y - 20} ${te - s * 0.2},${y - 21}`);
      arrow(svg, te - s * 0.1, y - 21, te - s * 0.24, y - 21.5, col);
    }
    label(svg, ox + panelW / 2, oy + 24, good ? "Smooth departure" : "Rejected: turns the edge", { anchor: "middle", fill: col, size: 13, weight: 600 });
    label(svg, ox + panelW / 2, oy + 158, good ? "fixes the circulation" : "not seen in real flow", { anchor: "middle", size: 12 });
  });
});

/* ---------- thin airfoil ---------- */
figure("fig-thin", (host, v) => {
  const m = v.m / 100, p = v.p, alpha = rad(v.a);
  const th = thin(m, p, 80);
  const A0 = alpha - th.k[0];
  const cl = PI * (2 * A0 + th.k[1]);
  const load = [];
  for (let i = 1; i <= 240; i++) {
    const t = (i / 240) * PI;
    let g = i === 240 ? 0 : (A0 * (1 + Math.cos(t))) / Math.sin(t);
    for (let n = 1; n <= 80; n++) g += th.k[n] * Math.sin(n * t);
    load.push([(1 - Math.cos(t)) / 2, 4 * g]);
  }
  const top = Math.max(1, Math.ceil(Math.max(...load.filter(([x]) => x > 0.03).map(([, y]) => y))));
  const bottom = Math.min(0, Math.floor(Math.min(...load.filter(([x]) => x > 0.03).map(([, y]) => y))));
  const step = top - bottom > 4 ? 1 : 0.5;
  legend(host, [["Load ΔCp", C.primary]]);
  const a = plot(host, { x: [0, 1], y: [bottom, top], xlabel: "x/c", ylabel: "ΔCp", xticks: range(0, 1, 0.2), yticks: range(bottom, top, step), height: 260, title: "Chordwise load from thin airfoil theory", yfmt: (y) => fx(y, 1) });
  a.curve(load);

  legend(host, [["Zero-lift angle, deg", C.blue], ["10 × moment at c/4", C.amber, true]]);
  const sweep = range(0.2, 0.7, 0.025).map((pp) => ({ pp, ...thin(m, pp) }));
  const vals = sweep.flatMap((s) => [deg(s.a0l), 10 * s.cm]);
  const lo = Math.min(-1, Math.floor(Math.min(...vals)));
  const st = lo < -6 ? 2 : 1;
  const low = Math.floor(lo / st) * st;
  const b = plot(host, { x: [0.2, 0.7], y: [low, 0], xlabel: "position of max camber, x/c", ylabel: "value", xticks: range(0.2, 0.7, 0.1), yticks: range(low, 0, st), height: 250, title: "Zero-lift angle and moment against camber position", xfmt: (x) => fx(x, 1) });
  b.curve(sweep.map((s) => [s.pp, deg(s.a0l)]), { stroke: C.blue });
  b.curve(sweep.map((s) => [s.pp, 10 * s.cm]), { stroke: C.amber, dash: "7 4" });
  b.dot(p, deg(th.a0l), C.blue);
  b.dot(p, 10 * th.cm, C.amber);
  return [
    ["Section c<sub>l</sub>", fx(cl, 3)],
    ["Zero-lift angle", `${fx(deg(th.a0l), 2)} deg`],
    ["Moment about c/4", fx(th.cm, 4)],
    ["A<sub>0</sub>", fx(A0, 4)]
  ];
});

/* ---------- compressibility ---------- */
const dat213 = (A, sweepDeg, M) => {
  const b2 = 1 - M * M, t = Math.tan(rad(sweepDeg));
  return (2 * PI * A) / (2 + Math.sqrt(4 + A * A * b2 * (1 + (t * t) / b2)));
};
figure("fig-pg", (host, v) => {
  legend(host, [["Section, N Eq. 2.7", C.primary], ["Wing, N Eq. 2.13", C.blue], ["Beyond M 0.8", C.red]]);
  const a = plot(host, { x: [0, 0.9], y: [0, 16], xlabel: "Mach number", ylabel: "slope per rad", xticks: range(0, 0.9, 0.1), yticks: range(0, 16, 2), height: 340, title: "Lift-curve slope against Mach number", xfmt: (x) => fx(x, 1) });
  el("rect", { x: a.sx(0.8), y: a.sy(16), width: a.sx(0.9) - a.sx(0.8), height: a.sy(0) - a.sy(16), fill: "rgba(248,113,113,0.12)" }, a.g);
  a.curve(sample(0, 0.9, 180, (M) => (2 * PI) / Math.sqrt(1 - M * M)));
  a.curve(sample(0, 0.9, 180, (M) => dat213(v.a, v.s, M)), { stroke: C.blue });
  const sec = (2 * PI) / Math.sqrt(1 - v.m * v.m), wing = dat213(v.a, v.s, v.m);
  a.dot(v.m, sec, C.primary);
  a.dot(v.m, wing, C.blue);
  return [
    ["Factor 1/β", fx(1 / Math.sqrt(1 - v.m * v.m), 3)],
    ["Section slope", `${fx(sec, 2)} per rad`],
    ["Wing slope", `${fx(wing, 2)} per rad`],
    ["Equivalent A′ = βA", fx(v.a * Math.sqrt(1 - v.m * v.m), 2)],
    ["Range", v.m > 0.8 ? "outside stated agreement" : "within stated range"]
  ];
});

/* ---------- lifting-line schematic ---------- */
figure("fig-llmodel", (host) => {
  const w0 = Math.max(220, host.clientWidth);
  const H = 250;
  const { svg, width } = canvas(host, H, "Bound vortex with a flat trailing vortex sheet");
  const half = Math.min(420, width / 2 - 14), mid = width / 2, y0 = 78;
  const chord = (e) => 44 * (1 - 0.55 * Math.abs(e));
  const pts = [];
  for (let e = -1; e <= 1.0001; e += 0.1) pts.push([mid + e * half, y0 - 0.25 * chord(e)]);
  for (let e = 1; e >= -1.0001; e -= 0.1) pts.push([mid + e * half, y0 + 0.75 * chord(e)]);
  path(svg, pts, { stroke: C.axis, width: 1.25, fill: "rgba(148,163,184,0.08)", close: true });
  line(svg, mid - half, y0, mid + half, y0, C.primary, 3);
  for (const e of [-0.99, -0.88, -0.72, -0.5, -0.25, 0.25, 0.5, 0.72, 0.88, 0.99]) {
    const x = mid + e * half, strength = Math.abs(e) / Math.sqrt(1.02 - e * e);
    line(svg, x, y0, x, 205, C.blue, clamp(0.8 + strength * 0.8, 0.8, 4));
    arrow(svg, x, 150, x, 168, C.blue, 1.5);
  }
  arrow(svg, mid, 8, mid, 36, C.text, 2);
  label(svg, mid + 8, 24, "V", { fill: C.text, size: 13 });
  label(svg, mid - half, y0 - 20, "bound Γ(y)", { fill: C.primary, size: 12 });
  label(svg, mid, 228, "trailing sheet, strength dΓ/dy", { fill: C.blue, size: 12, anchor: "middle" });
});

/* ---------- lifting line by collocation (N 2.6) ---------- */
function liftingLine(A, taper, N = 40) {
  const M = [], rhs = [], ns = range(1, 2 * N - 1, 2);
  for (let k = 1; k <= N; k++) {
    const th = ((2 * k - 1) * PI) / (4 * N);
    const eta = Math.abs(Math.cos(th));
    // c/b for a straight taper: c_root/b = 2/(A(1+λ))
    const cb = (2 / (A * (1 + taper))) * (1 - (1 - taper) * eta);
    const mu = (2 * PI * Math.max(cb, 1e-5)) / 4;
    M.push(ns.map((n) => Math.sin(n * th) * (1 + (mu * n) / Math.sin(th))));
    rhs.push(mu); // unit angle of attack
  }
  const An = solve(M, rhs);
  let delta = 0;
  for (let i = 1; i < An.length; i++) delta += ns[i] * (An[i] / An[0]) ** 2;
  const gamma = (eta) => {
    const th = Math.acos(clamp(eta, -1, 1));
    return An.reduce((s, a, i) => s + a * Math.sin(ns[i] * th), 0);
  };
  return { An, delta, e: 1 / (1 + delta), CLa: PI * A * An[0], gamma };
}
function loadShape(sol) {
  // midpoint rule in theta for area and centroid on the semispan
  let area = 0, mom = 0;
  const n = 400;
  for (let i = 0; i < n; i++) {
    const th = ((i + 0.5) * (PI / 2)) / n, eta = Math.cos(th);
    const g = sol.gamma(eta) * Math.sin(th) * (PI / 2 / n);
    area += g;
    mom += g * eta;
  }
  return { area, etac: mom / area };
}
figure("fig-ll", (host, v) => {
  const sol = liftingLine(v.a, v.t);
  const { area, etac } = loadShape(sol);
  legend(host, [["Lifting line", C.primary], ["Ellipse, equal area", C.amber, true]]);
  const a = plot(host, { x: [0, 1], y: [0, 1.6], xlabel: "semispan station η", ylabel: "load / mean", xticks: range(0, 1, 0.2), yticks: range(0, 1.6, 0.4), height: 280, title: "Spanwise load distribution", yfmt: (y) => fx(y, 1) });
  const stations = range(0, 90, 1.5).map((d) => Math.cos(rad(d))).reverse();
  a.curve(stations.map((e) => [e, sol.gamma(e) / area]));
  a.curve(stations.map((e) => [e, (4 / PI) * Math.sqrt(Math.max(0, 1 - e * e))]), { stroke: C.amber, dash: "7 4" });

  legend(host, [["Span efficiency against taper", C.blue]]);
  const curve = range(0, 1, 0.05).map((t) => [t, liftingLine(v.a, t, 24).e]);
  const b = plot(host, { x: [0, 1], y: [0.82, 1], xlabel: "taper ratio", ylabel: "e = 1/(1+δ)", xticks: range(0, 1, 0.2), yticks: range(0.82, 1, 0.03), height: 250, title: "Span efficiency against taper ratio", yfmt: (y) => fx(y, 2) });
  b.curve(curve, { stroke: C.blue });
  b.dot(v.t, sol.e, C.primary);
  const d = etac - 4 / (3 * PI);
  return [
    ["Span efficiency", fx(sol.e, 3)],
    ["δ", fx(sol.delta, 4)],
    ["Lift slope", `${fx(sol.CLa, 2)} per rad`],
    ["Centre of lift η<sub>c</sub>", fx(etac, 3)],
    ["T Eq. 4.13", fx(1 / (4.5 * (PI * etac) ** 2 - 12 * PI * etac + 9), 3)],
    ["Garner, T 1982", fx(1 / (1 + 46.264 * d * d), 3)]
  ];
});

/* ---------- vortex lattice (M 6.5 to 6.7) ---------- */
// Downwash coefficient (z component per unit circulation) in the wing plane for a
// horseshoe from A to B with trailing legs to +x.
function horseshoeW(px, py, ax, ay, bx, by) {
  const r1x = px - ax, r1y = py - ay, r2x = px - bx, r2y = py - by;
  const r1 = Math.hypot(r1x, r1y), r2 = Math.hypot(r2x, r2y);
  const cross = r1x * r2y - r1y * r2x;
  let w = 0;
  if (Math.abs(cross) > 1e-9) {
    const r0x = bx - ax, r0y = by - ay;
    w += ((r0x * r1x + r0y * r1y) / r1 - (r0x * r2x + r0y * r2y) / r2) / cross;
  }
  const da = ay - py, db = by - py;
  w += (1 / da) * (1 + r1x / r1);
  w -= (1 / db) * (1 + r2x / r2);
  return w / (4 * PI);
}
// Symmetric planar wing, span 2, strips of equal width. xs stretches x for Mach number.
function lattice(A, taper, sweepQ, M, nc = 4, ns = 16) {
  const beta = Math.sqrt(1 - M * M);
  const S = 4 / A, cr = S / (1 + taper), tanQ = Math.tan(rad(sweepQ));
  const chord = (y) => cr * (1 - (1 - taper) * y);
  const xle = (y) => 0.25 * cr + y * tanQ - 0.25 * chord(y);
  const at = (y, f) => (xle(y) + f * chord(y)) / beta;
  const panels = [];
  for (let j = 0; j < ns; j++) {
    const y1 = j / ns, y2 = (j + 1) / ns, ym = (y1 + y2) / 2;
    for (let i = 0; i < nc; i++) {
      const fq = (i + 0.25) / nc, fc = (i + 0.75) / nc;
      panels.push({ j, y1, y2, ym, x1: at(y1, fq), x2: at(y2, fq), xc: at(ym, fc), f0: i / nc });
    }
  }
  // Positive circulation on the right wing: bound leg from left (A) to right (B) gives
  // downwash behind it, so solve  -sum(w) = alpha.
  const AIC = panels.map((p) => panels.map((q) =>
    -(horseshoeW(p.xc, p.ym, q.x1, q.y1, q.x2, q.y2) + horseshoeW(p.xc, p.ym, q.x2, -q.y2, q.x1, -q.y1))));
  const g = solve(AIC, panels.map(() => 1));
  const strip = new Array(ns).fill(0);
  let sum = 0, mom = 0;
  panels.forEach((p, k) => {
    strip[p.j] += g[k];
    const lift = g[k] * (1 / ns);
    sum += lift;
    mom += lift * ((p.x1 + p.x2) / 2) * beta;
  });
  // Lift = 2 rho V sum(Gamma dy) over both halves. The stretched wing has area S/beta,
  // so its slope is 4 sum beta/S; dividing by beta (Gothert) leaves 4 sum/S.
  const CLa = (4 * sum) / S;
  const area = sum * 1; // integral of strip load over the semispan
  const lam = taper;
  const cbar = (2 / 3) * cr * (1 + lam + lam * lam) / (1 + lam);
  const ybar = (1 + 2 * lam) / (3 * (1 + lam));
  const xac = (mom / sum - xle(ybar)) / cbar;
  let etac = 0;
  strip.forEach((s, j) => { etac += (s * (j + 0.5)) / ns / ns; });
  etac /= area;
  return { CLa, strip: strip.map((s) => s / area), xac, etac, cr, chord, xle, nc, ns };
}
figure("fig-vlm", (host, v) => {
  const r = lattice(v.a, v.t, v.s, v.m);
  legend(host, [["Panel edges", C.axis], ["Bound legs at 1/4", C.primary], ["Control points at 3/4", C.amber]]);
  const w0 = Math.max(220, host.clientWidth);
  const xMax = Math.max(r.chord(0), r.xle(1) + r.chord(1)), xMin = Math.min(0, r.xle(1));
  const maxH = 300;
  const s = Math.min((w0 - 20) / 2, (maxH - 24) / (xMax - xMin), 380);
  const H = (xMax - xMin) * s + 24;
  const { svg, width } = canvas(host, H, "Vortex lattice layout in plan view");
  const X = (y) => width / 2 + y * s, Y = (x) => 12 + (x - xMin) * s;
  const edge = (y, f) => r.xle(y) + f * r.chord(y);
  for (const side of [1, -1]) {
    for (let i = 0; i <= r.nc; i++) line(svg, X(0), Y(edge(0, i / r.nc)), X(side), Y(edge(1, i / r.nc)), C.axis, 1);
    for (let j = 0; j <= r.ns; j += 1) {
      const y = j / r.ns;
      line(svg, X(side * y), Y(edge(y, 0)), X(side * y), Y(edge(y, 1)), C.axis, 0.8);
    }
    for (let i = 0; i < r.nc; i++) {
      line(svg, X(0), Y(edge(0, (i + 0.25) / r.nc)), X(side), Y(edge(1, (i + 0.25) / r.nc)), C.primary, 1.5);
      for (let j = 0; j < r.ns; j++) {
        const y = (j + 0.5) / r.ns;
        el("circle", { cx: X(side * y), cy: Y(edge(y, (i + 0.75) / r.nc)), r: w0 < 420 ? 1 : 1.8, fill: C.amber }, svg);
      }
    }
  }
  legend(host, [["Vortex lattice load", C.primary], ["Ellipse, equal area", C.amber, true]]);
  const top = Math.max(1.6, Math.ceil(Math.max(...r.strip) / 0.4) * 0.4);
  const a = plot(host, { x: [0, 1], y: [0, top], xlabel: "semispan station η", ylabel: "load / mean", xticks: range(0, 1, 0.2), yticks: range(0, top, 0.4), height: 250, title: "Span load from the vortex lattice", yfmt: (y) => fx(y, 1) });
  a.curve(r.strip.map((c, j) => [(j + 0.5) / r.ns, c]));
  a.curve(sample(0, 1, 90, (e) => (4 / PI) * Math.sqrt(Math.max(0, 1 - e * e))), { stroke: C.amber, dash: "7 4" });
  const cr = 2 / (v.a * (1 + v.t));
  // mid-chord sweep from the quarter-chord sweep (semispan = 1)
  const midSweep = deg(Math.atan(Math.tan(rad(v.s)) - 0.25 * (2 * cr) * (1 - v.t)));
  return [
    ["Lift slope", `${fx(r.CLa, 3)} per rad`],
    ["N Eq. 2.13", `${fx(dat213(v.a, midSweep, v.m), 3)} per rad`],
    ["Aero. centre, MAC", fx(r.xac, 3)],
    ["Centre of lift η<sub>c</sub>", fx(r.etac, 3)],
    ["Unknowns", `${r.nc * r.ns}`]
  ];
});

/* ---------- Hess-Smith panel method (M 4.4) ---------- */
function panelPoints(m, p, t, n) {
  const half = n / 2, up = [], lo = [];
  for (let i = 0; i <= half; i++) {
    const x = (1 - Math.cos((PI * i) / half)) / 2;
    const [z, dz] = camber(x, m, p), th = Math.atan(dz), h = i === half ? 0 : yt(x, t);
    up.push([x - h * Math.sin(th), z + h * Math.cos(th)]);
    lo.push([x + h * Math.sin(th), z - h * Math.cos(th)]);
  }
  // trailing edge, along the lower surface to the nose, back along the upper
  return [...lo.reverse(), ...up.slice(1)];
}
function hessSmith(pts, alpha) {
  const N = pts.length - 1, P = [];
  for (let i = 0; i < N; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
    const l = Math.hypot(x2 - x1, y2 - y1);
    P.push({ x1, y1, x2, y2, l, c: (x2 - x1) / l, s: (y2 - y1) / l, xm: (x1 + x2) / 2, ym: (y1 + y2) / 2 });
  }
  // velocity at midpoint i from unit source (and unit vortex) on panel j, global axes
  const infl = P.map((a, i) => P.map((b, j) => {
    let us, vs;
    if (i === j) { us = 0; vs = 0.5; } // limit on the fluid side of the panel itself
    else {
      const dx = a.xm - b.x1, dy = a.ym - b.y1;
      const x = dx * b.c + dy * b.s, y = -dx * b.s + dy * b.c;
      us = Math.log(Math.hypot(x, y) / Math.hypot(x - b.l, y)) / (2 * PI);
      let beta = Math.atan2(y, x - b.l) - Math.atan2(y, x);
      if (beta > PI) beta -= 2 * PI;
      if (beta < -PI) beta += 2 * PI;
      vs = beta / (2 * PI);
    }
    const rot = (u, v) => [u * b.c - v * b.s, u * b.s + v * b.c];
    return { src: rot(us, vs), vor: rot(vs, -us) };
  }));
  const ca = Math.cos(alpha), sa = Math.sin(alpha);
  const A = [], rhs = [];
  P.forEach((a, i) => {
    const row = new Array(N + 1).fill(0);
    infl[i].forEach((q, j) => {
      row[j] = -q.src[0] * a.s + q.src[1] * a.c;
      row[N] += -q.vor[0] * a.s + q.vor[1] * a.c;
    });
    A.push(row);
    rhs.push(ca * a.s - sa * a.c);
  });
  // Kutta: V.t on the first panel = -(V.t) on the last
  const kut = new Array(N + 1).fill(0);
  let k = 0;
  for (const i of [0, N - 1]) {
    const a = P[i];
    infl[i].forEach((q, j) => {
      kut[j] += q.src[0] * a.c + q.src[1] * a.s;
      kut[N] += q.vor[0] * a.c + q.vor[1] * a.s;
    });
    k -= ca * a.c + sa * a.s;
  }
  A.push(kut);
  rhs.push(k);
  const sol = solve(A, rhs), gamma = sol[N];
  let fxs = 0, fys = 0, mom = 0;
  const cp = P.map((a, i) => {
    let u = ca, v = sa;
    infl[i].forEach((q, j) => {
      u += sol[j] * q.src[0] + gamma * q.vor[0];
      v += sol[j] * q.src[1] + gamma * q.vor[1];
    });
    const vt = u * a.c + v * a.s, c = 1 - vt * vt;
    // outward normal for this point ordering is (-s, c); force = -Cp n ds
    const dfx = c * a.s * a.l, dfy = -c * a.c * a.l;
    fxs += dfx;
    fys += dfy;
    mom += -((a.xm - 0.25) * dfy - a.ym * dfx); // nose-up positive
    return [a.xm, c];
  });
  return { cp, cl: fys * ca - fxs * sa, cd: fxs * ca + fys * sa, cm: mom, N };
}
figure("fig-panel", (host, v) => {
  const m = v.m / 100, p = v.p, t = v.t / 100, al = rad(v.a);
  const pts = panelPoints(m, p, t, v.n);
  const r = hessSmith(pts, al);
  const w0 = Math.max(220, host.clientWidth);
  const s = Math.min(760, w0 - 24);
  const H = 0.28 * s + 28;
  legend(host, [["Panels", C.text], ["Panel end points", C.primary], ["Control points", C.amber]]);
  const { svg, width } = canvas(host, H, "Airfoil divided into panels");
  const x0 = (width - s) / 2;
  const X = (x) => x0 + x * s, Y = (y) => H / 2 - y * s;
  path(svg, pts.map(([x, y]) => [X(x), Y(y)]), { stroke: C.text, width: 1.25, fill: "rgba(148,163,184,0.08)", close: true });
  const show = w0 > 520 || v.n <= 60;
  for (let i = 0; i < pts.length - 1; i++) {
    if (show) el("circle", { cx: X(pts[i][0]), cy: Y(pts[i][1]), r: 1.8, fill: C.primary }, svg);
    if (show) el("circle", { cx: X((pts[i][0] + pts[i + 1][0]) / 2), cy: Y((pts[i][1] + pts[i + 1][1]) / 2), r: 1.3, fill: C.amber }, svg);
  }
  const half = r.N / 2;
  const lower = r.cp.slice(0, half), upper = r.cp.slice(half);
  const minCp = Math.min(...r.cp.map((q) => q[1]));
  const step = minCp < -6 ? 2 : minCp < -2.5 ? 1 : 0.5;
  const lo = Math.min(-1, Math.floor(minCp / step) * step);
  legend(host, [["Upper surface Cp", C.primary], ["Lower surface Cp", C.blue]]);
  // plot -Cp so that suction points upward
  const a = plot(host, { x: [0, 1], y: [-1, -lo], xlabel: "x/c", ylabel: "−Cp", xticks: range(0, 1, 0.2), yticks: range(-1, -lo, step), height: 320, title: "Pressure coefficient from the panel method", yfmt: (y) => fx(y, 1) });
  line(a.svg, a.sx(0), a.sy(0), a.sx(1), a.sy(0), C.axis, 1, "4 4");
  a.curve(upper.map(([x, c]) => [x, -c]), { width: 2 });
  a.curve(lower.map(([x, c]) => [x, -c]), { stroke: C.blue, width: 2 });
  const th = thin(m, p);
  return [
    ["Lift c<sub>l</sub>", fx(r.cl, 3)],
    ["Thin airfoil c<sub>l</sub>", fx(2 * PI * (al - th.a0l), 3)],
    ["Moment about c/4", fx(r.cm, 4)],
    ["Drag residue, counts", fx(r.cd * 1e4, 1)],
    ["Lowest C<sub>p</sub>", fx(minCp, 2)],
    ["Unknowns", `${r.N + 1}`]
  ];
});

/* ---------- flat plate boundary layer (N 2.3, L Ch. 2) ---------- */
figure("fig-bl", (host, v) => {
  const Re = 780 * v.c * v.v; // chord in inches, speed in mph
  const xt = Math.min(1, 5e5 / Re);
  const lam = (xc) => (xc > 0 ? (5.2 * xc * v.c) / Math.sqrt(Re * xc) : 0);
  const tur = (xc) => (xc > 0 ? (0.37 * xc * v.c) / (Re * xc) ** 0.2 : 0);
  const dAt = (xc) => (xc <= xt ? lam(xc) : tur(xc));
  const top = Math.max(dAt(1), lam(xt)) * 1.15;
  const niceStep = [0.02, 0.05, 0.1, 0.2, 0.5, 1].find((s) => top / s <= 6) ?? 2;
  const yMax = Math.ceil(top / niceStep) * niceStep;
  legend(host, [["Laminar", C.primary], ["Turbulent", C.amber]]);
  const a = plot(host, { x: [0, 1], y: [0, yMax], xlabel: "x / chord", ylabel: "δ, in", xticks: range(0, 1, 0.2), yticks: range(0, yMax, niceStep), height: 300, title: "Flat plate boundary layer thickness", yfmt: (y) => fx(y, 2) });
  a.curve(sample(0, xt, 120, lam));
  if (xt < 1) {
    a.curve(sample(xt, 1, 120, tur), { stroke: C.amber });
    line(a.g, a.sx(xt), a.sy(0), a.sx(xt), a.sy(yMax), C.red, 1.25, "5 4");
    const right = xt < 0.6;
    label(a.svg, a.sx(xt) + (right ? 6 : -6), a.sy(yMax) + 16, "transition", { fill: C.red, size: 12, anchor: right ? "start" : "end" });
  }
  const cfL = 1.328 / Math.sqrt(Re), cfT = 0.455 / Math.log10(Re) ** 2.58;
  return [
    ["Reynolds number", Math.round(Re).toLocaleString("en-US")],
    ["Transition, x/chord", Re > 5e5 ? fx(xt, 3) : "none on the plate"],
    ["δ at the end, in", fx(dAt(1), 3)],
    ["C<sub>F</sub> if all laminar", fx(cfL, 5)],
    ["C<sub>F</sub> if all turbulent", fx(cfT, 5)]
  ];
});

/* ---------- drag prediction workshop (AIAA 2002-0841 Table 3) ---------- */
figure("fig-dpw", (host) => {
  const data = [["Experiment", 286.5, C.text], ["CFD average", 303.7, C.primary], ["CFD minimum", 225.7, C.blue], ["CFD maximum", 499.8, C.amber]];
  const w0 = Math.max(220, host.clientWidth);
  const row = 46, H = data.length * row + 22;
  const { svg, width } = canvas(host, H, "Measured and computed drag counts");
  const scale = (width - 56) / 500;
  data.forEach(([name, val, col], i) => {
    const y = i * row;
    label(svg, 0, y + 14, name, { fill: C.text, size: 12 });
    el("rect", { x: 0, y: y + 20, width: val * scale, height: 16, rx: 3, fill: col }, svg);
    label(svg, val * scale + 6, y + 33, fx(val, 1), { fill: C.ink, size: 12 });
  });
  label(svg, 0, H - 4, "drag counts, bars start at zero", { size: 11 });
});

/* ---------- finite difference error (function of S 10.1) ---------- */
figure("fig-fd", (host, v) => {
  const q = 100, x0 = 5, x1 = 0.1;
  const L = (x) => q * x * x * 2 * PI * x1;
  const exact = 4 * PI * q * x0 * x1;
  const err = (h, central) => {
    const d = central ? (L(x0 + h) - L(x0 - h)) / (2 * h) : (L(x0 + h) - L(x0)) / h;
    return Math.log10(Math.max(Math.abs(d - exact) / exact, 1e-17));
  };
  legend(host, [["One-sided", C.primary], ["Central", C.blue], ["h / (2 x0), predicted", C.amber, true]]);
  const a = plot(host, { x: [-13, -1], y: [-18, 0], xlabel: "log10 of step h, ft", ylabel: "log10 error", xticks: range(-13, -1, 2), yticks: range(-18, 0, 3), height: 330, title: "Finite difference error against step size" });
  const es = range(-13, -1, 0.1);
  a.curve(es.map((e) => [e, err(10 ** e, false)]), { width: 2 });
  a.curve(es.map((e) => [e, err(10 ** e, true)]), { stroke: C.blue, width: 1.5 });
  a.curve(es.map((e) => [e, Math.log10(10 ** e / (2 * x0))]), { stroke: C.amber, dash: "6 4", width: 1.5 });
  const h = 10 ** v.e;
  a.dot(v.e, err(h, false), C.primary);
  a.dot(v.e, err(h, true), C.blue);
  const show = (e) => (e <= -16.9 ? "zero to machine precision" : (10 ** e).toExponential(1));
  return [
    ["Step h, ft", h.toExponential(1)],
    ["Exact derivative", fx(exact, 3)],
    ["One-sided relative error", show(err(h, false))],
    ["Central relative error", show(err(h, true))]
  ];
});

export { liftingLine, loadShape, lattice, hessSmith, panelPoints, thin };
