// Hover explanations for terms, symbols, citations and cross-references in
// MachNotes articles. The build adds this to every article; no per-word markup.
// Opens on hover, keyboard focus or tap; closes with Escape.
//
// Each article supplies its own data: a `.wp-notation` list gives the symbols
// and abbreviations, and `.mn-sources` items that start with a tag such as
// [R] give the citations. The tables below cover the drag notes, which cite by
// author name.

// [pattern, explanation]. The first match of each pattern in a chapter is marked.
const TERMS = [
  [/\bzero-lift drag\b/i, "Drag that remains when the airplane produces no lift. Its coefficient is written C_D0."],
  [/\bparasite drag\b/i, "Skin friction plus form drag, plus interference and roughness: drag not caused by generating lift."],
  [/\binduced drag\b/i, "Drag caused by generating lift on a finite span. At subcritical speed it equals vortex drag."],
  [/\bvortex drag\b/i, "The cost of the rotational energy left in the vortices shed behind a finite wing."],
  [/\bform drag\b/i, "Drag from the fore-and-aft pressure imbalance that the boundary layer creates."],
  [/\bwave drag\b/i, "Drag from the entropy rise through shock waves."],
  [/\bboundary layers?\b/i, "The thin layer next to the surface in which viscosity slows the air from the free-stream speed to zero."],
  [/\blaminar\b/i, "Smooth, layered boundary-layer flow. Low friction, but easily disturbed."],
  [/\bturbulent\b/i, "Mixed, fluctuating boundary-layer flow. Higher friction; the normal state on most airplane surfaces."],
  [/\bwetted area\b/i, "All external surface in contact with the airflow."],
  [/\bform factors?\b/i, "Ratio of a body's parasite drag to the friction drag of a flat plate with the same wetted area."],
  [/\bfineness ratio\b/i, "Length of a body divided by its equivalent diameter."],
  [/\bdrag area\b/i, "D/q in square feet. Drag expressed without a reference area."],
  [/\bdynamic pressure\b/i, "q = ½ρV², the pressure scale of the flow."],
  [/\bmean aerodynamic chord\b/i, "The representative chord of a wing, used as its length for Reynolds number."],
  [/\bReynolds number\b/i, "Re = Vℓ/ν, the ratio of inertial to viscous effects."],
  [/\bOswald factor\b/i, "The efficiency factor e that makes a two-term polar fit. It also absorbs lift-dependent parasite drag."],
  [/\bspan efficiency( factor)?\b/i, "How close the spanwise lift distribution is to the ideal elliptical one, for vortex drag only."],
  [/\baspect ratio\b/i, "Span squared divided by wing area, b²/S."],
  [/\bdrag polar\b/i, "Drag coefficient written as a function of lift coefficient."],
  [/\bspan loading\b/i, "Weight (or lift) divided by span, in lb/ft."],
  [/\bwing loading\b/i, "Weight divided by wing area, in lb/ft²."],
  [/\bdownwash\b/i, "The downward deflection of the flow behind a lifting wing."],
  [/\btrim drag\b/i, "Extra drag from the forces needed to balance pitching moment, mainly at the tail."],
  [/\bground effect\b/i, "Reduction of drag due to lift when the wing flies close to the ground."],
  [/\bleading-edge suction\b/i, "Forward-acting low pressure around a rounded leading edge that offsets drag."],
  [/\bcritical Mach number\b/i, "Mach number at which flow first becomes locally supersonic."],
  [/\bdrag-divergence Mach number\b/i, "Mach number, by a stated definition, at which drag begins to rise steeply."],
  [/\bsupercritical\b/i, "Wing sections shaped to carry a large supersonic region ending in a weak shock."],
  [/\briblets?\b/i, "Very fine streamwise grooves that reduce turbulent skin friction."],
  [/\bwinglets?\b/i, "Small canted lifting surface at a wing tip that reduces vortex drag."],
  [/\barea rul(e|ing)\b/i, "Shaping so that total cross-sectional area varies smoothly, to reduce transonic wave drag."],
  [/\bvolume ratio\b/i, "Useful volume in the wing divided by total useful volume."],
  [/\bblended wing body\b/i, "Layout with the cabin inside a thick lifting centre body blended into the outer wings."],
  [/\bcanard\b/i, "Layout with the stabilizing surface ahead of the wing."],
  [/\bjoined wing\b/i, "Two wings joined to form diamond shapes in plan and front view."],
  [/\btechnical measure\b/i, "A tracked quantity showing how a program is performing against its targets."],
  [/\bupsweep\b/i, "Upward slope of the aft fuselage centreline."],
  [/\bexcrescences?\b/i, "Small items and imperfections that stand out from the surface."],
  [/\bsubcritical\b/i, "Flight in which the flow is subsonic everywhere."],
];

