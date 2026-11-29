// Sweep and thickness trade (Torenbeek Eqs. 10.49 and 10.50), drawn as plain SVG.
const COLORS = ["#3987e5", "#199e70", "#d95926"];
const $ = (id) => document.getElementById(id);
const NS = "http://www.w3.org/2000/svg";
const fmt = (v, d = 0) => v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

function svg(tag, attrs = {}, text) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (text !== undefined) el.textContent = text;
  return el;
}

// Round step sizes for axis ticks.
function ticks(min, max, count) {
  const raw = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  const out = [];
  for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-6; v += step) out.push(v);
  return out;
}

const tickLabel = (v) => (Math.abs(v) >= 10000 ? `${fmt(v / 1000)}k` : v.toLocaleString("en-US", { maximumFractionDigits: 3 }));

/**
 * One line chart with a crosshair readout.
 * series: [{ name, color, points: [[x, y], ...] }], all sharing the same x values.
 */
function chart(host, { series, xLabel, yLabel, xRange, yMax, marks = [], readout, label }) {
  const W = Math.max(host.clientWidth, 260);
  const H = 300;
  const m = { l: 52, r: 16, t: 24, b: 44 };
  const [x0, x1] = xRange;
  const X = (v) => m.l + ((v - x0) / (x1 - x0)) * (W - m.l - m.r);
  const Y = (v) => H - m.b - (v / yMax) * (H - m.t - m.b);
  const root = svg("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": label, tabindex: 0 });

  for (const v of ticks(0, yMax, 5)) {
    root.append(svg("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), class: "grid" }));
    root.append(svg("text", { x: m.l - 8, y: Y(v) + 4, "text-anchor": "end" }, tickLabel(v)));
  }
  for (const v of ticks(x0, x1, W < 420 ? 4 : 7)) {
    root.append(svg("text", { x: X(v), y: H - m.b + 18, "text-anchor": "middle" }, tickLabel(v)));
  }
  root.append(svg("line", { x1: m.l, x2: W - m.r, y1: Y(0), y2: Y(0), class: "axis" }));
  root.append(svg("text", { x: (m.l + W - m.r) / 2, y: H - 6, "text-anchor": "middle" }, xLabel));
  root.append(svg("text", { x: 4, y: 12 }, yLabel));

  for (const s of series) {
    const d = s.points
      .filter(([x, y]) => x >= x0 && x <= x1 && y >= 0 && y <= yMax)
      .map(([x, y], i) => `${i ? "L" : "M"}${X(x).toFixed(1)},${Y(y).toFixed(1)}`)
      .join("");
    root.append(svg("path", { d, fill: "none", stroke: s.color, "stroke-width": 2, "stroke-linejoin": "round" }));
  }

  for (const mark of marks) {
    if (mark.line) root.append(svg("line", { x1: X(mark.line[0][0]), y1: Y(mark.line[0][1]), x2: X(mark.line[1][0]), y2: Y(mark.line[1][1]), class: "tangent" }));
    root.append(svg("circle", { cx: X(mark.x), cy: Y(mark.y), r: 5, class: "mark" }));
    const right = X(mark.x) < W * 0.65;
    root.append(svg("text", { x: X(mark.x) + (right ? 8 : -8), y: Y(mark.y) - 10, "text-anchor": right ? "start" : "end", class: "strong" }, mark.text));
  }

  const cross = svg("line", { y1: m.t, y2: Y(0), class: "cross", visibility: "hidden" });
  const dots = series.map((s) => svg("circle", { r: 4, fill: s.color, class: "dot", visibility: "hidden" }));
  root.append(cross, ...dots);

  const tip = document.createElement("div");
  tip.className = "readout";
  tip.hidden = true;

  // The nearest sample in x drives the readout, so the whole plot is a hit target.
  const xs = series[0].points.map((p) => p[0]);
  let index = 0;
  const show = (i) => {
    index = Math.min(Math.max(i, 0), xs.length - 1);
    const x = xs[index];
    if (x < x0 || x > x1) return;
    cross.setAttribute("x1", X(x));
    cross.setAttribute("x2", X(x));
    cross.setAttribute("visibility", "visible");
    series.forEach((s, j) => {
      const y = s.points[index][1];
      dots[j].setAttribute("cx", X(x));
      dots[j].setAttribute("cy", Y(Math.min(y, yMax)));
      dots[j].setAttribute("visibility", y >= 0 && y <= yMax ? "visible" : "hidden");
    });
    tip.textContent = readout(index);
    tip.hidden = false;
    const left = X(x) + 12 + tip.offsetWidth > W ? X(x) - tip.offsetWidth - 12 : X(x) + 12;
    tip.style.left = `${Math.max(0, left)}px`;
  };
  const clear = () => {
    tip.hidden = true;
    cross.setAttribute("visibility", "hidden");
    dots.forEach((d) => d.setAttribute("visibility", "hidden"));
  };
  const nearest = (px) => {
    const x = x0 + ((px - m.l) / (W - m.l - m.r)) * (x1 - x0);
    return xs.reduce((best, v, i) => (Math.abs(v - x) < Math.abs(xs[best] - x) ? i : best), 0);
  };
  root.addEventListener("pointermove", (ev) => show(nearest(ev.clientX - root.getBoundingClientRect().left)));
  root.addEventListener("pointerleave", clear);
  root.addEventListener("blur", clear);
  root.addEventListener("keydown", (ev) => {
    if (ev.key !== "ArrowLeft" && ev.key !== "ArrowRight") return;
    ev.preventDefault();
    show(index + (ev.key === "ArrowRight" ? 3 : -3));
  });

  host.replaceChildren(root, tip);
}

// Thickness group (t/c)cos^2(sweep), Eq. 10.49.
function group(mdd, cl, mstar, sweep) {
  const c = Math.cos((sweep * Math.PI) / 180);
  return c ** 3 * (mstar - mdd * c) - 0.1 * 1.1 ** 1.5 * cl ** 1.5;
}
const ratio = (mdd, cl, mstar, sweep) => group(mdd, cl, mstar, sweep) / Math.cos((sweep * Math.PI) / 180) ** 2;
// Eq. 10.50; no sweep is needed when the cosine would exceed one.
const characteristic = (mdd, mstar) => (Math.acos(Math.min((0.75 * mstar) / mdd, 1)) * 180) / Math.PI;

function update() {
  const [mdd, cl, mstar, sweep] = ["mdd", "cl", "mstar", "lambda"].map((id) => Number($(id).value));
  $("mddOut").textContent = mdd.toFixed(3);
  $("clOut").textContent = cl.toFixed(2);
  $("mstarOut").textContent = mstar.toFixed(3);
  $("sweepOut").textContent = sweep.toFixed(1);

  const tc = ratio(mdd, cl, mstar, sweep);
  const best = characteristic(mdd, mstar);
  const tcBest = ratio(mdd, cl, mstar, best);
  const show = (v) => (v > 0 ? v.toFixed(3) : "none");
  $("outTc").textContent = show(tc);
  $("outSweep").textContent = `${best.toFixed(1)}\u00b0`;
  $("outTcOpt").textContent = show(tcBest);
  $("outMcos").textContent = (mdd * Math.cos((sweep * Math.PI) / 180)).toFixed(2);
  $("warn").textContent = tc > 0 ? "" : "No section of positive thickness meets this condition at the chosen sweep.";
  $("warn").hidden = tc > 0;

  const sweeps = Array.from({ length: 91 }, (_, i) => i / 2);
  const machs = [mdd - 0.05, mdd, mdd + 0.05];
  const curves = machs.map((m) => sweeps.map((s) => [s, group(m, cl, mstar, s)]));
  const top = Math.max(0.05, ...curves.flat().map((p) => p[1])) * 1.15;
  $("legend").innerHTML = machs.map((m, i) => `<span><i style="background:${COLORS[i]}"></i>Mach ${m.toFixed(2)}</span>`).join("");

  chart($("chartSweep"), {
    label: `Thickness group against sweep. Characteristic sweep ${best.toFixed(1)} degrees at Mach ${mdd.toFixed(2)}.`,
    xLabel: "Sweep angle, deg",
    yLabel: "(t/c) cos\u00b2(sweep)",
    xRange: [0, 45],
    yMax: top,
    series: curves.map((points, i) => ({ color: COLORS[i], points })),
    marks: machs
      .map((m, i) => ({ x: characteristic(m, mstar), y: group(m, cl, mstar, characteristic(m, mstar)), text: i === 1 ? "Characteristic sweep" : "" }))
      .filter((p) => p.y >= 0),
    readout: (i) => [`Sweep ${sweeps[i].toFixed(1)}\u00b0`, ...machs.map((m, j) => `Mach ${m.toFixed(2)}: ${curves[j][i][1].toFixed(3)}`)].join("\n"),
  });

  const range = Array.from({ length: 101 }, (_, i) => 0.65 + (0.25 * i) / 100);
  const line = range.map((m) => [m, ratio(m, cl, mstar, sweep)]);
  chart($("chartMach"), {
    label: `Available thickness ratio against divergence Mach at ${sweep} degrees of sweep.`,
    xLabel: "Drag-divergence Mach number",
    yLabel: "t/c",
    xRange: [0.65, 0.9],
    yMax: Math.max(0.05, ...line.map((p) => p[1])) * 1.15,
    series: [{ color: COLORS[1], points: line }],
    marks: tc > 0 ? [{ x: mdd, y: tc, text: `t/c ${tc.toFixed(3)}` }] : [],
    readout: (i) => `Mach ${line[i][0].toFixed(3)}\nt/c ${show(line[i][1])}`,
  });
}

$("calc").addEventListener("input", update);
let width = 0;
new ResizeObserver(([entry]) => {
  const next = Math.round(entry.contentRect.width);
  if (next !== width) {
    width = next;
    update();
  }
}).observe($("chartSweep"));
update();