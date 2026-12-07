import { evalProfileAt } from './physics.js';

function initCanvas(canvas, H = 128) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width = Math.max(200, canvas.parentElement.clientWidth - 24);
  canvas.height = H;
  ctx.clearRect(0, 0, W, H);
  return { ctx, W, H, padL: 38, padR: 16, padT: 16, padB: 22 };
}

function drawAxes(ctx, W, H, padL, padR, padT, padB) {
  ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, padT); ctx.lineTo(padL, H - padB); ctx.lineTo(W - padR, H - padB);
  ctx.stroke();
}

export function renderHexCharts(els, params, res, quizMode) {
  els.chart1Meta.textContent = quizMode ? 'Mod Uji' : `ΔT₁=${res.dT1.toFixed(1)}° | ΔT₂=${res.dT2.toFixed(1)}°`;
  els.chart2Meta.textContent = quizMode ? 'Mod Uji' : (res.isInvalid ? 'Ralat' : `Ralat AMTD: +${res.amtdError.toFixed(1)}%`);

  drawTempProfileChart(els.chartTemp, params, res);
  drawFluxChart(els.chartFlux, params, res, quizMode);
}

// Graf 1: Profil Suhu Analitikal T_h(x) & T_c(x) dengan teduhan ΔT(x)
function drawTempProfileChart(canvas, params, res) {
  const { ctx, W, H, padL, padR, padT, padB } = initCanvas(canvas, 130);
  const plotW = W - padL - padR, plotH = H - padT - padB;
  drawAxes(ctx, W, H, padL, padR, padT, padB);

  const minT = Math.max(0, Math.min(params.Tc_in, res.Tc_out, res.Th_out) - 10);
  const maxT = Math.max(params.Th_in, res.Tc_out) + 12;
  const mapY = (T) => (H - padB) - ((T - minT) / Math.max(1, maxT - minT)) * plotH;

  const isParallel = res.meta.isParallel;
  const ptsH = [], ptsC = [];
  for (let i = 0; i <= 50; i++) {
    const xi = i / 50;
    const p = evalProfileAt(xi, params.Th_in, res.Th_out, params.Tc_in, res.Tc_out, isParallel, res.dT1, res.dT2);
    ptsH.push({ x: padL + xi * plotW, y: mapY(p.Th) });
    ptsC.push({ x: padL + xi * plotW, y: mapY(p.Tc) });
  }

  // Teduhan daya pemandu ΔT(x) antara kedua-dua lengkung
  ctx.beginPath();
  ptsH.forEach((pt, idx) => { if (idx === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
  for (let i = ptsC.length - 1; i >= 0; i--) ctx.lineTo(ptsC[i].x, ptsC[i].y);
  ctx.closePath();
  ctx.fillStyle = res.isInvalid ? 'rgba(225, 29, 72, 0.14)' : 'rgba(245, 158, 11, 0.16)';
  ctx.fill();

  // Lengkung Panas Th(x)
  ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 2.4; ctx.beginPath();
  ptsH.forEach((pt, idx) => { if (idx === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
  ctx.stroke();

  // Lengkung Sejuk Tc(x)
  ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 2.4; ctx.beginPath();
  ptsC.forEach((pt, idx) => { if (idx === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
  ctx.stroke();

  // Label suhu hujung
  ctx.font = 'bold 9px monospace';
  ctx.fillStyle = '#dc2626';
  ctx.fillText(`${Math.round(params.Th_in)}°`, padL + 3, ptsH[0].y - 4);
  ctx.fillText(`${Math.round(res.Th_out)}°`, W - padR - 22, ptsH[ptsH.length - 1].y - 4);

  ctx.fillStyle = '#0284c7';
  const cLeftVal = isParallel ? params.Tc_in : res.Tc_out;
  const cRightVal = isParallel ? res.Tc_out : params.Tc_in;
  ctx.fillText(`${Math.round(cLeftVal)}°`, padL + 3, ptsC[0].y + 10);
  ctx.fillText(`${Math.round(cRightVal)}°`, W - padR - 22, ptsC[ptsC.length - 1].y + 10);

  // Amaran jelas terus pada Graf 1 apabila had asimptot F atau Temperature Cross berlaku
  if (res.isInvalid) {
    ctx.fillStyle = 'rgba(254, 242, 242, 0.90)';
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(padL + 14, padT + plotH * 0.34, plotW - 28, 26, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b91c1c';
    ctx.font = 'bold 9.5px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(res.isInvalidF ? '⚠ ASIMPTOT F: Tidak Sah untuk 1-Shell Pass' : '⚠ PELANGGARAN: Temperature Cross (ΔT ≤ 0)', padL + plotW / 2, padT + plotH * 0.34 + 16);
    ctx.textAlign = 'left';
  }

  // Label paksi
  ctx.fillStyle = '#64748b'; ctx.font = '9px monospace';
  ctx.fillText(`${Math.round(maxT)}°`, 4, padT + 4);
  ctx.fillText(`${Math.round(minT)}°`, 8, H - padB + 3);
  ctx.font = '9px sans-serif';
  ctx.fillText('x/L = 0', padL - 2, H - 7);
  ctx.fillText('x/L = 1', W - padR - 28, H - 7);
}

// Graf 2: Taburan Fluks Haba Tempatan q"(x) + Garis Purata LMTD vs AMTD
function drawFluxChart(canvas, params, res, quizMode) {
  const { ctx, W, H, padL, padR, padT, padB } = initCanvas(canvas, 125);
  const plotW = W - padL - padR, plotH = H - padT - padB;
  drawAxes(ctx, W, H, padL, padR, padT, padB);

  if (res.isInvalid) {
    ctx.fillStyle = '#e11d48'; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('Profil fluks tidak sah (ΔT ≤ 0 atau asimptot F)', padL + plotW / 2, padT + plotH / 2);
    return;
  }

  const isParallel = res.meta.isParallel;
  const vals = [];
  for (let i = 0; i <= 50; i++) {
    const xi = i / 50;
    const p = evalProfileAt(xi, params.Th_in, res.Th_out, params.Tc_in, res.Tc_out, isParallel, res.dT1, res.dT2);
    vals.push((params.U * res.F * Math.max(0, p.dT)) / 1000); // kW/m²
  }
  const maxFlux = Math.max(1, ...vals, res.avgFluxAMTD) * 1.15;
  const mapY = (q) => (H - padB) - (q / maxFlux) * plotH;

  // Teduhan di bawah lengkung fluks
  ctx.beginPath();
  ctx.moveTo(padL, H - padB);
  vals.forEach((q, i) => ctx.lineTo(padL + (i / 50) * plotW, mapY(q)));
  ctx.lineTo(padL + plotW, H - padB);
  ctx.closePath();
  ctx.fillStyle = 'rgba(245, 158, 11, 0.18)';
  ctx.fill();

  // Lengkung q"(x)
  ctx.strokeStyle = '#d97706'; ctx.lineWidth = 2.4; ctx.beginPath();
  vals.forEach((q, i) => {
    const x = padL + (i / 50) * plotW, y = mapY(q);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();

  if (!quizMode) {
    // Garis purata LMTD sebenar (hijau putus)
    const yLMTD = mapY(res.avgFluxLMTD);
    ctx.strokeStyle = '#059669'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(padL, yLMTD); ctx.lineTo(W - padR, yLMTD); ctx.stroke();

    // Garis anggaran AMTD (merah putus)
    const yAMTD = mapY(res.avgFluxAMTD);
    ctx.strokeStyle = '#e11d48'; ctx.lineWidth = 1.3; ctx.setLineDash([2, 3]);
    ctx.beginPath(); ctx.moveTo(padL, yAMTD); ctx.lineTo(W - padR, yAMTD); ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = 'bold 8.5px sans-serif';
    ctx.fillStyle = '#059669'; ctx.fillText('LMTD', W - padR - 28, yLMTD + 9);
    if (res.amtdError > 1.5) {
      ctx.fillStyle = '#e11d48'; ctx.fillText('AMTD', W - padR - 28, yAMTD - 3);
    }
  }

  ctx.fillStyle = '#64748b'; ctx.font = '9px monospace';
  ctx.fillText(maxFlux.toFixed(0), 6, padT + 4);
  ctx.fillText('0', 26, H - padB + 3);
  ctx.font = '9px sans-serif';
  ctx.fillText('x/L = 0', padL - 2, H - 7);
  ctx.fillText('kW/m²', 4, padT + 14);
  ctx.fillText('x/L = 1', W - padR - 28, H - 7);
}
