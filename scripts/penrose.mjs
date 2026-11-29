// Renders Penrose trios (.trio.json) to SVG strings in Node.
// @penrose/core expects a browser DOM (MathJax labels) and a canvas (text
// measuring), so we install jsdom globals and a stand-in canvas before loading it.
// Text is measured from a fixed width table, not from system fonts: the build
// machine does not have the page's web fonts, and a CI runner can report zero
// width, which collapses every box that is sized to its label.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { JSDOM } from "jsdom";

let core;

// Advance widths in em for a Public Sans-like face, rounded up so that a box
// sized from them is never narrower than the rendered label.
const EM = [[/[ijl.,:;'|!]/, 0.31], [/[ ]/, 0.28], [/[frtI()\[\]\-\/]/, 0.43], [/[mw]/, 0.9], [/[MW]/, 0.96], [/[A-Z]/, 0.72], [/[0-9]/, 0.63]];
const emWidth = (ch) => EM.find(([re]) => re.test(ch))?.[1] ?? 0.6;

function textContext() {
  return {
    font: "10px sans-serif",
    textBaseline: "alphabetic",
    measureText(text) {
      const size = Number(/([\d.]+)px/.exec(this.font)?.[1] ?? 10);
      const bold = /\b(bold|[6-9]00)\b/.test(this.font) ? 1.06 : 1;
      const width = [...String(text)].reduce((sum, ch) => sum + emWidth(ch), 0) * size * bold;
      return { width, actualBoundingBoxLeft: 0, actualBoundingBoxRight: width, actualBoundingBoxAscent: size * 0.76, actualBoundingBoxDescent: size * 0.22 };
    }
  };
}

async function loadCore() {
  if (core) return core;
  const dom = new JSDOM("<!doctype html><html><body></body></html>");
  const w = dom.window;
  // jsdom has no canvas; Penrose only uses one to measure text.
  w.HTMLCanvasElement.prototype.getContext = (type) => (type === "2d" ? textContext() : null);
  globalThis.window = w;
  globalThis.document = w.document;
  globalThis.DOMParser = w.DOMParser;
  globalThis.XMLSerializer = w.XMLSerializer;
  core = await import("@penrose/core");
  return core;
}

const readList = async (base, value) => {
  const list = Array.isArray(value) ? value : [value];
  const parts = await Promise.all(list.map((p) => readFile(path.resolve(base, p), "utf8")));
  return parts.join("\n");
};

/**
 * Render one trio file. Paths inside the trio are relative to the trio file.
 * Trio shape: { "substance": "a.substance", "style": ["x.style", ...],
 *               "domain": "x.domain", "variation": "SomeSeed123" }
 * Pin "variation" once a layout looks right: the same seed gives the same layout.
 */
export async function renderTrio(trioPath) {
  const { compile, optimize, toSVG, showError } = await loadCore();
  const dir = path.dirname(trioPath);
  const spec = JSON.parse(await readFile(trioPath, "utf8"));
  const trio = {
    substance: await readList(dir, spec.substance),
    style: await readList(dir, spec.style),
    domain: await readList(dir, spec.domain),
    variation: spec.variation ?? path.basename(trioPath),
    excludeWarnings: []
  };
  const compiled = await compile(trio);
  if (compiled.isErr()) throw new Error(`${trioPath}: ${showError(compiled.error)}`);
  const optimized = optimize(compiled.value);
  if (optimized.isErr()) throw new Error(`${trioPath}: ${showError(optimized.error)}`);
  const svg = await toSVG(optimized.value, async () => undefined, path.basename(trioPath, ".trio.json"));
  // Crop to the drawn content (plus padding) so a roomy canvas never leaves
  // empty margins or clips shapes; set "crop": false in the trio to keep the canvas.
  const crop = svg.querySelector("croppedViewBox")?.textContent?.trim().split(/\s+/).map(Number);
  if (spec.crop !== false && crop?.length === 4 && crop.every(Number.isFinite)) {
    const pad = spec.padding ?? 12;
    const [x, y, w, h] = crop;
    svg.setAttribute("viewBox", `${x - pad} ${y - pad} ${w + 2 * pad} ${h + 2 * pad}`);
    svg.setAttribute("width", String(Math.round(w + 2 * pad)));
    svg.setAttribute("height", String(Math.round(h + 2 * pad)));
  }
  svg.setAttribute("class", "penrose");
  svg.setAttribute("role", "img");
  if (spec.title) svg.setAttribute("aria-label", spec.title);
  return svg.outerHTML;
}
