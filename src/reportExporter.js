import { calculateHeatExchanger, evalProfileAt } from './physics.js';

function buildSchematicSVG(params, res) {
  const isShell = res.meta.isShell;
  const isPar = res.meta.isParallel;

  if (isShell) {
    return `<svg viewBox="0 0 820 190" width="100%" style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;">
      <text x="410" y="20" text-anchor="middle" font-size="11.5" font-weight="700" fill="#0f172a">Skematik 1-Shell, 2n-Tube Pass (${params.tubeCount} Tiub, OD ${(params.tubeOD*1000).toFixed(1)}mm | F = ${res.isInvalidF ? 'ASIMPTOT' : res.F.toFixed(3)})</text>
      <rect x="130" y="45" width="560" height="106" rx="12" fill="#fee2e2" fill-opacity="0.45" stroke="#334155" stroke-width="2"/>
      <path d="M 130 53 L 98 53 Q 84 98 98 143 L 130 143 Z" fill="#e0f2fe" stroke="#334155" stroke-width="2"/>
      <line x1="88" y1="98" x2="130" y2="98" stroke="#334155" stroke-width="2.5"/>
      <rect x="126" y="45" width="8" height="106" fill="#64748b"/>
      <line x1="240" y1="45" x2="240" y2="122" stroke="#475569" stroke-width="3"/>
      <line x1="360" y1="151" x2="360" y2="74" stroke="#475569" stroke-width="3"/>
      <line x1="480" y1="45" x2="480" y2="122" stroke="#475569" stroke-width="3"/>
      <line x1="600" y1="151" x2="600" y2="74" stroke="#475569" stroke-width="3"/>
      <path d="M 130 124 L 645 124 A 26 26 0 0 0 645 72 L 130 72" fill="none" stroke="#0284c7" stroke-width="8"/>
      <path d="M 130 124 L 645 124 A 26 26 0 0 0 645 72 L 130 72" fill="none" stroke="#e0f2fe" stroke-width="4"/>
      <text x="165" y="38" font-size="10" font-weight="700" fill="#dc2626">Shell Masuk: ${params.Th_in}°C ↓</text>
      <text x="640" y="170" text-anchor="middle" font-size="10" font-weight="700" fill="#dc2626">↓ Shell Keluar: ${res.Th_out.toFixed(1)}°C</text>
      <text x="20" y="130" font-size="10" font-weight="700" fill="#0284c7">Pass 1: ${params.Tc_in}°C →</text>
      <text x="20" y="75" font-size="10" font-weight="700" fill="#0284c7">← Pass 2: ${res.Tc_out.toFixed(1)}°C</text>
      <text x="410" y="176" text-anchor="middle" font-size="9.5" fill="#475569">Aliran Shell Zig-Zag merentasi 4 Sesekat (Baffles) • Berkas Tiub-U 2 Laluan</text>
    </svg>`;
  }

  if (res.meta.isCross) {
    return `<svg viewBox="0 0 820 195" width="100%" style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;">
      <text x="410" y="20" text-anchor="middle" font-size="11.5" font-weight="700" fill="#0f172a">Skematik Aliran Silang 90° — Both Unmixed (${params.tubeCount} Tiub Bersirip, OD ${(params.tubeOD*1000).toFixed(1)}mm | F = ${res.isInvalidF ? 'ASIMPTOT' : res.F.toFixed(3)})</text>
      <rect x="130" y="42" width="560" height="108" fill="#e0f2fe" fill-opacity="0.5" stroke="#475569" stroke-width="2"/>
      <line x1="200" y1="42" x2="200" y2="150" stroke="#94a3b8" stroke-dasharray="3,2"/>
      <line x1="270" y1="42" x2="270" y2="150" stroke="#94a3b8" stroke-dasharray="3,2"/>
      <line x1="340" y1="42" x2="340" y2="150" stroke="#94a3b8" stroke-dasharray="3,2"/>
      <line x1="410" y1="42" x2="410" y2="150" stroke="#94a3b8" stroke-dasharray="3,2"/>
      <line x1="480" y1="42" x2="480" y2="150" stroke="#94a3b8" stroke-dasharray="3,2"/>
      <line x1="550" y1="42" x2="550" y2="150" stroke="#94a3b8" stroke-dasharray="3,2"/>
      <line x1="620" y1="42" x2="620" y2="150" stroke="#94a3b8" stroke-dasharray="3,2"/>
      <rect x="112" y="54" width="596" height="14" fill="#fca5a5" stroke="#dc2626" stroke-width="1.4"/>
      <rect x="112" y="79" width="596" height="14" fill="#fca5a5" stroke="#dc2626" stroke-width="1.4"/>
      <rect x="112" y="104" width="596" height="14" fill="#fca5a5" stroke="#dc2626" stroke-width="1.4"/>
      <rect x="112" y="129" width="596" height="14" fill="#fca5a5" stroke="#dc2626" stroke-width="1.4"/>
      <text x="112" y="36" font-size="10" font-weight="700" fill="#dc2626">Tiub Panas Masuk: ${params.Th_in}°C →</text>
      <text x="708" y="36" text-anchor="end" font-size="10" font-weight="700" fill="#dc2626">→ Keluar: ${res.Th_out.toFixed(1)}°C</text>
      <text x="410" y="170" text-anchor="middle" font-size="10" font-weight="700" fill="#0284c7">↑ ↑ Udara Sejuk Melintang (90°): Masuk ${params.Tc_in}°C → Keluar ${res.Tc_out.toFixed(1)}°C ↑ ↑</text>
      <text x="410" y="185" text-anchor="middle" font-size="9.5" fill="#475569">Sirip menegak menghalang percampuran sisi (Both Fluids Unmixed)</text>
    </svg>`;
  }

  const dpTitle = res.meta.phase === 'condenser'
    ? `Skematik Kondenser Stim (T_h Malar = ${params.Th_in}°C, Cr = 0, N_t = ${params.tubeCount}, F = 1.00)`
    : (res.meta.phase === 'boiler'
      ? `Skematik Pendidih / Boiler (T_c Malar = ${params.Tc_in}°C, Cr = 0, N_t = ${params.tubeCount}, F = 1.00)`
      : `Skematik Tiub Berganda Konsentrik — ${isPar ? 'Aliran Selari (Parallel-Flow)' : 'Aliran Berlawanan (Counter-Flow)'} (N_t = 1, F = 1.00)`);

  return `<svg viewBox="0 0 820 185" width="100%" style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;">
    <text x="410" y="20" text-anchor="middle" font-size="11.5" font-weight="700" fill="#0f172a">${dpTitle}</text>
    <rect x="110" y="42" width="600" height="100" fill="#e0f2fe" fill-opacity="0.65" stroke="#475569" stroke-width="2"/>
    <rect x="92" y="72" width="636" height="40" fill="#fee2e2" stroke="#dc2626" stroke-width="2"/>
    <text x="410" y="96" text-anchor="middle" font-size="10.5" font-weight="700" fill="#991b1b">PAIP DALAM (PANAS): ${params.Th_in}°C  → → →  ${res.Th_out.toFixed(1)}°C</text>
    <text x="410" y="61" text-anchor="middle" font-size="10" font-weight="700" fill="#0369a1">${isPar ? `ANULUS SEJUK: ${params.Tc_in}°C  → → ALIRAN SELARI → →  ${res.Tc_out.toFixed(1)}°C` : `ANULUS SEJUK: ${res.Tc_out.toFixed(1)}°C  ← ← ALIRAN BERLAWANAN ← ←  ${params.Tc_in}°C`}</text>
    <text x="410" y="131" text-anchor="middle" font-size="9.5" fill="#0369a1">${isPar ? '→ → → → →' : '← ← ← ← ←'}</text>
    <text x="110" y="164" font-size="10" font-weight="700" fill="#475569">Hujung 1 (x/L = 0): ΔT₁ = ${res.dT1.toFixed(1)}°C</text>
    <text x="710" y="164" text-anchor="end" font-size="10" font-weight="700" fill="#475569">Hujung 2 (x/L = 1): ΔT₂ = ${res.dT2.toFixed(1)}°C</text>
  </svg>`;
}

