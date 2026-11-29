// Interactive figures for the fast aerodynamic model note.
import { C, rad, deg, fx, el, label, line, path, canvas, legend, plot, range, sample, figure } from "../../assets/series.js";
import * as M from "./model.js";
import { CASES } from "./cases.js";

const FT = M.FT;
const counts = (v) => v * 1e4;
const sub = (host, title) => {
  const d = document.createElement("div");
  if (title) d.innerHTML = `<p class="fa-sub">${title}</p>`;
  host.appendChild(d);
  return d;
};
// Round tick step for a 0..max axis.
const nice = (max, n = 5) => {
  const raw = max / n, p = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].find((k) => k * p >= raw) * p;
};

/* Straight-tapered wing as model sections (inputs in ft and degrees). */
function trapezoid({ S, A, lam, sw, tc, clmax = 1.5, ka = 0.95 }) {
  const b = Math.sqrt(A * S), cr = (2 * S) / (b * (1 + lam)), ct = lam * cr, half = b / 2;
  const tle = Math.tan(rad(sw)) + (1 - lam) / (A * (1 + lam));
  return [
    { y: 0, xle: 0, c: cr * FT, tc, clmax, ka },
    { y: half * FT, xle: tle * half * FT, c: ct * FT, tc, clmax, ka }
  ];
}

/* Buttons in a data-group act as a one-of-many switch. */
function choice(root, group, key, onPick) {
  const buttons = [...root.querySelectorAll(`[data-group="${group}"] button`)];
  buttons.forEach((btn) => btn.addEventListener("click", () => {
    buttons.forEach((o) => o.setAttribute("aria-pressed", String(o === btn)));
    onPick(btn.dataset[key]);
  }));
}

/* ---------- 5. elliptic loading and maximum lift ---------- */
figure("fig-load", (host, v) => {
  const sections = trapezoid({ S: 4000, A: v.A, lam: v.lam, sw: 25, tc: 0.11 });
  const g = M.geometry(sections, 200);
  const max = M.maxLift(g);
  const pts = g.strips.map((k) => [(2 * k.y) / g.b, M.localCl(g, k, v.CL)]);
  const top = Math.max(2, Math.ceil(Math.min(4, Math.max(...pts.map((p) => p[1]))) * 2) / 2);
  legend(host, [["Section lift coefficient", C.primary], ["Section maximum, 1.5", C.red, true], ["Critical station", C.amber, true]]);
  const p = plot(host, {
    x: [0, 1], y: [0, top], xlabel: "Spanwise station, 2y/b", ylabel: "Section cl",
    xticks: range(0, 1, 0.2), yticks: range(0, top, 0.5), title: "Section lift coefficient along the span"
  });
  p.curve([[0, 1.5], [1, 1.5]], { stroke: C.red, dash: "7 5", width: 1.5 });
  const eta = (2 * max.y) / g.b;
  p.curve([[eta, 0], [eta, top]], { stroke: C.amber, dash: "3 5", width: 1.5 });
  p.curve(pts, {});
  return [
    ["Wing maximum lift", fx(max.CLmax)],
    ["Critical station 2y/b", fx(eta)],
    ["Span", `${fx(g.b / FT, 1)} ft`]
  ];
});

