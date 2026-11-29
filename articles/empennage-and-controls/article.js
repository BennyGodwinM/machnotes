// Interactive figures and schematics for the empennage note.
import { C, rad, deg, fx, el, label, line, path, arrow, canvas, legend, plot, range, sample, figure } from "../../assets/series.js";

const RHO0 = 0.002377; // slug/ft3, sea level
const KT = 1.6878; // ft/s per knot

/* ---------- relations ---------- */
// Plain-flap effectiveness, empirical upper limit [R Eq. 16.18].
const tau = (r) => 1.576 * r ** 3 - 3.458 * r ** 2 + 2.882 * r;
// Subsonic lift-curve slope per rad [R Eqs. 12.6 to 12.8], area and fuselage factors omitted.
const slope = (A, M, sweep, eta = 0.95) => {
  const b2 = 1 - M * M;
  return (2 * Math.PI * A) / (2 + Math.sqrt(4 + ((A * A * b2) / (eta * eta)) * (1 + Math.tan(rad(sweep)) ** 2 / b2)));
};

/* ---------- drawing helpers ---------- */
const poly = (svg, pts, stroke, fill = "none", width = 2) => path(svg, pts, { stroke, fill, width, close: true });
// Fit a drawing in unit width into the host; returns mappers.
function stage(host, ratio, title, maxW = 720, minH = 200) {
  const { svg, width } = canvas(host, 10, title);
  const w = Math.min(width, maxW), x0 = (width - w) / 2, h = Math.max(minH, Math.round(w * ratio));
  svg.setAttribute("height", h);
  svg.setAttribute("viewBox", `0 0 ${width} ${h}`);
  return { svg, w, h, width, X: (u) => x0 + u * w, Y: (v) => v * h };
}

/* ---------- Figure 2: aft arrangements ---------- */
figure("fig-arr", (host) => {
  const { svg, width } = canvas(host, 10, "Six aft tail arrangements seen from behind");
  const cols = width < 480 ? 2 : 3;
  const w = Math.min(width, 780), x0 = (width - w) / 2, cw = w / cols, ch = Math.max(120, Math.min(170, cw * 0.85));
  const rows = Math.ceil(6 / cols);
  svg.setAttribute("height", rows * ch);
  svg.setAttribute("viewBox", `0 0 ${width} ${rows * ch}`);
  const H = (x1, y1, x2, y2) => line(svg, x1, y1, x2, y2, C.blue, 4);
  const V = (x1, y1, x2, y2) => line(svg, x1, y1, x2, y2, C.primary, 4);
  const names = ["Conventional", "T-tail", "Cruciform", "H-tail", "V-tail", "Twin, canted"];
  names.forEach((name, i) => {
    const cx = x0 + (i % cols) * cw + cw / 2, top = Math.floor(i / cols) * ch;
    const cy = top + ch * 0.66, r = Math.min(cw, ch) * 0.1, s = Math.min(cw * 0.36, ch * 0.4), hh = ch * 0.46;
    el("circle", { cx, cy, r, fill: C.panel, stroke: C.muted, "stroke-width": 2 }, svg);
    if (i === 0) { H(cx - s, cy, cx - r, cy); H(cx + r, cy, cx + s, cy); V(cx, cy - r, cx, cy - hh); }
    if (i === 1) { V(cx, cy - r, cx, cy - hh); H(cx - s, cy - hh, cx + s, cy - hh); }
    if (i === 2) { V(cx, cy - r, cx, cy - hh); H(cx - s, cy - hh * 0.6, cx + s, cy - hh * 0.6); }
    if (i === 3) { H(cx - s, cy, cx - r, cy); H(cx + r, cy, cx + s, cy); V(cx - s, cy - hh * 0.55, cx - s, cy + ch * 0.08); V(cx + s, cy - hh * 0.55, cx + s, cy + ch * 0.08); }
    if (i === 4) { for (const k of [-1, 1]) line(svg, cx + k * r * 0.7, cy - r * 0.7, cx + k * s, cy - hh * 0.85, C.primary, 4); }
    if (i === 5) { H(cx - s, cy + r * 0.5, cx - r, cy + r * 0.5); H(cx + r, cy + r * 0.5, cx + s, cy + r * 0.5); for (const k of [-1, 1]) V(cx + k * r * 0.7, cy - r * 0.7, cx + k * s * 0.75, cy - hh * 0.9); }
    label(svg, cx, top + ch - 8, name, { anchor: "middle", fill: C.text, size: 12 });
  });
});

