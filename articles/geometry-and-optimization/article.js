// Interactive figures for the geometry and optimization note. Plain SVG.
import { C, rad, deg, fx, el, label, line, path, canvas, legend, plot, range, sample, figure, contour } from "../../assets/series.js";

const binom = (n, r) => { let v = 1; for (let i = 1; i <= r; i++) v = (v * (n - r + i)) / i; return v; };
const bern = (n, i, u) => binom(n, i) * u ** i * (1 - u) ** (n - i);
const lin = (n) => Array.from({ length: n + 1 }, (_, i) => i / n);
const dot = (svg, x, y, fill, r = 4) => el("circle", { cx: x, cy: y, r, fill, stroke: "#000", "stroke-width": 1.5 }, svg);

// Equal-scale drawing area: maps a data box into the host width.
function equal(host, [x0, x1], [y0, y1], maxHeight, title) {
  const w = Math.max(220, host.clientWidth);
  const s = Math.min((w - 16) / (x1 - x0), (maxHeight - 16) / (y1 - y0));
  const height = Math.ceil(s * (y1 - y0) + 16);
  const { svg, width } = canvas(host, height, title);
  const left = (width - s * (x1 - x0)) / 2;
  const X = (x) => left + (x - x0) * s, Y = (y) => height - 8 - (y - y0) * s;
  return { svg, width, height, X, Y, pts: (list) => list.map((p) => [X(p[0]), Y(p[1])]) };
}

/* ---------- 2. two-lobe fuselage section ---------- */
const lobes = figure("fig-lobes", (host, v) => {
  const pax = (Z) => { const a = Z - (1 - 2 * v.Rp); return a > 0 && Z < 1 ? Math.sqrt(a) * Math.sqrt(1 - Z) : 0; };
  const car = (Z) => { const b = 2 * v.Rc - Z; return Z > 0 && b > 0 ? v.C * Z ** v.N1 * Math.sqrt(b) : 0; };
  const zs = Array.from({ length: 401 }, (_, i) => (1 - Math.cos((Math.PI * i) / 400)) / 2);
  const env = zs.map((Z) => [Math.max(pax(Z), car(Z)), Z]);
  const wide = env.reduce((a, b) => (b[0] > a[0] ? b : a));
  let area = 0;
  for (let i = 1; i < env.length; i++) area += (env[i][0] + env[i - 1][0]) * (env[i][1] - env[i - 1][1]);
  legend(host, [["Outline", C.primary], ["Passenger lobe", C.blue, true], ["Cargo lobe", C.amber, true]]);
  const half = Math.max(0.55, wide[0] * 1.05);
  const g = equal(host, [-half, half], [-0.02, 1.02], 340, "Fuselage half sections mirrored about the vertical axis");
  line(g.svg, g.X(0), g.Y(0), g.X(0), g.Y(1), C.grid, 1, "4 4");
  for (const side of [1, -1]) {
    path(g.svg, g.pts(zs.filter((Z) => pax(Z) > 0).map((Z) => [side * pax(Z), Z])), { stroke: C.blue, width: 1.5, dash: "5 4" });
    path(g.svg, g.pts(zs.filter((Z) => car(Z) > 0).map((Z) => [side * car(Z), Z])), { stroke: C.amber, width: 1.5, dash: "5 4" });
    path(g.svg, g.pts(env.map((p) => [side * p[0], p[1]])), { width: 2.5 });
  }
  return [["Width over height", fx(2 * wide[0], 3)], ["Widest at Z", fx(wide[1], 3)], ["Area over height²", fx(area, 3)]];
});
if (lobes) {
  const presets = { fairing: [0.411, 0.4, 0.12, 0.65], bubble: [0.47, 0.46, 0.5, 1], circle: [0.5, 0.5, 0.5, 1] };
  for (const b of lobes.root.querySelectorAll("[data-preset]")) b.addEventListener("click", () => {
    presets[b.dataset.preset].forEach((val, i) => { lobes.inputs[i].value = val; });
    lobes.render();
  });
}

