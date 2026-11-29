// Validation cases from Moens (2023). The paper does not print its input files:
// planforms below were measured from its geometry figures (about +/-0.1 m), and
// every value marked "assumed" is this note's own. Module curve points were read
// from the paper's result figures.

const sec = (rows, tc, clmax = 1.5, ka = 0.95) =>
  rows.map(([y, xle, c], i) => ({ y, xle, c, tc: Array.isArray(tc) ? tc[i] : tc, clmax, ka }));

export const CASES = {
  crm: {
    name: "CRM wing and fuselage",
    note: "Planform and t/c from Figure 18; fuselage 6.2 m by 62.9 m read from the same figure. C_lmax 1.5, Korn factor 0.95 and C_L0 0.2 are assumed.",
    cfg: {
      sections: sec([[0, 0, 13.62], [3.0, 2.17, 12.02], [5.89, 4.65, 9.85], [10.95, 8.43, 7.16], [20.67, 15.61, 5.04], [29.45, 22.34, 2.72]],
        [0.154, 0.142, 0.12, 0.105, 0.096, 0.095]),
      M: 0.85, alt: 11000, ReMac: 5e6, alpha0: -1.55, CL0: 0.2, xPara: 0,
      fus: { L: 62.9, D: 6.2 }
    },
    slope: 6.98, kInduced: 418,
    polar: [[0.05, 141.8], [0.15, 150.1], [0.25, 168.0], [0.35, 193.4], [0.45, 228.7], [0.55, 281.7]],
    induced: [[0.05, 0.9], [0.15, 9.4], [0.25, 25.9], [0.35, 50.9], [0.45, 84.5], [0.55, 126.6]],
    viscous: [[0.05, 140.4], [0.25, 141.4], [0.45, 142.6], [0.55, 143.6]],
    wave: [[0.35, 0.3], [0.45, 2.5], [0.55, 12.1]],
    reference: [[0.188, 156.4], [0.309, 181.4], [0.371, 199.6], [0.438, 223.3], [0.466, 236.4], [0.506, 260.1], [0.568, 315.7]],
    referenceName: "CFD"
  },
  aveca: {
    name: "AVECA blended wing-body",
    note: "Planform measured from Figure 29 and scaled by the printed 80 m span. t/c (0.15 inboard to 0.10 outboard), C_lmax 1.5, Korn factor and C_L0 0.2 are assumed.",
    cfg: {
      sections: sec([[0, 0, 46.74], [3.73, 5.13, 40.93], [14.63, 19.84, 17.72], [22.65, 26.15, 8.43], [40, 39.89, 1.76]],
        [0.15, 0.15, 0.12, 0.1, 0.1]),
      M: 0.85, alt: 11000, ReMac: 180e6, alpha0: 0.175, CL0: 0.2, xPara: 0
    },
    slope: 5.54, kInduced: 690,
    polar: [[0.057, 55.5], [0.111, 61.8], [0.163, 71.5], [0.214, 85.9], [0.266, 105.8], [0.317, 144.3]],
    induced: [[0.084, 4.8], [0.135, 12.8], [0.187, 24.0], [0.235, 38.1], [0.282, 55.0]],
    viscous: [[0.058, 53.1], [0.187, 53.2], [0.282, 53.6]],
    wave: [[0.212, 0.5], [0.26, 2.4], [0.282, 7.4]],
    reference: [[0.178, 78.1], [0.2, 83.8], [0.223, 89.8], [0.248, 99.5], [0.273, 113.2], [0.298, 129.5]],
    referenceName: "CFD"
  },
  smile: {
    name: "SMILE blended wing-body",
    note: "Planform measured from Figure 32. t/c (0.15 inboard to 0.10 outboard), C_lmax 1.5, Korn factor and C_L0 0.2 are assumed; winglet and nacelle sizes are not published, so both are left out.",
    cfg: {
      sections: sec([[0, 0, 19.7], [3.65, 5.4, 14.35], [5.44, 8.15, 11.6], [7.93, 12.0, 5.44], [10.87, 14.8, 3.27], [17.99, 19.05, 1.67]],
        [0.15, 0.15, 0.13, 0.11, 0.1, 0.1]),
      M: 0.78, alt: 12497, alpha0: -0.225, CL0: 0.2, xPara: 0
    },
    slope: 4.29, kInduced: 635,
    polar: [[0.025, 75.0], [0.125, 84.6], [0.225, 107.1], [0.325, 145.9], [0.375, 180.7]],
    induced: [[0.075, 3.6], [0.175, 19.4], [0.275, 47.9], [0.375, 89.4]],
    viscous: [[0.025, 74.6], [0.225, 76.9], [0.375, 80.8]],
    wave: [[0.275, 1.1], [0.325, 4.4], [0.375, 16.4]],
    reference: [[0.011, 76.9], [0.093, 78.7], [0.185, 93.2], [0.26, 115.1], [0.316, 140.7], [0.37, 199.8]],
    referenceName: "CFD"
  }
};

// NOVA winglet and nacelle data (Table 3), drag counts at C_L = 0.50.
export const NOVA_NACELLE = [
  { name: "Baseline", z: 10.0, module: 22, cfd: 28 },
  { name: "Podded", z: 0.75, module: 34, cfd: 34 },
  { name: "Boundary-layer ingesting", z: -0.5, module: 16, cfd: 18 }
];
