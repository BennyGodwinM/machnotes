// Interactive figures for the wing planform note. Plain SVG, no libraries.
// Charts are drawn at the container's real pixel width so type never shrinks.
const NS = "http://www.w3.org/2000/svg";
const C = {
  primary: "#00dc82", blue: "#60a5fa", amber: "#f59e0b", red: "#f87171", violet: "#a78bfa",
  ink: "#f8fafc", text: "#cbd5e1", muted: "#94a3b8", grid: "#1e293b", axis: "#475569", panel: "#121212"
};
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
const fx = (v, d = 2) => (Number.isFinite(v) ? v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }) : "n/a");

function el(name, attrs = {}, parent) {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  parent?.appendChild(n);
  return n;
}
function label(svg, x, y, str, { anchor = "start", fill = C.muted, size = 13, weight = 400, rotate } = {}) {
  const t = el("text", { x, y, fill, "text-anchor": anchor, "font-size": size, "font-weight": weight }, svg);
  if (rotate) t.setAttribute("transform", `rotate(${rotate} ${x} ${y})`);
  t.textContent = str;
  return t;
}
const line = (svg, x1, y1, x2, y2, stroke = C.axis, width = 1, dash) =>
  el("line", { x1, y1, x2, y2, stroke, "stroke-width": width, ...(dash && { "stroke-dasharray": dash }) }, svg);
