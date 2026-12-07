import { calculateHeatExchanger, CONFIG_META } from './physics.js';
import { HexLMTDSim } from './simulation.js';
import { renderHexCharts } from './charts.js';
import { generateHexReportHTML } from './reportExporter.js';

const PRESET_LABELS = {
  oil_cooler: 'Penyejuk Minyak',
  boiler_feed: 'Air Suapan Dandang',
  hvac_chiller: 'Penyejuk HVAC',
  temp_cross: 'Temperature Cross',
  equal_dt: 'Had ΔT₁ = ΔT₂',
  rating_demo: 'Analisis ε-NTU',
  condenser_steam: 'Kondenser Stim',
  radiator_cross: 'Radiator Kereta'
};

const PRESETS = {
  oil_cooler:      { mode: 'design', config: 'shell_1_2',         hotFluid: 'oil',    coldFluid: 'water',  Th_in: 110, Th_out: 65,  Tc_in: 25, Tc_out: 45,  U: 350,  Q: 85,  A_rating: 8.5,  mh: 0.90, mc: 1.00, nt: 32 },
  boiler_feed:     { mode: 'design', config: 'double_counter',    hotFluid: 'water',  coldFluid: 'water',  Th_in: 210, Th_out: 140, Tc_in: 35, Tc_out: 115, U: 1200, Q: 350, A_rating: 10.0, mh: 1.20, mc: 1.05 },
  hvac_chiller:    { mode: 'design', config: 'shell_1_2',         hotFluid: 'water',  coldFluid: 'glycol', Th_in: 75,  Th_out: 45,  Tc_in: 12, Tc_out: 28,  U: 850,  Q: 45,  A_rating: 4.0,  mh: 0.35, mc: 0.80, nt: 32 },
  temp_cross:      { mode: 'design', config: 'double_parallel',   hotFluid: 'oil',    coldFluid: 'water',  Th_in: 130, Th_out: 60,  Tc_in: 20, Tc_out: 75,  U: 600,  Q: 90,  A_rating: 8.0,  mh: 0.60, mc: 0.40 },
  equal_dt:        { mode: 'design', config: 'double_counter',    hotFluid: 'water',  coldFluid: 'water',  Th_in: 150, Th_out: 90,  Tc_in: 30, Tc_out: 90,  U: 500,  Q: 100, A_rating: 6.0,  mh: 0.40, mc: 0.40 },
  rating_demo:     { mode: 'rating', config: 'double_counter',    hotFluid: 'oil',    coldFluid: 'water',  Th_in: 160, Th_out: 90,  Tc_in: 25, Tc_out: 70,  U: 650,  Q: 120, A_rating: 12.0, mh: 1.20, mc: 0.80 },
  condenser_steam: { mode: 'design', config: 'condenser',         hotFluid: 'water',  coldFluid: 'water',  Th_in: 100, Th_out: 100, Tc_in: 25, Tc_out: 65,  U: 1800, Q: 250, A_rating: 6.0,  mh: 0.15, mc: 1.50, nt: 32 },
  radiator_cross:  { mode: 'design', config: 'crossflow_unmixed', hotFluid: 'glycol', coldFluid: 'air',    Th_in: 95,  Th_out: 75,  Tc_in: 30, Tc_out: 55,  U: 160,  Q: 40,  A_rating: 8.0,  mh: 0.55, mc: 1.60, nt: 64 }
};

