// Figures for the tips and laminar flow note. Shared helpers draw plain SVG at the real width.
import { C, rad, fx, el, label, line, path, arrow, canvas, legend, plot, range, sample, figure } from "../../assets/series.js";

const FILL = "rgba(0,220,130,0.10)";

/* ---------- flow around the tips, front view ---------- */
figure("fig-tipflow", (host) => {
  const H = 190;
  const { svg, width } = canvas(host, H, "Front view of a wing with air escaping around both tips from the lower to the upper surface");
  const y = 95, x1 = 56, x2 = width - 56;
  path(svg, [[x1, y], [width / 2, y - 6], [x2, y], [width / 2, y + 6]], { stroke: C.text, fill: FILL, width: 1.5, close: true });
  label(svg, width / 2, 28, "lower pressure", { anchor: "middle", fill: C.blue, size: 12 });
  label(svg, width / 2, H - 20, "higher pressure", { anchor: "middle", fill: C.amber, size: 12 });
  for (const [tx, s] of [[x1, -1], [x2, 1]]) {
    for (const r of [18, 34]) {
      const pts = range(0, 20, 1).map((i) => {
        const a = Math.PI / 2 - (Math.PI * i) / 20;
        return [tx + s * r * Math.cos(a), y + r * Math.sin(a)];
      });
      path(svg, pts, { stroke: C.primary, width: 1.75 });
      arrow(svg, tx, y - r, tx - s * 12, y - r, C.primary, 1.75);
    }
  }
  for (const f of [0.3, 0.5, 0.7]) {
    const x = x1 + (x2 - x1) * f;
    arrow(svg, x, y - 52, x, y - 16, C.blue, 1.25);
    arrow(svg, x, y + 52, x, y + 16, C.amber, 1.25);
  }
});

/* ---------- tip shapes seen nose-on ---------- */
figure("fig-tips", (host) => {
  const w = Math.max(220, host.clientWidth);
  const cols = w < 560 ? 2 : 4, rows = 4 / cols, cell = 100;
  const { svg, width } = canvas(host, rows * cell, "Rounded, sharp, cut-off and Hoerner wing tips seen from the front");
  const cw = width / cols, t = 34;
  ["Rounded", "Sharp", "Cut-off", "Hoerner"].forEach((name, i) => {
    const x0 = (i % cols) * cw + 10, y0 = Math.floor(i / cols) * cell + 18;
    const len = Math.min(cw - 24, 150), xe = x0 + len, top = y0, bot = y0 + t, mid = y0 + t / 2;
    let pts;
    if (name === "Rounded") {
      const arc = range(0, 16, 1).map((k) => { const a = -Math.PI / 2 + (Math.PI * k) / 16; return [xe - t / 2 + (t / 2) * Math.cos(a), mid + (t / 2) * Math.sin(a)]; });
      pts = [[x0, top], ...arc, [x0, bot]];
    } else if (name === "Sharp") pts = [[x0, top], [xe - 34, top], [xe, mid], [xe - 34, bot], [x0, bot]];
    else if (name === "Cut-off") pts = [[x0, top], [xe, top], [xe, bot], [x0, bot]];
    else pts = [[x0, top], [xe, top], [xe - t / Math.tan(rad(30)), bot], [x0, bot]];
    path(svg, pts, { stroke: C.primary, fill: FILL, width: 2 });
    label(svg, x0 + len / 2, bot + 26, name, { anchor: "middle", fill: C.text, size: 13 });
  });
});

