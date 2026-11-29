// Interactive figures and schematics for the high-lift note.
import { C, rad, fx, el, label, line, path, arrow, canvas, legend, plot, range, sample, figure } from "../../assets/series.js";

const KT = 1.68781; // ft/s per knot
const FILL = "rgba(148,163,184,0.12)";
const BLUEFILL = "rgba(96,165,250,0.28)";

// A row of preset buttons; `apply` receives the data value, then the figure redraws.
function buttons(fig, attr, initial, apply) {
  const all = [...fig.root.querySelectorAll(`[data-${attr}]`)];
  const mark = (on) => all.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset[attr] === on)));
  all.forEach((b) => b.addEventListener("click", () => { mark(b.dataset[attr]); apply(b.dataset[attr]); fig.render(); }));
  mark(initial);
  return mark;
}

/* ---------- 2. required maximum lift ---------- */
let basis = "old";
const FACTORS = { old: { v2: 1.14, app: 1.24 }, now: { v2: 1.13, app: 1.23 } };
const req = figure("fig-req", (host, { ws, vs, va, v2, rho }) => {
  const q = (kt) => 0.5 * (rho / 1000) * (kt * KT) ** 2;
  const k = FACTORS[basis];
  const cases = [
    { name: "Stall limit", color: C.primary, slope: 1 / q(vs) },
    { name: "Approach limit (landing flaps)", color: C.amber, slope: k.app ** 2 / q(va) },
    { name: "Takeoff speed (takeoff flaps)", color: C.blue, slope: k.v2 ** 2 / q(v2), dash: "7 5" }
  ];
  legend(host, cases.map((c) => [c.name, c.color, !!c.dash]));
  const p = plot(host, { x: [0, 150], y: [0, 5], xticks: range(0, 150, 25), yticks: range(0, 5, 1), xlabel: "Wing loading, lb/ft²", ylabel: "Required CL max", title: "Required maximum lift coefficient against wing loading" });
  cases.forEach((c) => p.curve(sample(0, 150, 60, (w) => w * c.slope), { stroke: c.color, width: 2.5, dash: c.dash }));
  line(p.g, p.sx(ws), p.sy(0), p.sx(ws), p.sy(5), C.muted, 1, "3 4");
  cases.forEach((c) => p.dot(ws, ws * c.slope, c.color));
  const [s, a, t] = cases.map((c) => ws * c.slope);
  // takeoff flaps reach about 80 % of the landing value, so express that case as a landing equivalent
  const eq = [["Stall", s], ["Approach", a], ["Takeoff", t / 0.8]].reduce((m, x) => (x[1] > m[1] ? x : m));
  return [
    ["Stall case", fx(s)], ["Approach case", fx(a)], ["Takeoff case", fx(t)],
    ["Takeoff case ÷ 0.8", fx(t / 0.8)], ["Hardest case", `${eq[0]}, ${fx(eq[1])}`]
  ];
});
if (req) {
  const planes = { jet: { ws: 100, vs: 115, va: 140, v2: 150, rho: 2.38 }, light: { ws: 20, vs: 61, va: 79, v2: 72, rho: 2.38 } };
  const markPlane = buttons(req, "plane", "jet", (key) => { for (const i of req.inputs) i.value = planes[key][i.dataset.k]; });
  buttons(req, "basis", "old", (key) => { basis = key; });
  req.inputs.forEach((i) => i.addEventListener("input", () => markPlane(null)));
}

/* ---------- 3. sweep factors ---------- */
const kSweep = (d) => { const c = Math.cos(rad(d)); return (1 - 0.08 * c * c) * c ** 0.75; };
figure("fig-sweep", (host) => {
  legend(host, [["Clean wing, cos Λ", C.primary], ["Flap factor", C.blue, true], ["35 deg", C.muted, true]]);
  const p = plot(host, { x: [0, 60], y: [0, 1], xticks: range(0, 60, 10), yticks: range(0, 1, 0.2), height: 320, xlabel: "Quarter-chord sweep, deg", ylabel: "Factor", title: "Sweep factors for clean wing and flaps", yfmt: (v) => v.toFixed(1) });
  p.curve(sample(0, 60, 120, (d) => Math.cos(rad(d))), { width: 3 });
  p.curve(sample(0, 60, 120, kSweep), { stroke: C.blue, width: 2.5, dash: "7 5" });
  line(p.g, p.sx(35), p.sy(0), p.sx(35), p.sy(1), C.muted, 1, "3 4");
  p.dot(35, Math.cos(rad(35)), C.primary);
  p.dot(35, kSweep(35), C.blue);
});