/* ---------- 7. Oswald factor against beta A ---------- */
figure("fig-oswald", (host, v) => {
  const k = 0.0015 + 0.016 * (v.lam - 0.4) ** 2;
  const raw = (x) => 1 / (1 + k * (x - 4.5));
  const swept = (x) => ((1 + Math.cos(rad(v.sw))) / 2) * raw(x);
  legend(host, [["Unswept, Eq. 18", C.blue], ["With sweep, Eq. 20", C.primary], ["Elliptic limit, e = 1", C.muted, true]]);
  const p = plot(host, {
    x: [0, 14], y: [0.7, 1.05], xlabel: "βA", ylabel: "Oswald efficiency e",
    xticks: range(0, 14, 2), yticks: range(0.7, 1.05, 0.05), yfmt: (t) => t.toFixed(2),
    title: "Oswald efficiency against beta times aspect ratio"
  });
  p.curve([[4.5, 0.7], [4.5, 1.05]], { stroke: C.amber, width: 1.5 });
  p.curve([[6, 0.7], [6, 1.05]], { stroke: C.axis, width: 1.5, dash: "4 4" });
  p.curve([[0, 1], [14, 1]], { stroke: C.muted, dash: "6 5", width: 1.25 });
  p.curve(sample(0, 14, 140, raw), { stroke: C.blue });
  p.curve(sample(0, 14, 140, swept), {});
  label(p.svg, p.sx(4.5) - 6, p.sy(0.72), "e > 1", { anchor: "end", fill: C.amber });
  return [
    ["e at βA = 2.5, unswept", fx(raw(2.5), 4)],
    ["e at βA = 9, unswept", fx(raw(9), 4)],
    ["e at βA = 9, swept", fx(swept(9), 3)]
  ];
}, { units: { sw: "°" } });

/* ---------- 9, 10. friction against Reynolds number ---------- */
figure("fig-friction", (host, v) => {
  const re = (lx) => 10 ** lx;
  legend(host, [["Laminar, Eq. 27", C.blue], ["Turbulent, Eq. 28", C.red], ["Transitional, Eqs. 29 to 32", C.primary]]);
  const p = plot(host, {
    x: [6, 8], y: [0, 0.005], xlabel: "Chord Reynolds number", ylabel: "Friction coefficient × 1000",
    xticks: [6, Math.log10(2e6), Math.log10(5e6), 7, Math.log10(2e7), Math.log10(5e7), 8],
    xfmt: (t) => `${Math.round(10 ** t / 1e6)}M`,
    yticks: range(0, 0.005, 0.001), yfmt: (t) => String(Math.round(t * 1000)), title: "Friction coefficient against Reynolds number"
  });
  p.curve(sample(6, 8, 80, (x) => M.cfLaminar(re(x))), { stroke: C.blue });
  p.curve(sample(6, 8, 80, (x) => M.cfTurbulent(re(x), v.M)), { stroke: C.red });
  p.curve(sample(6, 8, 80, (x) => M.cfTransition(re(x), v.X)), {});
  const at = 2e7;
  return [
    ["Turbulent at 20 million", fx(M.cfTurbulent(at, v.M), 5)],
    ["Transitional at 20 million", fx(M.cfTransition(at, v.X), 5)],
    ["Saving against turbulent", `${fx((1 - M.cfTransition(at, v.X) / M.cfTurbulent(at, v.M)) * 100, 0)}%`]
  ];
});

/* ---------- 10. transition schedule ---------- */
figure("fig-transition", (host, v) => {
  legend(host, [["Suction side", C.primary], ["Pressure side", C.blue], ["Design lift coefficient", C.amber, true]]);
  const p = plot(host, {
    x: [-0.5, 1.5], y: [0, 0.7], xlabel: "Lift coefficient", ylabel: "Laminar fraction of chord",
    xticks: range(-0.5, 1.5, 0.25), xfmt: (t) => t.toFixed(2), yticks: range(0, 0.7, 0.1), yfmt: (t) => t.toFixed(1),
    title: "Laminar fraction against lift coefficient on each surface"
  });
  const at = (side) => (CL) => M.transitionAt(CL, { xmax: v.xmax, CLadapt: v.adapt, side });
  p.curve([[v.adapt, 0], [v.adapt, 0.7]], { stroke: C.amber, dash: "4 5", width: 1.5 });
  p.curve(sample(-0.5, 1.5, 400, at("lower")), { stroke: C.blue });
  p.curve(sample(-0.5, 1.5, 400, at("upper")), {});
});