/* ---------- winglet forces, plan view ---------- */
figure("fig-winglet", (host) => {
  legend(host, [["Free stream", C.muted, true], ["Local flow", C.blue], ["Winglet lift", C.primary], ["Forward component", C.amber]]);
  const H = 260;
  const { svg, width } = canvas(host, H, "Plan view of a winglet section showing inward-angled local flow and a lift vector tilted forward");
  const cx = Math.min(width * 0.6, width - 70), cy = 90, ch = Math.min(150, width * 0.4);
  const th = rad(22), c = Math.cos(th), s = Math.sin(th), V = Math.min(90, cx - 24 - ch / 4), Lf = 120;
  const half = (x) => ch * 0.22 * Math.sqrt(x) * (1 - x);
  const foil = [
    ...range(0, 20, 1).map((i) => [cx - ch / 2 + (i / 20) * ch, cy - 0.4 * half(i / 20)]),
    ...range(0, 20, 1).map((i) => [cx - ch / 2 + (1 - i / 20) * ch, cy + half(1 - i / 20)])
  ];
  path(svg, foil, { stroke: C.text, fill: "rgba(148,163,184,0.18)", width: 1.5, close: true });
  const ox = cx - ch / 4, oy = cy;
  line(svg, ox - V - 10, 46, ox - 18, 46, C.muted, 1.5, "5 4");
  arrow(svg, ox - 24, 46, ox - 8, 46, C.muted, 1.5);
  arrow(svg, ox - V * c - 4, oy - V * s - 4, ox - 4 * c, oy - 4 * s, C.blue, 2);
  arrow(svg, ox, oy, ox - Lf * s, oy + Lf * c, C.primary, 2.5);
  arrow(svg, ox, oy, ox - Lf * s, oy, C.amber, 2.5);
  line(svg, ox - Lf * s, oy, ox - Lf * s, oy + Lf * c, C.axis, 1, "3 3");
  arrow(svg, width - 20, 20, width - 70, 20, C.text, 1.25);
  label(svg, width - 76, 24, "flight", { anchor: "end", fill: C.text, size: 12 });
  label(svg, width / 2, H - 8, "wing root is downward", { anchor: "middle", size: 12 });
});

/* ---------- nonplanar span efficiencies ---------- */
const SHAPES = [
  ["Planar, elliptic", 1.00, [[[-1, 0], [1, 0]]]],
  ["Dihedral", 1.03, [[[-1, 0.4], [0, 0], [1, 0.4]]]],
  ["Diamond", 1.05, [[[-1, 0.2], [0, 0.4], [1, 0.2], [0, 0], [-1, 0.2]]]],
  ["Forked tips", 1.32, [[[-1, 0.4], [-0.5, 0.2], [-1, 0]], [[-0.5, 0.2], [0.5, 0.2]], [[1, 0.4], [0.5, 0.2], [1, 0]]]],
  ["X-wing", 1.33, [[[-1, 0.4], [1, 0]], [[-1, 0], [1, 0.4]]]],
  ["Biplane", 1.36, [[[-1, 0], [1, 0]], [[-1, 0.4], [1, 0.4]]]],
  ["End plates", 1.38, [[[-1, 0.2], [1, 0.2]], [[-1, 0], [-1, 0.4]], [[1, 0], [1, 0.4]]]],
  ["Winglets", 1.41, [[[-1, 0.4], [-1, 0], [1, 0], [1, 0.4]]]],
  ["C-wing", 1.45, [[[-0.7, 0.4], [-1, 0.4], [-1, 0], [1, 0], [1, 0.4], [0.7, 0.4]]]],
  ["Box plane", 1.46, [[[-1, 0], [1, 0], [1, 0.4], [-1, 0.4], [-1, 0]]]]
];
figure("fig-nonplanar", (host) => {
  const row = 40;
  const { svg, width } = canvas(host, SHAPES.length * row + 30, "Bar chart of span efficiency for ten front-view shapes");
  const x0 = 62, x1 = width - 6, sx = (e) => x0 + ((e - 0.9) / 0.6) * (x1 - x0);
  SHAPES.forEach(([name, e, strokes], i) => {
    const y = i * row;
    strokes.forEach((s) => path(svg, s.map(([a, b]) => [28 + a * 24, y + 28 - b * 24]), { stroke: C.text, width: 1.75 }));
    label(svg, x0, y + 16, name, { fill: C.text, size: 12 });
    label(svg, x1, y + 16, fx(e, 2), { anchor: "end", fill: C.ink, size: 12 });
    el("rect", { x: x0, y: y + 22, width: Math.max(0, sx(e) - x0), height: 9, rx: 2, fill: i ? C.primary : C.muted }, svg);
  });
  line(svg, sx(1), 0, sx(1), SHAPES.length * row, C.amber, 1.25, "4 3");
  for (const v of [0.9, 1.2, 1.5]) label(svg, sx(v), SHAPES.length * row + 20, fx(v, 1), { anchor: v === 0.9 ? "start" : v === 1.5 ? "end" : "middle", size: 12 });
});