/* ---------- section drawing helpers ---------- */
// NACA 4-digit half thickness for unit chord
const half = (x, t) => 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1015 * x ** 4);
// closed outline of the section between chord stations a and b
function slice(a, b, t = 0.12, n = 40) {
  const xs = Array.from({ length: n + 1 }, (_, i) => a + (b - a) * (1 - Math.cos((Math.PI * i) / n)) / 2);
  return [...xs.map((x) => [x, half(x, t)]), ...xs.reverse().map((x) => [x, -half(x, t)])];
}
// rotate about (hx, hy); positive angle is counter-clockwise with y up
const turn = (pts, deg, hx, hy, dx = 0, dy = 0) => {
  const c = Math.cos(rad(deg)), s = Math.sin(rad(deg));
  return pts.map(([x, y]) => [hx + (x - hx) * c - (y - hy) * s + dx, hy + (x - hx) * s + (y - hy) * c + dy]);
};
// a small separate element: nose at (x, y), chord len, trailing edge down by deg
const element = (x, y, len, deg, t = 0.16) => turn(slice(0, 1, t).map(([u, v]) => [x + u * len, y + v * len]), -deg, x, y);

// Lay cells out in a grid sized from the host width.
function cells(host, items, { xr, yr, title, maxCols = 3 }) {
  const w = Math.max(220, host.clientWidth);
  const cols = Math.min(maxCols, w >= 760 ? 3 : w >= 460 ? 2 : 1);
  const cw = w / cols, s = (cw - 24) / (xr[1] - xr[0]);
  const body = (yr[1] - yr[0]) * s, ch = body + 40;
  const { svg } = canvas(host, ch * Math.ceil(items.length / cols), title);
  items.forEach((it, i) => {
    const ox = (i % cols) * cw + 12, oy = Math.floor(i / cols) * ch;
    const P = ([x, y]) => [ox + (x - xr[0]) * s, oy + 8 + (yr[1] - y) * s];
    const shape = (pts, moving) => path(svg, pts.map(P), { stroke: moving ? C.blue : C.text, width: 1.75, fill: moving ? BLUEFILL : FILL, close: true });
    it.draw({ svg, P, shape, s });
    label(svg, ox + (cw - 24) / 2, oy + body + 28, it.name, { anchor: "middle", fill: C.ink, weight: 600 });
  });
}

figure("fig-te", (host) => {
  const main = (shape, to = 0.72) => shape(slice(0.45, to), false);
  const hinged = (deg) => turn(slice(0.72, 1), -deg, 0.72, 0);
  cells(host, [
    { name: "Plain", draw: ({ shape }) => { main(shape); shape(hinged(35), true); } },
    { name: "Split", draw: ({ shape }) => { shape(slice(0.45, 1), false); const y = -half(0.72, 0.12); shape(turn([[0.72, y], [1, -0.004], [1, -0.014], [0.72, y - 0.01]], -42, 0.72, y), true); } },
    { name: "Single slotted", draw: ({ shape }) => { main(shape, 0.74); shape(element(0.755, -0.035, 0.27, 35), true); } },
    { name: "Fowler", draw: ({ shape }) => { main(shape, 0.8); shape(element(0.86, -0.045, 0.27, 30), true); } },
    { name: "Double slotted", draw: ({ shape }) => { main(shape, 0.76); shape(element(0.775, -0.025, 0.09, 22, 0.22), true); shape(element(0.87, -0.075, 0.23, 45), true); } },
    { name: "Triple slotted", draw: ({ shape }) => { main(shape, 0.75); shape(element(0.765, -0.02, 0.08, 18, 0.22), true); shape(element(0.852, -0.062, 0.17, 35), true); shape(element(1.003, -0.177, 0.1, 58, 0.18), true); } }
  ], { xr: [0.45, 1.16], yr: [-0.29, 0.08], title: "Six trailing-edge devices in section" });
});

