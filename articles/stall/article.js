// Interactive figures for the stall note.
import { C, rad, deg, fx, el, label, line, path, arrow, canvas, legend, plot, range, sample, figure } from "../../assets/series.js";

const KT = 102.96 / 61; // ft/s per knot
const RHO0 = 0.002377; // slug/ft3, sea level
const G = 32.174; // ft/s2

/* ---------- small helpers ---------- */
const axes = (host, height, title, xlabel, ylabel) => {
  const { svg, width } = canvas(host, height, title);
  const m = { l: 34, r: 14, t: 14, b: 34 };
  const X = (v) => m.l + v * (width - m.l - m.r);
  const Y = (v) => height - m.b - v * (height - m.t - m.b);
  arrow(svg, X(0), Y(0), X(1), Y(0), C.axis, 1.2);
  arrow(svg, X(0), Y(0), X(0), Y(1), C.axis, 1.2);
  label(svg, X(0.5), height - 10, xlabel, { anchor: "middle", fill: C.text, size: 12 });
  label(svg, 14, Y(0.5), ylabel, { anchor: "middle", fill: C.text, size: 12, rotate: -90 });
  return { svg, width, X, Y };
};
// Smooth curve through control points (Catmull-Rom), in unit coordinates.
const spline = (p, n = 16) => {
  const out = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
    }
  }
  out.push(p[p.length - 1]);
  return out;
};

/* ---------- Figure 2: stall types ---------- */
figure("fig-types", (host) => {
  legend(host, [["Trailing-edge", C.primary], ["Leading-edge", C.red], ["Thin-airfoil", C.amber, true]]);
  const { svg, X, Y } = axes(host, 280, "Qualitative lift curves for three stall types", "angle of attack (no scale)", "section lift (no scale)");
  const draw = (pts, stroke, dash) => path(svg, pts.map((p) => [X(p[0]), Y(p[1])]), { stroke, dash });
  draw(spline([[0, 0.04], [0.2, 0.3], [0.4, 0.55], [0.55, 0.69], [0.68, 0.74], [0.8, 0.71], [0.94, 0.62]]), C.primary);
  draw([...spline([[0, 0.04], [0.2, 0.31], [0.4, 0.58], [0.55, 0.77], [0.62, 0.84]]), [0.645, 0.56], ...spline([[0.645, 0.56], [0.75, 0.53], [0.94, 0.55]])], C.red);
  draw(spline([[0, 0.04], [0.18, 0.28], [0.3, 0.4], [0.45, 0.47], [0.62, 0.5], [0.78, 0.49], [0.94, 0.47]]), C.amber, "6 5");
});

/* ---------- Figure 3: stall speed ---------- */
figure("fig-vstall", (host, v) => {
  const clmax = 0.9 * v.cl * Math.cos(rad(v.sw));
  const speed = (ws, cl) => Math.sqrt((2 * ws) / (RHO0 * cl)) / KT;
  legend(host, [["Your sweep", C.primary], ["Unswept, same section", C.muted, true], ["61 kt", C.amber, true]]);
  const p = plot(host, { x: [5, 60], y: [0, 180], xlabel: "wing loading, lb/ft²", ylabel: "stall speed, kt", xticks: range(10, 60, 10), yticks: range(0, 180, 30), height: 340, title: "Stall speed against wing loading" });
  p.curve(sample(5, 60, 80, (w) => speed(w, 0.9 * v.cl)), { stroke: C.muted, dash: "6 5", width: 1.8 });
  p.curve(sample(5, 60, 80, (w) => speed(w, clmax)));
  p.curve([[5, 61], [60, 61]], { stroke: C.amber, dash: "4 4", width: 1.5 });
  p.dot(v.ws, speed(v.ws, clmax), C.primary);
  const kt = speed(v.ws, clmax);
  const wsMax = 0.5 * RHO0 * (61 * KT) ** 2 * clmax;
  return [["Wing max lift coefficient", fx(clmax, 3)], ["Stall speed, ft/s", fx(kt * KT, 1)], ["Stall speed, kt", fx(kt, 1)], ["Wing loading for 61 kt, lb/ft²", fx(wsMax, 1)]];
});