/* ---------- swept wing transition paths ---------- */
figure("fig-paths", (host) => {
  legend(host, [["Attachment line", C.blue], ["Crossflow zone", C.amber], ["TS wave zone", C.primary], ["Turbulence from body", C.red]]);
  const w = Math.max(220, host.clientWidth), s = Math.min(620, w - 8);
  const H = s * 0.7 + 20;
  const { svg, width } = canvas(host, H, "Swept half wing with attachment line, crossflow zone near the leading edge, wave zone behind and body contamination");
  const x0 = (width - s) / 2, X = (u) => x0 + u * s, Y = (v) => 10 + v * s;
  const xr = 0.14, xt = 0.97, le = (e) => 0.1 + 0.34 * e, ch = (e) => 0.34 - 0.22 * e;
  const pt = (e, f) => [X(xr + (xt - xr) * e), Y(le(e) + f * ch(e))];
  const zone = (a, b, fill) => path(svg, [pt(0, a), pt(1, a), pt(1, b), pt(0, b)], { stroke: "none", fill, close: true });
  zone(0, 0.18, "rgba(245,158,11,0.35)");
  zone(0.18, 0.55, "rgba(0,220,130,0.22)");
  path(svg, [pt(0, 0), pt(1, 0), pt(1, 1), pt(0, 1)], { stroke: C.text, width: 1.5, close: true });
  el("rect", { x: X(0.02), y: Y(0), width: s * 0.12, height: s * 0.68, rx: s * 0.06, fill: "rgba(148,163,184,0.2)", stroke: C.muted }, svg);
  line(svg, ...pt(0, 0), ...pt(1, 0), C.blue, 4);
  const [ax, ay] = pt(0, -0.09), [bx, by] = pt(0.45, -0.09);
  arrow(svg, ax, ay, bx, by, C.red, 2);
  for (const e of [0.2, 0.4, 0.6, 0.8]) {
    const [px, py] = pt(e, 0.03), [qx, qy] = pt(e + 0.05, 0.15);
    line(svg, px, py, qx, qy, C.amber, 2);
  }
  arrow(svg, X(0.8), Y(0.03), X(0.8), Y(0.2), C.text, 1.5);
  label(svg, X(0.8) + 8, Y(0.11), "flow", { fill: C.text, size: 12 });
});

/* ---------- sweep thresholds ---------- */
const G = C.primary, M = C.amber, V = C.violet;
const SWEEPS = [
  ["Braslow: extent", [[0, 18, G], [18, 40, V]]],
  ["Torenbeek: NLF runs", [[0, 18, G]]],
  ["Gray: radius limits", [[20, 25, M], [25, 40, V]]],
  ["Anscombe: striations", [[25, 30, M], [30, 40, V]]],
  ["Torenbeek: mechanism", [[0, 25, G], [25, 40, V]]],
  ["Joslin: summary", [[0, 10, G], [10, 30, M], [30, 40, V]]]
];
figure("fig-sweep", (host) => {
  legend(host, [["Unaffected or TS", G], ["Onset band or mixed", M], ["Crossflow limited", V], ["CRM, 37 deg", C.red, true]]);
  const row = 42, H = SWEEPS.length * row + 44;
  const { svg, width } = canvas(host, H, "Sweep ranges reported by several sources on a common axis from 0 to 40 degrees");
  const sx = (d) => 6 + (d / 40) * (width - 16);
  for (const d of [0, 10, 20, 30, 40]) {
    line(svg, sx(d), 0, sx(d), SWEEPS.length * row, C.grid);
    label(svg, sx(d), SWEEPS.length * row + 18, String(d), { anchor: d === 0 ? "start" : d === 40 ? "end" : "middle", size: 12 });
  }
  label(svg, width / 2, H - 6, "Sweep, deg", { anchor: "middle", fill: C.text, size: 12 });
  SWEEPS.forEach(([name, spans], i) => {
    label(svg, sx(0), i * row + 16, name, { fill: C.text, size: 12 });
    spans.forEach(([a, b, color]) => el("rect", { x: sx(a), y: i * row + 23, width: sx(b) - sx(a), height: 11, fill: color, opacity: 0.85 }, svg));
  });
  line(svg, sx(37.4), 0, sx(37.4), SWEEPS.length * row, C.red, 1.5, "5 4");
});

