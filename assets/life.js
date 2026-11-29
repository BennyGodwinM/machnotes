// Article "life": animated top banner, scroll reveals, chart draw-in and cited
// photographs. The build adds this to any article that has a life.json.
import { motifs } from "./life-motifs.js";

const cfg = JSON.parse(document.getElementById("life-config")?.textContent ?? "{}");
const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const root = document.documentElement;
const [a = "#00dc82", b = "#60a5fa"] = cfg.colors ?? [];
root.style.setProperty("--life-a", a);
root.style.setProperty("--life-b", b);

const make = (tag, cls, parent) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  parent?.appendChild(n);
  return n;
};
// "Photo: author, licence", linked to the file's source page.
const credit = (host, p) => {
  const link = make("a", "", host);
  link.href = p.source;
  link.textContent = `Photo: ${p.credit}`;
  link.rel = "noopener";
  host.append(", ");
  if (p.licenseUrl) {
    const lic = make("a", "", host);
    lic.href = p.licenseUrl;
    lic.textContent = p.license;
    lic.rel = "noopener license";
  } else host.append(p.license);
};

/* ---------- banner ---------- */
function banner() {
  const main = document.querySelector("main");
  if (!main) return;
  const hero = document.createElement("div");
  hero.className = "life-hero";
  let img;
  if (cfg.hero) {
    img = make("img", "life-photo-bg", hero);
    img.src = cfg.hero.src;
    img.alt = cfg.hero.alt;
    if (cfg.hero.position) img.style.objectPosition = cfg.hero.position;
    if (!still) img.animate([{ scale: "1" }, { scale: "1.1" }], { duration: 24000, iterations: Infinity, direction: "alternate", easing: "ease-in-out" });
  }
  const cv = make("canvas", "", hero);
  cv.setAttribute("aria-hidden", "true");
  const text = make("div", "life-hero-text", hero);
  for (const sel of [".mn-crumbs", ".mn-title", ".mn-date"]) {
    const n = main.querySelector(sel);
    if (n) text.appendChild(n);
  }
  if (cfg.hero) {
    const line = make("div", "life-hero-credit", hero);
    credit(line, cfg.hero);
    line.append(" (cropped)");
  }
  main.before(hero);
  animate(hero, cv, img);
}

function animate(hero, cv, img) {
  const draw = motifs[cfg.motif];
  const g = cv.getContext("2d");
  if (!draw || !g) return;
  let w = 0, h = 0, visible = true, frame = 0, t = still ? 6 : 0, last = 0;
  const paint = () => {
    g.clearRect(0, 0, w, h);
    g.save();
    g.globalAlpha = img ? 0.25 : 1;
    draw(g, { w, h, t, a, b });
    g.restore();
  };
  const tick = (now) => {
    t += Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    paint();
    frame = requestAnimationFrame(tick);
  };
  const run = () => {
    cancelAnimationFrame(frame);
    last = performance.now();
    if (!still && visible && !document.hidden) frame = requestAnimationFrame(tick);
  };
  new ResizeObserver(() => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    w = hero.clientWidth;
    h = hero.clientHeight;
    cv.width = w * dpr;
    cv.height = h * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint();
  }).observe(hero);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(hero);
  document.addEventListener("visibilitychange", run);
  if (img && !still) window.addEventListener("scroll", () => { if (visible) img.style.translate = `0 ${window.scrollY * 0.25}px`; }, { passive: true });
}

/* ---------- reading progress ---------- */
function progress() {
  const bar = make("div", "life-progress", document.body);
  bar.setAttribute("aria-hidden", "true");
  const set = () => { bar.style.transform = `scaleX(${Math.min(1, window.scrollY / Math.max(1, root.scrollHeight - window.innerHeight))})`; };
  window.addEventListener("scroll", set, { passive: true });
  set();
}