/* ---------- 12. nacelle interference ---------- */
figure("fig-nacelle", (host, v) => {
  const wrap = document.createElement("div");
  wrap.className = "fa-split";
  host.appendChild(wrap);
  const left = sub(wrap, "Interference factor Q");
  const right = sub(wrap, "Cross-section at this gap");
  const p = plot(left, {
    x: [-0.6, 2.4], y: [0.9, 1.6], xlabel: "Gap over fan diameter, Z/D", ylabel: "Q",
    xticks: range(-0.5, 2, 0.5), yticks: range(0.9, 1.6, 0.1), yfmt: (t) => t.toFixed(1), height: 320,
    title: "Nacelle interference factor against gap"
  });
  p.curve(sample(-0.6, 2.4, 300, M.interference), {});
  [[0, 1.5], [1, 1.3], [2, 1.0]].forEach(([x, y]) => p.dot(x, y, C.blue));
  p.dot(v.z, M.interference(v.z), C.amber, 7);

  const { svg, width, height } = canvas(right, 320, "Nacelle circle above or sunk into a surface");
  const D = Math.min(width / 2.4, 80), wall = height - 50, cx = width / 2;
  const cy = wall - (v.z + 0.5) * D;
  const id = "fa-above";
  el("rect", { x: 0, y: 0, width, height: wall }, el("clipPath", { id }, el("defs", {}, svg)));
  el("circle", { cx, cy, r: D / 2, fill: "none", stroke: C.muted, "stroke-width": 2, "stroke-dasharray": "5 5" }, svg);
  el("circle", { cx, cy, r: D / 2, fill: "rgba(0,220,130,0.14)", stroke: C.primary, "stroke-width": 3, "clip-path": `url(#${id})` }, svg);
  line(svg, 8, wall, width - 8, wall, C.text, 3);
  label(svg, 8, wall + 22, "Wing or fuselage surface", { fill: C.muted });
  const buried = v.z < 0 ? Math.acos(Math.max(-1, 1 + 2 * v.z)) / Math.PI : 0;
  return [
    ["Q", fx(M.interference(v.z))],
    ["Circumference buried", `${fx(buried * 100, 0)}%`]
  ];
});

/* ---------- 13. profile drag due to lift ---------- */
figure("fig-add", (host, v) => {
  const CLmax = 1.5, CL0 = 0.2;
  const ratio = (CL) => ((CL - CL0) / (CLmax - CL0)) ** 2;
  const paper = (CL) => counts(0.75 * M.additiveReference(CLmax, v.tc, rad(v.sw)) * ratio(CL) * Math.sqrt(1 - (v.M * Math.cos(rad(v.sw))) ** 2));
  const tor = (CL) => counts(0.75 * M.additiveReferenceTorenbeek(CLmax, v.tc, 2e7) * ratio(CL));
  const top = Math.max(5, tor(1), paper(1)), step = nice(top);
  legend(host, [["Paper, Eqs. 36 and 37", C.primary], ["Torenbeek F-32, F-33", C.blue]]);
  const p = plot(host, {
    x: [0, 1], y: [0, Math.ceil(top / step) * step], xlabel: "Lift coefficient", ylabel: "Drag counts",
    xticks: range(0, 1, 0.2), yticks: range(0, Math.ceil(top / step) * step, step), title: "Profile drag due to lift"
  });
  p.curve(sample(0, 1, 100, tor), { stroke: C.blue });
  p.curve(sample(0, 1, 100, paper), {});
  return [
    ["Paper at CL 0.5", `${fx(paper(0.5), 1)} counts`],
    ["Torenbeek at CL 0.5", `${fx(tor(0.5), 1)} counts`],
    ["Paper over Torenbeek", fx(paper(0.5) / tor(0.5))]
  ];
}, { units: { sw: "°" } });

