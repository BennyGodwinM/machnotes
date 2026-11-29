// Interactive figures for the aeroelasticity note.
import { C, rad, deg, fx, el, label, line, path, arrow, canvas, legend, plot, range, sample, figure } from "../../assets/series.js";

const RHO0 = 0.002377; // slug/ft3, sea level
const G = 32.174; // ft/s2

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const poly = (svg, pts, stroke, fill = "none", width = 2) => path(svg, pts, { stroke, fill, width, close: true });

/* ---------- Figure 2: stiffness scaling ---------- */
figure("fig-stiff", (host, v) => {
  const ref = { A: 9, tc: 0.12, lam: 0.3 };
  const defl = (tc) => (v.A / ref.A) * (ref.tc / tc) * ((1 + v.lam) / (1 + ref.lam));
  const twist = (tc) => (v.A / ref.A) * (ref.tc / tc) ** 2;
  const box = (tc) => (v.A / ref.A) ** 1.5 * (ref.tc / tc) ** 2;
  legend(host, [["Tip deflection", C.primary], ["Tip twist, Eq. 58", C.amber], ["Twist, box formula", C.violet, true]]);
  const p = plot(host, { x: [0.08, 0.18], y: [0, 5], xlabel: "root thickness ratio", ylabel: "relative to reference", xticks: [0.08, 0.1, 0.12, 0.14, 0.16, 0.18], yticks: range(0, 5, 1), xfmt: (x) => fx(x, 2), height: 340, title: "Tip deflection and twist against thickness ratio" });
  p.curve(sample(0.08, 0.18, 80, defl));
  p.curve(sample(0.08, 0.18, 80, twist), { stroke: C.amber });
  p.curve(sample(0.08, 0.18, 80, box), { stroke: C.violet, dash: "3 5", width: 2 });
  p.dot(v.tc, Math.min(5, defl(v.tc)), C.primary);
  p.dot(v.tc, Math.min(5, twist(v.tc)), C.amber);
  return [["Deflection ratio, relative", fx(defl(v.tc), 2)], ["Twist, Eq. 58, relative", fx(twist(v.tc), 2)], ["Twist, fixed wall box", fx(box(v.tc), 2)]];
});

/* ---------- Figure 3: bend-twist coupling on a swept wing ---------- */
figure("fig-washout", (host, v) => {
  const da = (sw) => v.ph * Math.cos(rad(sw)) - v.Th * Math.sin(rad(sw));
  legend(host, [["Total change", C.primary], ["Twist part", C.amber, true], ["Bending part", C.violet, true]]);
  const p = plot(host, { x: [-40, 45], y: [-12, 12], xlabel: "sweep, deg (aft positive)", ylabel: "incidence change, deg", xticks: [-40, -20, 0, 20, 40], yticks: range(-12, 12, 4), height: 320, title: "Streamwise incidence change against sweep" });
  p.curve([[-40, 0], [45, 0]], { stroke: C.axis, width: 1.2 });
  p.curve(sample(-40, 45, 85, (s) => v.ph * Math.cos(rad(s))), { stroke: C.amber, dash: "6 5", width: 1.8 });
  p.curve(sample(-40, 45, 85, (s) => -v.Th * Math.sin(rad(s))), { stroke: C.violet, dash: "2 4", width: 1.8 });
  p.curve(sample(-40, 45, 85, da));
  p.dot(v.sw, da(v.sw), C.primary, 6);

  // Plan view: half wing with elastic axis and one streamwise section.
  const { svg, width } = canvas(host, 320, "Plan view of the swept elastic axis and a streamwise section");
  const w = Math.min(width, 640), x0 = (width - w) / 2;
  const root = [x0 + 24, 150];
  const len = w - 48;
  const t = Math.tan(rad(v.sw));
  const span = Math.min(len, 120 / Math.max(0.001, Math.abs(t)));
  const tip = [root[0] + span, root[1] + t * span];
  const half = 26;
  poly(svg, [[root[0], root[1] - half], [tip[0], tip[1] - half * 0.6], [tip[0], tip[1] + half * 0.6], [root[0], root[1] + half]], C.axis, C.panel, 1.5);
  line(svg, root[0], root[1], tip[0], tip[1], C.muted, 1.5, "6 4");
  const s = 0.68;
  const m = [root[0] + s * span, root[1] + t * s * span];
  const hs = half * (1 - 0.4 * s);
  line(svg, m[0], m[1] - hs, m[0], m[1] + hs, C.primary, 3);
  label(svg, x0 + 4, 16, "span outboard →", { fill: C.muted, size: 12 });
  label(svg, x0 + 4, 32, "aft is down", { fill: C.muted, size: 12 });
  const d = da(v.sw);
  const word = Math.abs(d) < 0.05 ? "section: no change" : d < 0 ? "section: nose down (washout)" : "section: nose up (wash-in)";
  label(svg, width / 2, 296, word, { anchor: "middle", fill: d < -0.05 ? C.primary : d > 0.05 ? C.red : C.text, size: 13 });
  label(svg, width / 2, 314, "dashed: elastic axis", { anchor: "middle", fill: C.muted, size: 12 });
  return [["Twist part, deg", fx(v.ph * Math.cos(rad(v.sw)), 2)], ["Bending part, deg", fx(-v.Th * Math.sin(rad(v.sw)), 2)], ["Streamwise change, deg", fx(d, 2)]];
});