figure("fig-le", (host) => {
  const rest = (shape, from) => shape(slice(from, 0.45, 0.14), false);
  cells(host, [
    { name: "Fixed slot", draw: ({ shape }) => {
      // the slot slants aft as it rises, so lower-surface air is led over the top
      const lean = (pts, w) => pts.map(([x, y]) => [x + 0.7 * y * w(x), y]);
      shape(lean(slice(0, 0.12, 0.14), (x) => (x / 0.12) ** 4), false);
      shape(lean(slice(0.145, 0.45, 0.14), (x) => ((0.45 - x) / 0.305) ** 4), false);
    } },
    { name: "Slat", draw: ({ shape }) => {
      // fixed wing keeps the section contour aft of the slat, closed by a rounded inner nose
      const from = 0.12, n = 24;
      const xs = Array.from({ length: n + 1 }, (_, i) => from + ((0.45 - from) * i) / n);
      const h = half(from, 0.14);
      const nose = Array.from({ length: 13 }, (_, i) => { const a = -Math.PI / 2 + (Math.PI * i) / 12; return [from - 0.055 * Math.cos(a), h * Math.sin(a)]; });
      shape([...xs.map((x) => [x, half(x, 0.14)]), ...xs.slice().reverse().map((x) => [x, -half(x, 0.14)]), ...nose.slice(1, -1)], false);
      shape(turn(slice(0, 0.13, 0.14), 24, 0.065, 0, -0.085, -0.04), true);
    } },
    { name: "Krueger flap", draw: ({ shape }) => {
      shape(slice(0, 0.45, 0.14), false);
      shape([[0.09, -0.05], [-0.035, -0.115], [-0.065, -0.112], [-0.072, -0.135], [-0.045, -0.148], [-0.025, -0.13], [0.095, -0.062]], true);
    } },
    { name: "Droop or LE flap", draw: ({ shape }) => { rest(shape, 0.15); shape(turn(slice(0, 0.15, 0.14), 30, 0.15, 0), true); } }
  ], { xr: [-0.12, 0.46], yr: [-0.17, 0.09], title: "Four leading-edge devices in section", maxCols: 2 });
});

/* ---------- 5. flap increments and flapped area ---------- */
const FLAPS = { plain: [0.9, false], slotted: [1.3, false], fowler: [1.3, true], double: [1.6, true], triple: [1.9, true] };
let flapType = "fowler";
const flapArea = (e1, e2, lam) => (2 * (e2 - e1) * (1 - ((1 - lam) / 2) * (e1 + e2))) / (1 + lam);
const flap = figure("fig-flap", (host, { cc, sw, e1, e2, lam }) => {
  const [base, extends_] = FLAPS[flapType];
  const ratio = extends_ ? cc : 1;
  const sf = flapArea(e1, e2, lam);
  const dcl = base * ratio, cosL = Math.cos(rad(sw));
  const dCL = 0.9 * dcl * sf * cosL;
  legend(host, [["Flapped wing area", C.primary], ["Flap chord", C.blue], ["Extension", C.blue, true], ["Aileron band", C.amber, true]]);
  const w = Math.max(220, host.clientWidth);
  const cr = 0.5 / (1 + lam); // semi-span 1, aspect ratio 8
  const chord = (e) => cr * (1 - (1 - lam) * e);
  const xle = (e) => e * Math.tan(rad(sw)) - 0.7 * (chord(e) - cr);
  const xs = [0, e1, e2, 0.5, 0.9, 1].flatMap((e) => [xle(e), xle(e) + chord(e) * ratio]);
  const lo = Math.min(...xs), hi = Math.max(...xs);
  const s = Math.min(w - 24, 340 / (hi - lo));
  const { svg } = canvas(host, (hi - lo) * s + 28, "Plan view of a half wing with the flapped strip shaded");
  const ox = (w - s) / 2;
  const P = (e, x) => [ox + e * s, 14 + (x - lo) * s];
  const strip = (a, b, f0, f1) => [P(a, xle(a) + f0 * chord(a)), P(b, xle(b) + f0 * chord(b)), P(b, xle(b) + f1 * chord(b)), P(a, xle(a) + f1 * chord(a))];
  path(svg, strip(0, 1, 0, 1), { stroke: C.text, width: 2, fill: FILL, close: true });
  path(svg, strip(e1, e2, 0, 1), { stroke: C.primary, width: 1.5, fill: "rgba(0,220,130,0.18)", close: true });
  path(svg, strip(e1, e2, 0.7, 1), { stroke: C.blue, width: 1.5, fill: BLUEFILL, close: true });
  if (ratio > 1) path(svg, strip(e1, e2, 1, ratio), { stroke: C.blue, width: 1.5, dash: "5 4", close: true });
  path(svg, strip(0.5, 0.9, 0.74, 0.98), { stroke: C.amber, width: 1.75, dash: "6 4", close: true });
  const slope = 1 + (ratio - 1) * sf;
  return [
    ["Flapped-area ratio", fx(sf, 3)], ["Section increment", fx(dcl, 3)],
    ["Landing ΔC<sub>L max</sub>", fx(dCL, 3)], ["Takeoff, 60 to 80 %", `${fx(0.6 * dCL)} to ${fx(0.8 * dCL)}`],
    ["Landing Δα<sub>0L</sub>", `${fx(-15 * sf * cosL, 1)} deg`], ["Takeoff Δα<sub>0L</sub>", `${fx(-10 * sf * cosL, 1)} deg`],
    ["Slope ratio", fx(slope, 3)], ["Overlaps aileron band", e2 > 0.5 ? "Yes" : "No"]
  ];
});
if (flap) buttons(flap, "flap", "fowler", (key) => { flapType = key; });