/* ---------- pressure shaping, qualitative ---------- */
figure("fig-pressure", (host) => {
  legend(host, [["Conventional", C.amber], ["Shaped for NLF", C.blue]]);
  const p = plot(host, { x: [0, 1], y: [0, 1.2], xlabel: "Chord station, x/c", ylabel: "Suction (no scale)", xticks: [0, 0.2, 0.4, 0.6, 0.8, 1], yticks: [], height: 280, title: "Qualitative suction distributions of a conventional and a laminar flow section; dots mark where transition is expected", xfmt: (v) => fx(v, 1) });
  p.curve([[0, 0], [0.02, 0.75], [0.05, 1.02], [0.09, 1.06], [0.2, 0.87], [0.4, 0.64], [0.6, 0.45], [0.8, 0.26], [1, 0.05]], { stroke: C.amber });
  p.curve([[0, 0], [0.02, 0.38], [0.06, 0.52], [0.15, 0.6], [0.3, 0.68], [0.45, 0.76], [0.52, 0.76], [0.6, 0.64], [0.75, 0.42], [1, 0.05]], { stroke: C.blue });
  p.dot(0.09, 1.06, C.amber);
  p.dot(0.52, 0.76, C.blue);
});

/* ---------- hybrid laminar flow control layout ---------- */
figure("fig-hlfc", (host) => {
  legend(host, [["Suction box", C.amber], ["Shaped for laminar flow", C.primary], ["Turbulent", C.muted], ["Krueger shield, extended", C.blue, true]]);
  const w = Math.max(220, host.clientWidth), s = Math.min(760, w - 40);
  const H = s * 0.2 + 64;
  const { svg, width } = canvas(host, H, "Wing section with a suction leading edge ahead of the front spar and natural laminar flow between the spars");
  const x0 = (width - s) / 2, X = (x) => x0 + x * s, Y = (z) => 20 + s * 0.07 - z * s;
  const half = (x) => 0.6 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
  const xs = range(0, 60, 1).map((i) => (i / 60) ** 2);
  const up = xs.map((x) => [X(x), Y(half(x))]), lo = xs.map((x) => [X(x), Y(-half(x))]);
  path(svg, [...up, ...lo.reverse()], { stroke: C.text, fill: "rgba(148,163,184,0.1)", width: 1.25, close: true });
  const seg = (a, b, color) => path(svg, range(0, 24, 1).map((i) => { const x = a + ((b - a) * i) / 24; return [X(x), Y(half(x))]; }), { stroke: color, width: 4.5 });
  seg(0, 0.15, C.amber);
  seg(0.15, 0.65, C.primary);
  seg(0.65, 1, C.muted);
  for (const x of [0.03, 0.07, 0.11]) arrow(svg, X(x), Y(half(x)) - 14, X(x), Y(half(x)) + 12, C.amber, 1.25);
  for (const x of [0.15, 0.65]) line(svg, X(x), Y(half(x)), X(x), Y(-half(x)), C.ink, 2);
  path(svg, [[X(0.1), Y(-half(0.1))], [X(0.02), Y(-0.09)], [X(-0.02), Y(-0.055)]], { stroke: C.blue, width: 2.5, dash: "5 4" });
  label(svg, X(0.15), H - 8, "front spar", { anchor: "middle", fill: C.text, size: 12 });
  label(svg, X(0.65), H - 8, "rear spar", { anchor: "middle", fill: C.text, size: 12 });
});

/* ---------- 1. span ratio ---------- */
figure("fig-span", (host, { r }) => {
  legend(host, [["Induced drag ratio", C.primary], ["Root bending moment ratio", C.blue]]);
  const p = plot(host, { x: [0.8, 1.3], y: [0.4, 1.6], xlabel: "Span ratio b/b0", ylabel: "Ratio to baseline", xticks: range(0.8, 1.3, 0.1), yticks: range(0.4, 1.6, 0.2), height: 340, title: "Induced drag and root bending moment against span ratio", xfmt: (v) => fx(v, 1), yfmt: (v) => fx(v, 1) });
  p.curve(sample(0.8, 1.3, 80, (x) => 1 / (x * x)), { stroke: C.primary });
  p.curve(sample(0.8, 1.3, 2, (x) => x), { stroke: C.blue });
  line(p.g, p.sx(r), p.m.t, p.sx(r), p.height - p.m.b, C.axis, 1, "4 3");
  p.dot(r, 1 / (r * r), C.primary);
  p.dot(r, r, C.blue);
  return [["Induced drag ratio", fx(1 / (r * r), 3)], ["Change in induced drag", `${fx((1 / (r * r) - 1) * 100, 1)} %`], ["Aspect ratio at fixed area", `× ${fx(r * r, 3)}`], ["Root moment ratio", fx(r, 3)]];
});

