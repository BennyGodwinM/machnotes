// Drag polar explorer: two-term polar in level flight, drawn as plain SVG.
const PRESETS = {
  sky: { alt: "0.002377", W: 2300, S: 175.6, b: 36.17, bRange: [25, 80], cd0: 0.0319, e: 0.75 },
  jet: { alt: "0.000738", W: 636600, S: 5500, b: 195.68, bRange: [150, 300], cd0: 0.0139, e: 0.85 },
};
const COLOR = { total: "#199e70", zero: "#3987e5", induced: "#d95926" };
const CL_LIMIT = 1.6;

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
function chart(host, { series, xLabel, yLabel, xRange, yMax, mark, readout, label }) {
  const W = Math.max(host.clientWidth, 260);
  const H = host.id === "chartDrag" ? 320 : 260;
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
      .filter(([x, y]) => x >= x0 && x <= x1 && y <= yMax)
      .map(([x, y], i) => `${i ? "L" : "M"}${X(x).toFixed(1)},${Y(y).toFixed(1)}`)
      .join("");
    root.append(svg("path", { d, fill: "none", stroke: s.color, "stroke-width": 2, "stroke-linejoin": "round" }));
  }

  if (mark) {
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
      dots[j].setAttribute("visibility", y <= yMax ? "visible" : "hidden");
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

function update() {
  const rho = Number($("alt").value);
  const [W, S, b, cd0, e] = ["W", "S", "b", "cd0", "e"].map((id) => Number($(id).value));
  $("bOut").textContent = fmt(b, 1);
  $("cd0Out").textContent = cd0.toFixed(4);
  $("eOut").textContent = e.toFixed(3);
  if (!(W > 0 && S > 0)) return;

  const A = (b * b) / S;
  const K = 1 / (Math.PI * A * e);
  const LDmax = 1 / (2 * Math.sqrt(K * cd0));
  const clmd = Math.sqrt(cd0 / K);
  const speed = (cl) => Math.sqrt((2 * W) / (rho * S * cl));
  const Vmd = speed(clmd);
  const Vmp = speed(clmd * Math.sqrt(3));

  $("outLD").textContent = fmt(LDmax, 1);
  $("outV").textContent = `${fmt(Vmd)} ft/s`;
  $("outD").textContent = `${fmt(W / LDmax)} lb`;
  $("outVp").textContent = `${fmt(Vmp)} ft/s`;

  // Speed of sound for the three listed densities.
  const a = { 0.002377: 1116.4, 0.001756: 1077.4, 0.000738: 973.1 }[rho];
  const notes = [];
  if (Vmd / a > 0.7) notes.push(`Minimum-drag speed is Mach ${(Vmd / a).toFixed(2)}: compressibility drag, not modelled here, matters.`);
  if (clmd > CL_LIMIT) notes.push("The minimum-drag lift coefficient is above the plotted limit.");
  $("warn").textContent = notes.join(" ");
  $("warn").hidden = !notes.length;

  const vLow = speed(CL_LIMIT);
  const vHigh = Math.max(2.5 * Vmd, vLow * 2);
  const N = 120;
  const rows = Array.from({ length: N + 1 }, (_, i) => {
    const V = vLow + ((vHigh - vLow) * i) / N;
    const q = 0.5 * rho * V * V;
    const cl = W / (q * S);
    const zero = q * S * cd0;
    const induced = (K * W * W) / (q * S);
    return { V, cl, cd: cd0 + K * cl * cl, zero, induced, total: zero + induced, ld: W / (zero + induced) };
  });
  const line = (key) => rows.map((r) => [r.V, r[key]]);
  const vRange = [0, vHigh];

  chart($("chartDrag"), {
    label: `Drag against speed. Minimum ${fmt(W / LDmax)} lb at ${fmt(Vmd)} ft/s.`,
    xLabel: "Speed, ft/s",
    yLabel: "Drag, lb",
    xRange: vRange,
    yMax: (W / LDmax) * 3,
    series: [
      { color: COLOR.total, points: line("total") },
      { color: COLOR.zero, points: line("zero") },
      { color: COLOR.induced, points: line("induced") },
    ],
    mark: { x: Vmd, y: W / LDmax, text: "Minimum drag" },
    readout: (i) => `${fmt(rows[i].V)} ft/s\nTotal ${fmt(rows[i].total)} lb\nZero-lift ${fmt(rows[i].zero)} lb\nInduced ${fmt(rows[i].induced)} lb`,
  });

  const cls = Array.from({ length: 101 }, (_, i) => (CL_LIMIT * i) / 100);
  const cdTop = cd0 + K * CL_LIMIT ** 2;
  chart($("chartPolar"), {
    label: `Drag polar. Tangent from the origin touches at lift coefficient ${clmd.toFixed(2)}.`,
    xLabel: "Lift coefficient",
    yLabel: "Drag coefficient",
    xRange: [0, CL_LIMIT],
    yMax: cdTop * 1.05,
    series: [{ color: COLOR.total, points: cls.map((cl) => [cl, cd0 + K * cl * cl]) }],
    // The line from the origin has slope 1/(L/D)max.
    mark: clmd <= CL_LIMIT ? { x: clmd, y: 2 * cd0, text: "Tangent point", line: [[0, 0], [CL_LIMIT, CL_LIMIT / LDmax]] } : null,
    readout: (i) => `CL ${cls[i].toFixed(2)}\nCD ${(cd0 + K * cls[i] ** 2).toFixed(4)}`,
  });

  chart($("chartLD"), {
    label: `Lift-to-drag ratio against speed. Maximum ${fmt(LDmax, 1)}.`,
    xLabel: "Speed, ft/s",
    yLabel: "L/D",
    xRange: vRange,
    yMax: LDmax * 1.2,
    series: [{ color: COLOR.total, points: line("ld") }],
    mark: { x: Vmd, y: LDmax, text: `Maximum ${fmt(LDmax, 1)}` },
    readout: (i) => `${fmt(rows[i].V)} ft/s\nL/D ${fmt(rows[i].ld, 1)}`,
  });

  document.querySelector("#data tbody").innerHTML = rows
    .filter((_, i) => i % 12 === 0)
    .map((r) => `<tr>${[fmt(r.V), r.cl.toFixed(3), r.cd.toFixed(4), fmt(r.zero), fmt(r.induced), fmt(r.total), fmt(r.ld, 1)].map((v) => `<td class="n">${v}</td>`).join("")}</tr>`)
    .join("");
}

function load(name) {
  const p = PRESETS[name];
  [$("b").min, $("b").max] = p.bRange;
  $("b").step = 0.01;
  for (const key of ["alt", "W", "S", "b", "cd0", "e"]) $(key).value = p[key];
  update();
}

$("preset").addEventListener("change", (ev) => load(ev.target.value));
$("calc").addEventListener("input", (ev) => {
  if (ev.target.id !== "preset") update();
});

let width = 0;
new ResizeObserver(([entry]) => {
  const next = Math.round(entry.contentRect.width);
  if (next !== width) {
    width = next;
    update();
  }
}).observe($("chartDrag"));
load("sky");