/* ---------- 3. Bezier against B-spline ---------- */
const base = lin(9).map((x, i) => [x, [0, 0.25, 0.45, 0.3, 0.1, 0.2, 0.5, 0.55, 0.3, 0][i]]);
const bezier = (P) => lin(240).map((u) => [0, 1].map((k) => P.reduce((s, p, i) => s + p[k] * bern(P.length - 1, i, u), 0)));
const bsw = (t) => [(1 - t) ** 3, 3 * t ** 3 - 6 * t ** 2 + 4, -3 * t ** 3 + 3 * t ** 2 + 3 * t + 1, t ** 3].map((w) => w / 6);
function bspline(P) {
  const out = [];
  for (let s = 0; s + 3 < P.length; s++) for (const t of lin(40)) {
    const w = bsw(t);
    out.push([0, 1].map((k) => w.reduce((a, wj, j) => a + wj * P[s + j][k], 0)));
  }
  return out;
}
figure("fig-curves", (host, v) => {
  const m = v.i - 1;
  const moved = base.map((p, i) => (i === m ? [p[0], p[1] + v.d] : p));
  legend(host, [["Before", C.muted], ["Bezier after", C.blue], ["B-spline after", C.primary], ["Control polygon", C.amber, true]]);
  for (const [name, fn, color] of [["Bezier, degree 9", bezier, C.blue], ["Uniform cubic B-spline", bspline, C.primary]]) {
    const p = plot(host, { x: [-0.04, 1.04], y: [-0.5, 1.1], xticks: [0, 0.25, 0.5, 0.75, 1], yticks: [-0.4, 0, 0.4, 0.8], xlabel: name, ylabel: "y", height: 250, title: `${name} before and after moving one control point` });
    p.curve(moved, { stroke: C.amber, width: 1, dash: "4 4" });
    p.curve(fn(base), { stroke: C.muted, width: 1.5 });
    p.curve(fn(moved), { stroke: color });
    moved.forEach((q, i) => p.dot(q[0], q[1], i === m ? C.red : C.amber, i === m ? 6 : 3.5));
  }
  const first = Math.max(0, m - 3), last = Math.min(6, m);
  const bez = Math.max(...lin(400).map((u) => bern(9, m, u)));
  const bs = Math.max(...Array.from({ length: last - first + 1 }, (_, n) => Math.max(...lin(100).map((t) => bsw(t)[m - (first + n)]))));
  return [["Bezier parameter range moved", "all"], ["B-spline segments moved", `${last - first + 1} of 7`], ["Largest Bezier shift", fx(Math.abs(v.d) * bez, 3)], ["Largest B-spline shift", fx(Math.abs(v.d) * bs, 3)]];
});