/* ---------- 14. wave drag and the sweep line ---------- */
figure("fig-wave", (host, v) => {
  const sections = trapezoid({ S: 4130, A: 9, lam: 0.275, sw: 35, tc: v.tc, ka: v.ka });
  const cfg = { sections, M: 0.85, alt: 37000 * FT, CL0: 0.2 };
  const pre = M.prepare(cfg);
  const wave = (key) => (mach) => counts(M.drag({ ...cfg, M: mach }, v.CL, pre, { waveSweep: key }).wave);
  const curves = [["le", "Leading edge, 37.4°", C.primary], ["q", "Quarter chord, 35.0°", C.blue], ["h", "Half chord, 32.5°", C.amber]];
  legend(host, curves.map(([, n, c]) => [n, c]));
  const p = plot(host, {
    x: [0.75, 0.9], y: [0, 40], xlabel: "Mach number", ylabel: "Wave drag, counts",
    xticks: range(0.75, 0.9, 0.025), xfmt: (t) => t.toFixed(3), yticks: range(0, 40, 10), title: "Wave drag against Mach number"
  });
  curves.forEach(([key, , c]) => p.curve(sample(0.75, 0.9, 60, wave(key)), { stroke: c }));
  return curves.map(([key, n]) => [`At Mach 0.85, ${n.split(",")[0].toLowerCase()}`, `${fx(wave(key)(0.85), 1)} counts`]);
});

/* ---------- 16. calculator ---------- */
const PRESETS = {
  transport: { S: 4130, A: 9, lam: 0.275, sw: 35, tc: 0.108, M: 0.85, h: 37000, CL: 0.5, xlam: 0, fus: { L: 206, D: 20.3 } },
  narrowbody: { S: 1320, A: 9.5, lam: 0.24, sw: 25, tc: 0.115, M: 0.78, h: 35000, CL: 0.5, xlam: 0, fus: { L: 123, D: 13 }, winglet: { h: 8, cant: 10 } },
  bwb: { S: 14560, A: 4.7, lam: 0.05, sw: 38, tc: 0.12, M: 0.85, h: 36000, CL: 0.25, xlam: 0 }
};
const calc = { preset: "transport", mode: "paper", wsweep: "le" };
const COMPONENTS = [["Friction", "friction", C.blue], ["Induced", "induced", C.primary], ["Due to lift", "add", C.violet], ["Wave", "wave", C.amber], ["Parasitic", "parasitic", C.muted]];

function calcConfig(v) {
  const preset = PRESETS[calc.preset];
  const sections = trapezoid(v);
  const cfg = { sections, M: v.M, alt: v.h * FT, CL0: 0.2, xPara: 0.025, n: 400 };
  if (preset.fus) cfg.fus = { L: preset.fus.L * FT, D: preset.fus.D * FT };
  if (preset.winglet) cfg.winglet = { h: preset.winglet.h * FT, cant: preset.winglet.cant, S: preset.winglet.h * 4 * FT * FT, c: 4 * FT, tc: 0.09, sweep: rad(35) };
  if (v.xlam > 0) cfg.laminar = { upper: { xmax: v.xlam, CLadapt: v.CL }, lower: { xmax: v.xlam, CLadapt: v.CL } };
  if (calc.mode === "sourced") cfg.fuselageForm = "raymer";
  return cfg;
}
const calcOpts = () => ({
  waveSweep: calc.wsweep,
  ...(calc.mode === "sourced" && { additive: "torenbeek", wingletForm: "nita", clampDelta: true })
});