/* ---------- Figure 5: jig shape (illustrative curves) ---------- */
figure("fig-jig", (host) => {
  const flight = (e) => -3 * e ** 1.2;
  const elastic = (e) => -2 * e ** 2;
  const jig = (e) => flight(e) - elastic(e);
  legend(host, [["Wanted in flight", C.primary], ["Predicted elastic", C.amber, true], ["Built (jig)", C.violet]]);
  const p = plot(host, { x: [0, 1], y: [-4, 1], xlabel: "semispan station", ylabel: "twist, deg (illustrative)", xticks: range(0, 1, 0.2), yticks: range(-4, 1, 1), xfmt: (x) => fx(x, 1), height: 300, title: "Jig, elastic and flight twist" });
  p.curve([[0, 0], [1, 0]], { stroke: C.axis, width: 1.2 });
  p.curve(sample(0, 1, 60, flight));
  p.curve(sample(0, 1, 60, elastic), { stroke: C.amber, dash: "6 5" });
  p.curve(sample(0, 1, 60, jig), { stroke: C.violet });
});

/* ---------- Figure 6: typical-section effectiveness ---------- */
figure("fig-reversal", (host, v) => {
  // x is V/V_R, so q/q_R = x^2 and q/q_D = r x^2.
  const amp = (x) => 1 / (1 - v.r * x * x);
  const eff = (x) => (1 - x * x) / (1 - v.r * x * x);
  legend(host, [["Control effectiveness", C.primary], ["Incidence amplification", C.amber, true]]);
  const p = plot(host, { x: [0, 1.3], y: [-1, 3], xlabel: "speed / reversal speed", ylabel: "flexible / rigid", xticks: [0, 0.25, 0.5, 0.75, 1, 1.25], yticks: range(-1, 3, 1), xfmt: (x) => fx(x, 2), height: 340, title: "Control effectiveness and incidence amplification against speed" });
  const top = v.r > 0 ? Math.min(1.3, 0.999 / Math.sqrt(v.r)) : 1.3;
  p.curve([[0, 0], [1.3, 0]], { stroke: C.axis, width: 1.2 });
  line(p.svg, p.sx(1), p.m.t, p.sx(1), p.height - p.m.b, C.red, 1, "3 4");
  p.curve(sample(0, top, 100, (x) => clamp(amp(x), -5, 9)), { stroke: C.amber, dash: "7 5", width: 2 });
  p.curve(sample(0, top, 100, (x) => clamp(eff(x), -5, 9)));
  const q = v.v * v.v;
  const e = eff(v.v);
  if (v.v < top && e <= 3 && e >= -1) p.dot(v.v, e, C.primary, 6);
  const vd = v.r > 0 ? 1 / Math.sqrt(v.r) : Infinity;
  const gone = v.v >= vd;
  return [
    ["Effectiveness", gone ? "n/a" : fx(e, 2)],
    ["Amplification", gone ? "n/a" : fx(amp(v.v), 2)],
    ["q / reversal q", fx(q, 2)],
    ["Divergence speed / reversal speed", Number.isFinite(vd) ? fx(vd, 2) : "none"],
    ["Aileron response", gone ? "Past divergence" : v.v < 1 ? "Normal sense" : v.v > 1 ? "Reversed" : "None"]
  ];
});