const els = {
  configSelect: document.getElementById('configSelect'),
  hotFluidSelect: document.getElementById('hotFluidSelect'),
  coldFluidSelect: document.getElementById('coldFluidSelect'),
  sliderThIn: document.getElementById('sliderThIn'),
  sliderThOut: document.getElementById('sliderThOut'),
  sliderTcIn: document.getElementById('sliderTcIn'),
  sliderTcOut: document.getElementById('sliderTcOut'),
  sliderU: document.getElementById('sliderU'),
  sliderQ: document.getElementById('sliderQ'),
  sliderARating: document.getElementById('sliderARating'),
  sliderMh: document.getElementById('sliderMh'),
  sliderMc: document.getElementById('sliderMc'),
  tubeOD: document.getElementById('tubeOD'),
  tubeCount: document.getElementById('tubeCount'),
  tubeCountLocked: document.getElementById('tubeCountLocked'),
  badgeAutoTh: document.getElementById('badgeAutoTh'),
  badgeAutoTc: document.getElementById('badgeAutoTc'),
  valThIn: document.getElementById('valThIn'),
  valThOut: document.getElementById('valThOut'),
  valTcIn: document.getElementById('valTcIn'),
  valTcOut: document.getElementById('valTcOut'),
  valU: document.getElementById('valU'),
  valQ: document.getElementById('valQ'),
  valARating: document.getElementById('valARating'),
  valMh: document.getElementById('valMh'),
  valMc: document.getElementById('valMc'),
  valChAuto: document.getElementById('valChAuto'),
  valCcAuto: document.getElementById('valCcAuto'),
  designInputsBox: document.getElementById('designInputsBox'),
  ratingInputsBox: document.getElementById('ratingInputsBox'),
  toggleCallouts: document.getElementById('toggleCallouts'),
  toggleFlux: document.getElementById('toggleFlux'),
  toggleProbe: document.getElementById('toggleProbe'),
  centerTitle: document.getElementById('centerTitle'),
  centerSimWrapper: document.getElementById('centerSimWrapper'),
  centerChartsWrapper: document.getElementById('centerChartsWrapper'),
  rightChartsWrapper: document.getElementById('rightChartsWrapper'),
  centerChartTemp: document.getElementById('centerChartTemp'),
  centerChartFlux: document.getElementById('centerChartFlux'),
  centerChart1Meta: document.getElementById('centerChart1Meta'),
  centerChart2Title: document.getElementById('centerChart2Title'),
  centerChart2Meta: document.getElementById('centerChart2Meta'),
  centerChart2Caption: document.getElementById('centerChart2Caption'),
  centerTipText: document.getElementById('centerTipText'),
  customBadge: document.getElementById('customBadge'),
  presetAccordion: document.getElementById('presetAccordion'),
  activePresetLabel: document.getElementById('activePresetLabel'),
  tubeGeomSummary: document.getElementById('tubeGeomSummary'),
  lblCallouts: document.getElementById('lblCallouts'),
  lblFlux: document.getElementById('lblFlux'),
  diagnosisBox: document.getElementById('diagnosisBox'),
  configBadge: document.getElementById('configBadge'),
  statusBadge: document.getElementById('statusBadge'),
  fFactorLabel: document.getElementById('fFactorLabel'),
  activeContextPill: document.getElementById('activeContextPill'),
  metricModeTag: document.getElementById('metricModeTag'),
  quizMetricsBox: document.getElementById('quizMetricsBox'),
  liveMetricsBox: document.getElementById('liveMetricsBox'),
  mDTs: document.getElementById('mDTs'),
  mLMTD: document.getElementById('mLMTD'),
  mF: document.getElementById('mF'),
  mAMTD: document.getElementById('mAMTD'),
  mAreaLbl: document.getElementById('mAreaLbl'),
  mArea: document.getElementById('mArea'),
  mLength: document.getElementById('mLength'),
  mMassFlow: document.getElementById('mMassFlow'),
  mQOut: document.getElementById('mQOut'),
  mPumpLoss: document.getElementById('mPumpLoss'),
  mCost: document.getElementById('mCost'),
  valTubeV: document.getElementById('valTubeV'),
  valTubeDP: document.getElementById('valTubeDP'),
  valTubeW: document.getElementById('valTubeW'),
  chartTemp: document.getElementById('chartTemp'),
  chartFlux: document.getElementById('chartFlux'),
  chart1Meta: document.getElementById('chart1Meta'),
  chart2Meta: document.getElementById('chart2Meta'),
  chart2Title: document.getElementById('chart2Title'),
  chart2Caption: document.getElementById('chart2Caption'),
  useFoulingCalc: document.getElementById('useFoulingCalc'),
  foulingControls: document.getElementById('foulingControls'),
  sliderHi: document.getElementById('sliderHi'),
  sliderHo: document.getElementById('sliderHo'),
  sliderRf: document.getElementById('sliderRf'),
  valHi: document.getElementById('valHi'),
  valHo: document.getElementById('valHo'),
  valRf: document.getElementById('valRf'),
  valUClean: document.getElementById('valUClean'),
  valUDrop: document.getElementById('valUDrop'),
  btnPause: document.getElementById('btnPause'),
  btnQuiz: document.getElementById('btnQuiz'),
  btnExportReport: document.getElementById('btnExportReport'),
  btnRevealQuick: document.getElementById('btnRevealQuick'),
  calcContent: document.getElementById('calcContent'),
  compareContent: document.getElementById('compareContent')
};

let activePreset = 'oil_cooler';
let activeTab = 'sim';
let appMode = 'design';
let isPaused = false;
let quizMode = false;
let lastParams = null;
let lastRes = null;
let centerView = 'sim';
let graphProbeXi = null;

const sim = new HexLMTDSim(document.getElementById('simCanvas'));

function syncPresetButtons() {
  document.querySelectorAll('.preset-btn').forEach(btn => {
    const isActive = btn.dataset.preset === activePreset;
    btn.className = isActive
      ? 'preset-btn text-left text-xs p-2 rounded-lg border border-blue-500 bg-blue-50 font-semibold text-blue-800 shadow-xs transition'
      : 'preset-btn text-left text-xs p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-medium text-slate-700 transition';
  });
  els.customBadge.classList.toggle('hidden', activePreset !== null);
  els.activePresetLabel.textContent = activePreset ? PRESET_LABELS[activePreset] : 'Parameter Tersuai';
}

function syncModeButtons() {
  document.querySelectorAll('.mode-btn').forEach(btn => {
    const active = btn.dataset.mode === appMode;
    btn.className = active
      ? 'mode-btn py-1.5 text-xs font-bold rounded-md bg-blue-600 text-white shadow-xs transition'
      : 'mode-btn py-1.5 text-xs font-semibold rounded-md text-slate-600 hover:bg-slate-200/70 transition';
  });
  els.designInputsBox.classList.toggle('hidden', appMode !== 'design');
  els.ratingInputsBox.classList.toggle('hidden', appMode !== 'rating');
  const cfgNow = els.configSelect.value;
  els.sliderThOut.disabled = appMode === 'rating' || cfgNow === 'condenser';
  els.sliderTcOut.disabled = appMode === 'rating' || cfgNow === 'boiler';
  els.sliderThOut.classList.toggle('opacity-40', appMode === 'rating' || cfgNow === 'condenser');
  els.sliderTcOut.classList.toggle('opacity-40', appMode === 'rating' || cfgNow === 'boiler');
  els.badgeAutoTh.classList.toggle('hidden', appMode !== 'rating');
  els.badgeAutoTc.classList.toggle('hidden', appMode !== 'rating');
  els.mAreaLbl.textContent = appMode === 'design' ? 'Luas Diperlukan (A)' : 'Luas Sedia Ada (A)';
  els.metricModeTag.textContent = appMode === 'design' ? 'Mod LMTD' : 'Mod ε-NTU';
}

function syncQuizUI() {
  els.btnQuiz.textContent = quizMode ? '🙈 Mod Uji: AKTIF' : '👁 Mod Uji Pemahaman';
  els.btnQuiz.className = quizMode
    ? 'text-xs font-bold bg-amber-500 text-white border border-amber-600 px-2.5 py-1.5 rounded-lg shadow-xs transition'
    : 'text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-300 px-2.5 py-1.5 rounded-lg hover:bg-amber-50 hover:border-amber-300 transition';
  els.quizMetricsBox.classList.toggle('hidden', !quizMode);
  els.liveMetricsBox.classList.toggle('hidden', quizMode);
}