/* ---------- Figure 3: volume sizing ---------- */
figure("fig-volume", (host, v) => {
  const c = v.S / v.b, l = (v.arm / 100) * v.lf;
  const ch = v.ch * (v.t ? 0.95 : 1), cv = v.cv * (v.t ? 0.95 : 1);
  const Sh = (ch * c * v.S) / l, Sv = (cv * v.b * v.S) / l;
  const A = (v.b * v.b) / v.S;
  const factor = A > 2.5 ? (A + 2) / (A - 2) : NaN;
  const ShT = (0.2 * (v.S * c + 2 * v.w * v.w * v.lf) * factor) / l;
  const SvT = (0.03 * (v.S * v.b + 10 * v.w * v.w * v.lf)) / l;
  const rows = [["Horizontal, volume", Sh, C.primary], ["Horizontal, A.7", ShT, C.blue], ["Vertical, volume", Sv, C.primary], ["Vertical, A.8", SvT, C.blue]];
  const { svg, width } = canvas(host, 210, "Tail areas by two methods");
  const max = Math.max(...rows.map((r) => (Number.isFinite(r[1]) ? r[1] : 0)), 1);
  rows.forEach(([name, val, color], i) => {
    const y = 8 + i * 50;
    label(svg, 0, y + 12, name, { fill: C.text, size: 12 });
    const bw = Number.isFinite(val) ? Math.max(2, (val / max) * (width - 84)) : 0;
    el("rect", { x: 0, y: y + 18, width: bw, height: 18, rx: 3, fill: color }, svg);
    label(svg, bw + 8, y + 32, Number.isFinite(val) ? `${fx(val, 0)} ft²` : "n/a", { fill: C.ink, size: 12 });
  });
  const gamma = deg(Math.atan(Math.sqrt(Sv / Sh)));
  return [["Tail arm, ft", fx(l, 1)], ["Reference chord S/b, ft", fx(c, 2)], ["Aspect ratio", fx(A, 2)], ["S_h / S, volume method", fx(Sh / v.S, 3)], ["V-tail total area, ft²", fx(Sh + Sv, 0)], ["V-tail dihedral, deg", fx(gamma, 1)]];
});

/* ---------- Figure 4: moment free body ---------- */
figure("fig-moment", (host) => {
  const { svg, w, X, Y } = stage(host, 0.42, "Forces and moments in pitch", 760, 220);
  line(svg, X(0.04), Y(0.55), X(0.96), Y(0.55), C.axis, 6);
  poly(svg, [[X(0.22), Y(0.55)], [X(0.3), Y(0.51)], [X(0.46), Y(0.55)]], C.blue, C.blue, 1);
  poly(svg, [[X(0.84), Y(0.55)], [X(0.88), Y(0.52)], [X(0.95), Y(0.55)]], C.blue, C.blue, 1);
  const small = w < 460;
  arrow(svg, X(0.29), Y(0.52), X(0.29), Y(0.14), C.primary, 3);
  label(svg, X(0.29), Y(0.09), small ? "L wing" : "wing lift", { anchor: "middle", fill: C.primary, size: 12 });
  arrow(svg, X(0.45), Y(0.58), X(0.45), Y(0.86), C.amber, 3);
  label(svg, X(0.45), Y(0.95), "W at c.g.", { anchor: "middle", fill: C.amber, size: 12 });
  el("circle", { cx: X(0.45), cy: Y(0.55), r: 6, fill: C.amber, stroke: "#000", "stroke-width": 2 }, svg);
  arrow(svg, X(0.89), Y(0.57), X(0.89), Y(0.8), C.red, 3);
  label(svg, X(0.89), Y(0.9), small ? "L tail" : "tail download", { anchor: "middle", fill: C.red, size: 12 });
  // nose-down wing moment: arc with arrow
  const cx = X(0.15), cy = Y(0.4), r = Math.max(16, w * 0.035);
  const arc = Array.from({ length: 25 }, (_, i) => { const t = rad(200 - i * 9); return [cx + r * Math.cos(t), cy - r * Math.sin(t)]; });
  path(svg, arc, { stroke: C.violet, width: 2 });
  const a = arc[arc.length - 2], b = arc[arc.length - 1];
  arrow(svg, a[0], a[1], b[0] + (b[0] - a[0]), b[1] + (b[1] - a[1]), C.violet, 2);
  label(svg, cx, cy - r - 8, "M ac", { anchor: "middle", fill: C.violet, size: 12 });
  line(svg, X(0.45), Y(0.3), X(0.89), Y(0.3), C.muted, 1, "4 4");
  label(svg, X(0.67), Y(0.26), small ? "tail arm" : "arm from c.g. to tail", { anchor: "middle", size: 12 });
});

