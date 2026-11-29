// Component zero-lift drag build-up (Raymer Eqs. 12.24, 12.27, 12.28, 12.30, 12.31).
// Preset geometry is illustrative only, not data for any particular aircraft.
const AIR = { sl: { nu: 1.572e-4, a: 1116.4, rho: 0.002377 }, h35: { nu: 4.02e-4, a: 973.1, rho: 0.000738 } };

// [name, type, wetted ft², length ft, t/c or fineness, sweep deg, Q, laminar %]
const PRESETS = {
  light: {
    V: 200, alt: "sl", S: 174, k: "2.08e-5", misc: 1.5, lp: 7,
    comps: [
      ["Wing", "surface", 320, 4.9, 0.12, 0, 1.0, 10],
      ["Fuselage", "body", 310, 24, 5.5, 0, 1.0, 0],
      ["Horizontal tail", "surface", 70, 3.2, 0.1, 5, 1.04, 10],
      ["Vertical tail", "surface", 40, 3.6, 0.1, 30, 1.04, 10]
    ]
  },
  jet: {
    V: 827, alt: "h35", S: 5500, k: "2.08e-5", misc: 6, lp: 3.5,
    comps: [
      ["Wing", "surface", 9800, 27.3, 0.094, 37.5, 1.0, 0],
      ["Fuselage", "body", 13000, 225, 10.5, 0, 1.0, 0],
      ["Horizontal tail", "surface", 2400, 18, 0.09, 37, 1.04, 0],
      ["Vertical tail", "surface", 1600, 24, 0.1, 45, 1.04, 0],
      ["Nacelles (4)", "body", 2200, 18, 2.2, 0, 1.3, 0]
    ]
  }
};

const $ = (id) => document.getElementById(id);
const tbody = document.querySelector("#comps tbody");

function formFactor(type, shape, sweep, M, method) {
  if (type === "body") {
    return method === "hoerner" ? 1 + 1.5 / shape ** 1.5 + 7 / shape ** 3 : 0.9 + 5 / shape ** 1.5 + shape / 400;
  }
  if (method === "hoerner") return 1 + 2 * shape + 60 * shape ** 4;
  const xc = M < 0.5 ? 0.3 : 0.5;
  const thickness = 1 + (0.6 / xc) * shape + 100 * shape ** 4;
  return thickness * 1.34 * M ** 0.18 * Math.cos((sweep * Math.PI) / 180) ** 0.28;
}

// Nacelles are short bodies: Raymer Eq. 12.32.
const nacelleFF = (fineness) => 1 + 0.35 / fineness;

function friction(Re, M, length, k, laminar) {
  const cutoff = 38.21 * (length / k) ** 1.053;
  const turbulent = 0.455 / (Math.log10(Math.min(Re, cutoff)) ** 2.58 * (1 + 0.144 * M * M) ** 0.65);
  const lam = 1.328 / Math.sqrt(Re);
  return laminar * lam + (1 - laminar) * turbulent;
}

function load(name) {
  const p = PRESETS[name];
  for (const key of ["V", "alt", "S", "k", "misc", "lp"]) $(key).value = p[key];
  // Column headings are repeated on each cell for the narrow, stacked layout.
  const heads = [...document.querySelectorAll("#comps th")].map((th) => th.textContent);
  tbody.innerHTML = p.comps
    .map(([label, type, ...values]) => {
      const cells = values
        .map((v, i) =>
          type === "body" && i === 3
            ? "<td></td>"
            : `<td data-h="${heads[i + 1]}"><input type="number" inputmode="decimal" step="any" min="0" value="${v}" data-i="${i}" aria-label="${label}, ${heads[i + 1]}"></td>`
        )
        .join("");
      const outputs = heads.slice(7).map((h) => `<td class="n" data-h="${h}"></td>`).join("");
      return `<tr data-type="${type}" data-label="${label}"><td>${label}</td>${cells}${outputs}</tr>`;
    })
    .join("");
  update();
}

function update() {
  const air = AIR[$("alt").value];
  const V = Number($("V").value);
  const S = Number($("S").value);
  const k = Number($("k").value);
  const method = $("method").value;
  const M = V / air.a;
  const items = [];
  let wetted = 0;

  for (const row of tbody.rows) {
    const v = [0, 0, 0, 0, 0, 0];
    for (const input of row.querySelectorAll("input")) v[Number(input.dataset.i)] = Number(input.value);
    const [swet, length, shape, sweep, Q, laminarPct] = v;
    const out = [...row.querySelectorAll("td.n")];
    const Re = (V * length) / air.nu;
    const valid = swet >= 0 && length > 0 && shape > 0 && Re > 1000 && sweep < 80;
    if (!valid) {
      out.forEach((td) => (td.textContent = "–"));
      continue;
    }
    const Cf = friction(Re, M, length, k, Math.min(Math.max(laminarPct, 0), 100) / 100);
    const nacelle = row.dataset.label.startsWith("Nacelle") && method === "raymer";
    const FF = nacelle ? nacelleFF(shape) : formFactor(row.dataset.type, shape, sweep, M, method);
    const f = Cf * FF * Q * swet;
    [(Re / 1e6).toFixed(1), Cf.toFixed(5), FF.toFixed(2), f.toFixed(2)].forEach((t, i) => (out[i].textContent = t));
    items.push([row.dataset.label, f]);
    wetted += swet;
  }

  const clean = items.reduce((sum, [, f]) => sum + f, 0);
  const misc = Number($("misc").value);
  // Leakage and protuberance is taken as a share of the parasite drag before it.
  const leak = (clean + misc) * (Number($("lp").value) / 100);
  items.push(["Miscellaneous", misc], ["Leakage and protuberance", leak]);
  const total = clean + misc + leak;

  const ok = S > 0 && wetted > 0 && V > 0;
  $("outF").textContent = ok ? `${total.toFixed(2)} ft²` : "–";
  $("outCD").textContent = ok ? (total / S).toFixed(4) : "–";
  $("outCfe").textContent = ok ? (total / wetted).toFixed(4) : "–";
  $("outD").textContent = ok ? `${Math.round(0.5 * air.rho * V * V * total).toLocaleString("en-US")} lb` : "–";

  const max = Math.max(...items.map(([, f]) => f), 1e-9);
  $("bars").innerHTML = items
    .map(([label, f]) => `<div class="bar"><span>${label}</span><span class="track"><i style="width:${(100 * Math.max(f, 0)) / max}%"></i></span><b>${f.toFixed(2)}</b></div>`)
    .join("");
}

$("preset").addEventListener("change", (e) => load(e.target.value));
$("calc").addEventListener("input", (e) => {
  if (e.target.id !== "preset") update();
});
load("light");