function switchTab(tabName) {
  activeTab = tabName;
  els.activeContextPill.classList.toggle('hidden', tabName === 'sim');
  ['sim', 'calc', 'compare', 'notes'].forEach(t => {
    document.getElementById(`tab-${t}`).classList.toggle('hidden', t !== tabName);
  });
  document.querySelectorAll('.tab-btn').forEach(btn => {
    const active = btn.dataset.tab === tabName;
    btn.className = active
      ? 'tab-btn px-3.5 py-1.5 text-xs font-bold rounded-lg transition bg-blue-600 text-white shadow-xs'
      : 'tab-btn px-3.5 py-1.5 text-xs font-semibold rounded-lg transition text-slate-600 hover:bg-slate-100';
  });
  if (tabName === 'sim') {
    setTimeout(() => { sim.resize(); update(); }, 20);
  } else {
    update();
  }
}

function renderCalculationTab(params, res) {
  if (quizMode) {
    els.calcContent.innerHTML = `
      <div class="p-8 rounded-2xl bg-amber-50/70 border border-amber-200 text-center space-y-3">
        <div class="text-sm font-bold text-amber-900 uppercase">Mod Uji Pemahaman Sedang Aktif</div>
        <p class="text-xs text-amber-900/90 max-w-md mx-auto">
          Langkah pengiraan dan jawapan akhir disembunyikan. Cuba kira <strong>ΔT₁, ΔT₂, LMTD, Faktor F, Luas A</strong> (atau <strong>NTU &amp; ε</strong>) secara manual dahulu.
        </p>
        <button id="btnRevealCalc" class="text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg shadow-xs transition">
          👁 Dedah Jalan Kerja &amp; Jawapan
        </button>
      </div>
    `;
    document.getElementById('btnRevealCalc').addEventListener('click', () => {
      quizMode = false;
      update();
    });
    return;
  }

  const dt1Eq = res.meta.isParallel
    ? `ΔT₁ = T<sub>h,in</sub> − T<sub>c,in</sub> = ${params.Th_in} − ${params.Tc_in}`
    : `ΔT₁ = T<sub>h,in</sub> − T<sub>c,out</sub> = ${params.Th_in} − ${res.Tc_out.toFixed(1)}`;
  const dt2Eq = res.meta.isParallel
    ? `ΔT₂ = T<sub>h,out</sub> − T<sub>c,out</sub> = ${res.Th_out.toFixed(1)} − ${res.Tc_out.toFixed(1)}`
    : `ΔT₂ = T<sub>h,out</sub> − T<sub>c,in</sub> = ${res.Th_out.toFixed(1)} − ${params.Tc_in}`;

  const lmtdEq = res.isInvalid
    ? '<span class="text-rose-600 font-bold">Ralat: ΔT ≤ 0 atau asimptot Faktor F tercapai!</span>'
    : (res.isSpecial
      ? `Kes Khas ΔT₁ = ΔT₂ → Had LMTD = ΔT₁ = ${res.lmtd.toFixed(2)} °C`
      : `LMTD = (${res.dT1.toFixed(1)} − ${res.dT2.toFixed(1)}) / ln(${res.dT1.toFixed(1)} / ${res.dT2.toFixed(1)})`);

  els.calcContent.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-3">
      <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
        <h3 class="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">1. Andaian Fizikal (Çengel / Incropera Bab 11)</h3>
        <ul class="text-xs text-slate-700 space-y-1.5 list-disc pl-4">
          <li><strong>Mantap &amp; Adiabatik:</strong> Tiada kehilangan haba luaran, ΔKE/ΔPE &amp; konduksi paksi diabaikan.</li>
          <li><strong>${res.meta.phase ? 'Perubahan Fasa (Cr = 0)' : (res.meta.isCross ? 'Aliran Silang (Both Unmixed)' : 'Sifat Malar &amp; Satu Fasa')}:</strong> U = ${params.U} W/m²·K${els.useFoulingCalc.checked ? ` (dari h<sub>i</sub>=${els.sliderHi.value}, h<sub>o</sub>=${els.sliderHo.value}, R<sub>f</sub>=${els.sliderRf.value}×10⁻⁴)` : ''}; ${res.meta.phase ? 'suhu aliran berubah fasa malar (F = 1.00)' : (res.meta.isCross ? 'kedua-dua aliran tak bercampur, F disongsangkan daripada ε-NTU' : 'c<sub>p</sub> malar tanpa pengiraan ΔP/D<sub>s</sub>')}.</li>
          <li><strong>Geometri Tiub:</strong> A = N<sub>t</sub>·π·OD·L (N<sub>t</sub> = ${params.tubeCount}, OD = ${(params.tubeOD*1000).toFixed(1)} mm). <em>Lihat Laporan (.html) untuk senarai penuh.</em></li>
        </ul>
      </div>

      <div class="p-3.5 rounded-xl bg-blue-50/60 border border-blue-200">
        <h3 class="text-xs font-bold uppercase tracking-wider text-blue-800 mb-2">2. Imbangan Tenaga (Q̇ = ṁ·c<sub>p</sub>·ΔT)</h3>
        <div class="space-y-1 text-[11px] font-mono text-slate-800">
          <div class="flex justify-between"><span>Panas (${res.hotFluidName})</span><strong>ṁ<sub>h</sub>=${res.effMh.toFixed(2)} kg/s | C<sub>h</sub>=${Number.isFinite(res.effCh) ? res.effCh.toFixed(2) : '∞'}</strong></div>
          <div class="flex justify-between"><span>Sejuk (${res.coldFluidName})</span><strong>ṁ<sub>c</sub>=${res.effMc.toFixed(2)} kg/s | C<sub>c</sub>=${Number.isFinite(res.effCc) ? res.effCc.toFixed(2) : '∞'}</strong></div>
          <div class="flex justify-between"><span>c<sub>p,h</sub> | c<sub>p,c</sub> (kJ/kgK)</span><strong>${res.meta.phase === 'condenser' ? 'h_fg' : res.cp_h.toFixed(2)} | ${res.meta.phase === 'boiler' ? 'h_fg' : res.cp_c.toFixed(2)}</strong></div>
          <div class="flex justify-between"><span>Nisbah C<sub>r</sub> | Q̇</span><strong>${res.Cr.toFixed(3)} | ${res.effQ.toFixed(1)} kW</strong></div>
        </div>
      </div>

      <div class="p-3.5 rounded-xl bg-purple-50/70 border border-purple-200">
        <h3 class="text-xs font-bold uppercase tracking-wider text-purple-800 mb-2">3. Parameter Faktor F (Automatik)</h3>
        <div class="space-y-1.5 text-xs font-mono text-purple-950">
          <div class="flex justify-between"><span>Konfigurasi</span><strong>${res.meta.short}</strong></div>
          <div class="flex justify-between"><span>P = (Tc,o−Tc,i)/(Th,i−Tc,i)</span><strong>${res.P.toFixed(3)}</strong></div>
          <div class="flex justify-between"><span>R = (Th,i−Th,o)/(Tc,o−Tc,i)</span><strong>${res.R.toFixed(3)}</strong></div>
          <div class="flex justify-between"><span>Faktor Pembetulan F</span><strong>${res.isInvalidF ? 'TIDAK SAH' : res.F.toFixed(3)}</strong></div>
        </div>
      </div>
    </div>

    <div class="border border-slate-200 rounded-xl overflow-hidden">
      <div class="bg-slate-900 text-white px-4 py-2 text-xs font-bold uppercase tracking-wider">
        Langkah Pengiraan Berangka (${appMode === 'design' ? 'Kaedah LMTD — Mod Reka Bentuk' : 'Kaedah ε-NTU — Mod Analisis'})
      </div>
      <div class="divide-y divide-slate-100 text-xs">
        ${appMode === 'rating' ? `
        <div class="p-3.5 grid grid-cols-1 md:grid-cols-12 gap-2 items-center bg-emerald-50/50">
          <div class="md:col-span-3 font-bold text-emerald-900">Langkah 0: NTU &amp; Keberkesanan (ε)</div>
          <div class="md:col-span-6 font-mono text-emerald-800">NTU = U·A / C<sub>min</sub> = (${params.U} · ${params.A_rating}) / ${(res.Cmin * 1000).toFixed(0)} = ${res.NTU.toFixed(3)} &nbsp;|&nbsp; Q̇ = ε·C<sub>min</sub>·(T<sub>h,in</sub>−T<sub>c,in</sub>)</div>
          <div class="md:col-span-3 md:text-right font-mono font-bold text-emerald-700">ε = ${(res.epsilon * 100).toFixed(1)}% | Q̇ = ${res.effQ.toFixed(1)} kW</div>
        </div>` : ''}
        <div class="p-3.5 grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
          <div class="md:col-span-3 font-bold text-slate-800">Langkah 1: Beza Suhu Hujung</div>
          <div class="md:col-span-6 font-mono text-slate-600">${dt1Eq} &nbsp;|&nbsp; ${dt2Eq}</div>
          <div class="md:col-span-3 md:text-right font-mono font-bold text-slate-900">ΔT₁=${res.dT1.toFixed(1)}°C | ΔT₂=${res.dT2.toFixed(1)}°C</div>
        </div>
        <div class="p-3.5 grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
          <div class="md:col-span-3 font-bold text-slate-800">Langkah 2: Purata Logaritma (LMTD)</div>
          <div class="md:col-span-6 font-mono text-slate-600">${lmtdEq}</div>
          <div class="md:col-span-3 md:text-right font-mono font-bold text-amber-700">${res.isInvalid ? 'RALAT' : res.lmtd.toFixed(2) + ' °C'}</div>
        </div>
        <div class="p-3.5 grid grid-cols-1 md:grid-cols-12 gap-2 items-center bg-slate-50/70">
          <div class="md:col-span-3 font-bold text-slate-800">Langkah 3: LMTD Berkesan (F · ΔT<sub>lm</sub>)</div>
          <div class="md:col-span-6 font-mono text-slate-600">ΔT<sub>lm,eff</sub> = F · LMTD = ${res.F.toFixed(3)} · ${res.lmtd.toFixed(2)}</div>
          <div class="md:col-span-3 md:text-right font-mono font-bold text-purple-700">${res.isInvalid ? 'RALAT' : res.lmtdEff.toFixed(2) + ' °C'}</div>
        </div>
        <div class="p-3.5 grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
          <div class="md:col-span-3 font-bold text-slate-800">Langkah 4: Luas Permukaan (A)</div>
          <div class="md:col-span-6 font-mono text-slate-600">A = Q̇ / (U · F · LMTD) = ${(res.effQ * 1000).toFixed(0)} / (${params.U} · ${res.lmtdEff.toFixed(2)})</div>
          <div class="md:col-span-3 md:text-right font-mono font-bold text-emerald-700">${res.isInvalid ? 'RALAT' : res.area.toFixed(2) + ' m²'}</div>
        </div>
        <div class="p-3.5 grid grid-cols-1 md:grid-cols-12 gap-2 items-center bg-indigo-50/40">
          <div class="md:col-span-3 font-bold text-slate-800">Langkah 5: Panjang Tiub &amp; Kos</div>
          <div class="md:col-span-6 font-mono text-slate-600">L = A / (N<sub>t</sub> · π · OD) = ${res.area.toFixed(2)} / (${params.tubeCount} · π · ${params.tubeOD}) &nbsp;|&nbsp; Kos ≈ RM 1,200/m²</div>
          <div class="md:col-span-3 md:text-right font-mono font-bold text-indigo-700">${res.isInvalid ? 'N/A' : `${res.tubeLength.toFixed(2)} m (RM ${Math.round(res.costRM).toLocaleString('ms-MY')})`}</div>
        </div>
        <div class="p-3.5 grid grid-cols-1 md:grid-cols-12 gap-2 items-center bg-orange-50/40">
          <div class="md:col-span-3 font-bold text-orange-900">Langkah 6: Kerugian Pam Sisi Tiub</div>
          <div class="md:col-span-6 font-mono text-slate-600">${res.tubePump.sideLabel}: V = ${res.tubePump.velocity.toFixed(2)} m/s, Re = ${Math.round(res.tubePump.Re).toLocaleString('ms-MY')} (${res.tubePump.regime}), f = ${res.tubePump.fFactor.toFixed(4)} | η<sub>pam</sub>=70%</div>
          <div class="md:col-span-3 md:text-right font-mono font-bold text-orange-700">${res.isInvalid ? 'N/A' : `ΔP=${res.tubePump.dP_kPa.toFixed(1)} kPa | ${res.tubePump.powerW >= 1000 ? (res.tubePump.powerW / 1000).toFixed(2) + ' kW' : Math.round(res.tubePump.powerW) + ' W'}`}</div>
        </div>
      </div>
    </div>
  `;
}

function renderCompareTab(params, activeRes) {
  const ntMulti = Number(els.tubeCount.value);
  const cf = calculateHeatExchanger({ ...params, mode: 'design', config: 'double_counter', tubeCount: 1, Th_out: activeRes.Th_out, Tc_out: activeRes.Tc_out, Q: activeRes.effQ });
  const cr = calculateHeatExchanger({ ...params, mode: 'design', config: 'crossflow_unmixed', tubeCount: ntMulti, Th_out: activeRes.Th_out, Tc_out: activeRes.Tc_out, Q: activeRes.effQ });
  const sh = calculateHeatExchanger({ ...params, mode: 'design', config: 'shell_1_2', tubeCount: ntMulti, Th_out: activeRes.Th_out, Tc_out: activeRes.Tc_out, Q: activeRes.effQ });
  const pf = calculateHeatExchanger({ ...params, mode: 'design', config: 'double_parallel', tubeCount: 1, Th_out: activeRes.Th_out, Tc_out: activeRes.Tc_out, Q: activeRes.effQ });

  const cards = [
    {
      key: 'double_counter',
      title: 'Tiub Berganda Berlawanan (F=1)',
      lmtdEff: cf.lmtdEff, area: cf.area, len: cf.tubeLength, cost: cf.costRM, invalid: cf.isInvalid,
      badge: cf.isInvalid ? 'Tidak Sah' : 'Paling Kompak',
      color: 'bg-emerald-500',
      note: 'Daya pemandu terma paling sekata; menghasilkan luas permukaan A dan kos bahan terendah.'
    },
    {
      key: 'crossflow_unmixed',
      title: `Aliran Silang 90° (F=${cr.F.toFixed(2)})`,
      lmtdEff: cr.lmtdEff, area: cr.area, len: cr.tubeLength, cost: cr.costRM, invalid: cr.isInvalid,
      badge: cr.isInvalid ? 'Asimptot F!' : (cr.isUnstableF ? 'F < 0.75 (Amaran)' : 'Radiator / Sirip'),
      color: cr.isUnstableF ? 'bg-amber-500' : 'bg-teal-500',
      note: cr.isInvalid ? 'Julat suhu melampaui had aliran silang satu laluan.' : `Memerlukan ${cf.area > 0 ? (((cr.area - cf.area) / cf.area) * 100).toFixed(0) : 0}% lebih luas berbanding aliran berlawanan tulen (${ntMulti} tiub).`
    },
    {
      key: 'shell_1_2',
      title: `1-Shell, 2n-Tube Pass (F=${sh.F.toFixed(2)})`,
      lmtdEff: sh.lmtdEff, area: sh.area, len: sh.tubeLength, cost: sh.costRM, invalid: sh.isInvalid,
      badge: sh.isInvalid ? 'Asimptot F!' : (sh.isUnstableF ? 'F < 0.75 (Amaran)' : 'Standard Industri'),
      color: sh.isUnstableF ? 'bg-amber-500' : 'bg-indigo-500',
      note: sh.isInvalid ? 'Tidak dapat dicapai dengan 1 shell pass — perlukan 2+ shell pass.' : `Memerlukan ${cf.area > 0 ? (((sh.area - cf.area) / cf.area) * 100).toFixed(0) : 0}% lebih luas berbanding aliran berlawanan tulen (${ntMulti} tiub).`
    },
    {
      key: 'double_parallel',
      title: 'Tiub Berganda Selari (F=1)',
      lmtdEff: pf.lmtdEff, area: pf.area, len: pf.tubeLength, cost: pf.costRM, invalid: pf.isInvalid,
      badge: pf.isInvalid ? 'Temp. Cross Gagal!' : 'Kurang Cekap',
      color: 'bg-sky-500',
      note: pf.isInvalid ? 'Melanggar Hukum Termodinamik Kedua (Tc,out ≥ Th,out).' : `Memerlukan ${cf.area > 0 ? (((pf.area - cf.area) / cf.area) * 100).toFixed(0) : 0}% lebih luas berbanding aliran berlawanan.`
    }
  ];

  const maxArea = Math.max(0.1, ...cards.filter(c => !c.invalid).map(c => c.area));

  els.compareContent.innerHTML = `
    <div class="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 text-xs leading-relaxed">
      <strong class="text-indigo-950">Ringkasan Impak Reka Bentuk (Q̇ = ${activeRes.effQ.toFixed(1)} kW, U = ${params.U} W/m²K):</strong>
      ${(!cf.isInvalid && !pf.isInvalid)
        ? `Memilih <strong>Aliran Berlawanan</strong> berbanding <strong>Aliran Selari</strong> menjimatkan luas permukaan sebanyak <strong>${(pf.area - cf.area).toFixed(2)} m²</strong> dan kos bahan sekitar <strong>RM ${Math.round(pf.costRM - cf.costRM).toLocaleString('ms-MY')}</strong>!`
        : 'Pada julat suhu ini (Temperature Cross), hanya susunan berlawanan (atau berbilang shell pass) yang sah secara termodinamik.'}
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
      ${cards.map(c => {
        const pct = c.invalid ? 0 : Math.round((c.area / maxArea) * 100);
        const isCurrent = c.key === params.config;
        return `
          <div class="p-4 rounded-xl border ${isCurrent ? 'border-blue-500 bg-blue-50/40 ring-1 ring-blue-200' : 'border-slate-200 bg-white'}">
            <div class="flex items-center justify-between mb-1.5">
              <span class="text-xs font-bold text-slate-900">${c.title} ${isCurrent ? '<span class="text-[9px] bg-blue-600 text-white px-1.5 py-0.5 rounded ml-1">Aktif</span>' : ''}</span>
              <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${c.invalid ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700'}">${c.badge}</span>
            </div>
            <div class="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden mb-2">
              <div class="h-full ${c.color} rounded-full" style="width:${pct}%"></div>
            </div>
            <div class="grid grid-cols-3 gap-2 text-[11px] font-mono bg-slate-50 border border-slate-100 rounded-lg p-2 mb-2">
              <div><span class="block text-[9.5px] text-slate-400">ΔT_eff</span><strong>${c.invalid ? 'N/A' : c.lmtdEff.toFixed(1) + '°C'}</strong></div>
              <div><span class="block text-[9.5px] text-slate-400">Luas A</span><strong>${c.invalid ? 'N/A' : c.area.toFixed(2) + ' m²'}</strong></div>
              <div><span class="block text-[9.5px] text-slate-400">Kos (RM)</span><strong class="text-amber-700">${c.invalid ? 'N/A' : 'RM ' + Math.round(c.cost).toLocaleString('ms-MY')}</strong></div>
            </div>
            <p class="text-[11px] text-slate-600">${c.note}</p>
          </div>
        `;
      }).join('')}
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
      <div class="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs leading-relaxed">
        <h3 class="font-bold text-amber-900 mb-1">❌ Salah Faham Lazim Pelajar</h3>
        <p class="text-amber-950">"Formula LMTD boleh digunakan terus dengan mengambil ΔT₁ dan ΔT₂ sewenang-wenangnya tanpa membezakan aliran selari dan berlawanan." — <strong>Salah!</strong> Tersilap memilih pasangan hujung suhu akan memberikan nilai LMTD dan luas A yang salah sepenuhnya.</p>
      </div>
      <div class="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs leading-relaxed">
        <h3 class="font-bold text-emerald-900 mb-1">✅ Prinsip Reka Bentuk Jurutera</h3>
        <p class="text-emerald-950">Sentiasa semak <strong>F ≥ 0.75</strong> bagi penukar haba multi-pass dan elakkan <strong>Pinch Point (ΔT &lt; 5°C)</strong> supaya saiz peralatan kekal ekonomik dan mudah diselenggara.</p>
      </div>
    </div>
  `;
}

function update() {
  const cfg = els.configSelect.value;
  const isCondenser = cfg === 'condenser';
  const isBoiler = cfg === 'boiler';

  // Progressive Disclosure: Kalkulator U & Fouling (Rf)
  const useFouling = els.useFoulingCalc.checked;
  els.foulingControls.classList.toggle('opacity-50', !useFouling);
  els.foulingControls.classList.toggle('pointer-events-none', !useFouling);
  els.sliderU.disabled = useFouling;
  els.sliderU.classList.toggle('opacity-40', useFouling);
  if (useFouling) {
    const hi = Number(els.sliderHi.value);
    const ho = Number(els.sliderHo.value);
    const rf = Number(els.sliderRf.value) * 1e-4;
    const uClean = 1 / (1 / hi + 1 / ho);
    const uFouled = Math.max(50, Math.min(2500, Math.round(1 / (1 / hi + 1 / ho + rf))));
    els.valHi.textContent = hi;
    els.valHo.textContent = ho;
    els.valRf.textContent = (rf * 1e4).toFixed(1);
    els.valUClean.textContent = `${Math.round(uClean)} W/m²K`;
    els.valUDrop.textContent = `-${(((uClean - uFouled) / uClean) * 100).toFixed(0)}%`;
    els.sliderU.value = uFouled;
  }

  let Th_in = Number(els.sliderThIn.value);
  let Th_out = isCondenser ? Th_in : Number(els.sliderThOut.value);
  let Tc_in = Number(els.sliderTcIn.value);
  let Tc_out = isBoiler ? Tc_in : Number(els.sliderTcOut.value);

  // Kawalan integriti suhu pada Mod Reka Bentuk
  if (appMode === 'design') {
    if (!isCondenser && Th_out >= Th_in) { Th_out = Th_in - 2; els.sliderThOut.value = Th_out; }
    if (!isBoiler && Tc_out <= Tc_in) { Tc_out = Tc_in + 2; els.sliderTcOut.value = Tc_out; }
  }

  const params = {
    mode: appMode,
    config: els.configSelect.value,
    Th_in, Th_out, Tc_in, Tc_out,
    U: Number(els.sliderU.value),
    Q: Number(els.sliderQ.value),
    A_rating: Number(els.sliderARating.value),
    hotFluid: els.hotFluidSelect.value,
    coldFluid: els.coldFluidSelect.value,
    mh: Number(els.sliderMh.value),
    mc: Number(els.sliderMc.value),
    tubeOD: Number(els.tubeOD.value),
    tubeCount: (els.configSelect.value === 'double_counter' || els.configSelect.value === 'double_parallel') ? 1 : Number(els.tubeCount.value)
  };

  const res = calculateHeatExchanger(params);
  lastParams = params;
  lastRes = res;

  // Kemas kini label slider
  els.valThIn.textContent = `${params.Th_in}°C`;
  els.valThOut.textContent = `${res.Th_out.toFixed(appMode === 'rating' ? 1 : 0)}°C`;
  els.valTcIn.textContent = `${params.Tc_in}°C`;
  els.valTcOut.textContent = `${res.Tc_out.toFixed(appMode === 'rating' ? 1 : 0)}°C`;
  els.valU.textContent = `${params.U} W/m²K`;
  els.valQ.textContent = `${params.Q} kW`;
  els.valARating.textContent = `${params.A_rating.toFixed(1)} m²`;
  els.valMh.textContent = params.mh.toFixed(2);
  els.valMc.textContent = params.mc.toFixed(2);
  els.valChAuto.textContent = Number.isFinite(res.effCh) ? `${res.effCh.toFixed(2)} kW/K` : '∞';
  els.valCcAuto.textContent = Number.isFinite(res.effCc) ? `${res.effCc.toFixed(2)} kW/K` : '∞';

  els.activeContextPill.textContent = `${res.meta.short} | ${appMode === 'design' ? 'Reka Bentuk' : 'ε-NTU'} | Th:${params.Th_in}→${res.Th_out.toFixed(0)}°C | Tc:${params.Tc_in}→${res.Tc_out.toFixed(0)}°C | F=${res.isInvalidF ? 'N/A' : res.F.toFixed(2)}`;
  els.fFactorLabel.textContent = res.isInvalidF ? 'F = TIDAK SAH (Asimptot)' : `F = ${res.F.toFixed(3)} (P=${res.P.toFixed(2)}, R=${res.R.toFixed(2)})`;

  // Kad Metrik Gelap
  els.mDTs.textContent = `${res.dT1.toFixed(1)}°C | ${res.dT2.toFixed(1)}°C`;
  els.mLMTD.textContent = res.isInvalid ? 'RALAT' : `${res.lmtd.toFixed(2)} °C`;
  els.mF.textContent = res.isInvalidF ? 'ASIMPTOT' : `${res.F.toFixed(3)} (${res.P.toFixed(2)}, ${res.R.toFixed(2)})`;
  els.mAMTD.textContent = res.isInvalid ? 'N/A' : `${res.amtd.toFixed(1)}°C (+${res.amtdError.toFixed(1)}%)`;
  els.mArea.textContent = res.isInvalid ? 'RALAT' : `${res.area.toFixed(2)} m²`;
  els.mLength.textContent = res.isInvalid ? 'N/A' : `${res.tubeLength.toFixed(2)} m`;
  els.mMassFlow.textContent = `${res.effMh.toFixed(2)} | ${res.effMc.toFixed(2)} kg/s`;
  els.mQOut.textContent = `${res.effQ.toFixed(1)} kW`;
  const pwrTxt = res.tubePump.powerW >= 1000 ? `${(res.tubePump.powerW / 1000).toFixed(2)} kW` : `${Math.round(res.tubePump.powerW)} W`;
  els.mPumpLoss.textContent = res.isInvalid ? 'N/A' : `${res.tubePump.dP_kPa.toFixed(1)} kPa | ${pwrTxt}`;
  els.mPumpLoss.className = res.tubePump.isHighDP ? 'font-bold text-rose-400' : 'font-bold text-orange-300';
  els.valTubeV.textContent = res.isInvalid ? '-' : `${res.tubePump.velocity.toFixed(2)} m/s`;
  els.valTubeDP.textContent = res.isInvalid ? '-' : `${res.tubePump.dP_kPa.toFixed(1)} kPa`;
  els.valTubeW.textContent = res.isInvalid ? '-' : pwrTxt;
  els.mCost.textContent = res.isInvalid ? 'N/A' : `RM ${Math.round(res.costRM).toLocaleString('ms-MY')}`;

  // Lencana Status & Diagnosis
  els.configBadge.textContent = res.meta.short;
  els.statusBadge.textContent = quizMode ? 'Status: ???' : res.statusBadge;
  const badgeStyles = {
    good: 'bg-emerald-100 text-emerald-800',
    info: 'bg-indigo-100 text-indigo-800',
    warn: 'bg-amber-100 text-amber-800',
    error: 'bg-rose-100 text-rose-800'
  };
  els.statusBadge.className = `text-[11px] font-bold px-2.5 py-0.5 rounded-full ${quizMode ? 'bg-amber-100 text-amber-800' : badgeStyles[res.diagnosis.level]}`;

  const diagStyles = {
    good: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    info: 'bg-indigo-50 border-indigo-200 text-indigo-900',
    warn: 'bg-amber-50 border-amber-200 text-amber-900',
    error: 'bg-rose-50 border-rose-200 text-rose-900'
  };
  els.diagnosisBox.className = `mt-auto p-3 rounded-lg border text-xs leading-relaxed ${diagStyles[res.diagnosis.level]}`;
  els.diagnosisBox.innerHTML = `<strong class="block mb-0.5">Diagnosis Terma:</strong>${quizMode ? 'Mod Uji Pemahaman aktif — analisis ΔT₁, ΔT₂, LMTD, dan Faktor F secara manual dahulu.' : res.diagnosis.text}`;

  syncPresetButtons();
  syncModeButtons();
  const isDoublePipeCfg = els.configSelect.value === 'double_counter' || els.configSelect.value === 'double_parallel';
  els.tubeCount.classList.toggle('hidden', isDoublePipeCfg);
  els.tubeCountLocked.classList.toggle('hidden', !isDoublePipeCfg);
  const odMm = Math.round(params.tubeOD * 1000 * 10) / 10;
  els.tubeGeomSummary.textContent = `${odMm}mm • ${params.tubeCount} Tiub ▾`;
  els.hotFluidSelect.disabled = isCondenser;
  els.hotFluidSelect.classList.toggle('opacity-40', isCondenser);
  els.coldFluidSelect.disabled = isBoiler;
  els.coldFluidSelect.classList.toggle('opacity-40', isBoiler);
  syncQuizUI();

  if (activeTab === 'sim') {
    renderHexCharts(els, params, res, quizMode, { centerView, showProbe: els.toggleProbe.checked, graphProbeXi });
  } else if (activeTab === 'calc') {
    renderCalculationTab(params, res);
  } else if (activeTab === 'compare') {
    renderCompareTab(params, res);
  }

  sim.updateState(params, res, {
    showCallouts: els.toggleCallouts.checked,
    showFlux: els.toggleFlux.checked,
    showProbe: els.toggleProbe.checked,
    isPaused,
    quizMode
  });
}

// Pendengar Acara
['configSelect', 'hotFluidSelect', 'coldFluidSelect', 'sliderThIn', 'sliderThOut', 'sliderTcIn', 'sliderTcOut', 'sliderU', 'sliderQ', 'sliderARating', 'sliderMh', 'sliderMc', 'tubeOD', 'tubeCount'].forEach(id => {
  els[id].addEventListener('input', () => {
    activePreset = null;
    update();
  });
});

['toggleCallouts', 'toggleFlux', 'toggleProbe', 'useFoulingCalc', 'sliderHi', 'sliderHo', 'sliderRf'].forEach(id => {
  els[id].addEventListener('input', update);
});

document.querySelectorAll('.mode-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    appMode = btn.dataset.mode;
    activePreset = null;
    update();
  });
});

document.querySelectorAll('.preset-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    activePreset = btn.dataset.preset;
    const p = PRESETS[activePreset];
    appMode = p.mode;
    els.configSelect.value = p.config;
    els.sliderThIn.value = p.Th_in;
    els.sliderThOut.value = p.Th_out;
    els.sliderTcIn.value = p.Tc_in;
    els.sliderTcOut.value = p.Tc_out;
    els.sliderU.value = p.U;
    els.sliderQ.value = p.Q;
    els.sliderARating.value = p.A_rating;
    els.hotFluidSelect.value = p.hotFluid;
    els.coldFluidSelect.value = p.coldFluid;
    els.sliderMh.value = p.mh;
    els.sliderMc.value = p.mc;
    if (p.nt) els.tubeCount.value = String(p.nt);
    if (els.presetAccordion) els.presetAccordion.open = false;
    update();
  });
});

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

document.querySelectorAll('.goto-btn').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.goto));
});

els.btnQuiz.addEventListener('click', () => { quizMode = !quizMode; update(); });
els.btnRevealQuick.addEventListener('click', () => { quizMode = false; update(); });

els.btnPause.addEventListener('click', () => {
  isPaused = !isPaused;
  els.btnPause.textContent = isPaused ? '▶ Main' : '⏸ Jeda';
  els.btnPause.className = isPaused
    ? 'text-[11px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300 px-2 py-0.5 rounded-md hover:bg-emerald-200 transition'
    : 'text-[11px] font-semibold bg-amber-100 text-amber-800 border border-amber-300 px-2 py-0.5 rounded-md hover:bg-amber-200 transition';
  update();
});

els.btnExportReport.addEventListener('click', () => {
  if (!lastParams || !lastRes) return;
  const htmlStr = generateHexReportHTML(lastParams, lastRes);
  const blob = new Blob([htmlStr], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const tag = lastRes.meta.short.replace(/[^a-zA-Z0-9_-]/g, '_');
  a.href = url;
  a.download = `Laporan_HexLMTD_${tag}_${Math.round(lastRes.effQ)}kW.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

document.getElementById('btnFullscreen').addEventListener('click', () => {
  window.open(window.location.href, '_blank');
});

function syncCenterView() {
  const isCharts = centerView === 'charts';
  els.centerSimWrapper.classList.toggle('hidden', isCharts);
  els.centerChartsWrapper.classList.toggle('hidden', !isCharts);
  els.rightChartsWrapper.classList.toggle('hidden', isCharts);
  els.btnPause.classList.toggle('hidden', isCharts);
  els.lblCallouts.classList.toggle('hidden', isCharts);
  els.lblFlux.classList.toggle('hidden', isCharts);
  els.centerTitle.textContent = isCharts ? 'Fokus Graf Analitikal' : 'Visualisasi Aliran 2D';
  els.centerTipText.innerHTML = isCharts
    ? 'Tip: Gerakkan kursor di atas graf besar untuk <strong>Prob Maya Interaktif</strong> (jika Prob Maya aktif)'
    : 'Tip: Gerakkan kursor sepanjang tiub untuk <strong>Prob Suhu T<sub>h</sub>(x), T<sub>c</sub>(x) &amp; Fluks q"(x)</strong>';

  document.querySelectorAll('.center-view-btn').forEach(btn => {
    const active = btn.dataset.centerView === centerView;
    btn.className = active
      ? 'center-view-btn px-2.5 py-1 text-[11px] font-bold rounded-md bg-blue-600 text-white shadow-xs transition'
      : 'center-view-btn px-2.5 py-1 text-[11px] font-semibold rounded-md text-slate-600 hover:bg-slate-200/70 transition';
  });

  if (!isCharts) {
    setTimeout(() => { sim.resize(); update(); }, 20);
  } else {
    setTimeout(() => update(), 20);
  }
}

document.querySelectorAll('.center-view-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    centerView = btn.dataset.centerView;
    syncCenterView();
  });
});