/* ---------- Figure 5: neutral point ---------- */
figure("fig-np", (host, v) => {
  const ah = slope(v.A, 0.2, 37);
  const Ta = v.eta * v.s * ah * (1 - v.e);
  const dnp = (Ta * v.l) / (v.aw + Ta);
  const SM = dnp - v.x;
  legend(host, [["Your center of gravity", C.primary], ["Center of gravity 0.10 further aft", C.amber, true], ["At the neutral point", C.muted, true]]);
  const p = plot(host, { x: [0, 1.6], y: [-0.4, 0.3], xlabel: "lift coefficient", ylabel: "Cm about c.g.", xticks: range(0, 1.6, 0.4), yticks: range(-0.4, 0.3, 0.1), xfmt: (t) => fx(t, 1), yfmt: (t) => fx(t, 1), height: 340, title: "Pitching moment against lift coefficient" });
  p.curve([[0, 0], [1.6, 0]], { stroke: C.axis, width: 1 });
  p.curve([[0, v.m0], [1.6, v.m0]], { stroke: C.muted, dash: "4 4", width: 1.5 });
  p.curve([[0, v.m0], [1.6, v.m0 - (SM - 0.1) * 1.6]], { stroke: C.amber, dash: "7 5", width: 2 });
  p.curve([[0, v.m0], [1.6, v.m0 - SM * 1.6]]);
  const trim = v.m0 / SM;
  if (Number.isFinite(trim) && trim >= 0 && trim <= 1.6) p.dot(trim, 0, C.primary);
  return [["Tail slope, per rad", fx(ah, 2)], ["Tail term T_a", fx(Ta, 3)], ["Neutral point aft of a.c., chords", fx(dnp, 3)], ["Static margin, chords", fx(SM, 3)], ["Cmα, total slope", fx(-(v.aw + Ta) * SM, 2)], ["Cmα, wing slope", fx(-v.aw * SM, 2)], ["Trim lift coefficient", Number.isFinite(trim) && trim >= 0 && trim < 10 ? fx(trim, 2) : "none"], ["State", SM > 0.005 ? "Stable" : SM < -0.005 ? "Unstable" : "Neutral"]];
});

