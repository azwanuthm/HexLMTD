import { evalProfileAt } from './physics.js';

// Peta warna terma berterusan (5°C biru -> 60°C neutral/kuning -> 150°C jingga -> 250°C merah pekat)
export function tempToRGB(tempC) {
  const t = Math.max(5, Math.min(250, tempC));
  const stops = [
    { temp: 5,   r: 2,   g: 132, b: 199 }, // Biru sejuk
    { temp: 45,  r: 14,  g: 165, b: 233 }, // Biru langit
    { temp: 90,  r: 234, g: 179, b: 8   }, // Kuning hangat
    { temp: 150, r: 249, g: 115, b: 22  }, // Jingga panas
    { temp: 250, r: 220, g: 38,  b: 38  }  // Merah pekat
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i], b = stops[i + 1];
    if (t >= a.temp && t <= b.temp) {
      const f = (t - a.temp) / (b.temp - a.temp);
      return {
        r: Math.round(a.r + f * (b.r - a.r)),
        g: Math.round(a.g + f * (b.g - a.g)),
        b: Math.round(a.b + f * (b.b - a.b))
      };
    }
  }
  return { r: 220, g: 38, b: 38 };
}

export class HexLMTDSim {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.hotParticles = [];
    this.coldParticles = [];
    this.params = null;
    this.results = null;
    this.options = { showCallouts: true, showFlux: true, isPaused: false, quizMode: false };
    this.time = 0;
    this.pointer = { active: false, x: 0, y: 0 };