/* ---------- 4. free-form deformation ---------- */
figure("fig-ffd", (host, v) => {
  const P = lin(3).map((x, i) => lin(3).map((y, j) => (i === v.i && j === v.j ? [x + v.dx, y + v.dy] : [x, y])));
  const X = (u, t) => {
    let a = 0, b = 0;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const w = bern(3, i, u) * bern(3, j, t); a += w * P[i][j][0]; b += w * P[i][j][1]; }
    return [a, b];
  };
  legend(host, [["Undeformed", C.muted, true], ["Deformed grid", C.axis], ["Deformed circle", C.primary], ["Control points", C.amber]]);
  const g = equal(host, [-0.45, 1.45], [-0.45, 1.45], 480, "Free-form deformation of a circle inside a four by four control grid");
  for (const k of lin(8)) {
    path(g.svg, g.pts(lin(40).map((t) => X(k, t))), { stroke: C.axis, width: 1 });
    path(g.svg, g.pts(lin(40).map((u) => X(u, k))), { stroke: C.axis, width: 1 });
  }
  const circle = lin(120).map((a) => [0.5 + 0.35 * Math.cos(2 * Math.PI * a), 0.5 + 0.35 * Math.sin(2 * Math.PI * a)]);
  path(g.svg, g.pts(circle), { stroke: C.muted, width: 1.5, dash: "4 4" });
  let far = 0;
  const bent = circle.map((p) => { const q = X(p[0], p[1]); far = Math.max(far, Math.hypot(q[0] - p[0], q[1] - p[1])); return q; });
  path(g.svg, g.pts(bent), { width: 2.5 });
  P.forEach((col, i) => col.forEach((p, j) => dot(g.svg, g.X(p[0]), g.Y(p[1]), i === v.i && j === v.j ? C.red : C.amber, i === v.i && j === v.j ? 6 : 3.5)));
  let jac = Infinity;
  const h = 1e-5;
  for (const u of lin(30)) for (const t of lin(30)) {
    const a = X(u, t), b = X(u + h, t), c = X(u, t + h);
    jac = Math.min(jac, ((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / (h * h));
  }
  return [["Weight of point at centre", fx(bern(3, v.i, 0.5) * bern(3, v.j, 0.5), 3)], ["Largest circle shift", fx(far, 3)], ["Smallest area ratio", fx(jac, 2)], ["Grid folds over?", jac <= 0 ? "yes" : "no"]];
});

/* ---------- 5. Ferguson airfoil ---------- */
const thick4 = (x, t) => t * (1.4845 * Math.sqrt(x) - 0.63 * x - 1.758 * x * x + 1.4215 * x ** 3 - 0.5075 * x ** 4);
function naca(x, m, p, t) {
  const fwd = x <= p;
  const z = fwd ? (m / (p * p)) * (2 * p * x - x * x) : (m / (1 - p) ** 2) * (1 - 2 * p + 2 * p * x - x * x);
  const a = Math.atan(fwd ? (m / (p * p)) * (2 * p - 2 * x) : (m / (1 - p) ** 2) * (2 * p - 2 * x));
  const y = thick4(x, t);
  return { u: [x - y * Math.sin(a), z + y * Math.cos(a)], l: [x + y * Math.sin(a), z - y * Math.cos(a)] };
}
const hermite = (u, A, B, TA, TB) => [0, 1].map((k) => A[k] * (1 - 3 * u * u + 2 * u ** 3) + B[k] * (3 * u * u - 2 * u ** 3) + TA[k] * (u - 2 * u * u + u ** 3) + TB[k] * (u ** 3 - u * u));
function zAt(curve, x) {
  for (let i = 1; i < curve.length; i++) {
    const a = curve[i - 1], b = curve[i];
    if (a[0] <= x && b[0] >= x && b[0] > a[0]) return a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
  }
  return NaN;
}
figure("fig-ferguson", (host, v) => {
  const au = -rad(v.ac + v.ab), al = -rad(v.ac);
  const up = lin(200).map((u) => hermite(u, [0, 0], [1, 0], [0, v.au], [v.bu * Math.cos(au), v.bu * Math.sin(au)]));
  const lo = lin(200).map((u) => hermite(u, [0, 0], [1, 0], [0, -v.al], [v.bl * Math.cos(al), v.bl * Math.sin(al)]));
  const ref = lin(200).map((s) => naca((1 - Math.cos(Math.PI * s)) / 2, 0.05, 0.4, 0.1));
  const zs = [...up, ...lo].map((p) => p[1]);
  const all = [...up, ...lo].map((p) => p[0]);
  legend(host, [["Upper surface", C.primary], ["Lower surface", C.blue], ["NACA 5410", C.muted, true]]);
  const g = equal(host, [Math.min(-0.03, ...all), Math.max(1.03, ...all)], [Math.min(-0.1, ...zs) - 0.01, Math.max(0.14, ...zs) + 0.01], 320, "Ferguson airfoil compared with NACA 5410");
  line(g.svg, g.X(0), g.Y(0), g.X(1), g.Y(0), C.grid, 1, "4 4");
  path(g.svg, g.pts(ref.map((q) => q.u)), { stroke: C.muted, width: 1.5, dash: "4 4" });
  path(g.svg, g.pts(ref.map((q) => q.l)), { stroke: C.muted, width: 1.5, dash: "4 4" });
  path(g.svg, g.pts(up), {});
  path(g.svg, g.pts(lo), { stroke: C.blue });
  let tmax = 0, cross = false;
  for (let i = 1; i < 100; i++) {
    const d = zAt(up, i / 100) - zAt(lo, i / 100);
    if (Number.isFinite(d)) { tmax = Math.max(tmax, d); if (d < 0) cross = true; }
  }
  const den = 3 - v.bu * Math.cos(au);
  return [["Largest thickness", `${fx(100 * tmax, 1)}%`], ["Upper nose radius", den > 0.02 ? fx((v.au * v.au) / (2 * den), 4) : "unbounded"], ["Surfaces cross?", cross ? "yes" : "no"]];
});

/* ---------- 6. CST least-squares fit ---------- */
function solve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) {
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  const x = Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) x[r] = (M[r][n] - M[r].slice(r + 1, n).reduce((s, a, k) => s + a * x[r + 1 + k], 0)) / M[r][r];
  return x;
}
figure("fig-cst", (host, v) => {
  const m = v.m / 100, t = v.t / 100;
  const target = [];
  for (let i = 1; i <= 80; i++) {
    const q = naca((1 - Math.cos((Math.PI * i) / 80)) / 2, m, v.p, t).u;
    if (q[0] > 0 && q[0] <= 1) target.push(q);
  }
  const n = v.n;
  const row = (x) => [...Array.from({ length: n + 1 }, (_, r) => Math.sqrt(x) * (1 - x) * bern(n, r, x)), x * Math.sqrt(Math.max(0, 1 - x)) * (1 - x) ** n];
  const end = target[target.length - 1];
  const zte = end[1] / end[0];
  const B = target.map((p) => row(p[0])), z = target.map((p) => p[1] - p[0] * zte);
  const cols = n + 2;
  const A = Array.from({ length: cols }, (_, i) => Array.from({ length: cols }, (_, j) => B.reduce((s, r) => s + r[i] * r[j], 0)));
  const rhs = Array.from({ length: cols }, (_, i) => B.reduce((s, r, k) => s + r[i] * z[k], 0));
  const coef = solve(A, rhs);
  const fit = (x) => row(x).reduce((s, a, i) => s + a * coef[i], 0) + x * zte;
  const err = target.map((p) => [p[0], (fit(p[0]) - p[1]) * 1e4]);
  const used = err.filter((e) => e[0] >= 0.02).map((e) => e[1]);
  const emax = Math.max(...used.map(Math.abs));
  const rms = Math.sqrt(used.reduce((s, e) => s + e * e, 0) / used.length);
  legend(host, [["Target", C.muted], ["CST fit", C.primary, true], ["Error", C.amber]]);
  const a = plot(host, { x: [0, 1], y: [0, 0.18], xticks: range(0, 1, 0.25), yticks: [0, 0.06, 0.12, 0.18], xlabel: "x / c", ylabel: "z / c", height: 230, title: "Upper surface target and CST fit" });
  a.curve(target, { stroke: C.muted, width: 4 });
  a.curve(sample(0, 1, 200, fit), { stroke: C.primary, width: 2, dash: "6 4" });
  const lim = [1, 2, 5, 10, 20, 50, 100, 200, 500].find((l) => l >= emax * 1.15) ?? 1000;
  const b = plot(host, { x: [0, 1], y: [-lim, lim], xticks: range(0, 1, 0.25), yticks: [-lim, -lim / 2, 0, lim / 2, lim], xlabel: "x / c", ylabel: "Error, 1e-4 c", height: 240, title: "Fit error along the chord" });
  b.curve([[0, 0], [1, 0]], { stroke: C.axis, width: 1 });
  b.curve(err, { stroke: C.amber, width: 2 });
  return [["Coefficients solved", String(cols)], ["Largest error, x ≥ 0.02", `${fx(emax, 2)}e-4 c`], ["RMS error, x ≥ 0.02", `${fx(rms, 2)}e-4 c`], ["Nose radius v0²/2", fx((coef[0] * coef[0]) / 2, 4)]];
});

