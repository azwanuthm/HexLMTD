import { evalProfileAt, evalEffectiveness } from './physics.js';

function initCanvas(canvas, defaultH = 128, isLarge = false) {
  const ctx = canvas.getContext('2d');
  const rect = canvas.parentElement.getBoundingClientRect();
  const W = canvas.width = Math.max(200, Math.round(isLarge ? rect.width : (rect.width - 24)));
  const H = canvas.height = isLarge ? Math.max(190, Math.round(rect.height || 215)) : defaultH;
  ctx.clearRect(0, 0, W, H);
  return { ctx, W, H, padL: isLarge ? 48 : 38, padR: isLarge ? 24 : 16, padT: isLarge ? 20 : 16, padB: isLarge ? 28 : 22 };
}

function drawAxes(ctx, W, H, padL, padR, padT, padB) {
  ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, padT); ctx.lineTo(padL, H - padB); ctx.lineTo(W - padR, H - padB);
  ctx.stroke();
}

export function renderHexCharts(els, params, res, quizMode, options = {}) {
  const { centerView = 'sim', showProbe = true, graphProbeXi = null } = options;
  const isCenter = centerView === 'charts';

  const meta1Text = quizMode ? 'Mod Uji' : `ΔT₁=${res.dT1.toFixed(1)}° | ΔT₂=${res.dT2.toFixed(1)}°`;
  els.chart1Meta.textContent = meta1Text;
  if (els.centerChart1Meta) els.centerChart1Meta.textContent = meta1Text;

  const target1 = isCenter ? els.centerChartTemp : els.chartTemp;
  const target2 = isCenter ? els.centerChartFlux : els.chartFlux;

  drawTempProfileChart(target1, params, res, isCenter, showProbe ? graphProbeXi : null);

  if (params.mode === 'rating') {
    const t2 = 'Lengkung Keberkesanan ε vs. NTU';
    const m2 = quizMode ? 'Mod Uji' : `NTU=${res.NTU.toFixed(2)} | ε=${(res.epsilon * 100).toFixed(1)}%`;
    const c2 = 'Titik biru = titik operasi semasa; garis putus kelabu = had Cr = 0 (Perubahan Fasa).';
    els.chart2Title.textContent = t2; els.chart2Meta.textContent = m2; els.chart2Caption.textContent = c2;
    if (els.centerChart2Title) {
      els.centerChart2Title.textContent = t2;
      els.centerChart2Meta.textContent = m2;
      els.centerChart2Caption.textContent = c2;
    }
    drawEpsNTUChart(target2, params, res, quizMode, isCenter, showProbe ? graphProbeXi : null);
  } else {
    const t2 = 'Fluks Haba Tempatan q"(x)';
    const m2 = quizMode ? 'Mod Uji' : (res.isInvalid ? 'Ralat' : `Ralat AMTD: +${res.amtdError.toFixed(1)}%`);
    const c2 = 'Garis putus merah = anggaran AMTD (sentiasa ≥ LMTD sebenar).';
    els.chart2Title.textContent = t2; els.chart2Meta.textContent = m2; els.chart2Caption.textContent = c2;
    if (els.centerChart2Title) {
      els.centerChart2Title.textContent = t2;
      els.centerChart2Meta.textContent = m2;
      els.centerChart2Caption.textContent = c2;
    }
    drawFluxChart(target2, params, res, quizMode, isCenter, showProbe ? graphProbeXi : null);
  }
}