/* ---------- Figure 6: downwash and wake ---------- */
figure("fig-wake", (host) => {
  const { svg, w, X, Y } = stage(host, 0.42, "Downwash and wake behind a wing", 760, 220);
  const small = w < 460;
  // wing section
  poly(svg, [[X(0.08), Y(0.5)], [X(0.14), Y(0.43)], [X(0.22), Y(0.47)], [X(0.3), Y(0.56)], [X(0.18), Y(0.55)]], C.blue, C.panel);
  // wake band trailing down and aft
  poly(svg, [[X(0.3), Y(0.55)], [X(0.96), Y(0.66)], [X(0.96), Y(0.82)], [X(0.3), Y(0.58)]], C.red, "rgba(248,113,113,0.16)", 1);
  label(svg, X(0.58), Y(0.81), "wake", { anchor: "middle", fill: C.red, size: 12 });
  for (const [u, k] of [[0.38, 0.13], [0.54, 0.11], [0.7, 0.09]]) arrow(svg, X(u), Y(0.37), X(u + 0.1), Y(0.37 + k), C.muted, 1.5);
  label(svg, X(0.4), Y(0.3), small ? "downwash" : "flow deflected by downwash", { fill: C.text, size: 12 });
  line(svg, X(0.8), Y(0.16), X(0.92), Y(0.16), C.primary, 5);
  label(svg, X(0.86), Y(0.09), "high tail", { anchor: "middle", fill: C.primary, size: 12 });
  line(svg, X(0.8), Y(0.6), X(0.92), Y(0.6), C.amber, 5);
  label(svg, X(0.86), Y(0.54), "low tail", { anchor: "middle", fill: C.amber, size: 12 });
  arrow(svg, X(0.01), Y(0.2), X(0.12), Y(0.2), C.muted, 2);
  label(svg, X(0.01), Y(0.13), "flight flow", { size: 12 });
});

/* ---------- Figure 7: scissor plot ---------- */
figure("fig-scissor", (host, v) => {
  const sm = 0.02 * v.l; // chords
  const kAft = 1 / (v.k * (1 - v.e) * v.l * v.q); // d(Sh/S)/dx, aft limit
  const aft = (x) => kAft * (x + sm);
  const fwd = (x) => (v.cm + v.cl * x) / (v.clh * v.l * v.q);
  // S at which x_aft - x_fwd equals the range
  const gain = 1 / kAft - (v.clh * v.l * v.q) / v.cl;
  const S = (v.r + sm - v.cm / v.cl) / gain;
  const xa = S / kAft - sm, xf = (S * v.clh * v.l * v.q - v.cm) / v.cl;
  legend(host, [["Forward (trim) limit", C.red], ["Aft (stability) limit", C.blue], ["Smallest tail for the range", C.primary]]);
  const p = plot(host, { x: [-0.6, 0.8], y: [0, 0.6], xlabel: "(x c.g. − x a.c.) / chord", ylabel: "Sh / S", xticks: range(-0.6, 0.8, 0.2), yticks: range(0, 0.6, 0.1), xfmt: (t) => fx(t, 1), yfmt: (t) => fx(t, 1), height: 360, title: "Tail area against center of gravity limits" });
  p.curve(sample(-0.6, 0.8, 2, fwd), { stroke: C.red });
  p.curve(sample(-0.6, 0.8, 2, aft), { stroke: C.blue });
  if (S >= 0 && S <= 0.6) {
    p.curve([[xf, S], [xa, S]], { stroke: C.primary, width: 5 });
    p.dot(xf, S, C.primary); p.dot(xa, S, C.primary);
  }
  const V = S * v.l;
  return [["Smallest S_h / S", fx(S, 3)], ["Tail volume at that area", fx(V, 2)], ["Forward limit, chords", fx(xf, 3)], ["Aft limit, chords", fx(xa, 3)], ["Stability margin used, chords", fx(sm, 3)]];
});

/* ---------- Figure 8: trim ---------- */
figure("fig-trim", (host, v) => {
  const t = tau(v.cf), eta = 0.9, sm = v.sm / 100;
  const cmd = -eta * v.v * v.a * t;
  const de = (cl) => deg((-v.m0 + sm * cl) / cmd);
  legend(host, [["Elevator to trim", C.primary], ["±20 deg limits", C.red, true]]);
  const p = plot(host, { x: [0, 2], y: [-30, 30], xlabel: "lift coefficient", ylabel: "elevator, deg (down +)", xticks: range(0, 2, 0.4), yticks: range(-30, 30, 10), xfmt: (x) => fx(x, 1), height: 340, title: "Elevator deflection to trim against lift coefficient" });
  p.curve([[0, 0], [2, 0]], { stroke: C.axis, width: 1 });
  for (const y of [-20, 20]) p.curve([[0, y], [2, y]], { stroke: C.red, dash: "7 5", width: 2 });
  p.curve([[0, de(0)], [2, de(2)]]);
  if (Math.abs(de(v.cl)) <= 30) p.dot(v.cl, de(v.cl), C.primary);
  const x = v.np - sm;
  const clh = (v.m0 + v.cl * x) / (v.v * eta);
  const dcd = eta * 0.24 * v.k * clh * clh;
  return [["Control effectiveness τ", fx(t, 3)], ["CMδ, per rad", fx(cmd, 2)], ["Elevator at chosen CL, deg", fx(de(v.cl), 1)], ["Within 20 deg?", Math.abs(de(v.cl)) <= 20 ? "Yes" : "No"], ["Tail lift coefficient", fx(clh, 3)], ["Tail load", clh < -0.0005 ? "Down" : clh > 0.0005 ? "Up" : "Zero"], ["Trim drag coefficient", fx(dcd, 5)]];
});

