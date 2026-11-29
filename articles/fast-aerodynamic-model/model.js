// Moens (Aerospace 2023, 10, 7) low-fidelity aerodynamic module, re-implemented.
// Internal units are SI because the paper's constants are SI; the page converts
// for display. Equation numbers in comments are the paper's.

export const FT = 0.3048; // m per ft

const rad = (d) => (d * Math.PI) / 180;
const lerp = (a, b, t) => a + (b - a) * t;

/* ---------- atmosphere: Eqs. 1-3, Table 1 ---------- */
const R = 287.04, G0 = 9.80665;

// Standard atmosphere to 32 km (geopotential metres). The paper's third layer is
// printed with a falling temperature; the standard atmosphere rises at 1 K/km.
export function atmosphere(h, { asPrinted = false, mu0 = 1.711e-5 } = {}) {
  const z = h / 1000;
  let T, P;
  if (z <= 11) {
    T = 288.15 - 6.5 * z;
    P = 101325 * Math.pow(T / 288.15, G0 / (R * 0.0065));
  } else if (z <= 20) {
    T = 216.65;
    P = 22632 * Math.exp((-G0 * (h - 11000)) / (R * 216.65));
  } else {
    const L = asPrinted ? -0.001 : 0.001; // K per m
    T = 216.65 + L * (h - 20000);
    P = 5474.9 * Math.pow(T / 216.65, -G0 / (R * L));
  }
  const rho = P / (R * T);
  const mu = mu0 * Math.pow(T / 273.15, 1.5) * ((273.15 + 110.4) / (T + 110.4)); // Eq. 3
  return { T, P, rho, mu, a: Math.sqrt(1.4 * R * T) };
}

/* ---------- geometry: Eqs. 4-9 ---------- */
// sections: [{ y, xle, c, tc, clmax, ka }] from the symmetry plane to the tip (m).
export function strips(sections, n = 80) {
  const half = sections.at(-1).y;
  const out = [];
  for (let s = 0; s < sections.length - 1; s++) {
    const a = sections[s], b = sections[s + 1];
    const span = b.y - a.y;
    if (span <= 0) continue;
    const count = Math.max(2, Math.round((n * span) / half));
    const dy = span / count;
    const sweepAt = (f) => Math.atan((b.xle + f * b.c - (a.xle + f * a.c)) / span);
    const sw = { le: sweepAt(0), q: sweepAt(0.25), h: sweepAt(0.5) };
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      out.push({
        y: lerp(a.y, b.y, t), dy, c: lerp(a.c, b.c, t), xle: lerp(a.xle, b.xle, t),
        tc: lerp(a.tc, b.tc, t), clmax: lerp(a.clmax, b.clmax, t), ka: lerp(a.ka, b.ka, t),
        seg: s, sweep: sw
      });
    }
  }
  return out;
}

export function geometry(sections, n) {
  const st = strips(sections, n);
  const b = 2 * sections.at(-1).y;
  let S = 0, c2 = 0, xc = 0, yc = 0, tcS = 0, s25 = 0, s50 = 0, sLE = 0;
  for (const k of st) {
    const dS = 2 * k.c * k.dy; // both halves
    S += dS;
    c2 += 2 * k.c * k.c * k.dy;
    xc += k.xle * dS;
    yc += k.y * dS;
    tcS += k.tc * dS;
    s25 += k.sweep.q * dS;
    s50 += k.sweep.h * dS;
    sLE += k.sweep.le * dS;
  }
  return {
    strips: st, b, S, AR: (b * b) / S,
    taper: sections.at(-1).c / sections[0].c,
    mac: c2 / S, xmac: xc / S, ymac: yc / S, tc: tcS / S,
    sweepLE: sLE / S, sweep25: s25 / S, sweep50: s50 / S
  };
}

/* ---------- lift: Eqs. 10-13 ---------- */
// Elliptic load: c(y) cl(y) = 4 S CL / (pi b) * sqrt(1 - (2y/b)^2).
export const localCl = (g, k, CL) => ((4 * g.S * CL) / (Math.PI * g.b) * Math.sqrt(1 - Math.pow((2 * k.y) / g.b, 2))) / k.c;