/* ---------- 7. winglet dihedral law (static) ---------- */
figure("fig-winglet", (host) => {
  const cases = [["Start 0.75, addition 75°", 0.75, 75, C.primary], ["Start 0.60, addition 75°", 0.6, 75, C.blue], ["Start 0.75, addition 40°", 0.75, 40, C.amber]];
  legend(host, cases.map((c) => [c[0], c[3]]));
  const g = equal(host, [-0.02, 1.02], [-0.04, 0.36], 330, "Front view of three winglet shapes");
  line(g.svg, g.X(0), g.Y(0), g.X(1), g.Y(0), C.grid, 1, "4 4");
  for (const [, s, tip, color] of cases) {
    let y = 0, z = 0;
    const pts = [[0, 0]];
    const N = 400;
    for (let i = 0; i < N; i++) {
      const e = (i + 0.5) / N;
      const G = rad(6 + (e > s ? (tip * (e - s)) / (1 - s) : 0));
      y += Math.cos(G) / N;
      z += Math.sin(G) / N;
      pts.push([y, z]);
    }
    path(g.svg, g.pts(pts), { stroke: color });
  }
});

/* ---------- 8. constrained optimum (static) ---------- */
figure("fig-constraint", (host) => {
  const F = (x, y) => (x - 0.35) ** 2 + 2 * (y - 0.3) ** 2;
  legend(host, [["Objective contours", C.blue], ["Constraint boundary", C.amber], ["Contour through C", C.primary]]);
  const g = equal(host, [0, 1.2], [0, 1.2], 380, "Objective contours and a constraint boundary");
  path(g.svg, g.pts([[0, 0], [1.2, 0], [0, 1.2]]), { stroke: "none", fill: "rgba(245,158,11,0.10)", width: 0, close: true });
  const grid = lin(90).map((s) => s * 1.2);
  const draw = (lev, color, w) => contour(F, grid, grid, lev).forEach(([a, b]) => line(g.svg, g.X(a[0]), g.Y(a[1]), g.X(b[0]), g.Y(b[1]), color, w));
  [0.03, 0.09, 0.4, 0.65, 1].forEach((l) => draw(l, C.blue, 1));
  const cx = 0.35 + (2 * 0.55) / 3, cy = 0.3 + 0.55 / 3;
  draw(F(cx, cy), C.primary, 2);
  line(g.svg, g.X(0), g.Y(1.2), g.X(1.2), g.Y(0), C.amber, 2.5);
  dot(g.svg, g.X(0.35), g.Y(0.3), C.red, 5);
  dot(g.svg, g.X(cx), g.Y(cy), C.primary, 5);
  label(g.svg, g.X(0.35), g.Y(0.3) + 20, "O", { anchor: "middle", fill: C.ink, size: 14 });
  label(g.svg, g.X(cx) + 10, g.Y(cy) - 8, "C", { fill: C.ink, size: 14 });
  label(g.svg, g.X(0.04), g.Y(0.06), "infeasible", { fill: C.amber });
  label(g.svg, g.X(1.17), g.Y(1.12), "feasible", { anchor: "end", fill: C.text });
});