const calculator = figure("fig-calc", (host, v) => {
  const cfg = calcConfig(v), opts = calcOpts();
  const pre = M.prepare(cfg), g = pre.g;
  const r = M.drag(cfg, v.CL, pre, opts);
  const clTop = Math.min(0.9, Math.max(0.4, Math.round(Math.min(pre.max.CLmax, v.CL * 1.5 + 0.1) * 10) / 10));
  // Laminar design point stays where the slider is while the polar sweeps CL.
  const polar = range(0, 60, 1).map((i) => { const CL = (clTop * i) / 60; return [counts(M.drag(cfg, CL, pre, opts).total), CL]; });

  const wrap = document.createElement("div");
  wrap.className = "fa-split";
  host.appendChild(wrap);

  // planform
  const left = sub(wrap, "Planform");
  const right = sub(wrap, "Drag polar");
  const { svg, width, height } = canvas(left, 300, "Plan view of the wing and fuselage");
  const half = g.b / 2 / FT, [root, tip] = cfg.sections.map((s) => ({ x: s.xle / FT, c: s.c / FT }));
  const nose = cfg.fus ? root.x + root.c / 2 - cfg.fus.L / FT / 2 : 0;
  const xmin = Math.min(0, tip.x, nose), xmax = Math.max(root.c, tip.x + tip.c, cfg.fus ? nose + cfg.fus.L / FT : 0);
  const scale = Math.min((width - 24) / (2 * half), (height - 44) / (xmax - xmin));
  const P = (y, x) => [width / 2 + y * scale, 12 + (x - xmin) * scale];
  path(svg, [P(0, 0), P(half, tip.x), P(half, tip.x + tip.c), P(0, root.c), P(-half, tip.x + tip.c), P(-half, tip.x)], { stroke: C.primary, width: 2, fill: "rgba(0,220,130,0.12)", close: true });
  if (cfg.fus) {
    const [x0, y0] = P(-cfg.fus.D / FT / 2, nose);
    el("rect", { x: x0, y: y0, width: (cfg.fus.D / FT) * scale, height: (cfg.fus.L / FT) * scale, rx: ((cfg.fus.D / FT) * scale) / 2, fill: "rgba(148,163,184,0.18)", stroke: C.muted, "stroke-width": 1.5 }, svg);
  }
  label(svg, width / 2, height - 8, `span ${fx(g.b / FT, 1)} ft`, { anchor: "middle", fill: C.text });

  // polar
  const dmax = Math.max(...polar.map((q) => q[0]), 100), step = nice(dmax, 4), top = Math.ceil(dmax / step) * step;
  const p = plot(right, {
    x: [0, top], y: [0, clTop], xlabel: "Drag coefficient, counts", ylabel: "Lift coefficient",
    xticks: range(0, top, step), yticks: range(0, clTop, clTop > 0.6 ? 0.2 : 0.1), yfmt: (t) => t.toFixed(1),
    height: 300, title: "Lift coefficient against drag"
  });
  p.curve(polar, {});
  if (v.CL <= clTop) p.dot(counts(r.total), v.CL, C.amber, 6);

  // build-up bar, drawn as one stacked strip with a keyed list under it
  const bar = sub(host, "Build-up at the chosen lift coefficient");
  const b = canvas(bar, 40, "Stacked drag components");
  let x = 0;
  const sum = COMPONENTS.reduce((s, [, k]) => s + Math.max(0, r[k]), 0);
  for (const [, key, color] of COMPONENTS) {
    const w = (Math.max(0, r[key]) / sum) * b.width;
    el("rect", { x, y: 4, width: Math.max(0, w - 2), height: 32, fill: color, rx: 3 }, b.svg);
    x += w;
  }
  legend(bar, COMPONENTS.map(([n, key, color]) => [`${n} ${fx(counts(r[key]), 1)}`, color]));

  return [
    ["Total drag", `${fx(counts(r.total), 1)} counts`],
    ["Lift to drag", fx(v.CL / r.total, 1)],
    ["Oswald factor", fx(r.oswald.e, 3)],
    ["Lift slope", `${fx(pre.slope)} /rad`],
    ["Wing maximum lift", fx(pre.max.CLmax)],
    ["Reynolds number on mean chord", `${fx((pre.reUnit * g.mac) / 1e6, 1)} million`],
    ["Angle above zero lift", `${fx(deg(v.CL / pre.slope), 2)}°`],
    ["Mean chord", `${fx(g.mac / FT, 1)} ft`]
  ];
}, { units: { S: " ft²", sw: "°", h: " ft" } });