/* ---------- Figure 7: flutter phasing and energy ---------- */
figure("fig-flutter", (host, v) => {
  const h0 = v.h / 12; // ft
  const kappa = deg((2 * Math.PI * v.f * h0) / v.V); // plunge angle amplitude, deg
  const psi = rad(v.psi);
  legend(host, [["Bending, up +", C.primary], ["Twist, nose up +", C.amber]]);
  const a = plot(host, { x: [0, 1], y: [-1.2, 1.2], xlabel: "fraction of a cycle", ylabel: "own amplitude", xticks: range(0, 1, 0.25), yticks: [-1, 0, 1], xfmt: (x) => fx(x, 2), height: 230, title: "Bending and twist over one cycle" });
  a.curve([[0, 0], [1, 0]], { stroke: C.axis, width: 1 });
  a.curve(sample(0, 1, 90, (s) => Math.sin(2 * Math.PI * s)));
  a.curve(sample(0, 1, 90, (s) => (v.th > 0 ? Math.cos(2 * Math.PI * s - psi) : 0)), { stroke: C.amber });

  const net = (ps) => v.th * Math.cos(rad(ps)) - kappa;
  const lim = Math.max(4, Math.ceil((v.th + kappa) / 4) * 4);
  legend(host, [["Net term", C.violet], ["Zero: neutral", C.muted, true]]);
  const b = plot(host, { x: [-180, 180], y: [-lim, lim], xlabel: "phase from velocity, deg", ylabel: "net term, deg", xticks: range(-180, 180, 90), yticks: range(-lim, lim, lim / 4), height: 260, title: "Net energy term against phase" });
  b.curve([[-180, 0], [180, 0]], { stroke: C.muted, dash: "5 4", width: 1.5 });
  b.curve(sample(-180, 180, 120, net), { stroke: C.violet });
  b.dot(v.psi, net(v.psi), net(v.psi) > 0 ? C.red : C.primary, 6);
  const n = net(v.psi);
  return [
    ["Exciting term, deg", fx(v.th * Math.cos(psi), 2)],
    ["Damping term, deg", fx(kappa, 2)],
    ["Net term, deg", fx(n, 2)],
    ["Air does what", n > 0.005 ? "Feeds bending" : n < -0.005 ? "Damps bending" : "Neutral"]
  ];
});

/* ---------- Figure 8: control-surface lag (schematic) ---------- */
figure("fig-lag", (host) => {
  const { svg, width } = canvas(host, 230, "Control surface lagging behind an upward-accelerating hinge");
  const w = Math.min(width, 620), x0 = (width - w) / 2;
  const hinge = [x0 + w * 0.56, 110];
  // fixed surface
  poly(svg, [[x0 + w * 0.08, 112], [x0 + w * 0.2, 96], [hinge[0], 103], [hinge[0], 117], [x0 + w * 0.2, 126]], C.text, C.panel, 1.5);
  const a = rad(16), L = w * 0.3;
  const te = [hinge[0] + L * Math.cos(a), hinge[1] + L * Math.sin(a)];
  poly(svg, [[hinge[0], 103], [te[0], te[1]], [hinge[0], 117]], C.amber, C.panel, 1.8);
  line(svg, hinge[0], hinge[1], hinge[0] + L, hinge[1], C.axis, 1, "4 4");
  el("circle", { cx: hinge[0], cy: hinge[1], r: 4, fill: C.ink }, svg);
  const cg = [hinge[0] + L * 0.4 * Math.cos(a), hinge[1] + L * 0.4 * Math.sin(a)];
  el("circle", { cx: cg[0], cy: cg[1], r: 6, fill: C.red }, svg);
  arrow(svg, hinge[0], 92, hinge[0], 40, C.primary, 2.5);
  arrow(svg, cg[0], cg[1] + 10, cg[0], cg[1] + 56, C.red, 2.5);
  arrow(svg, x0 + w * 0.34, 90, x0 + w * 0.34, 48, C.blue, 2.5);
  label(svg, Math.max(58, hinge[0]), 22, "hinge accelerates", { anchor: "middle", fill: C.primary, size: 12 });
  label(svg, x0 + w * 0.34, 36, "added lift", { anchor: "middle", fill: C.blue, size: 12 });
  label(svg, cg[0], cg[1] + 74, "inertia at c.g.", { anchor: "middle", fill: C.red, size: 12 });
  label(svg, x0 + w * 0.08, 214, "flow →", { fill: C.muted, size: 12 });
});