export function maxLift(g) {
  let CLmax = Infinity, y = 0;
  for (const k of g.strips) {
    const unit = localCl(g, k, 1);
    const limit = k.clmax / unit;
    if (limit < CLmax) { CLmax = limit; y = k.y; }
  }
  return { CLmax, y };
}

export function liftSlope(g, M, Dfus = 0, fuselageForm = "paper") {
  const d = Dfus / g.b;
  const F = 1.07 * (1 + d) ** 2;
  const root = Math.sqrt(1 + g.AR ** 2 * ((1 + Math.tan(g.sweep50) ** 2 - M * M) / 4));
  const wing = (Math.PI * g.AR) / (1 + root);
  // As published the factor stays 1.07 with no fuselage at all. Raymer's advice is
  // to hold the product just under 1 when it would exceed 1.
  const factor = fuselageForm === "raymer" ? (Dfus > 0 ? Math.min(0.98, F * (1 - d)) : 1) : F * (1 - d);
  return wing * factor; // per radian
}

/* ---------- induced drag: Eqs. 15-24 ---------- */
export function oswald(g, M, { Dfus = 0, winglet, sweepKey = "sweep25", wingletForm = "paper", clampDelta = false } = {}) {
  const delta = (0.0015 + 0.016 * (g.taper - 0.4) ** 2) * (g.AR * Math.sqrt(1 - M * M) - 4.5); // Eq. 17
  // Eq. 17 is a fit for 6 < beta*AR < 30; below 4.5 it turns negative (e > 1).
  const anderson = 1 / (1 + (clampDelta ? Math.max(0, delta) : delta));
  const wing = ((1 + Math.cos(g[sweepKey])) / 2) * anderson; // Eq. 20
  const kFus = 1 - 2 * (Dfus / g.b) ** 2; // Eq. 22
  let kWlt = 1, coef = 1;
  if (winglet && winglet.h > 0) {
    const d = winglet.cant;
    coef = 1 + 4e-4 * d + 1e-5 * d ** 2 - 3e-8 * d ** 3 - 5e-10 * d ** 4; // Eq. 24
    kWlt = wingletForm === "nita"
      ? (1 + (2 / 2.83) * (winglet.h / g.b)) ** 2 // Nita and Scholz Eq. 45, fleet average
      : (1 / coef) * (1 + (2 * winglet.h) / g.b) ** 2; // Eq. 23
  }
  return { delta, anderson, wing, kFus, coef, kWlt, e: wing * kFus * kWlt };
}

/* ---------- friction: Eqs. 25-32 ---------- */
export const cfLaminar = (Re) => 1.328 / Math.sqrt(Re); // Eq. 27
export const cfTurbulent = (Re, M) => 0.455 / (Math.log10(Re) ** 2.58 * (1 + 0.144 * M * M) ** 0.65); // Eq. 28

// One surface of a strip with transition at x/c = xt (Eqs. 26, 29-32).
export function cfTransition(Rec, xt) {
  if (xt >= 0.999) return cfLaminar(Rec);
  const ReX = Rec * Math.max(xt, 0);
  const thetaTr = xt > 0 ? (xt * 0.664) / Math.sqrt(ReX) : 0; // theta/c, Eq. 29
  const ReUnitC = Rec; // Reynolds number based on one chord
  // Eq. 30 in chord units: theta/c = 0.02208 (L/c)^(5/6) / Re_c^(1/6)
  const Lfict = Math.pow((thetaTr / 0.02208) * Math.pow(ReUnitC, 1 / 6), 1.2);
  const Ltur = Lfict + (1 - Math.max(xt, 0)); // Eq. 31
  const thetaTE = (0.02208 * Ltur) / Math.pow(Rec * Ltur, 1 / 6); // Eq. 32
  return 2 * thetaTE; // Eq. 26
}