if (calculator) {
  const { root, inputs, render } = calculator;
  choice(root, "preset", "preset", (name) => {
    calc.preset = name;
    for (const i of inputs) i.value = PRESETS[name][i.dataset.k];
    render();
  });
  choice(root, "mode", "mode", (m) => { calc.mode = m; render(); });
  choice(root, "wsweep", "wsweep", (w) => { calc.wsweep = w; render(); });
}

/* ---------- 17. validation ---------- */
const val = { case: "aveca", wsweep: "le" };
const validation = figure("fig-val", (host, v) => {
  const c = CASES[val.case];
  const pre = M.prepare(c.cfg);
  const at = (CL) => M.drag(c.cfg, CL, pre, { waveSweep: val.wsweep });
  const clTop = val.case === "crm" ? 0.6 : 0.4;
  document.querySelector("#fig-val .fa-note").textContent = `${c.name}. ${c.note}`;

  const wrap = document.createElement("div");
  wrap.className = "fa-split";
  host.appendChild(wrap);
  const totals = sub(wrap, "Total drag");
  const parts = sub(wrap, "Drag components");
  const panel = (d, title, top, step, lines, dots) => {
    const p = plot(d, {
      x: [0, clTop], y: [0, top], xlabel: "Lift coefficient", ylabel: "Drag counts",
      xticks: range(0, clTop, 0.1), xfmt: (t) => t.toFixed(1), yticks: range(0, top, step), height: 320, title
    });
    lines.forEach(([key, color]) => p.curve(sample(0.01, clTop, 60, (CL) => counts(at(CL)[key])), { stroke: color }));
    dots.forEach(([pts, color, hollow]) => pts.forEach(([x, y]) => {
      const dot = p.dot(x, y, color, 4.5);
      if (hollow) { dot.setAttribute("fill", "none"); dot.setAttribute("stroke", color); dot.setAttribute("stroke-width", 2); }
    }));
  };
  legend(host, [["Total or induced", C.primary], ["Viscous", C.blue], ["Wave", C.amber], ["Dots: paper's module", C.text], ["Rings: paper's CFD total", C.red]]);
  host.insertBefore(host.lastChild, wrap);

  const top = val.case === "crm" ? 350 : 250;
  panel(totals, "Total drag", top, 50, [["total", C.primary]], [[c.polar, C.primary], [c.reference, C.red, true]]);
  const viscous = (CL) => counts(at(CL).friction + at(CL).add + at(CL).parasitic);
  const p = plot(parts, {
    x: [0, clTop], y: [0, 180], xlabel: "Lift coefficient", ylabel: "Drag counts",
    xticks: range(0, clTop, 0.1), xfmt: (t) => t.toFixed(1), yticks: range(0, 180, 30), height: 320, title: "Drag components"
  });
  p.curve(sample(0.01, clTop, 60, (CL) => counts(at(CL).induced)), {});
  p.curve(sample(0.01, clTop, 60, viscous), { stroke: C.blue });
  p.curve(sample(0.01, clTop, 60, (CL) => counts(at(CL).wave)), { stroke: C.amber });
  [[c.induced, C.primary], [c.viscous, C.blue], [c.wave, C.amber]].forEach(([pts, color]) => pts.forEach(([x, y]) => p.dot(x, y, color, 4.5)));

  const mid = c.polar[Math.floor(c.polar.length / 2)];
  return [
    ["Lift slope, rebuild / paper", `${fx(pre.slope)} / ${fx(c.slope)}`],
    [`Total at CL ${mid[0]}, rebuild`, `${fx(counts(at(mid[0]).total), 1)}`],
    [`Total at CL ${mid[0]}, paper`, `${fx(mid[1], 1)}`],
    ["Planform area", `${fx(pre.g.S / (FT * FT), 0)} ft²`],
    ["Aspect ratio", fx(pre.g.AR)]
  ];
});
if (validation) {
  choice(validation.root, "case", "case", (n) => { val.case = n; validation.render(); });
  choice(validation.root, "vsweep", "wsweep", (w) => { val.wsweep = w; validation.render(); });
}