/* ---------- Figure 9: manoeuvre and gust envelope ---------- */
figure("fig-vn", (host, v) => {
  const mu = (2 * v.ws) / (RHO0 * G * v.c * v.a);
  const K = (0.88 * mu) / (5.3 + mu);
  const slope = (u) => (K * RHO0 * u * v.a) / (2 * v.ws); // delta n per ft/s of EAS
  const vs = Math.sqrt((2 * v.ws) / (RHO0 * v.cl));
  const va = vs * Math.sqrt(v.n);
  const vd = 1.4 * v.vc;
  const dnc = slope(v.u) * v.vc;
  const dnd = slope(v.u / 2) * vd;
  const stall = (x) => (x / vs) ** 2;
  const top = Math.max(v.n, 1 + dnc, 1 + dnd);
  const hi = Math.ceil(top + 0.5);
  const lo = -Math.ceil(Math.max(1, dnc - 1, dnd - 1) + 0.5);
  const xmax = Math.ceil((vd * 1.05) / 100) * 100;
  const step = Math.max(1, Math.ceil((hi - lo) / 8));
  legend(host, [["Manoeuvre", C.primary], ["Gust", C.amber, true]]);
  const p = plot(host, { x: [0, xmax], y: [lo, hi], xlabel: "equivalent airspeed, ft/s", ylabel: "load factor", xticks: range(0, xmax, 100), yticks: range(Math.ceil(lo / step) * step, Math.floor(hi / step) * step, step), height: 400, title: "Manoeuvre and gust load factor envelope" });
  p.curve([[0, 0], [xmax, 0]], { stroke: C.axis, width: 1.2 });
  const corner = Math.min(va, vd);
  const pos = sample(0, corner, 60, stall);
  if (va < vd) pos.push([vd, v.n]);
  pos.push([vd, 0]);
  p.curve(pos);
  // negative side: manoeuvre limit of -1 to VC, zero at VD; stall side mirrors CLmax as a drawing assumption
  p.curve([...sample(0, Math.min(vs, v.vc), 30, (x) => -stall(x)), [v.vc, -1], [vd, 0]]);
  const gust = [[0, 1], [v.vc, 1 + dnc], [vd, 1 + dnd], [vd, 1 - dnd], [v.vc, 1 - dnc], [0, 1]];
  p.curve(gust, { stroke: C.amber, dash: "7 5", width: 2 });
  for (const [x, name] of [[va, "VA"], [v.vc, "VC"], [vd, "VD"]]) {
    if (x > xmax) continue;
    line(p.svg, p.sx(x), p.m.t, p.sx(x), p.height - p.m.b, C.axis, 1, "2 5");
    const yy = name === "VA" ? p.height - p.m.b - 8 : name === "VC" ? p.height - p.m.b - 22 : p.height - p.m.b - 36;
    label(p.svg, p.sx(x) - 3, yy, name, { anchor: "end", fill: C.text, size: 12 });
  }
  p.dot(v.vc, 1 + dnc, C.amber, 6);
  const gm = v.n - 1;
  const cross = v.a * ((0.44 * RHO0 * v.u * v.vc) / gm - 2.65 * RHO0 * G * v.c);
  return [
    ["1-g stall speed, ft/s", fx(vs, 0)],
    ["Manoeuvre speed, ft/s", fx(va, 0)],
    ["Mass ratio", fx(mu, 1)],
    ["Alleviation factor", fx(K, 3)],
    ["Gust load factor at cruise", fx(1 + dnc, 2)],
    ["Crossover wing loading, lbf/ft²", cross > 0 ? fx(cross, 1) : "none"],
    ["Governs at cruise", 1 + dnc > v.n ? "Gust" : "Manoeuvre"]
  ];
});

/* ---------- Figure 10: Schrenk load and centre of pressure ---------- */
figure("fig-schrenk", (host, v) => {
  const trap = (e) => (2 / (1 + v.lam)) * (1 - e * (1 - v.lam));
  const ell = (e) => (4 / Math.PI) * Math.sqrt(Math.max(0, 1 - e * e));
  const mean = (e) => 0.5 * (trap(e) + ell(e));
  const dsw = 0.02 * Math.sin(rad(v.sw));
  const chordCp = (1 + 2 * v.lam) / (3 * (1 + v.lam));
  const ellCp = 4 / (3 * Math.PI);
  const cpN = (1 / (3 * v.n)) * (4 / Math.PI + ((v.n - 1) * (1 + 2 * v.lam)) / (1 + v.lam)) + dsw;
  const schrenk = 0.5 * (ellCp + chordCp);
  legend(host, [["Schrenk mean", C.primary], ["Planform", C.amber, true], ["Ellipse", C.violet, true]]);
  const p = plot(host, { x: [0, 1], y: [0, 2.2], xlabel: "semispan station", ylabel: "load per span, ℓb/L", xticks: range(0, 1, 0.2), yticks: [0, 0.5, 1, 1.5, 2], xfmt: (x) => fx(x, 1), yfmt: (y) => fx(y, 1), height: 340, title: "Schrenk spanwise load" });
  p.curve(sample(0, 1, 120, trap), { stroke: C.amber, dash: "7 5", width: 1.8 });
  p.curve(sample(0, 1, 120, ell), { stroke: C.violet, dash: "2 4", width: 1.8 });
  p.curve(sample(0, 1, 120, mean));
  line(p.svg, p.sx(cpN), p.m.t, p.sx(cpN), p.height - p.m.b, C.red, 1.5);
  label(p.svg, p.sx(cpN) + 5, p.height - p.m.b - 8, "ηcp", { fill: C.red, size: 12 });
  return [
    ["Chord-load centre", fx(chordCp, 3)],
    ["Schrenk centroid, T 11.28", fx(schrenk, 3)],
    ["Centre at n, with sweep", fx(cpN, 3)],
    ["Root bending vs elliptic", fx(cpN / ellCp, 3)]
  ];
});

