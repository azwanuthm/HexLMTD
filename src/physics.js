// Enjin Fizik Penukar Haba: LMTD, Faktor Pembetulan F(P,R) Automatik & Kaedah ε-NTU

export const CONFIG_META = {
  double_counter:  { name: 'Tiub Berganda (Berlawanan)', short: 'Berlawanan', isParallel: false, isShell: false },
  double_parallel: { name: 'Tiub Berganda (Selari)',     short: 'Selari',     isParallel: true,  isShell: false },
  shell_1_2:       { name: '1-Shell, 2n-Tube Pass',      short: '1-2 Shell',  isParallel: false, isShell: true  }
};

// Kira Faktor Pembetulan F secara analitikal bagi 1-Shell, 2n-Tube Pass (Incropera / Çengel)
export function calculateCorrectionFactorF(Th_in, Th_out, Tc_in, Tc_out) {
  const denomP = Th_in - Tc_in;
  const denomR = Tc_out - Tc_in;
  if (denomP <= 0.01 || denomR <= 0.01) {
    return { P: 0, R: 0, F: 1.0, isInvalidF: false, isUnstableF: false };
  }

  const P = (Tc_out - Tc_in) / denomP;
  const R = (Th_in - Th_out) / denomR;

  if (P <= 0 || P >= 1) {
    return { P, R, F: 0, isInvalidF: true, isUnstableF: true };
  }

  let F = 1.0;
  if (Math.abs(R - 1.0) < 1e-4) {
    const s2 = Math.SQRT2;
    const numW = 2 - P * (2 - s2);
    const denW = 2 - P * (2 + s2);
    if (denW <= 0 || numW / denW <= 0) {
      return { P, R, F: 0, isInvalidF: true, isUnstableF: true };
    }
    F = ((s2 * P) / (1 - P)) / Math.log(numW / denW);
  } else {
    const S = Math.sqrt(R * R + 1);
    const termA = (1 - P) / (1 - P * R);
    const numB = 2 - P * (R + 1 - S);
    const denB = 2 - P * (R + 1 + S);
    if (termA <= 0 || denB <= 0 || numB / denB <= 0) {
      return { P, R, F: 0, isInvalidF: true, isUnstableF: true };
    }
    F = (S * Math.log(termA)) / ((R - 1) * Math.log(numB / denB));
  }

  if (!Number.isFinite(F) || F <= 0) {
    return { P, R, F: 0, isInvalidF: true, isUnstableF: true };
  }
  F = Math.min(1.0, F);
  return { P, R, F, isInvalidF: false, isUnstableF: F < 0.75 };
}

export function calculateLMTDValue(dT1, dT2) {
  if (dT1 <= 0 || dT2 <= 0) {
    return { lmtd: 0, isInvalid: true, isSpecial: false };
  }
  if (Math.abs(dT1 - dT2) < 0.01) {
    return { lmtd: dT1, isInvalid: false, isSpecial: true };
  }
  const lmtd = (dT1 - dT2) / Math.log(dT1 / dT2);
  return { lmtd, isInvalid: false, isSpecial: false };
}