const SOURCES = {
  Torenbeek: "Torenbeek, Advanced Aircraft Design, Wiley, 2013.",
  Raymer: "Raymer, Aircraft Design: A Conceptual Approach, 6th ed., AIAA, 2018.",
  Loftin: "Loftin, Quest for Performance, NASA SP-468, 1985.",
};

// What each cited equation or table gives.
const ITEMS = {
  "Torenbeek 4.6": "Prandtl-Schlichting turbulent friction law.",
  "Torenbeek 4.7": "Power-law turbulent friction fit at Mach 0.5.",
  "Torenbeek 4.8": "Flat plate analogy: parasite drag area from friction, form factor and wetted area.",
  "Torenbeek 4.11": "Induced drag of an elliptically loaded planar monoplane.",
  "Torenbeek 4.12": "Induced drag with a span efficiency factor.",
  "Torenbeek 4.21": "Lift dependence of parasite drag.",
  "Torenbeek 4.28": "Maximum L/D of the two-term polar.",
  "Torenbeek 4.13": "Span efficiency from the spanwise position of the centre of lift.",
  "Torenbeek 4.14": "Offset parabola for induced drag of a twisted wing.",
  "Torenbeek 4.16": "Prandtl's biplane induced drag.",
  "Torenbeek 4.20": "Two-term drag polar.",
  "Torenbeek 4.22": "Oswald factor from span efficiency and lift-dependent parasite drag.",
  "Torenbeek 4.23": "Polar coefficients recovered from the maximum L/D point.",
  "Torenbeek 4.24": "Three-term (offset) drag polar.",
  "Torenbeek 4.29": "Maximum L/D in span, wetted area, friction and Oswald factor.",
  "Torenbeek 4.30": "Reynolds number on the average wetted length.",
  "Torenbeek 4.31": "Form factor from frontal area over wetted area.",
  "Torenbeek 4.33": "Quasi-analytical zero-lift drag area.",
  "Torenbeek 4.36": "Drag-to-lift ratio at the take-off safety speed.",
  "Torenbeek 4.37": "Minimum drag in span, wetted area, friction and Oswald factor.",
  "Torenbeek 5.5": "Zero-lift drag against volume ratio.",
  "Torenbeek 5.16": "Maximum L/D against volume ratio.",
  "Torenbeek 10.39": "Profile drag of wing and tail with thickness and sweep.",
  "Torenbeek 10.46": "Korn's equation for a section.",
  "Torenbeek 10.47": "Korn-type relation for second-generation supercritical sections.",
  "Torenbeek 10.48": "The same relation for a swept wing.",
  "Torenbeek 10.49": "Upper limit of the thickness ratio.",
  "Torenbeek 10.50": "Sweep that gives the greatest thickness limit.",
  "Raymer 12.23": "Equivalent skin friction estimate of zero-lift drag.",
  "Raymer 12.24": "Component build-up of subsonic parasite drag.",
  "Raymer 12.26": "Laminar flat-plate friction coefficient.",
  "Raymer 12.27": "Turbulent flat-plate friction coefficient.",
  "Raymer 12.28": "Roughness cutoff Reynolds number, subsonic.",
  "Raymer 12.30": "Form factor for wing, tail, strut and pylon.",
  "Raymer 12.31": "Form factor for fuselage and smooth canopy.",
  "Raymer 12.36": "Upsweep drag.",
  "Raymer 12.37": "Subsonic base drag.",
  "Raymer 12.47": "Drag-due-to-lift factor K = 1/(πAe).",
  "Raymer 12.48": "Oswald factor for straight-wing aircraft.",
  "Raymer 12.49": "Oswald factor for swept-wing aircraft.",
  "Raymer 12.57": "Leading-edge suction method for K.",
  "Raymer 12.60": "Ground effect factor on drag due to lift.",
  "Raymer Table 12.3": "Equivalent skin friction coefficients by aircraft class.",
  "Raymer Table 12.5": "Skin roughness heights.",
  "Raymer Table 12.6": "Miscellaneous and landing-gear component drags.",
  "Raymer Table 12.8": "Leakage and protuberance allowances.",
};