const path = (svg, pts, { stroke = C.primary, width = 2.5, fill = "none", dash, close } = {}) =>
  el("path", {
    d: pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(2)},${p[1].toFixed(2)}`).join("") + (close ? "Z" : ""),
    stroke, fill, "stroke-width": width, "stroke-linejoin": "round", "stroke-linecap": "round", ...(dash && { "stroke-dasharray": dash })
  }, svg);
function arrow(svg, x1, y1, x2, y2, stroke, width = 2) {
  const a = Math.atan2(y2 - y1, x2 - x1), h = 9;
  line(svg, x1, y1, x2 - Math.cos(a) * h * 0.6, y2 - Math.sin(a) * h * 0.6, stroke, width);
  path(svg, [[x2, y2], [x2 - h * Math.cos(a - 0.42), y2 - h * Math.sin(a - 0.42)], [x2 - h * Math.cos(a + 0.42), y2 - h * Math.sin(a + 0.42)]], { stroke, fill: stroke, width: 1, close: true });
}
function canvas(host, height, title) {
  const width = Math.max(220, host.clientWidth);
  return { svg: el("svg", { viewBox: `0 0 ${width} ${height}`, width, height, role: "img", "aria-label": title }, host), width, height };
}
function legend(host, items) {
  const d = document.createElement("div");
  d.className = "wp-legend";
  d.innerHTML = items.map(([name, color, dash]) => `<span><i class="${dash ? "dash" : ""}" style="color:${color}"></i><span>${name}</span></span>`).join("");
  host.appendChild(d);
}

// A framed x/y plot. Returns scale functions; series are clipped to the frame.
let clipId = 0;
function plot(host, { x, y, xlabel, ylabel, xticks, yticks, height = 380, title, xfmt = String, yfmt = String }) {
  const { svg, width } = canvas(host, height, title);
  const m = { l: width < 420 ? 56 : 60, r: 28, t: 16, b: 52 };
  const sx = (v) => m.l + ((v - x[0]) / (x[1] - x[0])) * (width - m.l - m.r);
  const sy = (v) => height - m.b - ((v - y[0]) / (y[1] - y[0])) * (height - m.t - m.b);
  const skip = width < 520 ? 2 : 1;
  xticks.forEach((v, i) => {
    line(svg, sx(v), m.t, sx(v), height - m.b, C.grid);
    if (i % skip === 0) label(svg, sx(v), height - m.b + 20, xfmt(v), { anchor: "middle" });
  });
  yticks.forEach((v) => {
    line(svg, m.l, sy(v), width - m.r, sy(v), C.grid);
    label(svg, m.l - 10, sy(v) + 4, yfmt(v), { anchor: "end" });
  });
  line(svg, m.l, height - m.b, width - m.r, height - m.b);
  line(svg, m.l, m.t, m.l, height - m.b);
  label(svg, (m.l + width - m.r) / 2, height - 8, xlabel, { anchor: "middle", fill: C.text });
  label(svg, 12, (m.t + height - m.b) / 2, ylabel, { anchor: "middle", fill: C.text, rotate: -90 });
  const id = `wp-clip-${++clipId}`;
  const clip = el("clipPath", { id }, el("defs", {}, svg));
  el("rect", { x: m.l, y: m.t, width: width - m.l - m.r, height: height - m.t - m.b }, clip);
  const g = el("g", { "clip-path": `url(#${id})` }, svg);
  return {
    svg, g, sx, sy, width, height, m,
    curve: (pts, opt) => path(g, pts.filter((p) => Number.isFinite(p[1])).map((p) => [sx(p[0]), sy(p[1])]), opt),
    dot: (px, py, color, r = 5) => el("circle", { cx: sx(px), cy: sy(py), r, fill: color, stroke: "#000", "stroke-width": 2 }, g)
  };
}
const range = (a, b, step) => Array.from({ length: Math.round((b - a) / step) + 1 }, (_, i) => +(a + i * step).toFixed(6));
const sample = (a, b, n, f) => Array.from({ length: n + 1 }, (_, i) => { const x = a + ((b - a) * i) / n; return [x, f(x)]; });

// Wire sliders to a draw function and redraw on resize.
function figure(id, draw, { units = {} } = {}) {
  const root = document.getElementById(id);
  if (!root) return;
  const host = root.querySelector(".wp-canvas");
  const controls = root.querySelector(".wp-controls");
  const readout = root.querySelector(".wp-readout");
  if (controls) { // controls beside the chart on wide screens
    const grid = document.createElement("div"), side = document.createElement("div"), main = document.createElement("div");
    grid.className = "wp-toolgrid";
    main.style.minWidth = "0";
    root.insertBefore(grid, controls);
    side.append(controls, ...root.querySelectorAll(".wp-presets"));
    main.append(host, ...(readout ? [readout] : []));
    grid.append(side, main);
  }
  const inputs = [...root.querySelectorAll("input[data-k]")];
  const render = () => {
    const v = {};
    for (const i of inputs) {
      v[i.dataset.k] = +i.value;
      const places = (i.step.split(".")[1] || "").length;
      i.closest("label").querySelector("output").textContent = fx(+i.value, places) + (units[i.dataset.k] ?? "");
    }
    host.replaceChildren();
    const items = draw(host, v) || [];
    if (readout) readout.innerHTML = items.map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join("");
  };
  inputs.forEach((i) => i.addEventListener("input", render));
  let last = 0;
  new ResizeObserver(() => { if (Math.abs(host.clientWidth - last) > 1) { last = host.clientWidth; render(); } }).observe(host);
  render();
  return { root, inputs, render };
}

/* ---------- 2. reference trapezoid ---------- */
function geometry({ S, A, lam, sw }) {
  const b = Math.sqrt(A * S), cr = (2 * S) / (b * (1 + lam)), ct = lam * cr;
  const cbar = (2 / 3) * cr * ((1 + lam + lam * lam) / (1 + lam));
  const ybar = (b / 6) * ((1 + 2 * lam) / (1 + lam));
  const k = ((4 / A) * (1 - lam)) / (1 + lam);
  const tle = Math.tan(rad(sw)) + 0.25 * k;
  return { b, cr, ct, cbar, ybar, le: deg(Math.atan(tle)), mid: deg(Math.atan(tle - 0.5 * k)) };
}
const planform = figure("fig-planform", (host, v) => {
  const g = geometry(v);
  legend(host, [["Reference wing", C.text], ["Quarter-chord line", C.primary, true], ["Mean aerodynamic chord", C.amber]]);
  const { svg, width, height } = canvas(host, Math.min(360, Math.max(240, host.clientWidth * 0.7)), "Plan view of the reference trapezoidal wing");
  const half = g.b / 2, tle = Math.tan(rad(g.le));
  const xs = [0, g.cr, tle * half, tle * half + g.ct];
  const xmin = Math.min(...xs), xmax = Math.max(...xs);
  const scale = Math.min((width - 80) / g.b, (height - 90) / (xmax - xmin));
  const cx = width / 2, top = 28 + (height - 90 - (xmax - xmin) * scale) / 2;
  const P = (y, x) => [cx + y * scale, top + (x - xmin) * scale];
  const tx = tle * half;
  path(svg, [P(0, 0), P(half, tx), P(half, tx + g.ct), P(0, g.cr), P(-half, tx + g.ct), P(-half, tx)], { stroke: C.text, width: 2, fill: "rgba(148,163,184,0.10)", close: true });
  line(svg, cx, 12, cx, height - 48, C.axis, 1, "6 6");
  path(svg, [P(-half, tx + 0.25 * g.ct), P(0, 0.25 * g.cr), P(half, tx + 0.25 * g.ct)], { stroke: C.primary, width: 2, dash: "7 5" });
  for (const s of [1, -1]) {
    const x0 = tle * g.ybar;
    line(svg, ...P(s * g.ybar, x0), ...P(s * g.ybar, x0 + g.cbar), C.amber, 3);
    el("circle", { cx: P(s * g.ybar, x0 + 0.25 * g.cbar)[0], cy: P(s * g.ybar, x0 + 0.25 * g.cbar)[1], r: 4, fill: C.amber }, svg);
  }
  const yb = height - 28;
  arrow(svg, cx, yb, cx - half * scale, yb, C.muted, 1.25);
  arrow(svg, cx, yb, cx + half * scale, yb, C.muted, 1.25);
  el("rect", { x: cx - 60, y: yb - 10, width: 120, height: 20, fill: C.panel }, svg);
  label(svg, cx, yb + 4, `b = ${fx(g.b, 1)} ft`, { anchor: "middle", fill: C.text });
  return [
    ["Span b", `${fx(g.b, 1)} ft`], ["Root chord", `${fx(g.cr)} ft`], ["Tip chord", `${fx(g.ct)} ft`],
    ["Mean aerodynamic chord", `${fx(g.cbar)} ft`], ["MAC station from centreline", `${fx(g.ybar, 1)} ft`],
    ["Leading-edge sweep", `${fx(g.le, 1)} deg`], ["Mid-chord sweep", `${fx(g.mid, 1)} deg`]
  ];
});
if (planform) {
  const presets = {
    crm: { S: 4130, A: 9, lam: 0.275, sw: 35 }, ga: { S: 200, A: 7.5, lam: 0.5, sw: 0 },
    glider: { S: 200, A: 16, lam: 0.4, sw: 0 }, fighter: { S: 400, A: 3.5, lam: 0.25, sw: 30 }
  };
  const buttons = [...planform.root.querySelectorAll("[data-preset]")];
  const mark = (on) => buttons.forEach((b) => b.setAttribute("aria-pressed", String(b === on)));
  buttons.forEach((btn) => btn.addEventListener("click", () => {
    for (const i of planform.inputs) i.value = presets[btn.dataset.preset][i.dataset.k];
    mark(btn);
    planform.render();
  }));
  planform.inputs.forEach((i) => i.addEventListener("input", () => mark(null)));
  mark(buttons[0]);
}

/* ---------- 3. lift coefficient against altitude ---------- */
// US Standard Atmosphere static pressure, lb/ft², to 65,000 ft.
const pressure = (h) => h <= 36089 ? 2116.22 * ((518.67 - 0.00356616 * h) / 518.67) ** 5.2559 : 472.68 * Math.exp(-(h - 36089) / 20806);
figure("fig-clalt", (host, { ws, M }) => {
  const cl = (w, h) => w / (0.7 * pressure(h) * M * M);
  legend(host, [["Your wing loading", C.primary], ["90 lb/ft²", C.blue, true], ["120 lb/ft²", C.amber, true], ["150 lb/ft²", C.violet, true]]);
  const p = plot(host, { x: [20000, 45000], y: [0, 1], xticks: range(20000, 45000, 5000), yticks: range(0, 1, 0.2), xlabel: "Altitude, ft", ylabel: "Design lift coefficient", title: "Lift coefficient rising with altitude", xfmt: (v) => v.toLocaleString("en-US"), yfmt: (v) => v.toFixed(1) });
  [[90, C.blue], [120, C.amber], [150, C.violet]].forEach(([w, color]) => p.curve(sample(20000, 45000, 120, (h) => cl(w, h)), { stroke: color, width: 1.5, dash: "6 5" }));
  p.curve(sample(20000, 45000, 120, (h) => cl(ws, h)), { width: 3 });
  p.dot(36089, cl(ws, 36089), C.primary);
  return [["C<sub>L</sub> at 30,000 ft", fx(cl(ws, 30000), 3)], ["C<sub>L</sub> at 36,089 ft", fx(cl(ws, 36089), 3)], ["C<sub>L</sub> at 41,000 ft", fx(cl(ws, 41000), 3)], ["q at 36,089 ft", `${fx(0.7 * pressure(36089) * M * M, 1)} lb/ft²`]];
});

/* ---------- 4. drag-to-lift polar ---------- */
figure("fig-polar", (host, { A, e, cdp }) => {
  const k = 1 / (Math.PI * A * e), clr = Math.sqrt(cdp / k), min = 2 * Math.sqrt(cdp * k);
  legend(host, [["Total", C.primary], ["Profile part", C.blue, true], ["Drag-due-to-lift part", C.amber, true]]);
  const p = plot(host, { x: [0.1, 1.4], y: [0, 0.12], xticks: range(0.2, 1.4, 0.2), yticks: range(0, 0.12, 0.02), xlabel: "Lift coefficient", ylabel: "Drag-to-lift ratio", title: "Drag-to-lift ratio against lift coefficient", xfmt: (v) => v.toFixed(1), yfmt: (v) => v.toFixed(2) });
  p.curve(sample(0.1, 1.4, 130, (c) => cdp / c), { stroke: C.blue, width: 1.75, dash: "6 5" });
  p.curve(sample(0.1, 1.4, 130, (c) => c * k), { stroke: C.amber, width: 1.75, dash: "6 5" });
  p.curve(sample(0.1, 1.4, 130, (c) => cdp / c + c * k), { width: 3 });
  if (clr <= 1.4) { line(p.g, p.sx(clr), p.sy(0), p.sx(clr), p.sy(min), C.muted, 1, "3 4"); p.dot(clr, min, C.ink); }
  return [["C<sub>L,ref</sub>", fx(clr, 3)], ["Minimum C<sub>D</sub>/C<sub>L</sub>", fx(min, 4)], ["Maximum L/D", fx(1 / min, 1)]];
});

/* ---------- 5. wing penalty function ---------- */
// Marching squares: one line segment (or two) per grid cell crossing `level`.
function contour(f, xs, ys, level) {
  const segs = [], v = ys.map((y) => xs.map((x) => f(x, y) - level));
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) {
    const c = [[xs[i], ys[j], v[j][i]], [xs[i + 1], ys[j], v[j][i + 1]], [xs[i + 1], ys[j + 1], v[j + 1][i + 1]], [xs[i], ys[j + 1], v[j + 1][i]]];
    const hits = [];
    for (let k = 0; k < 4; k++) {
      const a = c[k], b = c[(k + 1) % 4];
      if (a[2] < 0 !== b[2] < 0) { const t = a[2] / (a[2] - b[2]); hits.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); }
    }
    for (let k = 0; k + 1 < hits.length; k += 2) segs.push([hits[k], hits[k + 1]]);
  }
  return segs;
}
figure("fig-penalty", (host, { fp, cdp, e, lam }) => {
  const P1 = 0.002, P2 = 0.025;
  const F = (A, c) => P1 * A * Math.sqrt(A / c) + P2 / c + fp * (cdp / c + c / (Math.PI * A * e));
  const k = cdp + P2 / fp;
  const clo = k ** (5 / 7) * (1.5 * Math.PI * e) ** (3 / 7) * (fp / P1) ** (2 / 7);
  const ao = k ** (3 / 7) * (1.5 * Math.PI * e) ** (-1 / 7) * (fp / P1) ** (4 / 7);
  const fmin = F(ao, clo);
  const ac = Math.sqrt((P2 + fp * cdp) / (P1 * Math.sqrt(lam))), clc = lam * ac;
  legend(host, [["Penalty contours, % above minimum", C.blue], ["Span-loading constraint", C.amber], ["Unconstrained optimum", C.primary]]);
  const p = plot(host, { x: [3, 20], y: [0.2, 1.4], xticks: range(4, 20, 2), yticks: range(0.2, 1.4, 0.2), height: 440, xlabel: "Aspect ratio", ylabel: "Design lift coefficient", title: "Contours of the wing penalty function", yfmt: (v) => v.toFixed(1) });
  const xs = range(3, 20, 0.17), ys = range(0.2, 1.4, 0.012);
  let lastX = p.sx(ao);
  [1, 3, 6, 10, 20, 35].forEach((pct, n) => {
    const segs = contour(F, xs, ys, fmin * (1 + pct / 100));
    el("path", { d: segs.map(([a, b]) => `M${p.sx(a[0])},${p.sy(a[1])}L${p.sx(b[0])},${p.sy(b[1])}`).join(""), stroke: C.blue, "stroke-width": 1.5, opacity: 1 - n * 0.1, fill: "none" }, p.g);
    // label each contour where it crosses the optimum lift coefficient, left side
    let a = ao;
    while (a > 3 && F(a, clo) < fmin * (1 + pct / 100)) a -= 0.02;
    if (a > 3.3 && lastX - p.sx(a) >= 32) {
      lastX = p.sx(a);
      label(p.g, lastX, p.sy(clo) - 4, `${pct}%`, { anchor: "middle", fill: C.ink, size: 11 });
    }
  });
  p.curve([[3, 3 * lam], [20, 20 * lam]], { stroke: C.amber, width: 2.5 });
  p.dot(ao, clo, C.primary, 6);
  p.dot(ac, clc, C.amber, 6);
  return [
    ["Optimum A", fx(ao, 1)], ["Optimum C<sub>L</sub>", fx(clo, 3)], ["Best A on the line", fx(ac, 1)], ["C<sub>L</sub> there", fx(clc, 3)],
    ["Cost of the constraint", `${fx((F(ac, clc) / fmin - 1) * 100, 1)} % of F<sub>wp</sub>`]
  ];
});