function buildTempProfileSVG(params, res) {
  const W = 820, H = 230, padL = 54, padR = 30, padT = 32, padB = 38;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const minT = Math.max(0, Math.min(params.Tc_in, res.Tc_out, res.Th_out) - 10);
  const maxT = Math.max(params.Th_in, res.Tc_out) + 12;
  const mapX = (xi) => padL + xi * plotW;
  const mapY = (T) => (H - padB) - ((T - minT) / Math.max(1, maxT - minT)) * plotH;

  const isPar = res.meta.isParallel;
  const ptsH = [], ptsC = [];
  for (let i = 0; i <= 40; i++) {
    const xi = i / 40;
    const p = evalProfileAt(xi, params.Th_in, res.Th_out, params.Tc_in, res.Tc_out, isPar, res.dT1, res.dT2);
    ptsH.push(`${mapX(xi).toFixed(1)},${mapY(p.Th).toFixed(1)}`);
    ptsC.push(`${mapX(xi).toFixed(1)},${mapY(p.Tc).toFixed(1)}`);
  }
  const polyPts = [...ptsH, ...[...ptsC].reverse()].join(' ');

  let grid = '';
  for (let i = 0; i <= 4; i++) {
    const f = i / 4;
    const x = padL + f * plotW;
    const y = padT + f * plotH;
    const tv = maxT - f * (maxT - minT);
    grid += `<line x1="${x}" y1="${padT}" x2="${x}" y2="${H-padB}" stroke="#e2e8f0"/>`;
    grid += `<text x="${x}" y="${H-padB+15}" text-anchor="middle" font-size="9.5" fill="#475569">${Math.round(f*100)}%</text>`;
    grid += `<line x1="${padL}" y1="${y}" x2="${W-padR}" y2="${y}" stroke="#e2e8f0"/>`;
    grid += `<text x="${padL-7}" y="${y+3}" text-anchor="end" font-size="9.5" fill="#475569">${Math.round(tv)}°C</text>`;
  }

  const warnOverlay = res.isInvalid
    ? `<rect x="${padL+140}" y="${padT+plotH/2-16}" width="${plotW-280}" height="30" rx="6" fill="#fef2f2" stroke="#dc2626" stroke-width="1.5"/>
       <text x="${padL+plotW/2}" y="${padT+plotH/2+3}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#b91c1c">⚠ AMARAN: ${res.isInvalidF ? 'Had Asimptot F Tercapai (1-Shell Tidak Sah)' : 'Pelanggaran Temperature Cross (ΔT ≤ 0)'}</text>`
    : '';

  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="background:#fff;border:1px solid #cbd5e1;border-radius:8px;">
    ${grid}
    <polygon points="${polyPts}" fill="${res.isInvalid ? '#fecaca' : '#fde68a'}" fill-opacity="0.35"/>
    <polyline points="${ptsH.join(' ')}" fill="none" stroke="#dc2626" stroke-width="2.6"/>
    <polyline points="${ptsC.join(' ')}" fill="none" stroke="#0284c7" stroke-width="2.6"/>
    ${warnOverlay}
    <text x="${padL}" y="18" font-size="10.5" font-weight="700" fill="#0f172a">Graf 1: Profil Suhu Analitikal T_h(x) &amp; T_c(x) Sepanjang Panjang Tiub (x/L)</text>
    <text x="${W-padR}" y="18" text-anchor="end" font-size="9.5" font-weight="700">
      <tspan fill="#dc2626">━ Panas Th(x)</tspan>
      <tspan fill="#0284c7" dx="12">━ Sejuk Tc(x)</tspan>
      <tspan fill="#d97706" dx="12">■ Daya Pemandu ΔT(x)</tspan>
    </text>
    <text x="${W/2}" y="${H-6}" text-anchor="middle" font-size="10" font-weight="700" fill="#334155">Kedudukan Sepanjang Penukar Haba (x/L)</text>
  </svg>`;
}

function buildFluxSVG(params, res) {
  const W = 820, H = 215, padL = 54, padR = 30, padT = 30, padB = 36;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  if (res.isInvalid) {
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;">
      <text x="${W/2}" y="${H/2}" text-anchor="middle" font-size="12" font-weight="700" fill="#b91c1c">Graf 2 (Fluks Haba q"(x)) tidak dapat dijana kerana konfigurasi suhu tidak sah secara termodinamik.</text>
    </svg>`;
  }

  const isPar = res.meta.isParallel;
  const vals = [];
  for (let i = 0; i <= 40; i++) {
    const xi = i / 40;
    const p = evalProfileAt(xi, params.Th_in, res.Th_out, params.Tc_in, res.Tc_out, isPar, res.dT1, res.dT2);
    vals.push((params.U * res.F * Math.max(0, p.dT)) / 1000);
  }
  const maxQ = Math.max(1, ...vals, res.avgFluxAMTD) * 1.15;
  const mapX = (xi) => padL + xi * plotW;
  const mapY = (q) => (H - padB) - (q / maxQ) * plotH;

  const linePts = vals.map((q, i) => `${mapX(i/40).toFixed(1)},${mapY(q).toFixed(1)}`).join(' ');
  const areaPts = `${padL},${H-padB} ${linePts} ${W-padR},${H-padB}`;
  const yLMTD = mapY(res.avgFluxLMTD);
  const yAMTD = mapY(res.avgFluxAMTD);

  let grid = '';
  for (let i = 0; i <= 4; i++) {
    const f = i / 4;
    const x = padL + f * plotW, y = padT + f * plotH;
    grid += `<line x1="${x}" y1="${padT}" x2="${x}" y2="${H-padB}" stroke="#e2e8f0"/>`;
    grid += `<text x="${x}" y="${H-padB+15}" text-anchor="middle" font-size="9.5" fill="#475569">${Math.round(f*100)}%</text>`;
    grid += `<line x1="${padL}" y1="${y}" x2="${W-padR}" y2="${y}" stroke="#e2e8f0"/>`;
    grid += `<text x="${padL-7}" y="${y+3}" text-anchor="end" font-size="9.5" fill="#475569">${((1-f)*maxQ).toFixed(0)}</text>`;
  }

  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="background:#fff;border:1px solid #cbd5e1;border-radius:8px;">
    ${grid}
    <polygon points="${areaPts}" fill="#f59e0b" fill-opacity="0.16"/>
    <polyline points="${linePts}" fill="none" stroke="#d97706" stroke-width="2.5"/>
    <line x1="${padL}" y1="${yLMTD}" x2="${W-padR}" y2="${yLMTD}" stroke="#059669" stroke-width="1.8" stroke-dasharray="6,3"/>
    <line x1="${padL}" y1="${yAMTD}" x2="${W-padR}" y2="${yAMTD}" stroke="#dc2626" stroke-width="1.6" stroke-dasharray="3,3"/>
    <text x="${padL}" y="18" font-size="10.5" font-weight="700" fill="#0f172a">Graf 2: Taburan Fluks Haba Tempatan q"(x) [kW/m²] vs. Purata LMTD &amp; AMTD</text>
    <text x="${W-padR}" y="18" text-anchor="end" font-size="9.5" font-weight="700">
      <tspan fill="#d97706">━ q"(x) Tempatan</tspan>
      <tspan fill="#059669" dx="10">┅ Purata LMTD (${res.avgFluxLMTD.toFixed(1)})</tspan>
      <tspan fill="#dc2626" dx="10">┈ Anggaran AMTD (${res.avgFluxAMTD.toFixed(1)})</tspan>
    </text>
    <text x="${W/2}" y="${H-6}" text-anchor="middle" font-size="10" font-weight="700" fill="#334155">Kedudukan Sepanjang Penukar Haba (x/L)</text>
  </svg>`;
}

export function generateHexReportHTML(params, res) {
  const nowStr = new Date().toLocaleString('ms-MY');
  const isPar = res.meta.isParallel;

  // Jadual 11 Stesen (0% .. 100%)
  const stations = [];
  let maxFlux = 0.01;
  for (let i = 0; i <= 10; i++) {
    const xi = i / 10;
    const p = evalProfileAt(xi, params.Th_in, res.Th_out, params.Tc_in, res.Tc_out, isPar, res.dT1, res.dT2);
    const qLocal = res.isInvalid ? 0 : (params.U * res.F * Math.max(0, p.dT)) / 1000;
    if (qLocal > maxFlux) maxFlux = qLocal;
    stations.push({ idx: i + 1, pct: i * 10, Th: p.Th, Tc: p.Tc, dT: p.dT, qLocal });
  }

  // What-If Trade-Off
  const cf = calculateHeatExchanger({ ...params, mode: 'design', config: 'double_counter', tubeCount: 1, Th_out: res.Th_out, Tc_out: res.Tc_out, Q: res.effQ });
  const pf = calculateHeatExchanger({ ...params, mode: 'design', config: 'double_parallel', tubeCount: 1, Th_out: res.Th_out, Tc_out: res.Tc_out, Q: res.effQ });
  const highU = calculateHeatExchanger({ ...params, mode: 'design', U: Math.round(params.U * 1.25), Th_out: res.Th_out, Tc_out: res.Tc_out, Q: res.effQ });
  const areaAMTD = (!res.isInvalid && res.amtd > 0) ? (res.effQ * 1000) / (params.U * res.amtd * res.F) : 0;

  const pctDiff = (val, base) => {
    if (!base || base <= 0 || !val || val <= 0) return 'N/A';
    const d = ((val - base) / base) * 100;
    const col = d <= 0 ? '#047857' : '#b91c1c';
    return `<span style="color:${col};font-weight:700;">${d >= 0 ? '+' : ''}${d.toFixed(1)}%</span>`;
  };

  // Sanity Check Gauge positions
  const fPin = Math.max(0, Math.min(100, ((res.F - 0.5) / 0.5) * 100));
  const minDT = Math.min(res.dT1, res.dT2);
  const pinchPin = Math.max(0, Math.min(100, (Math.max(0, minDT) / 40) * 100));
  const amtdPin = Math.max(0, Math.min(100, (Math.min(30, res.amtdError) / 30) * 100));
  const epsPin = Math.max(0, Math.min(100, (res.epsilon || 0) * 100));

  const statusColor = res.diagnosis.level === 'error' ? '#dc2626' : (res.diagnosis.level === 'warn' ? '#d97706' : '#059669');
  const diagClass = res.diagnosis.level === 'error' ? 'err-box' : (res.diagnosis.level === 'warn' ? 'warn-box' : 'ok-box');

  return `<!DOCTYPE html>
