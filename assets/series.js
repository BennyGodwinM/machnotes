// Shared chart and page helpers for the Aerodynamic Design series.
// Plain SVG, no libraries. Charts are drawn at the container's real pixel width
// so type never shrinks. Importing this module also fits wide equations to the
// screen and highlights the contents list.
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

export { C, rad, deg, fx, el, label, line, path, arrow, canvas, legend, plot, range, sample, figure, contour };