/* ---------- 6. simple sweep ---------- */
figure("fig-sweep", (host, { sw, M }) => {
  const L = rad(sw);
  legend(host, [["Freestream", C.ink], ["Normal to the wing", C.primary], ["Along the wing", C.amber], ...(M > 1 ? [["Mach cone", C.red, true]] : [])]);
  const { svg, width, height } = canvas(host, Math.min(420, Math.max(300, host.clientWidth * 0.9)), "Velocity components on a swept wing");
  const cx = width / 2, ay = 120, chord = 70;
  const span = Math.min(width / 2 - 24, (height - ay - chord - 16) / Math.max(Math.tan(L), 0.001));
  const tipy = ay + span * Math.tan(L);
  path(svg, [[cx, ay], [cx + span, tipy], [cx + span, tipy + chord], [cx, ay + chord], [cx - span, tipy + chord], [cx - span, tipy]], { stroke: C.text, width: 2, fill: "rgba(148,163,184,0.10)", close: true });
  if (M > 1) {
    const mu = Math.asin(1 / M), len = Math.min(width / 2 - 8, (height - ay - 8) * Math.tan(mu));
    for (const s of [1, -1]) line(svg, cx, ay, cx + s * len, ay + len / Math.tan(mu), C.red, 2, "7 5");
  }
  // vector decomposition at a point on the right-hand leading edge
  const px = cx + span * 0.5, py = ay + span * 0.5 * Math.tan(L), V = 95;
  const tail = [px, py - V];
  const n = [-Math.sin(L), Math.cos(L)];
  const foot = [tail[0] + n[0] * V * Math.cos(L), tail[1] + n[1] * V * Math.cos(L)];
  arrow(svg, ...tail, px, py, C.ink, 2.5);
  if (sw > 0) {
    arrow(svg, ...tail, ...foot, C.primary, 2.5);
    arrow(svg, ...foot, px, py, C.amber, 2.5);
  }
  label(svg, tail[0], tail[1] - 8, "V", { anchor: "middle", fill: C.ink, weight: 600, size: 15 });
  if (sw > 8) {
    label(svg, (tail[0] + foot[0]) / 2 - 10, (tail[1] + foot[1]) / 2, "V cos Λ", { anchor: "end", fill: C.primary });
    label(svg, (px + foot[0]) / 2 - 6, (py + foot[1]) / 2 + 22, "V sin Λ", { anchor: "end", fill: C.amber });
  }
  const cone = M > 1 ? 90 - deg(Math.asin(1 / M)) : null;
  return [
    ["Normal Mach number", fx(M * Math.cos(L), 3)], ["cos Λ", fx(Math.cos(L), 3)],
    ["Mach-cone sweep", cone === null ? "Subsonic" : `${fx(cone, 1)} deg`],
    ["Leading edge", cone === null ? "Subsonic flight" : sw > cone ? "Behind cone (subsonic)" : "Supersonic"]
  ];
});