// Prob Maya interaktif pada Graf Fokus Besar (Zon Tengah)
[els.centerChartTemp, els.centerChartFlux].forEach(c => {
  c.addEventListener('mousemove', (e) => {
    if (centerView !== 'charts' || !els.toggleProbe.checked || !lastParams || !lastRes) return;
    const rect = c.getBoundingClientRect();
    const padL = 48, padR = 24;
    const xi = (e.clientX - rect.left - padL) / Math.max(1, rect.width - padL - padR);
    graphProbeXi = (xi >= 0 && xi <= 1) ? xi : null;
    renderHexCharts(els, lastParams, lastRes, quizMode, { centerView, showProbe: true, graphProbeXi });
  });
  c.addEventListener('mouseleave', () => {
    if (graphProbeXi !== null && lastParams && lastRes) {
      graphProbeXi = null;
      renderHexCharts(els, lastParams, lastRes, quizMode, { centerView, showProbe: els.toggleProbe.checked, graphProbeXi: null });
    }
  });
});

window.addEventListener('resize', () => {
  if (activeTab === 'sim' && centerView === 'charts' && lastParams && lastRes) {
    renderHexCharts(els, lastParams, lastRes, quizMode, { centerView, showProbe: els.toggleProbe.checked, graphProbeXi });
  }
});

function loop() {
  if (activeTab === 'sim' && centerView === 'sim') sim.draw();
  requestAnimationFrame(loop);
}

// Mulakan dengan pratetap pertama (oil_cooler)
document.querySelector('[data-preset="oil_cooler"]').click();
loop();