/* ---------- Figure 4: lifting line ---------- */
function solve(M, r) {
  const n = r.length;
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
    [M[i], M[p]] = [M[p], M[i]];
    [r[i], r[p]] = [r[p], r[i]];
    for (let k = i + 1; k < n; k++) {
      const f = M[k][i] / M[i][i];
      for (let j = i; j < n; j++) M[k][j] -= f * M[i][j];
      r[k] -= f * r[i];
    }
  }
  const x = Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let s = r[i];
    for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j];
    x[i] = s / M[i][i];
  }
  return x;
}
// Returns eta -> { la: additional cl per unit CL, lb: basic cl } for linear twist (deg, tip).
function liftingLine(A, lam, twist) {
  const N = 48, m0 = 2 * Math.PI;
  const cb = (e) => (2 / (A * (1 + lam))) * (1 - (1 - lam) * Math.abs(e)); // c / b
  const system = (alpha) => {
    const M = [], r = [];
    for (let i = 1; i <= N; i++) {
      const th = (i * Math.PI) / (2 * N), e = Math.cos(th), mu = (cb(e) * m0) / 4;
      M.push(Array.from({ length: N }, (_, k) => Math.sin((2 * k + 1) * th) * (Math.sin(th) + (2 * k + 1) * mu)));
      r.push(mu * alpha(e) * Math.sin(th));
    }
    return solve(M, r);
  };
  const u = system(() => 1), t = system((e) => rad(twist) * Math.abs(e));
  const CLu = Math.PI * A * u[0], CLt = Math.PI * A * t[0];
  const cl = (co, e) => (4 / cb(e)) * co.reduce((s, a, k) => s + a * Math.sin((2 * k + 1) * Math.acos(e)), 0);
  return (e) => { const la = cl(u, e) / CLu; return { la, lb: cl(t, e) - la * CLt }; };
}
figure("fig-liftline", (host, v) => {
  const f = liftingLine(v.A, v.lam, v.tw);
  const limit = (e) => v.cr + (v.ct - v.cr) * e;
  const st = Array.from({ length: 200 }, (_, i) => ({ e: i / 200, ...f(i / 200) }));
  let CL = Infinity, at = 0;
  for (const s of st) {
    if (s.la <= 0) continue;
    const c = (limit(s.e) - s.lb) / s.la;
    if (c < CL) { CL = c; at = s.e; }
  }
  const local = (s) => s.la * CL + s.lb;
  const p07 = f(0.7);
  const margin = limit(0.7) - (p07.la * CL + p07.lb);
  legend(host, [["Local lift at first stall", C.primary], ["Section limit (assumed)", C.red, true], ["Basic part from twist", C.violet]]);
  const p = plot(host, { x: [0, 1], y: [-0.6, 2], xlabel: "semispan station η", ylabel: "local lift coefficient", xticks: range(0, 1, 0.2), yticks: [-0.5, 0, 0.5, 1, 1.5, 2], xfmt: (x) => fx(x, 1), yfmt: (y) => fx(y, 1), height: 360, title: "Spanwise lift coefficient against section limit" });
  line(p.svg, p.sx(0.7), p.m.t, p.sx(0.7), p.height - p.m.b, C.axis, 1, "3 4");
  p.curve([[0, 0], [1, 0]], { stroke: C.axis, width: 1 });
  p.curve([[0, limit(0)], [1, limit(1)]], { stroke: C.red, dash: "7 5", width: 2 });
  p.curve(st.map((s) => [s.e, s.lb]), { stroke: C.violet, width: 1.6 });
  p.curve(st.map((s) => [s.e, local(s)]));
  p.dot(at, limit(at), C.amber, 6);
  return [["First station to stall, η", fx(at, 2)], ["Wing lift coefficient then", fx(CL, 2)], ["Margin at η = 0.7", fx(margin, 2)], ["Margin of 0.1 met?", margin >= 0.1 ? "Yes" : "No"]];
});

/* ---------- Figure 5: moment breaks ---------- */
figure("fig-cm", (host) => {
  legend(host, [["Nose-down break", C.primary], ["Nose-up break (pitch-up)", C.red]]);
  const { svg, X, Y } = axes(host, 280, "Pitching moment against angle of attack through the stall", "angle of attack (no scale)", "pitching moment, nose up +");
  line(svg, X(0), Y(0.55), X(0.97), Y(0.55), C.grid, 1.5, "4 4");
  const draw = (pts, stroke) => path(svg, spline(pts).map((p) => [X(p[0]), Y(p[1])]), { stroke });
  const common = [[0.02, 0.72], [0.2, 0.64], [0.4, 0.55], [0.56, 0.48]];
  draw([...common, [0.7, 0.34], [0.82, 0.2], [0.94, 0.1]], C.primary);
  draw([...common, [0.66, 0.52], [0.76, 0.68], [0.86, 0.8], [0.94, 0.82]], C.red);
});