/* ---------- 7. Korn thickness limit ---------- */
figure("fig-korn", (host, { mdd, cl, ms, sw }) => {
  const group = (d) => { const c = Math.cos(rad(d)); return c ** 3 * (ms - mdd * c) - 0.10 * 1.1 ** 1.5 * cl ** 1.5; };
  const thick = (d) => group(d) / Math.cos(rad(d)) ** 2;
  const cstar = (0.75 * ms) / mdd, opt = cstar <= 1 ? deg(Math.acos(cstar)) : 0;
  legend(host, [["(t/c) cos²Λ", C.primary], ["t/c", C.blue, true], ["Chosen sweep", C.ink], ["Optimum, Eq. 10.50", C.amber, true]]);
  const p = plot(host, { x: [0, 45], y: [0, 0.2], xticks: range(0, 45, 5), yticks: range(0, 0.2, 0.04), xlabel: "Mid-chord sweep, deg", ylabel: "Thickness limit", title: "Permitted thickness against sweep", yfmt: (v) => v.toFixed(2) });
  p.curve(sample(0, 45, 180, group), { width: 3 });
  p.curve(sample(0, 45, 180, thick), { stroke: C.blue, width: 2, dash: "7 5" });
  line(p.g, p.sx(opt), p.sy(0), p.sx(opt), p.sy(0.2), C.amber, 1.75, "5 5");
  line(p.g, p.sx(sw), p.sy(0), p.sx(sw), p.sy(0.2), C.ink, 1);
  p.dot(sw, group(sw), C.primary);
  p.dot(sw, thick(sw), C.blue);
  const t = thick(sw);
  return [
    ["Optimum sweep", cstar <= 1 ? `${fx(opt, 1)} deg` : "0 deg (no turning point)"],
    ["(t/c) cos²Λ at chosen sweep", group(sw) > 0 ? fx(group(sw), 4) : "None possible"],
    ["t/c at chosen sweep", t > 0 ? fx(t, 3) : "None possible"],
    ["M<sub>dd</sub> cos Λ", fx(mdd * Math.cos(rad(sw)), 3)]
  ];
});