/* ---------- 2. centre of lift ---------- */
const evOf = (x) => 1 / (4.5 * x * x - 12 * x + 9);
const sameRoot = (x) => (9 / 16) * x * x * (4.5 * x * x - 12 * x + 9);
figure("fig-centroid", (host, { x }) => {
  legend(host, [["Span efficiency", C.primary], ["Drag ratio, equal root moment", C.blue]]);
  const p = plot(host, { x: [0.9, 1.6], y: [0.4, 2], xlabel: "π × centre of lift", ylabel: "Value", xticks: range(0.9, 1.6, 0.1), yticks: range(0.4, 2, 0.4), height: 340, title: "Span efficiency and equal root moment induced drag against centre of lift", xfmt: (v) => fx(v, 1), yfmt: (v) => fx(v, 1) });
  line(p.g, p.sx(4 / 3), p.m.t, p.sx(4 / 3), p.height - p.m.b, C.muted, 1, "4 3");
  p.curve(sample(0.9, 1.6, 100, evOf), { stroke: C.primary });
  p.curve(sample(0.9, 1.6, 100, sameRoot), { stroke: C.blue });
  p.dot(x, evOf(x), C.primary);
  p.dot(x, sameRoot(x), C.blue);
  return [["Centre of lift, semispan fraction", fx(x / Math.PI, 3)], ["Span efficiency", fx(evOf(x), 3)], ["Span for equal root moment", `× ${fx(4 / 3 / x, 3)}`], ["Induced drag vs elliptic", fx(sameRoot(x), 3)]];
});

/* ---------- 3. effective aspect ratio ---------- */
figure("fig-aeff", (host, { hb, a }) => {
  legend(host, [["End plate", C.amber], ["Winglet", C.primary], ["Expert winglet", C.blue, true]]);
  const plate = (h) => 1 + 1.9 * h, wl = (h) => (1 + h) ** 2, ex = (h) => (1 + 1.25 * h) ** 2;
  const p = plot(host, { x: [0, 0.2], y: [1, 1.6], xlabel: "Height over span, h/b", ylabel: "Effective A / A", xticks: range(0, 0.2, 0.05), yticks: range(1, 1.6, 0.1), height: 340, title: "Effective aspect ratio ratio against tip surface height", xfmt: (v) => fx(v, 2), yfmt: (v) => fx(v, 1) });
  p.curve(sample(0, 0.2, 2, plate), { stroke: C.amber });
  p.curve(sample(0, 0.2, 40, wl), { stroke: C.primary });
  p.curve(sample(0, 0.2, 40, ex), { stroke: C.blue, dash: "6 4" });
  for (const [f, c] of [[plate, C.amber], [wl, C.primary], [ex, C.blue]]) p.dot(hb, f(hb), c, 4);
  return [["End plate effective A", fx(a * plate(hb), 2)], ["Winglet effective A", fx(a * wl(hb), 2)], ["Expert effective A", fx(a * ex(hb), 2)], ["Winglet induced drag ratio", fx(1 / wl(hb), 3)]];
});

/* ---------- 4. component to airplane ---------- */
figure("fig-share", (host, { r, f, p: pen }) => {
  const net = (share) => (r / 100) * share - pen;
  const p = plot(host, { x: [20, 90], y: [-5, 25], xlabel: "Induced share of drag, %", ylabel: "Net drag saving, %", xticks: range(20, 90, 10), yticks: range(-5, 25, 5), height: 340, title: "Net airplane drag saving against the induced share of total drag" });
  line(p.g, p.sx(20), p.sy(0), p.sx(90), p.sy(0), C.muted, 1.25);
  p.curve(sample(20, 90, 2, net), { stroke: C.primary });
  p.dot(f, net(f), C.primary);
  const n = net(f) / 100;
  return [["Saving before penalty", `${fx((r * f) / 100, 2)} %`], ["Net drag saving", `${fx(net(f), 2)} %`], ["Gain in L/D", `${fx((n / (1 - n)) * 100, 2)} %`]];
});