/* ---------- Figure 6: device locations ---------- */
figure("fig-devices", (host) => {
  const { svg, width } = canvas(host, 10, "Stall control devices on an aft-swept half wing");
  const w = Math.min(width, 720), x0 = (width - w) / 2, h = Math.round(w * 0.62) + 20;
  svg.setAttribute("height", h);
  svg.setAttribute("viewBox", `0 0 ${width} ${h}`);
  const X = (u) => x0 + u * w, Y = (u) => 10 + u * w * 0.62;
  const le = (s) => 0.08 + 0.52 * s, te = (s) => 0.5 + 0.38 * s; // chordwise fraction of drawing height
  const P = (s, c) => [X(0.04 + 0.92 * s), Y(le(s) + c * (te(s) - le(s)))];
  path(svg, [P(0, 0), P(1, 0), P(1, 1), P(0, 1)], { stroke: C.text, width: 1.8, fill: "#16202e", close: true });
  path(svg, [P(0.68, 0), P(1, 0), P(1, 1), P(0.68, 1)], { stroke: "none", fill: "rgba(248,113,113,0.28)", close: true });
  line(svg, X(0.04), Y(0), X(0.04), Y(0.98), C.axis, 1, "6 4");
  const mark = (n, [x, y]) => {
    el("circle", { cx: x, cy: y, r: 10, fill: C.panel, stroke: C.primary, "stroke-width": 1.5 }, svg);
    label(svg, x, y + 4, String(n), { anchor: "middle", fill: C.ink, size: 12, weight: 600 });
  };
  // 1 vortex generators
  for (let s = 0.28; s <= 0.56; s += 0.045) { const [x, y] = P(s, 0.34); path(svg, [[x - 3, y - 4], [x + 3, y + 4]], { stroke: C.violet, width: 2.5 }); }
  mark(1, P(0.4, 0.55));
  // 2 fence
  path(svg, [P(0.62, -0.06), P(0.62, 0.62)], { stroke: C.amber, width: 3.5 });
  mark(2, P(0.62, 0.8));
  // 3 notch
  path(svg, [P(0.71, 0), P(0.725, 0.2), P(0.74, 0)], { stroke: C.ink, width: 2, fill: C.panel });
  mark(3, [P(0.725, 0)[0], P(0.725, 0)[1] - 20]);
  // 4 vortilon
  path(svg, [P(0.5, 0.1), P(0.5, -0.12)], { stroke: C.blue, width: 3.5 });
  mark(4, [P(0.5, 0)[0], P(0.5, -0.12)[1] - 12]);
  // 5 droop or cuff
  path(svg, [P(0.75, -0.07), P(1, -0.07), P(1, 0), P(0.75, 0)], { stroke: C.primary, width: 1.5, fill: "rgba(0,220,130,0.35)", close: true });
  mark(5, [P(0.88, 0)[0], P(0.88, 0)[1] - 22]);
  // drift arrow
  const a = P(0.14, 0.78), b = P(0.46, 0.8);
  arrow(svg, a[0], a[1], b[0], b[1], C.red, 2);
  mark(6, P(0.09, 0.76));
  label(svg, X(0.05), Y(0.99), "root", { size: 12 });
  label(svg, X(0.96), Y(0.99), "tip", { size: 12, anchor: "end" });
  const key = document.createElement("div");
  key.className = "wp-legend";
  key.innerHTML = ["1 Vortex generators", "2 Fence", "3 Notch or snag", "4 Vortilon", "5 Droop or cuff", "6 Spanwise drift"].map((t) => `<span>${t}</span>`).join("");
  host.appendChild(key);
});