// Fungsi bentuk suhu analitikal sebenar sepanjang x/L (0 .. 1)
// Mematuhi ΔT(x) = ΔT1 * (ΔT2 / ΔT1)^(x/L)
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
  const { mode, config, Th_in, Tc_in, U, Q, A_rating, Ch, Cc, tubeOD, tubeCount } = params;
  const meta = CONFIG_META[config];

  let Th_out = params.Th_out;
  let Tc_out = params.Tc_out;
  let effQ = Q; // kW
  let epsilon = 0, NTU = 0, Cr = 0, Cmin = 0, Cmax = 0;

  // 1. Jika Mod Rating (Analisis ε-NTU), kira suhu keluar & Q sebenar dahulu
  if (mode === 'rating') {
    Cmin = Math.min(Ch, Cc);
    Cmax = Math.max(Ch, Cc);
    Cr = Cmin / Cmax;
    NTU = (U * A_rating) / (Cmin * 1000);

    if (config === 'double_counter') {
      if (Math.abs(Cr - 1.0) < 1e-4) {
        epsilon = NTU / (1 + NTU);
      } else {
        const eTerm = Math.exp(-NTU * (1 - Cr));
        epsilon = (1 - eTerm) / (1 - Cr * eTerm);
      }
    } else if (config === 'double_parallel') {
      epsilon = (1 - Math.exp(-NTU * (1 + Cr))) / (1 + Cr);
    } else {
      // 1-Shell, 2n-Tube Pass tepat (Incropera / Çengel)
      const root = Math.sqrt(1 + Cr * Cr);
      const eTerm = Math.exp(-NTU * root);
      epsilon = 2 / (1 + Cr + root * ((1 + eTerm) / Math.max(1e-6, 1 - eTerm)));
    }
    epsilon = Math.max(0, Math.min(0.999, epsilon));
    effQ = epsilon * Cmin * (Th_in - Tc_in); // kW
    Th_out = Th_in - effQ / Ch;
    Tc_out = Tc_in + effQ / Cc;
  } else {
    // Mod Reka Bentuk: kira kapasiti haba tersirat Ch & Cc
    const dTh = Math.max(0.1, Th_in - Th_out);
    const dTc = Math.max(0.1, Tc_out - Tc_in);
    Cmin = Math.min(effQ / dTh, effQ / dTc);
    Cmax = Math.max(effQ / dTh, effQ / dTc);
    Cr = Cmin / Math.max(0.001, Cmax);
    epsilon = (Th_in - Tc_in) > 0.1 ? effQ / (Cmin * (Th_in - Tc_in)) : 0;
  }

  const effCh = mode === 'rating' ? Ch : effQ / Math.max(0.1, Th_in - Th_out);
  const effCc = mode === 'rating' ? Cc : effQ / Math.max(0.1, Tc_out - Tc_in);

  // 2. Kira ΔT1 dan ΔT2 (Shell-1-2 menggunakan LMTD aliran berlawanan × F)
  const dT1 = meta.isParallel ? (Th_in - Tc_in) : (Th_in - Tc_out);
  const dT2 = meta.isParallel ? (Th_out - Tc_out) : (Th_out - Tc_in);

  const lmtdRes = calculateLMTDValue(dT1, dT2);
  const amtd = (dT1 + dT2) / 2;

  // 3. Kira Faktor F Automatik
  let P = 0, R = 0, F = 1.0, isInvalidF = false, isUnstableF = false;
  if (meta.isShell && !lmtdRes.isInvalid) {
    const fRes = calculateCorrectionFactorF(Th_in, Th_out, Tc_in, Tc_out);
    P = fRes.P; R = fRes.R; F = fRes.F;
    isInvalidF = fRes.isInvalidF;
    isUnstableF = fRes.isUnstableF;
  } else {
    P = (Tc_out - Tc_in) / Math.max(0.1, Th_in - Tc_in);
    R = (Th_in - Th_out) / Math.max(0.1, Tc_out - Tc_in);
  }

  const isInvalid = lmtdRes.isInvalid || isInvalidF;
  const lmtd = lmtdRes.lmtd;
  const lmtdEff = isInvalid ? 0 : lmtd * F;
  const amtdError = (!lmtdRes.isInvalid && lmtd > 0) ? ((amtd - lmtd) / lmtd) * 100 : 0;

  // 4. Luas Permukaan A, Panjang Tiub L & Kos (RM 1,200/m²)
  let area = 0;
  if (mode === 'design') {
    area = (!isInvalid && lmtdEff > 0 && U > 0) ? (effQ * 1000) / (U * lmtdEff) : 0;
  } else {
    area = A_rating;
  }

  const totalPerim = tubeCount * Math.PI * tubeOD;
  const tubeLength = totalPerim > 0 ? area / totalPerim : 0;
  const costRM = area * 1200;

  // Fluks purata LMTD vs AMTD (kW/m²)
  const avgFluxLMTD = isInvalid ? 0 : (U * lmtdEff) / 1000;
  const avgFluxAMTD = isInvalid ? 0 : (U * amtd * F) / 1000;

  // 5. Diagnosis Fizikal & Amaran Termodinamik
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
      text: `Had Asimptot 1-Shell Pass (P = ${P.toFixed(2)}, R = ${R.toFixed(2)})! Suhu bersilang terlalu tinggi untuk 1 laluan kerang. Reka bentuk memerlukan 2+ shell pass atau Tiub Berganda Berlawanan.`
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
      text: `Amaran Faktor F < 0.75 (F = ${F.toFixed(2)})! Penukar haba 1-shell pass berada di zon tidak ekonomik & tidak stabil secara terma. Tambah bilangan shell pass.`
    };
  } else if (dT1 < 5 || dT2 < 5) {
    statusBadge = 'Amaran Pinch Point';
    diagnosis = {
      level: 'warn',
      text: `Zon Pinch Point (ΔT min = ${Math.min(dT1, dT2).toFixed(1)}°C < 5°C)! Daya pemandu terma terlalu kecil menyebabkan luas A (${area.toFixed(1)} m²) dan kos bahan melambung tinggi.`
    };
  } else if (!meta.isParallel && Tc_out > Th_out) {
    statusBadge = 'Temp. Cross Sah';
    diagnosis = {
      level: 'info',
      text: `Temperature Cross Sah! Bendalir sejuk keluar (${Tc_out.toFixed(1)}°C) lebih panas daripada bendalir panas keluar (${Th_out.toFixed(1)}°C) — kelebihan unik susunan berlawanan.`
    };
  } else if (lmtdRes.isSpecial) {
    statusBadge = 'Kes Khas ΔT₁=ΔT₂';
    diagnosis = {
      level: 'info',
      text: `Kes Khas Matematik (ΔT₁ = ΔT₂ = ${dT1.toFixed(1)}°C): Profil suhu ialah dua garis lurus selari sempurna, dan had LMTD = ΔT₁ = AMTD (ralat AMTD = 0%).`
    };
  } else {
    diagnosis = {
      level: 'good',
      text: meta.isParallel
        ? `Aliran selari sah, tetapi daya pemandu ΔT menyusut pantas dari ${dT1.toFixed(1)}°C ke ${dT2.toFixed(1)}°C (ralat AMTD = +${amtdError.toFixed(1)}%).`
        : `Operasi stabil & cekap. Faktor F = ${F.toFixed(2)} menghasilkan LMTD berkesan ${lmtdEff.toFixed(1)}°C dengan luas diperlukan ${area.toFixed(2)} m².`
    };
  }

  return {
    meta, Th_out, Tc_out, effQ, effCh, effCc,
    dT1, dT2, lmtd, lmtdEff, amtd, amtdError,
    P, R, F, isInvalid, isInvalidF, isUnstableF, isSpecial: lmtdRes.isSpecial,
    area, tubeLength, costRM, avgFluxLMTD, avgFluxAMTD,
    epsilon, NTU, Cr, Cmin, Cmax, statusBadge, diagnosis
  };
}