    this.initParticles();
    this.resize();
    window.addEventListener('resize', () => this.resize());

    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.active = true;
      this.pointer.x = e.clientX - rect.left;
      this.pointer.y = e.clientY - rect.top;
    });
    this.canvas.addEventListener('mouseleave', () => {
      this.pointer.active = false;
    });
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      this.canvas.width = rect.width;
      this.canvas.height = rect.height;
    }
  }

  initParticles() {
    this.hotParticles = Array.from({ length: 85 }, () => ({
      xi: Math.random(),
      lane: 0.14 + Math.random() * 0.72,
      speed: 0.0032 + Math.random() * 0.0018
    }));
    this.coldParticles = Array.from({ length: 85 }, () => ({
      xi: Math.random(),
      lane: 0.14 + Math.random() * 0.72,
      speed: 0.0032 + Math.random() * 0.0018
    }));
  }

  updateState(params, results, options) {
    this.params = params;
    this.results = results;
    this.options = options;
  }

  getPipeGeometry(W, H) {
    const x1 = W * 0.10;
    const x2 = W * 0.84;
    const pipeW = x2 - x1;
    const midY = H * 0.50;
    const wallH = 16;
    const chanH = Math.min(82, H * 0.17);
    const hotTop = midY - wallH / 2 - chanH;
    const coldTop = midY + wallH / 2;
    return { x1, x2, pipeW, midY, wallH, chanH, hotTop, coldTop };
  }

  draw() {
    const { ctx, canvas, params, results, options } = this;
    if (!params || !results || canvas.width === 0) return;
    if (!options.isPaused) this.time += 0.035;

    const W = canvas.width, H = canvas.height;
    const g = this.getPipeGeometry(W, H);
    const isParallel = results.meta.isParallel;
    const isShell = results.meta.isShell;

    // 1. Latar Studio Cerah + Grid Halus
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1;
    const step = 36;
    ctx.beginPath();
    for (let gx = 0; gx < W; gx += step) { ctx.moveTo(gx, 0); ctx.lineTo(gx, H); }
    for (let gy = 0; gy < H; gy += step) { ctx.moveTo(0, gy); ctx.lineTo(W, gy); }
    ctx.stroke();

    // 2. Lukis Latar Gradien Suhu Saluran Panas & Sejuk
    const hotGrad = ctx.createLinearGradient(g.x1, 0, g.x2, 0);
    const cHin = tempToRGB(params.Th_in);
    const cHout = tempToRGB(results.Th_out);
    hotGrad.addColorStop(0, `rgba(${cHin.r},${cHin.g},${cHin.b},0.28)`);
    hotGrad.addColorStop(1, `rgba(${cHout.r},${cHout.g},${cHout.b},0.22)`);

    ctx.fillStyle = hotGrad;
    ctx.fillRect(g.x1, g.hotTop, g.pipeW, g.chanH);

    const coldGrad = ctx.createLinearGradient(g.x1, 0, g.x2, 0);
    const cCLeft = tempToRGB(isParallel ? params.Tc_in : results.Tc_out);
    const cCRight = tempToRGB(isParallel ? results.Tc_out : params.Tc_in);
    coldGrad.addColorStop(0, `rgba(${cCLeft.r},${cCLeft.g},${cCLeft.b},0.25)`);
    coldGrad.addColorStop(1, `rgba(${cCRight.r},${cCRight.g},${cCRight.b},0.25)`);

    ctx.fillStyle = coldGrad;
    ctx.fillRect(g.x1, g.coldTop, g.pipeW, g.chanH);

    // Dinding Pengalir Haba (Tengah) & Dinding Luar
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(g.x1, g.midY - g.wallH / 2, g.pipeW, g.wallH);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(g.x1, g.hotTop, g.pipeW, g.chanH);
    ctx.strokeRect(g.x1, g.coldTop, g.pipeW, g.chanH);

    // Jika 1-Shell 2-Tube Pass, lukis penunjuk sesekat (baffles) & pusingan-U
    if (isShell) {
      ctx.save();
      ctx.strokeStyle = '#6366f1';
      ctx.lineWidth = 2.5;
      // Sesekat (Baffles) dalam shell
      for (let i = 1; i <= 4; i++) {
        const bx = g.x1 + (i / 5) * g.pipeW;
        const fromTop = i % 2 === 1;
        ctx.beginPath();
        ctx.moveTo(bx, fromTop ? g.hotTop : g.hotTop + g.chanH);
        ctx.lineTo(bx, fromTop ? g.hotTop + g.chanH * 0.65 : g.hotTop + g.chanH * 0.35);
        ctx.stroke();
      }
      // Pusingan U tiub di hujung kanan
      ctx.beginPath();
      ctx.arc(g.x2, g.coldTop + g.chanH / 2, g.chanH * 0.36, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      ctx.fillStyle = '#4f46e5';
      ctx.font = 'bold 9.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('2-Pass U-Turn', g.x2 + 12, g.coldTop + g.chanH + 14);
      ctx.restore();
    }

    // 3. Animasi Zarah Bendalir Panas (Kiri -> Kanan) & Sejuk (Ikut Arah Aliran)
    for (const p of this.hotParticles) {
      if (!options.isPaused) {
        p.xi += p.speed;
        if (p.xi > 1) p.xi -= 1;
      }
      const prof = evalProfileAt(p.xi, params.Th_in, results.Th_out, params.Tc_in, results.Tc_out, isParallel, results.dT1, results.dT2);
      const rgb = tempToRGB(prof.Th);
      const px = g.x1 + p.xi * g.pipeW;
      const py = g.hotTop + p.lane * g.chanH;
      ctx.strokeStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},0.88)`;
      ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px - 11, py); ctx.lineTo(px, py); ctx.stroke();
    }

    const coldDir = isParallel ? 1 : -1;
    for (const p of this.coldParticles) {
      if (!options.isPaused) {
        p.xi += coldDir * p.speed;
        if (p.xi > 1) p.xi -= 1;
        if (p.xi < 0) p.xi += 1;
      }
      const prof = evalProfileAt(p.xi, params.Th_in, results.Th_out, params.Tc_in, results.Tc_out, isParallel, results.dT1, results.dT2);
      const rgb = tempToRGB(prof.Tc);
      const px = g.x1 + p.xi * g.pipeW;
      const py = g.coldTop + p.lane * g.chanH;
      ctx.strokeStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},0.88)`;
      ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px - coldDir * 11, py); ctx.lineTo(px, py); ctx.stroke();
    }

    // 4. Anak Panah Fluks Haba Tempatan q"(x) Merentasi Dinding Tiub
    if (options.showFlux && !results.isInvalid) {
      const maxDT = Math.max(10, results.dT1, results.dT2);
      const nArrows = 9;
      for (let i = 0; i < nArrows; i++) {
        const xi = (i + 0.5) / nArrows;
        const prof = evalProfileAt(xi, params.Th_in, results.Th_out, params.Tc_in, results.Tc_out, isParallel, results.dT1, results.dT2);
        const rel = Math.max(0.12, Math.min(1, prof.dT / maxDT));
        const ax = g.x1 + xi * g.pipeW;
        const halfLen = 10 + rel * 18;
        const pulse = Math.sin(this.time * 2 - i * 0.5) * 1.5;

        this.drawFluxArrow(ax, g.midY - halfLen + pulse, ax, g.midY + halfLen + pulse, 1.5 + rel * 2.2, `rgba(217, 119, 6, ${0.40 + rel * 0.60})`);
      }
    }

    // 5. Label Suhu Masuk & Keluar pada Hujung Paip
    ctx.save();
    ctx.font = 'bold 10.5px ui-monospace, monospace';
    ctx.textAlign = 'center';
    // Panas Kiri (In) & Kanan (Out)
    this.drawPill(g.x1, g.hotTop - 16, `Th,in = ${params.Th_in}°C`, '#dc2626', '#fef2f2');
    this.drawPill(g.x2, g.hotTop - 16, `Th,out = ${results.Th_out.toFixed(1)}°C`, '#dc2626', '#fef2f2');

    // Sejuk Kiri & Kanan
    const leftColdTxt = isParallel ? `Tc,in = ${params.Tc_in}°C` : `Tc,out = ${results.Tc_out.toFixed(1)}°C`;
    const rightColdTxt = isParallel ? `Tc,out = ${results.Tc_out.toFixed(1)}°C` : `Tc,in = ${params.Tc_in}°C`;
    this.drawPill(g.x1, g.coldTop + g.chanH + 18, leftColdTxt, '#0284c7', '#f0f9ff');
    this.drawPill(g.x2, g.coldTop + g.chanH + 18, rightColdTxt, '#0284c7', '#f0f9ff');

    // Label Paksi x/L
    ctx.fillStyle = '#475569'; ctx.font = 'bold 9.5px Inter, sans-serif';
    ctx.fillText('x / L = 0 (Hujung 1)', g.x1 + 36, g.midY + 3);
    ctx.fillText('x / L = 1 (Hujung 2)', g.x2 - 36, g.midY + 3);
    ctx.restore();

    // 6. Bar Skala Suhu & Kad Terapung
    this.drawColorBar(W, H, params, results);
    if (options.showCallouts) {
      this.drawFloatingCards(W, H, g, results, options.quizMode);
    }

    // 7. Prob Pengukur Maya sepanjang tiub
    if (this.pointer.active) {
      this.drawProbe(this.pointer.x, this.pointer.y, W, H, g);
    }
  }

  drawFluxArrow(x1, y1, x2, y2, width, color) {
    const { ctx } = this;
    const head = 5 + width;
    ctx.save();
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2 - 4); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * 0.55, y2 - head * 0.85);
    ctx.lineTo(x2 + head * 0.55, y2 - head * 0.85);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  drawPill(cx, cy, text, fg, bg) {
    const { ctx } = this;
    const w = ctx.measureText(text).width + 14;
    ctx.fillStyle = bg; ctx.strokeStyle = fg; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(cx - w / 2, cy - 10, w, 20, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, cy);
  }

  drawProbe(mx, my, W, H, g) {
    const { ctx, params, results } = this;
    if (mx < g.x1 || mx > g.x2 || my < g.hotTop - 10 || my > g.coldTop + g.chanH + 10) return;

    const xi = Math.max(0, Math.min(1, (mx - g.x1) / g.pipeW));
    const prof = evalProfileAt(xi, params.Th_in, results.Th_out, params.Tc_in, results.Tc_out, results.meta.isParallel, results.dT1, results.dT2);
    const localFluxKW = results.isInvalid ? 0 : (params.U * results.F * Math.max(0, prof.dT)) / 1000;

    ctx.save();
    // Garis keratan menegak pada kedudukan kursor
    ctx.strokeStyle = '#4f46e5'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(mx, g.hotTop); ctx.lineTo(mx, g.coldTop + g.chanH); ctx.stroke();
    ctx.setLineDash([]);

    const boxW = 196, boxH = 64;
    const bx = mx + 14 + boxW > W - 44 ? mx - boxW - 14 : mx + 14;
    const by = Math.max(10, Math.min(H - boxH - 10, my - boxH / 2));

    ctx.fillStyle = 'rgba(15, 23, 42, 0.93)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
    ctx.beginPath(); ctx.roundRect(bx, by, boxW, boxH, 7); ctx.fill(); ctx.stroke();

    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 9.5px Inter, sans-serif';
    ctx.fillText(`PROB TERMA PADA x/L = ${Math.round(xi * 100)}%`, bx + 9, by + 6);
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 10.5px ui-monospace, monospace';
    ctx.fillText(`Th=${prof.Th.toFixed(1)}°C | Tc=${prof.Tc.toFixed(1)}°C`, bx + 9, by + 21);
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(`ΔT=${prof.dT.toFixed(1)}°C | q"=${localFluxKW.toFixed(1)} kW/m²`, bx + 9, by + 37);
    ctx.restore();
  }

  drawColorBar(W, H, params, res) {
    const { ctx } = this;
    const barW = 10, barH = 140;
    const x = W - 26, y = H / 2 - barH / 2;
    const grad = ctx.createLinearGradient(0, y, 0, y + barH);
    grad.addColorStop(0.0, 'rgb(220, 38, 38)');
    grad.addColorStop(0.4, 'rgb(249, 115, 22)');
    grad.addColorStop(0.65, 'rgb(234, 179, 8)');
    grad.addColorStop(0.85, 'rgb(14, 165, 233)');
    grad.addColorStop(1.0, 'rgb(2, 132, 199)');

    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.90)';
    ctx.strokeStyle = 'rgba(148,163,184,0.4)';
    ctx.beginPath(); ctx.roundRect(x - 16, y - 20, 38, barH + 40, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = grad; ctx.fillRect(x, y, barW, barH);
    ctx.strokeStyle = 'rgba(15,23,42,0.25)'; ctx.strokeRect(x, y, barW, barH);

    ctx.fillStyle = '#334155'; ctx.font = 'bold 9px Inter, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('250°C', x + 3, y - 7);
    ctx.fillText('5°C', x + 3, y + barH + 13);

    const markY = (temp) => y + barH * (1 - (Math.max(5, Math.min(250, temp)) - 5) / 245);
    ctx.fillStyle = '#dc2626'; ctx.fillRect(x - 4, markY(params.Th_in) - 1.5, barW + 8, 3);
    ctx.fillStyle = '#0284c7'; ctx.fillRect(x - 4, markY(params.Tc_in) - 1.5, barW + 8, 3);
    ctx.restore();
  }

  drawFloatingCards(W, H, g, res, quizMode) {
    const accent1 = res.isInvalid ? '#e11d48' : (res.isUnstableF ? '#d97706' : '#0284c7');
    const accent2 = res.isInvalid ? '#e11d48' : '#d97706';

    const m1 = quizMode ? 'ΔT₁ = ??? | LMTD = ???' : `ΔT₁ = ${res.dT1.toFixed(1)}°C | LMTD = ${res.lmtd.toFixed(1)}°C`;
    const m2 = quizMode ? 'ΔT₂ = ??? | F = ???' : `ΔT₂ = ${res.dT2.toFixed(1)}°C | F = ${res.F.toFixed(2)}`;

    this.drawCard(
      W * 0.28, H * 0.14, g.x1 + 10, g.midY,
      'DAYA PEMANDU HUJUNG 1 (x = 0)',
      m1,
      res.isInvalid ? 'Semak pelanggaran suhu / asimptot' : `LMTD Berkesan = ${quizMode ? '???' : res.lmtdEff.toFixed(1) + '°C'}`,
      accent1
    );

    this.drawCard(
      W * 0.65, H * 0.87, g.x2 - 10, g.midY,
      'DAYA PEMANDU HUJUNG 2 (x = L)',
      m2,
      res.isInvalid ? 'Tiada penyelesaian fizikal sah' : `Luas A = ${quizMode ? '???' : res.area.toFixed(2) + ' m²'} | L = ${quizMode ? '???' : res.tubeLength.toFixed(2) + ' m'}`,
      accent2
    );
  }

  drawCard(cx, cy, tx, ty, title, metric, subtitle, accentColor) {
    const { ctx, canvas } = this;
    const cardW = 228, cardH = 56;
    const x = Math.max(12, Math.min(canvas.width - cardW - 46, cx - cardW / 2));
    const y = Math.max(10, Math.min(canvas.height - cardH - 10, cy - cardH / 2));

    ctx.save();
    ctx.strokeStyle = accentColor; ctx.lineWidth = 1.4; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(x + cardW / 2, y + cardH / 2); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = accentColor; ctx.beginPath(); ctx.arc(tx, ty, 3.8, 0, Math.PI * 2); ctx.fill();

    ctx.shadowColor = 'rgba(15, 23, 42, 0.12)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x, y, cardW, cardH, 8); ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.stroke();

    ctx.fillStyle = accentColor;
    ctx.beginPath(); ctx.roundRect(x, y, 4, cardH, [8, 0, 0, 8]); ctx.fill();

    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillStyle = accentColor; ctx.font = 'bold 9.5px Inter, sans-serif';
    ctx.fillText(title, x + 12, y + 7);
    ctx.fillStyle = '#0f172a'; ctx.font = 'bold 11px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(metric, x + 12, y + 21);
    ctx.fillStyle = '#475569'; ctx.font = '10px Inter, sans-serif';
    ctx.fillText(subtitle, x + 12, y + 38);
    ctx.restore();
  }
}