/* ---------- 9. lifting-line span loading ---------- */
function solve(M, rhs) { // Gaussian elimination with partial pivoting
  const n = rhs.length, A = M.map((r, i) => [...r, rhs[i]]);
  for (let k = 0; k < n; k++) {
    let p = k;
    for (let i = k + 1; i < n; i++) if (Math.abs(A[i][k]) > Math.abs(A[p][k])) p = i;
    [A[k], A[p]] = [A[p], A[k]];
    for (let i = k + 1; i < n; i++) { const f = A[i][k] / A[k][k]; for (let j = k; j <= n; j++) A[i][j] -= f * A[k][j]; }
  }
  const x = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let s = A[i][n]; for (let j = i + 1; j < n; j++) s -= A[i][j] * x[j]; x[i] = s / A[i][i]; }
  return x;
}
// Unswept trapezoid, span b = 1, section slope 2π, linear washout (rad).
function liftingLine(AR, lam, washout, CL, N = 40) {
  const cr = 2 / (AR * (1 + lam));
  const chord = (eta) => cr * (1 - (1 - lam) * eta);
  const orders = Array.from({ length: N }, (_, i) => 2 * i + 1);
  const M = [], unit = [], twist = [];
  for (let j = 1; j <= N; j++) {
    const th = (j * Math.PI) / (2 * N), eta = Math.abs(Math.cos(th)), mu = (2 * Math.PI * chord(eta)) / 4;
    M.push(orders.map((n) => Math.sin(n * th) * (Math.sin(th) + n * mu)));
    unit.push(mu * Math.sin(th));
    twist.push(-washout * eta * mu * Math.sin(th));
  }
  const a1 = solve(M, unit), at = solve(M, twist);
  const alpha = (CL - Math.PI * AR * at[0]) / (Math.PI * AR * a1[0]);
  const An = a1.map((v, i) => v * alpha + at[i]);
  const delta = An.reduce((s, v, i) => (i ? s + orders[i] * (v / An[0]) ** 2 : s), 0);
  const at_ = (eta) => {
    const th = Math.acos(Math.min(eta, 0.9995));
    const sum = An.reduce((s, v, i) => s + v * Math.sin(orders[i] * th), 0);
    return { cl: (4 * sum) / chord(eta), load: (4 * sum) / (CL / AR) };
  };
  return { delta, alpha, at: at_ };
}
figure("fig-load", (host, { A, lam, tw, cl }) => {
  const r = liftingLine(A, lam, rad(tw), cl);
  const pts = Array.from({ length: 101 }, (_, i) => { const eta = Math.min(i / 100, 0.995); return { eta, ...r.at(eta) }; });
  const peak = pts.filter((p) => p.eta <= 0.97).reduce((a, b) => (b.cl > a.cl ? b : a));
  const axis = { x: [0, 1], xticks: range(0, 1, 0.2), xlabel: "Fraction of semi-span, root to tip", xfmt: (v) => v.toFixed(1), height: 300 };
  legend(host, [["This wing", C.primary], ["Elliptical loading", C.muted, true]]);
  const low = pts.some((p) => p.load < 0) ? -0.4 : 0;
  const top = plot(host, { ...axis, y: [low, 1.8], yticks: range(low, low + 1.6, 0.4), ylabel: "Normalised load", title: "Spanwise load distribution", yfmt: (v) => v.toFixed(1) });
  top.curve(sample(0, 1, 120, (e) => (4 / Math.PI) * Math.sqrt(1 - e * e)), { stroke: C.muted, width: 1.75, dash: "6 5" });
  top.curve(pts.map((p) => [p.eta, p.load]), { width: 3 });
  const hi = Math.max(1, Math.ceil((peak.cl + 0.1) / 0.25) * 0.25), lo = Math.min(0, Math.floor(Math.min(...pts.map((p) => p.cl)) / 0.25) * 0.25);
  legend(host, [["Section lift coefficient", C.blue], ["Where it peaks", C.amber, true]]);
  const bot = plot(host, { ...axis, y: [lo, hi], yticks: range(lo, hi, (hi - lo) / 4), ylabel: "Section lift coefficient", title: "Section lift coefficient along the span", yfmt: (v) => v.toFixed(2) });
  bot.curve(pts.map((p) => [p.eta, p.cl]), { stroke: C.blue, width: 3 });
  line(bot.g, bot.sx(peak.eta), bot.sy(lo), bot.sx(peak.eta), bot.sy(hi), C.amber, 1.75, "5 5");
  bot.dot(peak.eta, peak.cl, C.amber);
  return [
    ["Induced drag factor δ", fx(r.delta, 4)], ["Span efficiency 1/(1+δ)", fx(1 / (1 + r.delta), 3)],
    ["Peak section c<sub>l</sub> at", `${fx(peak.eta * 100, 0)} % semi-span`], ["Peak c<sub>l</sub> / C<sub>L</sub>", fx(peak.cl / cl, 2)],
    ["Root incidence above zero lift", `${fx(deg(r.alpha), 1)} deg`]
  ];
});