/* ---------- Figure 8: deep-stall trim ---------- */
figure("fig-trim", (host) => {
  legend(host, [["Full nose-down control held", C.primary], ["Trim points", C.amber]]);
  const { svg, X, Y } = axes(host, 280, "Moment curve with two stable trim points", "angle of attack (no scale)", "pitching moment, nose up +");
  line(svg, X(0), Y(0.5), X(0.97), Y(0.5), C.muted, 1, "4 4");
  const pts = [[0.03, 0.82], [0.14, 0.5], [0.24, 0.25], [0.36, 0.35], [0.48, 0.62], [0.62, 0.7], [0.74, 0.5], [0.84, 0.32], [0.94, 0.22]];
  path(svg, spline(pts).map((p) => [X(p[0]), Y(p[1])]), { stroke: C.primary });
  for (const [x, t, anchor, dx, dy] of [[0.14, "normal", "start", 8, -10], [0.74, "deep stall", "end", -8, 20]]) {
    el("circle", { cx: X(x), cy: Y(0.5), r: 6, fill: C.amber, stroke: "#000", "stroke-width": 2 }, svg);
    label(svg, X(x) + dx, Y(0.5) + dy, t, { anchor, fill: C.ink, size: 12 });
  }
  label(svg, X(0.55), Y(0.82), "nose-up hump", { anchor: "middle", fill: C.text, size: 12 });
});

/* ---------- Figure 9: buffet ---------- */
figure("fig-buffet", (host, v) => {
  legend(host, [["Load factor at onset", C.primary], ["Required 1.30", C.amber, true]]);
  const p = plot(host, { x: [0.25, 0.8], y: [0, 5], xlabel: "cruise lift coefficient", ylabel: "load factor at buffet onset", xticks: range(0.3, 0.8, 0.1), yticks: range(0, 5, 1), xfmt: (x) => fx(x, 1), height: 320, title: "Buffet onset load factor against cruise lift coefficient" });
  p.curve(sample(0.25, 0.8, 80, (c) => v.cb / c));
  p.curve([[0.25, 1.3], [0.8, 1.3]], { stroke: C.amber, dash: "6 4", width: 1.6 });
  const n = v.cb / v.cc;
  p.dot(v.cc, n, n >= 1.3 ? C.primary : C.red, 6);
  return [["Load factor at onset", fx(n, 2)], ["Meets 1.30?", n >= 1.3 ? "Yes" : "No"], ["Highest cruise lift allowed", fx(v.cb / 1.3, 3)]];
});

/* ---------- Figure 10: Polhamus ---------- */
figure("fig-polhamus", (host, v) => {
  const pot = (a) => v.kp * Math.sin(rad(a)) * Math.cos(rad(a)) ** 2;
  const vor = (a) => v.kv * Math.cos(rad(a)) * Math.sin(rad(a)) ** 2;
  legend(host, [["Total", C.primary], ["Potential", C.blue, true], ["Vortex", C.amber]]);
  const p = plot(host, { x: [0, 40], y: [0, 2.2], xlabel: "angle of attack, deg", ylabel: "lift coefficient", xticks: range(0, 40, 5), yticks: [0, 0.5, 1, 1.5, 2], yfmt: (y) => fx(y, 1), height: 360, title: "Potential and vortex lift against angle of attack" });
  p.curve(sample(0, 40, 80, pot), { stroke: C.blue, dash: "6 5", width: 2 });
  p.curve(sample(0, 40, 80, vor), { stroke: C.amber, width: 2 });
  p.curve(sample(0, 40, 80, (a) => pot(a) + vor(a)));
  line(p.svg, p.sx(v.a), p.m.t, p.sx(v.a), p.height - p.m.b, C.axis, 1, "3 4");
  p.dot(v.a, pot(v.a) + vor(v.a), C.primary, 6);
  const total = pot(v.a) + vor(v.a);
  return [["Potential lift", fx(pot(v.a), 3)], ["Vortex lift", fx(vor(v.a), 3)], ["Total", fx(total, 3)], ["Drag due to lift", fx(total * Math.tan(rad(v.a)), 3)], ["Parts equal at", fx(deg(Math.atan(v.kp / v.kv)), 1) + " deg"]];
});

