// Enjin Fizik Penukar Haba (v8): LMTD, Faktor F Automatik, Aliran Silang, Perubahan Fasa (Cr=0), Aliran Jisim (ṁ, c_p) & ε-NTU

export const FLUID_PROPS = {
  water:  { name: 'Air',          cp: 4.18,  rho: 990,  mu: 0.00055 }, // kJ/kg·K, kg/m³, Pa·s (~50°C)
  oil:    { name: 'Minyak Enjin', cp: 2.13,  rho: 860,  mu: 0.032   }, // (~80°C)
  glycol: { name: 'Coolant',      cp: 3.50,  rho: 1040, mu: 0.0018  }, // (50/50)
  air:    { name: 'Udara',        cp: 1.005, rho: 1.15, mu: 0.000019 }
};

const H_FG_STEAM = 2257; // kJ/kg (haba pendam pengewapan/kondensasi air pada 100°C)

export const CONFIG_META = {
  double_counter:    { name: 'Tiub Berganda (Berlawanan)',         short: 'Berlawanan',  isParallel: false, isShell: false, isCross: false, phase: null },
  double_parallel:   { name: 'Tiub Berganda (Selari)',             short: 'Selari',      isParallel: true,  isShell: false, isCross: false, phase: null },
  shell_1_2:         { name: '1-Shell, 2n-Tube Pass',              short: '1-2 Shell',   isParallel: false, isShell: true,  isCross: false, phase: null },
  crossflow_unmixed: { name: 'Aliran Silang (Both Unmixed)',       short: 'Silang',      isParallel: false, isShell: false, isCross: true,  phase: null },
  condenser:         { name: 'Kondenser Stim (Perubahan Fasa)',    short: 'Kondenser',   isParallel: false, isShell: false, isCross: false, phase: 'condenser' },
  boiler:            { name: 'Pendidih / Boiler (Perubahan Fasa)', short: 'Pendidih',    isParallel: false, isShell: false, isCross: false, phase: 'boiler' }
};

export function evalEffectiveness(config, NTU, Cr) {
  if (NTU <= 0) return 0;
  const meta = CONFIG_META[config];
  if (meta.phase || Cr < 1e-4) {
    return 1 - Math.exp(-NTU);
  }
  if (config === 'double_counter') {
    if (Math.abs(Cr - 1.0) < 1e-4) return NTU / (1 + NTU);
    const eTerm = Math.exp(-NTU * (1 - Cr));
    return (1 - eTerm) / (1 - Cr * eTerm);
  }
  if (config === 'double_parallel') {
    return (1 - Math.exp(-NTU * (1 + Cr))) / (1 + Cr);
  }
  if (config === 'shell_1_2') {
    const root = Math.sqrt(1 + Cr * Cr);
    const eTerm = Math.exp(-NTU * root);
    return 2 / (1 + Cr + root * ((1 + eTerm) / Math.max(1e-6, 1 - eTerm)));
  }
  const inner = Math.exp(-Cr * Math.pow(NTU, 0.78)) - 1;
  return 1 - Math.exp((1 / Cr) * Math.pow(NTU, 0.22) * inner);
}

export function calculateCorrectionFactorF(Th_in, Th_out, Tc_in, Tc_out) {
  const denomP = Th_in - Tc_in;
  const denomR = Tc_out - Tc_in;
  if (denomP <= 0.01 || denomR <= 0.01) {
    return { P: 0, R: 0, F: 1.0, isInvalidF: false, isUnstableF: false };
  }

  const P = (Tc_out - Tc_in) / denomP;
  const R = (Th_in - Th_out) / denomR;
  if (P <= 0 || P >= 1) return { P, R, F: 0, isInvalidF: true, isUnstableF: true };

  let F = 1.0;
  if (Math.abs(R - 1.0) < 1e-4) {
    const s2 = Math.SQRT2;
    const numW = 2 - P * (2 - s2);
    const denW = 2 - P * (2 + s2);
    if (denW <= 0 || numW / denW <= 0) return { P, R, F: 0, isInvalidF: true, isUnstableF: true };
    F = ((s2 * P) / (1 - P)) / Math.log(numW / denW);
  } else {
    const S = Math.sqrt(R * R + 1);
    const termA = (1 - P) / (1 - P * R);
    const numB = 2 - P * (R + 1 - S);
    const denB = 2 - P * (R + 1 + S);
    if (termA <= 0 || denB <= 0 || numB / denB <= 0) return { P, R, F: 0, isInvalidF: true, isUnstableF: true };
    F = (S * Math.log(termA)) / ((R - 1) * Math.log(numB / denB));
  }

  if (!Number.isFinite(F) || F <= 0) return { P, R, F: 0, isInvalidF: true, isUnstableF: true };
  F = Math.min(1.0, F);
  return { P, R, F, isInvalidF: false, isUnstableF: F < 0.75 };
}