// Keyed by the TeX source of an inline formula.
const SYMBOLS = {
  "D": "Drag, lb.",
  "L": "Lift, lb.",
  "W": "Gross weight, lb.",
  "T": "Thrust, lb.",
  "L/D": "Lift-to-drag ratio, the aerodynamic efficiency.",
  "S": "Reference wing area, ft².",
  "b": "Wing span, ft.",
  "A": "Aspect ratio, b²/S.",
  "q": "Dynamic pressure ½ρV², lb/ft².",
  "V": "True airspeed, ft/s.",
  "M": "Mach number.",
  "\\rho": "Air density, slug/ft³.",
  "\\nu": "Kinematic viscosity, ft²/s.",
  "\\ell": "Characteristic length, ft.",
  "Re": "Reynolds number, Vℓ/ν.",
  "k": "Skin roughness height, ft.",
  "r": "Torenbeek's form factor constant.",
  "e": "Oswald efficiency factor.",
  "e_v": "Span efficiency factor (vortex drag only).",
  "K": "Drag-due-to-lift factor, 1/(πAe).",
  "k_L": "Lift dependence of parasite drag (Torenbeek Eq. 4.21).",
  "C_L": "Lift coefficient, L/(qS).",
  "C_D": "Drag coefficient, D/(qS).",
  "C_{D_0}": "Zero-lift drag coefficient.",
  "C_{D_p}": "Parasite drag coefficient.",
  "C_{fe}": "Equivalent skin friction coefficient on total wetted area.",
  "C_{f_{eq}}": "Torenbeek's symbol for the equivalent skin friction coefficient.",
  "C_f": "Flat-plate skin friction coefficient.",
  "S_{wet}": "Wetted area, ft².",
  "S_{front}": "Frontal area, ft².",
  "F_p": "Parasite drag area, ft².",
  "Q": "Interference factor.",
  "FF": "Form factor (Raymer's symbol).",
  "FF - 1": "The pressure-drag part of the form factor.",
  "\\Phi_f": "Form factor (Torenbeek's symbol).",
  "k_{lam}": "Fraction of the surface with laminar flow.",
  "k_{nid}": "Multiplier for non-ideal drag: roughness, excrescences, interference.",
  "t/c": "Thickness-to-chord ratio.",
  "u": "Upsweep angle, radians.",
  "A_{max}": "Maximum fuselage cross-section area, ft².",
  "V_{md}": "Airspeed for minimum drag.",
  "C_{L,md}": "Lift coefficient for minimum drag.",
  "D_i": "Induced drag, lb.",
  "X": "Volume ratio: useful wing volume over total useful volume.",
  "k_{bw}": "Body to wing parasite drag ratio at equal volume.",
  "D_{min}": "Minimum drag, lb.",
  "h/b": "Wing height above ground divided by span.",
  "M_{dd}": "Drag-divergence Mach number.",
  "M_{crit}": "Critical Mach number.",
  "\\Delta C_{D_c}": "Compressibility drag coefficient.",
  "\\Lambda": "Sweep angle.",
  "\\kappa": "Aerofoil technology factor.",
  "M^\\star": "Technology factor in the Korn-type relation.",
  "c_l": "Section lift coefficient.",
  "C_{L_2}": "Lift coefficient at take-off safety speed.",
};

const SKIP = "a, h1, h2, h3, h4, .katex, .tip, .calc, .toc, .wp-toc, .series, .mn-sources, .wp-notation, .wp-controls, .wp-readout, label, button, input, select, th, code, svg";

// Glossary entries that mean something else outside the drag notes.
const DRAG_ONLY = ["volume ratio", "technical measure"];

let box, current, timer;
const tips = new WeakMap();

function show(target) {
  clearTimeout(timer);
  if (current && current !== target) current.removeAttribute("aria-describedby");
  current = target;
  const content = tips.get(target);
  box.replaceChildren(typeof content === "string" ? content : content());
  box.scrollTop = 0;
  box.hidden = false;
  target.setAttribute("aria-describedby", box.id);
  const r = target.getBoundingClientRect();
  const b = box.getBoundingClientRect();
  const left = Math.min(Math.max(8, r.left + r.width / 2 - b.width / 2), document.documentElement.clientWidth - b.width - 8);
  // Above the word unless the sticky header would cover it.
  const top = r.top - b.height - 8 > 72 ? r.top - b.height - 8 : r.bottom + 8;
  box.style.left = `${left + scrollX}px`;
  box.style.top = `${top + scrollY}px`;
}