function drawTempProfileChart(canvas, params, res, isLarge, probeXi) {
  const { ctx, W, H, padL, padR, padT, padB } = initCanvas(canvas, 130, isLarge);
  const plotW = W - padL - padR, plotH = H - padT - padB;
  drawAxes(ctx, W, H, padL, padR, padT, padB);

  const minT = Math.max(0, Math.min(params.Tc_in, res.Tc_out, res.Th_out) - 10);
  const maxT = Math.max(params.Th_in, res.Tc_out) + 12;
  const mapY = (T) => (H - padB) - ((T - minT) / Math.max(1, maxT - minT)) * plotH;

  // Grid halus untuk paparan Fokus Graf besar
  if (isLarge) {
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.55)'; ctx.lineWidth = 1;
    for (let i = 1; i <= 4; i++) {
      const gx = padL + (i / 4) * plotW;
      const gy = padT + (i / 4) * plotH;
      ctx.beginPath(); ctx.moveTo(gx, padT); ctx.lineTo(gx, H - padB); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(W - padR, gy); ctx.stroke();
    }
  }

  const isParallel = res.meta.isParallel;
  const ptsH = [], ptsC = [];
  for (let i = 0; i <= 50; i++) {
    const xi = i / 50;
    const p = evalProfileAt(xi, params.Th_in, res.Th_out, params.Tc_in, res.Tc_out, isParallel, res.dT1, res.dT2);
    ptsH.push({ x: padL + xi * plotW, y: mapY(p.Th) });
    ptsC.push({ x: padL + xi * plotW, y: mapY(p.Tc) });
  }

  ctx.beginPath();
  ptsH.forEach((pt, idx) => { if (idx === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
  for (let i = ptsC.length - 1; i >= 0; i--) ctx.lineTo(ptsC[i].x, ptsC[i].y);
  ctx.closePath();
  ctx.fillStyle = res.isInvalid ? 'rgba(225, 29, 72, 0.14)' : 'rgba(245, 158, 11, 0.16)';
  ctx.fill();

  ctx.strokeStyle = '#dc2626'; ctx.lineWidth = isLarge ? 3 : 2.4; ctx.beginPath();
  ptsH.forEach((pt, idx) => { if (idx === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
  ctx.stroke();

  ctx.strokeStyle = '#0284c7'; ctx.lineWidth = isLarge ? 3 : 2.4; ctx.beginPath();
  ptsC.forEach((pt, idx) => { if (idx === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
  ctx.stroke();

  ctx.font = isLarge ? 'bold 10.5px monospace' : 'bold 9px monospace';
  ctx.fillStyle = '#dc2626';
  ctx.fillText(`${Math.round(params.Th_in)}°C`, padL + 4, ptsH[0].y - 5);
  ctx.fillText(`${Math.round(res.Th_out)}°C`, W - padR - 30, ptsH[ptsH.length - 1].y - 5);

  ctx.fillStyle = '#0284c7';
  const cLeftVal = isParallel ? params.Tc_in : res.Tc_out;
  const cRightVal = isParallel ? res.Tc_out : params.Tc_in;
  ctx.fillText(`${Math.round(cLeftVal)}°C`, padL + 4, ptsC[0].y + 12);
  ctx.fillText(`${Math.round(cRightVal)}°C`, W - padR - 30, ptsC[ptsC.length - 1].y + 12);

  if (res.isInvalid) {
    ctx.fillStyle = 'rgba(254, 242, 242, 0.92)';
    ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.roundRect(padL + 14, padT + plotH * 0.34, plotW - 28, 28, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b91c1c'; ctx.font = isLarge ? 'bold 11px Inter, sans-serif' : 'bold 9.5px Inter, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(res.isInvalidF ? `⚠ ASIMPTOT F: Tidak Sah (${res.meta.short})` : '⚠ PELANGGARAN: Temperature Cross (ΔT ≤ 0)', padL + plotW / 2, padT + plotH * 0.34 + 18);
    ctx.textAlign = 'left';
  }

  // Prob Maya Interaktif di atas Graf Fokus Besar
  if (isLarge && probeXi !== null && probeXi >= 0 && probeXi <= 1) {
    const px = padL + probeXi * plotW;
    const p = evalProfileAt(probeXi, params.Th_in, res.Th_out, params.Tc_in, res.Tc_out, isParallel, res.dT1, res.dT2);
    ctx.save();
    ctx.strokeStyle = '#4f46e5'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(px, padT); ctx.lineTo(px, H - padB); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(px, mapY(p.Th), 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0284c7'; ctx.beginPath(); ctx.arc(px, mapY(p.Tc), 4.5, 0, Math.PI * 2); ctx.fill();

    const boxW = 186, boxH = 52;
    const bx = px + 12 + boxW > W - padR ? px - boxW - 12 : px + 12;
    const by = padT + 8;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)'; ctx.strokeStyle = 'rgba(148,163,184,0.5)';
    ctx.beginPath(); ctx.roundRect(bx, by, boxW, boxH, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 9.5px Inter, sans-serif';
    ctx.fillText(`PROB GRAF x/L = ${Math.round(probeXi * 100)}%`, bx + 8, by + 13);
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 10.5px ui-monospace, monospace';
    ctx.fillText(`Th=${p.Th.toFixed(1)}°C | Tc=${p.Tc.toFixed(1)}°C`, bx + 8, by + 29);
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(`ΔT = ${p.dT.toFixed(1)} °C`, bx + 8, by + 44);
    ctx.restore();
  }

  ctx.fillStyle = '#64748b'; ctx.font = isLarge ? '10px monospace' : '9px monospace';
  ctx.fillText(`${Math.round(maxT)}°`, 6, padT + 4);
  ctx.fillText(`${Math.round(minT)}°`, 10, H - padB + 3);
  ctx.font = isLarge ? '10px sans-serif' : '9px sans-serif';
  ctx.fillText('x/L = 0', padL - 2, H - 8);
  ctx.fillText('x/L = 1', W - padR - 32, H - 8);
}

function drawFluxChart(canvas, params, res, quizMode, isLarge, probeXi) {
  const { ctx, W, H, padL, padR, padT, padB } = initCanvas(canvas, 125, isLarge);
  const plotW = W - padL - padR, plotH = H - padT - padB;
  drawAxes(ctx, W, H, padL, padR, padT, padB);

  if (res.isInvalid) {
    ctx.fillStyle = '#e11d48'; ctx.font = isLarge ? 'bold 11.5px sans-serif' : 'bold 10px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('Profil fluks tidak sah (ΔT ≤ 0 atau asimptot F)', padL + plotW / 2, padT + plotH / 2);
    return;
  }

  const isParallel = res.meta.isParallel;
  const vals = [];
  for (let i = 0; i <= 50; i++) {
    const xi = i / 50;
    const p = evalProfileAt(xi, params.Th_in, res.Th_out, params.Tc_in, res.Tc_out, isParallel, res.dT1, res.dT2);
    vals.push((params.U * res.F * Math.max(0, p.dT)) / 1000);
  }
  const maxFlux = Math.max(1, ...vals, res.avgFluxAMTD) * 1.15;
  const mapY = (q) => (H - padB) - (q / maxFlux) * plotH;

  ctx.beginPath();
  ctx.moveTo(padL, H - padB);
  vals.forEach((q, i) => ctx.lineTo(padL + (i / 50) * plotW, mapY(q)));
  ctx.lineTo(padL + plotW, H - padB);
  ctx.closePath();
  ctx.fillStyle = 'rgba(245, 158, 11, 0.18)';
  ctx.fill();

  ctx.strokeStyle = '#d97706'; ctx.lineWidth = isLarge ? 3 : 2.4; ctx.beginPath();
  vals.forEach((q, i) => {
    const x = padL + (i / 50) * plotW, y = mapY(q);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();

  if (!quizMode) {
    const yLMTD = mapY(res.avgFluxLMTD);
    ctx.strokeStyle = '#059669'; ctx.lineWidth = isLarge ? 1.8 : 1.4; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(padL, yLMTD); ctx.lineTo(W - padR, yLMTD); ctx.stroke();

    const yAMTD = mapY(res.avgFluxAMTD);
    ctx.strokeStyle = '#e11d48'; ctx.lineWidth = isLarge ? 1.6 : 1.3; ctx.setLineDash([2, 3]);
    ctx.beginPath(); ctx.moveTo(padL, yAMTD); ctx.lineTo(W - padR, yAMTD); ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = isLarge ? 'bold 10px sans-serif' : 'bold 8.5px sans-serif';
    ctx.fillStyle = '#059669'; ctx.fillText(`LMTD (${res.avgFluxLMTD.toFixed(1)})`, W - padR - (isLarge ? 72 : 28), yLMTD + 11);
    if (res.amtdError > 1.5) {
      ctx.fillStyle = '#e11d48'; ctx.fillText(`AMTD (${res.avgFluxAMTD.toFixed(1)})`, W - padR - (isLarge ? 72 : 28), yAMTD - 4);
    }
  }

  // Prob Maya Interaktif di atas Graf Fluks Besar
  if (isLarge && probeXi !== null && probeXi >= 0 && probeXi <= 1) {
    const px = padL + probeXi * plotW;
    const p = evalProfileAt(probeXi, params.Th_in, res.Th_out, params.Tc_in, res.Tc_out, isParallel, res.dT1, res.dT2);
    const qLoc = (params.U * res.F * Math.max(0, p.dT)) / 1000;
    ctx.save();
    ctx.strokeStyle = '#4f46e5'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(px, padT); ctx.lineTo(px, H - padB); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#d97706'; ctx.beginPath(); ctx.arc(px, mapY(qLoc), 4.5, 0, Math.PI * 2); ctx.fill();

    const boxW = 175, boxH = 40;
    const bx = px + 12 + boxW > W - padR ? px - boxW - 12 : px + 12;
    const by = padT + 8;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)'; ctx.strokeStyle = 'rgba(148,163,184,0.5)';
    ctx.beginPath(); ctx.roundRect(bx, by, boxW, boxH, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 9.5px Inter, sans-serif';
    ctx.fillText(`FLUKS PADA x/L = ${Math.round(probeXi * 100)}%`, bx + 8, by + 13);
    ctx.fillStyle = '#fbbf24'; ctx.font = 'bold 10.5px ui-monospace, monospace';
    ctx.fillText(`q" = ${qLoc.toFixed(2)} kW/m²`, bx + 8, by + 30);
    ctx.restore();
  }

  ctx.fillStyle = '#64748b'; ctx.font = isLarge ? '10px monospace' : '9px monospace';
  ctx.fillText(maxFlux.toFixed(0), 6, padT + 4);
  ctx.fillText('0', 26, H - padB + 3);
  ctx.font = isLarge ? '10px sans-serif' : '9px sans-serif';
  ctx.fillText('x/L = 0', padL - 2, H - 8);
  ctx.fillText('kW/m²', 4, padT + 16);
  ctx.fillText('x/L = 1', W - padR - 32, H - 8);
}

function drawEpsNTUChart(canvas, params, res, quizMode, isLarge, probeXi) {
  const { ctx, W, H, padL, padR, padT, padB } = initCanvas(canvas, 125, isLarge);
  const plotW = W - padL - padR, plotH = H - padT - padB;
  drawAxes(ctx, W, H, padL, padR, padT, padB);

  const maxNTU = Math.max(5, Math.ceil(res.NTU * 1.3));
  const mapX = (ntu) => padL + (ntu / maxNTU) * plotW;
  const mapY = (eps) => (H - padB) - eps * plotH;

  ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = isLarge ? 1.6 : 1.3; ctx.setLineDash([4, 3]);
  ctx.beginPath();
  for (let i = 0; i <= 50; i++) {
    const n = (i / 50) * maxNTU;
    const e = 1 - Math.exp(-n);
    if (i === 0) ctx.moveTo(mapX(n), mapY(e)); else ctx.lineTo(mapX(n), mapY(e));
  }
  ctx.stroke(); ctx.setLineDash([]);

  ctx.strokeStyle = '#2563eb'; ctx.lineWidth = isLarge ? 3 : 2.4;
  ctx.beginPath();
  for (let i = 0; i <= 50; i++) {
    const n = (i / 50) * maxNTU;
    const e = evalEffectiveness(params.config, n, res.Cr);
    if (i === 0) ctx.moveTo(mapX(n), mapY(e)); else ctx.lineTo(mapX(n), mapY(e));
  }
  ctx.stroke();

  if (!quizMode) {
    const ox = mapX(Math.min(maxNTU, res.NTU));
    const oy = mapY(res.epsilon);
    ctx.strokeStyle = '#059669'; ctx.lineWidth = 1.2; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(ox, H - padB); ctx.lineTo(ox, oy); ctx.lineTo(padL, oy); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#2563eb'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(ox, oy, isLarge ? 5.5 : 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  // Prob Maya di atas Graf ε-NTU Besar
  if (isLarge && probeXi !== null && probeXi >= 0 && probeXi <= 1) {
    const nLoc = probeXi * maxNTU;
    const eLoc = evalEffectiveness(params.config, nLoc, res.Cr);
    const px = mapX(nLoc);
    ctx.save();
    ctx.strokeStyle = '#4f46e5'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(px, padT); ctx.lineTo(px, H - padB); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#4f46e5'; ctx.beginPath(); ctx.arc(px, mapY(eLoc), 4.5, 0, Math.PI * 2); ctx.fill();

    const boxW = 175, boxH = 40;
    const bx = px + 12 + boxW > W - padR ? px - boxW - 12 : px + 12;
    const by = padT + 8;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)'; ctx.strokeStyle = 'rgba(148,163,184,0.5)';
    ctx.beginPath(); ctx.roundRect(bx, by, boxW, boxH, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 9.5px Inter, sans-serif';
    ctx.fillText(`PROB ε-NTU (Cr = ${res.Cr.toFixed(2)})`, bx + 8, by + 13);
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 10.5px ui-monospace, monospace';
    ctx.fillText(`NTU=${nLoc.toFixed(2)} | ε=${(eLoc*100).toFixed(1)}%`, bx + 8, by + 30);
    ctx.restore();
  }

  ctx.fillStyle = '#64748b'; ctx.font = isLarge ? '10px monospace' : '9px monospace';
  ctx.fillText('100%', 6, padT + 4);
  ctx.fillText('0%', 18, H - padB + 3);
  ctx.font = isLarge ? '10px sans-serif' : '9px sans-serif';
  ctx.fillText('NTU=0', padL - 2, H - 8);
  ctx.fillText(`NTU=${maxNTU}`, W - padR - 36, H - 8);
}