/* ---------- static schematics ---------- */
figure("fig-thick", (host) => {
  legend(host, [["Thickness ratio, schematic", C.primary]]);
  const p = plot(host, { x: [0, 1], y: [0, 1.6], xticks: range(0, 1, 0.2), yticks: [], height: 260, xlabel: "Fraction of semi-span", ylabel: "t/c, relative", title: "Spanwise thickness schematic", xfmt: (v) => v.toFixed(1) });
  p.curve([[0, 1.25], [0.15, 1.14], [0.32, 0.96], [0.4, 0.92], [0.7, 0.9], [1, 0.89]], { width: 3 });
  line(p.g, p.sx(0.35), p.sy(0), p.sx(0.35), p.sy(1.45), C.axis, 1, "4 5");
  label(p.svg, p.sx(0.04), p.sy(1.4), "Thick root", { fill: C.text });
  label(p.svg, p.sx(0.35) + 8, p.sy(0.45), "Kink", { fill: C.text });
  label(p.svg, p.sx(0.72), p.sy(1.05), "Nearly constant", { anchor: "middle", fill: C.text });
});

figure("fig-stall", (host) => {
  legend(host, [["Stall tends to begin here", C.red]]);
  const wide = host.clientWidth >= 640, w = Math.max(220, host.clientWidth);
  const cols = wide ? 3 : 1, cw = w / cols, ch = 180;
  const { svg } = canvas(host, wide ? ch : ch * 3, "Stall onset on three planforms");
  // right half-wing outlines: [leading edge root, tip, trailing edge tip, root]
  const cases = [
    { name: "Unswept, rectangular", pts: [[0, 40], [1, 40], [1, 95], [0, 95]], spot: [0.18, 78], note: "Starts at the root" },
    { name: "Swept, untwisted", pts: [[0, 22], [1, 90], [1, 118], [0, 92]], spot: [0.82, 96], note: "Starts near the tip" },
    { name: "Swept, with washout", pts: [[0, 22], [1, 90], [1, 118], [0, 92]], spot: [0.18, 70], note: "Moved back to the root" }
  ];
  cases.forEach((c, i) => {
    const ox = (wide ? i * cw : 0) + 24, oy = wide ? 0 : i * ch, s = cw - 48;
    path(svg, c.pts.map(([x, y]) => [ox + x * s, oy + y]), { stroke: C.text, width: 2, fill: "rgba(148,163,184,0.10)", close: true });
    line(svg, ox, oy + 16, ox, oy + 124, C.axis, 1, "5 5");
    el("ellipse", { cx: ox + c.spot[0] * s, cy: oy + c.spot[1], rx: s * 0.13, ry: 15, fill: "rgba(248,113,113,0.35)", stroke: C.red, "stroke-width": 1.5 }, svg);
    label(svg, ox + s / 2, oy + 146, c.name, { anchor: "middle", fill: C.ink, weight: 600 });
    label(svg, ox + s / 2, oy + 166, c.note, { anchor: "middle" });
  });
});