/* ---------- 7. leading-edge increment ---------- */
figure("fig-lead", (host, { cf, br, sw }) => {
  const f = (b) => 7.11 * cf * b * b * Math.cos(rad(sw)) ** 2;
  legend(host, [["Roskam VI Eq. 8.30", C.primary], ["Torenbeek full-span slat range", C.amber]]);
  const p = plot(host, { x: [0, 1], y: [0, 1.5], xticks: range(0, 1, 0.2), yticks: range(0, 1.5, 0.25), height: 340, xlabel: "Device span ratio", ylabel: "Wing CL max increment", title: "Leading-edge device increment against span ratio", xfmt: (v) => v.toFixed(1), yfmt: (v) => v.toFixed(2) });
  el("rect", { x: p.sx(0.92), y: p.sy(0.9), width: p.sx(1) - p.sx(0.92), height: p.sy(0.5) - p.sy(0.9), fill: "rgba(245,158,11,0.35)", stroke: C.amber }, p.g);
  p.curve(sample(0, 1, 100, f), { width: 3 });
  p.dot(br, f(br), C.ink);
  return [["ΔC<sub>L max</sub>", fx(f(br), 3)], ["At span ratio 1", fx(f(1), 3)], ["cos² Λ", fx(Math.cos(rad(sw)) ** 2, 3)]];
});

/* ---------- 8. constructed lift curves ---------- */
let setting = "land";
const curve = figure("fig-curve", (host, { cl0, sf, cc, sw, le, al }) => {
  const slope0 = 0.08, a0 = -2, to = setting === "to";
  const k = sf * Math.cos(rad(sw));
  const dCL = 0.9 * 1.3 * cc * k * (to ? 0.7 : 1);
  const a0f = a0 + (to ? -10 : -15) * k;
  const slopef = slope0 * (1 + (cc - 1) * sf);
  const sets = [
    { name: "Clean", color: C.muted, a0, m: slope0, max: cl0 },
    { name: "Flaps", color: C.blue, a0: a0f, m: slopef, max: cl0 + dCL },
    { name: "Flaps and nose device", color: C.primary, a0: a0f, m: slopef, max: cl0 + dCL + le, dash: "8 5" }
  ].map((c) => ({ ...c, stall: c.max / c.m + c.a0 }));
  legend(host, [...sets.map((c) => [c.name, c.color, !!c.dash]), ["Approach angle limit", C.amber, true]]);
  const p = plot(host, { x: [-16, 36], y: [0, 4], xticks: range(-16, 32, 8), yticks: range(0, 4, 0.5), height: 420, xlabel: "Angle of attack, deg", ylabel: "Lift coefficient", title: "Lift curves clean, with flaps, and with a nose device", yfmt: (v) => v.toFixed(1) });
  line(p.g, p.sx(al), p.sy(0), p.sx(al), p.sy(4), C.amber, 1.5, "5 5");
  [sets[0], sets[2], sets[1]].forEach((c) => p.curve([[c.a0, 0], [c.stall, c.max]], { stroke: c.color, width: c.dash ? 2.5 : 3, dash: c.dash }));
  sets.forEach((c) => p.dot(c.stall, c.max, c.color));
  const at = (c) => (al > c.stall ? "Past stall" : fx(c.m * (al - c.a0)));
  return [
    ["Clean stall", `${fx(sets[0].max)} at ${fx(sets[0].stall, 1)} deg`],
    ["Flaps stall", `${fx(sets[1].max)} at ${fx(sets[1].stall, 1)} deg`],
    ["With nose device", `${fx(sets[2].max)} at ${fx(sets[2].stall, 1)} deg`],
    ["Clean C<sub>L</sub> at limit", at(sets[0])], ["Flapped C<sub>L</sub> at limit", at(sets[1])]
  ];
});
if (curve) buttons(curve, "set", "land", (key) => { setting = key; });