/* ---------- 9. KS envelope and penalty ---------- */
figure("fig-ks", (host, v) => {
  const ks = (x) => { const m = Math.max(x, 1 - x); return m + Math.log(Math.exp(v.rho * (x - m)) + Math.exp(v.rho * (1 - x - m))) / v.rho; };
  const pen = (x) => x + v.R * Math.max(0, 0.5 - x) ** 2;
  legend(host, [["The two functions", C.muted, true], ["KS envelope", C.primary], ["Penalized objective", C.blue], ["Exact answer", C.amber, true]]);
  const a = plot(host, { x: [0, 1], y: [0, 1.2], xticks: range(0, 1, 0.25), yticks: [0, 0.4, 0.8, 1.2], xlabel: "design variable x", ylabel: "value", height: 250, title: "KS envelope of two functions" });
  a.curve([[0, 0], [1, 1]], { stroke: C.muted, width: 1.5, dash: "5 4" });
  a.curve([[0, 1], [1, 0]], { stroke: C.muted, width: 1.5, dash: "5 4" });
  a.curve(sample(0, 1, 200, ks));
  const b = plot(host, { x: [0, 1], y: [0, 1.2], xticks: range(0, 1, 0.25), yticks: [0, 0.4, 0.8, 1.2], xlabel: "design variable x", ylabel: "x + penalty", height: 250, title: "Exterior penalty function" });
  b.curve([[0.5, 0], [0.5, 1.2]], { stroke: C.amber, width: 1.5, dash: "5 4" });
  b.curve(sample(0, 1, 200, pen), { stroke: C.blue });
  const xs = Math.max(0, 0.5 - 1 / (2 * v.R));
  b.dot(xs, pen(xs), C.blue);
  return [["KS above true max at 0.5", fx(Math.log(2) / v.rho, 4)], ["Penalty minimum x", fx(xs, 4)], ["Constraint violation", fx(0.5 - xs, 4)]];
});