// Transition location for one surface versus lift coefficient (paper Fig. 11).
// Suction side: full extent up to CL_adapt + 0.25, then linear to zero at CL 1.50.
// Pressure side: full extent from CL_adapt - 0.15 up, linear to zero at CL -0.50.
export function transitionAt(CL, { xmax = 0, CLadapt = 0.5, side = "upper" }) {
  if (!xmax) return 0;
  if (side === "upper") {
    const knee = CLadapt + 0.25;
    return CL <= knee ? xmax : xmax * Math.max(0, (1.5 - CL) / (1.5 - knee));
  }
  const knee = CLadapt - 0.15;
  return CL >= knee ? xmax : xmax * Math.max(0, (CL + 0.5) / (knee + 0.5));
}

/* ---------- form factors: Table 2 ---------- */
export const ffWing = (tc, sweep50) => (3.4004 * tc - 0.4578 * tc ** 2 + 13.0119 * tc ** 3) * Math.cos(sweep50) ** 2 + 1;
export const ffFuselage = (L, D) => 1 + 60 / (L / D) ** 3 + 0.0025 * (L / D);
export const ffSurface = (tc, sweep) => 1 + 3.52 * tc * Math.cos(sweep);
export const ffNacelle = (D, L) => 1 + 0.35 * (D / L);

/* ---------- nacelle interference: Eqs. 33-34 ---------- */
export function interference(zOverD) {
  if (zOverD >= 0) return Math.max(1, 1.5 - 0.25 * zOverD);
  const arg = Math.min(1, Math.max(-1, 1 + 2 * zOverD));
  return Math.max(1, 1.5 * (1 - Math.acos(arg) / Math.PI));
}

/* ---------- lift-dependent profile drag: Eqs. 36-37 ---------- */
export function additiveReference(CLmax, tc, sweep25) {
  return (0.01 * CLmax - 0.0046 * (1 + 2.75 * tc + 100 * tc ** 4)) * Math.cos(sweep25) ** 3;
}

// Torenbeek (1982) Eq. F-32: no t/c^4 term, no sweep or Mach factors, and a
// Reynolds-number term below 1e7.
export function additiveReferenceTorenbeek(CLmax, tc, Re) {
  const lead = Re > 1e7 ? 0.01 * CLmax : (67 * CLmax) / Math.log10(Re) ** 4.5;
  return lead - 0.0046 * (1 + 2.75 * tc);
}

/* ---------- wave drag: Eqs. 38-44 ---------- */
export function divergenceMach(ka, cl, tc, sweep) {
  const c = Math.cos(sweep);
  return ka / c - cl / (10 * c ** 3) - tc / c ** 2; // Eq. 42
}
export const MCR_OFFSET = Math.cbrt(0.1 / 80); // Eq. 43

/* ---------- full build-up: Eq. 14 ---------- */
// cfg = { sections, M, alt (m), alpha0 (deg), CL0, Sref?, xPara,
//   fus?: {L, D}, winglet?: {h, cant, S, tc, sweep, c}, tails?: [{S, tc, sweep, c}],
//   nacelle?: {n, Dfan, z, parts:[{D, L}]}, laminar?: {upper:{xmax,CLadapt,width}, lower:{...}} }
export function prepare(cfg) {
  const g = geometry(cfg.sections, cfg.n ?? 80);
  const atm = atmosphere(cfg.alt);
  const V = cfg.M * atm.a;
  return {
    g, atm, V, Sref: cfg.Sref ?? g.S, reUnit: (atm.rho * V) / atm.mu,
    max: maxLift(g),
    slope: liftSlope(g, cfg.M, cfg.fus?.D ?? 0, cfg.fuselageForm)
  };
}