/* ---------- photographs ---------- */
// Each photo follows the first paragraph of the section whose h2 begins "n.".
function photos() {
  const heads = [...document.querySelectorAll("main h2")];
  for (const p of cfg.photos ?? []) {
    const h2 = heads.find((h) => h.textContent.trim().startsWith(`${p.section}.`));
    if (!h2) continue;
    let after = h2;
    while (after.nextElementSibling && after.tagName !== "P") after = after.nextElementSibling;
    const fig = document.createElement("figure");
    fig.className = "life-shot";
    const img = make("img", "", fig);
    Object.assign(img, { alt: p.alt, loading: "lazy", decoding: "async" });
    if (p.width) { img.width = p.width; img.height = p.height; }
    img.src = p.src;
    const cap = make("figcaption", "", fig);
    cap.append(p.caption);
    credit(make("small", "", cap), p);
    after.after(fig);
  }
}

/* ---------- motion on first view ---------- */
const ease = "cubic-bezier(.2,.7,.2,1)";
// Run fn the first time el is on screen (or already above it).
function once(el, fn, margin = "0px 0px -10% 0px") {
  const io = new IntersectionObserver((es) => {
    if (es.some((e) => e.isIntersecting || e.boundingClientRect.bottom < 0)) { io.disconnect(); fn(); }
  }, { rootMargin: margin });
  io.observe(el);
}
const below = (el) => el.getBoundingClientRect().top > window.innerHeight * 0.9;

function drawChart(svg) {
  let i = 0;
  for (const n of svg.querySelectorAll("path, line, polyline, polygon, rect, circle, ellipse, text")) {
    if (n.closest("defs, clipPath, marker")) continue;
    const delay = Math.min(900, i++ * 10);
    const css = getComputedStyle(n);
    const isCurve = n.tagName === "path" && css.stroke !== "none" && css.strokeDasharray === "none" && n.getTotalLength() > 60;
    if (isCurve) {
      const len = n.getTotalLength();
      const dash = { strokeDasharray: `${len} ${len}` };
      n.animate([{ ...dash, strokeDashoffset: len }, { ...dash, strokeDashoffset: 0 }], { duration: 1500, delay: 150 + delay / 3, easing: "ease-in-out", fill: "backwards" });
    } else if (n.tagName === "circle") {
      n.style.transformBox = "fill-box";
      n.style.transformOrigin = "center";
      n.animate([{ opacity: 0, scale: "0" }, { opacity: 1, scale: "1.5", offset: 0.7 }, { scale: "1" }], { duration: 600, delay: 900 + delay / 3, fill: "backwards" });
    } else {
      n.animate([{ opacity: 0 }, {}], { duration: 500, delay, fill: "backwards" });
    }
  }
}

function motion() {
  if (still) return;
  for (const h of document.querySelectorAll("main h2")) {
    h.classList.add("life-h2");
    if (below(h)) { h.classList.add("life-wait"); once(h, () => h.classList.remove("life-wait")); }
  }
  const blocks = "main figure, main .mn-callout, main .wp-card, main .wp-derive, main .wp-table, main .wp-notation, main table";
  for (const el of document.querySelectorAll(blocks)) {
    if (el.parentElement.closest(blocks) || !below(el)) continue;
    el.classList.add("life-hidden");
    el.style.opacity = "0";
    const from = el.classList.contains("life-shot") ? "translateX(2rem)" : "translateY(1.75rem)";
    once(el, () => {
      el.style.opacity = "";
      el.animate([{ opacity: 0, transform: from }, { opacity: 1, transform: "none" }], { duration: 700, easing: ease });
    }, "0px 0px -3% 0px");
  }
  // Charts are drawn by the article's own script, so also look again after load.
  const seen = new WeakSet();
  const watch = () => {
    for (const svg of document.querySelectorAll("main figure svg, main .wp-canvas svg, main .chart svg")) {
      const host = svg.parentElement;
      if (svg.closest(".katex") || seen.has(host)) continue;
      seen.add(host); // sliders replace the svg; animate each chart only once
      once(host, () => { const now = host.querySelector("svg"); if (now) drawChart(now); }, "0px 0px -18% 0px");
    }
  };
  watch();
  window.addEventListener("load", watch);
}

banner();
progress();
photos();
// Let the article's own module draw its charts first.
window.addEventListener("DOMContentLoaded", motion);
window.addEventListener("beforeprint", () => document.querySelectorAll(".life-hidden").forEach((n) => (n.style.opacity = "")));