<html lang="ms">
<head>
  <meta charset="UTF-8" />
  <title>Laporan Analisis Penukar Haba — ${res.meta.name}</title>
  <style>
    body { font-family: 'Segoe UI', Inter, Arial, sans-serif; color: #1e293b; max-width: 960px; margin: 20px auto; padding: 0 22px 48px; line-height: 1.55; background: #fff; font-size: 12.8px; }
    .hero { background: linear-gradient(135deg, #0f172a, #1d4ed8); color: #fff; border-radius: 12px; padding: 20px 24px; margin-bottom: 16px; }
    .hero h1 { font-size: 20px; margin: 0 0 4px; color: #fff; }
    .hero .meta { font-size: 12px; color: #dbeafe; margin: 0; }
    .print-btn { float: right; background: #fff; color: #1d4ed8; border: none; padding: 8px 14px; border-radius: 6px; font-weight: 800; cursor: pointer; font-size: 12px; }
    .print-btn:hover { background: #eff6ff; }
    .kpi-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; margin-bottom: 16px; }
    .kpi-card { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 8px 10px; text-align: center; }
    .kpi-card .k-lbl { font-size: 10px; text-transform: uppercase; color: #64748b; font-weight: 700; }
    .kpi-card .k-val { font-size: 13.5px; font-weight: 800; color: #0f172a; margin-top: 2px; }
    h2 { font-size: 13.5px; margin-top: 22px; padding-bottom: 4px; border-bottom: 2px solid #2563eb; color: #1d4ed8; text-transform: uppercase; letter-spacing: 0.4px; }
    h3 { font-size: 12.6px; margin: 12px 0 5px; color: #0f172a; }
    p { margin: 5px 0 9px; }
    ul, ol { margin: 5px 0 10px; padding-left: 20px; }
    li { margin-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 11.5px; }
    th, td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; vertical-align: middle; }
    th { background: #f1f5f9; font-weight: 700; color: #0f172a; }
    .row-peak td { background: #eff6ff !important; font-weight: 600; }
    .row-sum td { background: #f1f5f9 !important; font-weight: 800; border-top: 2px solid #64748b; }
    .micro-wrap { position: relative; background: #f1f5f9; border-radius: 3px; padding: 1px 5px; overflow: hidden; }
    .micro-bar { position: absolute; left: 0; top: 0; bottom: 0; background: #fde68a; z-index: 0; }
    .micro-wrap span { position: relative; z-index: 1; font-weight: 700; color: #0f172a; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 8px; }
    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 13px; }
    .card h4 { margin: 0 0 4px; font-size: 12.2px; color: #1d4ed8; }
    .gauge-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 8px; }
    .gauge-item { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 9px 12px; }
    .gauge-head { display: flex; justify-content: space-between; font-size: 11.5px; margin-bottom: 5px; }
    .gauge-bar { position: relative; height: 10px; border-radius: 99px; }
    .gauge-pin { position: absolute; top: -3px; width: 4px; height: 16px; background: #0f172a; border: 1.5px solid #fff; border-radius: 2px; transform: translateX(-50%); }
    .gauge-hint { font-size: 10px; color: #64748b; margin-top: 4px; }
    .intent-box { background: linear-gradient(135deg, #eff6ff, #f8fafc); border: 1.5px solid #93c5fd; border-left: 5px solid #1d4ed8; border-radius: 8px; padding: 11px 14px; margin: 10px 0 12px; font-size: 12px; }
    .intent-box h3 { margin: 0 0 6px; color: #1e3a8a; font-size: 12.6px; }
    .read-box { background: #eff6ff; border-left: 4px solid #2563eb; padding: 8px 12px; border-radius: 6px; margin: 4px 0 12px; font-size: 11.7px; color: #1e3a8a; }
    .card-bad { background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 10px 13px; }
    .card-bad h4 { margin: 0 0 4px; font-size: 12.1px; color: #b91c1c; }
    .card-good { background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; padding: 10px 13px; }
    .card-good h4 { margin: 0 0 4px; font-size: 12.1px; color: #047857; }
    .do-dont-acc { margin-top: 12px; border: 1.5px solid #cbd5e1; border-radius: 10px; background: #f8fafc; padding: 10px 14px; break-inside: avoid; }
    .do-dont-acc summary { cursor: pointer; font-weight: 800; font-size: 12.5px; color: #1d4ed8; text-transform: uppercase; list-style: none; display: flex; justify-content: space-between; align-items: center; }
    .do-dont-acc summary::-webkit-details-marker { display: none; }
    .do-dont-acc summary::after { content: "▸ Klik untuk Buka"; font-size: 11px; font-weight: 700; color: #64748b; text-transform: none; }
    .do-dont-acc[open] summary::after { content: "▾ Tutup"; }
    .acc-body { margin-top: 10px; padding-top: 8px; border-top: 1px solid #e2e8f0; }
    .calc-box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 11px 15px; margin-top: 8px; font-size: 12.2px; }
    .study-box { background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 8px; padding: 11px 15px; margin-top: 8px; font-size: 12.2px; }
    .mono { font-family: Consolas, 'Courier New', monospace; font-weight: 700; color: #0f172a; background: #e2e8f0; padding: 1px 4px; border-radius: 3px; }
    .ok-box { background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; padding: 8px 12px; border-radius: 6px; font-weight: 600; margin-top: 6px; }
    .warn-box { background: #fffbeb; border: 1px solid #fde68a; color: #92400e; padding: 8px 12px; border-radius: 6px; font-weight: 600; margin-top: 6px; }
    .err-box { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; padding: 8px 12px; border-radius: 6px; font-weight: 600; margin-top: 6px; }
    .svg-wrap { margin: 10px 0; break-inside: avoid; }
    .page-break { page-break-before: always; }
    @media print {
      .print-btn { display: none; }
      body { margin: 0; padding: 0; font-size: 10.5pt; }
      .hero { background: #0f172a !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .gauge-bar, .micro-bar, .row-peak td, .read-box, .intent-box, .card-bad, .card-good { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .card, .calc-box, .study-box, .svg-wrap { break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="hero">
    <button class="print-btn" onclick="window.print()">Cetak / Simpan PDF</button>
    <h1>Laporan Kejuruteraan Penukar Haba (LMTD, Faktor F &amp; ε-NTU)</h1>
    <p class="meta">Dijana pada: ${nowStr} &nbsp;|&nbsp; Konfigurasi: <strong>${res.meta.name}</strong> &nbsp;|&nbsp; Mod: <strong>${params.mode === 'design' ? 'Reka Bentuk (LMTD)' : 'Analisis Prestasi (ε-NTU)'}</strong></p>
  </div>

  <div class="kpi-grid">
    <div class="kpi-card"><div class="k-lbl">LMTD Berkesan</div><div class="k-val">${res.isInvalid ? 'RALAT' : res.lmtdEff.toFixed(2) + ' °C'}</div></div>
    <div class="kpi-card"><div class="k-lbl">Faktor F</div><div class="k-val">${res.isInvalidF ? 'ASIMPTOT' : res.F.toFixed(3)}</div></div>
    <div class="kpi-card"><div class="k-lbl">Beban Haba (Q̇)</div><div class="k-val">${res.effQ.toFixed(1)} kW</div></div>
    <div class="kpi-card"><div class="k-lbl">Luas (A)</div><div class="k-val">${res.isInvalid ? 'N/A' : res.area.toFixed(2) + ' m²'}</div></div>
    <div class="kpi-card"><div class="k-lbl">Panjang Tiub (L)</div><div class="k-val">${res.isInvalid ? 'N/A' : res.tubeLength.toFixed(2) + ' m'}</div></div>
    <div class="kpi-card"><div class="k-lbl">Anggaran Kos</div><div class="k-val" style="font-size:12px;"><span style="color:${statusColor}">${res.isInvalid ? 'TIDAK SAH' : 'RM ' + Math.round(res.costRM).toLocaleString('ms-MY')}</span></div></div>
  </div>

  <h2>1. Niat Reka Bentuk (Design Intent) &amp; Skematik Penukar Haba</h2>
  <div class="intent-box">
    <h3>Ringkasan Konfigurasi &amp; Sasaran Terma</h3>
    <ul>
      <li><strong>Aliran Panas (${res.hotFluidName}):</strong> T<sub>h,in</sub> = ${params.Th_in}°C → T<sub>h,out</sub> = ${res.Th_out.toFixed(1)}°C | <strong>ṁ<sub>h</sub> = ${res.effMh.toFixed(2)} kg/s</strong> (${res.meta.phase === 'condenser' ? 'h<sub>fg</sub> = 2257 kJ/kg' : 'c<sub>p,h</sub> = ' + res.cp_h.toFixed(2) + ' kJ/kg·K'}, C<sub>h</sub> = ${Number.isFinite(res.effCh) ? res.effCh.toFixed(2) + ' kW/K' : '∞'}).</li>
      <li><strong>Aliran Sejuk (${res.coldFluidName}):</strong> T<sub>c,in</sub> = ${params.Tc_in}°C → T<sub>c,out</sub> = ${res.Tc_out.toFixed(1)}°C | <strong>ṁ<sub>c</sub> = ${res.effMc.toFixed(2)} kg/s</strong> (${res.meta.phase === 'boiler' ? 'h<sub>fg</sub> = 2257 kJ/kg' : 'c<sub>p,c</sub> = ' + res.cp_c.toFixed(2) + ' kJ/kg·K'}, C<sub>c</sub> = ${Number.isFinite(res.effCc) ? res.effCc.toFixed(2) + ' kW/K' : '∞'}).</li>
      <li><strong>Spesifikasi Perkakas:</strong> ${res.meta.name} dengan U = ${params.U} W/m²·K, OD = ${(params.tubeOD * 1000).toFixed(1)} mm, N<sub>t</sub> = ${params.tubeCount} tiub.</li>
    </ul>
  </div>
  <div class="svg-wrap">${buildSchematicSVG(params, res)}</div>
  <div class="${diagClass}"><strong>Diagnosis Automatik:</strong> ${res.diagnosis.text}</div>

  <h2>2. Kamus Istilah Penukar Haba "Dari Sifar"</h2>
  <table>
    <tr><th style="width:24%">Simbol / Istilah</th><th style="width:76%">Definisi Kejuruteraan &amp; Kepentingan Reka Bentuk</th></tr>
    <tr><td><strong>LMTD (ΔT<sub>lm</sub>)</strong></td><td>Purata logaritma perbezaan suhu hujung: <em>(ΔT₁ − ΔT₂) / ln(ΔT₁/ΔT₂)</em>. Mewakili daya pemandu terma sebenar bagi profil suhu eksponen.</td></tr>
    <tr><td><strong>AMTD &amp; Ralat (%)</strong></td><td>Purata aritmetik <em>(ΔT₁ + ΔT₂)/2</em>. Sentiasa ≥ LMTD; penggunaannya menyebabkan luas A terkurang anggap (<em>under-sized</em>).</td></tr>
    <tr><td><strong>Faktor Pembetulan F(P, R)</strong></td><td>Faktor pembetulan bagi susunan bukan berlawanan tulen (cth: 1-Shell, 2-Tube Pass). Had ekonomi &amp; kestabilan industri: <strong>F ≥ 0.75</strong>.</td></tr>
    <tr><td><strong>Temperature Cross</strong></td><td>Keadaan apabila T<sub>c,out</sub> &gt; T<sub>h,out</sub>. Mustahil pada aliran selari (melanggar Hukum Termodinamik Ke-2), tetapi sah dan menguntungkan pada aliran berlawanan.</td></tr>
    <tr><td><strong>NTU &amp; Keberkesanan (ε)</strong></td><td><em>Number of Transfer Units (UA/C<sub>min</sub>)</em> dan nisbah haba sebenar kepada haba maksimum teori (<em>Q̇/Q̇<sub>max</sub></em>) — digunakan dalam Mod Analisis (Rating).</td></tr>
  </table>

  <h2 class="page-break">3. Graf Analitikal Profil Suhu &amp; Taburan Fluks Haba</h2>
  <div class="svg-wrap">${buildTempProfileSVG(params, res)}</div>
  <div class="read-box"><strong>Cara Membaca Graf 1:</strong> Kawasan berlorek kuning ialah jurang daya pemandu tempatan <em>ΔT(x) = T<sub>h</sub>(x) − T<sub>c</sub>(x)</em>. Lebih sekata lebar kawasan ini dari x/L = 0 ke 100%, lebih cekap penggunaan luas permukaan tiub.</div>
  <div class="svg-wrap">${buildFluxSVG(params, res)}</div>
  <div class="read-box"><strong>Cara Membaca Graf 2:</strong> Perhatikan jurang antara garisan putus hijau (purata LMTD sebenar) dan garisan putus merah (anggaran AMTD). Lebih besar nisbah ΔT₁/ΔT₂, lebih jauh AMTD tersasar di atas nilai sebenar.</div>

  <h2 class="page-break">4. Jadual 11 Stesen Profil Suhu &amp; Fluks Tempatan (x/L = 0% – 100%)</h2>
  <table>
    <tr><th>#</th><th>x/L (%)</th><th>T<sub>h</sub>(x) (°C)</th><th>T<sub>c</sub>(x) (°C)</th><th>ΔT(x) (°C)</th><th>Fluks Tempatan q"(x) [kW/m²]</th></tr>
    ${stations.map(s => {
      const w = Math.max(2, Math.round((s.qLocal / maxFlux) * 100));
      const isPeak = !res.isInvalid && Math.abs(s.qLocal - maxFlux) < 0.05;
      return `<tr class="${isPeak ? 'row-peak' : ''}">
        <td>${s.idx}</td><td><strong>${s.pct}%</strong></td><td>${s.Th.toFixed(1)}</td><td>${s.Tc.toFixed(1)}</td><td><strong>${s.dT.toFixed(1)}</strong></td>
        <td style="min-width:140px;"><div class="micro-wrap"><div class="micro-bar" style="width:${w}%"></div><span>${s.qLocal.toFixed(2)} kW/m²</span></div></td>
      </tr>`;
    }).join('')}
    <tr class="row-sum">
      <td colspan="4" style="text-align:right;">PURATA BERKESAN (LMTD = ${res.lmtd.toFixed(2)}°C, F = ${res.F.toFixed(3)}):</td>
      <td>${res.lmtdEff.toFixed(2)}°C</td>
      <td>${res.avgFluxLMTD.toFixed(2)} kW/m²</td>
    </tr>
  </table>

  <h2 class="page-break">5. Pengiraan Langkah demi Langkah &amp; Penanda Aras Industri</h2>
  <div class="calc-box">
    <p><strong>a) Perbezaan Suhu Hujung &amp; LMTD:</strong><br/>
      ΔT₁ = <span class="mono">${res.dT1.toFixed(2)} °C</span> &nbsp;|&nbsp; ΔT₂ = <span class="mono">${res.dT2.toFixed(2)} °C</span> &nbsp;|&nbsp;
      LMTD = <span class="mono">${res.isInvalid ? 'RALAT' : res.lmtd.toFixed(2) + ' °C'}</span> &nbsp;|&nbsp;
      AMTD = <span class="mono">${res.amtd.toFixed(2)} °C (+${res.amtdError.toFixed(1)}%)</span></p>
    <p><strong>b) Faktor Pembetulan F &amp; Imbangan Tenaga:</strong><br/>
      P = <span class="mono">${res.P.toFixed(3)}</span> &nbsp;|&nbsp; R = <span class="mono">${Number.isFinite(res.R) ? res.R.toFixed(3) : '∞'}</span> &nbsp;|&nbsp;
      F = <span class="mono">${res.isInvalidF ? 'ASIMPTOT' : res.F.toFixed(3)}</span> &nbsp;|&nbsp;
      ΔT<sub>lm,eff</sub> = F·LMTD = <span class="mono">${res.lmtdEff.toFixed(2)} °C</span></p>
    <p><strong>c) Saiz Fizikal &amp; Anggaran Kos (RM 1,200/m²):</strong><br/>
      A = Q̇ / (U·F·LMTD) = <span class="mono">${res.isInvalid ? 'RALAT' : res.area.toFixed(2) + ' m²'}</span> &nbsp;|&nbsp;
      L = A / (N<sub>t</sub>·π·OD) = <span class="mono">${res.isInvalid ? 'N/A' : res.tubeLength.toFixed(2) + ' m'}</span> &nbsp;|&nbsp;
      Kos = <span class="mono">${res.isInvalid ? 'N/A' : 'RM ' + Math.round(res.costRM).toLocaleString('ms-MY')}</span></p>
    <p><strong>d) Anggaran Kerugian Pam Sisi Tiub (Darcy-Weisbach, η<sub>pam</sub> = 70%):</strong><br/>
      V = <span class="mono">${res.tubePump.velocity.toFixed(2)} m/s</span> &nbsp;|&nbsp;
      Re = <span class="mono">${Math.round(res.tubePump.Re).toLocaleString('ms-MY')} (${res.tubePump.regime})</span> &nbsp;|&nbsp;
      ΔP<sub>tiub</sub> = <span class="mono">${res.isInvalid ? 'N/A' : res.tubePump.dP_kPa.toFixed(1) + ' kPa'}</span> &nbsp;|&nbsp;
      Ẇ<sub>pam</sub> = <span class="mono">${res.isInvalid ? 'N/A' : (res.tubePump.powerW >= 1000 ? (res.tubePump.powerW / 1000).toFixed(2) + ' kW' : Math.round(res.tubePump.powerW) + ' W')}</span></p>
  </div>

  <h3>Penanda Aras Kejuruteraan (Sanity Check Gauges)</h3>
  <div class="gauge-grid">
    <div class="gauge-item">
      <div class="gauge-head"><span>Faktor Pembetulan (F)</span><strong>${res.isInvalidF ? 'ASIMPTOT' : res.F.toFixed(3)}</strong></div>
      <div class="gauge-bar" style="background: linear-gradient(90deg, #ef4444 0%, #f59e0b 50%, #10b981 65%, #10b981 100%);"><div class="gauge-pin" style="left:${fPin}%;"></div></div>
      <div class="gauge-hint">Had ekonomi &amp; kestabilan industri: F ≥ 0.75</div>
    </div>
    <div class="gauge-item">
      <div class="gauge-head"><span>Margin Pinch (ΔT<sub>min</sub>)</span><strong>${minDT.toFixed(1)} °C</strong></div>
      <div class="gauge-bar" style="background: linear-gradient(90deg, #ef4444 0%, #f59e0b 15%, #10b981 30%, #10b981 100%);"><div class="gauge-pin" style="left:${pinchPin}%;"></div></div>
      <div class="gauge-hint">Elakkan Pinch Point (ΔT &lt; 5°C) supaya kos kekal ekonomik</div>
    </div>
    <div class="gauge-item">
      <div class="gauge-head"><span>Ralat Anggaran AMTD</span><strong>+${res.amtdError.toFixed(1)}%</strong></div>
      <div class="gauge-bar" style="background: linear-gradient(90deg, #10b981 0%, #f59e0b 25%, #ef4444 60%, #ef4444 100%);"><div class="gauge-pin" style="left:${amtdPin}%;"></div></div>
      <div class="gauge-hint">Ralat &gt; 5% menyebabkan risiko under-sizing yang serius</div>
    </div>
    <div class="gauge-item">
      <div class="gauge-head"><span>Keberkesanan Terma (ε)</span><strong>${((res.epsilon || 0) * 100).toFixed(1)}%</strong></div>
      <div class="gauge-bar" style="background: linear-gradient(90deg, #f59e0b 0%, #3b82f6 50%, #10b981 85%, #10b981 100%);"><div class="gauge-pin" style="left:${epsPin}%;"></div></div>
      <div class="gauge-hint">Nisbah pemindahan haba sebenar kepada had maksimum teori</div>
    </div>
  </div>

  <h2 class="page-break">6. Senarai Lengkap Andaian Simulasi &amp; Limitasi Model</h2>
  <p>Supaya pelajar mendapat gambaran menyeluruh dan tidak tersalah tafsir keputusan simulasi berbanding sistem loji sebenar, semua andaian yang dibina ke dalam enjin pengiraan dan visualisasi aplikasi ini disenaraikan di bawah (selaras dengan andaian piawai <strong>Çengel Bab 11</strong> &amp; <strong>Incropera Bab 11</strong>):</p>

  <div class="grid-2">
    <div class="card">
      <h4>6.1 Andaian Termodinamik &amp; Imbangan Tenaga</h4>
      <ul>
        <li><strong>Keadaan Mantap (Steady-State):</strong> Suhu dan kadar aliran bendalir tidak berubah terhadap masa (<em>∂T/∂t = 0</em>).</li>
        <li><strong>Tertebat Sempurna (Adiabatik Luaran):</strong> Kehilangan haba ke persekitaran luar diabaikan (<em>Q̇<sub>loss</sub> = 0</em>), maka semua haba dilepaskan aliran panas diserap sepenuhnya oleh aliran sejuk (<em>Q̇ = C<sub>h</sub>ΔT<sub>h</sub> = C<sub>c</sub>ΔT<sub>c</sub></em>).</li>
        <li><strong>Tenaga Kinetik &amp; Keupayaan Diabaikan:</strong> Perubahan <em>ΔKE</em> dan <em>ΔPE</em> bendalir adalah terlalu kecil berbanding perubahan entalpi.</li>
        <li><strong>Konduksi Paksi Diabaikan:</strong> Pengaliran haba secara membujur di sepanjang dinding tiub dan di dalam bendalir diabaikan; haba hanya berpindah secara jejari merentasi dinding.</li>
        <li><strong>Fasa &amp; c<sub>p</sub> Malar:</strong> Bagi konfigurasi satu fasa, <em>c<sub>p</sub></em> dianggap malar. Bagi mod <em>Kondenser</em> &amp; <em>Pendidih</em>, aliran berubah fasa dimodelkan secara isoterma sempurna (<em>C<sub>r</sub> = 0</em>, <em>F = 1.00</em>, <em>ε = 1 − exp(−NTU)</em>).</li>
      </ul>
    </div>

    <div class="card">
      <h4>6.2 Andaian Pekali U, Geometri &amp; Konfigurasi</h4>
      <ul>
        <li><strong>Pekali Haba Keseluruhan (U) Malar:</strong> Nilai <em>U = ${params.U} W/m²·K</em> ditetapkan seragam sepanjang keseluruhan panjang tiub (<em>x/L = 0 → 1</em>).</li>
        <li><strong>Kerugian Pam Sisi Tiub vs. Sisi Kerang:</strong> Penurunan tekanan ΔP dan kuasa pam Ẇ<sub>pam</sub> (η=70%) dianggarkan untuk <strong>sisi tiub sahaja</strong> (Darcy-Weisbach, D<sub>i</sub>≈0.85·OD). Kerugian sisi kerang (D<sub>s</sub> &amp; jarak sesekat) memerlukan kaedah <em>Kern / Bell-Delaware</em>.</li>
        <li><strong>Faktor Kekotoran (Fouling, R<sub>f</sub>):</strong> Nilai <em>U</em> yang dimasukkan dianggap sudah mewakili keadaan operasi; di loji sebenar, enapan/kerak menurunkan <em>U</em> dan memerlukan margin keselamatan luas (+15%–25%).</li>
        <li><strong>Penghampiran Dinding Nipis:</strong> Luas permukaan dikira menggunakan diameter luar sahaja (<em>A = N<sub>t</sub>·π·OD·L</em>) tanpa mengasingkan <em>A<sub>i</sub></em>, <em>A<sub>o</sub></em>, dan rintangan dinding.</li>
        <li><strong>Konfigurasi Laluan &amp; N<sub>t</sub>:</strong> Hanya Tiub Berganda dikunci pada <em>N<sub>t</sub> = 1</em>. Konfigurasi <em>1-Shell 2n-Tube</em>, <em>Aliran Silang (Both Unmixed)</em>, <em>Kondenser</em>, dan <em>Pendidih</em> menyokong berkas tiub berganda (16–128 tiub) dengan pengiraan <em>F(P, R)</em> automatik.</li>
      </ul>
    </div>
  </div>

  <div class="study-box" style="margin-top:10px;">
    <strong>6.3 Andaian Visualisasi, Prob Maya &amp; Anggaran Kos:</strong>
    <ul>
      <li><strong>Model Profil Suhu 1D Setara:</strong> Lengkung <em>T<sub>h</sub>(x)</em>, <em>T<sub>c</sub>(x)</em>, dan bacaan Prob Maya menggunakan penyelesaian analitikal 1D <em>ΔT(x) = ΔT₁ (ΔT₂/ΔT₁)<sup>x/L</sup></em>. Bagi <em>1-Shell, 2-Tube Pass</em> dan <em>Aliran Silang (Radiator)</em>, paparan ini ialah perwakilan <strong>setara 1D</strong> kerana secara fizikal taburan suhu adalah berbilang laluan atau 2D.</li>
      <li><strong>Anggaran Kos Indikatif (RM 1,200/m²):</strong> Pengiraan kos dalam Ringgit Malaysia bertujuan memberi gambaran pedagogi tentang impak relatif saiz <em>A</em> terhadap kos bahan (bukan sebut harga industri sebenar yang bergantung kepada jenis aloi, tekanan reka bentuk ASME, dan kos pemasangan).</li>
    </ul>
  </div>

  <h2>7. Rujukan Utama Buku Teks (Piawai Kursus Sarjana Muda)</h2>
  <table>
    <tr><th style="width:30%">Buku Teks Rujukan Utama</th><th style="width:70%">Bahagian, Persamaan &amp; Carta yang Dirujuk dalam Simulasi Ini</th></tr>
    <tr>
      <td><strong>Çengel, Y. A., &amp; Ghajar, A. J.</strong><br/><em>Heat and Mass Transfer: Fundamentals and Applications</em> (McGraw-Hill, Edisi ke-6 / terkini)</td>
      <td>
        <strong>Bab 11 (Heat Exchangers):</strong><br/>
        • Seksyen 11–3: Pekali Pemindahan Haba Keseluruhan (<em>U</em>) &amp; Faktor Kekotoran (<em>R<sub>f</sub></em>).<br/>
        • Seksyen 11–4: Kaedah LMTD, Andaian Asas, &amp; Carta Faktor Pembetulan <em>F</em> (Rajah 11–18 untuk <em>1-Shell, 2n-Tube Pass</em>).<br/>
        • Seksyen 11–5: Kaedah Keberkesanan–NTU (<em>ε-NTU</em>) &amp; Jadual 11–4 (Persamaan <em>ε</em> bagi Berlawanan, Selari, dan <em>1-Shell 2n-Tube</em>).
      </td>
    </tr>
    <tr>
      <td><strong>Bergman, T. L., Lavine, A. S., Incropera, F. P., &amp; DeWitt, D. P.</strong><br/><em>Fundamentals of Heat and Mass Transfer</em> (John Wiley &amp; Sons, Edisi ke-8 / terkini)</td>
      <td>
        <strong>Bab 11 (Heat Exchangers):</strong><br/>
        • Seksyen 11.3: Analisis Penukar Haba menggunakan LMTD, pembuktian profil eksponen <em>ΔT(x)</em>, dan had kes khas <em>ΔT₁ = ΔT₂</em>.<br/>
        • Seksyen 11.3.4 / Seksyen 11S.1: Pengiraan analitikal Faktor Pembetulan <em>F(P, R)</em> dan had kestabilan reka bentuk <em>F ≥ 0.75</em>.<br/>
        • Seksyen 11.4: Kaedah <em>ε-NTU</em> (Jadual 11.3 &amp; 11.4) bagi Mod Analisis Prestasi (<em>Rating Mode</em>).
      </td>
    </tr>
  </table>

  <h2 style="margin-top:24px;">Lampiran Tambahan &amp; Rujukan Makmal (Klik untuk Buka)</h2>

  <details class="do-dont-acc">
    <summary>Lampiran A: Analisis Kepekaan "Apa Akan Jadi Jika...?" (What-If Trade-Off)</summary>
    <div class="acc-body">
      <table>
        <tr><th>Senario Perbandingan</th><th>ΔT<sub>lm,eff</sub> (°C)</th><th>Luas A (m²)</th><th>Anggaran Kos (RM)</th><th>Perubahan Saiz A</th></tr>
        <tr><td><strong>Tiub Berganda Berlawanan (F=1)</strong></td><td>${cf.isInvalid ? 'N/A' : cf.lmtdEff.toFixed(1)}</td><td>${cf.isInvalid ? 'N/A' : cf.area.toFixed(2)}</td><td>${cf.isInvalid ? 'N/A' : 'RM ' + Math.round(cf.costRM).toLocaleString('ms-MY')}</td><td>${pctDiff(cf.area, res.area)}</td></tr>
        <tr><td><strong>Tiub Berganda Selari (F=1)</strong></td><td>${pf.isInvalid ? 'GAGAL' : pf.lmtdEff.toFixed(1)}</td><td>${pf.isInvalid ? 'N/A' : pf.area.toFixed(2)}</td><td>${pf.isInvalid ? 'N/A' : 'RM ' + Math.round(pf.costRM).toLocaleString('ms-MY')}</td><td>${pctDiff(pf.area, res.area)}</td></tr>
        <tr><td><strong>Tingkatkan Pekali U (+25%)</strong></td><td>${highU.isInvalid ? 'N/A' : highU.lmtdEff.toFixed(1)}</td><td>${highU.isInvalid ? 'N/A' : highU.area.toFixed(2)}</td><td>${highU.isInvalid ? 'N/A' : 'RM ' + Math.round(highU.costRM).toLocaleString('ms-MY')}</td><td>${pctDiff(highU.area, res.area)}</td></tr>
        <tr><td><strong>Kesilapan: Guna AMTD (Under-sized)</strong></td><td>${res.isInvalid ? 'N/A' : (res.amtd * res.F).toFixed(1)}</td><td>${res.isInvalid ? 'N/A' : areaAMTD.toFixed(2)}</td><td>${res.isInvalid ? 'N/A' : 'RM ' + Math.round(areaAMTD * 1200).toLocaleString('ms-MY')}</td><td>${pctDiff(areaAMTD, res.area)}</td></tr>
      </table>
    </div>
  </details>

  <details class="do-dont-acc">
    <summary>Lampiran B: Jadual Pengesahan Makmal &amp; Soalan Refleksi Pelajar</summary>
    <div class="acc-body">
      <table>
        <tr><th>Parameter Pengukuran</th><th>Ramalan Aplikasi</th><th>Bacaan Makmal / Ujian</th><th>Perbezaan (%) &amp; Punca</th></tr>
        <tr><td>Suhu Keluar Panas, T<sub>h,out</sub> (°C)</td><td>${res.Th_out.toFixed(1)} °C</td><td></td><td></td></tr>
        <tr><td>Suhu Keluar Sejuk, T<sub>c,out</sub> (°C)</td><td>${res.Tc_out.toFixed(1)} °C</td><td></td><td></td></tr>
        <tr><td>LMTD Berkesan (F · ΔT<sub>lm</sub>)</td><td>${res.isInvalid ? 'N/A' : res.lmtdEff.toFixed(2) + ' °C'}</td><td></td><td></td></tr>
        <tr><td>Kadar Pemindahan Haba, Q̇ (kW)</td><td>${res.effQ.toFixed(1)} kW</td><td></td><td></td></tr>
      </table>
      <div class="study-box">
        <h3>Soalan Panduan Perbincangan</h3>
        <ol>
          <li>Berdasarkan <strong>Graf 1</strong> dan <strong>Jadual 11 Stesen</strong>, mengapakah fluks haba tempatan q"(x) menyusut dengan pantas pada aliran selari tetapi kekal lebih sekata pada aliran berlawanan?</li>
          <li>Mengapakah <em>Temperature Cross</em> (T<sub>c,out</sub> &gt; T<sub>h,out</sub>) melanggar Hukum Termodinamik Kedua dalam aliran selari, dan mengapakah 1-Shell 2-Tube Pass mempunyai had asimptot bagi Faktor F?</li>
          <li>Merujuk <strong>Graf 2</strong>, terangkan kesan ekonomi dan operasi di loji jika seorang jurutera tersilap menggunakan AMTD berbanding LMTD semasa mereka bentuk luas A.</li>
          <li>Bilakah seorang jurutera wajar memilih kaedah <strong>ε-NTU</strong> berbanding kaedah <strong>LMTD</strong>?</li>
        </ol>
      </div>
    </div>
  </details>

  <details class="do-dont-acc">
    <summary>Lampiran C: Panduan "Do &amp; Don't" (Salah vs. Betul)</summary>
    <div class="acc-body">
      <div class="grid-2">
        <div class="card-bad"><h4>✗ DON'T: Terima Reka Bentuk 1-Shell dengan F &lt; 0.75</h4><p>Pada F &lt; 0.75, lengkung carta F menjunam hampir menegak — perubahan kecil pada suhu atau fouling akan meruntuhkan prestasi penukar haba.</p></div>
        <div class="card-good"><h4>✓ DO: Tambah Shell Pass atau Guna Berlawanan Tulen</h4><p>Jika F &lt; 0.75 atau wujud temperature cross yang besar, sambungkan 2+ shell pass secara bersiri atau gunakan susunan aliran berlawanan.</p></div>
        <div class="card-bad"><h4>✗ DON'T: Guna AMTD Apabila Nisbah ΔT₁/ΔT₂ &gt; 1.5</h4><p>Ralat AMTD meningkat dengan cepat apabila ΔT₁ dan ΔT₂ berbeza jauh, menyebabkan saiz peralatan tidak mencukupi untuk mencapai sasaran suhu.</p></div>
        <div class="card-good"><h4>✓ DO: Semak Pinch Point &amp; Margin Fouling</h4><p>Pastikan ΔT minimum sekurang-kurangnya 5°C–10°C dan masukkan faktor kekotoran (R<sub>f</sub>) dalam nilai U reka bentuk.</p></div>
      </div>
    </div>
  </details>
</body>
</html>`;
}