export function drag(cfg, CL, pre = prepare(cfg), opts = {}) {
  const { g, Sref } = pre;
  const M = cfg.M;
  const waveSweep = opts.waveSweep ?? "le";
  const lam = cfg.laminar;
  // Re can be forced (wind-tunnel cases quote a Reynolds number on the mean chord).
  const reUnit = cfg.ReMac ? cfg.ReMac / g.mac : pre.reUnit;

  const os = oswald(g, M, { Dfus: cfg.fus?.D ?? 0, winglet: cfg.winglet, wingletForm: opts.wingletForm, clampDelta: opts.clampDelta });
  const induced = (CL * CL) / (Math.PI * g.AR * os.e) * (g.S / Sref); // Eq. 15

  let wing = 0, add = 0, wave = 0;
  const waveStrips = [];
  const addRefs = [];
  const CL0 = cfg.CL0 ?? 0;
  const xU = lam ? transitionAt(CL, { ...lam.upper, side: "upper" }) : 0;
  const xL = lam?.lower ? transitionAt(CL, { ...lam.lower, side: "lower" }) : 0;

  for (const k of g.strips) {
    const dS = 2 * k.c * k.dy; // planform area of the strip, both halves
    const Re = reUnit * k.c;
    const surface = (xt) => (xt > 0 ? cfTransition(Re, xt) : cfTurbulent(Re, M));
    wing += ((surface(xU) + surface(xL)) * ffWing(k.tc, k.sweep.h) * dS) / Sref; // Eq. 25, S_wet = 2 S

    const torenbeek = opts.additive === "torenbeek";
    const ref = torenbeek
      ? additiveReferenceTorenbeek(pre.max.CLmax, k.tc, Re)
      : additiveReference(pre.max.CLmax, k.tc, k.sweep.q);
    addRefs.push(ref);
    const ratio = (CL - CL0) / (pre.max.CLmax - CL0);
    const compress = torenbeek ? 1 : Math.sqrt(Math.max(0, 1 - (M * Math.cos(k.sweep.q)) ** 2));
    add += (0.75 * ref * ratio ** 2 * compress * dS) / Sref; // Eq. 36

    const cl = localCl(g, k, CL);
    const Mdd = divergenceMach(k.ka, cl, k.tc, k.sweep[waveSweep]);
    const Mcr = Mdd - MCR_OFFSET;
    const d = M > Mcr ? (20 * (M - Mcr) ** 4 * dS) / Sref : 0; // Eq. 44
    wave += d;
    waveStrips.push({ y: k.y, cl, Mdd, Mcr, cd: d, tc: k.tc });
  }

  const flat = (area, c, ff) => (cfTurbulent(reUnit * c, M) * ff * area) / Sref;
  const fus = cfg.fus ? flat(Math.PI * cfg.fus.L * cfg.fus.D, cfg.fus.L, ffFuselage(cfg.fus.L, cfg.fus.D)) : 0;
  const wlt = cfg.winglet?.S ? flat(2 * cfg.winglet.S, cfg.winglet.c, ffSurface(cfg.winglet.tc, cfg.winglet.sweep)) : 0;
  const tail = (cfg.tails ?? []).reduce((s, t) => s + flat(2 * t.S, t.c, ffSurface(t.tc, t.sweep)), 0);

  let nac = 0, QN = 1;
  if (cfg.nacelle?.n) {
    const N = cfg.nacelle;
    QN = interference(N.z / N.Dfan);
    const part = N.parts.map((p) => flat(2 * Math.PI * p.D * p.L, p.L, ffNacelle(p.D, p.L)));
    nac = N.n * (QN * part[0] + (part[1] ?? 0)); // Eq. 35
  }

  const friction = wing + fus + wlt + tail + nac;
  const parasitic = (cfg.xPara ?? 0) * friction; // Eq. 45
  const total = induced + friction + add + wave + parasitic;
  return {
    CL, total, induced, friction, add, wave, parasitic,
    parts: { wing, fus, wlt, tail, nac }, oswald: os, QN, xU, xL, waveStrips,
    addRefMin: Math.min(...addRefs)
  };
}

export const alphaOf = (cfg, pre, CL) => (cfg.alpha0 ?? 0) + (CL / pre.slope) * (180 / Math.PI);

export { rad };