function hide() {
  clearTimeout(timer);
  box.hidden = true;
  current?.removeAttribute("aria-describedby");
  current = null;
}

// Short delay so the pointer can travel into the box.
const later = () => {
  clearTimeout(timer);
  timer = setTimeout(hide, 150);
};

// `content` is plain text, or a function that returns fresh nodes.
function bind(el, content, kind) {
  el.classList.add("tip", `tip-${kind}`);
  tips.set(el, content);
  el.tabIndex = 0;
  el.addEventListener("pointerenter", () => show(el));
  el.addEventListener("pointerleave", later);
  el.addEventListener("focus", () => show(el));
  el.addEventListener("blur", later);
  el.addEventListener("click", () => show(el));
}

function textNodes(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.nodeValue.trim() && !n.parentElement.closest(SKIP) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  const out = [];
  while (walker.nextNode()) out.push(walker.currentNode);
  return out;
}

function wrap(node, start, length, text, kind) {
  const match = node.splitText(start);
  const rest = match.splitText(length);
  const span = document.createElement("span");
  match.replaceWith(span);
  span.append(match);
  bind(span, text, kind);
  return rest;
}

// Copy of an element's contents (rendered math and links included), without ids.
function copy(el) {
  const out = document.createDocumentFragment();
  for (const node of el.childNodes) out.append(node.cloneNode(true));
  out.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
  out.querySelectorAll(".tip").forEach((n) => n.classList.remove("tip"));
  return out;
}

function row(...parts) {
  const div = document.createElement("div");
  div.append(...parts);
  return div;
}

const stack = (nodes) => {
  const out = document.createDocumentFragment();
  out.append(...nodes);
  return out;
};

// Wraps every match that `lookup` can explain.
function markAll(root, pattern, kind, lookup) {
  for (let node of textNodes(root)) {
    const global = new RegExp(pattern.source, "g");
    let found;
    while ((found = global.exec(node.nodeValue))) {
      const content = lookup(found, node);
      if (!content) continue;
      node = wrap(node, found.index, found[0].length, content, kind);
      global.lastIndex = 0;
    }
  }
}

// "[R §12.4, Eq. 12.15; N §9.2]" and the like. Reference list entries start with
// their tag: "[R] Raymer, ..." or "[RK1, RK3] Roskam, ...".
function markTagged(root) {
  const tagged = new Map();
  const items = [...document.querySelectorAll(".mn-sources li")];
  for (const li of items) {
    const names = /^\s*\[([^\]]+)\]/.exec(li.textContent)?.[1];
    for (const name of names?.split(",") ?? []) tagged.set(name.trim(), li);
  }
  if (!tagged.size) return;
  const tags = [...tagged.keys()].sort((a, b) => b.length - a.length);
  const find = (part) => {
    const tag = tags.find((t) => part === t || (part.startsWith(t) && /[\s,]/.test(part[t.length])));
    if (tag) return tagged.get(tag);
    // Other entries are cited by their opening words: "14 CFR 25.629", "Jones".
    const lead = /^(14 CFR(?: Part)? [\d.]*\d|14 CFR|[A-Z][\p{L}-]{3,})/u.exec(part)?.[1];
    const opening = lead && items.find((li) => li.textContent.replace(/^\s*(\[[^\]]*\])?\s*/, "").startsWith(lead));
    if (opening) return opening;
    // Report numbers may sit inside an entry: "NACA TN 2502", "CR-4746".
    const report = part.split(",")[0].trim();
    return /^[A-Z][A-Za-z -]*[ -][A-Z]?\d{3,}/.test(report) && items.find((li) => li.textContent.includes(report));
  };
  markAll(root, /\[[^[\]]{1,90}\]/, "cite", (found) => {
    const cited = [...new Set(found[0].slice(1, -1).split(";").map((p) => find(p.trim())).filter(Boolean))];
    return cited.length > 0 && (() => stack(cited.map((li) => row(copy(li)))));
  });
}