/* ---------- Figure 11: forebody sections ---------- */
figure("fig-nose", (host) => {
  const { svg, width } = canvas(host, 10, "Forebody cross-sections with vortex pairs");
  const cols = width < 520 ? 1 : 3, cw = width / cols, ch = 190;
  const h = ch * (3 / cols);
  svg.setAttribute("height", h);
  svg.setAttribute("viewBox", `0 0 ${width} ${h}`);
  const swirl = (x, y, dir, color) => {
    const pts = range(0, 80, 1).map((i) => { const t = i / 80, a = dir * t * 4 * Math.PI, r = 3 + 17 * t; return [x + r * Math.cos(a), y + r * Math.sin(a)]; });
    path(svg, pts, { stroke: color, width: 1.6 });
  };
  const items = [
    ["Round: one side leads", "side force", false],
    ["Sharp edge: together", "balanced", true],
    ["Wide ellipse, strakes", "balanced", true]
  ];
  items.forEach(([name, note, sym], i) => {
    const cx = cols === 1 ? width / 2 : cw * (i + 0.5), top = cols === 1 ? ch * i : 0, cy = top + 112;
    label(svg, cx, top + 18, name, { anchor: "middle", fill: C.ink, size: 13 });
    const fill = "#16202e", opt = { stroke: C.text, width: 1.8, fill, close: true };
    if (i === 0) el("circle", { cx, cy, r: 34, fill, stroke: C.text, "stroke-width": 1.8 }, svg);
    if (i === 1) path(svg, [[cx - 50, cy], [cx - 24, cy - 20], [cx, cy - 27], [cx + 24, cy - 20], [cx + 50, cy], [cx + 24, cy + 18], [cx, cy + 23], [cx - 24, cy + 18]], opt);
    if (i === 2) {
      el("ellipse", { cx, cy, rx: 46, ry: 26, fill, stroke: C.text, "stroke-width": 1.8 }, svg);
      line(svg, cx - 60, cy, cx - 46, cy, C.amber, 3);
      line(svg, cx + 46, cy, cx + 60, cy, C.amber, 3);
    }
    const color = sym ? C.primary : C.red;
    swirl(cx - 28, sym ? cy - 52 : cy - 44, 1, color);
    swirl(cx + (sym ? 28 : 38), sym ? cy - 52 : cy - 66, -1, color);
    if (!sym) arrow(svg, cx - 38, cy, cx - 74, cy, C.red, 2.5);
    label(svg, cx, top + 172, note, { anchor: "middle", fill: sym ? C.primary : C.red, size: 12 });
  });
});

/* ---------- Figure 12: departure parameters ---------- */
figure("fig-departure", (host, v) => {
  const raymer = (a) => v.cnb * Math.cos(rad(a)) - v.iz * v.clb * Math.sin(rad(a));
  const tm = (a) => v.cnb - v.iz * v.clb * Math.sin(rad(a));
  const all = [0, 10, 20, 30, 40].flatMap((a) => [raymer(a), tm(a)]);
  const lo = Math.floor((Math.min(0, ...all) - 0.001) / 0.005) * 0.005;
  const hi = Math.ceil((Math.max(0.004, ...all) + 0.001) / 0.005) * 0.005;
  legend(host, [["Raymer form", C.primary], ["TM-74097 form", C.blue, true], ["Goal 0.004", C.amber, true]]);
  const p = plot(host, { x: [0, 40], y: [lo, hi], xlabel: "angle of attack, deg", ylabel: "Cnβ,dyn × 1000", xticks: range(0, 40, 5), yticks: range(lo, hi, 0.005), yfmt: (y) => fx(y * 1000, 0), height: 340, title: "Dynamic directional stability parameter against angle of attack" });
  p.curve([[0, 0], [40, 0]], { stroke: C.muted, width: 1.2 });
  p.curve([[0, 0.004], [40, 0.004]], { stroke: C.amber, dash: "4 4", width: 1.5 });
  p.curve(sample(0, 40, 60, tm), { stroke: C.blue, dash: "6 5", width: 2 });
  p.curve(sample(0, 40, 60, raymer));
  p.dot(v.a, raymer(v.a), C.primary);
  const lcdp = v.cnb - v.clb * v.r;
  return [["Raymer form", fx(raymer(v.a), 4)], ["TM-74097 form", fx(tm(v.a), 4)], ["Lateral control departure parameter", fx(lcdp, 4)], ["Both positive?", raymer(v.a) > 0 && lcdp > 0 ? "Yes" : "No"]];
});