/* ---------- 11. Kriging and expected improvement ---------- */
function cholesky(A) {
  const n = A.length, L = A.map(() => Array(n).fill(0));
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
    let s = A[i][j];
    for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k];
    if (i === j) { if (!(s > 0)) return null; L[i][i] = Math.sqrt(s); } else L[i][j] = s / L[j][j];
  }
  return L;
}
function cholSolve(L, b) {
  const n = b.length, y = Array(n), x = Array(n);
  for (let i = 0; i < n; i++) { let s = b[i]; for (let k = 0; k < i; k++) s -= L[i][k] * y[k]; y[i] = s / L[i][i]; }
  for (let i = n - 1; i >= 0; i--) { let s = y[i]; for (let k = i + 1; k < n; k++) s -= L[k][i] * x[k]; x[i] = s / L[i][i]; }
  return x;
}
const sum = (a) => a.reduce((s, q) => s + q, 0);
const dotp = (a, b) => a.reduce((s, q, i) => s + q * b[i], 0);
function fitKriging(xs, ys) {
  let best = null;
  const n = xs.length, one = Array(n).fill(1);
  for (let k = 0; k <= 100; k++) {
    const th = 10 ** (-0.5 + (3 * k) / 100);
    const R = xs.map((a, i) => xs.map((b, j) => Math.exp(-th * (a - b) ** 2) + (i === j ? 1e-8 : 0)));
    const L = cholesky(R);
    if (!L) continue;
    const Ri1 = cholSolve(L, one), Riy = cholSolve(L, ys);
    const mu = sum(Riy) / sum(Ri1);
    const e = ys.map((y) => y - mu);
    const Rie = cholSolve(L, e);
    const s2 = Math.max(dotp(e, Rie) / n, 1e-12);
    const lnL = -(n / 2) * Math.log(s2) - sum(L.map((r, i) => Math.log(r[i])));
    if (!best || lnL > best.lnL) best = { th, L, mu, s2, Rie, Ri1, lnL };
  }
  best.at = (x) => {
    const r = xs.map((a) => Math.exp(-best.th * (a - x) ** 2));
    const Rir = cholSolve(best.L, r);
    const y = best.mu + dotp(r, best.Rie);
    const mse = best.s2 * (1 - dotp(r, Rir) + (1 - sum(Rir)) ** 2 / sum(best.Ri1));
    return [y, Math.sqrt(Math.max(0, mse))];
  };
  return best;
}
const pdf = (z) => Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI);
function cdf(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const tail = pdf(z) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z > 0 ? 1 - tail : tail;
}
const truth = (x) => (6 * x - 2) ** 2 * Math.sin(12 * x - 4);
figure("fig-ego", (host, v) => {
  const xs = lin(v.n0 - 1), ys = xs.map(truth);
  const grid = lin(500);
  let model, pred, ei, fmin, next, added = 0;
  const update = () => {
    model = fitKriging(xs, ys);
    pred = grid.map((x) => model.at(x));
    fmin = Math.min(...ys);
    ei = pred.map(([y, s], i) => {
      if (s < 1e-6 || xs.some((a) => Math.abs(a - grid[i]) < 0.004)) return 0;
      const u = (fmin - y) / s;
      return Math.max(0, (fmin - y) * cdf(u) + s * pdf(u));
    });
    next = ei.indexOf(Math.max(...ei));
  };
  update();
  while (added < v.it && ei[next] > 1e-6) {
    xs.push(grid[next]);
    ys.push(truth(grid[next]));
    added++;
    update();
  }
  legend(host, [["Hidden function", C.muted, true], ["Kriging prediction", C.primary], ["One standard error", C.blue], ["Expected improvement", C.amber]]);
  const a = plot(host, { x: [0, 1], y: [-10, 20], xticks: range(0, 1, 0.25), yticks: [-10, 0, 10, 20], xlabel: "design variable x", ylabel: "objective", height: 300, title: "Samples, Kriging prediction and standard error" });
  const hi = grid.map((x, i) => [a.sx(x), a.sy(pred[i][0] + pred[i][1])]);
  const lo = grid.map((x, i) => [a.sx(x), a.sy(pred[i][0] - pred[i][1])]).reverse();
  path(a.g, [...hi, ...lo], { stroke: "none", fill: "rgba(96,165,250,0.25)", width: 0, close: true });
  a.curve(sample(0, 1, 300, truth), { stroke: C.muted, width: 1.5, dash: "5 4" });
  a.curve(grid.map((x, i) => [x, pred[i][0]]));
  xs.forEach((x, i) => a.dot(x, ys[i], i < v.n0 ? C.ink : C.amber));
  const top = Math.max(ei[next], 1e-9);
  const b = plot(host, { x: [0, 1], y: [0, 1.1], xticks: range(0, 1, 0.25), yticks: [0, 0.5, 1], xlabel: "design variable x", ylabel: "EI / max", height: 190, title: "Expected improvement" });
  b.curve(grid.map((x, i) => [x, ei[i] / top]), { stroke: C.amber });
  if (ei[next] > 1e-6) b.curve([[grid[next], 0], [grid[next], 1.1]], { stroke: C.amber, width: 1, dash: "3 3" });
  return [
    ["Evaluations used", String(xs.length)],
    ["Best value found", fx(fmin, 3)],
    ["Largest EI", ei[next] < 1e-9 ? "about 0" : ei[next] < 0.001 ? ei[next].toExponential(1) : fx(ei[next], 3)],
    ["Next sample x", ei[next] > 1e-6 ? fx(grid[next], 3) : "none"],
    ["Fitted θ", fx(model.th, 1)],
    ["True minimum", fx(Math.min(...grid.map(truth)), 3)]
  ];
});

/* ---------- 12. weighted sums on a front (static) ---------- */
figure("fig-pareto", (host) => {
  const f2 = (a) => 1 - a + 0.12 * Math.sin(2 * Math.PI * a);
  const pts = sample(0, 1, 100, f2);
  const hull = [];
  for (const p of pts) {
    while (hull.length > 1) {
      const a = hull[hull.length - 2], b = hull[hull.length - 1];
      if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) <= 0) hull.pop(); else break;
    }
    hull.push(p);
  }
  const on = new Set(hull);
  legend(host, [["Reachable by weights", C.primary], ["Hidden from weights", C.amber], ["Convex hull", C.muted, true]]);
  const p = plot(host, { x: [0, 1.1], y: [0, 1.1], xticks: [0, 0.25, 0.5, 0.75, 1], yticks: [0, 0.25, 0.5, 0.75, 1], xlabel: "objective 1, minimize", ylabel: "objective 2, minimize", height: 340, title: "A front with a hollow region" });
  p.curve(hull, { stroke: C.muted, width: 1.5, dash: "5 4" });
  pts.forEach((q) => el("circle", { cx: p.sx(q[0]), cy: p.sy(q[1]), r: 2.5, fill: on.has(q) ? C.primary : C.amber }, p.g));
});