// "Section 5.3" and "Figure 3" show the heading or caption they point to.
function markCrossRefs(root) {
  const headings = [...root.querySelectorAll("h2, h3")];
  const captions = [...root.querySelectorAll("figcaption")];
  const show = (target, node) => !!target && !target.contains(node) && (() => stack([row(copy(target))]));
  markAll(root, /\bSection (\d+(?:\.\d+)?)/, "ref", (found, node) => {
    // "Section 5 of ..." points somewhere else.
    if (/^\s+of\b/.test(node.nodeValue.slice(found.index + found[0].length))) return false;
    const number = new RegExp(`^\\s*${found[1].replace(".", "\\.")}\\.?\\s`);
    return show(headings.find((h) => number.test(h.textContent)), node);
  });
  markAll(root, /\bFigure (\d+)\b/, "ref", (found, node) =>
    show(captions.find((c) => c.querySelector("b")?.textContent.trim() === `Figure ${found[1]}.`), node));
}

// TeX reduced to a comparable form, so that "C_{L\,max}" and "C_{L max}" agree.
const norm = (tex) => tex.replace(/\\(?:text|mathrm|mathit)\{([^{}]*)\}/g, "$1").replace(/\\[,;:!]|[\s{}~]/g, "");
const texOf = (math) => math.querySelector("annotation")?.textContent.trim() ?? "";
const escapeRe = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// The article's own nomenclature: symbols (by TeX) and plain-text abbreviations.
function readNotation() {
  const symbols = new Map();
  const words = [];
  for (const dt of document.querySelectorAll(".wp-notation dt")) {
    const dd = dt.nextElementSibling;
    if (!dd) continue;
    const entry = () => row(copy(dt), ": ", copy(dd));
    const maths = dt.querySelectorAll(".katex");
    if (!maths.length) words.push([dt.textContent.trim(), entry]);
    for (const math of maths) symbols.set(norm(texOf(math)), { tex: texOf(math), entry });
  }
  return { symbols, words };
}

function citation(found) {
  const [, author, kind, number] = found;
  const label = kind === "Table" ? `${author} Table ${number}` : `${author} ${number}`;
  const what = kind?.startsWith("§") || found[0].includes("§") ? "" : ITEMS[label];
  return [what, SOURCES[author]].filter(Boolean).join(" ");
}

function markCitations(root) {
  // "Raymer Eq. 12.27", "Torenbeek §4.5.4", "(Raymer §12.5)", "Raymer, 6th ed., Table 12.3", or a bare author name.
  const pattern = /\b(Torenbeek|Raymer|Loftin)(?:(?:, 6th ed\.,)? (?:(Eqs?\.|Table|§) ?)([\d.]*\d))?/;
  for (let node of textNodes(root)) {
    let found;
    while ((found = pattern.exec(node.nodeValue))) {
      node = wrap(node, found.index, found[0].length, citation(found), "cite");
    }
  }
  // Equation references on their own, as in "(Eq. 4.31)".
  const bare = /\b(?:Eqs?\.|Equation) (4|5|10|12)\.(\d+)/;
  for (let node of textNodes(root)) {
    let found;
    while ((found = bare.exec(node.nodeValue))) {
      const author = found[1] === "12" ? "Raymer" : "Torenbeek";
      const text = [ITEMS[`${author} ${found[1]}.${found[2]}`], SOURCES[author]].filter(Boolean).join(" ");
      node = wrap(node, found.index, found[0].length, text, "cite");
    }
  }
}

function markTerms(root, terms) {
  const used = new Set();
  // Series notes group each chapter in a <section>; the others are a flat list.
  for (const block of root.children) {
    if (block.tagName === "H2" || block.tagName === "SECTION") used.clear();
    terms.forEach(([pattern, text], i) => {
      if (used.has(i)) return;
      for (const node of textNodes(block)) {
        const found = pattern.exec(node.nodeValue);
        if (found) {
          wrap(node, found.index, found[0].length, text, "term");
          used.add(i);
          break;
        }
      }
    });
  }
}