/* ---------- 9. slot effects schematic ---------- */
figure("fig-slot", (host) => {
  const w = Math.max(220, host.clientWidth);
  const xr = [-0.22, 1.3], s = Math.min(w - 16, 760) / (xr[1] - xr[0]);
  const { svg } = canvas(host, 0.62 * s + 24, "Three-element airfoil with five numbered slot effects");
  const ox = (w - (xr[1] - xr[0]) * s) / 2;
  const P = ([x, y]) => [ox + (x - xr[0]) * s, 12 + (0.26 - y) * s];
  const shape = (pts) => path(svg, pts.map(P), { stroke: C.text, width: 1.75, fill: FILL, close: true });
  const flow = (pts) => {
    path(svg, pts.map(P), { stroke: C.axis, width: 1.5 });
    const a = P(pts[pts.length - 2]), b = P(pts[pts.length - 1]);
    arrow(svg, ...a, ...b, C.axis, 1.5);
  };
  flow([[-0.22, 0.16], [0, 0.19], [0.3, 0.17], [0.7, 0.13], [1.0, 0.04], [1.28, -0.13]]);
  flow([[-0.22, -0.13], [-0.06, -0.075], [0.04, -0.005], [0.12, 0.055]]);
  flow([[0.5, -0.14], [0.68, -0.08], [0.77, -0.015], [0.86, -0.01], [0.95, -0.055]]);
  shape(element(-0.13, -0.05, 0.19, -30, 0.2));
  shape(element(0.05, 0.005, 0.72, 0, 0.14));
  shape(element(0.78, -0.045, 0.34, 30, 0.15));
  // wake leaving the main element above the flap
  path(svg, [[0.77, 0.005], [0.9, 0.025], [1.05, -0.03], [1.2, -0.11]].map(P), { stroke: C.amber, width: 2, dash: "5 4" });
  const r = w < 420 ? 9 : 11;
  [[1, 0.1, 0.105], [2, -0.04, 0.07], [3, 0.76, 0.075], [4, 1.14, -0.02], [5, 0.77, -0.11]].forEach(([n, x, y]) => {
    const [cx, cy] = P([x, y]);
    el("circle", { cx, cy, r, fill: C.panel, stroke: C.primary, "stroke-width": 1.5 }, svg);
    label(svg, cx, cy + 4, String(n), { anchor: "middle", fill: C.ink, size: 12, weight: 600 });
  });
});

/* ---------- 10. typical settings ---------- */
const TABLE = [
  ["Plain", 1.4, 1.6, 1.7, 2.0], ["Single slotted", 1.5, 1.7, 1.8, 2.2], ["Fowler", 2.0, 2.2, 2.5, 2.9],
  ["Double slotted", 1.7, 1.95, 2.3, 2.7], ["Triple slotted, slat", 2.4, 2.7, 3.2, 3.5]
];
figure("fig-settings", (host, { sw, req: need }) => {
  const k = Math.cos(rad(sw));
  legend(host, [["Takeoff range", C.blue], ["Landing range", C.primary], ["Required landing value", C.amber, true]]);
  const row = 56, w = Math.max(220, host.clientWidth);
  const height = row * TABLE.length + 44;
  const { svg } = canvas(host, height, "Typical maximum lift ranges by flap type");
  const sx = (v) => 14 + (v / 3.75) * (w - 28);
  range(0, 3.5, 0.5).forEach((v) => {
    line(svg, sx(v), 4, sx(v), height - 40, C.grid);
    if (w >= 420 || v % 1 === 0) label(svg, sx(v), height - 22, v.toFixed(1), { anchor: "middle" });
  });
  label(svg, w / 2, height - 4, "Wing CL max", { anchor: "middle", fill: C.text });
  TABLE.forEach(([name, a, b, c, d], i) => {
    const y = i * row + 8;
    const bar = (lo, hi, dy, color) => el("rect", { x: sx(lo * k), y: y + dy, width: sx(hi * k) - sx(lo * k), height: 10, rx: 3, fill: color }, svg);
    bar(a, b, 20, C.blue);
    bar(c, d, 34, C.primary);
    label(svg, 18, y + 12, name, { fill: C.ink });
  });
  line(svg, sx(need), 4, sx(need), height - 40, C.amber, 2, "6 5");
  const ok = TABLE.filter((r) => r[3] * k >= need).map((r) => r[0]);
  const maybe = TABLE.filter((r) => r[3] * k < need && r[4] * k >= need).map((r) => r[0]);
  return [
    ["cos Λ", fx(k, 3)], ["Whole landing range meets it", ok.join("; ") || "None"],
    ["Only the upper part meets it", maybe.join("; ") || "None"]
  ];
});