/* ---------- Figure 11: bending moment function ---------- */
figure("fig-i1", (host) => {
  const ell = (e) => Math.sqrt(Math.max(0, 1 - e * e)) * (1 + 0.5 * e * e) - 1.5 * e * Math.acos(clamp(e, -1, 1));
  const con = (lam) => (e) => (3 * (1 - e) ** 2 - (1 - lam) * (2 - 3 * e + e ** 3)) / (1 + 2 * lam);
  legend(host, [["Elliptic", C.primary], ["Taper 1.0", C.amber], ["Taper 0.5", C.blue, true], ["Taper 0.2", C.violet, true]]);
  const p = plot(host, { x: [0, 1], y: [0, 1], xlabel: "semispan station", ylabel: "bending function I1", xticks: range(0, 1, 0.2), yticks: range(0, 1, 0.2), xfmt: (x) => fx(x, 1), yfmt: (y) => fx(y, 1), height: 330, title: "Bending moment function for four lift distributions" });
  p.curve(sample(0, 1, 100, ell));
  p.curve(sample(0, 1, 100, con(1)), { stroke: C.amber });
  p.curve(sample(0, 1, 100, con(0.5)), { stroke: C.blue, dash: "7 5" });
  p.curve(sample(0, 1, 100, con(0.2)), { stroke: C.violet, dash: "3 4" });
});

/* ---------- Figure 12: wing weight trade ---------- */
figure("fig-weight", (host, v) => {
  const S = 1300, mtow = 175000, mzfw = 140000, nult = 3.75, bref = 328, eps = 4.4;
  const prim = (A, tc) => {
    const etacp = 0.36 * Math.sqrt(1 + v.lam);
    const b = Math.sqrt(A * S);
    return 0.0013 * nult * Math.sqrt(mzfw * mtow) * ((etacp * b) / bref) * (A / (tc * Math.cos(rad(v.sw)) ** 2));
  };
  const total = (A, tc) => prim(A, tc) + eps * S;
  const thin = Math.max(0.08, v.tc - 0.02), thick = v.tc + 0.02;
  const ymax = Math.ceil(total(14, thin) / 10000) * 10;
  const step = ymax > 50 ? 20 : ymax > 25 ? 10 : 5;
  legend(host, [["Chosen thickness", C.primary], ["Thinner", C.red, true], ["Thicker", C.blue, true]]);
  const p = plot(host, { x: [6, 14], y: [0, ymax], xlabel: "aspect ratio", ylabel: "wing weight, 1000 lbf", xticks: range(6, 14, 2), yticks: range(0, ymax, step), height: 340, title: "Wing weight against aspect ratio" });
  p.curve(sample(6, 14, 60, (A) => total(A, thin) / 1000), { stroke: C.red, dash: "7 5", width: 1.8 });
  p.curve(sample(6, 14, 60, (A) => total(A, thick) / 1000), { stroke: C.blue, dash: "3 4", width: 1.8 });
  p.curve(sample(6, 14, 60, (A) => total(A, v.tc) / 1000));
  p.dot(v.A, total(v.A, v.tc) / 1000, C.primary, 6);
  const rcant = (v.A * (1 + v.lam)) / (4 * v.tc * Math.cos(rad(v.sw)));
  const w = total(v.A, v.tc);
  return [
    ["Primary structure, lbf", fx(prim(v.A, v.tc), 0)],
    ["Wing total, lbf", fx(w, 0)],
    ["Share of takeoff weight", `${fx((100 * w) / mtow, 1)}%`],
    ["Cantilever ratio", fx(rcant, 1)],
    ["Span, ft", fx(Math.sqrt(v.A * S), 1)]
  ];
});