/* ---------- Figure 14: rudder in tailplane wake ---------- */
figure("fig-wake", (host, v) => {
  const H = 4, zh = v.z * H, x0 = v.x, x1 = v.x + v.c;
  const inWake = (x, z) => z >= zh && x - (z - zh) >= x0 && x - (z - zh) <= x1;
  let out = 0;
  const nx = 80, nz = 200;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if (!inWake((i + 0.5) / nx, ((j + 0.5) / nz) * H)) out++;
  const frac = out / (nx * nz);

  legend(host, [["Wake (model)", C.red], ["Rudder clear", C.primary], ["Tailplane", C.ink]]);
  const left = -4.6, right = 3.4, zlo = -0.9, zhi = 4.5;
  const { svg, width } = canvas(host, 10, "Side view of fin, rudder and tailplane wake");
  const s = Math.min(width / (right - left), 360 / (zhi - zlo));
  const h = s * (zhi - zlo), pad = (width - s * (right - left)) / 2;
  svg.setAttribute("height", h);
  svg.setAttribute("viewBox", `0 0 ${width} ${h}`);
  const X = (x) => pad + (x - left) * s, Y = (z) => h - (z - zlo) * s;
  const P = (pts) => pts.map(([x, z]) => [X(x), Y(z)]);
  const clip = el("clipPath", { id: "wake-clip" }, el("defs", {}, svg));
  el("rect", { x: X(left), y: Y(zhi), width: s * (right - left), height: s * (zhi - zlo) }, clip);
  const g = el("g", { "clip-path": "url(#wake-clip)" }, svg);
  path(g, P([[left, -0.8], [0.2, -0.45], [1, 0], [-3, 0], [left, 0]]), { stroke: C.muted, width: 1.2, fill: "#16202e", close: true });
  path(g, P([[-2.8, 0], [-0.8, H], [0, H], [0, 0]]), { stroke: C.text, width: 1.6, fill: "#16202e", close: true });
  path(g, P([[0, 0], [1, 0], [1, H], [0, H]]), { stroke: C.primary, width: 2, fill: "rgba(0,220,130,0.35)", close: true });
  const far = 6;
  path(g, P([[x0, zh], [x1, zh], [x1 + far, zh + far], [x0 + far, zh + far]]), { stroke: C.red, width: 1.2, fill: "rgba(248,113,113,0.32)", close: true });
  path(g, P([[x0, zh], [x1, zh]]), { stroke: C.ink, width: 5 });
  label(svg, X(-1.1), Y(H) - 6, "fin", { anchor: "middle", size: 12, fill: C.text });
  label(svg, X(0.5), Y(H) - 6, "rudder", { anchor: "middle", size: 12, fill: C.text });
  return [["Rudder area clear of wake", fx(100 * frac, 0) + " %"], ["At least one third clear?", frac >= 1 / 3 ? "Yes" : "No"]];
});

/* ---------- Figure 15: tail damping power factor ---------- */
figure("fig-tdpf", (host, v) => {
  const semi = v.b / 2;
  const tdr = (v.sf * v.l ** 2) / (v.sw * semi ** 2);
  const u1 = (v.s1 * v.l1) / (v.sw * semi), u2 = (v.s2 * v.l2) / (v.sw * semi);
  const urvc = u1 + u2, tdpf = tdr * urvc, mu = v.w / v.sw / (v.rho * G * v.b);
  const { svg, width } = canvas(host, 150, "Contributions to the unshielded rudder volume coefficient");
  const top = Math.max(0.01, Math.ceil(urvc * 100) / 100);
  const X = (u) => 8 + (u / top) * (width - 16);
  [["Rudder piece 1", u1, C.primary], ["Rudder piece 2", u2, C.blue]].forEach(([name, u, color], i) => {
    const y = 20 + i * 52;
    label(svg, 8, y, `${name}: ${fx(u, 4)}`, { fill: C.text, size: 12 });
    el("rect", { x: 8, y: y + 8, width: Math.max(0, X(u) - 8), height: 18, fill: color }, svg);
  });
  line(svg, 8, 120, width - 8, 120, C.axis);
  label(svg, 8, 138, "0", { size: 11 });
  label(svg, width - 8, 138, fx(top, 2), { size: 11, anchor: "end" });
  return [["Tail damping ratio", fx(tdr, 4)], ["Rudder volume coefficient", fx(urvc, 4)], ["Tail damping power factor", fx(tdpf, 6)], ["Relative density", fx(mu, 2)]];
});