/* ---------- 11. flap system cost ---------- */
const SYSTEMS = [
  ["Single slotted, link and track", 6.3, 1140], ["Single slotted, hooked track", 8.9, 1540], ["Fixed vane and main", 9.4, 1715],
  ["Articulating vane and main", 10.75, 1800], ["Main and aft double slotted", 13.2, 2430], ["Triple slotted", 15.0, 2880]
];
figure("fig-cost", (host, { gw, a }) => {
  const scale = (gw / 250) ** 0.25;
  const rows = SYSTEMS.map(([name, unit, parts]) => {
    const wt = unit * a, pc = parts * scale;
    return { name, wt, pc, cost: 1.8881 * wt * pc ** 0.7 };
  });
  const base = rows[4].cost;
  const w = Math.max(220, host.clientWidth), row = 50;
  const { svg } = canvas(host, row * rows.length + 8, "Estimated manufacturing cost of six flap systems");
  const max = Math.max(...rows.map((r) => r.cost));
  const bw = w - 70;
  rows.forEach((r, i) => {
    const y = i * row + 4, len = (r.cost / max) * bw;
    label(svg, 2, y + 14, r.name, { fill: C.ink, size: w < 300 ? 11 : 13 });
    el("rect", { x: 2, y: y + 22, width: len, height: 16, rx: 3, fill: i === 4 ? C.amber : C.primary }, svg);
    label(svg, len + 10, y + 35, `${fx((100 * r.cost) / base, 0)} %`, { fill: C.text });
  });
  return [
    ["Part-count scale", fx(scale, 3)],
    ["Single, link and track", `${fx(rows[0].wt, 0)} lb, ${fx(rows[0].cost / 1e6, 2)} million`],
    ["Main and aft double", `${fx(rows[4].wt, 0)} lb, ${fx(rows[4].cost / 1e6, 2)} million`],
    ["Triple slotted", `${fx(rows[5].wt, 0)} lb, ${fx(rows[5].cost / 1e6, 2)} million`]
  ];
});

/* ---------- 12. short-field wing loading ---------- */
figure("fig-stol", (host, { va, cl, tw }) => {
  const vs = (va * KT) / 1.3, q = 0.5 * 0.002377 * vs * vs, ws = q * cl;
  const top = Math.max(40, Math.ceil((q * 12) / 20) * 20);
  legend(host, [["Allowed wing loading", C.primary], ["Mechanical limit 4.0", C.amber, true], ["Powered limit 12.0", C.red, true]]);
  const p = plot(host, { x: [0, 12.5], y: [0, top], xticks: range(0, 12, 2), yticks: range(0, top, top / 4), height: 340, xlabel: "Maximum lift coefficient", ylabel: "Wing loading, lb/ft²", title: "Wing loading allowed against maximum lift coefficient", yfmt: (v) => fx(v, 0) });
  line(p.g, p.sx(4), p.sy(0), p.sx(4), p.sy(top), C.amber, 1.5, "6 5");
  line(p.g, p.sx(12), p.sy(0), p.sx(12), p.sy(top), C.red, 1.5, "6 5");
  p.curve([[0, 0], [12, q * 12]], { width: 3 });
  p.dot(cl, ws, C.ink);
  return [
    ["Stall speed", `${fx(vs, 1)} ft/s`], ["Dynamic pressure", `${fx(q, 2)} lb/ft²`], ["Wing loading", `${fx(ws, 1)} lb/ft²`],
    ["C<sub>j</sub> at stall speed", fx((tw * ws) / q, 2)], ["Lift source", cl > 4 ? "Powered lift needed" : "Within mechanical range"]
  ];
});