/* ---------- Figure 9: directional stability ---------- */
figure("fig-cnb", (host, v) => {
  const av = slope(1.55 * v.A, v.m, v.sw);
  const fus = -1.3 * v.v * v.hw;
  const side = (s) => 0.724 + (3.06 * s) / (1 + Math.cos(rad(35))) + 0.009 * 9;
  const fin = (s) => s * v.l * av * side(s);
  const total = (s) => fus + fin(s);
  legend(host, [["Fuselage plus fin", C.primary], ["Fin alone", C.blue, true], ["0.08 to 0.17 band", C.amber, true]]);
  const p = plot(host, { x: [0, 0.3], y: [-0.2, 0.5], xlabel: "fin area ratio Sv / S", ylabel: "Cnβ per rad", xticks: range(0, 0.3, 0.05), yticks: range(-0.2, 0.5, 0.1), xfmt: (t) => fx(t, 2), yfmt: (t) => fx(t, 1), height: 340, title: "Directional stability against fin area" });
  for (const y of [0.08, 0.17]) p.curve([[0, y], [0.3, y]], { stroke: C.amber, dash: "4 4", width: 1.5 });
  p.curve([[0, 0], [0.3, 0]], { stroke: C.axis, width: 1 });
  p.curve(sample(0, 0.3, 60, fin), { stroke: C.blue, dash: "7 5", width: 2 });
  p.curve(sample(0, 0.3, 60, total));
  p.dot(v.s, total(v.s), C.primary);
  const need = (target) => {
    let lo = 0, hi = 1;
    if (total(hi) < target) return NaN;
    for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; (total(m) < target ? (lo = m) : (hi = m)); }
    return hi;
  };
  return [["Fin slope, per rad", fx(av, 2)], ["Sidewash and q factor", fx(side(v.s), 3)], ["Fuselage Cnβ", fx(fus, 3)], ["Total Cnβ", fx(total(v.s), 3)], ["Sv/S for 0.08", fx(need(0.08), 3)], ["Sv/S for 0.17", fx(need(0.17), 3)]];
});

/* ---------- Figure 10: engine out and crosswind ---------- */
figure("fig-oei", (host, v) => {
  const S = 4130, b = 192.8;
  const cnd = 0.9 * v.a * ((v.sv * v.lv) / (S * b)) * tau(v.cf);
  const moment = v.t * 1000 * v.le;
  const eng = (kt) => deg(moment / (0.5 * RHO0 * (kt * KT) ** 2 * S * b * cnd));
  const cross = deg((v.cnb * Math.asin(0.2)) / cnd);
  legend(host, [["Engine out", C.primary], ["Crosswind 0.2 V", C.blue], ["20 deg limit", C.red, true]]);
  const p = plot(host, { x: [100, 220], y: [0, 45], xlabel: "speed, kt", ylabel: "rudder, deg", xticks: range(100, 220, 20), yticks: range(0, 45, 5), height: 340, title: "Rudder deflection required against speed" });
  p.curve([[100, 20], [220, 20]], { stroke: C.red, dash: "7 5", width: 2 });
  p.curve([[100, cross], [220, cross]], { stroke: C.blue });
  p.curve(sample(100, 220, 80, eng));
  const vmin = Math.sqrt(moment / (0.5 * RHO0 * S * b * cnd * rad(20))) / KT;
  return [["Control effectiveness τ", fx(tau(v.cf), 3)], ["Rudder power, per rad", fx(cnd, 3)], ["Engine-out at 150 kt, deg", fx(eng(150), 1)], ["Lowest speed within 20 deg, kt", fx(vmin, 0)], ["Crosswind case, deg", fx(cross, 1)]];
});