/* ---------- 5. biplane ---------- */
figure("fig-biplane", (host, { k, mu, r }) => {
  const s = k * mu; // the chart ordinate is sigma * b1 / b2
  const ratio = (x) => (mu * mu + 2 * s * mu * x + x * x) / (mu * mu * (1 + x) ** 2);
  const p = plot(host, { x: [0, 1.5], y: [0, 2.5], xlabel: "Lift ratio L2/L1", ylabel: "Drag vs monoplane", xticks: range(0, 1.5, 0.25), yticks: range(0, 2.5, 0.5), height: 340, title: "Biplane induced drag relative to a monoplane against lift split", xfmt: (v) => fx(v, 2), yfmt: (v) => fx(v, 1) });
  line(p.g, p.sx(0), p.sy(1), p.sx(1.5), p.sy(1), C.muted, 1, "4 3");
  p.curve(sample(0, 1.5, 120, ratio), { stroke: C.primary });
  p.dot(r, ratio(r), C.primary);
  const den = 1 - s * mu;
  const best = den > 1e-9 ? (mu * (mu - s)) / den : null;
  return [["Interference factor σ", fx(s, 3)], ["Drag vs monoplane", fx(ratio(r), 3)], ["Span efficiency", fx(1 / ratio(r), 3)], ["Best lift ratio", best === null ? "any" : fx(best, 3)]];
});

/* ---------- 6. friction with transition ---------- */
figure("fig-friction", (host, { lg, x }) => {
  legend(host, [["Weighted average", C.primary], ["Pogosyan Eq. 32", C.blue]]);
  const Re = 10 ** lg;
  const lam = 1.328 / Math.sqrt(Re), turb = 0.455 / lg ** 2.58, k = turb / lam;
  const weighted = (t) => 1 - t * (1 - 1 / k);
  const pog = (t) => (1 - t + (40 / Re ** (2 / 3)) * t ** (5 / 8)) ** 0.8;
  const p = plot(host, { x: [0, 0.7], y: [0, 1.2], xlabel: "Transition station x/c", ylabel: "Cf / turbulent Cf", xticks: range(0, 0.7, 0.1), yticks: range(0, 1.2, 0.2), height: 340, title: "Friction coefficient relative to turbulent against transition station", xfmt: (v) => fx(v, 1), yfmt: (v) => fx(v, 1) });
  p.curve(sample(0, 0.7, 60, weighted), { stroke: C.primary });
  p.curve(sample(0, 0.7, 60, pog), { stroke: C.blue });
  p.dot(x, weighted(x), C.primary);
  p.dot(x, pog(x), C.blue);
  return [["Laminar Cf", fx(lam, 6)], ["Turbulent Cf", fx(turb, 5)], ["Turbulent over laminar", fx(k, 2)], ["Weighted ratio", fx(weighted(x), 3)], ["Pogosyan ratio", fx(pog(x), 3)]];
});

/* ---------- 7. step and gap tolerance ---------- */
figure("fig-tolerance", (host, { re }) => {
  legend(host, [["Forward-facing step", C.primary], ["Aft-facing step", C.amber]]);
  const inch = (R, millions) => (R / (millions * 1e6)) * 12; // feet to inches
  const p = plot(host, { x: [0.5, 5], y: [0, 50], xlabel: "Unit Reynolds, millions/ft", ylabel: "Height, 0.001 in.", xticks: [0.5, 1, 2, 3, 4, 5], yticks: range(0, 50, 10), height: 340, title: "Allowable step height against unit Reynolds number" });
  p.curve(sample(0.5, 5, 120, (u) => inch(1800, u) * 1000), { stroke: C.primary });
  p.curve(sample(0.5, 5, 120, (u) => inch(900, u) * 1000), { stroke: C.amber });
  p.dot(re, inch(1800, re) * 1000, C.primary);
  p.dot(re, inch(900, re) * 1000, C.amber);
  return [["Forward step", `${fx(inch(1800, re), 4)} in.`], ["Aft step", `${fx(inch(900, re), 4)} in.`], ["Gap across flow", `${fx(inch(15000, re), 3)} in.`], ["Gap along flow", `${fx(inch(15000, re) / 7, 4)} in.`]];
});