figure("fig-position", (host) => {
  const wide = host.clientWidth >= 640, w = Math.max(220, host.clientWidth);
  const cols = wide ? 3 : 1, cw = w / cols, ch = 170;
  const { svg } = canvas(host, wide ? ch : ch * 3, "High, mid and low wing in front view");
  [["High wing", -32, -3], ["Mid wing", 0, 2], ["Low wing", 32, 6]].forEach(([name, dy, dihedral], i) => {
    const cx = (wide ? i * cw : 0) + cw / 2, cy = (wide ? 0 : i * ch) + 66, R = 38;
    const half = Math.min(cw / 2 - 20, 150), root = dy ? Math.sqrt(R * R - dy * dy) * 0.9 : R;
    for (const s of [1, -1]) line(svg, cx + s * root, cy + dy, cx + s * half, cy + dy - (half - root) * Math.tan(rad(dihedral)), C.primary, 5);
    el("circle", { cx, cy, r: R, fill: C.panel, stroke: C.text, "stroke-width": 2 }, svg);
    if (dy) line(svg, cx - root, cy + dy, cx + root, cy + dy, C.primary, 5);
    label(svg, cx, cy + 78, name, { anchor: "middle", fill: C.ink, weight: 600 });
  });
});

/* ---------- fit wide equations to the screen ---------- */
// Shrink a display equation to its column (never below 60 %); past that it scrolls.
function fitMath() {
  for (const d of document.querySelectorAll(".wp-body .katex-display")) {
    const k = d.querySelector(":scope > .katex");
    if (!k) continue;
    k.style.fontSize = "";
    const need = k.scrollWidth, have = d.clientWidth;
    if (need > have && have > 0) k.style.fontSize = `${(1.21 * Math.max(0.6, (have / need) * 0.97)).toFixed(3)}em`;
  }
}
let fitTimer;
const refit = () => { clearTimeout(fitTimer); fitTimer = setTimeout(fitMath, 120); };
window.addEventListener("load", () => document.fonts.ready.then(fitMath));
window.addEventListener("resize", refit);

/* ---------- table of contents highlight ---------- */
const links = new Map([...document.querySelectorAll(".wp-toc a")].map((a) => [a.hash.slice(1), a]));
const spy = new IntersectionObserver((entries) => {
  for (const e of entries) if (e.isIntersecting) {
    links.forEach((a) => a.removeAttribute("aria-current"));
    links.get(e.target.id)?.setAttribute("aria-current", "true");
  }
}, { rootMargin: "-20% 0px -75% 0px" });
document.querySelectorAll(".wp-body > section").forEach((s) => spy.observe(s));