/* ---------- Figure 11: spin wake ---------- */
figure("fig-spin", (host) => {
  const { svg, w, X, Y } = stage(host, 0.55, "Wake of a stalled horizontal tail across the rudder", 620, 240);
  const h = Y(1);
  const base = Y(0.8), top = Y(0.12);
  // fuselage and fin
  poly(svg, [[X(0.04), base], [X(0.86), base], [X(0.86), Y(0.9)], [X(0.04), Y(0.9)]], C.muted, C.panel);
  poly(svg, [[X(0.42), base], [X(0.62), top], [X(0.74), top], [X(0.74), base]], C.primary, "none");
  // rudder
  poly(svg, [[X(0.74), base], [X(0.74), top], [X(0.84), top], [X(0.88), base]], C.blue, "rgba(96,165,250,0.18)");
  // tailplane and its wake at 45 deg
  const t0 = X(0.5), t1 = X(0.7), y = base - 4;
  const rise = Math.min(y - Y(0.04), X(0.96) - t1);
  poly(svg, [[t0, y], [t1, y], [t1 + rise, y - rise], [t0 + rise, y - rise]], C.red, "rgba(248,113,113,0.16)", 1);
  line(svg, t0, y, t1, y, C.amber, 6);
  label(svg, X(0.96), Y(0.98), "amber: stalled tailplane", { anchor: "end", fill: C.amber, size: 12 });
  label(svg, X(0.04), Y(0.34), "wake, 45 deg", { fill: C.red, size: 12 });
  line(svg, X(0.04) + 80, Y(0.34) + 4, t0 + rise * 0.5, y - rise * 0.5, C.red, 1, "3 3");
  label(svg, X(0.96), Math.max(12, top - h * 0.03), "rudder", { anchor: "end", fill: C.blue, size: 12 });
  arrow(svg, X(0.04), Y(0.1), X(0.18), Y(0.1), C.muted, 2);
  label(svg, X(0.04), Y(0.19), "aft is right", { size: 12 });
});

/* ---------- Figure 13: hinge moments ---------- */
figure("fig-hinge", (host, v) => {
  const t = tau(v.cf), ratio = v.ha / v.hd;
  const F = 1 - t * ratio;
  const ah = 3.5, aw = 4.5, eta = 0.9, sm = v.sm / 100;
  const shift = (eta * v.v * ah * t * ratio * (1 - v.e)) / aw;
  const float = (a) => -ratio * a;
  legend(host, [["Floating elevator angle", C.primary], ["Equal to tail angle", C.muted, true]]);
  const p = plot(host, { x: [-10, 10], y: [-20, 20], xlabel: "tail angle of attack, deg", ylabel: "floating angle, deg", xticks: range(-10, 10, 5), yticks: range(-20, 20, 5), height: 320, title: "Floating elevator angle against tail angle of attack" });
  p.curve([[-10, 0], [10, 0]], { stroke: C.axis, width: 1 });
  p.curve([[0, -20], [0, 20]], { stroke: C.axis, width: 1 });
  p.curve([[-10, -10], [10, 10]], { stroke: C.muted, dash: "4 4", width: 1.5 });
  p.curve([[-10, float(-10)], [10, float(10)]]);
  return [["Control effectiveness τ", fx(t, 3)], ["Free / fixed tail slope F", fx(F, 3)], ["Neutral point shift, percent chord", fx(-shift * 100, 1)], ["Stick-free margin, percent", fx((sm - shift) * 100, 1)], ["Floats", v.ha < -1e-6 ? "With the wind" : v.ha > 1e-6 ? "Against the wind" : "Not at all"], ["Cha below −Chδ/3?", v.ha < -v.hd / 3 ? "Yes" : "No"]];
});