export function calculateCrossFlowF(Th_in, Th_out, Tc_in, Tc_out) {
  const denomP = Th_in - Tc_in;
  const denomR = Tc_out - Tc_in;
  if (denomP <= 0.01 || denomR <= 0.01) return { P: 0, R: 0, F: 1.0, isInvalidF: false, isUnstableF: false };

  const P = (Tc_out - Tc_in) / denomP;
  const R = (Th_in - Th_out) / denomR;
  if (P <= 0 || P >= 1) return { P, R, F: 0, isInvalidF: true, isUnstableF: true };

  const epsTarget = Math.max(P, P * R);
  const Cr = R <= 1 ? R : 1 / R;
  if (epsTarget >= 0.995) return { P, R, F: 0, isInvalidF: true, isUnstableF: true };

  let lo = 0.0001, hi = 30;
  if (evalEffectiveness('crossflow_unmixed', hi, Cr) < epsTarget) {
    return { P, R, F: 0, isInvalidF: true, isUnstableF: true };
  }
  for (let i = 0; i < 32; i++) {
    const mid = 0.5 * (lo + hi);
    if (evalEffectiveness('crossflow_unmixed', mid, Cr) < epsTarget) lo = mid; else hi = mid;
  }
  const ntuCross = 0.5 * (lo + hi);

  let ntuCounter = 0;
  if (Math.abs(Cr - 1.0) < 1e-4) {
    ntuCounter = epsTarget / (1 - epsTarget);
  } else {
    ntuCounter = (1 / (Cr - 1)) * Math.log((epsTarget - 1) / (epsTarget * Cr - 1));
  }

  const F = Math.min(1.0, Math.max(0, ntuCounter / Math.max(1e-6, ntuCross)));
  if (!Number.isFinite(F) || F <= 0) return { P, R, F: 0, isInvalidF: true, isUnstableF: true };
  return { P, R, F, isInvalidF: false, isUnstableF: F < 0.75 };
}

export function calculateLMTDValue(dT1, dT2) {
  if (dT1 <= 0 || dT2 <= 0) return { lmtd: 0, isInvalid: true, isSpecial: false };
  if (Math.abs(dT1 - dT2) < 0.01) return { lmtd: dT1, isInvalid: false, isSpecial: true };
  return { lmtd: (dT1 - dT2) / Math.log(dT1 / dT2), isInvalid: false, isSpecial: false };
}

export function evalProfileAt(xi, Th_in, Th_out, Tc_in, Tc_out, isParallel, dT1, dT2) {
  let s = xi;
  if (dT1 > 0 && dT2 > 0) {
    const r = dT2 / dT1;
    if (Math.abs(r - 1.0) >= 1e-4) {
      s = (Math.pow(r, xi) - 1) / (r - 1);
    }
  }
  const Th = Th_in - (Th_in - Th_out) * s;
  const Tc = isParallel
    ? Tc_in + (Tc_out - Tc_in) * s
    : Tc_out - (Tc_out - Tc_in) * s;
  return { Th, Tc, dT: Th - Tc };
}