// `symbols` maps normalised TeX to { tex, entry }.
function markSymbols(root, symbols) {
  for (const math of root.querySelectorAll(".katex")) {
    if (math.closest(".katex-display, .calc, .wp-notation, .wp-toc, .mn-sources, .wp-controls, .wp-readout, .tip, label, a, button, h1, h2, h3, h4")) continue;
    const symbol = symbols.get(norm(texOf(math)));
    if (symbol) bind(math, symbol.entry, "symbol");
  }
  // Each displayed equation, or whole derivation, gets one button listing the
  // symbols it uses.
  const clean = (tex) => tex
    .replace(/\\(?:begin|end)\{[^}]*\}(\{[lcr|]*\})?/g, " ")
    .replace(/\\(?:text|mathrm)\{(\s[^{}]*|[^{}]*\s)\}/g, " ")
    .replace(/\\(?:text|mathrm)\{([^{}]*)\}/g, "$1")
    .replace(/\\[,;:!]/g, " ")
    .replace(/_\{([A-Za-z0-9])\}/g, "_$1");
  const keys = [...symbols.values()].map((s) => ({ ...s, key: clean(s.tex).trim() })).sort((a, b) => b.key.length - a.key.length);
  const groups = new Map();
  for (const display of root.querySelectorAll(".katex-display")) {
    const host = display.closest(".wp-derive") ?? display;
    let tex = clean(texOf(display));
    const found = groups.get(host) ?? new Set();
    groups.set(host, found);
    const take = ({ key, entry }) => {
      // A name ending in a letter must not run on into a longer name.
      const source = escapeRe(key) + (key.length > 1 ? "(?![A-Za-z_])" : "");
      if (!new RegExp(source).test(tex)) return;
      found.add(entry);
      tex = tex.replace(new RegExp(source, "g"), " ");
    };
    // Longer symbols first, so that C_{D_0} is not read as C and D.
    keys.filter((k) => k.key.length > 1).forEach(take);
    // Then single letters: drop other subscripted names and commands, after
    // which adjacent letters such as qS are separate symbols.
    tex = tex
      .replace(/[A-Za-z]_(\{(?:[^{}]|\{[^{}]*\})*\}|[A-Za-z0-9])/g, " ")
      .replace(/_(\{(?:[^{}]|\{[^{}]*\})*\}|\\?[A-Za-z0-9]+)/g, " ")
      .replace(/\\[A-Za-z]+/g, " ");
    keys.filter((k) => k.key.length === 1).forEach(take);
  }
  for (const [host, found] of groups) {
    if (!found.size) continue;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "symbols";
    button.setAttribute("aria-label", host.matches(".katex-display") ? "Symbols in this equation" : "Symbols in this derivation");
    host.classList.add("has-symbols");
    host.append(button);
    bind(button, () => stack([...found].map((entry) => entry())), "button");
  }
}

// Readable form of a TeX key for the symbol list.
function plain(key) {
  return key
    .replace(/\\rho/g, "ρ")
    .replace(/\\nu/g, "ν")
    .replace(/\\ell/g, "ℓ")
    .replace(/\\Phi/g, "Φ")
    .replace(/\\Delta/g, "Δ")
    .replace(/\\Lambda/g, "Λ")
    .replace(/\\kappa/g, "κ")
    .replace(/\^\\star/g, "*")
    .replace(/[{}]/g, "");
}

function init() {
  const root = document.querySelector(".content, .wp-body, .mn-article");
  if (!root) return;
  box = document.createElement("div");
  box.id = "mn-tip";
  box.setAttribute("role", "tooltip");
  box.hidden = true;
  box.addEventListener("pointerenter", () => clearTimeout(timer));
  box.addEventListener("pointerleave", later);
  document.body.append(box);
  const series = root.matches(".wp-body");
  const { symbols, words } = readNotation();
  // The built-in drag symbols only hold under those notes' conventions.
  if (!series) {
    for (const [tex, text] of Object.entries(SYMBOLS)) {
      symbols.set(norm(tex), { tex, entry: () => row(`${plain(tex)}: ${text}`) });
    }
  }
  const terms = [
    ...words.map(([word, entry]) => [new RegExp(`(?<![\\w-])${escapeRe(word)}(?![\\w-])`), entry]),
    ...(series ? TERMS.filter(([p]) => !DRAG_ONLY.some((t) => p.test(t))) : TERMS),
  ];
  markSymbols(root, symbols);
  markTagged(root);
  if (!series) markCitations(root);
  markCrossRefs(root);
  markTerms(root, terms);
  addEventListener("keydown", (e) => e.key === "Escape" && hide());
  addEventListener("pointerdown", (e) => !e.target.closest(".tip, #mn-tip") && hide());
}

// KaTeX renders from a deferred script, so wait until the page has loaded.
if (document.readyState === "complete") init();
else addEventListener("load", init);
