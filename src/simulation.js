import { evalProfileAt } from './physics.js';

export function tempToRGB(tempC) {
  const t = Math.max(5, Math.min(250, tempC));
  const stops = [
    { temp: 5,   r: 2,   g: 132, b: 199 },
    { temp: 45,  r: 14,  g: 165, b: 233 },
    { temp: 90,  r: 234, g: 179, b: 8   },
    { temp: 150, r: 249, g: 115, b: 22  },
    { temp: 250, r: 220, g: 38,  b: 38  }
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
    this.options = { showCallouts: true, showFlux: true, showProbe: true, isPaused: false, quizMode: false };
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
    this.coldParticles = Array.from({ length: 90 }, (_, idx) => ({
      xi: Math.random(),
      lane: 0.16 + Math.random() * 0.68,
      half: idx % 2 === 0 ? 'top' : 'bottom', // Untuk anulus atas & bawah / pass 1 & pass 2
      speed: 0.0032 + Math.random() * 0.0018
    }));
  }

  updateState(params, results, options) {
    this.params = params;
    this.results = results;
    this.options = options;
  }

  getBounds(W, H) {
    const x1 = W * 0.11;
    const x2 = W * 0.83;
    const pipeW = x2 - x1;
    const midY = H * 0.50;
    return { x1, x2, pipeW, midY };
  }

  draw() {
    const { ctx, canvas, params, results, options } = this;
    if (!params || !results || canvas.width === 0) return;
    if (!options.isPaused) this.time += 0.035;

    const W = canvas.width, H = canvas.height;
    const b = this.getBounds(W, H);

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

    // 2. Lukis Geometri Khusus Mengikut Konfigurasi
    if (results.meta.isShell) {
      this.drawShellAndTube(W, H, b, params, results, options);
    } else if (results.meta.isCross) {
      this.drawCrossFlow(W, H, b, params, results, options);
    } else {
      this.drawDoublePipe(W, H, b, params, results, options);
    }

    // 3. Bar Skala Suhu, Kad Terapung & Prob Maya
    this.drawColorBar(W, H, params);
    if (options.showCallouts) {
      this.drawFloatingCards(W, H, b, results, options.quizMode);
    }
    if (this.pointer.active && options.showProbe) {
      this.drawProbe(this.pointer.x, this.pointer.y, W, H, b);
    }
  }

  // =========================================================================
  // VISUALISASI 1: TIUB BERGANDA KONSENTRIK (Paip Panas di Tengah, Anulus Sejuk di Luar)
  // =========================================================================
  drawDoublePipe(W, H, b, params, results, options) {
    const { ctx } = this;
    const isParallel = results.meta.isParallel;
    const innerH = Math.min(54, H * 0.12);
    const annH = Math.min(46, H * 0.10);
    const wallT = 6;
    const outerTop = b.midY - innerH / 2 - wallT - annH;
    const outerH = innerH + 2 * (wallT + annH);

    // Gradien Anulus Sejuk (Luar)
    const coldGrad = ctx.createLinearGradient(b.x1, 0, b.x2, 0);
    const cCLeft = tempToRGB(isParallel ? params.Tc_in : results.Tc_out);
    const cCRight = tempToRGB(isParallel ? results.Tc_out : params.Tc_in);
    coldGrad.addColorStop(0, `rgba(${cCLeft.r},${cCLeft.g},${cCLeft.b},0.26)`);
    coldGrad.addColorStop(1, `rgba(${cCRight.r},${cCRight.g},${cCRight.b},0.26)`);
    ctx.fillStyle = coldGrad;
    ctx.fillRect(b.x1, outerTop, b.pipeW, outerH);

    // Nozel Masuk & Keluar Jaket Luar (Anulus Sejuk)
    const nozW = 18, nozH = 22;
    ctx.fillStyle = '#e0f2fe'; ctx.strokeStyle = '#0284c7'; ctx.lineWidth = 1.6;
    // Nozel Kiri (Bawah) & Nozel Kanan (Bawah)
    ctx.fillRect(b.x1 + 14, outerTop + outerH, nozW, nozH);
    ctx.strokeRect(b.x1 + 14, outerTop + outerH, nozW, nozH);
    ctx.fillRect(b.x2 - 14 - nozW, outerTop + outerH, nozW, nozH);
    ctx.strokeRect(b.x2 - 14 - nozW, outerTop + outerH, nozW, nozH);

    // Dinding Tiub Dalaman (2 jalur kelabu)
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(b.x1 - 14, b.midY - innerH / 2 - wallT, b.pipeW + 28, wallT);
    ctx.fillRect(b.x1 - 14, b.midY + innerH / 2, b.pipeW + 28, wallT);

    // Gradien Paip Panas Dalaman (Tengah)
    const hotGrad = ctx.createLinearGradient(b.x1, 0, b.x2, 0);
    const cHin = tempToRGB(params.Th_in);
    const cHout = tempToRGB(results.Th_out);
    hotGrad.addColorStop(0, `rgba(${cHin.r},${cHin.g},${cHin.b},0.34)`);
    hotGrad.addColorStop(1, `rgba(${cHout.r},${cHout.g},${cHout.b},0.26)`);
    ctx.fillStyle = hotGrad;
    ctx.fillRect(b.x1 - 14, b.midY - innerH / 2, b.pipeW + 28, innerH);

    // Sempadan luar jaket anulus
    ctx.strokeStyle = '#475569'; ctx.lineWidth = 2;
    ctx.strokeRect(b.x1, outerTop, b.pipeW, outerH);

    // Zarah Panas (Tengah: Kiri -> Kanan)
    for (const p of this.hotParticles) {
      if (!options.isPaused) { p.xi += p.speed; if (p.xi > 1) p.xi -= 1; }
      const prof = evalProfileAt(p.xi, params.Th_in, results.Th_out, params.Tc_in, results.Tc_out, isParallel, results.dT1, results.dT2);
      const rgb = tempToRGB(prof.Th);
      const px = b.x1 + p.xi * b.pipeW;
      const py = (b.midY - innerH / 2) + p.lane * innerH;
      ctx.strokeStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},0.92)`;
      ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px - 11, py); ctx.lineTo(px, py); ctx.stroke();
    }

    // Zarah Sejuk (Anulus Atas & Bawah: Ikut Arah Selari / Berlawanan)
    const coldDir = isParallel ? 1 : -1;
    for (const p of this.coldParticles) {
      if (!options.isPaused) {
        p.xi += coldDir * p.speed;
        if (p.xi > 1) p.xi -= 1;
        if (p.xi < 0) p.xi += 1;
      }
      const prof = evalProfileAt(p.xi, params.Th_in, results.Th_out, params.Tc_in, results.Tc_out, isParallel, results.dT1, results.dT2);
      const rgb = tempToRGB(prof.Tc);
      const px = b.x1 + p.xi * b.pipeW;
      const baseTop = p.half === 'top' ? outerTop : (b.midY + innerH / 2 + wallT);
      const py = baseTop + p.lane * annH;
      ctx.strokeStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},0.88)`;
      ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px - coldDir * 10, py); ctx.lineTo(px, py); ctx.stroke();
    }

    // Anak Panah Fluks Haba Memancar ke Atas & Bawah dari Tiub Panas ke Anulus Sejuk
    if (options.showFlux && !results.isInvalid) {
      const maxDT = Math.max(10, results.dT1, results.dT2);
      for (let i = 0; i < 8; i++) {
        const xi = (i + 0.5) / 8;
        const prof = evalProfileAt(xi, params.Th_in, results.Th_out, params.Tc_in, results.Tc_out, isParallel, results.dT1, results.dT2);
        const rel = Math.max(0.15, Math.min(1, prof.dT / maxDT));
        const ax = b.x1 + xi * b.pipeW;
        const len = 10 + rel * 16;
        const col = `rgba(217, 119, 6, ${0.42 + rel * 0.58})`;
        // Panah ke atas
        this.drawArrow(ax, b.midY - innerH / 2 + 2, ax, b.midY - innerH / 2 - wallT - len, 1.4 + rel * 1.6, col);
        // Panah ke bawah
        this.drawArrow(ax, b.midY + innerH / 2 - 2, ax, b.midY + innerH / 2 + wallT + len, 1.4 + rel * 1.6, col);
      }
    }

    // Petunjuk Visual Perubahan Fasa (Titisan Kondensasi / Buih Pendidihan)
    if (results.meta.phase === 'condenser') {
      ctx.save();
      ctx.fillStyle = 'rgba(220, 38, 38, 0.55)';
      for (let i = 0; i < 14; i++) {
        const dx = b.x1 + ((i + 0.5) / 14) * b.pipeW;
        const dropOff = (Math.sin(this.time * 2 + i * 1.7) * 0.5 + 0.5) * 6;
        ctx.beginPath();
        ctx.arc(dx, b.midY + innerH / 2 - 4 - dropOff, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (results.meta.phase === 'boiler') {
      ctx.save();
      ctx.strokeStyle = 'rgba(2, 132, 199, 0.65)';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 16; i++) {
        const bx = b.x1 + ((i + 0.4) / 16) * b.pipeW;
        const rise = ((this.time * 12 + i * 19) % Math.max(12, annH - 8));
        const by = (b.midY - innerH / 2 - wallT - 3) - rise;
        ctx.beginPath();
        ctx.arc(bx, by, 2.8, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }

    // Penunjuk Arah Besar di Luar Paip (Visual Cue Jelas: Selari vs Berlawanan)
    ctx.save();
    ctx.font = 'bold 10px ui-monospace, monospace';
    // Label Paip Panas (Kiri & Kanan)
    this.drawPill(b.x1 - 4, b.midY - innerH / 2 - wallT - annH - 18, `PAIP DALAM (PANAS): ${params.Th_in}°C → ${results.Th_out.toFixed(1)}°C`, '#dc2626', '#fef2f2');
    // Label Anulus Sejuk (Bawah Kiri & Kanan)
    const cLeftTxt = isParallel ? `Masuk Sejuk: ${params.Tc_in}°C` : `Keluar Sejuk: ${results.Tc_out.toFixed(1)}°C`;
    const cRightTxt = isParallel ? `Keluar Sejuk: ${results.Tc_out.toFixed(1)}°C` : `Masuk Sejuk: ${params.Tc_in}°C`;
    this.drawPill(b.x1 + 24, outerTop + outerH + nozH + 14, cLeftTxt, '#0284c7', '#f0f9ff');
    this.drawPill(b.x2 - 24, outerTop + outerH + nozH + 14, cRightTxt, '#0284c7', '#f0f9ff');

    // Anak panah penunjuk arah anulus
    ctx.fillStyle = isParallel ? '#0284c7' : '#059669';
    ctx.font = 'bold 10px Inter, sans-serif';
    ctx.textAlign = 'center';
    const phaseTxt = results.meta.phase === 'condenser' ? 'KONDENSER STIM (T_h MALAR, Cr = 0)' : (results.meta.phase === 'boiler' ? 'PENDIDIH / BOILER (T_c MALAR, Cr = 0)' : (isParallel ? 'ANULUS SEJUK: → → ALIRAN SELARI → →' : 'ANULUS SEJUK: ← ← ALIRAN BERLAWANAN ← ←'));
    ctx.fillText(phaseTxt, (b.x1 + b.x2) / 2, outerTop + outerH + 15);
    ctx.restore();
  }

  // =========================================================================
  // VISUALISASI 2: 1-SHELL, 2n-TUBE PASS (Kerang, Sesekat Zig-Zag & Berkas Tiub-U)
  // =========================================================================
  drawShellAndTube(W, H, b, params, results, options) {
    const { ctx } = this;
    const shellH = Math.min(168, H * 0.37);
    const shellTop = b.midY - shellH / 2;
    const shellBot = b.midY + shellH / 2;
    const headW = 28;

    // 1. Lukis Kerang Silinder (Shell) dengan Bonet Kiri & Kanan
    const shellGrad = ctx.createLinearGradient(b.x1, 0, b.x2, 0);
    const cHin = tempToRGB(params.Th_in);
    const cHout = tempToRGB(results.Th_out);
    shellGrad.addColorStop(0, `rgba(${cHin.r},${cHin.g},${cHin.b},0.26)`);
    shellGrad.addColorStop(1, `rgba(${cHout.r},${cHout.g},${cHout.b},0.20)`);

    ctx.save();
    ctx.fillStyle = shellGrad;
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(b.x1, shellTop, b.pipeW, shellH, [6, 42, 42, 6]);
    ctx.fill();
    ctx.stroke();

    // Kepala Bonet Kiri (Ruang Masuk/Keluar Tiub 2-Pass dengan Sekatan Tengah)
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.roundRect(b.x1 - headW, shellTop + 8, headW, shellH - 16, [24, 0, 0, 24]);
    ctx.fill();
    ctx.stroke();
    // Sekatan tengah bonet (memisahkan Pass 1 & Pass 2)
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(b.x1 - headW, b.midY); ctx.lineTo(b.x1, b.midY); ctx.stroke();

    // Tube Sheet (Plat Pemegang Tiub di Kiri)
    ctx.fillStyle = '#64748b';
    ctx.fillRect(b.x1 - 4, shellTop, 8, shellH);

    // Ruang lega lengkungan U-tube supaya sentiasa kemas DI DALAM kerang kanan!
    const maxURad = shellH * 0.34;
    const uEndX = b.x2 - maxURad - 18;
    const baffleSpan = Math.max(80, uEndX - b.x1 - 10);

    // Nozel Shell Panas (Masuk Atas Kiri, Keluar Bawah Kanan sebelum bonet lengkung)
    ctx.fillStyle = '#fee2e2'; ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 1.6;
    ctx.fillRect(b.x1 + 18, shellTop - 20, 18, 20);
    ctx.strokeRect(b.x1 + 18, shellTop - 20, 18, 20);
    ctx.fillRect(b.x2 - 58, shellBot, 18, 20);
    ctx.strokeRect(b.x2 - 58, shellBot, 18, 20);

    // 2. Sesekat (Baffles) dalam Shell yang memaksa aliran zig-zag
    ctx.strokeStyle = '#475569'; ctx.lineWidth = 3.2;
    const nBaffles = 4;
    for (let i = 1; i <= nBaffles; i++) {
      const bx = b.x1 + (i / (nBaffles + 1)) * baffleSpan;
      const fromTop = i % 2 === 1;
      ctx.beginPath();
      ctx.moveTo(bx, fromTop ? shellTop : shellBot);
      ctx.lineTo(bx, fromTop ? shellTop + shellH * 0.72 : shellBot - shellH * 0.72);
      ctx.stroke();
    }

    // 3. Berkas Tiub-U (2-Pass): Pass 1 (Bawah: Kiri -> Kanan), Pusingan-U di Kanan, Pass 2 (Atas: Kanan -> Kiri)
    const passOffsets = [0.18, 0.34]; // 2 pasangan tiub-U
    passOffsets.forEach((off) => {
      const yBot = b.midY + shellH * off;
      const yTop = b.midY - shellH * off;
      const rad = (yBot - yTop) / 2;

      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(b.x1, yBot);
      ctx.lineTo(uEndX, yBot);
      ctx.arc(uEndX, b.midY, rad, Math.PI / 2, -Math.PI / 2, true);
      ctx.lineTo(b.x1, yTop);
      ctx.stroke();

      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 5;
      ctx.stroke();
    });

    // 4. Zarah Panas dalam Shell (Bergerak Zig-Zag Merentasi Sesekat!)
    for (const p of this.hotParticles) {
      if (!options.isPaused) { p.xi += p.speed * 0.85; if (p.xi > 1) p.xi -= 1; }
      const prof = evalProfileAt(p.xi, params.Th_in, results.Th_out, params.Tc_in, results.Tc_out, false, results.dT1, results.dT2);
      const rgb = tempToRGB(prof.Th);
      const px = b.x1 + 8 + p.xi * Math.max(80, uEndX + maxURad * 0.55 - b.x1);
      // Gelombang sinus zig-zag mengikut kedudukan 4 sesekat
      const wave = Math.sin(p.xi * Math.PI * (nBaffles + 1));
      const py = b.midY + wave * (shellH * 0.34) + (p.lane - 0.5) * 26;
      ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},0.88)`;
      ctx.beginPath(); ctx.arc(px, Math.max(shellTop + 6, Math.min(shellBot - 6, py)), 2.5, 0, Math.PI * 2); ctx.fill();
    }

    // 5. Zarah Sejuk dalam Tiub-U (Pass 1 Kiri->Kanan, Pass 2 Kanan->Kiri)
    for (const p of this.coldParticles) {
      if (!options.isPaused) { p.xi += p.speed * 1.1; if (p.xi > 1) p.xi -= 1; }
      const isPass1 = p.half === 'bottom';
      const xFrac = isPass1 ? p.xi : (1 - p.xi);
      // Suhu sejuk naik dari Tc_in (Pass 1 mula) -> pertengahan (pusingan-U) -> Tc_out (Pass 2 tamat)
      const tempProg = isPass1 ? p.xi * 0.5 : (0.5 + p.xi * 0.5);
      const localTc = params.Tc_in + tempProg * (results.Tc_out - params.Tc_in);
      const rgb = tempToRGB(localTc);
      const px = b.x1 + xFrac * (uEndX - b.x1);
      const off = (p.lane > 0.5) ? 0.34 : 0.18;
      const py = isPass1 ? (b.midY + shellH * off) : (b.midY - shellH * off);
      ctx.fillStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},0.95)`;
      ctx.beginPath(); ctx.arc(px, py, 2.3, 0, Math.PI * 2); ctx.fill();
    }

    // 6. Anak Panah Fluks Haba Merentasi Berkas Tiub
    if (options.showFlux && !results.isInvalid) {
      const maxDT = Math.max(10, results.dT1, results.dT2);
      for (let i = 0; i < 5; i++) {
        const xi = (i + 0.5) / 5;
        const prof = evalProfileAt(xi, params.Th_in, results.Th_out, params.Tc_in, results.Tc_out, false, results.dT1, results.dT2);
        const rel = Math.max(0.2, Math.min(1, prof.dT / maxDT));
        const ax = b.x1 + 14 + xi * (uEndX - b.x1 - 20);
        this.drawArrow(ax, shellTop + 14, ax, b.midY - shellH * 0.34 - 5, 1.4 + rel * 1.4, `rgba(217,119,6,${0.45 + rel * 0.55})`);
      }
    }

    // 7. Label Nozel & Penunjuk Pass
    ctx.font = 'bold 9.5px ui-monospace, monospace';
    this.drawPill(b.x1 + 42, shellTop - 28, `Shell Masuk: ${params.Th_in}°C`, '#dc2626', '#fef2f2');
    this.drawPill(b.x2 - 22, shellBot + 30, `Shell Keluar: ${results.Th_out.toFixed(1)}°C`, '#dc2626', '#fef2f2');
    this.drawPill(b.x1 + 60, shellBot + 30, `Tiub Masuk (Pass 1): ${params.Tc_in}°C →`, '#0284c7', '#f0f9ff');
    this.drawPill(b.x1 + 195, shellTop - 28, `← Tiub Keluar (Pass 2): ${results.Tc_out.toFixed(1)}°C`, '#0284c7', '#f0f9ff');

    ctx.fillStyle = '#4f46e5'; ctx.font = 'bold 9.5px Inter, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`1-SHELL (${params.tubeCount} TIUB-U • 2 PASS)`, (b.x1 + b.x2) / 2, shellBot + 14);
    ctx.restore();
  }

  // =========================================================================
  // VISUALISASI 3: ALIRAN SILANG (RADIATOR / GEGELUNG BERSIRIP — BOTH UNMIXED)
  // =========================================================================
  drawCrossFlow(W, H, b, params, results, options) {
    const { ctx } = this;
    const boxH = Math.min(176, H * 0.39);
    const topY = b.midY - boxH / 2;
    const botY = b.midY + boxH / 2;

    // Bingkai radiator / sirip berselang-seli
    ctx.save();
    const bgGrad = ctx.createLinearGradient(0, botY, 0, topY);
    const cCin = tempToRGB(params.Tc_in);
    const cCout = tempToRGB(results.Tc_out);
    bgGrad.addColorStop(0, `rgba(${cCin.r},${cCin.g},${cCin.b},0.22)`);
    bgGrad.addColorStop(1, `rgba(${cCout.r},${cCout.g},${cCout.b},0.24)`);
    ctx.fillStyle = bgGrad;
    ctx.strokeStyle = '#475569'; ctx.lineWidth = 2;
    ctx.fillRect(b.x1, topY, b.pipeW, boxH);
    ctx.strokeRect(b.x1, topY, b.pipeW, boxH);

    // Sirip menegak (fins) untuk saluran udara unmixed
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.32)'; ctx.lineWidth = 1;
    for (let i = 1; i < 12; i++) {
      const fx = b.x1 + (i / 12) * b.pipeW;
      ctx.beginPath(); ctx.moveTo(fx, topY); ctx.lineTo(fx, botY); ctx.stroke();
    }

    // 4 Tiub Mendatar Panas (Kiri -> Kanan)
    const nTubes = 4;
    const hotGrad = ctx.createLinearGradient(b.x1, 0, b.x2, 0);
    const cHin = tempToRGB(params.Th_in);
    const cHout = tempToRGB(results.Th_out);
    hotGrad.addColorStop(0, `rgba(${cHin.r},${cHin.g},${cHin.b},0.85)`);
    hotGrad.addColorStop(1, `rgba(${cHout.r},${cHout.g},${cHout.b},0.75)`);

    for (let t = 0; t < nTubes; t++) {
      const ty = topY + ((t + 0.5) / nTubes) * boxH;
      ctx.fillStyle = hotGrad;
      ctx.strokeStyle = '#991b1b'; ctx.lineWidth = 1.4;
      ctx.fillRect(b.x1 - 12, ty - 8, b.pipeW + 24, 16);
      ctx.strokeRect(b.x1 - 12, ty - 8, b.pipeW + 24, 16);
    }

    // Zarah Panas dalam 4 Tiub Mendatar (Kiri -> Kanan)
    for (const p of this.hotParticles) {
      if (!options.isPaused) { p.xi += p.speed; if (p.xi > 1) p.xi -= 1; }
      const tubeIdx = Math.floor(p.lane * nTubes) % nTubes;
      const ty = topY + ((tubeIdx + 0.5) / nTubes) * boxH;
      const px = b.x1 + p.xi * b.pipeW;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px - 9, ty); ctx.lineTo(px, ty); ctx.stroke();
    }

    // Zarah Udara Sejuk Melintang (Bawah -> Atas, 90° berserenjang!)
    for (const p of this.coldParticles) {
      if (!options.isPaused) { p.xi += p.speed * 1.15; if (p.xi > 1) p.xi -= 1; }
      const localTc = params.Tc_in + p.xi * (results.Tc_out - params.Tc_in);
      const rgb = tempToRGB(localTc);
      const px = b.x1 + p.lane * b.pipeW;
      const py = botY - p.xi * boxH;
      ctx.strokeStyle = `rgba(${rgb.r},${rgb.g},${rgb.b},0.90)`;
      ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px, py + 11); ctx.lineTo(px, py); ctx.stroke();
    }

    // Anak Panah Fluks Haba Tempatan q"(x) daripada Tiub Panas ke Aliran Udara Melintang
    if (options.showFlux && !results.isInvalid) {
      const maxDT = Math.max(10, results.dT1, results.dT2);
      for (let i = 0; i < 6; i++) {
        const xi = (i + 0.5) / 6;
        const prof = evalProfileAt(xi, params.Th_in, results.Th_out, params.Tc_in, results.Tc_out, false, results.dT1, results.dT2);
        const rel = Math.max(0.2, Math.min(1, prof.dT / maxDT));
        const ax = b.x1 + xi * b.pipeW;
        const len = 10 + rel * 12;
        const col = `rgba(217, 119, 6, ${0.48 + rel * 0.52})`;
        // Panah haba memancar ke arah udara (ke atas dari tiub tengah)
        const tyMid = topY + (1.5 / nTubes) * boxH;
        this.drawArrow(ax, tyMid - 8, ax, tyMid - 8 - len, 1.4 + rel * 1.4, col);
      }
    }

    // Label Masuk/Keluar & Bilangan Tiub
    ctx.font = 'bold 9.5px ui-monospace, monospace';
    this.drawPill(b.x1 - 4, topY - 22, `Tiub Panas: ${params.Th_in}°C → ${results.Th_out.toFixed(1)}°C`, '#dc2626', '#fef2f2');
    this.drawPill((b.x1 + b.x2) / 2, botY + 34, `↑ ↑ Udara Masuk: ${params.Tc_in}°C ↑ ↑`, '#0284c7', '#f0f9ff');
    this.drawPill((b.x1 + b.x2) / 2 + 120, topY - 22, `↑ Udara Keluar: ${results.Tc_out.toFixed(1)}°C`, '#0284c7', '#f0f9ff');
    ctx.fillStyle = '#4f46e5'; ctx.font = 'bold 9.5px Inter, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`ALIRAN SILANG 90° (${params.tubeCount} TIUB BERSIRIP • BOTH UNMIXED)`, (b.x1 + b.x2) / 2, botY + 14);
    ctx.restore();
  }

  drawArrow(x1, y1, x2, y2, width, color) {
    const { ctx } = this;
    const head = 4.5 + width;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    ctx.save();
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  drawPill(cx, cy, text, fg, bg) {
    const { ctx, canvas } = this;
    const w = ctx.measureText(text).width + 12;
    const x = Math.max(8, Math.min(canvas.width - w - 44, cx - w / 2));
    ctx.fillStyle = bg; ctx.strokeStyle = fg; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x, cy - 9, w, 18, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, x + w / 2, cy);
  }

  drawProbe(mx, my, W, H, b) {
    const { ctx, params, results } = this;
    if (mx < b.x1 || mx > b.x2 || my < H * 0.20 || my > H * 0.80) return;

    const xi = Math.max(0, Math.min(1, (mx - b.x1) / b.pipeW));
    const prof = evalProfileAt(xi, params.Th_in, results.Th_out, params.Tc_in, results.Tc_out, results.meta.isParallel, results.dT1, results.dT2);
    const localFluxKW = results.isInvalid ? 0 : (params.U * results.F * Math.max(0, prof.dT)) / 1000;

    ctx.save();
    ctx.strokeStyle = '#4f46e5'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(mx, H * 0.24); ctx.lineTo(mx, H * 0.76); ctx.stroke();
    ctx.setLineDash([]);

    const boxW = 196, boxH = 64;
    const bx = mx + 14 + boxW > W - 44 ? mx - boxW - 14 : mx + 14;
    const by = Math.max(10, Math.min(H - boxH - 10, my - boxH / 2));

    ctx.fillStyle = 'rgba(15, 23, 42, 0.93)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
    ctx.beginPath(); ctx.roundRect(bx, by, boxW, boxH, 7); ctx.fill(); ctx.stroke();

    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillStyle = '#38bdf8'; ctx.font = 'bold 9.5px Inter, sans-serif';
    ctx.fillText(`PROB TERMA x/L = ${Math.round(xi * 100)}%${(results.meta.isShell || results.meta.isCross) ? ' (Setara 1D)' : ''}`, bx + 9, by + 6);
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 10.5px ui-monospace, monospace';
    ctx.fillText(`Th=${prof.Th.toFixed(1)}°C | Tc=${prof.Tc.toFixed(1)}°C`, bx + 9, by + 21);
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(`ΔT=${prof.dT.toFixed(1)}°C | q"=${localFluxKW.toFixed(1)} kW/m²`, bx + 9, by + 37);
    ctx.restore();
  }

  drawColorBar(W, H, params) {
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

  drawFloatingCards(W, H, b, res, quizMode) {
    const accent1 = res.isInvalid ? '#e11d48' : (res.isUnstableF ? '#d97706' : '#0284c7');
    const accent2 = res.isInvalid ? '#e11d48' : '#d97706';

    const m1 = quizMode ? 'ΔT₁ = ??? | LMTD = ???' : `ΔT₁ = ${res.dT1.toFixed(1)}°C | LMTD = ${res.lmtd.toFixed(1)}°C`;
    const m2 = quizMode ? 'ΔT₂ = ??? | F = ???' : `ΔT₂ = ${res.dT2.toFixed(1)}°C | F = ${res.F.toFixed(2)}`;

    this.drawCard(
      W * 0.68, H * 0.09, b.x1 + 14, b.midY,
      res.meta.isShell ? '1-SHELL, 2-TUBE PASS (FAKTOR F)' : (res.meta.isCross ? 'ALIRAN SILANG (BOTH UNMIXED)' : (res.meta.phase ? res.meta.name.toUpperCase() : (res.meta.isParallel ? 'TIUB BERGANDA SELARI' : 'TIUB BERGANDA BERLAWANAN'))),
      m1,
      res.isInvalid ? 'Semak pelanggaran suhu / asimptot' : `LMTD Berkesan = ${quizMode ? '???' : res.lmtdEff.toFixed(1) + '°C'}`,
      accent1
    );

    this.drawCard(
      W * 0.28, H * 0.91, b.x2 - 14, b.midY,
      'SAIZ FIZIKAL & HUJUNG 2',
      m2,
      res.isInvalid ? 'Tiada penyelesaian fizikal sah' : `A = ${quizMode ? '???' : res.area.toFixed(2) + ' m²'} | L = ${quizMode ? '???' : res.tubeLength.toFixed(2) + ' m'}`,
      accent2
    );
  }

  drawCard(cx, cy, tx, ty, title, metric, subtitle, accentColor) {
    const { ctx, canvas } = this;
    const cardW = 228, cardH = 54;
    const x = Math.max(12, Math.min(canvas.width - cardW - 46, cx - cardW / 2));
    const y = Math.max(8, Math.min(canvas.height - cardH - 8, cy - cardH / 2));

    ctx.save();
    ctx.strokeStyle = accentColor; ctx.lineWidth = 1.4; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(x + cardW / 2, y + cardH / 2); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = accentColor; ctx.beginPath(); ctx.arc(tx, ty, 3.8, 0, Math.PI * 2); ctx.fill();

    ctx.shadowColor = 'rgba(15, 23, 42, 0.12)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x, y, cardW, cardH, 8); ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.stroke();

    ctx.fillStyle = accentColor;
    ctx.beginPath(); ctx.roundRect(x, y, 4, cardH, [8, 0, 0, 8]); ctx.fill();

    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillStyle = accentColor; ctx.font = 'bold 9.5px Inter, sans-serif';
    ctx.fillText(title, x + 12, y + 6);
    ctx.fillStyle = '#0f172a'; ctx.font = 'bold 11px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(metric, x + 12, y + 20);
    ctx.fillStyle = '#475569'; ctx.font = '10px Inter, sans-serif';
    ctx.fillText(subtitle, x + 12, y + 36);
    ctx.restore();
  }
}