figure("fig-powered", (host) => {
  const engine = (P, svg, x, y, wdt = 0.28) => path(svg, [[x, y + 0.05], [x + wdt, y + 0.035], [x + wdt, y - 0.035], [x, y - 0.05]].map(P), { stroke: C.text, width: 1.75, fill: C.panel, close: true });
  const jet = (P, svg, pts) => {
    path(svg, pts.map(P), { stroke: C.amber, width: 3.5 });
    arrow(svg, ...P(pts[pts.length - 2]), ...P(pts[pts.length - 1]), C.amber, 3);
  };
  const wing = (shape, to = 0.78) => shape(element(0, 0, to, 0, 0.16), false);
  cells(host, [
    { name: "Externally blown flap", draw: ({ shape, P, svg }) => {
      wing(shape); shape(element(0.8, -0.05, 0.3, 40), true);
      engine(P, svg, 0.12, -0.16);
      jet(P, svg, [[0.4, -0.16], [0.66, -0.15], [0.83, -0.11], [1.0, -0.2], [1.14, -0.34]]);
    } },
    { name: "Upper surface blowing", draw: ({ shape, P, svg }) => {
      wing(shape); shape(element(0.79, -0.025, 0.3, 45), true);
      engine(P, svg, 0.0, 0.16);
      jet(P, svg, [[0.28, 0.15], [0.55, 0.095], [0.8, 0.045], [0.93, -0.035], [1.08, -0.2], [1.13, -0.31]]);
    } },
    { name: "Internally blown flap", draw: ({ shape, P, svg }) => {
      wing(shape); shape(element(0.8, -0.04, 0.3, 40), true);
      jet(P, svg, [[0.2, 0.0], [0.5, 0.0], [0.74, 0.02], [0.9, -0.045], [1.1, -0.2]]);
    } },
    { name: "Jet flap", draw: ({ shape, P, svg }) => {
      shape(element(0, 0, 0.88, 0, 0.14), false);
      jet(P, svg, [[0.88, 0], [0.98, -0.05], [1.07, -0.15], [1.13, -0.3]]);
    } }
  ], { xr: [-0.05, 1.18], yr: [-0.37, 0.22], title: "Four powered-lift concepts", maxCols: 2 });
});

/* ---------- 14. Reynolds number regimes ---------- */
figure("fig-re", (host) => {
  const rows = [
    ["No reattachment, below 70k", 1e4, 7e4, C.red],
    ["Plateau, 40k to 100k (Selig)", 4e4, 1e5, C.violet],
    ["Hysteresis, 80k to 150k (Selig)", 8e4, 1.5e5, C.amber],
    ["Bubble avoidable, above 500k", 5e5, 1e7, C.blue],
    ["CL max still rising to 6M-12M", 5e5, 6e6, C.primary]
  ];
  const w = Math.max(220, host.clientWidth), row = 44, height = rows.length * row + 40;
  const { svg } = canvas(host, height, "Chord Reynolds number regimes on a log scale");
  const sx = (re) => 20 + ((Math.log10(re) - 4) / 3.1) * (w - 40);
  [[1e4, "10k"], [1e5, "100k"], [1e6, "1M"], [1e7, "10M"]].forEach(([v, t]) => {
    line(svg, sx(v), 4, sx(v), height - 34, C.grid);
    label(svg, sx(v), height - 18, t, { anchor: "middle" });
  });
  rows.forEach(([name, a, b, color], i) => {
    const y = i * row + 4;
    label(svg, 4, y + 14, name, { fill: C.ink, size: w < 300 ? 11 : 13 });
    el("rect", { x: sx(a), y: y + 22, width: sx(b) - sx(a), height: 12, rx: 3, fill: color }, svg);
  });
  // the rise continues, less certainly, out to about 12 million
  line(svg, sx(6e6), 4 * row + 32, sx(1.2e7), 4 * row + 32, C.primary, 3, "4 4");
  label(svg, w / 2, height - 2, "Chord Reynolds number", { anchor: "middle", fill: C.text });
});