export function calculateHeatExchanger(params) {
  const {
    mode, config, Th_in, Tc_in, U, Q, A_rating,
    hotFluid = 'oil', coldFluid = 'water',
    mh = 1.2, mc = 0.8,
    tubeOD, tubeCount
  } = params;

  const meta = CONFIG_META[config];
  const fHot = FLUID_PROPS[hotFluid] || FLUID_PROPS.oil;
  const fCold = FLUID_PROPS[coldFluid] || FLUID_PROPS.water;
  const cp_h = fHot.cp; // kJ/kg·K
  const cp_c = fCold.cp;
  const hotFluidName = meta.phase === 'condenser' ? 'Stim Tepu' : fHot.name;
  const coldFluidName = meta.phase === 'boiler' ? 'Air Mendidih' : fCold.name;

  // Kapasiti haba daripada aliran jisim bagi Mod Rating (kW/K = kg/s * kJ/kg·K)
  const Ch_in = mh * cp_h;
  const Cc_in = mc * cp_c;

  let Th_out = meta.phase === 'condenser' ? Th_in : params.Th_out;
  let Tc_out = meta.phase === 'boiler' ? Tc_in : params.Tc_out;
  let effQ = Q;
  let epsilon = 0, NTU = 0, Cr = 0, Cmin = 0, Cmax = 0;

  if (mode === 'rating') {
    if (meta.phase === 'condenser') {
      Cmin = Cc_in; Cmax = Infinity; Cr = 0;
    } else if (meta.phase === 'boiler') {
      Cmin = Ch_in; Cmax = Infinity; Cr = 0;
    } else {
      Cmin = Math.min(Ch_in, Cc_in);
      Cmax = Math.max(Ch_in, Cc_in);
      Cr = Cmin / Cmax;
    }
    NTU = (U * A_rating) / (Cmin * 1000);
    epsilon = Math.max(0, Math.min(0.999, evalEffectiveness(config, NTU, Cr)));
    effQ = epsilon * Cmin * Math.max(0, Th_in - Tc_in);

    Th_out = meta.phase === 'condenser' ? Th_in : Th_in - effQ / Ch_in;
    Tc_out = meta.phase === 'boiler' ? Tc_in : Tc_in + effQ / Cc_in;
  } else {
    if (meta.phase === 'condenser') {
      const dTc = Math.max(0.1, Tc_out - Tc_in);
      Cmin = effQ / dTc; Cmax = Infinity; Cr = 0;
    } else if (meta.phase === 'boiler') {
      const dTh = Math.max(0.1, Th_in - Th_out);
      Cmin = effQ / dTh; Cmax = Infinity; Cr = 0;
    } else {
      const dTh = Math.max(0.1, Th_in - Th_out);
      const dTc = Math.max(0.1, Tc_out - Tc_in);
      Cmin = Math.min(effQ / dTh, effQ / dTc);
      Cmax = Math.max(effQ / dTh, effQ / dTc);
      Cr = Cmin / Math.max(0.001, Cmax);
    }
    epsilon = (Th_in - Tc_in) > 0.1 ? Math.min(1, effQ / (Cmin * (Th_in - Tc_in))) : 0;
  }

  const effCh = meta.phase === 'condenser' ? Infinity : (mode === 'rating' ? Ch_in : effQ / Math.max(0.1, Th_in - Th_out));
  const effCc = meta.phase === 'boiler' ? Infinity : (mode === 'rating' ? Cc_in : effQ / Math.max(0.1, Tc_out - Tc_in));

  // Aliran jisim (kg/s) — konsisten dengan persamaan buku teks Q = ṁ·c_p·ΔT (atau Q = ṁ·h_fg untuk perubahan fasa)
  const effMh = meta.phase === 'condenser' ? (effQ / H_FG_STEAM) : (mode === 'rating' ? mh : effCh / cp_h);
  const effMc = meta.phase === 'boiler' ? (effQ / H_FG_STEAM) : (mode === 'rating' ? mc : effCc / cp_c);

  const dT1 = meta.isParallel ? (Th_in - Tc_in) : (Th_in - Tc_out);
  const dT2 = meta.isParallel ? (Th_out - Tc_out) : (Th_out - Tc_in);

  const lmtdRes = calculateLMTDValue(dT1, dT2);
  const amtd = (dT1 + dT2) / 2;

  let P = 0, R = 0, F = 1.0, isInvalidF = false, isUnstableF = false;
  if (meta.phase) {
    P = (Tc_out - Tc_in) / Math.max(0.1, Th_in - Tc_in);
    R = meta.phase === 'condenser' ? 0 : Infinity;
    F = 1.0;
  } else if (meta.isShell && !lmtdRes.isInvalid) {
    const fRes = calculateCorrectionFactorF(Th_in, Th_out, Tc_in, Tc_out);
    P = fRes.P; R = fRes.R; F = fRes.F;
    isInvalidF = fRes.isInvalidF; isUnstableF = fRes.isUnstableF;
  } else if (meta.isCross && !lmtdRes.isInvalid) {
    const fRes = calculateCrossFlowF(Th_in, Th_out, Tc_in, Tc_out);
    P = fRes.P; R = fRes.R; F = fRes.F;
    isInvalidF = fRes.isInvalidF; isUnstableF = fRes.isUnstableF;
  } else {
    P = (Tc_out - Tc_in) / Math.max(0.1, Th_in - Tc_in);
    R = (Th_in - Th_out) / Math.max(0.1, Tc_out - Tc_in);
  }

  const isInvalid = lmtdRes.isInvalid || isInvalidF;
  const lmtd = lmtdRes.lmtd;
  const lmtdEff = isInvalid ? 0 : lmtd * F;
  const amtdError = (!lmtdRes.isInvalid && lmtd > 0) ? ((amtd - lmtd) / lmtd) * 100 : 0;

  let area = 0;
  if (mode === 'design') {
    area = (!isInvalid && lmtdEff > 0 && U > 0) ? (effQ * 1000) / (U * lmtdEff) : 0;
    NTU = (!isInvalid && Cmin > 0) ? (U * area) / (Cmin * 1000) : 0;
  } else {
    area = A_rating;
  }

  const totalPerim = tubeCount * Math.PI * tubeOD;
  const tubeLength = totalPerim > 0 ? area / totalPerim : 0;
  const costRM = area * 1200;

  // Anggaran Kerugian Pam Sisi Tiub (Tube-Side Pumping Loss — Darcy-Weisbach, η_pam = 70%)
  const isColdInTube = meta.isShell || meta.phase === 'condenser';
  const tubeFluidObj = isColdInTube ? fCold : fHot;
  const tubeMdot = isColdInTube ? effMc : effMh;
  const nPasses = meta.isShell ? 2 : 1;
  const nPerPass = Math.max(1, tubeCount / nPasses);
  const Di = tubeOD * 0.85; // Penghampiran dinding tiub standard (~15% ketebalan)
  const A_flow = nPerPass * (Math.PI * Di * Di) / 4;
  const velocity = (!isInvalid && A_flow > 0) ? tubeMdot / (tubeFluidObj.rho * A_flow) : 0;
  const Re = velocity > 0 ? (tubeFluidObj.rho * velocity * Di) / tubeFluidObj.mu : 0;
  const regime = Re < 2300 ? 'Laminar' : 'Gelora';
  let fFactor = 0;
  if (Re > 0) {
    fFactor = Re < 2300
      ? 64 / Math.max(1, Re)
      : Math.pow(0.790 * Math.log(Math.max(2300, Re)) - 1.64, -2); // Korelasi Petukhov
  }
  const L_path = tubeLength * nPasses;
  const K_minor = meta.isShell ? 4.0 : 1.5; // Kerugian masuk/keluar & pusingan-U
  const dP_Pa = (!isInvalid && Di > 0) ? (fFactor * (L_path / Di) + K_minor) * 0.5 * tubeFluidObj.rho * velocity * velocity : 0;
  const dP_kPa = dP_Pa / 1000;
  const etaPump = 0.70;
  const powerW = (!isInvalid && tubeFluidObj.rho > 0) ? (tubeMdot * dP_Pa) / (tubeFluidObj.rho * etaPump) : 0;
  const tubePump = {
    sideLabel: isColdInTube ? 'Sejuk (Tiub)' : 'Panas (Tiub)',
    fluidName: tubeFluidObj.name,
    Di_mm: Di * 1000,
    nPasses, velocity, Re, regime, fFactor, dP_kPa, powerW,
    isHighDP: dP_kPa > 70 || velocity > 3.0
  };

  const avgFluxLMTD = isInvalid ? 0 : (U * lmtdEff) / 1000;
  const avgFluxAMTD = isInvalid ? 0 : (U * amtd * F) / 1000;

  let statusBadge = 'Sah & Optimum';
  let diagnosis = { level: 'good', text: '' };

  if (meta.isParallel && Tc_out >= Th_out) {
    statusBadge = 'Temperature Cross!';
    diagnosis = {
      level: 'error',
      text: `PELANGGARAN TERMODINAMIK! Pada aliran selari, suhu keluar sejuk (${Tc_out.toFixed(1)}°C) tidak boleh melebihi suhu keluar panas (${Th_out.toFixed(1)}°C). Tukar kepada Aliran Berlawanan.`
    };
  } else if (isInvalidF) {
    statusBadge = 'Asimptot F (Gagal)';
    diagnosis = {
      level: 'error',
      text: `Had Asimptot ${meta.short} (P = ${P.toFixed(2)}, R = ${R.toFixed(2)})! Suhu bersilang terlalu tinggi untuk konfigurasi ini. Gunakan Aliran Berlawanan Tulen atau 2+ shell pass.`
    };
  } else if (lmtdRes.isInvalid) {
    statusBadge = 'Suhu Tidak Sah';
    diagnosis = {
      level: 'error',
      text: 'Perbezaan suhu hujung (ΔT₁ atau ΔT₂) ≤ 0°C. Pastikan bendalir panas sentiasa lebih panas daripada bendalir sejuk di kedua-dua hujung.'
    };
  } else if (isUnstableF) {
    statusBadge = `F Rendah (${F.toFixed(2)})`;
    diagnosis = {
      level: 'warn',
      text: `Amaran Faktor F < 0.75 (F = ${F.toFixed(2)})! Konfigurasi ${meta.short} berada di zon tidak ekonomik & tidak stabil secara terma.`
    };
  } else if (dT1 < 5 || dT2 < 5) {
    statusBadge = 'Amaran Pinch Point';
    diagnosis = {
      level: 'warn',
      text: `Zon Pinch Point (ΔT min = ${Math.min(dT1, dT2).toFixed(1)}°C < 5°C)! Daya pemandu terma terlalu kecil menyebabkan luas A (${area.toFixed(1)} m²) dan kos bahan melambung tinggi.`
    };
  } else if (meta.phase) {
    statusBadge = 'Perubahan Fasa (Cr=0)';
    diagnosis = {
      level: 'info',
      text: meta.phase === 'condenser'
        ? `Kondenser Isoterma (Cr = 0, F = 1.00): Stim terkondensasi (ṁ_h = ${effMh.toFixed(3)} kg/s) pada suhu malar ${Th_in}°C; ε = 1 − exp(−NTU) = ${(epsilon*100).toFixed(1)}%.`
        : `Pendidih / Boiler Isoterma (Cr = 0, F = 1.00): Air mendidih (ṁ_c = ${effMc.toFixed(3)} kg/s) pada suhu malar ${Tc_in}°C; ε = 1 − exp(−NTU) = ${(epsilon*100).toFixed(1)}%.`
    };
  } else if (!meta.isParallel && Tc_out > Th_out) {
    statusBadge = 'Temp. Cross Sah';
    diagnosis = {
      level: 'info',
      text: `Temperature Cross Sah! Bendalir sejuk keluar (${Tc_out.toFixed(1)}°C) melebihi suhu keluar panas (${Th_out.toFixed(1)}°C).`
    };
  } else if (lmtdRes.isSpecial) {
    statusBadge = 'Kes Khas ΔT₁=ΔT₂';
    diagnosis = {
      level: 'info',
      text: `Kes Khas Matematik (ΔT₁ = ΔT₂ = ${dT1.toFixed(1)}°C): Profil suhu ialah dua garis lurus selari sempurna, dan LMTD = AMTD (ralat AMTD = 0%).`
    };
  } else {
    diagnosis = {
      level: 'good',
      text: meta.isParallel
        ? `Aliran selari sah, tetapi daya pemandu ΔT menyusut pantas dari ${dT1.toFixed(1)}°C ke ${dT2.toFixed(1)}°C (ralat AMTD = +${amtdError.toFixed(1)}%).`
        : `Operasi stabil & cekap (${meta.short}). Faktor F = ${F.toFixed(2)} menghasilkan LMTD berkesan ${lmtdEff.toFixed(1)}°C dengan luas diperlukan ${area.toFixed(2)} m².`
    };
  }

  return {
    meta, Th_out, Tc_out, effQ, effCh, effCc,
    cp_h, cp_c, hotFluidName, coldFluidName, effMh, effMc,
    dT1, dT2, lmtd, lmtdEff, amtd, amtdError,
    P, R, F, isInvalid, isInvalidF, isUnstableF, isSpecial: lmtdRes.isSpecial,
    area, tubeLength, costRM, tubePump, avgFluxLMTD, avgFluxAMTD,
    epsilon, NTU, Cr, Cmin, Cmax, statusBadge, diagnosis
  };
}
